// Nail sets that are already made. Used by the server, the shop and the admin, so all three always agree.

const PARTS = [["shape", "availableShapes", "shape"], ["length", "availableLengths", "defaultLength"], ["size", "availableSizes", "defaultSize"]];

const unique = (values) => [...new Set(values)];
export const isSameSet = (a, b) => a.shape === b.shape && a.length === b.length && a.size === b.size;

/** Every mix of the shapes, lengths and sizes a product offers, as { shape, length, size } */
export const allSets = ({ availableShapes = [], availableLengths = [], availableSizes = [] }) =>
  availableShapes.flatMap((shape) => availableLengths.flatMap((length) => availableSizes.map((size) => ({ shape, length, size }))));

/** The sets that are already made. Empty when the product is made to order. */
export const readySets = (product) => {
  if (Array.isArray(product.readySets)) return product.readySets;
  // Saved before `readySets` existed: one of everything meant ready-made
  return PARTS.every(([, list]) => product[list]?.length === 1) ? allSets(product) : [];
};

export const isReadyMade = (product) => readySets(product).length > 0;

/** The line under the name on shop cards when the admin hasn't written one, like ["Almond", "Medium", "Size M"] */
export const autoCardLine = (product) => {
  const isReady = isReadyMade(product);
  const { availableShapes: shapes, availableLengths: lengths, availableSizes: sizes } = product;
  return [
    isReady && shapes.length > 1 ? `${shapes.length} shapes` : product.shape,
    isReady && lengths.length > 1 ? `${lengths.length} lengths` : product.defaultLength,
    isReady && (sizes.length > 1 ? `${sizes.length} sizes` : `Size ${product.defaultSize}`)
  ].filter(Boolean);
};

export const splitLine = (text) => [...new Set((text || "").split(",").map((part) => part.trim()).filter(Boolean))];

export const cardLineOf = (product) => {
  if (product.showCardLine === false) return [];
  const own = splitLine(product.cardLine);
  return own.length ? own : autoCardLine(product);
};

/** Whether a nail set still comes in this shape, length and size. Anything left out counts as the usual one. */
export const isOffered = (product, picked) => {
  const set = Object.fromEntries(PARTS.map(([part, , usual]) => [part, picked[part] || product[usual]]));
  const sets = readySets(product);
  if (sets.length) return sets.some((made) => isSameSet(made, set));
  return PARTS.every(([part, list, usual]) => !product[list]?.length || set[part] === product[usual] || product[list].includes(set[part]));
};

/** The one that's closest to what she asked for. Earlier parts of `wanted` count more: put the one she just tapped first. */
export const closestSet = (sets, wanted) => {
  const keys = Object.keys(wanted);
  const score = (set) => keys.reduce((sum, key, i) => sum + (set[key] === wanted[key] ? 2 ** (keys.length - i) : 0), 0);
  return sets.reduce((best, set) => (score(set) > score(best) ? set : best));
};

/** Makes a product's options list exactly what its ready-made sets come in */
export const matchOptions = (product) => {
  const sets = product.readySets;
  if (!sets?.length) return product;
  const first = closestSet(sets, { shape: product.shape, length: product.defaultLength, size: product.defaultSize });
  const options = PARTS.map(([part, list, usual]) => {
    const offered = unique(sets.map((set) => set[part]));
    return { [list]: (product[list] || offered).filter((value) => offered.includes(value)), [usual]: first[part] };
  });
  return Object.assign({}, product, ...options);
};
