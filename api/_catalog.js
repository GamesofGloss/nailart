import { withSlugs } from "../server/utils/slugs.js";

const API = (process.env.VITE_API_URL || "https://nailart-85il.onrender.com").replace(/\/$/, "");
const WAIT_MS = 4000; // someone may be looking at a blank page meanwhile

/** What the shop shows on a page, with addresses. Hidden nail sets are left out; hidden jewellery shows as sold out. */
export const fetchItems = async (page, wait = WAIT_MS) => {
  const response = await fetch(`${API}/api/${page === "shop" ? "products" : "jewellery"}`, { signal: AbortSignal.timeout(wait) });
  if (!response.ok) throw new Error(`The shop's server answered ${response.status}`);
  const { products } = await response.json();
  if (!Array.isArray(products)) throw new Error("The shop's server sent no list");
  const items = withSlugs(products);
  return page === "shop" ? items.filter((item) => item.isAvailable !== false) : items;
};
