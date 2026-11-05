import express from "express";
import bcrypt from "bcrypt";
import pool from "../config/database.js";
import { requireAuth } from "../middleware/auth.js";

const router = express.Router();

// --------------------------------------------------
// ADMIN LOGIN
// POST /api/auth/login
// --------------------------------------------------

router.post("/login", async (req, res) => {
  try {
    const { username, password } = req.body;

    if (
      typeof username !== "string" ||
      typeof password !== "string" ||
      !username.trim() ||
      !password
    ) {
      return res.status(400).json({
        success: false,
        message: "Username and password are required",
      });
    }

    const result = await pool.query(
      `SELECT id, username, password_hash
       FROM admins
       WHERE username = $1
       LIMIT 1`,
      [username.trim()]
    );

    if (result.rowCount === 0) {
      return res.status(401).json({
        success: false,
        message: "Invalid username or password",
      });
    }

    const admin = result.rows[0];

    const passwordMatches = await bcrypt.compare(
      password,
      admin.password_hash
    );

    if (!passwordMatches) {
      return res.status(401).json({
        success: false,
        message: "Invalid username or password",
      });
    }

    // Regenerate the session to prevent session fixation.
    req.session.regenerate((error) => {
      if (error) {
        console.error("Session regeneration failed:", error);

        return res.status(500).json({
          success: false,
          message: "Unable to create login session",
        });
      }

      req.session.adminId = admin.id;
      req.session.adminUsername = admin.username;

      req.session.save((saveError) => {
        if (saveError) {
          console.error("Session save failed:", saveError);

          return res.status(500).json({
            success: false,
            message: "Unable to save login session",
          });
        }

        return res.json({
          success: true,
          message: "Login successful",
          admin: {
            id: admin.id,
            username: admin.username,
          },
        });
      });
    });
  } catch (error) {
    console.error("Admin login error:", error);

    return res.status(500).json({
      success: false,
      message: "An error occurred during login",
    });
  }
});

// --------------------------------------------------
// CHECK CURRENT SESSION
// GET /api/auth/me
// --------------------------------------------------

router.get("/me", requireAuth, (req, res) => {
  res.json({
    success: true,
    authenticated: true,
    admin: {
      id: req.session.adminId,
      username: req.session.adminUsername,
    },
  });
});

// --------------------------------------------------
// ADMIN LOGOUT
// POST /api/auth/logout
// --------------------------------------------------

router.post("/logout", requireAuth, (req, res) => {
  req.session.destroy((error) => {
    if (error) {
      console.error("Logout error:", error);

      return res.status(500).json({
        success: false,
        message: "Unable to log out",
      });
    }

    res.clearCookie("connect.sid", {
      httpOnly: true,
      secure: process.env.NODE_ENV === "production",
      sameSite: "lax",
      path: "/",
    });

    return res.json({
      success: true,
      message: "Logout successful",
    });
  });
});

export default router;