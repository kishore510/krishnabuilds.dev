// @ts-check
// Loading and checking Blanketby stories. Pure apart from loadStories, so
// test/story.test.js can run the checks on made-up stories.
//
// A story lives in stories/<id>/:
//   story.json  title, description, refrain, status and its scenes (below)
//   world.svg   the whole picture, in world units; the camera moves over it
//   world.css   what each scene's flags do to the picture
// A scene is { camera: [cx, cy, zoom], text: [...lines], on?, off?, set? }:
// `on` and `off` add and remove flags (classes on the stage) and `set` sets
// data- attributes; both carry on into later scenes until changed.

import { existsSync, readdirSync, readFileSync } from "node:fs";

/** @typedef {{ camera: number[], text: string[], on?: string[], off?: string[], set?: Record<string, string> }} Scene */
/** @typedef {{ id: string, title: string, description: string, refrain: string, status: "draft" | "approved", scenes: Scene[] }} Story */

export const APP_DIR = new URL("../", import.meta.url).pathname;

// The series' wind-down (docs/blanketby/plan.md, "Writing the stories").
export const WORDS = { min: 400, max: 800 };
export const SCENES = { min: 6, max: 14 };
// Every story ends with each resident wished goodnight, then the village
// (docs/blanketby/design.md).
export const GOODNIGHT = ["Goodnight, Moss.", "Goodnight, Nell.", "Goodnight, Granny Tuft.", "Goodnight, Pip.", "Goodnight, Blanketby."];

const ID = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;
const FLAG = /^[a-z][a-z0-9-]*$/;

/** @param {string} text */
export function countWords(text) {
  return text.split(/\s+/).filter((w) => /[A-Za-z0-9]/.test(w)).length;
}

/** @param {Story} story */
export function storyWords(story) {
  return story.scenes.reduce((sum, s) => sum + countWords(s.text.join(" ")), 0);
}

/**
 * Everything wrong with a story; empty when it is fine.
 * @param {Story} story
 * @param {string} [folder] the folder it was loaded from
 * @returns {string[]}
 */
export function checkStory(story, folder) {
  /** @type {string[]} */
  const problems = [];
  const fail = (/** @type {string} */ msg) => problems.push(msg);

  if (!ID.test(story.id ?? "")) fail(`id ${JSON.stringify(story.id)} must be a lowercase slug`);
  if (folder !== undefined && story.id !== folder) fail(`id ${story.id} must match its folder, ${folder}`);
  for (const key of /** @type {const} */ (["title", "description", "refrain"])) {
    if (typeof story[key] !== "string" || !story[key].trim()) fail(`${key} is missing`);
  }
  if (story.status !== "draft" && story.status !== "approved") fail(`status must be "draft" or "approved"`);
  if (!Array.isArray(story.scenes)) return [...problems, "scenes is missing"];

  const n = story.scenes.length;
  if (n < SCENES.min || n > SCENES.max) fail(`${n} scenes; a story has ${SCENES.min} to ${SCENES.max}`);

  story.scenes.forEach((scene, i) => {
    const at = `scene ${i + 1}`;
    const cam = scene.camera;
    if (!Array.isArray(cam) || cam.length !== 3 || !cam.every(Number.isFinite) || cam[2] <= 0) {
      fail(`${at}: camera must be [cx, cy, zoom] with zoom above 0`);
    }
    if (!Array.isArray(scene.text) || !scene.text.length || scene.text.some((l) => typeof l !== "string" || !l.trim())) {
      fail(`${at}: text must be a list of lines`);
    }
    for (const f of [...(scene.on ?? []), ...(scene.off ?? [])]) {
      if (!FLAG.test(f)) fail(`${at}: flag ${JSON.stringify(f)} must be a lowercase word`);
    }
    for (const [k, v] of Object.entries(scene.set ?? {})) {
      if (!FLAG.test(k) || typeof v !== "string") fail(`${at}: set.${k} must be a lowercase name with a string value`);
    }
  });
  if (problems.length) return problems;

  const words = storyWords(story);
  if (words < WORDS.min || words > WORDS.max) fail(`${words} words; a story has ${WORDS.min} to ${WORDS.max}`);

  const refrains = story.scenes.flatMap((s) => s.text).filter((l) => l === story.refrain).length;
  if (refrains < 3) fail(`the refrain is said ${refrains} times; say it at least 3 times, as a line of its own`);

  const last = story.scenes[n - 1].text;
  if (last.slice(-GOODNIGHT.length).join("|") !== GOODNIGHT.join("|")) {
    fail(`the last scene must end with the series goodnight: ${GOODNIGHT.join(" ")}`);
  }
  return problems;
}

/**
 * Every story in stories/, with its picture and styles.
 * @returns {{ story: Story, svg: string, css: string }[]}
 */
export function loadStories() {
  const dir = `${APP_DIR}stories/`;
  return readdirSync(dir, { withFileTypes: true })
    .filter((d) => d.isDirectory())
    .map((d) => d.name)
    .sort()
    .map((name) => {
      const at = `${dir}${name}/`;
      for (const file of ["story.json", "world.svg", "world.css"]) {
        if (!existsSync(at + file)) throw new Error(`stories/${name}/${file} is missing`);
      }
      const story = /** @type {Story} */ (JSON.parse(readFileSync(`${at}story.json`, "utf8")));
      const problems = checkStory(story, name);
      if (problems.length) throw new Error(`stories/${name}/story.json has problems:\n- ${problems.join("\n- ")}`);
      return { story, svg: readFileSync(`${at}world.svg`, "utf8"), css: readFileSync(`${at}world.css`, "utf8") };
    });
}
