// Used by the server, the shop and the pages Vercel makes, so all three agree on every product's address

/** "Coquette Affair 🎀" becomes "coquette-affair" */
export const slugify = (text) =>
  String(text ?? "")
    .normalize("NFKD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-|-$/g, "");

const idOf = (item) => slugify(item.customId || item.id || item._id);

/** Gives every item its address. When two share a name, the older one keeps it. Lists come newest first. */
export const withSlugs = (items) => {
  const taken = new Set();
  return [...items]
    .reverse()
    .map((item) => {
      const name = slugify(item.name) || idOf(item);
      const slug = taken.has(name) ? `${name}-${idOf(item).slice(0, 6)}` : name;
      taken.add(slug);
      return { ...item, slug };
    })
    .reverse();
};

/** The item at an address, also when the address is its id or a name it had before */
export const findBySlug = (items, slug) =>
  items.find((item) => item.slug === slug) ||
  items.find((item) => idOf(item) === slug) ||
  items.find((item) => item.oldSlugs?.includes(slug));

/** Remembers the address an item had before it was renamed, so links people saved or shared keep working */
export const keepOldSlug = async (Model, query, changes) => {
  const before = await Model.findOne(query).select("name oldSlugs").lean();
  if (!before) return changes;
  const oldSlugs = new Set(before.oldSlugs);
  if (changes.name && slugify(changes.name) !== slugify(before.name)) oldSlugs.add(slugify(before.name));
  return { ...changes, oldSlugs: [...oldSlugs].filter(Boolean) };
};
