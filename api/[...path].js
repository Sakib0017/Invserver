// Vercel catch-all serverless entry point for /api/*
// Both entry points export the same Express app, which mounts its routes at
// /api as well as / so it works whichever way Vercel forwards the path.
const app = require('../src/app');

module.exports = app;
