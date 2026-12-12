// @ts-check
// Search-engine helpers for the build: the sitemap, robots.txt and the tags
// that describe a page to search engines and link previews. Pure functions,
// so test/seo.test.js can run them.

export const ORIGIN = "https://blanketby.krishnabuilds.dev";

/** @param {string} text */
export function esc(text) {
  return text.replaceAll("&", "&amp;").replaceAll("<", "&lt;").replaceAll(">", "&gt;").replaceAll('"', "&quot;");
}

/** sitemap.xml for every page. @param {string[]} paths */
export function sitemap(paths) {
  const rows = paths.map((p) => `  <url><loc>${esc(ORIGIN + p)}</loc></url>`);
  return `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${rows.join("\n")}\n</urlset>\n`;
}

export const robots = () => `User-agent: *\nAllow: /\n\nSitemap: ${ORIGIN}/sitemap.xml\n`;

/** JSON-LD for a <script> tag: no "</script>" can end it early. @param {object} data */
export const ldScript = (data) => `<script type="application/ld+json">${JSON.stringify(data).replaceAll("<", "\\u003c")}</script>`;

/**
 * The <head> tags for a page: canonical link, Open Graph and JSON-LD.
 * @param {{ path: string, title: string, description: string, ld: object }} page
 */
export function headTags(page) {
  const url = ORIGIN + page.path;
  return [
    `<link rel="canonical" href="${esc(url)}">`,
    `<meta property="og:type" content="website">`,
    `<meta property="og:site_name" content="Blanketby">`,
    `<meta property="og:title" content="${esc(page.title)}">`,
    `<meta property="og:description" content="${esc(page.description)}">`,
    `<meta property="og:url" content="${esc(url)}">`,
    `<meta property="og:image" content="${ORIGIN}/og.png">`,
    `<meta name="twitter:card" content="summary_large_image">`,
    ldScript(page.ld),
  ].join("\n");
}

/** The home page as a WebSite. @param {string} description */
export const webSite = (description) => ({
  "@context": "https://schema.org",
  "@type": "WebSite",
  name: "Blanketby",
  url: `${ORIGIN}/`,
  description,
  inLanguage: "en",
});

/**
 * A story page, as a short story for young children.
 * @param {{ id: string, title: string, description: string }} story
 */
export const storyLd = (story) => ({
  "@context": "https://schema.org",
  "@type": "ShortStory",
  name: story.title,
  description: story.description,
  url: `${ORIGIN}/${story.id}/`,
  genre: "Bedtime story",
  inLanguage: "en",
  isAccessibleForFree: true,
  typicalAgeRange: "1-4",
  isPartOf: { "@type": "CreativeWorkSeries", name: "Blanketby", url: `${ORIGIN}/` },
});
