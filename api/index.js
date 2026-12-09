// Root serverless entry point. vercel.json rewrites /api/* to this file, and
// the Express app itself mounts every route under /api.
module.exports = require('../src/app');
