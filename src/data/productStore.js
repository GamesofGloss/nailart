// ============================================================================
// GAMES OF GLOSS — ATELIER PRODUCT STORE (MONGODB ATLAS + IMAGEKIT SYNC)
// Centralized, persistent catalog management with MongoDB API & dynamic updates
// ============================================================================

import { fetchProductsFromDb } from "../services/api.js";

const STORAGE_KEY = "gog_products_catalog";
const STORAGE_EVENT = "gog_products_updated";

/**
 * Screenshot Reference Template: "Coquette Affair"
 * Matches the user's uploaded screenshots with all customization fields.
 */
export const COQUETTE_AFFAIR_TEMPLATE = {
  id: "coquette-affair",
  name: "Coquette Affair",
  price: 749,
  originalPrice: 1099,
  image: "/images/coquette_nail.jpg",
  gallery: [
    "/images/coquette_nail.jpg"
  ],
  badge: "Viral on Insta",
  rating: 5.0,
  reviewCount: 118,
  collection: "Coquette & Cute 🎀",
  aestheticTags: ["Coquette Princess", "Romantic Dreamer"],
  shape: "Coffin / Ballerina",
  availableShapes: ["Almond", "Square", "Coffin / Ballerina", "Oval", "Stiletto"],
  availableLengths: ["Short", "Medium", "Long", "Extra Long"],
  defaultLength: "Long",
  availableSizes: ["XS", "S", "M", "L", "Custom"],
  defaultSize: "M",
  colors: ["Blush pink and baby pink", "Pastels and lavender"],
  occasions: ["Date night", "Party or vacation", "Wedding or special occasion"],
  personalityTags: ["Cute and playful", "Expensive and luxurious", "Soft and delicate"],
  finish: "Pearlescent Sheen",
  shortDescription: "Ultra-femme French tip with 3D sculpted pearl bows and crystal halo borders.",
  longDescription:
    "For the girl who believes more is more. Coquette Affair features a crisp white micro-french on sheer baby blush, adorned with oversized 3D pearl ribbon charms and curved Swarovski crystal arches. Unapologetically feminine and dreamlike.",
  isAvailable: true,
  inclusions:
    "10 Handcrafted Press-On Nails, Professional Nail Glue, Double-Sided Adhesive Tabs, Nail Buffer, Nail Filer, Cuticle Pusher & Alcohol Prep pad(s). Reusable up to 5x with included jelly adhesive tabs",
  careTabs: {
    prep: "Push cuticles back gently & buff natural nail shine with mini buffer. Wipe each nail thoroughly with the alcohol prep pad to dehydrate oils.",
    removal: "Soak hands in warm soapy water with a few drops of cuticle oil for 10-15 minutes. Gently lift edges with the wooden cuticle stick. Never force or pull violently.",
    glueVsTabs: "Use Jelly Adhesive Tabs for temporary 3–7 day wear (completely damage-free & nails are 100% reusable). Use Professional Nail Glue for 2–3 week salon-strength wear."
  }
};

/**
 * Cat Eye Collection Signature Template: "Velvet Cat Eye Aura"
 */
export const VELVET_CATEYE_TEMPLATE = {
  id: "velvet-cateye-aura",
  name: "Velvet Cat Eye Aura",
  price: 799,
  originalPrice: 1199,
  image: "/images/velvetnoir_nail.jpg",
  gallery: [
    "/images/velvetnoir_nail.jpg"
  ],
  badge: "New Release 🔮",
  rating: 5.0,
  reviewCount: 48,
  collection: "Cat Eye Collection 🔮",
  aestheticTags: ["Cat Eye Collection", "Velvet Shimmer", "Magnetic Aura"],
  shape: "Almond",
  availableShapes: ["Almond", "Square", "Coffin / Ballerina", "Oval", "Stiletto"],
  availableLengths: ["Short", "Medium", "Long", "Extra Long"],
  defaultLength: "Medium",
  availableSizes: ["XS", "S", "M", "L", "Custom"],
  defaultSize: "M",
  colors: ["Black and burgundy", "Chrome and silver"],
  occasions: ["Party or vacation", "Date night", "Everyday wear"],
  personalityTags: ["Expensive and luxurious", "Mysterious and bold"],
  finish: "Magnetic Velvet Cat-Eye",
  shortDescription: "Multidimensional magnetic shimmer that creates an ethereal shifting light halo on smoky velvet plum.",
  longDescription:
    "Sculpted with premium Japanese magnetic pigments, Velvet Cat Eye Aura shifts dynamically under every angle of lighting. Creates an ultra-deep, velvety optical illusion that turns ordinary nails into precious gemstones.",
  isAvailable: true,
  inclusions:
    "10 Handcrafted Press-On Nails, Professional Nail Glue, Double-Sided Adhesive Tabs, Nail Buffer, Nail Filer, Cuticle Pusher & Alcohol Prep pad(s). Reusable up to 5x with included jelly adhesive tabs",
  careTabs: {
    prep: "Push cuticles back gently & buff natural nail shine with mini buffer. Wipe each nail thoroughly with the alcohol prep pad to dehydrate oils.",
    removal: "Soak hands in warm soapy water with a few drops of cuticle oil for 10-15 minutes. Gently lift edges with the wooden cuticle stick. Never force or pull violently.",
    glueVsTabs: "Use Jelly Adhesive Tabs for temporary 3–7 day wear (completely damage-free & nails are 100% reusable). Use Professional Nail Glue for 2–3 week salon-strength wear."
  }
};

export const INITIAL_PRODUCTS = [COQUETTE_AFFAIR_TEMPLATE, VELVET_CATEYE_TEMPLATE];

/**
 * Retrieve all products from localStorage cache
 */
export const getStoredProducts = () => {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(INITIAL_PRODUCTS));
      return INITIAL_PRODUCTS;
    }
    const parsed = JSON.parse(raw);
    if (Array.isArray(parsed)) {
      const hasCatEye = parsed.some(
        (p) => p.id === "velvet-cateye-aura" || p.collection?.includes("Cat Eye")
      );
      if (!hasCatEye && parsed.length > 0) {
        parsed.push(VELVET_CATEYE_TEMPLATE);
        try {
          localStorage.setItem(STORAGE_KEY, JSON.stringify(parsed));
        } catch {
          // Ignore quota error
        }
      }
      return parsed;
    }
    return INITIAL_PRODUCTS;
  } catch (err) {
    console.error("Failed to read products from localStorage:", err);
    return INITIAL_PRODUCTS;
  }
};

/**
 * Save products to cache and broadcast an update event
 */
export const saveStoredProducts = (products) => {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(products));
    window.dispatchEvent(new CustomEvent(STORAGE_EVENT, { detail: products }));
    return true;
  } catch (err) {
    console.error("Failed to save products to localStorage:", err);
    return false;
  }
};

/**
 * Load fresh products from MongoDB Atlas
 */
export const syncProductsWithDb = async () => {
  try {
    const products = await fetchProductsFromDb();
    if (Array.isArray(products)) {
      saveStoredProducts(products);
      return products;
    }
    return getStoredProducts();
  } catch (err) {
    console.warn("Could not sync with MongoDB Atlas, using cached catalog:", err.message);
    return getStoredProducts();
  }
};

/**
 * Subscribe to product catalog changes
 */
export const subscribeProducts = (callback) => {
  const handler = (event) => {
    callback(event.detail || getStoredProducts());
  };
  window.addEventListener(STORAGE_EVENT, handler);
  window.addEventListener("storage", handler);
  return () => {
    window.removeEventListener(STORAGE_EVENT, handler);
    window.removeEventListener("storage", handler);
  };
};
