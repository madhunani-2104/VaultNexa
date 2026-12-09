const fs = require("fs");
const path = require("path");
const express = require("express");
const helmet = require("helmet");
const cors = require("cors");
const session = require("express-session");
const { MongoStore } = require("connect-mongo");
const mongoose = require("mongoose");

const { apiLimiter } = require("./middleware/rateLimiters");
const authRoutes = require("./routes/authRoutes");
const documentRoutes = require("./routes/documentRoutes");
const shareRoutes = require("./routes/shareRoutes");
const auditRoutes = require("./routes/auditRoutes");

function createApp(options = {}) {
  const app = express();
  const isProd = process.env.NODE_ENV === "production";

  app.disable("x-powered-by");

  if (isProd) {
    app.set("trust proxy", 1);
  }

  app.use(
    helmet({
      crossOriginResourcePolicy: { policy: "same-origin" },
      contentSecurityPolicy: {
        directives: {
          defaultSrc: ["'self'"],
          scriptSrc: ["'self'"],
          styleSrc: ["'self'", "'unsafe-inline'"],
          imgSrc: ["'self'", "data:", "blob:"],
          connectSrc: ["'self'", "blob:"],
          frameSrc: ["'self'", "blob:"],
          objectSrc: ["'self'", "blob:"],
          frameAncestors: ["'self'"],
          baseUri: ["'self'"],
          formAction: ["'self'"],
        },
      },
    }),
  );

  if (process.env.CLIENT_URL) {
    app.use(
      cors({
        origin: process.env.CLIENT_URL,
        credentials: true,
      }),
    );
  }

  app.use(express.json({ limit: "100kb" }));

  const sessionSecret =
    options.sessionSecret ||
    process.env.SESSION_SECRET ||
    (process.env.NODE_ENV === "test"
      ? "trustvault-test-session-secret-only"
      : null);

  if (!sessionSecret) {
    throw new Error("SESSION_SECRET environment variable is required");
  }

  const storeOptions = {
    collectionName: "sessions",
    ttl: 24 * 60 * 60,
    autoRemove: "native",
  };

  if (options.mongoClient) {
    storeOptions.client = options.mongoClient;
  } else if (options.mongoUrl || process.env.MONGODB_URI) {
    storeOptions.clientPromise = mongoose.connection
      .asPromise()
      .then((conn) => conn.getClient());
  }

  app.use(
    session({
      name: "tv.sid",
      secret: sessionSecret,
      resave: false,
      saveUninitialized: false,
      rolling: false,
      store:
        options.sessionStore ||
        (storeOptions.client || storeOptions.clientPromise
          ? MongoStore.create(storeOptions)
          : undefined),
      cookie: {
        httpOnly: true,
        sameSite: "lax",
        secure: isProd,
        maxAge: 24 * 60 * 60 * 1000,
        path: "/",
      },
    }),
  );

  app.get("/api/health", (req, res) => {
    const dbReady = mongoose.connection.readyState === 1;
    res.status(dbReady ? 200 : 503).json({
      status: dbReady ? "ok" : "degraded",
      service: "TrustVault API",
      database: mongoose.STATES[mongoose.connection.readyState] || "unknown",
      timestamp: new Date().toISOString(),
    });
  });

  app.use("/api", apiLimiter);
  app.use("/api/auth", authRoutes);
  app.use("/api/documents", documentRoutes);
  app.use("/api/shares", shareRoutes);
  app.use("/api/audit", auditRoutes);

  // Unknown API routes return JSON 404
  app.use("/api", (req, res) => {
    res.status(404).json({ error: "API endpoint not found" });
  });

  // Serve built React frontend in production / when client/dist exists
  const clientDistPath = path.resolve(__dirname, "..", "client", "dist");
  const indexHtmlPath = path.join(clientDistPath, "index.html");
  if (fs.existsSync(indexHtmlPath)) {
    app.use(express.static(clientDistPath));
    app.use((req, res, next) => {
      if (
        req.method === "GET" &&
        !req.path.startsWith("/api") &&
        req.accepts("html")
      ) {
        return res.sendFile(indexHtmlPath);
      }
      return next();
    });
  }

  app.use((req, res) => {
    res.status(404).json({ error: "Not found" });
  });

  // Centralized error handler
  app.use((err, req, res, next) => {
    if (res.headersSent) {
      return next(err);
    }
    const status = err.status || 500;
    if (status >= 500) {
      console.error(err);
    }
    return res.status(status).json({
      error:
        isProd && status >= 500
          ? "Internal server error"
          : err.message || "Internal server error",
    });
  });

  return app;
}

module.exports = { createApp };
