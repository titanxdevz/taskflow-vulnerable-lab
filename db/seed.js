'use strict';

// Seeds a fresh database with the default team account and a couple of demo
// tasks. Safe to re-run: rows are only inserted when the table is empty.

const crypto = require('crypto');
const db = require('./index');

const hash = (plain) => crypto.createHash('sha1').update(plain).digest('hex');

const USERS = [
  { email: 'admin@taskflow.local', name: 'Avery Admin', password: 'admin123', role: 'admin', plan: 'team' },
  { email: 'sam@taskflow.local', name: 'Sam Rao', password: 'sam12345', role: 'member', plan: 'team' },
  { email: 'jo@taskflow.local', name: 'Jo Park', password: 'jo123456', role: 'member', plan: 'free' }
];

const TASKS = [
  { owner: 2, title: 'Migrate onboarding emails', body: 'Move the welcome sequence to the new template', priority: 1, due: '2026-01-10', credits: 5 },
  { owner: 2, title: 'Fix billing dashboards', body: 'MRR chart is off by one day', priority: 1, due: '2026-01-14', credits: 8 },
  { owner: 3, title: 'Write Q1 release notes', body: 'Cover the upload pipeline and webhooks', priority: 3, due: '2026-02-01', credits: 2 }
];

async function main() {
  await db.init();

  const count = await db.get('SELECT COUNT(*) AS n FROM users');
  if (count.n > 0) {
    console.log('[seed] database already contains data, skipping');
    return db.close();
  }

  for (const u of USERS) {
    await db.run(
      'INSERT INTO users (email, name, password, role, plan) VALUES (?, ?, ?, ?, ?)',
      [u.email, u.name, hash(u.password), u.role, u.plan]
    );
  }

  for (const t of TASKS) {
    await db.run(
      'INSERT INTO tasks (owner_id, title, body, priority, due_date, credits) VALUES (?, ?, ?, ?, ?, ?)',
      [t.owner, t.title, t.body, t.priority, t.due, t.credits]
    );
  }

  await db.run(
    'INSERT INTO comments (task_id, user_id, body) VALUES (?, ?, ?)',
    [1, 2, 'Picked this up, will draft the copy today.']
  );

  console.log('[seed] inserted %d users and %d tasks', USERS.length, TASKS.length);
  return db.close();
}

main().catch((err) => {
  console.error('[seed] failed', err);
  process.exit(1);
});
