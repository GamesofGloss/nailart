import { closestSet, readySets } from "../../server/utils/readyMade.js";
// Matches quiz answers to whatever is in the shop right now.
// Every set gets tags for look, colours, occasion and how much art it has. They are read from its collection,
// name and description, so a new set works in the quiz straight away. Tags the admin picks (quizTags) win.

export const LOOKS = [
  { id: "coquette", label: "Coquette", hint: "Bows, pearls, soft pink" },
  { id: "clean-girl", label: "Clean girl", hint: "Milky, glossy, barely there" },
  { id: "cat-eye", label: "Cat eye", hint: "Velvet shimmer that moves" },
  { id: "baddie", label: "Baddie", hint: "Dark, sharp, dramatic" },
  { id: "wedding", label: "Romantic", hint: "Bridal whites and sparkle" },
  { id: "chrome", label: "Chrome", hint: "Mirror shine, liquid metal" }
];

export const COLORS = [
  { id: "pink", label: "Pinks", swatch: ["#f9d3de", "#ee9db8"] },
  { id: "nude", label: "Nude and white", swatch: ["#fbf4ec", "#e3c9b6"] },
  { id: "red", label: "Reds", swatch: ["#c3203f", "#6d0d20"] },
  { id: "dark", label: "Black and wine", swatch: ["#1d181b", "#64263c"] },
  { id: "brown", label: "Browns", swatch: ["#c9a07c", "#6b4330"] },
  { id: "pastel", label: "Pastels", swatch: ["#d9c9f2", "#bfe0ea"] },
  { id: "chrome", label: "Silver and chrome", swatch: ["#f4f4f8", "#9a9aa8"] }
];

export const OCCASIONS = [
  { id: "everyday", label: "Everyday, college or work", hint: "Goes with everything" },
  { id: "date", label: "A date", hint: "Soft, pretty, a bit flirty" },
  { id: "wedding", label: "A wedding or festival", hint: "To match a full look" },
  { id: "party", label: "A party or holiday", hint: "Made to be noticed" }
];

export const ART_LEVELS = [
  { id: 0, label: "Keep it simple", hint: "Clean colour, nothing extra", image: "/images/mocha_nail.jpg" },
  { id: 1, label: "A little detail", hint: "Shimmer, tips or a soft design", image: "/images/lilac_nail.jpg" },
  { id: 2, label: "All the art", hint: "Charms, crystals and 3D", image: "/images/coquette_nail.jpg" }
];

// Looks that suit the same person, and how closely
const NEAR = {
  coquette: { wedding: 0.6, "clean-girl": 0.4 },
  "clean-girl": { wedding: 0.5, chrome: 0.4, coquette: 0.4 },
  "cat-eye": { baddie: 0.6, chrome: 0.5 },
  baddie: { "cat-eye": 0.6, chrome: 0.5 },
  wedding: { coquette: 0.6, "clean-girl": 0.5 },
  chrome: { "cat-eye": 0.5, baddie: 0.5, "clean-girl": 0.4 }
};

const words = (list) => new RegExp(`\\b(${list})(s|es|y)?\\b`, "i");

const LOOK_WORDS = {
  coquette: words("coquette|bow|ribbon|balletcore|dainty|princess"),
  "clean-girl": words("clean girl|milk|minimal|minimalist|glazed|natural|quiet luxury"),
  "cat-eye": words("cat[- ]?eye|magnetic|velvet"),
  baddie: words("baddie|thorn|spike|vamp|grunge|edg|fierce|gothic|goth|noir"),
  wedding: words("bridal|bride|wedding|lace|engagement|romantic"),
  chrome: words("chrome|mirror|metallic|molten|liquid metal")
};
const COLOR_WORDS = {
  pink: words("pink|blush|rose|ballet|bubblegum|fuchsia|magenta|peach"),
  nude: words("nude|milk|white|cream|ivory|beige|porcelain|french|sheer|vanilla"),
  red: words("red|cherr|cherry|ruby|crimson|scarlet"),
  dark: words("black|burgundy|wine|noir|oxblood|maroon|plum|obsidian|midnight"),
  brown: words("brown|mocha|coffee|latte|chocolate|caramel|espresso|cocoa"),
  pastel: words("pastel|lavender|lilac|mint|purple|baby blue|sky blue|periwinkle"),
  chrome: words("chrome|silver|mirror|metallic|holographic|platinum")
};
const OCCASION_WORDS = {
  everyday: words("everyday|every day|office|work|college|minimal|subtle|effortless|understated"),
  date: words("date|romantic|flirty|sultry|valentine|candlelit"),
  wedding: words("wedding|bridal|bride|engagement|festive|festival|diwali|mehendi|sangeet|haldi|eid"),
  party: words("party|parties|vacation|holiday|night out|club|birthday|glitter|statement")
};
const MUCH_ART = words("3d|charm|crystal|swarovski|rhinestone|pearl|bow|ribbon|hand[- ]?painted|thorn|spike|stud|gem|sculpted");
const SOME_ART = words("glitter|french|ombr[eé]|marble|shimmer|aura|chrome|cat[- ]?eye|magnetic|tip|swirl|pattern|heart|star|flower|floral|foil");
const NO_ART = words("plain|solid|simple|minimal|minimalist|single colou?r|sheer");

// Used only when the words above say nothing
const LOOK_DEFAULTS = {
  coquette: { colors: ["pink"], occasions: ["date", "party"], art: 1 },
  "clean-girl": { colors: ["nude"], occasions: ["everyday"], art: 0 },
  "cat-eye": { colors: ["dark"], occasions: ["party", "date"], art: 1 },
  baddie: { colors: ["dark"], occasions: ["party"], art: 1 },
  wedding: { colors: ["nude", "pink"], occasions: ["wedding", "date"], art: 2 },
  chrome: { colors: ["chrome"], occasions: ["party"], art: 1 }
};
const COLLECTION_WORDS = [
  ["coquette", /coquette/i], ["clean-girl", /clean/i], ["cat-eye", /cat eye/i],
  ["baddie", /baddie/i], ["wedding", /wedding|bridal/i], ["chrome", /chrome|glazed/i]
];

const found = (map, text) => Object.keys(map).filter((id) => map[id].test(text));

export const guessTags = (product) => {
  const text = [product.name, product.shortDescription, product.longDescription].filter(Boolean).join(" ");
  const home = COLLECTION_WORDS.find(([, pattern]) => pattern.test(product.collection || ""))?.[0];
  const looks = [...new Set([home, ...found(LOOK_WORDS, text)].filter(Boolean))];
  const fallback = LOOK_DEFAULTS[looks[0]] || { colors: [], occasions: [], art: 1 };
  const colors = found(COLOR_WORDS, text);
  const occasions = found(OCCASION_WORDS, text);
  return {
    looks,
    colors: colors.length ? colors : fallback.colors,
    isColorGuess: !colors.length, // nothing named a colour, so the quiz mustn't promise it
    occasions: [...new Set([...occasions, ...fallback.occasions])],
    art: MUCH_ART.test(text) ? 2 : NO_ART.test(text) ? 0 : SOME_ART.test(text) ? 1 : fallback.art
  };
};

export const tagsOf = (product) => product.quizTags || guessTags(product);

const labelOf = (list, id) => list.find((item) => item.id === id)?.label.toLowerCase();
const listText = (items) => (items.length > 1 ? `${items.slice(0, -1).join(", ")} and ${items.at(-1)}` : items[0]);

// The questions she skipped ("not sure") don't count for or against a set
const scoreSet = (product, answers) => {
  const tags = tagsOf(product);
  const reasons = [];
  let earned = 0;
  let possible = 0;
  const add = (weight, fit, reason) => {
    possible += weight;
    earned += weight * fit;
    if (reason && fit >= 0.9) reasons.push(reason);
  };

  if (answers.looks?.length) {
    const fits = answers.looks.map((look) => Math.max(0, ...tags.looks.map((id) => (id === look ? 1 : NEAR[look]?.[id] || 0))));
    const best = Math.max(...fits);
    add(32, best, `It's the ${labelOf(LOOKS, answers.looks[fits.indexOf(best)])} look you picked`);
  }
  if (answers.colors?.length) {
    const shared = answers.colors.filter((id) => tags.colors.includes(id));
    add(28, !shared.length ? 0 : tags.isColorGuess ? 0.6 : 1, shared.length && `Has your ${listText(shared.map((id) => labelOf(COLORS, id)))}`);
  }
  if (answers.art !== undefined) add(16, 1 - Math.abs(answers.art - tags.art) / 2, ["Simple, just how you like it", "A little detail, not too much", "Full of the art you love"][answers.art]);
  if (answers.occasion) {
    add(14, tags.occasions.includes(answers.occasion) ? 1 : 0, {
      everyday: "Easy to wear every day", date: "Lovely for a date", wedding: "Dressy enough for a wedding", party: "Ready for a party"
    }[answers.occasion]);
  }
  if (answers.budget) add(14, Math.max(0, 1 - Math.max(0, product.price - answers.budget) / (answers.budget * 0.4)), "Inside your budget");
  // A ready-made set only counts for what she'd get: the closest one we have to her shape and length
  const made = readySets(product);
  const set = made.length ? closestSet(made, { shape: answers.shape, length: answers.length }) : null;
  const shapes = set ? [set.shape] : product.availableShapes;
  const lengths = set ? [set.length] : product.availableLengths;
  if (answers.shape) add(5, shapes?.length && !shapes.includes(answers.shape) ? 0 : 1, `Comes in ${answers.shape.split(" / ")[0].toLowerCase()}`);
  if (answers.length) add(5, lengths?.length && !lengths.includes(answers.length) ? 0 : 1, `Comes in ${answers.length.toLowerCase()}`);

  return { product, fit: possible ? earned / possible : 0.7, isOpen: !possible, reasons };
};

const SILVER = /silver|platinum|rhodium|steel tone|white gold/i;
const PIECES_FOR = {
  everyday: /adjustable|western/i, date: /necklace|western/i, wedding: /jhumka|necklace/i, party: /rotating|western|necklace/i
};

// Two pieces, from different categories, that suit the tone of her nails and where she's going
const finishTheLook = (jewellery, answers) => {
  const wantsSilver = answers.looks?.includes("chrome") || answers.colors?.includes("chrome");
  const ranked = jewellery
    .filter((item) => item.isAvailable !== false)
    .map((item) => ({
      item,
      fit: (SILVER.test(item.color || "") === Boolean(wantsSilver) ? 2 : 0) + (PIECES_FOR[answers.occasion]?.test(item.category) ? 2 : 0)
    }))
    .sort((a, b) => b.fit - a.fit)
    .map(({ item }) => item);
  const first = ranked[0];
  return [first, ranked.find((item) => item.category !== first?.category)].filter(Boolean);
};

/** Budget choices come from today's prices, and there's no question when every set costs about the same */
export const budgetChoices = (products) => {
  const prices = products.filter((p) => p.isAvailable !== false).map((p) => p.price).sort((a, b) => a - b);
  if (prices.length < 3 || prices.at(-1) - prices[0] < 100) return [];
  const upTo = (share) => Math.ceil(prices[Math.floor((prices.length - 1) * share)] / 50) * 50;
  return [...new Set([upTo(0.34), upTo(0.67)])].filter((cap) => cap < prices.at(-1));
};

export const matchQuiz = (answers, products, jewellery = []) => {
  const live = products.filter((product) => product.isAvailable !== false);
  const sets = live.map((product) => scoreSet(product, answers)).sort((a, b) => b.fit - a.fit); // ties keep the shop's order: newest first
  const noneIn = (answers.colors || []).filter((id) => !live.some((product) => tagsOf(product).colors.includes(id)));
  return {
    sets,
    look: answers.looks?.[0] || (sets[0] && tagsOf(sets[0].product).looks[0]) || "clean-girl",
    missingColors: noneIn.map((id) => labelOf(COLORS, id)),
    jewellery: finishTheLook(jewellery, answers)
  };
};

export const matchLabel = ({ fit, isOpen }) => (isOpen ? "Our pick for you" : fit >= 0.8 ? "Perfect match" : fit >= 0.6 ? "Great match" : "Closest we have");
export const answerLabel = labelOf;
