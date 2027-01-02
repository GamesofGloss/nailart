// The homepage's built-in wording. Anything the admin changes is saved in site settings and wins over this.
export const DEFAULT_TEXT = {
  line1: "A Little Gloss.",
  line2: "A Lot of",
  line3: "Glam.",
  intro:
    "Your destination for handcrafted press-on nails, statement jewellery and little luxuries. Thoughtfully curated to celebrate your individuality, elevate your everyday style and add a touch of glamour to every moment.",
  showQuote: "yes",
  quote: "", // blank until there is a real one: the quote card is hidden without it
  quoteName: "",
  favTitle: "Our favourites right now",
  favIntro: "Hand-picked sets we can't stop looking at.",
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

export const homeText = (settings) => {
  const text = { ...DEFAULT_TEXT };
  for (const [key, value] of Object.entries(settings?.homeText || {})) {
    if (value?.trim()) text[key] = value;
  }
  for (const key of ["stat1", "stat2", "rating"]) if (text[key] === NO_NUMBER) text[key] = "";
  return text;
};

export const MAX_FAVOURITES = 6;

/** The sets on the homepage: the ones the admin chose, in that order. Until they choose, the first six in the shop. */
export const homeFavourites = (products, settings) => {
  const chosen = (settings?.favourites || []).map((id) => products.find((product) => product.id === id)).filter(Boolean);
  return (chosen.length ? chosen : products).slice(0, MAX_FAVOURITES);
};

export const homeReviews = (settings) => settings?.reviews || [];
