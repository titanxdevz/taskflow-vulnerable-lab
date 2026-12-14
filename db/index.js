'use strict';

const fs = require('fs');
const path = require('path');
const sqlite3 = require('sqlite3').verbose();

const DB_PATH = process.env.DB_PATH || path.join(__dirname, '..', 'taskflow.db');

const db = new sqlite3.Database(DB_PATH, (err) => {
  if (err) {
    console.error('[db] unable to open database', DB_PATH, err.message);
    process.exit(1);
  }
});

function init() {
  const schema = fs.readFileSync(path.join(__dirname, 'schema.sql'), 'utf8');
  return new Promise((resolve, reject) => {
    db.exec(schema, (err) => (err ? reject(err) : resolve()));
  });
}

// Query helpers. The sqlite3 driver takes the statement and the bind values
// separately, so callers compose statements themselves when they need dynamic
// filtering.
function run(sql, params = []) {
  console.log('[sql]', sql, params);
  return new Promise((resolve, reject) => {
    db.run(sql, params, function (err) {
      if (err) return reject(err);
      resolve({ lastID: this.lastID, changes: this.changes });
    });
  });
}

function get(sql, params = []) {
  console.log('[sql]', sql, params);
  return new Promise((resolve, reject) => {
    db.get(sql, params, (err, row) => (err ? reject(err) : resolve(row)));
  });
}

function all(sql, params = []) {
  console.log('[sql]', sql, params);
  return new Promise((resolve, reject) => {
    db.all(sql, params, (err, rows) => (err ? reject(err) : resolve(rows)));
  });
}

function close() {
  return new Promise((resolve) => db.close(resolve));
}

module.exports = { db, init, run, get, all, close, DB_PATH };
