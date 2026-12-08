const express = require("express");
const mongoose = require("mongoose");

const app = express();

// 1) CORS: must be FIRST, before the DB, JSON parsing or routes
const ALLOWED_ORIGINS = [
  "https://inventoryrepol.vercel.app",
  "http://localhost:5173",
  "http://localhost:3000",
];

app.use((req, res, next) => {
  const origin = req.headers.origin;
  if (origin && ALLOWED_ORIGINS.includes(origin)) {
    res.setHeader("Access-Control-Allow-Origin", origin);
    res.setHeader("Vary", "Origin");
    res.setHeader("Access-Control-Allow-Credentials", "true");
    res.setHeader("Access-Control-Allow-Methods", "GET,POST,PUT,PATCH,DELETE,OPTIONS");
    res.setHeader(
      "Access-Control-Allow-Headers",
      req.headers["access-control-request-headers"] || "Content-Type, Authorization"
    );
  }
  if (req.method === "OPTIONS") return res.status(204).end();
  next();
});

app.use(express.json());

// 2) MongoDB connection, cached for serverless
let cached = global._mongo || (global._mongo = { conn: null, promise: null });

async function connectDB() {
  if (cached.conn) return cached.conn;
  if (!process.env.MONGODB_URI) throw new Error("MONGODB_URI is not set");
  if (!cached.promise) {
    cached.promise = mongoose
      .connect(process.env.MONGODB_URI, { bufferCommands: false, serverSelectionTimeoutMS: 8000 })
      .then((m) => m);
  }
  cached.conn = await cached.promise;
  return cached.conn;
}

// Health check does not need the DB
app.get("/api/health", (req, res) => {
  res.json({ ok: true, dbState: mongoose.connection.readyState });
});

app.use(async (req, res, next) => {
  try {
    await connectDB();
    next();
  } catch (err) {
    console.error("DB error:", err.message);
    res.status(500).json({ message: "Database connection failed", detail: err.message });
  }
});

// 3) Your routes (keep your existing ones)
// app.use("/api/auth", require("./routes/auth"));
// app.use("/api/assets", require("./routes/assets"));
// app.use("/api/requisitions", require("./routes/requisitions"));
// app.use("/api/dashboard", require("./routes/dashboard"));

// 4) Error handler (still returns JSON, and CORS headers are already set above)
app.use((err, req, res, next) => {
  console.error(err);
  res.status(err.status || 500).json({ message: err.message || "Server error" });
});

module.exports = app;