import express from "express";
import dotenv from "dotenv";
import helmet from "helmet";
import session from "express-session";
import pgSession from "connect-pg-simple";
import rateLimit from "express-rate-limit";
import path from "path";
import { fileURLToPath } from "url";
import fs from "fs";

import pool, { initializeDatabase } from "./config/database.js";

import authRoutes from "./routes/authRoutes.js";
import { seedAdmin } from "./utils/seedAdmin.js";
import documentRoutes from "./routes/documentRoutes.js";

dotenv.config();

const app = express();
// Render runs behind a proxy.
if (process.env.NODE_ENV === "production") {
  app.set("trust proxy", 1);
}

const PORT = process.env.PORT || 5000;

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

if (!process.env.SESSION_SECRET) {
  throw new Error("SESSION_SECRET is required");
}

if (!process.env.BASE_URL) {
  throw new Error("BASE_URL is required");
}

// Local temporary directory only.
// Permanent PDFs are stored in Cloudinary.
fs.mkdirSync(path.resolve(__dirname, "../storage"), {
  recursive: true,
});

app.use(
  helmet({
    crossOriginResourcePolicy: { policy: "cross-origin" },
  })
);

app.use(express.json());
app.use(express.urlencoded({ extended: true }));

const PgSession = pgSession(session);

app.use(
  session({
    store: new PgSession({
      pool,
      tableName: "user_sessions",
      createTableIfMissing: true,
    }),
    secret: process.env.SESSION_SECRET,
    resave: false,
    saveUninitialized: false,
    cookie: {
      httpOnly: true,
      secure: process.env.NODE_ENV === "production",
      sameSite: "lax",
      maxAge: 1000 * 60 * 60 * 2,
    },
  })
);

const loginLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 10,
  standardHeaders: "draft-8",
  legacyHeaders: false,
});

// Limit repeated login attempts.
app.use("/api/auth/login", loginLimiter);

// Authentication endpoints.
app.use("/api/auth", authRoutes);

app.use("/api/documents", documentRoutes);

app.use(express.static(path.resolve(__dirname, "../public")));

// --------------------------------------------------
// FRONTEND ROUTES
// --------------------------------------------------

// Public login page
app.get(["/", "/login"], (req, res) => {
  if (req.session?.adminId) {
    return res.redirect("/dashboard");
  }

  res.sendFile(
    path.resolve(__dirname, "../public/login.html")
  );
});

// Protected administrator dashboard
app.get("/dashboard", (req, res) => {
  // Redirect unauthenticated visitors to login.
  if (!req.session?.adminId) {
    return res.redirect("/login");
  }

  // Prevent browsers from caching the protected dashboard.
  res.set("Cache-Control", "private, no-store, no-cache, must-revalidate");
  res.set("Pragma", "no-cache");
  res.set("Expires", "0");

  res.sendFile(
    path.resolve(__dirname, "../private/dashboard.html")
  );
});

// Prevent direct access to the old public dashboard URL.
app.get("/dashboard.html", (req, res) => {
  res.redirect("/dashboard");
});

app.get("/api/health", async (req, res) => {
  try {
    await pool.query("SELECT 1");

    res.json({
      success: true,
      message: "PDF QR Manager API is running",
      database: "connected",
    });
  } catch (error) {
    console.error("Health check failed:", error);

    res.status(503).json({
      success: false,
      database: "disconnected",
    });
  }
});

// Routes will be mounted here in the next step.

async function startServer() {
  try {
    await initializeDatabase();

    // Create the initial admin if one does not exist.
    await seedAdmin();

    app.listen(PORT, () => {
      console.log("----------------------------------");
      console.log("PDF QR Manager");
      console.log(`Server running on port ${PORT}`);
      console.log("----------------------------------");
    });
  } catch (error) {
    console.error("Server startup failed:", error);
    process.exit(1);
  }
}

startServer();
