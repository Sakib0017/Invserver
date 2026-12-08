const mongoose = require('mongoose');
const config = require('./config');

// Cache the connection across serverless invocations (Vercel warm starts).
const cache = global.__ictMongooseCache || (global.__ictMongooseCache = {
  conn: null,
  promise: null,
});

async function connectDB() {
  if (cache.conn) return cache.conn;

  if (!config.mongoUri) {
    throw new Error(
      'MongoDB connection string is missing. Set MONGODB_ATLAS_URL in your environment.'
    );
  }

  if (!cache.promise) {
    mongoose.set('strictQuery', true);
    cache.promise = mongoose
      .connect(config.mongoUri, {
        serverSelectionTimeoutMS: 12000,
        maxPoolSize: 10,
      })
      .then((instance) => instance);
  }

  try {
    cache.conn = await cache.promise;
  } catch (err) {
    cache.promise = null;
    throw err;
  }

  return cache.conn;
}

module.exports = { connectDB };
