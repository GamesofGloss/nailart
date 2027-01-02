import { isReadyMade } from "../../server/utils/readyMade.js";
import { COLORS, LOOKS, OCCASIONS, tagsOf } from "./quizMatch.js";

const named = (values) => values.map((id) => ({ id, label: id.split(" / ")[0] }));
// Older sets have no list of what they come in, so they fit every choice
const offers = (list, id) => !list?.length || list.includes(id);

/** What a customer can narrow the shop by. Colours and occasions are the ones ticked in admin under "Quiz and filters". */
export const FILTERS = [
  {
    id: "type", title: "Pre-made or made to order",
    options: [{ id: "ready", label: "Pre-made" }, { id: "order", label: "Made to order" }],
    fits: (product, id) => isReadyMade(product) === (id === "ready")
  },
  {
    id: "color", title: "Colour", options: COLORS,
    fits: (product, id) => {
      const { colors, isColorGuess } = tagsOf(product);
      return !isColorGuess && colors.includes(id);
    }
  },
  { id: "occasion", title: "Good for", options: OCCASIONS, fits: (product, id) => tagsOf(product).occasions.includes(id) },
  { id: "shape", title: "Shape", options: named(["Almond", "Square", "Coffin / Ballerina", "Oval", "Stiletto"]), fits: (product, id) => offers(product.availableShapes, id) },
  { id: "length", title: "Length", options: named(["Short", "Medium", "Long", "Extra Long"]), fits: (product, id) => offers(product.availableLengths, id) },
  {
    id: "size", title: "Size", options: named(["XS", "S", "M", "L"]),
    fits: (product, id) => offers(product.availableSizes, id) || product.availableSizes.includes("Custom")
  },
  {
    id: "price", title: "Price",
    options: [
      { id: "0-499", label: "Under ₹500" }, { id: "500-699", label: "₹500 to ₹699" },
      { id: "700-849", label: "₹700 to ₹849" }, { id: "850-", label: "₹850 and up" }
    ],
    fits: ({ price }, id) => {
      const [from, to] = id.split("-");
      return price >= Number(from) && (!to || price < Number(to) + 1);
    }
  }
];

const labels = (list, ids) => list.filter(({ id }) => ids.includes(id)).map(({ label }) => label);

/** Every word she typed has to start a word somewhere in the set's details */
const matchesSearch = (product, query) => {
  const { looks, colors, occasions } = tagsOf(product);
  const text = [
    product.name, product.collection, product.longDescription || product.shortDescription, product.shape,
    ...labels(LOOKS, looks), ...labels(COLORS, colors), ...labels(OCCASIONS, occasions)
  ].join(" ").toLowerCase().split(/[^\p{L}\p{N}]+/u);
  return query.toLowerCase().split(/[^\p{L}\p{N}]+/u).filter(Boolean).every((word) => text.some((other) => other.startsWith(word)));
};

const fitsFilters = (product, picked, except) =>
  FILTERS.every(({ id, fits }) => id === except || !picked[id]?.length || picked[id].some((option) => fits(product, option)));

/** The sets for one collection ("" for all) and one search, before the filters */
const inView = (sets, { collection, query }) =>
  sets.filter((product) => (!collection || product.collection === collection) && matchesSearch(product, query));

export const findSets = (sets, view) => inView(sets, view).filter((product) => fitsFilters(product, view.picked));

/** Collections that have sets, biggest first. The chosen one stays in the list even when it's empty. */
export const collectionsOf = (sets, chosen) => {
  const counts = new Map(chosen ? [[chosen, 0]] : []);
  sets.forEach(({ collection }) => collection && counts.set(collection, (counts.get(collection) || 0) + 1));
  return [...counts].sort((a, b) => b[1] - a[1]);
};

/** Filters that would change what she sees, each option with how many sets it leads to. Ones that lead nowhere are left out. */
export const usefulFilters = (sets, view) => {
  const shown = inView(sets, view);
  return FILTERS.map((filter) => {
    const others = shown.filter((product) => fitsFilters(product, view.picked, filter.id));
    const options = filter.options
      .filter(({ id }) => view.picked[filter.id]?.includes(id) || sets.some((product) => filter.fits(product, id)))
      .map((option) => ({ ...option, count: others.filter((product) => filter.fits(product, option.id)).length }));
    return { ...filter, options };
  }).filter(({ id, options, fits }) => view.picked[id]?.length || options.some((option) => sets.some((product) => !fits(product, option.id))));
};
