import express from "express";
import SiteSettings, { DEFAULT_FEATURED_SET } from "../models/SiteSettings.js";
import { requireAdmin } from "../middleware/auth.js";

const router = express.Router();

const serializeSettings = (doc) => {
  if (!doc) {
    return {
      featuredSet: { ...DEFAULT_FEATURED_SET },
      collectionCovers: {}
    };
  }
  const coversObj =
    doc.collectionCovers instanceof Map
      ? Object.fromEntries(doc.collectionCovers)
      : doc.collectionCovers || {};

  return {
    featuredSet: {
      label: doc.featuredSet?.label || DEFAULT_FEATURED_SET.label,
      title: doc.featuredSet?.title || DEFAULT_FEATURED_SET.title,
      image: doc.featuredSet?.image || DEFAULT_FEATURED_SET.image
    },
    collectionCovers: coversObj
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
 * Admin: Update homepage featured set and collection covers
 * PUT /api/settings or PUT /api/admin/settings
 */
router.put("/", requireAdmin, async (req, res) => {
  try {
    const { featuredSet, collectionCovers } = req.body || {};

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

    const updated = await SiteSettings.findOneAndUpdate(
      { key: "default" },
      {
        $set: {
          key: "default",
          featuredSet: nextFeaturedSet,
          collectionCovers: nextCovers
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
