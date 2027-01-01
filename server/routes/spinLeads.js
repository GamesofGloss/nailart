import express from "express";
import SpinWheelLead from "../models/SpinWheelLead.js";
import { requireAdmin } from "../middleware/auth.js";
import { clientIp, spinLimiter } from "../middleware/limits.js";
import { sendSpinResultEmail } from "../services/mailService.js";
import { WheelError, loadWheel, saveWheel, winnable, withStock } from "../services/wheel.js";
import { COUPON_VALID_DAYS, createCouponCode, pickPrize } from "../config/spinPrizes.js";
import { LOSS, conditionOf, resultOf } from "../utils/wheel.js";

const router = express.Router();

const MAX_NAME_LENGTH = 80;
const MAX_EMAIL_LENGTH = 254;

async function saveLeadWithPrize(contact) {
  // Picked here, never taken from the request
  const { prizes, lossName } = await loadWheel();
  const prize = pickPrize(winnable(prizes));
  const won = prize && (prize.stock === null ? await saveWin(contact, prize) : await withStock(prize, () => saveWin(contact, prize)));
  return won || SpinWheelLead.create({ ...contact, result: lossName });
}

async function saveWin(contact, prize) {
  const { id, kind, value, minOrder } = prize;
  const fields = { ...contact, result: resultOf(prize), condition: conditionOf(prize), prizeId: id, prize: { kind, value, minOrder } };
  const couponExpiresAt = new Date(Date.now() + COUPON_VALID_DAYS * 24 * 60 * 60 * 1000);
  for (let attempt = 1; ; attempt += 1) {
    try {
      return await SpinWheelLead.create({ ...fields, couponCode: createCouponCode(), couponExpiresAt });
    } catch (error) {
      const codeTaken = error.code === 11000 && error.keyPattern?.couponCode;
      if (!codeTaken || attempt === 5) throw error;
    }
  }
}

const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;

/** Reduces any way of writing an Indian mobile number to its 10 digits, or "" if it isn't one */
function toPhoneKey(phone) {
  const digits = phone.replace(/\D/g, "").replace(/^(?:0091|91|0)(?=\d{10}$)/, "");
  return /^[6-9]\d{9}$/.test(digits) ? digits : "";
}

/** The visitor's own earlier spin, when its answer never reached them and their browser asks again */
const findOwnSpin = ({ spinKey, email, phoneKey }) =>
  spinKey ? SpinWheelLead.findOne({ spinKey, $or: [{ email }, { phoneKey }] }) : null;

const sendSpin = (res, status, lead) =>
  res.status(status).json({
    success: true,
    alreadySpun: false,
    message: "Spin registered successfully!",
    result: lead.result,
    condition: lead.condition,
    couponCode: lead.couponCode,
    couponExpiresAt: lead.couponExpiresAt
  });

const formatLead = (lead) => ({
  id: lead._id.toString(),
  fullName: lead.fullName || "—",
  phoneNumber: lead.phoneNumber,
  email: lead.email,
  source: lead.source || "Spin the Wheel",
  result: lead.result || LOSS,
  condition: lead.condition || "",
  couponCode: lead.couponCode || "",
  couponExpiresAt: lead.couponExpiresAt || null,
  couponRedeemedAt: lead.couponRedeemedAt || null,
  consent: lead.consent,
  createdAt: lead.createdAt
});

/**
 * Public: Submit visitor contact info and claim spin
 * POST /api/spin-leads
 */
router.post("/", spinLimiter, async (req, res) => {
  let visitor;
  try {
    const { fullName = "", phoneNumber = "", email = "", consent = true } = req.body || {};
    const spinKey = /^[\w-]{32,64}$/.test(req.body?.spinKey) ? String(req.body.spinKey) : undefined;

    const trimmedPhone = String(phoneNumber || "").trim();
    const trimmedEmail = String(email || "").trim().toLowerCase();
    const trimmedName = String(fullName || "").trim().slice(0, MAX_NAME_LENGTH);

    // 1. Mandatory field checks (Email is primary identifier)
    if (!trimmedEmail) {
      return res.status(400).json({
        success: false,
        message: "Email address is required."
      });
    }

    // 2. Format validation
    // Length first: this pattern takes minutes on a very long crafted email
    if (trimmedEmail.length > MAX_EMAIL_LENGTH || !EMAIL_REGEX.test(trimmedEmail)) {
      return res.status(400).json({
        success: false,
        message: "Please enter a valid email address (e.g. name@example.com)."
      });
    }

    const phoneKey = toPhoneKey(trimmedPhone);
    if (!phoneKey) {
      return res.status(400).json({
        success: false,
        message: "Please enter a valid 10-digit Indian mobile number."
      });
    }

    visitor = { spinKey, email: trimmedEmail, phoneKey };
    const ownSpin = await findOwnSpin(visitor);
    if (ownSpin) return sendSpin(res, 200, ownSpin);

    // 3. Strict returning visitor check against database (No duplicates allowed)
    const existing = await SpinWheelLead.findOne({ $or: [{ email: trimmedEmail }, { phoneKey }] });
    if (existing) {
      return res.status(409).json({
        success: false,
        alreadySpun: true,
        message: "You have already spun the wheel!"
      });
    }

    // 4. Save unique email lead to MongoDB
    const saved = await saveLeadWithPrize({
      fullName: trimmedName,
      phoneNumber: phoneKey,
      phoneKey,
      spinKey,
      email: trimmedEmail,
      source: "Spin the Wheel",
      consent: Boolean(consent),
      ipAddress: clientIp(req)
    });

    // Not awaited: a slow mail server should not hold up the wheel
    sendSpinResultEmail(saved);

    return sendSpin(res, 201, saved);
  } catch (error) {
    if (error.code === 11000) {
      // Two tries at the same moment: the other one was saved first
      const ownSpin = await Promise.resolve(findOwnSpin(visitor)).catch(() => null);
      if (ownSpin) return sendSpin(res, 200, ownSpin);
      return res.status(409).json({
        success: false,
        alreadySpun: true,
        message: "You have already spun the wheel!"
      });
    }
    console.error("Spin lead save error:", error);
    return res.status(500).json({
      success: false,
      message: "Failed to record contact details. Please try again."
    });
  }
});

/**
 * Admin: Fetch spin leads with pagination, search, and sorting
 * GET /api/admin/spin-leads or GET /api/spin-leads (admin)
 */
router.get("/", requireAdmin, async (req, res) => {
  try {
    const page = Math.max(1, parseInt(req.query.page) || 1);
    const limit = Math.min(100, Math.max(1, parseInt(req.query.limit) || 20));
    const search = (req.query.search || "").trim();
    const sortOrder = req.query.sortOrder === "asc" ? 1 : -1;
    const sortBy = req.query.sortBy || "createdAt";

    const query = {};
    const now = new Date();
    if (req.query.status === "ready") {
      Object.assign(query, {
        couponCode: { $exists: true },
        couponRedeemedAt: { $exists: false },
        couponExpiresAt: { $gt: now }
      });
    } else if (req.query.status === "finished") {
      query.$and = [
        { couponCode: { $exists: true } },
        { $or: [{ couponRedeemedAt: { $exists: true } }, { couponExpiresAt: { $lte: now } }] }
      ];
    }
    if (search) {
      const searchRegex = new RegExp(search.replace(/[-[\]{}()*+?.,\\^$|#\s]/g, "\\$&"), "i");
      query.$or = [
        { fullName: searchRegex },
        { phoneNumber: searchRegex },
        { email: searchRegex },
        { couponCode: searchRegex }
      ];
    }

    const totalCount = await SpinWheelLead.countDocuments(query);
    const totalPages = Math.ceil(totalCount / limit) || 1;

    const leads = await SpinWheelLead.find(query)
      .sort({ [sortBy]: sortOrder, _id: sortOrder }) // _id keeps pages stable when dates tie
      .skip((page - 1) * limit)
      .limit(limit)
      .lean();

    const formatted = leads.map(formatLead);

    return res.json({
      success: true,
      leads: formatted,
      totalCount,
      page,
      totalPages,
      limit
    });
  } catch (error) {
    console.error("Admin fetch leads error:", error);
    return res.status(500).json({
      success: false,
      message: "Failed to fetch spin leads"
    });
  }
});

/**
 * Admin: Export all spin leads to CSV
 * GET /api/admin/spin-leads/export or GET /api/spin-leads/export (admin)
 */
router.get("/export", requireAdmin, async (req, res) => {
  try {
    const leads = await SpinWheelLead.find().sort({ createdAt: -1 }).lean();

    // CSV Header row
    const headers = ["ID", "Full Name", "Phone Number", "Email", "Source", "Result", "Coupon Code", "Coupon Expires", "Coupon Redeemed", "Date & Time"];

    // Escape CSV cell helper
    const escapeCsv = (str) => {
      if (str === null || str === undefined) return '""';
      // A leading apostrophe stops Excel and Sheets running a customer's text as a formula
      const clean = String(str).replace(/^(?=\s*[=+\-@])/, "'").replace(/"/g, '""');
      return `"${clean}"`;
    };

    const formatDate = (date) =>
      date ? new Date(date).toLocaleString("en-IN", { timeZone: "Asia/Kolkata" }) : "";

    const rows = leads.map((lead) => [
      escapeCsv(lead._id.toString()),
      escapeCsv(lead.fullName || ""),
      escapeCsv(lead.phoneNumber),
      escapeCsv(lead.email),
      escapeCsv(lead.source || "Spin the Wheel"),
      escapeCsv(lead.result || LOSS),
      escapeCsv(lead.couponCode || ""),
      escapeCsv(formatDate(lead.couponExpiresAt)),
      escapeCsv(formatDate(lead.couponRedeemedAt)),
      escapeCsv(formatDate(lead.createdAt))
    ]);

    const csvContent = [
      headers.join(","),
      ...rows.map((row) => row.join(","))
    ].join("\r\n");

    const filename = `games-of-gloss-spin-leads-${new Date().toISOString().slice(0, 10)}.csv`;

    res.setHeader("Content-Type", "text/csv; charset=utf-8");
    res.setHeader("Content-Disposition", `attachment; filename="${filename}"`);
    return res.status(200).send(csvContent);
  } catch (error) {
    console.error("Export leads error:", error);
    return res.status(500).json({
      success: false,
      message: "Failed to export leads to CSV"
    });
  }
});

/**
 * Admin: The wheel's prizes, chances and stock
 * GET /api/admin/spin-leads/wheel
 */
router.get("/wheel", requireAdmin, async (req, res) => {
  try {
    return res.json({ success: true, wheel: await loadWheel() });
  } catch (error) {
    console.error("Load wheel error:", error);
    return res.status(500).json({ success: false, message: "Couldn't load the wheel. Please try again." });
  }
});

/**
 * Admin: Save the wheel. Customers get it straight away; codes already won don't change.
 * PUT /api/admin/spin-leads/wheel
 * Body: { version, sections, lossName, prizes }
 */
router.put("/wheel", requireAdmin, async (req, res) => {
  try {
    return res.json({ success: true, wheel: await saveWheel(req.body) });
  } catch (error) {
    if (error instanceof WheelError) {
      return res.status(error.status).json({ success: false, message: error.message, prizeId: error.id });
    }
    console.error("Save wheel error:", error);
    return res.status(500).json({ success: false, message: "Couldn't save the wheel. Please try again." });
  }
});

/**
 * Admin: Look up one coupon by its exact code
 * GET /api/admin/spin-leads/coupon/:code
 */
router.get("/coupon/:code", requireAdmin, async (req, res) => {
  try {
    // Forgive spaces, lower case and a missing "GLOSS-", but nothing else
    const suffix = req.params.code.toUpperCase().replace(/[\s-]/g, "").replace(/^GLOSS/, "");
    const code = `GLOSS-${suffix}`;
    const lead = await SpinWheelLead.findOne({ couponCode: code }).lean();

    let status = "valid";
    if (!lead) status = "unknown";
    else if (lead.couponRedeemedAt) status = "redeemed";
    else if (lead.couponExpiresAt <= new Date()) status = "expired";

    return res.json({ success: true, status, code, lead: lead ? formatLead(lead) : null });
  } catch (error) {
    console.error("Check coupon error:", error);
    return res.status(500).json({ success: false, message: "Failed to check the code" });
  }
});

/**
 * Admin: Mark a coupon as redeemed, or undo it
 * PATCH /api/admin/spin-leads/:id/redeem
 * Body: { redeemed: boolean }
 */
router.patch("/:id/redeem", requireAdmin, async (req, res) => {
  try {
    const { id } = req.params;
    const undo = req.body?.redeemed === false;

    // Conditions live in the query so two admins can't both redeem the same code
    const lead = undo
      ? await SpinWheelLead.findOneAndUpdate(
          { _id: id, couponOrder: { $exists: false }, couponRedeemedAt: { $exists: true } },
          { $unset: { couponRedeemedAt: 1 } },
          { returnDocument: "after" }
        )
      : await SpinWheelLead.findOneAndUpdate(
          {
            _id: id,
            couponCode: { $exists: true },
            couponRedeemedAt: { $exists: false },
            couponExpiresAt: { $gt: new Date() }
          },
          { $set: { couponRedeemedAt: new Date() } },
          { returnDocument: "after" }
        );

    if (!lead) {
      return res.status(409).json({
        success: false,
        message: undo ? "This code isn't marked as redeemed." : "This code has expired or was already redeemed."
      });
    }
    return res.json({ success: true, couponRedeemedAt: lead.couponRedeemedAt || null });
  } catch (error) {
    console.error("Redeem coupon error:", error);
    return res.status(500).json({ success: false, message: "Failed to update the coupon" });
  }
});

/**
 * Admin: Delete a single lead
 * DELETE /api/admin/spin-leads/:id
 */
router.delete("/:id", requireAdmin, async (req, res) => {
  try {
    const { id } = req.params;
    const deleted = await SpinWheelLead.findOneAndDelete({ _id: id, couponOrder: { $exists: false } });
    if (!deleted) {
      return res.status(404).json({
        success: false,
        message: "Lead record not found"
      });
    }
    return res.json({
      success: true,
      message: "Lead record removed successfully"
    });
  } catch (error) {
    return res.status(500).json({
      success: false,
      message: error.message
    });
  }
});

export default router;
