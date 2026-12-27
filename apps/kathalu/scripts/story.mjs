// @ts-check
// Loads the stories and checks them. The build stops on any problem, and
// test/story.test.js runs the same checks.

import { existsSync, readdirSync, readFileSync } from "node:fs";

export const APP_DIR = new URL("../", import.meta.url).pathname;
export const EFFECTS = ["heat", "lamp", "dust", "sun", "clouds", "rain", "sparkle", "petals", "fireflies", "none"];
/** Kinds of moving area and of light (drawn by src/life.js; test/story.test.js holds the two lists together). */
export const AREAS = ["flame", "water", "smoke", "leaves", "cloth"];
export const LIGHTS = ["glow", "dusk", "dawn", "flash", "shadow"];
/** A box in percent of the picture, [x, y, w, h], inside it. @param {unknown} b */
export const isBox = (b) => Array.isArray(b) && b.length === 4 && b.every((v) => Number.isFinite(v)) && b[0] >= 0 && b[1] >= 0 && b[2] >= 2 && b[3] >= 2 && b[0] + b[2] <= 100 && b[1] + b[3] <= 100;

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
 * @typedef {{ kind: string, box: number[] }} Area a moving area: a flame, water, smoke, leaves or cloth, in a box of the picture
 * @typedef {{ kind: string, at?: number[], t?: number, box?: number[] }} Light light over a scene: glow (at), dusk, dawn, flash (t), shadow (t, box)
 * @typedef {{ img: string, t: number, before?: boolean }} Beat a second version of the picture with one change, crossfaded on a line at t (shown until t if before)
 * @typedef {{ back: string, front: string }} Depth the picture as two layers, the people (front, with alpha) lifted off the background (back)
 * @typedef {{ img: string, alt: string, t: number, fx: string, cam: number[], te: string, en: string, cut?: string, move?: number[], areas?: Area[], light?: Light[], beat?: Beat, depth?: Depth }} Scene
 * @typedef {{ t: number, img: string, fx: string, cam: number[], cut?: string, areas?: Area[], light?: Light[], clip?: string, sound?: number }} Shot one camera shot, shown from t to the next one's; `cut` is "hard" (a straight cut) or "black", else a crossfade; `clip` is a moving shot for the video only (the site shows the picture), with its own sound at `sound`
 * @typedef {{ id: string, title: string, titleEn: string, blurb: string }} Series
 * @typedef {{
 *   id: string, title: string, titleEn: string, description: string, place: string, moral: string,
 *   number: number, published: string, themes: string[], summary: string,
 *   series?: { id: string, part: number }, youtube?: string, cover?: number, coverEn?: number | "right" | "left" | "bottom-left" | "none", coverOneLine?: boolean, translit?: Record<string, string>,
 *   narration: { file: string, seconds: number, credit: string },
 *   lightning?: number[], shots?: Shot[], scenes: Scene[], cues: [number, number, string][]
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
  if (story.coverEn !== undefined && story.coverEn !== "right" && story.coverEn !== "left" && story.coverEn !== "bottom-left" && story.coverEn !== "none" && !(Number.isInteger(story.coverEn) && story.coverEn >= 200 && story.coverEn <= 560)) out.push("coverEn is how far down the YouTube cover (720 high) its English line goes: 200 to 560, right for the top right corner, left for the middle of the left edge, or bottom-left for the bottom left corner, or none for no English band");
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
    if (s.areas !== undefined) {
      if (!Array.isArray(s.areas) || s.areas.length < 1 || s.areas.length > 2) out.push(`${at}: areas are one or two moving areas, no more`);
      else for (const a of s.areas) if (!AREAS.includes(a.kind) || !isBox(a.box)) out.push(`${at}: an area is { kind: one of ${AREAS.join(", ")}, box: [x%, y%, w%, h%] inside the picture }`);
    }
    if (s.light !== undefined) {
      const end = i < story.scenes.length - 1 ? story.scenes[i + 1].t : (n?.seconds ?? Infinity);
      if (!Array.isArray(s.light) || s.light.length < 1 || s.light.length > 2) out.push(`${at}: light is one or two layers, no more`);
      else
        for (const l of s.light) {
          if (!LIGHTS.includes(l.kind)) out.push(`${at}: unknown light "${l.kind}" (one of ${LIGHTS.join(", ")})`);
          if (l.kind === "glow" && !(Array.isArray(l.at) && l.at.length === 2 && l.at.every((v) => Number.isFinite(v) && v >= 0 && v <= 100))) out.push(`${at}: a glow is at [x%, y%] of the picture`);
          if ((l.kind === "flash" || l.kind === "shadow") && !(Number.isFinite(l.t) && /** @type {number} */ (l.t) >= s.t && /** @type {number} */ (l.t) < end)) out.push(`${at}: a ${l.kind} has a time t inside the scene`);
          if (l.kind === "shadow" && !isBox(l.box)) out.push(`${at}: a shadow passes across a box: [x%, y%, w%, h%] inside the picture`);
        }
    }
    if (s.beat !== undefined) {
      const end = i < story.scenes.length - 1 ? story.scenes[i + 1].t : (n?.seconds ?? Infinity);
      const b = s.beat;
      if (!b || typeof b.img !== "string" || !existsSync(`${dir}img/${b.img}`)) out.push(`${at}: a beat is { img, t, before? } with its picture in img/`);
      else if (!(Number.isFinite(b.t) && b.t > s.t && b.t < end - 0.6)) out.push(`${at}: a beat's time t is inside the scene`);
      if (s.areas || s.depth) out.push(`${at}: a beat goes in a scene without moving areas or depth`);
    }
    if (s.depth !== undefined) {
      const d = s.depth;
      if (!d || [d.back, d.front].some((f) => typeof f !== "string" || !existsSync(`${dir}img/${f}`))) out.push(`${at}: depth is { back, front } with both pictures in img/`);
      if (s.areas) out.push(`${at}: depth goes in a scene without moving areas`);
    }
    if (s.move !== undefined) {
      const end = i < story.scenes.length - 1 ? story.scenes[i + 1].t : (n?.seconds ?? Infinity);
      if (!Array.isArray(s.move) || s.move.length !== 4 || s.move.some((v) => !Number.isFinite(v)) || s.move[1] < 1) out.push(`${at}: move is [at, scale, x%, y%], a second camera move from a line's start, scale 1 or more`);
      else if (!(s.move[0] > s.t && s.move[0] < end - 1)) out.push(`${at}: move starts at ${s.move[0]}, outside the scene (${s.t} to ${end}, less a second)`);
    }
  });
  if (story.scenes.filter((s) => s.beat).length > 2) out.push("two beats a story at most");
  if (story.shots !== undefined) out.push(...shotProblems(story, dir));
  let prev = -1;
  story.cues.forEach(([start, end, text], i) => {
    if (!(start > prev) || !(end > start) || !text) out.push(`caption ${i + 1} is out of order, empty or ends before it starts`);
    if (n && end > n.seconds + 0.5) out.push(`caption ${i + 1} ends after the narration`);
    prev = start;
  });
  return out;
}

/**
 * Problems with a story's shots: many pictures a scene, cut like a film.
 * They run from 0 in order, and every scene starts with one of its own.
 * @param {Story} story @param {string} dir
 */
function shotProblems(story, dir) {
  const shots = story.shots;
  if (!Array.isArray(shots) || !shots.length) return ["shots is a list of { t, img, fx, cam, cut?, areas?, light? }"];
  /** @type {string[]} */
  const out = [];
  shots.forEach((s, i) => {
    const at = `shot ${i + 1}`;
    if (i === 0 ? s.t !== 0 : !(s.t > shots[i - 1].t)) out.push(`${at}: starts at ${s.t}, out of order (the first starts at 0)`);
    if (s.t >= story.narration.seconds) out.push(`${at}: starts after the narration ends`);
    if (typeof s.img !== "string" || !existsSync(`${dir}img/${s.img}`)) out.push(`${at}: picture img/${s.img} is missing`);
    if (!EFFECTS.includes(s.fx)) out.push(`${at}: unknown effect "${s.fx}"`);
    if (!Array.isArray(s.cam) || s.cam.length !== 6 || !s.cam.every(Number.isFinite) || s.cam[0] < 1 || s.cam[3] < 1) out.push(`${at}: cam is [scale, x%, y%, scale, x%, y%] with scales of 1 or more`);
    if (s.cut !== undefined && ((s.cut !== "hard" && s.cut !== "black") || i === 0)) out.push(`${at}: cut is "hard" or "black", and not on the first shot`);
    if (i && s.cut === undefined && s.img === shots[i - 1].img) out.push(`${at}: a picture can't crossfade into itself; give it cut: "hard"`);
    if (s.areas?.some((a) => !AREAS.includes(a.kind) || !isBox(a.box))) out.push(`${at}: an area is { kind: one of ${AREAS.join(", ")}, box: [x%, y%, w%, h%] inside the picture }`);
    if (s.light?.some((l) => !LIGHTS.includes(l.kind))) out.push(`${at}: unknown light (one of ${LIGHTS.join(", ")})`);
  });
  story.scenes.forEach((s, i) => {
    if (!shots.some((x) => x.t === s.t)) out.push(`scene ${i + 1}: no shot starts with it, at ${s.t}`);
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

/**
 * Is a story out yet? It goes live at 12:00 UK time on its `published` date,
 * with its YouTube video. The build leaves out the ones that aren't, and
 * deploy-kathalu.yml rebuilds just after noon every day.
 * @param {{ published: string }} story @param {Date} [now]
 */
export function isLive(story, now = new Date()) {
  const uk = Object.fromEntries(
    new Intl.DateTimeFormat("en-GB", { timeZone: "Europe/London", year: "numeric", month: "2-digit", day: "2-digit", hour: "2-digit", hourCycle: "h23" })
      .formatToParts(now)
      .map((p) => [p.type, p.value]),
  );
  return `${uk.year}-${uk.month}-${uk.day}T${uk.hour}` >= `${story.published}T12`;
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
