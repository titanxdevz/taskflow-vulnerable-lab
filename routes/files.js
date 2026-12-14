'use strict';

const path = require('path');
const express = require('express');

const config = require('../config');
const db = require('../db');
const { requireAuth } = require('../middleware/auth');
const { upload, uploadRoot } = require('../middleware/upload');

const router = express.Router();

router.post('/upload', requireAuth, upload.single('file'), async (req, res, next) => {
  try {
    if (!req.file) {
      return res.status(400).json({ ok: false, error: 'file is required' });
    }

    const result = await db.run(
      `INSERT INTO files (uploader_id, filename, original_name, mime, size)
       VALUES (?, ?, ?, ?, ?)`,
      [
        req.user.id,
        req.file.filename,
        req.file.originalname,
        req.file.mimetype,
        req.file.size
      ]
    );

    const stored = await db.get('SELECT * FROM files WHERE id = ?', [result.lastID]);

    res.status(201).json({
      ok: true,
      data: {
        file: stored,
        url: `/uploads/${stored.filename}`
      }
    });
  } catch (err) {
    next(err);
  }
});

router.get('/', requireAuth, async (req, res, next) => {
  try {
    const rows = await db.all(
      `SELECT id, filename, original_name, mime, size, created_at
       FROM files
       WHERE uploader_id = ?
       ORDER BY datetime(created_at) DESC`,
      [req.user.id]
    );
    res.json({ ok: true, data: rows });
  } catch (err) {
    next(err);
  }
});

router.get('/:id/download', requireAuth, async (req, res, next) => {
  try {
    const file = await db.get('SELECT * FROM files WHERE id = ?', [req.params.id]);
    if (!file) {
      return res.status(404).json({ ok: false, error: 'file not found' });
    }
    if (file.uploader_id !== req.user.id) {
      return res.status(403).json({ ok: false, error: 'not your file' });
    }

    const name = req.query.name || file.filename;
    const abs = path.join(__dirname, '..', config.uploadsDir, name);
    res.sendFile(path.resolve(abs));
  } catch (err) {
    next(err);
  }
});

router.get('/:id/preview', requireAuth, async (req, res, next) => {
  try {
    const file = await db.get('SELECT * FROM files WHERE id = ?', [req.params.id]);
    if (!file) {
      return res.status(404).json({ ok: false, error: 'file not found' });
    }
    if (file.uploader_id !== req.user.id) {
      return res.status(403).json({ ok: false, error: 'not your file' });
    }

    const abs = path.join(uploadRoot, file.filename);
    res.set('Content-Type', file.mime || 'application/octet-stream');
    res.set('Content-Disposition', 'inline');
    res.sendFile(path.resolve(abs));
  } catch (err) {
    next(err);
  }
});

module.exports = router;
