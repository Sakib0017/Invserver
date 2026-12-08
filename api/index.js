// Vercel serverless entry point for /api
// Vercel invokes this function with (req, res); an Express app is itself a
// valid handler, so it can be exported directly.
const app = require('../src/app');

module.exports = app;
