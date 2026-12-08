/* eslint-disable no-console */
const mongoose = require('mongoose');
const { connectDB } = require('../src/db');
const { seedDatabase } = require('../src/seed/seedData');

(async () => {
  try {
    console.log('Connecting to MongoDB...');
    await connectDB();
    console.log('Connected. Seeding database...');
    const result = await seedDatabase({ reset: true, log: (message) => console.log(message) });
    console.log('\nSeed finished successfully:\n');
    console.log(JSON.stringify(result, null, 2));
    await mongoose.disconnect();
    process.exit(0);
  } catch (err) {
    console.error('\nSeed failed:', err);
    await mongoose.disconnect().catch(() => {});
    process.exit(1);
  }
})();
