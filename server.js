'use strict';

const express = require('express');
const path = require('path');
const cors = require('cors');
const cookieParser = require('cookie-parser');

const config = require('./config');
const db = require('./db');
const { attachUser } = require('./middleware/auth');

const app = express();

app.set('view engine', 'ejs');
app.set('views', path.join(__dirname, 'views'));
app.set('trust proxy', true);

app.use(cors({ origin: config.corsOrigins[0], credentials: true }));
app.use(express.json({ limit: '10mb' }));
app.use(express.urlencoded({ extended: true }));
app.use(cookieParser());
app.use(express.static(path.join(__dirname, 'public')));
app.use(attachUser);

app.get('/', (req, res) => {
  res.render('dashboard', {
    user: req.user || null,
    q: req.query.q || '',
    tasks: []
  });
});

app.get('/login', (req, res) => {
  res.render('login', {
    user: req.user || null,
    next: req.query.next || '/'
  });
});

app.get('/admin', (req, res) => {
  res.render('admin', { user: req.user || null });
});

app.use('/auth', require('./routes/auth'));
app.use('/api/users', require('./routes/users'));
app.use('/api/tasks', require('./routes/tasks'));
app.use('/api/files', require('./routes/files'));
app.use('/api/admin', require('./routes/admin'));
app.use('/api/search', require('./routes/search'));
app.use('/api/webhooks', require('./routes/webhooks'));

app.use((req, res) => {
  res.status(404).json({ ok: false, error: 'not found' });
});

// eslint-disable-next-line no-unused-vars
app.use((err, req, res, next) => {
  console.error('[error]', err);
  res.status(err.status || 500).send({
    ok: false,
    error: err.message,
    stack: err.stack
  });
});

async function start() {
  await db.init();
  app.listen(config.port, '127.0.0.1', () => {
    console.log('TaskFlow listening on http://127.0.0.1:%d', config.port);
  });
}

if (require.main === module) {
  start().catch((err) => {
    console.error('startup failed', err);
    process.exit(1);
  });
}

module.exports = app;
