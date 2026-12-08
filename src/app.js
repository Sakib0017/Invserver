const express = require('express');
const cors = require('cors');
const helmet = require('helmet');
const config = require('./config');
const { connectDB } = require('./db');
const { notFound, errorHandler } = require('./middleware/error');

const authRoutes = require('./routes/auth');
const userRoutes = require('./routes/users');
const wingRoutes = require('./routes/wings');
const roomRoutes = require('./routes/rooms');
const assetRoutes = require('./routes/assets');
const requisitionRoutes = require('./routes/requisitions');
const dashboardRoutes = require('./routes/dashboard');
const reportRoutes = require('./routes/reports');
const seedRoutes = require('./routes/seed');

const app = express();
const allowedOrigins = [
  "https://inventoryrepol.vercel.app",
  "http://localhost:5173",
  "http://localhost:3000",
];

const corsOptions = {
  origin: (origin, cb) => {
    if (!origin || allowedOrigins.includes(origin)) return cb(null, true);
    return cb(new Error("Not allowed by CORS"));
  },
  methods: ["GET", "POST", "PUT", "PATCH", "DELETE", "OPTIONS"],
  allowedHeaders: ["Content-Type", "Authorization"],
  credentials: true,
};

app.use(cors(corsOptions));
app.options("*", cors(corsOptions)); // answer preflight explicitly

app.use(express.json());
app.disable('x-powered-by');
app.set('trust proxy', 1);

app.use(
  helmet({
    contentSecurityPolicy: false,
    crossOriginEmbedderPolicy: false,
    crossOriginResourcePolicy: { policy: 'cross-origin' },
  })
);
app.use(cors({ origin: true, optionsSuccessStatus: 200 }));
app.use(express.json({ limit: '1mb' }));
app.use(express.urlencoded({ extended: true }));

// Normalise paths when Vercel rewrites a request to the index function.
app.use((req, _res, next) => {
  if (req.url === '/api/index.js' || req.url.startsWith('/api/index.js?')) {
    req.url = req.url.replace('/api/index.js', '/api');
  }
  next();
});

const api = express.Router();

api.get('/', (_req, res) => {
  res.json({
    ok: true,
    service: 'ICT Asset Inventory API',
    version: '1.0.0',
    endpoints: {
      health: 'GET /api/health',
      login: 'POST /api/auth/login',
      requisitions: 'GET /api/requisitions',
      assets: 'GET /api/assets',
      reports: 'GET /api/reports/summary',
    },
    time: new Date().toISOString(),
  });
});

api.get('/health', (_req, res) => {
  res.json({
    ok: true,
    service: 'ICT Asset Inventory API',
    environment: config.nodeEnv,
    database: config.mongoUri ? 'configured' : 'missing',
    jwtSecret: process.env.JWT_SECRET ? 'configured' : 'default',
    seeding: config.seedKey ? 'enabled' : 'disabled',
    time: new Date().toISOString(),
  });
});

// Establish (and cache) the MongoDB connection for every API request.
api.use(async (_req, res, next) => {
  try {
    await connectDB();
    next();
  } catch (err) {
    console.error('[DB CONNECT ERROR]', err.message);
    res.status(503).json({
      message: 'Database connection failed. Please try again in a moment.',
      ...(config.nodeEnv === 'development' ? { detail: err.message } : {}),
    });
  }
});

api.use('/auth', authRoutes);
api.use('/users', userRoutes);
api.use('/wings', wingRoutes);
api.use('/rooms', roomRoutes);
api.use('/assets', assetRoutes);
api.use('/requisitions', requisitionRoutes);
api.use('/dashboard', dashboardRoutes);
api.use('/reports', reportRoutes);
api.use('/seed', seedRoutes);

api.use(notFound);

// Mount at /api for local dev and at / for rewritten serverless requests.
app.use('/api', api);
app.use('/', api);

app.use(errorHandler);

module.exports = app;
