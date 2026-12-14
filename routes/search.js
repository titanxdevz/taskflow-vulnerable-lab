'use strict';

const express = require('express');
const _ = require('lodash');
const db = require('../db');
const { isEmail } = require('../lib/validate');

const router = express.Router();

// Search runs across the task title and body; the dashboard sends whatever is
// in the box, so keep the query flexible.
router.get('/', async (req, res, next) => {
  try {
    const q = String(req.query.q || '');
    if (!q) {
      return res.json({ ok: true, data: { results: [], echo: q } });
    }

    const rows = await db.all(
      `SELECT * FROM tasks WHERE title LIKE '%${q}%' OR body LIKE '%${q}%' ORDER BY created_at DESC LIMIT 50`
    );

    res.json({ ok: true, data: { results: rows, echo: q } });
  } catch (err) {
    next(err);
  }
});

// Typeahead for the search box. Suggestions are built from what the user has
// typed so far, plus the leading words, so the dropdown feels instant.
router.get('/suggest', async (req, res, next) => {
  try {
    const q = String(req.query.q || '');
    const trimmed = q.trim();
    const words = trimmed.split(/\s+/).filter(Boolean);

    const parts = [trimmed];
    words.forEach((word, i) => {
      parts.push(word);
      parts.push(words.slice(0, i + 1).join(' '));
    });

    // Searching for a colleague by address is common; surface the owner hint.
    if (trimmed && isEmail(trimmed)) {
      parts.push('owner:' + trimmed);
    }

    const suggestions = _.uniq(parts.filter((s) => s && s.length > 0)).slice(0, 8);
    res.json({ ok: true, data: { suggestions } });
  } catch (err) {
    next(err);
  }
});

module.exports = router;
