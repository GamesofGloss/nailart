import { fetchJewelleryFromDb, fetchProductsFromDb } from "../services/api.js";
import { isOffered } from "../../server/utils/readyMade.js";
import { sameOr } from "./sameOr.js";

const keyOf = (type, id) => `${type === "jewellery" ? "jewellery" : "nails"}:${id}`;

/** Everything in the shop today, hidden things too */
export const fetchCatalog = async () => {
  const [nails, jewellery] = await Promise.all([fetchProductsFromDb(), fetchJewelleryFromDb()]);
  return new Map([
    ...nails.map((item) => [keyOf("nails", item.id), { ...item, type: "nails" }]),
    ...jewellery.map((item) => [keyOf("jewellery", item.id), { ...item, type: "jewellery" }])
  ]);
};

const isGone = (item) => !item || item.isAvailable === false;

/** The bag as the shop is today: new prices, and `soldOut` on anything that can't be ordered any more. The same bag when nothing changed. */
export const freshBag = (bag, catalog) => sameOr(bag, bag.map((item) => {
  const live = catalog.get(keyOf(item.type, item.id));
  const isMade = !live || live.type === "jewellery" ||
    isOffered(live, { shape: item.selectedShape, length: item.selectedLength, size: item.selectedSize });
  return {
    ...item,
    ...(live && { price: live.price > 0 ? live.price : item.price, availableSizes: live.availableSizes, readySets: live.readySets }),
    soldOut: isGone(live) ? "Out of stock" : isMade ? undefined : "Out of stock in this shape or size"
  };
}));

const idOf = (item) => item.id || item.customId || item._id;
export const isSameWish = (wish, id, type) => wish.id === id && (!wish.type || wish.type === type);
export const toWish = (item, type) => ({ ...item, id: idOf(item), type, soldOut: isGone(item) ? "Out of stock" : undefined });

/** Wishes keep a copy of the product, so one the shop has removed can still be shown. Older ones were only an id. */
export const readWishlist = (saved, products) => (Array.isArray(saved) ? saved : []).filter(Boolean).map((wish) => {
  if (typeof wish === "object") return wish;
  const product = products.find((item) => item.id === wish);
  return product ? toWish(product, "nails") : { id: wish };
});

export const freshWishlist = (wishlist, catalog) => sameOr(wishlist, wishlist.map((wish) => {
  const live = (wish.type ? [wish.type] : ["nails", "jewellery"]).map((type) => catalog.get(keyOf(type, wish.id))).find(Boolean);
  return live ? toWish(live, live.type) : { ...wish, soldOut: "Out of stock" };
}));
