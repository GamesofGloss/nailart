import "../config/env.js";
import jwt from "jsonwebtoken";
import AdminUser from "../models/AdminUser.js";
import { clientIp } from "./limits.js";

const JWT_SECRET = process.env.JWT_SECRET || "";
const ADMIN_USERNAME = process.env.ADMIN_USERNAME || "";

const SESSION_EXPIRED = {
  success: false,
  message: "Session expired or invalid token. Please log in again."
};

/** False once the account is gone, or its password changed after this token was issued */
async function isSessionCurrent({ username, iat }) {
  const admin = await AdminUser.findOne({ username: String(username) }).lean();
  if (!admin) return Boolean(ADMIN_USERNAME) && username === ADMIN_USERNAME;
  return iat >= Math.floor(admin.passwordUpdatedAt / 1000);
}

export const requireAdmin = async (req, res, next) => {
  const authHeader = req.headers.authorization;
  if (!authHeader || !authHeader.startsWith("Bearer ")) {
    return res.status(401).json({
      success: false,
      message: "Authentication required. Please log in as admin."
    });
  }

  let decoded;
  try {
    decoded = jwt.verify(authHeader.split(" ")[1], JWT_SECRET);
  } catch {
    return res.status(401).json(SESSION_EXPIRED);
  }

  if (decoded.role !== "admin") {
    return res.status(403).json({
      success: false,
      message: "Forbidden. Admin access required."
    });
  }

  try {
    if (!(await isSessionCurrent(decoded))) return res.status(401).json(SESSION_EXPIRED);
  } catch (error) {
    console.error("Admin session check error:", error);
    return res.status(500).json({ success: false, message: "Couldn't check your login. Please try again." });
  }

  // A record of who changed or downloaded what
  const path = req.originalUrl.split("?")[0];
  if (req.method !== "GET" || path.endsWith("/export")) {
    res.on("finish", () => {
      console.log("Admin action:", JSON.stringify({ admin: decoded.username, action: `${req.method} ${path}`, status: res.statusCode, ip: clientIp(req) }));
    });
  }

  req.admin = decoded;
  next();
};
