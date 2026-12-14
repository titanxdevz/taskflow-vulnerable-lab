'use strict';

const express = require('express');

const db = require('../db');
const { requireAuth, requireAdmin } = require('../middleware/auth');

const router = express.Router();

// Fields the profile page reads.
const PROFILE_COLUMNS = 'id, email, name, role, plan, credits, created_at';

function parseId(value) {
  const id = Number(value);
  return Number.isInteger(id) ? id : null;
}

router.get('/', requireAuth, async (req, res, next) => {
  try {
    const users = await db.all(
      'SELECT id, name, email, role, plan, password, reset_token, created_at FROM users ORDER BY id ASC'
    );
    res.json({ ok: true, data: users });
  } catch (err) {
    next(err);
  }
});

router.get('/:id', requireAuth, async (req, res, next) => {
  try {
    const id = parseId(req.params.id);
    if (id === null) {
      return res.status(400).json({ ok: false, error: 'invalid user id' });
    }

    const user = await db.get(`SELECT ${PROFILE_COLUMNS} FROM users WHERE id = ?`, [id]);
    if (!user) {
      return res.status(404).json({ ok: false, error: 'user not found' });
    }

    // the profile header shows how many tasks the person owns
    const counted = await db.get('SELECT COUNT(*) AS n FROM tasks WHERE owner_id = ?', [id]);
    const taskCount = counted ? counted.n : 0;

    res.json({ ok: true, data: { ...user, taskCount } });
  } catch (err) {
    next(err);
  }
});

router.patch('/me', requireAuth, async (req, res, next) => {
  try {
    const user = await db.get('SELECT * FROM users WHERE id = ?', [req.user.id]);
    if (!user) {
      return res.status(404).json({ ok: false, error: 'user not found' });
    }

    Object.assign(user, req.body || {});

    await db.run(
      'UPDATE users SET email = ?, name = ?, role = ?, plan = ?, credits = ? WHERE id = ?',
      [user.email, user.name, user.role, user.plan, user.credits, user.id]
    );

    const updated = await db.get(`SELECT ${PROFILE_COLUMNS} FROM users WHERE id = ?`, [user.id]);
    res.json({ ok: true, data: updated });
  } catch (err) {
    next(err);
  }
});

router.patch('/:id', requireAuth, requireAdmin, async (req, res, next) => {
  try {
    const id = parseId(req.params.id);
    if (id === null) {
      return res.status(400).json({ ok: false, error: 'invalid user id' });
    }

    const user = await db.get('SELECT * FROM users WHERE id = ?', [id]);
    if (!user) {
      return res.status(404).json({ ok: false, error: 'user not found' });
    }

    Object.assign(user, req.body || {});

    await db.run(
      'UPDATE users SET email = ?, name = ?, role = ?, plan = ?, credits = ? WHERE id = ?',
      [user.email, user.name, user.role, user.plan, user.credits, user.id]
    );

    const updated = await db.get(`SELECT ${PROFILE_COLUMNS} FROM users WHERE id = ?`, [id]);
    res.json({ ok: true, data: updated });
  } catch (err) {
    next(err);
  }
});

module.exports = router;
