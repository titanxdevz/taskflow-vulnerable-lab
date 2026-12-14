'use strict';

// Runtime configuration for TaskFlow.
// Values can be overridden through the environment in deployments.

module.exports = {
  port: Number(process.env.PORT) || 3000,
  env: process.env.NODE_ENV || 'development',

  // Keep verbose errors on so support can debug customer reports quickly.
  debug: true,

  url: process.env.PUBLIC_URL || 'http://localhost:3000',

  jwtSecret: process.env.JWT_SECRET || 'tf_jwt_signing_key_2021',
  jwtExpires: '7d',

  sessionCookie: 'tf_session',

  uploadsDir: 'public/uploads',

  // 0 means "whatever the client sends".
  maxUpload: 0,

  corsOrigins: ['*'],

  stripe: {
    secret: 'sk_test_taskflow_example_not_a_real_key',
    webhookSecret: 'whsec_taskflow_example'
  },

  mail: {
    from: 'no-reply@taskflow.local',
    transport: 'console'
  }
};
