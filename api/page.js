import { readFileSync } from "node:fs";
import path from "node:path";
import { findBySlug } from "../server/utils/slugs.js";
import { itemPath, missingHead, pageHead, placeAt, safeJson, withHead } from "../src/utils/pages.js";
import { fetchItems } from "./_catalog.js";

// Gives each page its own title, photo and product details before it leaves the server,
// because WhatsApp and some search engines don't wait for the shop itself to load.

const html = readFileSync(path.join(process.cwd(), "dist", "index.html"), "utf8");

const FRESH = "public, max-age=0, s-maxage=300, stale-while-revalidate=86400, stale-if-error=86400";

const reply = (head, { status = 200, cache = FRESH, item } = {}) => {
  // The product travels with the page, so it opens before the catalogue has loaded
  const opened = item ? `<script type="application/json" id="opened-item">${safeJson(item)}</script>` : "";
  return new Response(withHead(html, head + opened), {
    status,
    headers: { "Content-Type": "text/html; charset=utf-8", "Cache-Control": cache }
  });
};

export async function GET(request) {
  const url = new URL(request.url);
  const { page, slug, isKnown } = placeAt(url.searchParams.get("path") ?? url.pathname);
  if (!isKnown) return reply(missingHead, { status: 404 });
  if (!slug) return reply(pageHead(page));

  let items;
  try {
    items = await fetchItems(page);
  } catch (error) {
    console.error("Couldn't load the catalogue:", error.message);
    // The shop still opens. 503 asks search engines to come back, not to forget the page.
    return reply(pageHead(page), { status: 503, cache: "no-store" });
  }

  const item = findBySlug(items, slug);
  if (!item) return reply(missingHead, { status: 404 });
  if (item.slug !== slug) {
    return new Response(null, { status: 308, headers: { Location: itemPath(page, item), "Cache-Control": FRESH } });
  }
  return reply(pageHead(page, item), { item });
}

