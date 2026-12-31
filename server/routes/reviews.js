import express from "express";
import mongoose from "mongoose";
import multer from "multer";
import imagekit from "../config/imagekit.js";
import { requireAdmin } from "../middleware/auth.js";
import { reviewLimiter } from "../middleware/limits.js";
import CustomerReview, { REVIEW_STATUSES } from "../models/CustomerReview.js";
import JewelleryProduct from "../models/JewelleryProduct.js";
import Product from "../models/Product.js";

const router = express.Router();

const MAX_PHOTOS = 3;
const MAX_SHOWN = 200;
const MAX_ON_HOME = 12;
const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

const clean = (value, limit) => (typeof value === "string" ? value.trim().slice(0, limit) : "");

const receivePhotos = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: 4 * 1024 * 1024, files: MAX_PHOTOS, fields: 12, fieldSize: 8 * 1024 }
}).array("photos", MAX_PHOTOS);

/** The real type of a photo from its first bytes; the name and type the browser sends can be faked */
const photoType = (buffer) => {
  if (buffer.length < 12) return null;
  if (buffer[0] === 0xff && buffer[1] === 0xd8 && buffer[2] === 0xff) return "jpg";
  if (buffer.toString("latin1", 0, 8) === "\x89PNG\r\n\x1a\n") return "png";
  if (buffer.toString("latin1", 0, 4) === "RIFF" && buffer.toString("latin1", 8, 12) === "WEBP") return "webp";
  return null;
};

/** How the customer asked for their name to be shown */
const displayName = (name, format) => {
  const parts = name.split(/\s+/);
  const initial = (word) => `${[...word][0].toUpperCase()}.`;
  const last = parts.length > 1 ? parts.at(-1) : "";
  if (format === "anonymous") return "Anonymous";
  if (format === "first") return parts[0];
  if (format === "initials") return initial(parts[0]) + (last && initial(last));
  if (format === "short") return last ? `${parts[0]} ${initial(last)}` : parts[0];
  return name;
};

const findProduct = async (id) => {
  const query = { $or: [{ customId: id }, ...(mongoose.isValidObjectId(id) ? [{ _id: id }] : [])] };
  return (await Product.findOne(query).lean()) || JewelleryProduct.findOne(query).lean();
};

// Never the full name or email
const forCustomers = (doc) => ({
  id: String(doc._id),
  rating: doc.rating,
  title: doc.title,
  review: doc.review,
  name: doc.displayName,
  photos: doc.photos.map((photo) => photo.url),
  productId: doc.productId,
  productName: doc.productName,
  productImage: doc.productImage,
  verified: doc.verified,
  reply: doc.reply,
  createdAt: doc.createdAt
});

const forAdmin = (doc) => ({
  ...forCustomers(doc),
  fullName: doc.fullName,
  email: doc.email,
  status: doc.status,
  onHome: doc.onHome
});

const countByStatus = async () => {
  const rows = await CustomerReview.aggregate([{ $group: { _id: "$status", count: { $sum: 1 } } }]);
  return Object.fromEntries(REVIEW_STATUSES.map((status) => [status, rows.find((row) => row._id === status)?.count || 0]));
};

const removePhotos = (photos) =>
  Promise.allSettled(photos.filter((photo) => photo.fileId).map((photo) => imagekit?.deleteFile(photo.fileId)));

/**
 * Public: approved reviews of one product, or the newest ones for the homepage
 * GET /api/reviews?product=<id>
 */
router.get("/", async (req, res) => {
  try {
    const product = clean(req.query.product, 120);
    const filter = product ? { status: "approved", productId: product } : { status: "approved", onHome: true };
    const [docs, scores] = await Promise.all([
      CustomerReview.find(filter).sort({ createdAt: -1 }).limit(product ? MAX_SHOWN : MAX_ON_HOME).lean(),
      CustomerReview.aggregate([{ $match: filter }, { $group: { _id: "$rating", count: { $sum: 1 } } }])
    ]);
    const stars = [5, 4, 3, 2, 1].map((rating) => ({ rating, count: scores.find((row) => row._id === rating)?.count || 0 }));
    const total = stars.reduce((sum, row) => sum + row.count, 0);
    const average = total ? stars.reduce((sum, row) => sum + row.rating * row.count, 0) / total : 0;
    return res.json({ success: true, reviews: docs.map(forCustomers), summary: { total, average, stars } });
  } catch (error) {
    console.error("Fetch reviews error:", error);
    return res.status(500).json({ success: false, message: "Couldn't load the reviews" });
  }
});

/**
 * Public: send a review. It stays private until an admin approves it.
 * POST /api/reviews (form data, with up to 3 photos)
 */
router.post(
  "/",
  reviewLimiter,
  (req, res, next) =>
    receivePhotos(req, res, (err) =>
      err ? res.status(400).json({ success: false, message: `Please add up to ${MAX_PHOTOS} photos, each under 4 MB` }) : next()
    ),
  async (req, res) => {
    const body = req.body || {};
    const thanks = () => res.status(201).json({ success: true });
    let photos = [];
    try {
      if (clean(body.website, 10)) return thanks(); // a hidden box that only bots fill in

      const rating = Number(body.rating);
      const fullName = clean(body.name, 60);
      const email = clean(body.email, 120).toLowerCase();
      const review = clean(body.review, 1000);
      const submitKey = clean(body.submitKey, 60) || undefined;
      const productId = clean(body.productId, 120);
      const files = req.files || [];

      const problem =
        (!Number.isInteger(rating) || rating < 1 || rating > 5) ? "Tap the stars to give a rating"
          : review.length < 5 ? "Write a few words about your order"
            : !fullName ? "Add your name"
              : !EMAIL.test(email) ? "Check your email address"
                : files.some((file) => !photoType(file.buffer)) ? "Photos must be JPG, PNG or WebP"
                  : "";
      if (problem) return res.status(400).json({ success: false, message: problem });

      if (submitKey && (await CustomerReview.exists({ submitKey }))) return thanks();

      const product = productId ? await findProduct(productId) : null;
      if (productId && !product) {
        return res.status(400).json({ success: false, message: "That product isn't in the shop any more. Please pick another." });
      }
      if (files.length && !imagekit) {
        return res.status(503).json({ success: false, message: "Photos can't be added right now. Remove them and send your review again." });
      }

      const uploads = await Promise.allSettled(
        files.map((file) =>
          imagekit.upload({
            file: file.buffer.toString("base64"),
            fileName: `review.${photoType(file.buffer)}`,
            folder: "/gamesofgloss/reviews",
            useUniqueFileName: true
          })
        )
      );
      photos = uploads.filter((item) => item.status === "fulfilled").map(({ value }) => ({ url: value.url, fileId: value.fileId }));
      const failed = uploads.find((item) => item.status === "rejected");
      if (failed) throw failed.reason;

      await CustomerReview.create({
        submitKey,
        rating,
        review,
        fullName,
        email,
        photos,
        title: clean(body.title, 80),
        displayName: displayName(fullName, body.nameFormat),
        productId: product ? product.customId || String(product._id) : "",
        productName: product?.name || "",
        productImage: product?.image || ""
      });
      return thanks();
    } catch (error) {
      await removePhotos(photos);
      if (error.code === 11000) return thanks(); // the same review arrived twice at once
      console.error("Save review error:", error);
      return res.status(500).json({ success: false, message: "Your review didn't send. Please try again." });
    }
  }
);

/**
 * Admin: list reviews
 * GET /api/admin/reviews/all?status=pending
 */
router.get("/all", requireAdmin, async (req, res) => {
  try {
    const status = REVIEW_STATUSES.includes(req.query.status) ? req.query.status : "pending";
    const [docs, counts] = await Promise.all([
      CustomerReview.find({ status }).sort({ createdAt: -1 }).limit(MAX_SHOWN).lean(),
      countByStatus()
    ]);
    return res.json({ success: true, reviews: docs.map(forAdmin), counts });
  } catch (error) {
    console.error("Admin reviews error:", error);
    return res.status(500).json({ success: false, message: "Couldn't load the reviews" });
  }
});

/**
 * Admin: approve, hide, reply or tag. The customer's own words can't be changed.
 * PATCH /api/admin/reviews/:id
 */
router.patch("/:id", requireAdmin, async (req, res) => {
  try {
    if (!mongoose.isValidObjectId(req.params.id)) return res.status(404).json({ success: false, message: "Review not found" });
    const { status, onHome, verified, reply } = req.body || {};
    const changes = {};
    if (REVIEW_STATUSES.includes(status)) changes.status = status;
    if (typeof onHome === "boolean") changes.onHome = onHome;
    if (typeof verified === "boolean") changes.verified = verified;
    if (typeof reply === "string") changes.reply = clean(reply, 500);
    const doc = await CustomerReview.findByIdAndUpdate(req.params.id, { $set: changes }, { returnDocument: "after" }).lean();
    if (!doc) return res.status(404).json({ success: false, message: "Review not found" });
    return res.json({ success: true, review: forAdmin(doc) });
  } catch (error) {
    console.error("Update review error:", error);
    return res.status(500).json({ success: false, message: "Couldn't save that. Please try again." });
  }
});

/**
 * Admin: delete a review and its photos
 * DELETE /api/admin/reviews/:id
 */
router.delete("/:id", requireAdmin, async (req, res) => {
  try {
    if (!mongoose.isValidObjectId(req.params.id)) return res.status(404).json({ success: false, message: "Review not found" });
    const doc = await CustomerReview.findByIdAndDelete(req.params.id).lean();
    if (doc) await removePhotos(doc.photos);
    return res.json({ success: true });
  } catch (error) {
    console.error("Delete review error:", error);
    return res.status(500).json({ success: false, message: "Couldn't delete that. Please try again." });
  }
});

export default router;
