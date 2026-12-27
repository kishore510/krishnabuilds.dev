// @ts-check
// Builds Kathalu into dist/:
//   dist/index.html       the home page: the newest story, then the series, then a row per theme
//   dist/<id>/index.html  one page per story, with its data and the player inlined
//   dist/<id>/img/, dist/<id>/narration.mp3   its pictures and its voice
//   dist/<id>/card.webp   a small picture for the story's card, made from the cover scene's picture
//   dist/<id>/art.jpg     a square picture for the lock screen, made from the cover scene's picture
//   dist/themes/<theme>/, dist/series/<series>/   a page of stories per theme and series
//   dist/all/, dist/search.json   every story, with sort, filters and search, and its index
//   dist/<id>/og.jpg      the story's link preview, 1200x630, made from the cover scene's picture
//   dist/about/           who makes Kathalu and how
//   dist/privacy/         the privacy policy (the site, and the YouTube uploads)
//   dist/feed.xml, dist/podcast.jpg   the podcast feed and its cover
//   dist/fonts/           the Telugu and Latin fonts, self-hosted
//   dist/404.html, dist/sitemap.xml, dist/robots.txt
// Pages load nothing from other sites. They ask the site's own Worker
// (worker/index.js) for listen counts, and count a listen when a story plays.

import { cpSync, mkdirSync, readFileSync, rmSync, statSync, writeFileSync } from "node:fs";
import { createRequire } from "node:module";

import sharp from "sharp";

import { COVER, feedXml } from "./feed.mjs";
import { fold, LENGTHS, pick, searchIndex } from "./search.mjs";
import { minutes, playNext, playOrder, seriesShelves, themeShelves } from "./library.mjs";
import { APP_DIR, coverScene, isLive, loadSeries, loadStories, THEMES } from "./story.mjs";
import { SITE, siteProblems } from "./site.mjs";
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

const settingErrors = siteProblems(SITE);
if (settingErrors.length) throw new Error(`scripts/site.mjs:\n${settingErrors.join("\n")}`);

rmSync(DIST, { recursive: true, force: true });
mkdirSync(`${DIST}fonts`, { recursive: true });
cpSync(`${APP_DIR}public`, DIST, { recursive: true });
// The site's own preview, re-encoded under WhatsApp's 300 KB.
await sharp(`${APP_DIR}public/og.jpg`).jpeg({ quality: 76, mozjpeg: true }).toFile(`${DIST}og.jpg`);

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
const motion = read(`${APP_DIR}src/motion.js`);
const fxJs = read(`${APP_DIR}src/fx.js`);
const lifeJs = read(`${APP_DIR}src/life.js`);
const home = read(`${APP_DIR}src/home.js`);
const allJs = read(`${APP_DIR}src/all.js`);
const listens = read(`${APP_DIR}src/listens.js`);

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

// A link preview's picture: 1200x630, kept well under 300 KB, past which
// WhatsApp shows no picture.
export const OG = { width: 1200, height: 630 };
const SITE_IMAGE = { src: "/og.jpg", alt: "A Telugu village at harvest: a decorated bullock, rangoli, kites, and the villagers smiling" };

/**
 * Canonical, link-preview and JSON-LD tags.
 * @param {string} path @param {string} title @param {string} description @param {object} ld
 * @param {{ image?: { src: string, alt: string }, type?: string }} [opts]
 */
function headTags(path, title, description, ld, opts = {}) {
  const url = ORIGIN + path;
  const image = opts.image ?? SITE_IMAGE;
  return [
    `<link rel="canonical" href="${esc(url)}">`,
    `<link rel="alternate" type="application/rss+xml" title="Kathalu" href="${ORIGIN}/feed.xml">`,
    `<meta property="og:type" content="${opts.type ?? "website"}">`,
    `<meta property="og:site_name" content="Kathalu">`,
    `<meta property="og:title" content="${esc(title)}">`,
    `<meta property="og:description" content="${esc(description)}">`,
    `<meta property="og:url" content="${esc(url)}">`,
    `<meta property="og:image" content="${esc(ORIGIN + image.src)}">`,
    `<meta property="og:image:width" content="${OG.width}">`,
    `<meta property="og:image:height" content="${OG.height}">`,
    `<meta property="og:image:alt" content="${esc(image.alt)}">`,
    `<meta name="twitter:card" content="summary_large_image">`,
    `<script type="application/ld+json">${scriptJson(ld)}</script>`,
  ].join("\n");
}

const COUNTS = "It counts how many times each story is played, and nothing about who played it.";
const REMEMBERS = `Kathalu remembers where you stopped and your choices (bedtime, words) on this device only. ${COUNTS}`;
const footer = (credit = "", note = "") => `<footer class="k-foot">
${credit ? `<p>${esc(credit)} The pictures are AI-generated in the style of 1990s Indian story magazines.</p>\n` : ""}${note ? `<p>${esc(note)}</p>\n` : ""}<p><a href="/about/">About Kathalu</a> · <a href="/privacy/">Privacy</a> · <a href="/feed.xml">Podcast feed</a>${SITE.whatsapp ? ` · <a href="${esc(SITE.whatsapp)}" rel="noopener">WhatsApp channel</a>` : ""} · <a href="https://krishnabuilds.dev">Made at krishnabuilds.dev</a></p>
</footer>`;

// A story dated ahead is left out of everything until its day (see isLive).
// KATHALU_ALL=1 pnpm build puts them in, to look at one locally.
const everyStory = loadStories();
const stories = process.env.KATHALU_ALL ? everyStory : everyStory.filter((s) => isLive(s.story));
for (const { story } of everyStory) if (!stories.some((s) => s.story === story)) console.log(`Held back until 12:00 UK time on ${story.published}: ${story.id}`);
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
  return `<li data-id="${story.id}"><a class="k-tile" href="/${story.id}/"><span class="k-pic"><img src="/${story.id}/card.webp" width="${CARD.width}" height="${CARD.height}" alt="" loading="lazy" decoding="async"><span class="k-len">${minutes(story)} min</span></span><span class="k-words">${top ? `<small>${esc(top)}</small>` : ""}<b lang="te">${esc(story.title)}</b><em>${esc(story.titleEn)}</em><span>${esc(story.summary)}</span><span class="k-heard" data-listens="${story.id}" hidden></span></span></a></li>`;
}

/** A row of cards that scrolls sideways on a phone. @param {import("./story.mjs").Story[]} list @param {{ part?: boolean }} [opts] */
const row = (list, opts) => `<ul class="k-row-cards">\n${list.map((s) => card(s, opts)).join("\n")}\n</ul>`;

/** A grid of cards, for theme and series pages. @param {import("./story.mjs").Story[]} list @param {{ part?: boolean }} [opts] */
const grid = (list, opts) => `<ul class="k-grid">\n${list.map((s) => card(s, opts)).join("\n")}\n</ul>`;

/** A section heading in Telugu and English, with an optional link. @param {string} te @param {string} en @param {string} [href] @param {string} [more] */
const shelfHead = (te, en, href, more) => `<div class="k-shelf-head"><h2><span lang="te">${esc(te)}</span> ${esc(en)}</h2>${href ? `<a href="${href}">${esc(more ?? "See all")} →</a>` : ""}</div>`;

/** The links at the right of a page's header. */
const topLinks = `<nav class="k-home-link" aria-label="Kathalu"><a href="/">Home</a><a href="/all/">All stories</a></nav>`;

/** Header for a page that isn't a story or the home page. @param {string} te @param {string} en */
const pageTop = (te, en) => `<header class="k-top"><h1 lang="te">${esc(te)}</h1><p>${esc(en)}</p>${topLinks}</header>`;

const themes = themeShelves(all);
const series = seriesShelves(all, seriesById);

for (const { story, dir } of stories) {
  const out = `${DIST}${story.id}/`;
  mkdirSync(out, { recursive: true });
  cpSync(`${dir}img`, `${out}img`, { recursive: true });
  cpSync(`${dir}${story.narration.file}`, `${out}${story.narration.file}`);
  await sharp(`${dir}img/${coverScene(story).img}`).resize(CARD.width, CARD.height, { fit: "cover" }).webp({ quality: 62 }).toFile(`${out}card.webp`);
  // Square artwork for the lock screen and headphone controls.
  await sharp(`${dir}img/${coverScene(story).img}`).resize(ART, ART, { fit: "cover" }).jpeg({ quality: 78 }).toFile(`${out}art.jpg`);
  // Its own link preview, so a story shared on WhatsApp shows its picture.
  await sharp(`${dir}img/${coverScene(story).img}`).resize(OG.width, OG.height, { fit: "cover" }).jpeg({ quality: 76, mozjpeg: true }).toFile(`${out}og.jpg`);
  const next = playNext(story, all);
  const inSeries = story.series && seriesById.get(story.series.id);
  const m = Math.round(story.narration.seconds / 60);
  // The Telugu in English letters, for listeners who can't read the script.
  const lat = latinFor(story);
  const titleLat = lat(story.title).replace(/(^|\s)([a-z])/g, (_, a, c) => a + c.toUpperCase());
  // A scene's extra pictures (a beat, depth's back and front) are layers the
  // player shows over it; they say nothing new, so their alt is empty.
  const layer = (/** @type {string} */ kind, /** @type {number} */ i, /** @type {string} */ file) => `<img class="k-layer" data-${kind}="${i}" src="img/${file}" alt="" loading="lazy">`;
  // A story with shots: each picture once, fetched by the player when its
  // shot is near (data-src); the scenes' own keep their alt text.
  const alts = new Map(story.scenes.map((s) => [s.img, s.alt]));
  const imgs = story.shots
    ? [...new Set(story.shots.map((s) => s.img))].map((f, i) => `<img data-pic="${f}" ${i ? "data-src" : `class="on" src`}="img/${f}" alt="${esc(alts.get(f) ?? "")}">`).join("\n")
    : story.scenes
    .map((s, i) => [`<img src="img/${s.img}" alt="${esc(s.alt)}"${i ? ` loading="lazy"` : ` class="on"`}>`, ...(s.depth ? [layer("back", i, s.depth.back), layer("front", i, s.depth.front)] : []), ...(s.beat ? [layer("beat", i, s.beat.img)] : [])].join("\n"))
    .join("\n");
  const rows = story.scenes
    .map((s, i) => `<div class="k-row"><img src="img/${s.img}" alt="Play scene ${i + 1}" data-i="${i}" loading="lazy" tabindex="0"><div class="k-say"><p class="te" lang="te">${esc(s.te)}</p><p class="lat" lang="te-Latn">${esc(lat(s.te))}</p></div><p class="en">${esc(s.en)}</p></div>`)
    .join("\n");
  const data = { id: story.id, title: story.title, titleEn: story.titleEn, after: playOrder(story, all).map((s) => ({ id: s.id, title: s.title })), scenes: story.scenes.map(({ t, fx, cam, en, cut, move, areas, light, beat, depth }) => ({ t, fx, cam, en, ...(cut ? { cut } : {}), ...(move ? { move } : {}), ...(areas ? { areas } : {}), ...(light ? { light } : {}), ...(beat ? { beat } : {}), ...(depth ? { depth } : {}) })), cues: story.cues, lat: story.cues.map((c) => lat(c[2])), ...(story.shots ? { shots: story.shots } : {}), lightning: story.lightning ?? [], moral: story.moral, narration: story.narration };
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
        image: `${ORIGIN}/${story.id}/og.jpg`,
        audio: { "@type": "AudioObject", contentUrl: `${ORIGIN}/${story.id}/${story.narration.file}`, encodingFormat: "audio/mpeg", inLanguage: "te" },
        isPartOf:
          inSeries && story.series
            ? { "@type": "CreativeWorkSeries", name: inSeries.titleEn, url: `${ORIGIN}/series/${inSeries.id}/` }
            : { "@type": "CreativeWorkSeries", name: "Kathalu", url: `${ORIGIN}/` },
      }, { image: { src: `/${story.id}/og.jpg`, alt: coverScene(story).alt }, type: "article" }),
      body: `<header class="k-top"><h1 lang="te">${esc(story.title)}</h1><p><span lang="te-Latn">${esc(titleLat)}</span> · ${esc(story.titleEn)} · ${inSeries && story.series ? `<a href="/series/${inSeries.id}/">${esc(inSeries.titleEn)}</a>, part ${story.series.part}` : "a village tale, told in Telugu"}</p>${topLinks}</header>
<main>
<div class="k-frame"><div>
<div class="k-stage" id="k-stage">
${imgs}
<canvas id="k-fx"></canvas>
<div class="k-flash" id="k-flash"></div>
<div class="k-card" id="k-card">
<h2 lang="te">${esc(story.title)}</h2>
<p>A story from ${esc(story.place)} · about ${m} minute${m === 1 ? "" : "s"}<span class="k-heard-on" data-listens="${story.id}" hidden></span></p>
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
<div class="k-bed" role="group" aria-label="Listening">
<button id="k-listen" type="button">☾ Listen only</button>
<button id="k-auto" type="button" aria-pressed="false">Then another</button>
<button id="k-sleep" type="button" aria-pressed="false">Sleep: off</button>
<button id="k-share" type="button">Share</button>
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
${listens}
${motion}
${fxJs}
${lifeJs}
${player}
</script>`,
    }),
  );
}

const HOME = {
  title: "Kathalu: Telugu village tales, told aloud",
  description: "Telugu folk tales from village India, told aloud in Telugu, with painted pictures that move and the words in Telugu and English.",
};
const contact = SITE.contact.includes("@") ? `<a href="mailto:${esc(SITE.contact)}">${esc(SITE.contact)}</a>` : SITE.contact ? `<a href="${esc(SITE.contact)}" rel="noopener">${esc(SITE.contact.replace(/^https:\/\//, ""))}</a>` : "";
const ABOUT = {
  description: "Who makes Kathalu, how the stories, voices and pictures are made, and what the site keeps.",
  body: `<h2>What it is</h2>
<p>Kathalu means stories. Village tales, fables and old favourites, told aloud in Telugu, with painted pictures that move and every word in Telugu, in English letters and in English. It is for Telugu families wherever they live, whose children speak some Telugu but rarely hear it told, and for grown-ups who miss the stories they grew up with. Bedtime is the main moment.</p>
<h2>Who makes it</h2>
<p>One person, as a small project at <a href="https://krishnabuilds.dev">krishnabuilds.dev</a>. There is no company behind it, and no ads.</p>
<h2>How a story is made</h2>
<p><b>The stories</b> are original village tales, and classic tales Telugu families know, such as the Panchatantra and Tenali Ramakrishna, retold in our own words. They are written with help from an AI writing assistant, and every Telugu word is read and corrected by a person before it is recorded.</p>
<p><b>The voice</b> is computer-made: Google Gemini's speech (the first four stories, ElevenLabs). It is recorded once and played as an ordinary sound file.</p>
<p><b>The pictures</b> are made with an AI image model (Google Gemini), from a sheet of each character so the people look the same from scene to scene. The slow camera and the weather, rain, dust and fireflies, are drawn by the page itself.</p>
<p><b>The words on screen</b> are timed by computer from the recording, and checked against it so every word was read. The English letters are made by the site from the Telugu.</p>
<h2>What the site keeps</h2>
<p>No accounts, no cookies, no ads. Where you stopped and your choices (bedtime, words) are kept in your browser, on your device only. Kathalu counts how many times each story is played, so the stories people love can be found: a number per story, and nothing about who played it. More in <a href="/privacy/">Privacy</a>.</p>
<h2>A new story every week</h2>
<p>Follow along ${SITE.whatsapp ? `on the <a href="${esc(SITE.whatsapp)}" rel="noopener">WhatsApp channel</a>, or ` : ""}in a podcast app, with this link: <span class="k-url">${ORIGIN}/feed.xml</span></p>
<h2>Get in touch</h2>
${contact ? `<p>A story you would like told, a word read wrong, or anything else: ${contact}.</p>` : `<p>A way to send us a story you would like told is coming soon.</p>`}`,
};
// The privacy policy: what the site keeps, and how the YouTube channel's
// upload tool uses Google's API. Google's OAuth consent screen links here,
// and its API audit reads it.
const PRIVACY = {
  description: "What Kathalu keeps about you (almost nothing), and how its YouTube uploads use Google's YouTube API Services.",
  body: `<p>Updated 17 December 2026.</p>
<h2>The website</h2>
<p>Kathalu has no accounts, no cookies, no ads and no analytics, and loads nothing from other sites. Where you stopped in a story and your choices (bedtime, words) are kept in your browser's local storage, on your device only; clearing your browser's data for this site removes them. Kathalu counts how many times each story is played: a number per story, and nothing about who played it. Our host, Cloudflare, handles the requests your browser makes and may keep short-lived technical logs, as any web host does.</p>
<h2>Our YouTube channel and YouTube API Services</h2>
<p>Kathalu's stories are also published as videos on our own YouTube channel. To upload them, Kathalu has a small tool that uses <b>YouTube API Services</b>. It is used only by Kathalu's maker, signed in to Kathalu's own channel, to upload our videos, their thumbnails and captions, and to check that an upload worked. It does not ask anyone else to sign in, and it does not read, collect, store or share any information about viewers or other YouTube users.</p>
<p>The tool holds one sign-in token for our own channel, kept as a secret outside this website and its code. It keeps a note of the videos it uploaded (their YouTube ids). Nothing is sold or shared with anyone.</p>
<p>When you watch our videos on YouTube, YouTube's own terms and Google's privacy policy apply, not this page: <a href="https://www.youtube.com/t/terms" rel="noopener">YouTube Terms of Service</a> and <a href="https://policies.google.com/privacy" rel="noopener">Google Privacy Policy</a>. A Google account holder can remove any app's access to their account at <a href="https://myaccount.google.com/permissions" rel="noopener">Google security settings</a>.</p>
<h2>Children</h2>
<p>Kathalu is made for families to listen to together. It collects no personal information from anyone, children included.</p>
<h2>Changes and questions</h2>
<p>If this changes, this page will say so first, with a new date at the top. ${contact ? `Questions: ${contact}.` : "A way to get in touch is coming soon; until then, see the <a href=\"/about/\">About page</a>."}</p>`,
};
const newest = all[0];
// "A new story every week": the ways to hear of the next one.
const follow = `<section class="k-follow"><h2><span lang="te">ప్రతి వారం ఒక కొత్త కథ</span> A new story every week</h2><p>${SITE.whatsapp ? `<a href="${esc(SITE.whatsapp)}" rel="noopener">Follow on WhatsApp</a>` : ""}<a href="/feed.xml">Podcast feed</a></p><p>For the podcast, add this link in your podcast app: <span class="k-url">${ORIGIN}/feed.xml</span></p></section>`;
const chips = [
  `<a href="/all/">All ${all.length} stories</a>`,
  ...series.map(({ series: s }) => `<a href="/series/${s.id}/">${esc(s.titleEn)}</a>`),
  ...themes.map(({ theme }) => `<a href="/themes/${theme.id}/">${esc(theme.titleEn)}</a>`),
].join("");
const hero = `<article class="k-new">
<a class="k-new-pic" href="/${newest.id}/" aria-label="Play ${esc(newest.titleEn)}"><img src="/${newest.id}/img/${coverScene(newest).img}" alt="${esc(coverScene(newest).alt)}" fetchpriority="high"><span class="k-ribbon"><span lang="te">కొత్త కథ</span> · Newest story</span><span class="k-play" aria-hidden="true"></span></a>
<div class="k-new-words">
<p class="k-when">${seriesLine(newest) ? `${esc(seriesLine(newest))} · ` : ""}${longDate(newest.published)}</p>
<h2><a href="/${newest.id}/" lang="te">${esc(newest.title)}</a></h2>
<p class="k-en">${esc(newest.titleEn)}</p>
<p class="k-chips"><span>${minutes(newest)} min</span><span data-listens="${newest.id}" hidden></span>${newest.themes.map((t) => `<a href="/themes/${t}/">${esc(themeById.get(t)?.titleEn ?? t)}</a>`).join("")}${newest.youtube ? `<a href="${esc(newest.youtube)}" rel="noopener">▶ YouTube</a>` : ""}</p>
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
    body: `<header class="k-masthead"><h1 lang="te">కథలు</h1><p>Telugu tales, told aloud.<br>A new story every week.</p><a class="k-search" href="/all/?search" aria-label="Search the stories"><svg viewBox="0 0 24 24" width="20" height="20" aria-hidden="true"><circle cx="10" cy="10" r="6.5" fill="none" stroke="currentColor" stroke-width="2.4"/><path d="M15 15l6 6" stroke="currentColor" stroke-width="2.4" stroke-linecap="round"/></svg><span>Search</span></a></header>
<nav class="k-quick" aria-label="Series and themes">${chips}</nav>
<main class="k-home">
<a class="k-carry" id="k-carry" href="/" hidden></a>
${hero}
${seriesShelf}
${themeShelvesHtml}
<p class="k-about">Kathalu means stories. Village tales, fables and old favourites, told aloud in Telugu, with painted pictures that move and every word in Telugu and English. <a href="/all/">${all.length} stories so far</a>. <a href="/about/">About Kathalu</a>.</p>
${follow}
</main>
${footer("", REMEMBERS)}
<script type="application/json" id="k-ids">${scriptJson(all.map((s) => s.id))}</script>
<script>
${listens}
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
      head: headTags(`/themes/${theme.id}/`, title, description, { "@context": "https://schema.org", "@type": "CollectionPage", name: title, url: `${ORIGIN}/themes/${theme.id}/`, description }, { image: { src: `/${list[0].id}/og.jpg`, alt: coverScene(list[0]).alt } }),
      body: `${pageTop(theme.title, `${theme.titleEn} · ${list.length} ${list.length === 1 ? "story" : "stories"}, newest first`)}
<main class="k-list">
${grid(list)}
</main>
${footer()}
<script>
${listens}
</script>`,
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
      head: headTags(`/series/${s.id}/`, `${s.titleEn} · ${s.title}`, description, { "@context": "https://schema.org", "@type": "CreativeWorkSeries", name: s.titleEn, alternateName: s.title, url: `${ORIGIN}/series/${s.id}/`, description, inLanguage: "te" }, { image: { src: `/${list[0].id}/og.jpg`, alt: coverScene(list[0]).alt } }),
      body: `${pageTop(s.title, `${s.titleEn} · ${list.length} ${list.length === 1 ? "story" : "stories"}, in order`)}
<main class="k-list">
<p class="k-blurb">${esc(s.blurb)}</p>
${grid(list, { part: true })}
</main>
${footer()}
<script>
${listens}
</script>`,
    }),
  );
}

// Every story on one page, newest first. With the search index the page
// sorts, filters and searches them on the device; without it, it is the list.
writeFileSync(`${DIST}search.json`, JSON.stringify(searchIndex(all, seriesById)));
{
  const title = "All stories · అన్ని కథలు";
  const description = `Every Telugu story on Kathalu, ${all.length} so far: search them in Telugu or English, sort them, or filter by theme, series and length.`;
  /** @param {string} name @param {string} label @param {[string, string][]} options */
  const select = (name, label, options) => `<label><span>${esc(label)}</span><select name="${name}">${options.map(([v, text]) => `<option value="${esc(v)}">${esc(text)}</option>`).join("")}</select></label>`;
  mkdirSync(`${DIST}all`, { recursive: true });
  writeFileSync(
    `${DIST}all/index.html`,
    render({
      title: `${title} · Kathalu`,
      description,
      head: headTags("/all/", title, description, { "@context": "https://schema.org", "@type": "CollectionPage", name: "All stories", url: `${ORIGIN}/all/`, description }),
      body: `${pageTop("అన్ని కథలు", `All stories · ${all.length}, newest first`)}
<main class="k-list">
<form class="k-find" id="k-find" role="search" hidden>
<label class="k-q"><span>Search</span><input type="search" name="q" placeholder="Search: tenali, తెనాలి, crow…" autocomplete="off" enterkeyhint="search"></label>
${select("sort", "Sort", [["", "Newest"], ["oldest", "Oldest"], ["shortest", "Shortest"], ["az", "A to Z"]])}
${select("theme", "Theme", [["", "Any theme"], ...themes.map(({ theme }) => /** @type {[string, string]} */ ([theme.id, theme.titleEn]))])}
${select("series", "Series", [["", "Any series"], ...series.map(({ series: s }) => /** @type {[string, string]} */ ([s.id, s.titleEn]))])}
${select("len", "Length", [["", "Any length"], ...LENGTHS.map((l) => /** @type {[string, string]} */ ([l.id, l.label]))])}
<p class="k-count"><span id="k-count" aria-live="polite"></span><button type="reset">Clear</button></p>
</form>
<p class="k-none" id="k-none" hidden>No story matches that yet. <button type="button" id="k-clear">Clear the search</button></p>
<ul class="k-grid" id="k-all">
${all.map((s) => card(s)).join("\n")}
</ul>
</main>
${footer()}
<script>
${listens}
const fold = ${fold.toString()};
const pick = ${pick.toString()};
${allJs}
</script>`,
    }),
  );
}

writeFileSync(
  `${DIST}404.html`,
  render({
    title: "Not found · Kathalu",
    description: "This page isn't here.",
    body: `<main class="k-404"><h1 lang="te">కథ దొరకలేదు</h1><p>There's no story here. <a href="/all/">See all the stories</a>.</p></main>`,
  }),
);

mkdirSync(`${DIST}about`, { recursive: true });
writeFileSync(
  `${DIST}about/index.html`,
  render({
    title: "About Kathalu",
    description: ABOUT.description,
    head: headTags("/about/", "About Kathalu", ABOUT.description, { "@context": "https://schema.org", "@type": "AboutPage", name: "About Kathalu", url: `${ORIGIN}/about/`, description: ABOUT.description }),
    body: `${pageTop("మా గురించి", "About Kathalu")}
<main class="k-page">
${ABOUT.body}
</main>
${footer()}`,
  }),
);

mkdirSync(`${DIST}privacy`, { recursive: true });
writeFileSync(
  `${DIST}privacy/index.html`,
  render({
    title: "Privacy · Kathalu",
    description: PRIVACY.description,
    head: headTags("/privacy/", "Privacy · Kathalu", PRIVACY.description, { "@context": "https://schema.org", "@type": "WebPage", name: "Privacy", url: `${ORIGIN}/privacy/`, description: PRIVACY.description }),
    body: `${pageTop("గోప్యత", "Privacy")}
<main class="k-page">
${PRIVACY.body}
</main>
${footer()}`,
  }),
);

// The podcast feed and its square cover: the first four stories' opening
// pictures, two by two, each cropped from 768 px so nothing is enlarged.
writeFileSync(
  `${DIST}feed.xml`,
  feedXml(all, {
    origin: ORIGIN,
    title: "Kathalu: Telugu stories, told aloud",
    description: "A Telugu story every week: village tales, fables and old favourites, told aloud in Telugu for children and grown-ups. Each one has painted pictures and the words in Telugu and English at kathalu.krishnabuilds.dev.",
    bytes: (s) => statSync(`${APP_DIR}stories/${s.id}/${s.narration.file}`).size,
    email: SITE.contact.includes("@") ? SITE.contact : undefined,
  }),
);
const half = COVER / 2;
const tiles = [...all].sort((a, b) => a.number - b.number).slice(0, 4);
await sharp({ create: { width: COVER, height: COVER, channels: 3, background: "#b8231a" } })
  .composite(
    await Promise.all(
      tiles.map(async (s, i) => ({
        input: await sharp(`${APP_DIR}stories/${s.id}/img/${s.scenes[0].img}`).resize(half, half, { fit: "cover" }).toBuffer(),
        left: (i % 2) * half,
        top: Math.floor(i / 2) * half,
      })),
    ),
  )
  .jpeg({ quality: 74, mozjpeg: true })
  .toFile(`${DIST}podcast.jpg`);

const urls = ["/", "/all/", "/about/", "/privacy/", ...all.map((s) => `/${s.id}/`), ...themes.map(({ theme }) => `/themes/${theme.id}/`), ...series.map(({ series: x }) => `/series/${x.id}/`)];
writeFileSync(
  `${DIST}sitemap.xml`,
  `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${urls.map((p) => `  <url><loc>${ORIGIN}${p}</loc></url>`).join("\n")}\n</urlset>\n`,
);
writeFileSync(`${DIST}robots.txt`, `User-agent: *\nAllow: /\n\nSitemap: ${ORIGIN}/sitemap.xml\n`);

console.log(`Built ${stories.length} ${stories.length === 1 ? "story" : "stories"} into dist/`);
