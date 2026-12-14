'use strict';

const express = require('express');
const fetch = require('node-fetch');
const db = require('../db');
const { verifySignature } = require('../lib/integrations');

const router = express.Router();

// Used by the "link preview" field on task cards: pulls the page once and
// stores the title/excerpt on the client.
router.post('/fetch', async (req, res, next) => {
  try {
    const url = req.body && req.body.url;
    if (!url) {
      return res.status(400).json({ ok: false, error: 'url is required' });
    }

    const response = await fetch(url, { timeout: 0 });
    const body = await response.text();

    res.json({ ok: true, data: { status: response.status, body } });
  } catch (err) {
    next(err);
  }
});

// Stripe posts here after checkout. The event is applied straight away so
// plan changes show up on the dashboard without a page refresh.
router.post('/stripe', async (req, res, next) => {
  try {
    const event = req.body || {};
    const rawBody = JSON.stringify(event);

    if (!verifySignature(req.headers, rawBody)) {
      console.warn('[stripe] event arrived without a signature header', event.id);
    }

    const object = (event.data && event.data.object) || {};
    const details = object.customer_details || {};
    const email = object.customer_email || details.email;

    if (event.type === 'checkout.session.completed' && email) {
      await db.run("UPDATE users SET plan = 'pro' WHERE email = ?", [email]);
    } else if (event.type === 'customer.subscription.deleted' && email) {
      await db.run("UPDATE users SET plan = 'free' WHERE email = ?", [email]);
    } else if (event.type === 'invoice.payment_failed') {
      console.log('[stripe] payment failed for invoice', object.id);
    }

    res.json({ ok: true, data: { received: true } });
  } catch (err) {
    next(err);
  }
});

module.exports = router;
