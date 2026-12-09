const app = require('./src/app');
const config = require('./src/config');
const { connectDB } = require('./src/db');

// Vercel imports this file and calls the exported app as a request handler, so
// no listener is started there. Locally `npm run dev` / `npm start` boots a
// normal long-running server on PORT (default 5000).
module.exports = app;

if (require.main === module) {
  (async () => {
    try {
      await connectDB();
      console.log('[DB] connected');
    } catch (err) {
      console.error('[DB] initial connection failed:', err.message);
    }
    app.listen(config.port, () => {
      console.log(`[API] listening on http://localhost:${config.port}/api`);
    });
  })();
}
