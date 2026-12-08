const app = require('./src/app');
const config = require('./src/config');
const cors = require("cors");
app.use(cors({
  origin: ["https://inventoryrepol.vercel.app", "http://localhost:5173"],
  credentials: true,
  methods: ["GET", "POST", "PUT", "PATCH", "DELETE", "OPTIONS"],
}));
app.options("*", cors()); 
// Vercel's zero-configuration Express support expects this file to export the
// app. Exporting it also makes `require('./server')` safe in serverless mode.
module.exports = app;

// Only open a listening socket when the file is executed directly, e.g.
// `node server.js`. On Vercel the module is imported, so no listener is opened.
if (require.main === module) {
  const server = app.listen(config.port, () => {
    console.log(`\n  ICT Asset Inventory API`);
    console.log(`  Running at http://localhost:${config.port}/api`);
    console.log(`  Environment: ${config.nodeEnv}\n`);
  });

  server.on('error', (err) => {
    if (err.code === 'EADDRINUSE') {
      console.error(`\n  Port ${config.port} is already in use.`);
      console.error('  Stop the other process (maybe an older dev server) or set');
      console.error('  a different PORT in server/.env, then start again.\n');
    } else {
      console.error('\n  API server error:', err.message, '\n');
    }
    process.exit(1);
  });

  process.on('unhandledRejection', (err) => {
    console.error('Unhandled rejection:', err);
    server.close(() => process.exit(1));
  });
}
