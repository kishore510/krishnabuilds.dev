// @ts-check
// Loads the stories and checks them. The build stops on any problem, and
// test/story.test.js runs the same checks.

import { existsSync, readdirSync, readFileSync } from "node:fs";

export const APP_DIR = new URL("../", import.meta.url).pathname;
export const EFFECTS = ["heat", "lamp", "dust", "sun", "clouds", "rain", "sparkle", "petals", "fireflies"];

/**
 * @typedef {{ img: string, alt: string, t: number, fx: string, cam: number[], te: string, en: string }} Scene
 * @typedef {{
 *   id: string, title: string, titleEn: string, description: string, place: string, moral: string,
 *   narration: { file: string, seconds: number, credit: string },
 *   lightning?: number[], scenes: Scene[], cues: [number, number, string][]
 * }} Story
 */

/** Every problem with one story, as sentences; empty if none. @param {Story} story @param {string} dir */
export function problems(story, dir) {
  const out = [];
  const folder = dir.split("/").filter(Boolean).pop();
  if (story.id !== folder) out.push(`id "${story.id}" should match its folder "${folder}"`);
  for (const key of ["title", "titleEn", "description", "place", "moral"]) {
    if (typeof story[/** @type {keyof Story} */ (key)] !== "string" || !story[/** @type {keyof Story} */ (key)]) out.push(`${key} is missing`);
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
  });
  let prev = -1;
  story.cues.forEach(([start, end, text], i) => {
    if (!(start > prev) || !(end > start) || !text) out.push(`caption ${i + 1} is out of order, empty or ends before it starts`);
    if (n && end > n.seconds + 0.5) out.push(`caption ${i + 1} ends after the narration`);
    prev = start;
  });
  return out;
}

/** Every story, in folder order, checked. @returns {{ story: Story, dir: string }[]} */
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
  if (errors.length) throw new Error(`Story problems:\n${errors.join("\n")}`);
  return all;
}
