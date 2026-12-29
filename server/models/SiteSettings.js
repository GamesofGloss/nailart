import mongoose from "mongoose";

export const DEFAULT_FEATURED_SET = {
  label: "Featured Signature Set",
  title: "Glazed Goddess Almond",
  image: "/images/hero_nail.jpg"
};

const SiteSettingsSchema = new mongoose.Schema(
  {
    key: {
      type: String,
      default: "default",
      unique: true
    },
    featuredSet: {
      label: {
        type: String,
        trim: true,
        default: DEFAULT_FEATURED_SET.label
      },
      title: {
        type: String,
        trim: true,
        default: DEFAULT_FEATURED_SET.title
      },
      image: {
        type: String,
        trim: true,
        default: DEFAULT_FEATURED_SET.image
      }
    },
    collectionCovers: {
      type: Map,
      of: String,
      default: () => ({})
    }
  },
  {
    timestamps: true
  }
);

const SiteSettings =
  mongoose.models.SiteSettings ||
  mongoose.model("SiteSettings", SiteSettingsSchema);

export default SiteSettings;
