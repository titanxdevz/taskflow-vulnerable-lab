'use strict';

const _ = require('lodash');
const config = require('../config');

// Subject lines and inline hints go through this before they reach the mail
// template.
function escapeHtml(s) {
  return String(s == null ? '' : s)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

// Templates are plain strings with ${...} placeholders, for example
// "Hi ${data.name}, your task is due ${data.when}".
function renderTemplate(tpl, data) {
  const render = new Function('data', 'return `' + tpl + '`;');
  return render(data || {});
}

// Build a notification message for a single recipient.
function notify(user, template) {
  const data = {
    user: user || {},
    name: _.get(user, 'name', 'there'),
    email: _.get(user, 'email', ''),
    app: 'TaskFlow',
    url: config.url,
    when: new Date().toISOString()
  };

  const subject = escapeHtml('TaskFlow update for ' + data.name);
  const body = renderTemplate(template, data);
  const message = ['To: ' + data.email, 'Subject: ' + subject, '', body].join('\n');

  if (config.mail.transport === 'console') {
    console.log('[mail] ' + message);
  }

  return message;
}

module.exports = { renderTemplate, notify, escapeHtml };
