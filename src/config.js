const path = require('path');
const dotenv = require('dotenv');

// On Vercel, environment variables are injected by the platform. A stale .env
// file must never override them, so dotenv is skipped there entirely.
if (!process.env.VERCEL) {
  // Local development: load Invserver/.env, then a repository-root .env as a
  // fallback. dotenv never overrides values that are already set, so the
  // folder-local file wins.
  dotenv.config({ path: path.resolve(__dirname, '../.env') });
  dotenv.config({ path: path.resolve(__dirname, '../../.env') });
}

const nodeEnv = process.env.NODE_ENV || 'development';
// Vercel always runs deployed functions with NODE_ENV=production, but keep the
// explicit VERCEL flag as a fallback so production-only guards are reliable.
const isProduction = nodeEnv === 'production' || process.env.VERCEL === '1';

const config = {
  nodeEnv,
  isProduction,
  port: Number(process.env.PORT) || 5000,
  mongoUri:
    process.env.MONGODB_ATLAS_URL ||
    process.env.MONGODB_URI ||
    process.env.MONGO_URL ||
    '',
  jwtSecret: process.env.JWT_SECRET || 'ict-inventory-dev-secret-change-me',
  jwtExpiresIn: process.env.JWT_EXPIRES_IN || '7d',
  clientUrl: (process.env.CLIENT_URL || 'http://localhost:5173').replace(/\/+$/, ''),
  // The default demo key is only allowed outside production. On a deployed
  // environment seeding stays disabled until SEED_KEY is set explicitly.
  seedKey: process.env.SEED_KEY || (isProduction ? '' : 'seed-ict-inventory'),
};

if (isProduction) {
  if (!process.env.JWT_SECRET) {
    console.warn(
      '[CONFIG] JWT_SECRET is not set. Add it in Vercel → Settings → Environment Variables before using authentication.'
    );
  }
  if (!config.seedKey) {
    console.warn('[CONFIG] SEED_KEY is not set. The /api/seed endpoint is disabled.');
  }
  if (!config.mongoUri) {
    console.warn(
      '[CONFIG] Mongo connection string is not set. Add MONGODB_ATLAS_URL in Vercel → Settings → Environment Variables.'
    );
  }
}

module.exports = config;
