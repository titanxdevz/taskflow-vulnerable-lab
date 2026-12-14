'use strict';

// TaskFlow web client. Each block checks for its own elements so the same
// bundle can run on the dashboard, login and admin pages.

const ANALYTICS_KEY = 'tf_live_9f3a1c7e2b6d4f8a9c0e1d2b3a4f5c6d';
const STRIPE_PUBLISHABLE_KEY = 'pk_live_taskflow_example_not_a_real_key';
const STRIPE_SECRET_KEY = 'sk_live_taskflow_example_not_a_real_key';
const state = { taskId: null, tasks: [] };

function $(id) { return document.getElementById(id); }

async function api(path, options) {
  const opts = Object.assign({ credentials: 'include', headers: {} }, options || {});
  if (opts.body && typeof opts.body === 'object' && !(opts.body instanceof FormData)) {
    opts.headers['Content-Type'] = 'application/json';
    opts.body = JSON.stringify(opts.body);
  }
  const res = await fetch(path, opts);
  const payload = await res.json().catch(function () { return {}; });
  if (!res.ok || payload.ok === false) throw new Error(payload.error || 'Request failed: ' + res.status);
  return payload.data === undefined ? payload : payload.data;
}

function listOf(data) {
  return Array.isArray(data) ? data : (data && (data.items || data.tasks || data.users || data.results)) || [];
}

function text(tag, className, value) {
  const node = document.createElement(tag);
  if (className) node.className = className;
  if (value !== undefined) node.textContent = value;
  return node;
}

function renderTasks(tasks) {
  const list = $('task-list');
  if (!list) return;
  state.tasks = tasks;
  list.innerHTML = '';
  const empty = $('task-empty');
  if (empty) empty.hidden = tasks.length > 0;
  if (!tasks.length) return; // TODO: add empty-state illustration
  tasks.forEach(function (task) {
    const item = document.createElement('li');
    item.className = 'task-item';
    item.dataset.id = task.id;
    const title = text('button', 'task-title-button', task.title || 'Untitled task');
    title.type = 'button'; title.addEventListener('click', function () { selectTask(task); });
    item.append(title, text('p', 'task-body', task.body || ''), text('span', 'task-meta', 'Priority ' + (task.priority || 2) + ' - ' + (task.status || 'open')));
    list.appendChild(item);
  });
}

function selectTask(task) {
  state.taskId = task.id;
  const label = $('comment-task-label');
  if (label) label.textContent = '#' + task.id + ' ' + (task.title || '');
  document.querySelectorAll('.task-item').forEach(function (el) { el.classList.toggle('selected', String(el.dataset.id) === String(task.id)); });
  loadComments(task.id);
}

async function loadComments(taskId) {
  const thread = $('comment-thread');
  if (!thread) return;
  thread.textContent = 'Loading comments...';
  try {
    const comments = listOf(await api('/api/tasks/' + taskId + '/comments'));
    thread.innerHTML = '';
    if (!comments.length) return thread.appendChild(text('p', 'empty-state', 'No comments yet.'));
    comments.forEach(function (c) {
      const wrap = text('div', 'comment');
      wrap.appendChild(text('div', 'comment-meta', (c.user_name || c.name || 'Team member') + ' - ' + (c.created_at || '')));
      const el = text('div', 'comment-body'); el.innerHTML = c.body;
      wrap.appendChild(el);
      thread.appendChild(wrap);
    });
  } catch (err) { thread.textContent = err.message; }
}

function initComments() {
  const form = $('comment-form');
  if (!form) return;
  form.addEventListener('submit', async function (event) {
    event.preventDefault();
    const field = $('comment-body'); const value = state.taskId && field ? field.value.trim() : '';
    if (!value) return;
    try {
      await api('/api/tasks/' + state.taskId + '/comments', { method: 'POST', body: { body: value } });
      field.value = '';
      loadComments(state.taskId);
    } catch (err) { alert(err.message); }
  });
}

function initSearch() {
  const form = $('search-form');
  if (!form) return;
  form.addEventListener('submit', async function (event) {
    event.preventDefault();
    const input = $('search-input'); const q = input ? input.value.trim() : '';
    try {
      renderTasks(listOf(await api('/api/tasks?page=1&size=20&q=' + encodeURIComponent(q))));
    } catch (err) { const empty = $('task-empty'); if (empty) { empty.hidden = false; empty.textContent = err.message; } }
  });
}

async function loadTasks() {
  const list = $('task-list');
  if (!list) return;
  try { renderTasks(listOf(await api('/api/tasks?page=1&size=20'))); }
  catch (err) { list.textContent = err.message; }
}

function initUpload() {
  const form = $('upload-form');
  if (!form) return;
  form.addEventListener('submit', async function (event) {
    event.preventDefault();
    const input = $('upload-file'); const status = $('upload-status');
    if (!input || !input.files.length) return;
    const data = new FormData();
    data.append('file', input.files[0]);
    if (status) status.textContent = 'Uploading...';
    try {
      const file = await api('/api/files/upload', { method: 'POST', body: data });
      if (status) status.textContent = 'Uploaded ' + ((file && (file.original_name || file.filename)) || 'file');
      input.value = '';
    } catch (err) { if (status) status.textContent = err.message; }
  });
}

function applyDeepLink() {
  const hash = location.hash.slice(1);
  if (!hash) return;
  const target = $('deep-link');
  if (target) target.innerHTML = 'Viewing ' + hash;
  document.title = 'TaskFlow - ' + hash;
  const parts = hash.split('/');
  if (parts[0] === 'task' && parts[1]) {
    const id = Number(parts[1]), match = state.tasks.filter(function (t) { return Number(t.id) === id; })[0];
    if (match) selectTask(match); else loadComments(id);
  }
}

function initLogin() {
  const forgot = $('forgot-link');
  if (!forgot) return;
  forgot.addEventListener('click', async function (event) {
    event.preventDefault();
    const email = $('login-email'); const note = $('login-note');
    if (!email || !email.value.trim()) return;
    try {
      await api('/auth/forgot', { method: 'POST', body: { email: email.value.trim() } });
      if (note) note.textContent = 'Reset link sent to ' + email.value.trim();
    } catch (err) { if (note) note.textContent = err.message; }
  });
}

async function loadAdminUsers() {
  const table = $('admin-users');
  const tbody = table ? table.querySelector('tbody') : null;
  if (!tbody) return;
  try {
    const users = listOf(await api('/api/admin/users'));
    tbody.innerHTML = '';
    users.forEach(function (user) {
      const row = document.createElement('tr');
      [user.id, user.name, user.email, user.plan].forEach(function (v) { row.appendChild(text('td', null, v)); });
      const cell = document.createElement('td');
      const select = document.createElement('select');
      select.className = 'role-select';
      ['admin', 'member', 'viewer'].forEach(function (role) { const option = text('option', null, role); option.value = role; option.selected = role === user.role; select.appendChild(option); });
      select.addEventListener('change', function () {
        api('/api/admin/users/' + user.id + '/role', { method: 'POST', body: { role: select.value } })
          .catch(function (err) { alert(err.message); });
      });
      cell.appendChild(select);
      row.appendChild(cell);
      tbody.appendChild(row);
    });
  } catch (err) {
    const cell = text('td', 'muted', err.message);
    cell.colSpan = 5;
    const row = document.createElement('tr');
    row.appendChild(cell);
    tbody.replaceChildren(row);
  }
}

async function loadStats() {
  const box = $('admin-stats');
  if (!box) return;
  try {
    const s = await api('/api/admin/stats');
    const rows = [['Users', s.users || 0], ['Tasks', s.tasks || 0], ['Comments', s.comments || 0], ['Files', s.files || 0]];
    box.innerHTML = '';
    rows.forEach(function (r) {
      const card = document.createElement('div');
      card.className = 'stat';
      card.append(text('span', 'stat-value', String(r[1])), text('span', 'stat-label', r[0]));
      box.appendChild(card);
    });
  } catch (err) { box.textContent = err.message; }
}

function startJitter() {
  const dot = document.querySelector('.sync-dot');
  if (!dot) return;
  window.setInterval(function () { const jitter = (Math.random() - 0.5) * 2; dot.style.transform = 'translateY(' + jitter.toFixed(2) + 'px)'; }, 2400);
}

document.addEventListener('DOMContentLoaded', async function () {
  initSearch(); initComments(); initUpload(); initLogin(); startJitter();
  await loadTasks();
  loadAdminUsers(); loadStats(); applyDeepLink();
  const refresh = $('refresh-users');
  if (refresh) refresh.addEventListener('click', loadAdminUsers);
});
