// @ts-check
// Builds Kathalu into dist/:
//   dist/index.html       the home page: the newest story, then the series, then a row per theme
//   dist/<id>/index.html  one page per story, with its data and the player inlined
//   dist/<id>/img/, dist/<id>/narration.mp3   its pictures and its voice
//   dist/<id>/card.webp   a small picture for the story's card, made from s1.jpg
//   dist/<id>/art.jpg     a square picture for the lock screen, made from s1.jpg
//   dist/themes/<theme>/, dist/series/<series>/   a page of stories per theme and series
//   dist/fonts/           the Telugu and Latin fonts, self-hosted
//   dist/404.html, dist/sitemap.xml, dist/robots.txt
// Pages load nothing from other sites.

import { cpSync, mkdirSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { createRequire } from "node:module";

import sharp from "sharp";

import { minutes, playNext, playOrder, seriesShelves, themeShelves } from "./library.mjs";
import { APP_DIR, loadSeries, loadStories, THEMES } from "./story.mjs";
import { latinFor } from "./translit.mjs";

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
const home = read(`${APP_DIR}src/home.js`);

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

const REMEMBERS = "Kathalu remembers where you stopped and your choices (bedtime, words) on this device only; nothing is sent anywhere.";
const footer = (credit = "", note = "") => `<footer class="k-foot">
${credit ? `<p>${esc(credit)} The pictures are AI-generated in the style of 1990s Indian story magazines.</p>\n` : ""}${note ? `<p>${esc(note)}</p>\n` : ""}<p><a href="https://krishnabuilds.dev">Made at krishnabuilds.dev</a></p>
</footer>`;

const stories = loadStories();
const all = stories.map((s) => s.story);
const seriesById = loadSeries();
const themeById = new Map(THEMES.map((t) => [t.id, t]));

// A card's picture: 640x360, about 40 KB, so a page of 100 cards stays light.
export const CARD = { width: 640, height: 360 };
export const ART = 512;

/** "13 December 2026". @param {string} date */
const longDate = (date) => new Date(`${date}T12:00:00Z`).toLocaleDateString("en-GB", { day: "numeric", month: "long", year: "numeric", timeZone: "UTC" });

/** The series line on a card or the hero, "Tenali Ramakrishna · 3", or "". @param {import("./story.mjs").Story} story */
function seriesLine(story) {
  const s = story.series && seriesById.get(story.series.id);
  return s && story.series ? `${s.titleEn} · ${story.series.part}` : "";
}

/** One story's card. @param {import("./story.mjs").Story} story @param {{ part?: boolean }} [opts] */
function card(story, opts = {}) {
  const top = opts.part && story.series ? `Part ${story.series.part}` : seriesLine(story);
  return `<li><a class="k-tile" href="/${story.id}/"><span class="k-pic"><img src="/${story.id}/card.webp" width="${CARD.width}" height="${CARD.height}" alt="" loading="lazy" decoding="async"><span class="k-len">${minutes(story)} min</span></span><span class="k-words">${top ? `<small>${esc(top)}</small>` : ""}<b lang="te">${esc(story.title)}</b><em>${esc(story.titleEn)}</em><span>${esc(story.summary)}</span></span></a></li>`;
}

/** A row of cards that scrolls sideways on a phone. @param {import("./story.mjs").Story[]} list @param {{ part?: boolean }} [opts] */
const row = (list, opts) => `<ul class="k-row-cards">\n${list.map((s) => card(s, opts)).join("\n")}\n</ul>`;

/** A grid of cards, for theme and series pages. @param {import("./story.mjs").Story[]} list @param {{ part?: boolean }} [opts] */
const grid = (list, opts) => `<ul class="k-grid">\n${list.map((s) => card(s, opts)).join("\n")}\n</ul>`;

/** A section heading in Telugu and English, with an optional link. @param {string} te @param {string} en @param {string} [href] @param {string} [more] */
const shelfHead = (te, en, href, more) => `<div class="k-shelf-head"><h2><span lang="te">${esc(te)}</span> ${esc(en)}</h2>${href ? `<a href="${href}">${esc(more ?? "See all")} →</a>` : ""}</div>`;

/** Header for a page that isn't a story or the home page. @param {string} te @param {string} en */
const pageTop = (te, en) => `<header class="k-top"><h1 lang="te">${esc(te)}</h1><p>${esc(en)}</p><a class="k-home-link" href="/">All stories</a></header>`;

const themes = themeShelves(all);
const series = seriesShelves(all, seriesById);

for (const { story, dir } of stories) {
  const out = `${DIST}${story.id}/`;
  mkdirSync(out, { recursive: true });
  cpSync(`${dir}img`, `${out}img`, { recursive: true });
  cpSync(`${dir}${story.narration.file}`, `${out}${story.narration.file}`);
  await sharp(`${dir}img/${story.scenes[0].img}`).resize(CARD.width, CARD.height, { fit: "cover" }).webp({ quality: 62 }).toFile(`${out}card.webp`);
  // Square artwork for the lock screen and headphone controls.
  await sharp(`${dir}img/${story.scenes[0].img}`).resize(ART, ART, { fit: "cover" }).jpeg({ quality: 78 }).toFile(`${out}art.jpg`);
  const next = playNext(story, all);
  const inSeries = story.series && seriesById.get(story.series.id);
  const m = Math.round(story.narration.seconds / 60);
  // The Telugu in English letters, for listeners who can't read the script.
  const lat = latinFor(story);
  const titleLat = lat(story.title).replace(/(^|\s)([a-z])/g, (_, a, c) => a + c.toUpperCase());
  const imgs = story.scenes.map((s, i) => `<img src="img/${s.img}" alt="${esc(s.alt)}"${i ? ` loading="lazy"` : ` class="on"`}>`).join("\n");
  const rows = story.scenes
    .map((s, i) => `<div class="k-row"><img src="img/${s.img}" alt="Play scene ${i + 1}" data-i="${i}" loading="lazy" tabindex="0"><div class="k-say"><p class="te" lang="te">${esc(s.te)}</p><p class="lat" lang="te-Latn">${esc(lat(s.te))}</p></div><p class="en">${esc(s.en)}</p></div>`)
    .join("\n");
  const data = { id: story.id, title: story.title, titleEn: story.titleEn, after: playOrder(story, all).map((s) => ({ id: s.id, title: s.title })), scenes: story.scenes.map(({ t, fx, cam, en }) => ({ t, fx, cam, en })), cues: story.cues, lat: story.cues.map((c) => lat(c[2])), lightning: story.lightning ?? [], moral: story.moral, narration: story.narration };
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
        datePublished: story.published,
        isAccessibleForFree: true,
        isPartOf:
          inSeries && story.series
            ? { "@type": "CreativeWorkSeries", name: inSeries.titleEn, url: `${ORIGIN}/series/${inSeries.id}/` }
            : { "@type": "CreativeWorkSeries", name: "Kathalu", url: `${ORIGIN}/` },
      }),
      body: `<header class="k-top"><h1 lang="te">${esc(story.title)}</h1><p><span lang="te-Latn">${esc(titleLat)}</span> · ${esc(story.titleEn)} · ${inSeries && story.series ? `<a href="/series/${inSeries.id}/">${esc(inSeries.titleEn)}</a>, part ${story.series.part}` : "a village tale, told in Telugu"}</p><a class="k-home-link" href="/">All stories</a></header>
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
<button class="k-small" id="k-over" type="button" hidden>Start from the beginning</button>
${next[0] ? `<a class="k-next" id="k-next" href="/${next[0].id}/" hidden>Next: <span lang="te">${esc(next[0].title)}</span> ▶</a>` : ""}
<button class="k-small" id="k-stay" type="button" hidden>Stop here</button>
</div>
</div>
<div class="k-cap"><p class="te" id="k-te" lang="te" aria-live="polite"></p><p class="lat" id="k-lat" lang="te-Latn"></p><p class="en" id="k-en"></p></div>
<div class="k-bar">
<button id="k-play" type="button" aria-label="Play">▶</button>
<div class="k-dots" id="k-dots"></div>
<span id="k-time"></span>
</div>
<div class="k-bed" role="group" aria-label="Bedtime">
<button id="k-listen" type="button">☾ Listen only</button>
<button id="k-auto" type="button" aria-pressed="false">Then another</button>
<button id="k-sleep" type="button" aria-pressed="false">Sleep: off</button>
</div>
<div class="k-bed k-words" id="k-words" role="group" aria-label="Words">
<button type="button" data-words="te" aria-pressed="true"><span lang="te">తెలుగు</span></button>
<button type="button" data-words="both" aria-pressed="false"><span lang="te">తెలుగు</span> + abc</button>
<button type="button" data-words="en" aria-pressed="false">English</button>
</div>
</div></div>
${next.length ? `<section class="k-more">${shelfHead("ఇంకో కథ", "Play another")}${row(next)}</section>` : ""}
<p class="k-tags">${story.themes.map((t) => `<a href="/themes/${t}/">${esc(themeById.get(t)?.titleEn ?? t)}</a>`).join("")}${story.youtube ? `<a href="${esc(story.youtube)}" rel="noopener">▶ Watch on YouTube</a>` : ""}</p>
<section class="k-text">
<h2 lang="te">కథ · The story</h2>
<p>Read along in Telugu, in English letters or in English: the words buttons above choose. Tap a picture to hear that scene.</p>
<div id="k-rows">
${rows}
</div>
</section>
<script type="application/json" id="k-data">${scriptJson(data)}</script>
</main>
${footer(story.narration.credit, REMEMBERS)}
<audio id="k-audio" src="${story.narration.file}" preload="metadata"></audio>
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
const newest = all[0];
const chips = [
  ...series.map(({ series: s }) => `<a href="/series/${s.id}/">${esc(s.titleEn)}</a>`),
  ...themes.map(({ theme }) => `<a href="/themes/${theme.id}/">${esc(theme.titleEn)}</a>`),
].join("");
const hero = `<article class="k-new">
<a class="k-new-pic" href="/${newest.id}/" aria-label="Play ${esc(newest.titleEn)}"><img src="/${newest.id}/img/${newest.scenes[0].img}" alt="${esc(newest.scenes[0].alt)}" fetchpriority="high"><span class="k-ribbon"><span lang="te">కొత్త కథ</span> · Newest story</span><span class="k-play" aria-hidden="true"></span></a>
<div class="k-new-words">
<p class="k-when">${seriesLine(newest) ? `${esc(seriesLine(newest))} · ` : ""}${longDate(newest.published)}</p>
<h2><a href="/${newest.id}/" lang="te">${esc(newest.title)}</a></h2>
<p class="k-en">${esc(newest.titleEn)}</p>
<p class="k-chips"><span>${minutes(newest)} min</span>${newest.themes.map((t) => `<a href="/themes/${t}/">${esc(themeById.get(t)?.titleEn ?? t)}</a>`).join("")}${newest.youtube ? `<a href="${esc(newest.youtube)}" rel="noopener">▶ YouTube</a>` : ""}</p>
<p>${esc(newest.summary)}</p>
</div>
</article>`;
const seriesShelf = series.length
  ? `<section class="k-shelf">${shelfHead("కథల వరుసలు", "Series")}<ul class="k-books">\n${series
      .map(({ series: s, stories: list }) => `<li><a class="k-cover" href="/series/${s.id}/"><img src="/${list[0].id}/card.webp" alt="" loading="lazy" decoding="async"><span><b lang="te">${esc(s.title)}</b><small>${esc(s.titleEn)} · ${list.length} ${list.length === 1 ? "story" : "stories"}</small></span></a></li>`)
      .join("\n")}\n</ul></section>`
  : "";
// A theme gets a row on the home page once it has two stories; until then
// it is only in the quick links and on its own page.
const themeShelvesHtml = themes
  .filter(({ stories: list }) => list.length >= 2)
  .map(({ theme, stories: list }) => `<section class="k-shelf">${shelfHead(theme.title, theme.titleEn, `/themes/${theme.id}/`, `All ${list.length}`)}${row(list.slice(0, 10))}</section>`)
  .join("\n");
writeFileSync(
  `${DIST}index.html`,
  render({
    title: HOME.title,
    description: HOME.description,
    head: headTags("/", HOME.title, HOME.description, { "@context": "https://schema.org", "@type": "WebSite", name: "Kathalu", url: `${ORIGIN}/`, description: HOME.description }),
    body: `<header class="k-masthead"><h1 lang="te">కథలు</h1><p>Telugu tales, told aloud.<br>A new story every week.</p></header>
<nav class="k-quick" aria-label="Series and themes">${chips}</nav>
<main class="k-home">
<a class="k-carry" id="k-carry" href="/" hidden></a>
${hero}
${seriesShelf}
${themeShelvesHtml}
<p class="k-about">Kathalu means stories. Village tales, fables and old favourites, told aloud in Telugu, with painted pictures that move and every word in Telugu and English. ${all.length} stories so far.</p>
</main>
${footer("", REMEMBERS)}
<script type="application/json" id="k-ids">${scriptJson(all.map((s) => s.id))}</script>
<script>
${home}
</script>`,
  }),
);

for (const { theme, stories: list } of themes) {
  mkdirSync(`${DIST}themes/${theme.id}`, { recursive: true });
  const title = `${theme.titleEn} · ${theme.title}`;
  const description = `Telugu stories about ${theme.titleEn.toLowerCase()}, told aloud with painted pictures that move. ${list.length} ${list.length === 1 ? "story" : "stories"}, newest first.`;
  writeFileSync(
    `${DIST}themes/${theme.id}/index.html`,
    render({
      title: `${title} · Kathalu`,
      description,
      head: headTags(`/themes/${theme.id}/`, title, description, { "@context": "https://schema.org", "@type": "CollectionPage", name: title, url: `${ORIGIN}/themes/${theme.id}/`, description }),
      body: `${pageTop(theme.title, `${theme.titleEn} · ${list.length} ${list.length === 1 ? "story" : "stories"}, newest first`)}
<main class="k-list">
${grid(list)}
</main>
${footer()}`,
    }),
  );
}

for (const { series: s, stories: list } of series) {
  mkdirSync(`${DIST}series/${s.id}`, { recursive: true });
  const description = `${s.blurb} Told aloud in Telugu, with painted pictures that move.`;
  writeFileSync(
    `${DIST}series/${s.id}/index.html`,
    render({
      title: `${s.titleEn} · ${s.title} · Kathalu`,
      description,
      head: headTags(`/series/${s.id}/`, `${s.titleEn} · ${s.title}`, description, { "@context": "https://schema.org", "@type": "CreativeWorkSeries", name: s.titleEn, alternateName: s.title, url: `${ORIGIN}/series/${s.id}/`, description, inLanguage: "te" }),
      body: `${pageTop(s.title, `${s.titleEn} · ${list.length} ${list.length === 1 ? "story" : "stories"}, in order`)}
<main class="k-list">
<p class="k-blurb">${esc(s.blurb)}</p>
${grid(list, { part: true })}
</main>
${footer()}`,
    }),
  );
}

writeFileSync(
  `${DIST}404.html`,
  render({
    title: "Not found · Kathalu",
    description: "This page isn't here.",
    body: `<main class="k-404"><h1 lang="te">కథ దొరకలేదు</h1><p>There's no story here. <a href="/">See all the stories</a>.</p></main>`,
  }),
);

const urls = ["/", ...all.map((s) => `/${s.id}/`), ...themes.map(({ theme }) => `/themes/${theme.id}/`), ...series.map(({ series: x }) => `/series/${x.id}/`)];
writeFileSync(
  `${DIST}sitemap.xml`,
  `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${urls.map((p) => `  <url><loc>${ORIGIN}${p}</loc></url>`).join("\n")}\n</urlset>\n`,
);
writeFileSync(`${DIST}robots.txt`, `User-agent: *\nAllow: /\n\nSitemap: ${ORIGIN}/sitemap.xml\n`);

console.log(`Built ${stories.length} ${stories.length === 1 ? "story" : "stories"} into dist/`);
