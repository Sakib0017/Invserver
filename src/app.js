const express = require('express');
const helmet = require('helmet');
const cors = require('cors');
const mongoose = require('mongoose');

const config = require('./config');
const { connectDB } = require('./db');
const { notFound, errorHandler } = require('./middleware/error');

const app = express();

// Vercel terminates TLS and forwards requests through one proxy hop. Trusting
// that single hop keeps express-rate-limit from throwing
// ERR_ERL_UNEXPECTED_X_FORWARDED_FOR while still ignoring spoofed headers.
app.set('trust proxy', 1);

// 1) Security + CORS must run before anything that can fail, so browser
//    clients always receive readable responses (including 500s).
app.use(helmet({ crossOriginResourcePolicy: { policy: 'cross-origin' } }));

const allowedOrigins = new Set(
  [
    config.clientUrl,
    'http://localhost:5173',
    'http://127.0.0.1:5173',
    'http://localhost:4173',
    'http://localhost:3000',
  ].filter(Boolean)
);

// Any *.vercel.app origin is also accepted, which covers preview deployments
// of the client project without having to redeploy the API for each URL.
const vercelOrigin = /^https:\/\/[a-z0-9-]+(\.[a-z0-9-]+)*\.vercel\.app$/i;

app.use(
  cors({
    origin(origin, callback) {
      // Same-origin / server-to-server requests send no Origin header.
      if (!origin) return callback(null, true);
      if (allowedOrigins.has(origin) || vercelOrigin.test(origin)) {
        return callback(null, true);
      }
      return callback(null, false);
    },
    credentials: true,
    methods: ['GET', 'POST', 'PUT', 'PATCH', 'DELETE', 'OPTIONS'],
  })
);

app.use(express.json({ limit: '1mb' }));
app.use(express.urlencoded({ extended: true }));

// 2) Health check never touches the database so it stays useful when the
//    Atlas connection or an env var is misconfigured.
app.get('/api/health', (req, res) => {
  res.json({
    ok: true,
    environment: config.nodeEnv,
    database: config.mongoUri ? 'configured' : 'missing',
    dbState: mongoose.connection.readyState,
    jwtSecret: process.env.JWT_SECRET ? 'configured' : 'missing',
    seeding: config.seedKey ? 'enabled' : 'disabled',
  });
});

// 3) Every other API request needs the (cached) Mongo connection first.
//    Route handlers are mounted on /api/<resource>; the DB gate runs after the
//    routers so unknown endpoints still get a proper 404 instead of a 503.
const dbReady = async (req, res, next) => {
  try {
    await connectDB();
    next();
  } catch (err) {
    console.error('[DB] connection failed:', err.message);
    res.status(503).json({
      message: 'Database connection failed. Check MONGODB_ATLAS_URL and the Atlas network allowlist.',
    });
  }
};

app.use('/api/auth', dbReady, require('./routes/auth'));
app.use('/api/users', dbReady, require('./routes/users'));
app.use('/api/wings', dbReady, require('./routes/wings'));
app.use('/api/rooms', dbReady, require('./routes/rooms'));
app.use('/api/assets', dbReady, require('./routes/assets'));
app.use('/api/requisitions', dbReady, require('./routes/requisitions'));
app.use('/api/dashboard', dbReady, require('./routes/dashboard'));
app.use('/api/reports', dbReady, require('./routes/reports'));
app.use('/api/seed', dbReady, require('./routes/seed'));

// Root of the API project serves the static landing page from /public.
app.use(express.static(require('path').join(__dirname, '..', 'public')));

app.use('/api', notFound);

// 4) Errors are always returned as JSON.
app.use(errorHandler);

module.exports = app;
