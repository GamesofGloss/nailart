import "../config/env.js";
import express from "express";
import jwt from "jsonwebtoken";
import { requireAdmin } from "../middleware/auth.js";
import AdminUser, { hashPassword, verifyPassword } from "../models/AdminUser.js";

const router = express.Router();
const JWT_SECRET = process.env.JWT_SECRET || "";
const ADMIN_USERNAME = process.env.ADMIN_USERNAME || "";
const ADMIN_PASSWORD = process.env.ADMIN_PASSWORD || "";

/**
 * Admin Login Endpoint
 * POST /api/admin/login
 * Body: { username, password }
 */
router.post("/login", async (req, res) => {
  try {
    const { username, password } = req.body || {};

    if (!username || !password) {
      return res.status(400).json({
        success: false,
        message: "Username and password are required"
      });
    }

    const trimmedUser = String(username).trim();
    const dbAdmin = await AdminUser.findOne({ username: trimmedUser });

    let isValid = false;
    if (dbAdmin) {
      isValid = verifyPassword(password, dbAdmin.passwordHash);
    } else if (
      ADMIN_USERNAME &&
      ADMIN_PASSWORD &&
      trimmedUser === ADMIN_USERNAME &&
      password === ADMIN_PASSWORD
    ) {
      isValid = true;
    }

    if (!isValid) {
      return res.status(401).json({
        success: false,
        message: "Invalid admin username or password"
      });
    }

    const role = dbAdmin?.role || "admin";
    const token = jwt.sign(
      {
        username: trimmedUser,
        role
      },
      JWT_SECRET,
      { expiresIn: "7d" }
    );

    return res.json({
      success: true,
      message: "Admin authentication successful",
      token,
      user: {
        username: trimmedUser,
        role
      }
    });
  } catch (error) {
    console.error("Admin login error:", error);
    return res.status(500).json({
      success: false,
      message: "Login failed. Please try again."
    });
  }
});

/**
 * Admin: Change Password (hashed & saved in MongoDB)
 * PUT /api/admin/change-password
 * Body: { currentPassword, newPassword, confirmPassword }
 */
router.put("/change-password", requireAdmin, async (req, res) => {
  try {
    const { currentPassword, newPassword, confirmPassword } = req.body || {};

    if (!currentPassword || !newPassword || !confirmPassword) {
      return res.status(400).json({
        success: false,
        message: "Please fill in current password, new password, and confirm password."
      });
    }

    if (String(newPassword).length < 6) {
      return res.status(400).json({
        success: false,
        message: "New password must be at least 6 characters long."
      });
    }

    if (newPassword !== confirmPassword) {
      return res.status(400).json({
        success: false,
        message: "New password and confirm password do not match."
      });
    }

    if (newPassword === currentPassword) {
      return res.status(400).json({
        success: false,
        message: "New password must be different from your current password."
      });
    }

    const username = req.admin?.username || ADMIN_USERNAME;
    const dbAdmin = await AdminUser.findOne({ username });

    const currentMatches = dbAdmin
      ? verifyPassword(currentPassword, dbAdmin.passwordHash)
      : Boolean(ADMIN_PASSWORD && currentPassword === ADMIN_PASSWORD);

    if (!currentMatches) {
      return res.status(401).json({
        success: false,
        message: "Current password is incorrect."
      });
    }

    const newHash = hashPassword(newPassword);

    if (dbAdmin) {
      dbAdmin.passwordHash = newHash;
      dbAdmin.passwordUpdatedAt = new Date();
      await dbAdmin.save();
    } else {
      await AdminUser.create({
        username,
        passwordHash: newHash,
        role: req.admin?.role || "admin",
        passwordUpdatedAt: new Date()
      });
    }

    return res.json({
      success: true,
      message: "Password updated successfully!"
    });
  } catch (error) {
    console.error("Change password error:", error);
    return res.status(500).json({
      success: false,
      message: "Failed to update password. Please try again."
    });
  }
});

/**
 * Verify Current Admin Session
 * GET /api/admin/verify
 */
router.get("/verify", requireAdmin, (req, res) => {
  res.json({
    success: true,
    user: req.admin
  });
});

/**
 * Admin Logout
 * POST /api/admin/logout
 */
router.post("/logout", (req, res) => {
  res.json({
    success: true,
    message: "Logged out successfully"
  });
});

export default router;
