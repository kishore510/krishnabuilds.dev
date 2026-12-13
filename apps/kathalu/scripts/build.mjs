// @ts-check
// Builds Kathalu into dist/:
//   dist/index.html       the shelf of stories
//   dist/<id>/index.html  one page per story, with its data and the player inlined
//   dist/<id>/img/, dist/<id>/narration.mp3   its pictures and its voice
//   dist/fonts/           the Telugu and Latin fonts, self-hosted
//   dist/404.html, dist/sitemap.xml, dist/robots.txt
// Pages load nothing from other sites.

import { cpSync, mkdirSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { createRequire } from "node:module";

import { APP_DIR, loadStories } from "./story.mjs";

const require = createRequire(import.meta.url);
const DIST = `${APP_DIR}dist/`;
export const ORIGIN = "https://kathalu.krishnabuilds.dev";

/** @param {string} path */
const read = (path) => readFileSync(path, "utf8");

/** @param {string} text */
export const esc = (text) => text.replaceAll("&", "&amp;").replaceAll("<", "&lt;").replaceAll(">", "&gt;").replaceAll('"', "&quot;");

/** JSON that is safe inside a <script> element. @param {unknown} value */
const scriptJson = (value) => JSON.stringify(value).replaceAll("<", "\\u003c");

// The fonts, from Fontsource. Its CSS gives no unicode-range, so it is added
// here: a page with no Latin text never downloads the Latin file, and the
// reverse.
const RANGE = {
  telugu: "U+0951-0952, U+0964-0965, U+0C00-0C7F, U+1CDA, U+1CF2, U+200C-200D, U+25CC",
  latin: "U+0000-00FF, U+0131, U+0152-0153, U+02BB-02BC, U+02C6, U+02DA, U+02DC, U+2000-206F, U+20AC, U+2122, U+2191, U+2193, U+2212, U+2215, U+FEFF, U+FFFD",
};
const FONTS = [
  ["ramaraja", "telugu-400"],
  ["ramaraja", "latin-400"],
  ["mandali", "telugu-400"],
  ["mandali", "latin-400"],
  ["alegreya-sans", "latin-400"],
  ["alegreya-sans", "latin-400-italic"],
  ["alegreya-sans", "latin-700"],
];

rmSync(DIST, { recursive: true, force: true });
mkdirSync(`${DIST}fonts`, { recursive: true });
cpSync(`${APP_DIR}public`, DIST, { recursive: true });

const fontCss = FONTS.map(([pkg, face]) => {
  const css = read(require.resolve(`@fontsource/${pkg}/${face}.css`));
  const range = face.startsWith("telugu") ? RANGE.telugu : RANGE.latin;
  return css
    .replace(/src: url\(\.\/files\/([^)]+\.woff2)\) format\('woff2'\)[^;]*;/, (_, file) => {
      cpSync(require.resolve(`@fontsource/${pkg}/files/${file}`), `${DIST}fonts/${file}`);
      return `src: url(/fonts/${file}) format('woff2');\n  unicode-range: ${range};`;
    })
    .trim();
}).join("\n");

const shell = read(`${APP_DIR}src/page.html`);
const styles = [fontCss, read(require.resolve("@krishnabuilds/tokens/tokens.css")), read(`${APP_DIR}src/kathalu.css`)].join("\n");
const prepaint = read(`${APP_DIR}src/prepaint.js`).trim();
const player = read(`${APP_DIR}src/player.js`);

/** @param {{ lang?: string, title: string, description: string, head?: string, body: string }} page */
function render(page) {
  /** @type {Record<string, string>} */
  const slots = {
    lang: page.lang ?? "en",
    prepaint,
    title: esc(page.title),
    description: esc(page.description),
    head: page.head ?? `<meta name="robots" content="noindex">`,
    styles,
    body: page.body,
  };
  return shell.replace(/\{\{(\w+)\}\}/g, (_, key) => {
    if (!(key in slots)) throw new Error(`page.html: unknown slot {{${key}}}`);
    return slots[key];
  });
}

/** Canonical, link-preview and JSON-LD tags. @param {string} path @param {string} title @param {string} description @param {object} ld */
function headTags(path, title, description, ld) {
  const url = ORIGIN + path;
  return [
    `<link rel="canonical" href="${esc(url)}">`,
    `<meta property="og:type" content="website">`,
    `<meta property="og:site_name" content="Kathalu">`,
    `<meta property="og:title" content="${esc(title)}">`,
    `<meta property="og:description" content="${esc(description)}">`,
    `<meta property="og:url" content="${esc(url)}">`,
    `<meta property="og:image" content="${ORIGIN}/og.jpg">`,
    `<meta name="twitter:card" content="summary_large_image">`,
    `<script type="application/ld+json">${scriptJson(ld)}</script>`,
  ].join("\n");
}

const footer = (credit = "") => `<footer class="k-foot">
${credit ? `<p>${esc(credit)} The pictures are AI-generated in the style of 1990s Indian story magazines.</p>\n` : ""}<p><a href="https://krishnabuilds.dev">Made at krishnabuilds.dev</a></p>
</footer>`;

const stories = loadStories();

for (const { story, dir } of stories) {
  const out = `${DIST}${story.id}/`;
  mkdirSync(out, { recursive: true });
  cpSync(`${dir}img`, `${out}img`, { recursive: true });
  cpSync(`${dir}${story.narration.file}`, `${out}${story.narration.file}`);
  const m = Math.round(story.narration.seconds / 60);
  const imgs = story.scenes.map((s, i) => `<img src="img/${s.img}" alt="${esc(s.alt)}"${i ? ` loading="lazy"` : ` class="on"`}>`).join("\n");
  const rows = story.scenes
    .map((s, i) => `<div class="k-row"><img src="img/${s.img}" alt="Play scene ${i + 1}" data-i="${i}" loading="lazy" tabindex="0"><p class="te" lang="te">${esc(s.te)}</p><p class="en">${esc(s.en)}</p></div>`)
    .join("\n");
  const data = { scenes: story.scenes.map(({ t, fx, cam, en }) => ({ t, fx, cam, en })), cues: story.cues, lightning: story.lightning ?? [], moral: story.moral, narration: story.narration };
  const title = `${story.title} · ${story.titleEn}`;
  writeFileSync(
    `${out}index.html`,
    render({
      title: `${title} · Kathalu`,
      description: story.description,
      head: headTags(`/${story.id}/`, title, story.description, {
        "@context": "https://schema.org",
        "@type": "ShortStory",
        name: story.title,
        alternateName: story.titleEn,
        description: story.description,
        url: `${ORIGIN}/${story.id}/`,
        inLanguage: "te",
        isAccessibleForFree: true,
        isPartOf: { "@type": "CreativeWorkSeries", name: "Kathalu", url: `${ORIGIN}/` },
      }),
      body: `<header class="k-top"><h1 lang="te">${esc(story.title)}</h1><p>${esc(story.titleEn)} · a village tale, told in Telugu</p><a class="k-home-link" href="/">All stories</a></header>
<main>
<div class="k-frame"><div>
<div class="k-stage" id="k-stage">
${imgs}
<canvas id="k-fx"></canvas>
<div class="k-flash" id="k-flash"></div>
<div class="k-card" id="k-card">
<h2 lang="te">${esc(story.title)}</h2>
<p>A story from ${esc(story.place)} · about ${m} minute${m === 1 ? "" : "s"}</p>
<button class="k-big" id="k-start" type="button"><span lang="te">కథ వినండి</span> ▶ Listen</button>
</div>
</div>
<div class="k-cap"><p class="te" id="k-te" lang="te" aria-live="polite"></p><p class="en" id="k-en"></p></div>
<div class="k-bar">
<button id="k-play" type="button" aria-label="Play">▶</button>
<div class="k-dots" id="k-dots"></div>
<span id="k-time"></span>
</div>
</div></div>
<section class="k-text">
<h2 lang="te">కథ · The story</h2>
<p>Read along in Telugu and English. Tap a picture to hear that scene.</p>
<div id="k-rows">
${rows}
</div>
</section>
</main>
${footer(story.narration.credit)}
<audio id="k-audio" src="${story.narration.file}" preload="metadata"></audio>
<script type="application/json" id="k-data">${scriptJson(data)}</script>
<script>
${player}
</script>`,
    }),
  );
}

const HOME = {
  title: "Kathalu: Telugu village tales, told aloud",
  description: "Telugu folk tales from village India, told aloud in Telugu, with painted pictures that move and the words in Telugu and English.",
};
const books = stories
  .map(
    ({ story }) => `<li><a class="k-book" href="/${story.id}/"><img src="/${story.id}/img/${story.scenes[story.scenes.length - 1].img}" alt=""><span><b lang="te">${esc(story.title)}</b><em>${esc(story.titleEn)}</em>${esc(story.description)}</span></a></li>`,
  )
  .join("\n");
writeFileSync(
  `${DIST}index.html`,
  render({
    title: HOME.title,
    description: HOME.description,
    head: headTags("/", HOME.title, HOME.description, { "@context": "https://schema.org", "@type": "WebSite", name: "Kathalu", url: `${ORIGIN}/`, description: HOME.description }),
    body: `<main class="k-home">
<h1 lang="te">కథలు</h1>
<p>Kathalu means stories. Village tales in the spirit of the old Telugu story magazines, told aloud in Telugu, with painted pictures that move and every word in Telugu and English.</p>
<ul class="k-shelf">
${books}
</ul>
</main>
${footer()}`,
  }),
);

writeFileSync(
  `${DIST}404.html`,
  render({
    title: "Not found · Kathalu",
    description: "This page isn't here.",
    body: `<main class="k-404"><h1 lang="te">కథ దొరకలేదు</h1><p>There's no story here. <a href="/">See all the stories</a>.</p></main>`,
  }),
);

const urls = ["/", ...stories.map(({ story }) => `/${story.id}/`)];
writeFileSync(
  `${DIST}sitemap.xml`,
  `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${urls.map((p) => `  <url><loc>${ORIGIN}${p}</loc></url>`).join("\n")}\n</urlset>\n`,
);
writeFileSync(`${DIST}robots.txt`, `User-agent: *\nAllow: /\n\nSitemap: ${ORIGIN}/sitemap.xml\n`);

console.log(`Built ${stories.length} ${stories.length === 1 ? "story" : "stories"} into dist/`);
