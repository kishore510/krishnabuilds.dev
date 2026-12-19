// @ts-check
// Loads the stories and checks them. The build stops on any problem, and
// test/story.test.js runs the same checks.

import { existsSync, readdirSync, readFileSync } from "node:fs";

export const APP_DIR = new URL("../", import.meta.url).pathname;
export const EFFECTS = ["heat", "lamp", "dust", "sun", "clouds", "rain", "sparkle", "petals", "fireflies"];

/** The themes a story can have, in the order the home page shows them. */
export const THEMES = [
  { id: "clever", title: "తెలివి", titleEn: "Clever" },
  { id: "kind", title: "మంచితనం", titleEn: "Kindness" },
  { id: "together", title: "ఐకమత్యం", titleEn: "Together" },
  { id: "friends", title: "స్నేహం", titleEn: "Friends" },
  { id: "animals", title: "జంతువులు", titleEn: "Animals and birds" },
  { id: "spooky", title: "దెయ్యాలు", titleEn: "Ghosts and spooks" },
  { id: "fields", title: "పొలం, పంట", titleEn: "Fields and harvests" },
  { id: "festivals", title: "పండుగలు", titleEn: "Festivals" },
];
const THEME_IDS = THEMES.map((t) => t.id);
export const SUMMARY_MAX = 100;

/**
 * @typedef {{ img: string, alt: string, t: number, fx: string, cam: number[], te: string, en: string, cut?: string, move?: number[] }} Scene
 * @typedef {{ id: string, title: string, titleEn: string, blurb: string }} Series
 * @typedef {{
 *   id: string, title: string, titleEn: string, description: string, place: string, moral: string,
 *   number: number, published: string, themes: string[], summary: string,
 *   series?: { id: string, part: number }, youtube?: string, cover?: number, coverEn?: number, translit?: Record<string, string>,
 *   narration: { file: string, seconds: number, credit: string },
 *   lightning?: number[], scenes: Scene[], cues: [number, number, string][]
 * }} Story
 */

/**
 * The scene whose picture stands for the story on cards, link previews, the
 * lock screen and the YouTube cover: `cover` (a scene number), else the first.
 * A Panchatantra story opens in the ashram, so it names a scene of the tale.
 * @param {Story} story
 */
export function coverScene(story) {
  return story.scenes[(story.cover ?? 1) - 1] ?? story.scenes[0];
}

/** Every problem with one story, as sentences; empty if none. @param {Story} story @param {string} dir */
export function problems(story, dir) {
  const out = [];
  const folder = dir.split("/").filter(Boolean).pop();
  if (story.id !== folder) out.push(`id "${story.id}" should match its folder "${folder}"`);
  for (const key of ["title", "titleEn", "description", "place", "moral"]) {
    if (typeof story[/** @type {keyof Story} */ (key)] !== "string" || !story[/** @type {keyof Story} */ (key)]) out.push(`${key} is missing`);
  }
  if (!Number.isInteger(story.number) || story.number < 1) out.push("number is the story's place in the library: 1, 2, 3…");
  if (!/^\d{4}-\d{2}-\d{2}$/.test(story.published ?? "") || Number.isNaN(Date.parse(story.published))) out.push("published is a date, YYYY-MM-DD");
  if (!Array.isArray(story.themes) || !story.themes.length) out.push(`themes needs one or more of: ${THEME_IDS.join(", ")}`);
  else for (const t of story.themes) if (!THEME_IDS.includes(t)) out.push(`unknown theme "${t}" (one of: ${THEME_IDS.join(", ")})`);
  if (typeof story.summary !== "string" || !story.summary) out.push("summary is missing");
  else if (story.summary.length > SUMMARY_MAX) out.push(`summary is ${story.summary.length} characters; keep it to ${SUMMARY_MAX}, one line on a card`);
  if (story.series && (typeof story.series.id !== "string" || !Number.isInteger(story.series.part) || story.series.part < 1)) out.push("series is { id, part } with part 1, 2, 3…");
  if (story.youtube !== undefined && !/^https:\/\/(www\.)?(youtube\.com|youtu\.be)\//.test(story.youtube)) out.push("youtube is a https://youtube.com/ or https://youtu.be/ link");
  if (story.cover !== undefined && (!Number.isInteger(story.cover) || story.cover < 1 || story.cover > (story.scenes?.length ?? 0))) out.push("cover is the number of the scene whose picture stands for the story: 1 to the last scene");
  if (story.coverEn !== undefined && !(Number.isInteger(story.coverEn) && story.coverEn >= 200 && story.coverEn <= 560)) out.push("coverEn is how far down the YouTube cover (720 high) its English line goes: 200 to 560");
  if (story.translit !== undefined) {
    if (typeof story.translit !== "object" || Array.isArray(story.translit)) out.push("translit is { Telugu word: its spelling in English letters }");
    else
      for (const [te, lat] of Object.entries(story.translit)) {
        if (!/^[\u0c00-\u0c7f]+$/.test(te)) out.push(`translit: "${te}" should be a Telugu word, with no spaces`);
        if (typeof lat !== "string" || !/^[A-Za-z'-]+$/.test(lat)) out.push(`translit: "${te}" should be spelled in plain English letters`);
      }
  }
  const n = story.narration;
  if (!n || !existsSync(`${dir}${n.file}`)) out.push("its narration file is missing");
  if (!Array.isArray(story.scenes) || story.scenes.length < 2) {
    out.push("it needs at least two scenes");
    return out;
  }
  story.scenes.forEach((s, i) => {
    const at = `scene ${i + 1}`;
    if (!existsSync(`${dir}img/${s.img}`)) out.push(`${at}: picture img/${s.img} is missing`);
    if (!s.alt) out.push(`${at}: the picture needs alt text`);
    if (!s.te || !s.en) out.push(`${at}: needs its Telugu and English text`);
    if (!EFFECTS.includes(s.fx)) out.push(`${at}: unknown effect "${s.fx}"`);
    if (!Array.isArray(s.cam) || s.cam.length !== 6 || s.cam[0] < 1 || s.cam[3] < 1) out.push(`${at}: cam is [scale, x%, y%, scale, x%, y%] with scales of 1 or more`);
    if (i === 0 ? s.t !== 0 : s.t <= story.scenes[i - 1].t) out.push(`${at}: starts at ${s.t}, out of order (the first starts at 0)`);
    if (n && s.t >= n.seconds) out.push(`${at}: starts after the narration ends`);
    if (s.cut !== undefined && (s.cut !== "black" || i === 0)) out.push(`${at}: cut is "black" (a fade through black into the scene), and not on the first scene`);
    if (s.move !== undefined) {
      const end = i < story.scenes.length - 1 ? story.scenes[i + 1].t : (n?.seconds ?? Infinity);
      if (!Array.isArray(s.move) || s.move.length !== 4 || s.move.some((v) => !Number.isFinite(v)) || s.move[1] < 1) out.push(`${at}: move is [at, scale, x%, y%], a second camera move from a line's start, scale 1 or more`);
      else if (!(s.move[0] > s.t && s.move[0] < end - 1)) out.push(`${at}: move starts at ${s.move[0]}, outside the scene (${s.t} to ${end}, less a second)`);
    }
  });
  let prev = -1;
  story.cues.forEach(([start, end, text], i) => {
    if (!(start > prev) || !(end > start) || !text) out.push(`caption ${i + 1} is out of order, empty or ends before it starts`);
    if (n && end > n.seconds + 0.5) out.push(`caption ${i + 1} ends after the narration`);
    prev = start;
  });
  return out;
}

/** Every series, by id. @returns {Map<string, Series>} */
export function loadSeries() {
  const root = `${APP_DIR}series/`;
  /** @type {Map<string, Series>} */
  const all = new Map();
  if (!existsSync(root)) return all;
  for (const file of readdirSync(root).filter((f) => f.endsWith(".json")).sort()) {
    /** @type {Series} */
    const s = JSON.parse(readFileSync(`${root}${file}`, "utf8"));
    if (s.id !== file.replace(/\.json$/, "")) throw new Error(`series/${file}: id "${s.id}" should match the file name`);
    if (!s.title || !s.titleEn || !s.blurb) throw new Error(`series/${file}: needs title, titleEn and blurb`);
    all.set(s.id, s);
  }
  return all;
}

/** Problems across the whole library: numbers and series parts must be unique. @param {Story[]} stories @param {Map<string, Series>} series */
export function libraryProblems(stories, series) {
  const out = [];
  const numbers = new Map();
  const parts = new Map();
  for (const s of stories) {
    if (numbers.has(s.number)) out.push(`${s.id}: number ${s.number} is also ${numbers.get(s.number)}'s`);
    numbers.set(s.number, s.id);
    if (!s.series) continue;
    if (!series.has(s.series.id)) out.push(`${s.id}: unknown series "${s.series.id}" (add series/${s.series.id}.json)`);
    const key = `${s.series.id} ${s.series.part}`;
    if (parts.has(key)) out.push(`${s.id}: part ${s.series.part} of ${s.series.id} is also ${parts.get(key)}`);
    parts.set(key, s.id);
  }
  return out;
}

/** Every story, newest first (by number), checked. @returns {{ story: Story, dir: string }[]} */
export function loadStories() {
  const root = `${APP_DIR}stories/`;
  const ids = readdirSync(root, { withFileTypes: true })
    .filter((d) => d.isDirectory())
    .map((d) => d.name)
    .sort();
  const all = ids.map((id) => {
    const dir = `${root}${id}/`;
    /** @type {Story} */
    const story = JSON.parse(readFileSync(`${dir}story.json`, "utf8"));
    return { story, dir };
  });
  const errors = all.flatMap(({ story, dir }) => problems(story, dir).map((p) => `${story.id}: ${p}`));
  if (!errors.length) errors.push(...libraryProblems(all.map((s) => s.story), loadSeries()));
  if (errors.length) throw new Error(`Story problems:\n${errors.join("\n")}`);
  return all.sort((a, b) => b.story.number - a.story.number);
}
