import express from "express";
import SiteSettings, { DEFAULT_FEATURED_SET } from "../models/SiteSettings.js";
import { requireAdmin } from "../middleware/auth.js";

const router = express.Router();

const TEXT_LIMITS = {
  line1: 40,
  line2: 40,
  line3: 40,
  intro: 400,
  showQuote: 3,
  quote: 200,
  quoteName: 60,
  reviewsTitle: 80,
  reviewsIntro: 200
};
const MAX_REVIEWS = 30;

const cleanText = (value, limit) => (typeof value === "string" ? value.trim().slice(0, limit) : "");

const cleanReview = (review) => ({
  id: cleanText(review?.id, 40),
  name: cleanText(review?.name, 60),
  city: cleanText(review?.city, 60),
  set: cleanText(review?.set, 80),
  review: cleanText(review?.review, 600),
  image: cleanText(review?.image, 1000),
  rating: Math.min(5, Math.max(1, Math.round(Number(review?.rating)) || 5)),
  verified: review?.verified === true
});

const toObject = (map) => (map instanceof Map ? Object.fromEntries(map) : map || {});

const serializeSettings = (doc) => {
  if (!doc) {
    return {
      featuredSet: { ...DEFAULT_FEATURED_SET },
      collectionCovers: {},
      homeText: {},
      reviews: null
    };
  }
  return {
    featuredSet: {
      label: doc.featuredSet?.label || DEFAULT_FEATURED_SET.label,
      title: doc.featuredSet?.title || DEFAULT_FEATURED_SET.title,
      image: doc.featuredSet?.image || DEFAULT_FEATURED_SET.image
    },
    collectionCovers: toObject(doc.collectionCovers),
    homeText: toObject(doc.homeText),
    reviews: doc.reviews || null
  };
};

/**
 * Public: Get homepage & storefront settings
 * GET /api/settings
 */
router.get("/", async (req, res) => {
  try {
    const doc = await SiteSettings.findOne({ key: "default" }).lean();
    return res.json({
      success: true,
      settings: serializeSettings(doc)
    });
  } catch (error) {
    console.error("Fetch site settings error:", error);
    return res.status(500).json({
      success: false,
      message: "Failed to load site settings"
    });
  }
});

/**
 * Admin: Update homepage photos, wording and reviews (only what is sent changes)
 * PUT /api/settings or PUT /api/admin/settings
 */
router.put("/", requireAdmin, async (req, res) => {
  try {
    const { featuredSet, collectionCovers, homeText, reviews } = req.body || {};

    const existing = await SiteSettings.findOne({ key: "default" });
    const current = serializeSettings(existing);

    const nextFeaturedSet = {
      label:
        typeof featuredSet?.label === "string" && featuredSet.label.trim()
          ? featuredSet.label.trim()
          : current.featuredSet.label,
      title:
        typeof featuredSet?.title === "string" && featuredSet.title.trim()
          ? featuredSet.title.trim()
          : current.featuredSet.title,
      image:
        typeof featuredSet?.image === "string" && featuredSet.image.trim()
          ? featuredSet.image.trim()
          : current.featuredSet.image
    };

    const nextCovers = { ...current.collectionCovers };
    if (collectionCovers && typeof collectionCovers === "object") {
      for (const [id, url] of Object.entries(collectionCovers)) {
        if (typeof url === "string" && url.trim()) {
          nextCovers[id] = url.trim();
        } else {
          delete nextCovers[id];
        }
      }
    }

    // A blank text goes back to the built-in wording
    const nextText = { ...current.homeText };
    for (const [key, limit] of Object.entries(TEXT_LIMITS)) {
      if (homeText?.[key] === undefined) continue;
      const value = cleanText(homeText[key], limit);
      if (value) nextText[key] = value;
      else delete nextText[key];
    }

    let nextReviews = current.reviews;
    if (reviews === null) {
      nextReviews = null;
    } else if (reviews !== undefined) {
      if (!Array.isArray(reviews) || reviews.length > MAX_REVIEWS) {
        return res.status(400).json({ success: false, message: `You can show up to ${MAX_REVIEWS} reviews` });
      }
      nextReviews = reviews.map(cleanReview);
      if (nextReviews.some((review) => !review.id || !review.name || !review.review)) {
        return res.status(400).json({ success: false, message: "Every review needs a name and some text" });
      }
    }

    const updated = await SiteSettings.findOneAndUpdate(
      { key: "default" },
      {
        $set: {
          key: "default",
          featuredSet: nextFeaturedSet,
          collectionCovers: nextCovers,
          homeText: nextText,
          reviews: nextReviews
        }
      },
      { new: true, upsert: true, runValidators: true }
    );

    return res.json({
      success: true,
      message: "Homepage settings saved to MongoDB Atlas!",
      settings: serializeSettings(updated)
    });
  } catch (error) {
    console.error("Update site settings error:", error);
    return res.status(500).json({
      success: false,
      message: error.message || "Failed to save site settings"
    });
  }
});

export default router;
