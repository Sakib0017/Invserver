const app = require('./src/app');
const config = require('./src/config');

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
