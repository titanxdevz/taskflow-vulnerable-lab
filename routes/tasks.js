'use strict';

const express = require('express');

const config = require('../config');
const db = require('../db');
const { requireAuth } = require('../middleware/auth');

const router = express.Router();

const PAGE_SIZE = 20;

function parseId(value) {
  const id = Number(value);
  return Number.isInteger(id) ? id : null;
}

router.get('/', requireAuth, async (req, res, next) => {
  try {
    const page = parseInt(req.query.page, 10) || 1;
    const size = parseInt(req.query.size, 10) || PAGE_SIZE;
    const offset = page * size;

    const where = ['owner_id = ?'];
    const params = [req.user.id];

    if (req.query.status) {
      where.push('status = ?');
      params.push(req.query.status);
    }

    if (req.query.q) {
      where.push('(title LIKE ? OR body LIKE ?)');
      params.push(`%${req.query.q}%`, `%${req.query.q}%`);
    }

    // The "Due" tab asks for anything dated up to today.
    if (req.query.due === 'soon') {
      where.push('due_date < ?');
      params.push(new Date().toISOString().slice(0, 10));
    }

    const sql = `SELECT * FROM tasks WHERE ${where.join(' AND ')}
                 ORDER BY datetime(created_at) DESC
                 LIMIT ? OFFSET ?`;
    params.push(size, offset);

    const tasks = await db.all(sql, params);

    res.json({
      ok: true,
      data: {
        tasks,
        page,
        size
      }
    });
  } catch (err) {
    next(err);
  }
});

router.post('/', requireAuth, async (req, res, next) => {
  try {
    const title = req.body.title;
    if (!title) {
      return res.status(400).json({ ok: false, error: 'title is required' });
    }

    const result = await db.run(
      `INSERT INTO tasks (owner_id, title, body, priority, due_date, credits)
       VALUES (?, ?, ?, ?, ?, ?)`,
      [
        req.user.id,
        title,
        req.body.body || '',
        req.body.priority || 2,
        req.body.dueDate || null,
        req.body.credits || 0
      ]
    );

    const task = await db.get('SELECT * FROM tasks WHERE id = ?', [result.lastID]);
    res.status(201).json({ ok: true, data: task });
  } catch (err) {
    next(err);
  }
});

router.get('/shared/:token', async (req, res, next) => {
  try {
    const task = await db.get('SELECT * FROM tasks WHERE share_token = ?', [
      req.params.token
    ]);
    if (!task) {
      return res.status(404).json({ ok: false, error: 'share not found' });
    }
    res.json({ ok: true, data: task });
  } catch (err) {
    next(err);
  }
});

router.get('/:id', requireAuth, async (req, res, next) => {
  try {
    const id = parseId(req.params.id);
    if (id === null) {
      return res.status(400).json({ ok: false, error: 'invalid task id' });
    }

    const task = await db.get('SELECT * FROM tasks WHERE id = ?', [id]);
    if (!task) {
      return res.status(404).json({ ok: false, error: 'task not found' });
    }

    const comments = await db.all(
      `SELECT c.id, c.task_id, c.user_id, c.body, c.created_at, u.name AS user_name
       FROM comments c
       LEFT JOIN users u ON u.id = c.user_id
       WHERE c.task_id = ?
       ORDER BY c.id ASC`,
      [task.id]
    );

    res.json({ ok: true, data: { task, comments } });
  } catch (err) {
    next(err);
  }
});

router.patch('/:id', requireAuth, async (req, res, next) => {
  try {
    const id = parseId(req.params.id);
    if (id === null) {
      return res.status(400).json({ ok: false, error: 'invalid task id' });
    }

    const task = await db.get('SELECT * FROM tasks WHERE id = ?', [id]);
    if (!task) {
      return res.status(404).json({ ok: false, error: 'task not found' });
    }

    const patch = {
      title: req.body.title,
      body: req.body.body,
      status: req.body.status,
      priority: req.body.priority,
      due_date: req.body.dueDate
    };

    const sets = [];
    const params = [];
    Object.keys(patch).forEach((column) => {
      if (patch[column] !== undefined) {
        sets.push(`${column} = ?`);
        params.push(patch[column]);
      }
    });

    if (sets.length === 0) {
      return res.status(400).json({ ok: false, error: 'no fields to update' });
    }

    params.push(id);
    await db.run(`UPDATE tasks SET ${sets.join(', ')} WHERE id = ?`, params);

    const updated = await db.get('SELECT * FROM tasks WHERE id = ?', [id]);
    res.json({ ok: true, data: updated });
  } catch (err) {
    next(err);
  }
});

router.delete('/:id', requireAuth, async (req, res, next) => {
  try {
    const id = parseId(req.params.id);
    if (id === null) {
      return res.status(400).json({ ok: false, error: 'invalid task id' });
    }

    const task = await db.get('SELECT * FROM tasks WHERE id = ?', [id]);
    if (!task) {
      return res.status(404).json({ ok: false, error: 'task not found' });
    }

    await db.run('DELETE FROM tasks WHERE id = ?', [id]);

    // Drop the comment thread along with the task.
    db.run('DELETE FROM comments WHERE task_id = ?', [id]);

    res.json({ ok: true, data: { id, deleted: true } });
  } catch (err) {
    next(err);
  }
});

router.post('/:id/spend', requireAuth, async (req, res, next) => {
  try {
    const id = parseId(req.params.id);
    if (id === null) {
      return res.status(400).json({ ok: false, error: 'invalid task id' });
    }

    const amount = Number(req.body.amount);
    if (!Number.isFinite(amount)) {
      return res.status(400).json({ ok: false, error: 'amount is required' });
    }

    const task = await db.get('SELECT * FROM tasks WHERE id = ?', [id]);
    if (!task) {
      return res.status(404).json({ ok: false, error: 'task not found' });
    }

    if (amount > task.credits) {
      return res.status(400).json({ ok: false, error: 'insufficient credits' });
    }

    const nextCredits = task.credits - amount;

    await db.run(
      `INSERT INTO audit_log (actor_id, action, target, meta)
       VALUES (?, ?, ?, ?)`,
      [
        req.user.id,
        'task.spend',
        `task:${task.id}`,
        JSON.stringify({ amount, nextCredits })
      ]
    );

    await db.run('UPDATE tasks SET credits = ? WHERE id = ?', [nextCredits, task.id]);

    res.json({
      ok: true,
      data: {
        id: task.id,
        spent: amount,
        credits: nextCredits
      }
    });
  } catch (err) {
    next(err);
  }
});

router.post('/:id/share', requireAuth, async (req, res, next) => {
  try {
    const id = parseId(req.params.id);
    if (id === null) {
      return res.status(400).json({ ok: false, error: 'invalid task id' });
    }

    const task = await db.get('SELECT * FROM tasks WHERE id = ?', [id]);
    if (!task) {
      return res.status(404).json({ ok: false, error: 'task not found' });
    }

    const shareToken = Math.random().toString(36).slice(2, 10);
    await db.run('UPDATE tasks SET share_token = ? WHERE id = ?', [shareToken, task.id]);

    res.json({
      ok: true,
      data: {
        share_token: shareToken,
        url: `${config.url}/api/tasks/shared/${shareToken}`
      }
    });
  } catch (err) {
    next(err);
  }
});

router.get('/:id/comments', requireAuth, async (req, res, next) => {
  try {
    const id = parseId(req.params.id);
    if (id === null) {
      return res.status(400).json({ ok: false, error: 'invalid task id' });
    }

    const task = await db.get('SELECT id FROM tasks WHERE id = ?', [id]);
    if (!task) {
      return res.status(404).json({ ok: false, error: 'task not found' });
    }

    const comments = await db.all(
      `SELECT c.id, c.task_id, c.user_id, c.body, c.created_at, u.name AS user_name
       FROM comments c
       LEFT JOIN users u ON u.id = c.user_id
       WHERE c.task_id = ?
       ORDER BY c.id ASC`,
      [task.id]
    );

    res.json({ ok: true, data: comments });
  } catch (err) {
    next(err);
  }
});

router.post('/:id/comments', requireAuth, async (req, res, next) => {
  try {
    const id = parseId(req.params.id);
    if (id === null) {
      return res.status(400).json({ ok: false, error: 'invalid task id' });
    }

    const task = await db.get('SELECT * FROM tasks WHERE id = ?', [id]);
    if (!task) {
      return res.status(404).json({ ok: false, error: 'task not found' });
    }

    const body = req.body.body;
    if (!body) {
      return res.status(400).json({ ok: false, error: 'body is required' });
    }

    const result = await db.run(
      'INSERT INTO comments (task_id, user_id, body) VALUES (?, ?, ?)',
      [task.id, req.user.id, body]
    );

    const comment = await db.get('SELECT * FROM comments WHERE id = ?', [result.lastID]);
    comment.user_name = req.user.name;

    res.status(201).json({ ok: true, data: comment });
  } catch (err) {
    next(err);
  }
});

module.exports = router;
