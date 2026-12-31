// The homepage's built-in wording. Anything the admin changes is saved in site settings and wins over this.
export const DEFAULT_TEXT = {
  line1: "A Little Gloss.",
  line2: "A Lot of",
  line3: "Glam.",
  intro:
    "Your destination for handcrafted press-on nails, statement jewellery and little luxuries. Thoughtfully curated to celebrate your individuality, elevate your everyday style and add a touch of glamour to every moment.",
  showQuote: "yes",
  quote: "Got these for my bestie’s wedding and everyone thought I spent ₹4,000 at a salon! 🤍",
  quoteName: "Tanya M. • Verified Purchase",
  reviewsTitle: "Real Nails. Real Obsessions.",
  reviewsIntro: "Over 5,000+ happy hands across India flaunting Games of Gloss press-ons.",
  showStats: "yes",
  stat1: "5,000+",
  stat1Label: "Happy hands",
  stat2: "",
  stat2Label: "Customer reviews",
  rating: "",
  ratingLabel: "Average rating"
};

// Saved in place of a number the admin has cleared, because a blank means "use the original"
export const NO_NUMBER = "-";

export const DEFAULT_REVIEWS = [
  {
    id: "1",
    name: "Aanya Sharma",
    city: "Mumbai",
    set: "Blush Crush Almond",
    rating: 5,
    review:
      "I wore these for my engagement and literally every aunt and cousin thought I went to an expensive salon in Bandra! They didn't budge the entire weekend. Absolutely obsessed! 💖",
    image: "/images/blushcrush_nail.jpg",
    verified: true
  },
  {
    id: "2",
    name: "Rhea Kapoor",
    city: "Delhi",
    set: "Glazed Goddess Medium",
    rating: 5,
    review:
      "The glazed donut chrome is unreal in person. It catches sunlight in the prettiest way. Plus, taking them off with warm water and oil was so easy with ZERO damage to my real nails.",
    image: "/images/hero_nail.jpg",
    verified: true
  },
  {
    id: "3",
    name: "Zoya Malik",
    city: "Bangalore",
    set: "Midnight Muse Stiletto",
    rating: 5,
    review:
      "The 3D molten silver cyber thorns on black ombré are art pieces! The quality is thick, structured, and does not bend at all. Ordered another set for Halloween already 🖤",
    image: "/images/baddie_nail.jpg",
    verified: true
  }
];

export const homeText = (settings) => {
  const text = { ...DEFAULT_TEXT };
  for (const [key, value] of Object.entries(settings?.homeText || {})) {
    if (value?.trim()) text[key] = value;
  }
  for (const key of ["stat1", "stat2", "rating"]) if (text[key] === NO_NUMBER) text[key] = "";
  return text;
};

export const homeReviews = (settings) => settings?.reviews || DEFAULT_REVIEWS;
