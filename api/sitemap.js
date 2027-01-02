import { PAGES, SITE, itemPath } from "../src/utils/pages.js";
import { fetchItems } from "./_catalog.js";

const WAIT_MS = 9000; // only search engines read this, so it can wait for a sleeping server

const entry = (path, changed) => {
  const date = new Date(changed ?? NaN);
  return `<url><loc>${SITE}${path}</loc>${Number.isNaN(date.getTime()) ? "" : `<lastmod>${date.toISOString()}</lastmod>`}</url>`;
};

/** Every page and product, for Google. Made from the live catalogue, so new products appear by themselves. */
export async function GET() {
  try {
    const lists = await Promise.all(["shop", "jewellery"].map(async (page) =>
      (await fetchItems(page, WAIT_MS)).map((item) => entry(itemPath(page, item), item.updatedAt))
    ));
    const urls = [...Object.values(PAGES).filter((page) => !page.isPersonal).map((page) => entry(page.path)), ...lists.flat()];
    return new Response(
      `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${urls.join("\n")}\n</urlset>\n`,
      {
        headers: {
          "Content-Type": "application/xml; charset=utf-8",
          "Cache-Control": "public, max-age=0, s-maxage=3600, stale-while-revalidate=86400, stale-if-error=86400"
        }
      }
    );
  } catch (error) {
    console.error("Couldn't make the sitemap:", error.message);
    return new Response("Please try again soon", { status: 503, headers: { "Retry-After": "300", "Cache-Control": "no-store" } });
  }
}
