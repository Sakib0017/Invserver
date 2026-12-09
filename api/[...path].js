// Vercel catch-all serverless entry point for /api/*
// Both api/index.js and this file export the same Express app, so it works
// whichever way Vercel forwards the request path.
module.exports = require('../src/app');
