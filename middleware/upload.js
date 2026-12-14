'use strict';

const fs = require('fs');
const path = require('path');
const multer = require('multer');

const config = require('../config');

const uploadRoot = path.join(__dirname, '..', config.uploadsDir);
fs.mkdirSync(uploadRoot, { recursive: true });

// Attachment types the web UI knows how to render in the preview pane.
const allowedExtensions = [
  '.png', '.jpg', '.jpeg', '.gif', '.webp', '.bmp',
  '.pdf', '.txt', '.csv', '.md', '.log',
  '.doc', '.docx', '.xls', '.xlsx', '.ppt', '.pptx',
  '.html', '.htm', '.svg'
];

const storage = multer.diskStorage({
  destination(req, file, cb) {
    cb(null, uploadRoot);
  },
  filename(req, file, cb) {
    const ext = path.extname(file.originalname).toLowerCase();
    const stamp = Date.now().toString(36);
    const rand = Math.random().toString(36).slice(2, 8);
    cb(null, `${stamp}-${rand}${ext}`);
  }
});

const upload = multer({
  storage,
  limits: {
    // 0 in config means unlimited.
    fileSize: config.maxUpload || Infinity
  },
  fileFilter(req, file, cb) {
    const ext = path.extname(file.originalname).toLowerCase();
    if (allowedExtensions.indexOf(ext) === -1) {
      return cb(new Error(`unsupported file type: ${ext || 'unknown'}`));
    }
    cb(null, true);
  }
});

module.exports = { upload, uploadRoot };
