import { fetchJewelleryFromDb, fetchProductsFromDb } from "../services/api.js";

const keyOf = (type, id) => `${type === "jewellery" ? "jewellery" : "nails"}:${id}`;

/** Today's price of everything in the shop */
export const fetchPrices = async () => {
  const [nails, jewellery] = await Promise.all([fetchProductsFromDb(), fetchJewelleryFromDb()]);
  return new Map([
    ...nails.map((item) => [keyOf("nails", item.id), item.price]),
    ...jewellery.map((item) => [keyOf("jewellery", item.id), item.price])
  ]);
};

/** The bag with today's prices, or the very same bag when none changed */
export const withPrices = (bag, prices) => {
  const updated = bag.map((item) => {
    const price = prices.get(keyOf(item.type, item.id));
    return price > 0 && price !== item.price ? { ...item, price } : item;
  });
  return updated.some((item, i) => item !== bag[i]) ? updated : bag;
};
