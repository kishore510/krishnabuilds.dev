// @ts-check
// Loading and checking Blanketby stories. Pure apart from loadStories, so
// test/story.test.js can run the checks on made-up stories.
//
// A story lives in stories/<id>/:
//   story.json  title, description, refrain, status and its scenes (below)
//   world.svg   the whole picture, in world units; the camera moves over it
//   world.css   what each scene's flags do to the picture
//   cover.svg   a small picture for its book on the shelf
//   narration/  optional: the recorded voice, one MP3 per scene, and
//               narration.json (made by scripts/narrate.mjs, below)
// A scene is { camera: [cx, cy, zoom], text: [...lines], on?, off?, set? }:
// `on` and `off` add and remove flags (classes on the stage) and `set` sets
// data- attributes; both carry on into later scenes until changed.
// stories/shelf.json lists every story, in the order the shelf shows them.

import { createHash } from "node:crypto";
import { existsSync, readdirSync, readFileSync } from "node:fs";

/** @typedef {{ camera: number[], text: string[], on?: string[], off?: string[], set?: Record<string, string> }} Scene */
/** @typedef {{ id: string, title: string, description: string, refrain: string, status: "draft" | "approved", scenes: Scene[] }} Story */

/**
 * stories/<id>/narration/narration.json: which voice read the story, and
 * each scene's file, length and a hash of what was read, so a change to the
 * text or the voice shows up as stale narration.
 * @typedef {{ service: string, voice: string, model: string, credit: string, scenes: { file: string, seconds: number, hash: string }[] }} Narration
 */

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
 * What a scene's recording was made from: the voice and the words.
 * @param {{ service: string, voice: string, model: string }} voice
 * @param {Scene} scene
 */
export function sceneHash(voice, scene) {
  return createHash("sha256")
    .update(JSON.stringify([voice.service, voice.voice, voice.model, scene.text]))
    .digest("hex")
    .slice(0, 16);
}

/** The file for scene i (from 0). @param {number} i */
export const sceneFile = (i) => `${String(i + 1).padStart(2, "0")}.mp3`;

/**
 * Everything wrong with a story's narration; empty when it matches the story.
 * @param {Story} story
 * @param {Narration} narration
 * @param {(file: string) => boolean} [exists] whether a file is in narration/
 * @returns {string[]}
 */
export function checkNarration(story, narration, exists = () => true) {
  /** @type {string[]} */
  const problems = [];
  for (const key of /** @type {const} */ (["service", "voice", "model", "credit"])) {
    if (typeof narration[key] !== "string" || !narration[key].trim()) problems.push(`${key} is missing`);
  }
  if (!Array.isArray(narration.scenes)) return [...problems, "scenes is missing"];
  if (narration.scenes.length !== story.scenes.length) {
    problems.push(`${narration.scenes.length} recordings for ${story.scenes.length} scenes`);
  }
  story.scenes.forEach((scene, i) => {
    const rec = narration.scenes[i];
    if (!rec) return;
    const at = `scene ${i + 1}`;
    if (rec.file !== sceneFile(i)) problems.push(`${at}: file must be ${sceneFile(i)}`);
    else if (!exists(rec.file)) problems.push(`${at}: ${rec.file} is missing`);
    if (!(rec.seconds > 0)) problems.push(`${at}: seconds must be above 0`);
    if (rec.hash !== sceneHash(narration, scene)) problems.push(`${at}: the text changed since it was recorded`);
  });
  return problems;
}

/**
 * One story's story.json, checked.
 * @param {string} id
 * @returns {Story}
 */
export function loadStoryFile(id) {
  const path = `${APP_DIR}stories/${id}/story.json`;
  if (!ID.test(id) || !existsSync(path)) throw new Error(`no story ${JSON.stringify(id)} in stories/`);
  const story = /** @type {Story} */ (JSON.parse(readFileSync(path, "utf8")));
  const problems = checkStory(story, id);
  if (problems.length) throw new Error(`stories/${id}/story.json has problems:\n- ${problems.join("\n- ")}`);
  return story;
}

/**
 * Everything wrong with the shelf's order; empty when it lists each story once.
 * @param {unknown} shelf what stories/shelf.json holds
 * @param {string[]} folders the story folders
 * @returns {string[]}
 */
export function checkShelf(shelf, folders) {
  if (!Array.isArray(shelf) || !shelf.every((id) => typeof id === "string")) return ["shelf.json must be a list of story ids"];
  /** @type {string[]} */
  const problems = [];
  const seen = new Set();
  for (const id of shelf) {
    if (seen.has(id)) problems.push(`${id} is on the shelf twice`);
    seen.add(id);
    if (!folders.includes(id)) problems.push(`${id} is on the shelf but not in stories/`);
  }
  for (const f of folders) if (!seen.has(f)) problems.push(`${f} is in stories/ but not on the shelf`);
  return problems;
}

/**
 * Every story in stories/, in shelf order, with its picture, styles, cover
 * and narration, if any.
 * @returns {{ story: Story, svg: string, css: string, cover: string, narration: Narration | null }[]}
 */
export function loadStories() {
  const dir = `${APP_DIR}stories/`;
  const folders = readdirSync(dir, { withFileTypes: true })
    .filter((d) => d.isDirectory())
    .map((d) => d.name);
  const shelf = JSON.parse(readFileSync(`${dir}shelf.json`, "utf8"));
  const wrong = checkShelf(shelf, folders);
  if (wrong.length) throw new Error(`stories/shelf.json has problems:\n- ${wrong.join("\n- ")}`);
  return /** @type {string[]} */ (shelf)
    .map((name) => {
      const at = `${dir}${name}/`;
      for (const file of ["story.json", "world.svg", "world.css", "cover.svg"]) {
        if (!existsSync(at + file)) throw new Error(`stories/${name}/${file} is missing`);
      }
      const story = loadStoryFile(name);
      /** @type {Narration | null} */
      let narration = null;
      if (existsSync(`${at}narration/narration.json`)) {
        narration = JSON.parse(readFileSync(`${at}narration/narration.json`, "utf8"));
        const wrong = checkNarration(story, /** @type {Narration} */ (narration), (f) => existsSync(`${at}narration/${f}`));
        if (wrong.length) {
          throw new Error(
            `stories/${name}/narration is out of date:\n- ${wrong.join("\n- ")}\n` +
              `Record it again with: pnpm narrate ${name} (see scripts/narrate.mjs)`,
          );
        }
      }
      return {
        story,
        svg: readFileSync(`${at}world.svg`, "utf8"),
        css: readFileSync(`${at}world.css`, "utf8"),
        cover: readFileSync(`${at}cover.svg`, "utf8"),
        narration,
      };
    });
}
