import { FEATURED_COLLECTIONS } from "../../data/products.js";

export const COLLECTIONS = FEATURED_COLLECTIONS.map((collection) => collection.filterTag);

// Must match the types the server accepts
export const JEWELLERY_TYPES = ["Adjustable Rings", "Rotating Rings", "Necklaces", "Jhumkas", "Western Earrings"];

/** The choices a customer makes. `list` holds what's offered, `first` is the one already picked. */
export const NAIL_OPTIONS = [
  { title: "Shapes", one: "shape", list: "availableShapes", first: "shape", values: ["Almond", "Square", "Coffin / Ballerina", "Oval", "Stiletto"] },
  { title: "Lengths", one: "length", list: "availableLengths", first: "defaultLength", values: ["Short", "Medium", "Long", "Extra Long"] },
  { title: "Sizes", one: "size", list: "availableSizes", first: "defaultSize", values: ["XS", "S", "M", "L", "Custom"] }
];

export const BADGE_IDEAS = {
  nails: ["Viral on Insta", "Bestseller", "New in", "Clean Girl Staple"],
  jewellery: ["Bestseller ✨", "Anti-Tarnish", "New in"]
};

export const LINE_IDEAS = ["Handmade", "Reusable", "Glossy", "Matte"];

export const NEW_PRODUCT = {
  nails: {
    name: "",
    price: 749,
    originalPrice: 1099,
    collection: COLLECTIONS[0],
    badge: "Viral on Insta",
    shape: "Coffin / Ballerina",
    availableShapes: ["Almond", "Square", "Coffin / Ballerina", "Oval", "Stiletto"],
    defaultLength: "Long",
    availableLengths: ["Short", "Medium", "Long", "Extra Long"],
    defaultSize: "M",
    availableSizes: ["XS", "S", "M", "L", "Custom"],
    readySets: [],
    cardLine: "",
    showCardLine: true,
    shortDescription: "",
    longDescription: "",
    image: "",
    gallery: [],
    finish: "Pearlescent Sheen",
    quizTags: null,
    colors: ["Blush pink and baby pink"],
    occasions: ["Date night", "Party or vacation"],
    personalityTags: ["Cute and playful", "Soft and delicate"],
    rating: 5.0,
    reviewCount: 118,
    isAvailable: true,
    inclusions:
      "10 Handcrafted Press-On Nails, Professional Nail Glue, Double-Sided Adhesive Tabs, Nail Buffer, Nail Filer, Cuticle Pusher & Alcohol Prep pad(s). Reusable up to 5x with included jelly adhesive tabs"
  },
  jewellery: {
    name: "",
    category: JEWELLERY_TYPES[0],
    price: 899,
    originalPrice: 1299,
    badge: "Atelier Signature ✨",
    rating: 5.0,
    reviewCount: 24,
    material: "18K Gold Plated • Anti-Tarnish Stainless Steel",
    color: "Warm 18K Yellow Gold",
    size: "Adjustable Free Size",
    shortDescription: "",
    longDescription: "",
    image: "",
    gallery: [],
    isAvailable: true,
    inclusions: "Luxury Atelier Velvet Jewellery Pouch, Authenticity Card & Microfiber Polish Cloth",
    careInstructions: "Keep away from perfumes, sprays, and water. Store in your Games of Gloss pouch."
  }
};

/** The one-line text for shop cards when the person hasn't written their own */
export const shortenDescription = (text) => (text.length > 90 ? `${text.slice(0, 90).trim()}...` : text);
