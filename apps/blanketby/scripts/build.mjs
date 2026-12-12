// @ts-check
// Builds Blanketby into dist/:
//   dist/index.html       a simple list of stories (the shelf comes in phase 3)
//   dist/<id>/index.html  one self-contained page per story
//   dist/<id>/narration/  its recorded voice, one MP3 per scene, if it has one
//   dist/404.html         served by Cloudflare for unknown paths
// Every page inlines the shared tokens CSS, src/blanketby.css and the
// kb-theme pre-paint script; a story page also inlines its picture, its
// styles, its data and the player. No page loads anything else but the
// favicon and, once the parent taps Listen, the narration. Every page is noindex until the launch in phase 3.

import { cpSync, mkdirSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { createRequire } from "node:module";

import { APP_DIR, loadStories } from "./story.mjs";

const require = createRequire(import.meta.url);
const DIST = `${APP_DIR}dist/`;

/** @param {string} path */
const read = (path) => readFileSync(path, "utf8");

/** @param {string} text */
function esc(text) {
  return text.replaceAll("&", "&amp;").replaceAll("<", "&lt;").replaceAll(">", "&gt;").replaceAll('"', "&quot;");
}

/** JSON that is safe inside a <script> element. @param {unknown} value */
const scriptJson = (value) => JSON.stringify(value).replaceAll("<", "\\u003c");

const stories = loadStories();

rmSync(DIST, { recursive: true, force: true });
mkdirSync(DIST, { recursive: true });
cpSync(`${APP_DIR}public`, DIST, { recursive: true });

const shell = read(`${APP_DIR}src/page.html`);
const baseStyles = [read(require.resolve("@krishnabuilds/tokens/tokens.css")), read(`${APP_DIR}src/blanketby.css`)].join("\n");
const prepaint = read(`${APP_DIR}src/prepaint.js`).trim();
const playerJs = ["core.js", "music.js", "player.js"].map((f) => read(`${APP_DIR}src/${f}`)).join("\n");

/**
 * @param {{ title: string, description: string, body: string, bodyClass?: string, css?: string }} page
 */
function render(page) {
  /** @type {Record<string, string>} */
  const slots = {
    prepaint,
    title: esc(page.title),
    description: esc(page.description),
    styles: page.css ? `${baseStyles}\n${page.css}` : baseStyles,
    bodyClass: page.bodyClass ?? "",
    body: page.body,
  };
  // A function replacer, so "$" in the content is never a pattern.
  return shell.replace(/\{\{(\w+)\}\}/g, (_, key) => {
    if (!(key in slots)) throw new Error(`page.html: unknown slot {{${key}}}`);
    return slots[key];
  });
}

/**
 * About how long a story takes to listen to, voice and pauses together.
 * @param {import("./story.mjs").Narration} narration
 */
function minutes(narration) {
  const seconds = narration.scenes.reduce((sum, r) => sum + r.seconds, 0) + narration.scenes.length * 5;
  const n = Math.max(1, Math.round(seconds / 60));
  return n === 1 ? "1 minute" : `${n} minutes`;
}

/**
 * @param {import("./story.mjs").Story} story
 * @param {string} svg
 * @param {import("./story.mjs").Narration | null} narration
 */
function storyBody(story, svg, narration) {
  const begin = narration
    ? `<div class="bb-begin">
<button id="bb-listen" type="button">Listen</button>
<button id="bb-begin" type="button" class="bb-quiet">Read it myself</button>
</div>
<p class="bb-note">About ${minutes(narration)}. ${esc(narration.credit)} Soft music plays underneath.</p>`
    : `<div class="bb-begin"><button id="bb-begin" type="button">Begin</button></div>
<p class="bb-note">Read it aloud, a scene at a time. Soft music plays underneath.</p>`;
  const data = {
    title: story.title,
    refrain: story.refrain,
    scenes: story.scenes,
    narration: narration ? narration.scenes.map((r) => ({ file: `narration/${r.file}`, seconds: r.seconds })) : null,
  };
  return `<main class="bb-story">
<div class="bb-art">
<svg id="bb-stage" class="bb-stage" viewBox="-500 -500 1000 1000" preserveAspectRatio="xMidYMid slice" role="img" aria-label="A picture of the story's scene">
<g id="bb-camera" class="bb-camera">
${svg.trim()}
</g>
</svg>
<div class="bb-bar">
<a href="/">Blanketby</a>
<button id="bb-music" type="button" aria-pressed="true">Music on</button>
<button id="bb-timer" type="button" aria-label="Sleep timer">Timer off</button>
<button id="bb-dim" type="button">Screen off</button>
</div>
</div>
<section class="bb-text" aria-live="polite"><div id="bb-lines" class="bb-lines"></div></section>
<nav class="bb-controls" aria-label="Scenes">
<button id="bb-prev" type="button">Back</button>
<span id="bb-count"></span>
<button id="bb-pause" type="button" hidden>Pause</button>
<button id="bb-next" type="button">Next</button>
</nav>
</main>
<div id="bb-cover" class="bb-cover">
<div class="bb-moon" aria-hidden="true"></div>
<p class="bb-eyebrow">A Blanketby bedtime story</p>
<h1>${esc(story.title)}</h1>
<p>${esc(story.description)}</p>
${begin}
</div>
<div id="bb-curtain" class="bb-curtain" hidden><button id="bb-again" type="button">Read again</button></div>
<div id="bb-dark" class="bb-dark" hidden><button id="bb-wake" type="button">Screen on</button></div>
<script type="application/json" id="bb-data">${scriptJson(data)}</script>
<script>
${playerJs}
</script>`;
}

for (const { story, svg, css, narration } of stories) {
  mkdirSync(`${DIST}${story.id}`, { recursive: true });
  if (narration) {
    mkdirSync(`${DIST}${story.id}/narration`);
    for (const r of narration.scenes) cpSync(`${APP_DIR}stories/${story.id}/narration/${r.file}`, `${DIST}${story.id}/narration/${r.file}`);
  }
  writeFileSync(
    `${DIST}${story.id}/index.html`,
    render({ title: `${story.title} · Blanketby`, description: story.description, body: storyBody(story, svg, narration), css }),
  );
}

const list = stories.map(({ story }) => `<li><a href="/${story.id}/">${esc(story.title)}</a></li>`).join("\n");
writeFileSync(
  `${DIST}index.html`,
  render({
    title: "Blanketby: bedtime stories",
    description: "Short, gentle, animated bedtime stories from a sleepy little village, with soft music.",
    body: `<main class="bb-home">
<div class="bb-moon" aria-hidden="true"></div>
<h1>Blanketby</h1>
<p>Gentle bedtime stories from a sleepy little village, with soft music. Turn the brightness down and read along.</p>
<ul>
${list}
</ul>
</main>`,
  }),
);

writeFileSync(
  `${DIST}404.html`,
  render({
    title: "Not here · Blanketby",
    description: "This page is not in Blanketby.",
    body: `<main class="bb-home">
<h1>Shhh…</h1>
<p>Everyone here is asleep, and this page isn’t in Blanketby.</p>
<ul><li><a href="/">Back to the stories</a></li></ul>
</main>`,
  }),
);

console.log(`Blanketby: built ${stories.length} ${stories.length === 1 ? "story" : "stories"} into dist/`);
