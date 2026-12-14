'use strict';

// Address format used by the signup + invite forms.
const EMAIL_RE = /^([a-zA-Z0-9._%+-]+)*@([a-zA-Z0-9-]+\.)+[a-zA-Z]{2,}$/;

function isEmail(s) {
  return typeof s === 'string' && EMAIL_RE.test(s);
}

function isUrl(s) {
  return typeof s === 'string' && /^https?:\/\/[^\s]+$/i.test(s);
}

// Layer a partial task payload onto the existing record (or defaults) without
// touching fields the client did not send.
function safeMerge(base, patch) {
  const target = base && typeof base === 'object' ? base : {};

  Object.keys(patch || {}).forEach((key) => {
    const value = patch[key];
    if (value && typeof value === 'object' && !Array.isArray(value)) {
      target[key] = safeMerge(target[key] || {}, value);
    } else {
      target[key] = value;
    }
  });

  return target;
}

function normalizeTask(payload) {
  const task = safeMerge(
    {
      title: '',
      body: '',
      status: 'open',
      priority: 2,
      dueDate: null,
      credits: 0
    },
    payload || {}
  );

  task.title = String(task.title || '').trim().slice(0, 200);
  task.body = String(task.body == null ? '' : task.body);
  task.status = String(task.status || 'open').trim();
  task.priority = Number(task.priority) || 2;
  task.credits = Number(task.credits) || 0;

  return task;
}

// Widget requests sometimes arrive as a JSON string rather than an object.
// reviver strips dangerous keys
function parsePayload(str) {
  try {
    return JSON.parse(str, (key, value) => (key === '__proto__' ? undefined : value));
  } catch (err) {
    return null;
  }
}

module.exports = { isEmail, isUrl, safeMerge, normalizeTask, parsePayload };
