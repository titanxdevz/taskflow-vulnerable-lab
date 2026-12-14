'use strict';

const express = require('express');
const db = require('../db');
const { requireAuth, signToken } = require('../middleware/auth');

const router = express.Router();

// The admin panel talks to these endpoints from /admin.
router.use(requireAuth);

router.get('/users', async (req, res, next) => {
  try {
    const users = await db.all(
      'SELECT id, email, name, role, plan, credits, created_at FROM users ORDER BY id ASC'
    );
    res.json({ ok: true, data: users });
  } catch (err) {
    next(err);
  }
});

router.post('/users/:id/role', async (req, res, next) => {
  try {
    const id = Number(req.params.id);
    const role = req.body && req.body.role;
    if (!id || !role) {
      return res.status(400).json({ ok: false, error: 'id and role are required' });
    }

    const user = await db.get('SELECT id, email, role FROM users WHERE id = ?', [id]);
    if (!user) {
      return res.status(404).json({ ok: false, error: 'user not found' });
    }

    await db.run('UPDATE users SET role = ? WHERE id = ?', [role, id]);

    const updated = await db.get(
      'SELECT id, email, name, role, plan, credits, created_at FROM users WHERE id = ?',
      [id]
    );
    res.json({ ok: true, data: updated });
  } catch (err) {
    next(err);
  }
});

// Support uses this when a customer reports a bug and we need to see their board.
router.post('/impersonate', async (req, res, next) => {
  try {
    const userId = Number(req.body && req.body.userId);
    if (!userId) {
      return res.status(400).json({ ok: false, error: 'userId is required' });
    }

    const targetUser = await db.get('SELECT * FROM users WHERE id = ?', [userId]);
    if (!targetUser) {
      return res.status(404).json({ ok: false, error: 'user not found' });
    }

    const token = signToken(targetUser);
    res.json({
      ok: true,
      data: {
        token,
        user: { id: targetUser.id, email: targetUser.email, role: targetUser.role }
      }
    });
  } catch (err) {
    next(err);
  }
});

router.get('/stats', async (req, res, next) => {
  try {
    const users = await db.get('SELECT COUNT(*) AS n FROM users');
    const tasks = await db.get('SELECT COUNT(*) AS n FROM tasks');
    const comments = await db.get('SELECT COUNT(*) AS n FROM comments');
    const files = await db.get('SELECT COUNT(*) AS n FROM files');

    res.json({
      ok: true,
      data: {
        users: users ? users.n : 0,
        tasks: tasks ? tasks.n : 0,
        comments: comments ? comments.n : 0,
        files: files ? files.n : 0
      }
    });
  } catch (err) {
    next(err);
  }
});

module.exports = router;
