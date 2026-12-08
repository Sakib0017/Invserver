const path = require('path');
const dotenv = require('dotenv');

// The standalone API project keeps its own server/.env. The repository-root
// .env is also loaded as a fallback so existing local monorepo setups keep
// working. dotenv never overrides values that are already set, so server/.env
// takes priority.
dotenv.config({ path: path.resolve(__dirname, '../.env') });
dotenv.config({ path: path.resolve(__dirname, '../../.env') });

const config = {
  nodeEnv: process.env.NODE_ENV || 'development',
  port: Number(process.env.PORT) || 5000,
  mongoUri:
    process.env.MONGODB_ATLAS_URL ||
    process.env.MONGODB_URI ||
    process.env.MONGO_URL ||
    '',
  jwtSecret: process.env.JWT_SECRET || 'ict-inventory-dev-secret-change-me',
  jwtExpiresIn: process.env.JWT_EXPIRES_IN || '7d',
  clientUrl: process.env.CLIENT_URL || 'http://localhost:5173',
  seedKey: process.env.SEED_KEY || 'seed-ict-inventory',
};

module.exports = config;
