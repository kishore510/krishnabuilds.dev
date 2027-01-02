#!/usr/bin/env node
// @ts-check
// The Kathalu story pipeline. Not part of the build: it calls services, so
// it reads their keys from the environment. Run from apps/kathalu:
//
//   pnpm story new <id>              start a draft in the work folder
//   pnpm story check <id>            check the draft, and print it for the owner's read
//   pnpm story approve <id>          record that the owner has read the Telugu (only on their word)
//   pnpm story paint <id> [what]     character sheets, then scenes, into the work folder (first asks for
//                                    each picture to be checked against the words, in checks.md)
//   pnpm story keep <id> <who>       keep a character's sheet in characters/, for later stories
//   pnpm story record <id>           the narration, Gemini TTS, WAV to MP3
//   pnpm story time <id>             captions and scene times from the recording
//   pnpm story assemble <id>         write stories/<id>/ from the work folder
//   pnpm story stage <id>            camera, effects, cuts and moves from the draft into story.json (no re-recording)
//   pnpm story shots <id>            a story cut like a film (shots.md): checks it, with its pictures, cost and times
//   pnpm story shots <id> --paint --budget=<pounds>   its pictures not yet painted (or: --paint <name> … again)
//   pnpm story shots <id> --write    the pictures and the cut into stories/<id>/ (free, as often as you like)
//   pnpm story shots <id> --sheet    every shot's first and last frame on sheets, to look through (free)
//   pnpm story beat <id> <n>         optional: scene n repainted with its beat's one change (about 5p; --again repaints)
//   pnpm story depth <id> <n>        optional: scene n's people lifted off the background (about 5p; --again repaints)
//   pnpm story video <id>            the MP4s for YouTube and Shorts
//                                    (paint, record, make and shots --paint need --budget=<pounds>, the
//                                    owner's limit for the whole story: a step it doesn't cover whole isn't begun)
//   pnpm story animate <id> [n] --go optional, costly: a moving clip per scene, for
//                                    pnpm story video <id> --animated
//   pnpm story youtube <id>          what would go to YouTube, and a code to confirm it with
//   pnpm story youtube <id> --confirm=<code>   upload it (private), on the owner's word
//   pnpm story youtube <id> --update   new title, description and tags for an uploaded story (then --confirm=<code>)
//   pnpm story youtube <id> --thumbnail   a new cover for an uploaded story, from its cover scene (then --confirm=<code>)
//   pnpm story set <set-id>          a set of three stories, or a collection of 2 to 12 (collection: true), as one YouTube video (sets/<set-id>.json):
//                                    the bridges recorded, each story rendered, all joined, with chapters
//                                    (--quiet-bridges, a proof set only: silent bridges, no Gemini credit)
//   pnpm story set <set-id> --check  the bridges' Telugu for the owner's read (--approve on their word)
//   pnpm story youtube <set-id> --set   what would go to YouTube for a set, and its confirm code
//   pnpm story youtube check         the YouTube token works, and which channel it uploads to
//   pnpm story youtube test-clip --go          a 5-second private test upload (--delete removes it)
//
// The work folder is $KATHALU_WORK/<id>/ (default ~/kathalu-work/<id>/),
// outside the repo: drafts in progress, every painting and take, transcripts.
// See docs/kathalu/making-a-story.md.

import { execFileSync, spawnSync } from "node:child_process";
import { createHash } from "node:crypto";
import { copyFileSync, existsSync, mkdirSync, readdirSync, readFileSync, renameSync, rmSync, statSync, writeFileSync } from "node:fs";
import { createRequire } from "node:module";
import { setTimeout as sleep } from "node:timers/promises";
import { homedir } from "node:os";

import sharp from "sharp";

import { APP_DIR, loadSeries, libraryProblems, loadStories, problems } from "../scripts/story.mjs";
import { latinFor } from "../scripts/translit.mjs";
import { castFor, draftProblems, staging, hasVoices, speechTagWarnings, loadDraft, NARRATOR, parseDraft, teluguHash, template } from "./lib/draft.mjs";
import { askChecks, spendProblem, toMake, unchecked } from "./lib/guard.mjs";
import { animate, ANIMATE_MODEL, calls, IMAGE_MODEL, money, paint, PRICES, speak, speakLines, STT_BATCH, transcribe, TTS_MODEL } from "./lib/services.mjs";
import { budgetPence, clipPlan, COST_NOTE, finishGraph, hasSpeech, motionPrompt, pence, pounds, sceneGraph, TOKENS_PER_CLIP } from "./lib/animation.mjs";
import { capPieces, compareCues, piecesFromSilences, sentences, timeStory, unLatin } from "./lib/timing.mjs";
import { badgeBox, buildAss, buildCoverAss, buildSrt, coverGraph, coverLayout, coverOverlaySvg, END_SCREEN, filmGraph, filterGraph, FPS, INTRO, sceneFrames, shortCut, teaserGraph, teaserProblems, videoPictures } from "./lib/video.mjs";
import { overlayKey, renderOverlay } from "./lib/overlay.mjs";
import { drawShots, shotStills } from "./lib/film.mjs";
import { clipPrompt, cutShots, parseShots, pictureFile, shotListProblems, shotPrompt } from "./lib/shots.mjs";
import { beatPicture, depthLayers } from "./lib/layers.mjs";
import { accessToken, confirmCode, deleteVideo, insertCaptions, metadata, myChannel, privacyFor, QUOTA, setMetadata, setThumbnail, updateSnippet, uploadVideo, videoStatus } from "./lib/youtube.mjs";
import { bridgeGraph, bridgesHash, chapters, hookAss, joinGraph, openAss, openGraph, openSeconds, panelsAss, panelsGraph, picturePath, SET_VOICE, trailerAss, trailerGraph, setKind, setParts, setProblems, setSeconds, setSrt, uploadable } from "./lib/set.mjs";

const require = createRequire(import.meta.url);
const WORK = `${process.env.KATHALU_WORK ?? `${homedir()}/kathalu-work`}/`;
// The look every story is painted in, unless its draft names another picture.
const HOUSE_STYLE = "stories/chillu-kunda/img/s1.jpg";
const DIRECTION =
  "Read this Telugu story aloud as a warm, unhurried village storyteller, like a grandmother telling a tale to children at bedtime, in natural spoken Telugu. Leave a small pause between sentences and a longer one between paragraphs.";
const SIZE = { w: 1376, h: 768 };

/** @typedef {import("./lib/draft.mjs").Draft} Draft */
/** @typedef {import("../scripts/story.mjs").Story} Story */
/** @typedef {import("../scripts/story.mjs").Shot} Shot */

const [, , cmd, id, ...rest] = process.argv;
const work = (/** @type {string} */ sid) => `${WORK}${sid}/`;
const storyDir = (/** @type {string} */ sid) => `${APP_DIR}stories/${sid}/`;
const say = (/** @type {string} */ text) => console.log(text);

/** The draft: in the work folder while it is made, then kept with the story. @param {string} sid */
function draftPath(sid) {
  const inWork = `${work(sid)}draft.md`;
  return existsSync(inWork) || !existsSync(`${storyDir(sid)}draft.md`) ? inWork : `${storyDir(sid)}draft.md`;
}

/** @param {string} path */
const readJson = (path) => JSON.parse(readFileSync(path, "utf8"));

/** Moves an older file out of the way into takes/, so nothing is lost. @param {string} path */
function keepOld(path) {
  if (!existsSync(path)) return;
  const dir = `${path.slice(0, path.lastIndexOf("/") + 1)}takes/`;
  mkdirSync(dir, { recursive: true });
  const name = path.slice(path.lastIndexOf("/") + 1);
  const n = readdirSync(dir).filter((f) => f.endsWith(name)).length + 1;
  renameSync(path, `${dir}${n}-${name}`);
}

/** @param {string[]} args */
function ffmpeg(args) {
  const r = spawnSync("ffmpeg", ["-hide_banner", "-loglevel", "error", "-y", ...args], { encoding: "utf8", maxBuffer: 1 << 26 });
  if (r.status !== 0) throw new Error(`ffmpeg failed: ${r.stderr.slice(-800)}`);
  return r;
}

/** ffmpeg writing to stdout, for its bytes. @param {string[]} args */
function ffmpegBytes(args) {
  const r = spawnSync("ffmpeg", ["-hide_banner", "-loglevel", "error", ...args], { maxBuffer: 1 << 28 });
  if (r.status !== 0) throw new Error(`ffmpeg failed: ${r.stderr.toString().slice(-800)}`);
  return r.stdout;
}

/** @param {string} path */
const seconds = (path) => Number(execFileSync("ffprobe", ["-v", "error", "-show_entries", "format=duration", "-of", "csv=p=0", path], { encoding: "utf8" }).trim());

/** A Story-shaped object for the transliterator. @param {Draft} d @returns {Story} */
const asStory = (d) => /** @type {Story} */ (/** @type {unknown} */ ({ place: d.place, translit: d.translit, scenes: d.scenes }));

/** The story for the owner's read: Telugu, English letters, English, scene by scene. @param {Draft} d */
function readThrough(d) {
  const lat = latinFor(asStory(d));
  const out = [`${d.title} · ${lat(d.title)} · ${d.titleEn}`, ""];
  d.scenes.forEach((s, i) => {
    out.push(`Scene ${i + 1}`);
    for (const line of sentences(s.te)) out.push(`  ${line}`, `  ${lat(line)}`, "");
    for (const l of s.lines) if (l.who !== NARRATOR) out.push(`  [${l.who}: ${d.voices[l.who] ?? "no voice"}] ${l.text}`);
    if (s.speakers.length) out.push("");
    out.push(`  ${s.en}`, "");
  });
  out.push(`Moral: ${d.moral}`, `       ${lat(d.moral)}`);
  return out.join("\n");
}

/** Stops unless the owner has read this exact Telugu. @param {Draft} d */
function needApproval(d) {
  const path = `${work(d.id)}approved.json`;
  const ok = existsSync(path) && readJson(path).hash === teluguHash(d);
  if (!ok)
    throw new Error(
      `The owner has not read this Telugu yet${existsSync(path) ? " (it has changed since they did)" : ""}.\n` +
        `Show them: pnpm story check ${d.id}. Once they say it is right: pnpm story approve ${d.id}.`,
    );
}

/** A character's look and sheet: this story's, else a kept one in characters/. @param {Draft} d @param {string} who */
function character(d, who) {
  const c = d.characters.find((x) => x.id === who);
  const kept = `${APP_DIR}characters/${who}`;
  const look = c?.look || (existsSync(`${kept}.json`) ? readJson(`${kept}.json`).look : "");
  if (!look) throw new Error(`${who}: give a look under Characters, or keep one in characters/${who}.json`);
  const own = `${work(d.id)}paint/sheet-${who}.jpg`;
  const sheet = existsSync(own) ? own : existsSync(`${kept}.jpg`) ? `${kept}.jpg` : "";
  return { who, look, sheet, own };
}

/** Saves a painting from Gemini as a JPEG. @param {{ bytes: Buffer }} img @param {string} path */
async function savePicture(img, path) {
  keepOld(path);
  await sharp(img.bytes).jpeg({ quality: 90 }).toFile(path);
  say(`  ${path}`);
}

/** Stops before a paid step the owner's budget doesn't cover whole. @param {string} what @param {number} cost pence */
function spend(what, cost) {
  if (cost > 0) say(`${what}: about ${pounds(cost)} by the tool's count (bills run about a fifth more); ${pounds(money.spent)} spent on this story so far.`);
  const problem = spendProblem({ cost, spent: money.spent, limit: money.limit });
  if (problem) throw new Error(problem);
}

/** Stops unless each of these pictures was checked against the words, in checks.md. @param {import("./lib/guard.mjs").Brief[]} briefs */
function needChecks(briefs) {
  const path = `${work(id)}checks.md`;
  const text = existsSync(path) ? readFileSync(path, "utf8") : "";
  const names = unchecked(text, briefs);
  if (!names.length) return;
  mkdirSync(work(id), { recursive: true });
  writeFileSync(path, askChecks(text, briefs, names));
  throw new Error(`Nothing was painted: not yet checked against the words: ${names.join(", ")}.\nRead each one in ${path}, fill in its "checked:" line, and run this again ("Check before painting" in docs/kathalu/making-a-story.md).`);
}

/** What these scenes' pictures must show, for checks.md. @param {Draft} d @param {number[]} ns from 1 */
const sceneBriefs = (d, ns) => ns.map((n) => {
  const s = d.scenes[n - 1];
  if (!s) throw new Error(`There is no scene ${n}`);
  return { name: `s${n}`, words: s.te, brief: s.paint };
});

/** The sheets and scenes not painted yet. @param {Draft} d */
function unpainted(d) {
  const sheets = [...new Set(d.scenes.flatMap((s) => s.who))].filter((who) => !character(d, who).sheet);
  const scenes = toMake(d.scenes.map((_, i) => existsSync(`${work(id)}paint/s${i + 1}.jpg`))).map((i) => i + 1);
  return { sheets, scenes };
}

/** @param {string[]} args */
async function cmdPaint(args) {
  const d = loadDraft(draftPath(id));
  const dir = `${work(id)}paint/`;
  mkdirSync(dir, { recursive: true });
  const style = `${APP_DIR}${d.style ?? HOUSE_STYLE}`;
  if (!existsSync(style)) throw new Error(`No style picture at ${style}`);
  const whoAll = [...new Set(d.scenes.flatMap((s) => s.who))];

  /** @param {string} who */
  const paintSheet = async (who) => {
    const c = character(d, who);
    say(`Sheet: ${who}`);
    const prompt =
      `A character sheet for a Telugu village folk tale for children. The person: ${c.look}\n` +
      "Paint the same person three times side by side on plain warm paper, full figure: facing us, turned sideways, and in an everyday pose. " +
      "Take only the painting style from the reference picture (its brushwork, colours and light), nothing in it. " +
      "No words, letters, labels, captions or borders anywhere.";
    await savePicture(await paint(prompt, [style]), c.own);
  };
  /** @param {number} n */
  const paintScene = async (n) => {
    const s = d.scenes[n - 1];
    if (!s) throw new Error(`There is no scene ${n}`);
    const cast = s.who.map((w) => character(d, w));
    const missing = cast.filter((c) => !c.sheet);
    if (missing.length) throw new Error(`Scene ${n}: paint the sheet first: pnpm story paint ${id} sheet ${missing[0].who}`);
    say(`Scene ${n}`);
    const prompt = [
      `Paint one scene of a Telugu village folk tale for children, set in ${d.place}.`,
      `The scene: ${s.paint}`,
      "Use the first picture only for its painting style: its brushwork, colours and light. Copy nothing in it: not its places, buildings, objects or people.",
      ...(cast.length ? [`The next pictures are character sheets, in this order: ${cast.map((c) => `${c.who} (${c.look})`).join("; ")}. Each person must look exactly as on their sheet: the same face, build, hair and clothes.`] : []),
      "A wide landscape picture, 16:9. No text, letters, captions, borders or frames anywhere in it.",
    ].join("\n");
    await savePicture(await paint(prompt, [style, ...cast.map((c) => c.sheet)]), `${dir}s${n}.jpg`);
  };

  if (args[0] === "sheet") {
    const who = args.slice(1).length ? args.slice(1) : whoAll;
    spend(`${who.length} character sheet(s)`, who.length * PRICES[IMAGE_MODEL]);
    for (const w of who) await paintSheet(w);
    return;
  }
  if (args.length) {
    needChecks(sceneBriefs(d, args.map(Number)));
    spend(`${args.length} picture(s)`, args.length * PRICES[IMAGE_MODEL]);
    for (const n of args.map(Number)) await paintScene(n);
    return;
  }
  // Everything not yet painted: sheets first, then scenes.
  const { sheets, scenes } = unpainted(d);
  needChecks(sceneBriefs(d, scenes));
  spend(`${sheets.length} character sheet(s) and ${scenes.length} picture(s)`, (sheets.length + scenes.length) * PRICES[IMAGE_MODEL]);
  for (const who of sheets) await paintSheet(who);
  for (const n of scenes) await paintScene(n);
  say(`\nLook through ${dir} (${IMAGE_MODEL}). Repaint a scene with: pnpm story paint ${id} <n>; older takes go to takes/.`);
}

async function cmdKeep() {
  const who = rest[0];
  const d = loadDraft(draftPath(id));
  const c = character(d, who);
  if (!existsSync(c.own)) throw new Error(`No sheet for ${who} in ${work(id)}paint/`);
  mkdirSync(`${APP_DIR}characters`, { recursive: true });
  await sharp(c.own).resize({ width: SIZE.w, withoutEnlargement: true }).jpeg({ quality: 82, mozjpeg: true }).toFile(`${APP_DIR}characters/${who}.jpg`);
  writeFileSync(`${APP_DIR}characters/${who}.json`, `${JSON.stringify({ id: who, look: c.look, first: id }, null, 2)}\n`);
  say(`Kept characters/${who}.jpg and .json. A later draft can name "- ${who}" under Characters with no look.`);
}

/** Set by make: never pay again for what is already recorded, even with --again. */
let resume = false;

async function cmdRecord() {
  const d = loadDraft(draftPath(id));
  needApproval(d);
  if (hasVoices(d)) return recordVoices(d);
  const parts = Number((rest.find((a) => a.startsWith("--parts=")) ?? "--parts=1").split("=")[1]);
  const dir = work(id);
  // Long stories in parts, cut at the scene break nearest an even share.
  const total = d.scenes.reduce((n, s) => n + s.te.length, 0);
  /** @type {string[][]} */
  const groups = [[]];
  let sum = 0;
  for (const s of d.scenes) {
    if (sum >= (total * groups.length) / parts && groups.length < parts) groups.push([]);
    groups[groups.length - 1].push(s.te);
    sum += s.te.length;
  }
  if (existsSync(`${dir}narration.mp3`) && !rest.includes("--again")) {
    if (resume) return say(`Already recorded: ${dir}narration.mp3`);
    throw new Error(`Already recorded: ${dir}narration.mp3. Add --again to pay for it again.`);
  }
  spend(`The narration, ${groups.length} request(s)`, groups.length * PRICES[TTS_MODEL]);
  const prompt = (/** @type {string[]} */ paras) => [DIRECTION, ...d.direction, "Say only the story.", "", paras.join("\n\n")].join("\n");
  const wavs = [];
  for (let i = 0; i < groups.length; i++) {
    say(`Recording${groups.length > 1 ? ` part ${i + 1} of ${groups.length}` : ""} (${TTS_MODEL}, ${d.voice})…`);
    const path = `${dir}narration${groups.length > 1 ? `-${i + 1}` : ""}.wav`;
    keepOld(path);
    writeFileSync(path, await speak(prompt(groups[i]), d.voice));
    wavs.push(path);
  }
  const mp3 = `${dir}narration.mp3`;
  keepOld(mp3);
  if (wavs.length === 1) ffmpeg(["-i", wavs[0], "-ac", "1", "-ar", "44100", "-b:a", "96k", mp3]);
  else {
    const inputs = wavs.flatMap((w) => ["-i", w]);
    const chain = wavs.map((_, i) => `[${i}:a]aresample=44100${i < wavs.length - 1 ? ",apad=pad_dur=0.6" : ""}[a${i}]`).join(";");
    ffmpeg([...inputs, "-filter_complex", `${chain};${wavs.map((_, i) => `[a${i}]`).join("")}concat=n=${wavs.length}:v=0:a=1[out]`, "-map", "[out]", "-ac", "1", "-b:a", "96k", mp3]);
  }
  say(`${mp3}: ${seconds(mp3).toFixed(1)} s. Listen to the end, then: pnpm story time ${id}`);
}

/**
 * A story with character voices: each scene in one request, every line read
 * by its speaker, then the scenes joined with a second of quiet. A take much
 * longer than its words is taken again (the voice sometimes runs on).
 * Only scenes with no take yet are recorded. --scene=3 records scene 3 again
 * and joins it with the others' last takes; --again records every scene.
 * @param {Draft} d
 */
async function recordVoices(d) {
  const dir = work(id);
  mkdirSync(dir, { recursive: true });
  const only = rest.find((a) => a.startsWith("--scene="))?.split("=")[1];
  const wavs = d.scenes.map((_, i) => `${dir}narration-s${i + 1}.wav`);
  // A scene that already has a take is not paid for again, unless asked:
  // --scene=3 for one scene, --again for them all.
  const todo = toMake(wavs.map((w) => existsSync(w)), { only: only === undefined ? undefined : Number(only), again: rest.includes("--again") && !resume });
  say(todo.length ? `To record: scene ${todo.map((i) => i + 1).join(", ")}.` : "Every scene is already recorded.");
  spend(`${todo.length} scene(s)`, todo.length * PRICES[TTS_MODEL]);
  for (const i of todo) {
    const scene = d.scenes[i];
    const { lines, voices } = castFor(d, scene);
    const limit = scene.te.length * 0.15 + 2;
    const cast = Object.entries(voices).filter(([w]) => w === NARRATOR || scene.speakers.includes(w)).map(([w, v]) => `${w} ${v}`).join(", ");
    for (let take = 1; ; take++) {
      say(`Scene ${i + 1}${take > 1 ? `, take ${take}` : ""} (${TTS_MODEL}: ${cast})…`);
      keepOld(wavs[i]);
      writeFileSync(wavs[i], await speakLines(lines, voices));
      const secs = seconds(wavs[i]);
      if (secs <= limit) break;
      if (take >= 3) {
        say(`  ${secs.toFixed(1)} s is long for its words; listen to it closely.`);
        break;
      }
      say(`  ${secs.toFixed(1)} s is long for its words (${limit.toFixed(1)} s at most); taking it again.`);
    }
  }
  const missing = wavs.filter((w) => !existsSync(w));
  if (missing.length) throw new Error(`No take yet for ${missing.join(", ")}: pnpm story record ${id}`);
  const mp3 = `${dir}narration.mp3`;
  keepOld(mp3);
  // Each scene's own quiet at either end is trimmed, so every gap is the same.
  const trim = "silenceremove=start_periods=1:start_threshold=-50dB,areverse,silenceremove=start_periods=1:start_threshold=-50dB,areverse";
  const chain = wavs.map((_, i) => `[${i}:a]aresample=44100,${trim}${i < wavs.length - 1 ? ",apad=pad_dur=1" : ""}[a${i}]`).join(";");
  ffmpeg([...wavs.flatMap((w) => ["-i", w]), "-filter_complex", `${chain};${wavs.map((_, i) => `[a${i}]`).join("")}concat=n=${wavs.length}:v=0:a=1[out]`, "-map", "[out]", "-ac", "1", "-b:a", "96k", mp3]);
  say(`${mp3}: ${seconds(mp3).toFixed(1)} s. Listen to the end, then: pnpm story time ${id}`);
}

async function cmdTime() {
  const d = loadDraft(draftPath(id));
  const given = rest.find((a) => a.startsWith("--audio="))?.split("=")[1];
  const audio = given ?? (existsSync(`${work(id)}narration.mp3`) ? `${work(id)}narration.mp3` : `${storyDir(id)}narration.mp3`);
  if (!existsSync(audio)) throw new Error(`No recording at ${audio}. Record it first: pnpm story record ${id}`);
  mkdirSync(work(id), { recursive: true });
  const length = seconds(audio);
  // silencedetect logs at info level, so not through ffmpeg() and its -loglevel error.
  const detect = spawnSync("ffmpeg", ["-hide_banner", "-i", audio, "-af", "silencedetect=noise=-40dB:d=0.3", "-f", "null", "-"], { encoding: "utf8" });
  if (detect.status !== 0) throw new Error(`ffmpeg could not read ${audio}`);
  const pieces = capPieces(piecesFromSilences(detect.stderr, length));
  const paragraphs = d.scenes.map((s) => s.te);
  const lat = latinFor(asStory(d));
  say(`${audio}: ${length.toFixed(2)} s, ${pieces.length} pieces between pauses. Transcribing…`);

  // Transcripts are kept, so timing again costs nothing.
  const cachePath = `${work(id)}transcripts.json`;
  const key = `${audio.split("/").pop()} ${length}`;
  const cache = existsSync(cachePath) ? readJson(cachePath) : {};
  const mine = cache[key] ?? {};
  /** @param {{ start: number, end: number }} p */
  const name = (p) => `${p.start}-${p.end}`;
  const todo = pieces.filter((p) => !(name(p) in mine));
  for (let i = 0; i < todo.length; i += STT_BATCH) {
    const some = todo.slice(i, i + STT_BATCH);
    const heard = await Promise.all(some.map((p) => transcribe(ffmpegBytes(["-ss", String(p.start), "-to", String(p.end), "-i", audio, "-ar", "16000", "-ac", "1", "-f", "wav", "-"]))));
    some.forEach((p, k) => (mine[name(p)] = heard[k]));
    // Kept as they come, so a stop half way pays for nothing twice.
    writeFileSync(cachePath, `${JSON.stringify({ ...cache, [key]: mine }, null, 1)}\n`);
    process.stdout.write(".");
  }
  for (const p of pieces) p.text = unLatin(mine[name(p)], paragraphs, lat);
  say("");

  const result = timeStory(paragraphs, pieces);
  const timing = { audio, seconds: Math.round(length * 100) / 100, sceneTimes: result.sceneTimes, cues: result.cues, missing: result.missing, extra: result.extra, pieces };
  writeFileSync(`${work(id)}timing.json`, `${JSON.stringify(timing, null, 1)}\n`);
  say(`${result.cues.length} captions; scenes start at ${result.sceneTimes.join(", ")}.`);
  say(result.missing.length ? `Not heard clearly (listen for these): ${result.missing.join(" · ")}` : "Every word of the story came back in the transcript.");
  if (result.extra.length) say(`Heard but not in the story: ${result.extra.join(" · ")}`);
  say("(The transcriber mishears some words; a word on these lists is one to listen for, not always one that was missed.)");

  // Remaking a story that is already in: how far the new captions are from its old ones.
  if (existsSync(`${storyDir(id)}story.json`)) {
    const old = /** @type {Story} */ (readJson(`${storyDir(id)}story.json`));
    const c = compareCues(result.cues, old.cues);
    say(`\nAgainst stories/${id}/story.json: ${c.count[0]} captions now, ${c.count[1]} before; ` + (c.count[0] === c.count[1] ? `starts and ends differ by ${c.mean} s on average, ${c.max} s at most; ${c.same ? "the same sentences" : `sentences differ at ${c.textDiffers.join(", ")}`}.` : "a different cut into sentences."));
    const oldT = old.scenes.map((s) => s.t);
    say(`Scene times before: ${oldT.join(", ")}`);
  }
  say(`\nWritten ${work(id)}timing.json. Next: pnpm story assemble ${id}`);
}

/** JSON as the stories have it: two-space indents, short arrays on one line. @param {unknown} value */
const storyJson = (value) => `${JSON.stringify(value, null, 2).replace(/\[\s+([^[\]{}]*?)\s+\]/g, (_, inner) => `[${inner.replace(/\s*\n\s*/g, " ")}]`)}\n`;

/** Who tells the story, for the page. @param {Draft} d */
function credit(d) {
  const others = [...new Set(d.scenes.flatMap((s) => s.speakers).map((w) => d.voices[w]))].filter((v) => v !== d.voice);
  if (!others.length) return `Told in Telugu by a computer-made voice (Google Gemini, voice “${d.voice}”).`;
  const q = others.map((v) => `“${v}”`);
  const list = q.length === 1 ? q[0] : `${q.slice(0, -1).join(", ")} and ${q.at(-1)}`;
  return `Told in Telugu by computer-made voices (Google Gemini: “${d.voice}” tells the story; ${list} speak${q.length === 1 ? "s" : ""} for the people in it).`;
}

async function cmdAssemble() {
  const d = loadDraft(draftPath(id));
  needApproval(d);
  const dir = storyDir(id);
  const timingPath = `${work(id)}timing.json`;
  if (!existsSync(timingPath)) throw new Error(`Time the recording first: pnpm story time ${id}`);
  const timing = readJson(timingPath);
  if (timing.sceneTimes.length !== d.scenes.length) throw new Error("The timing is for a different set of scenes: run pnpm story time again");
  const old = existsSync(`${dir}story.json`) ? /** @type {Story} */ (readJson(`${dir}story.json`)) : null;
  mkdirSync(`${dir}img`, { recursive: true });

  // Pictures: the work folder's painting if there is one, else the story's own.
  for (let n = 1; n <= d.scenes.length; n++) {
    const painted = `${work(id)}paint/s${n}.jpg`;
    const into = `${dir}img/s${n}.jpg`;
    if (existsSync(painted)) await sharp(painted).resize(SIZE.w, SIZE.h, { fit: "cover" }).jpeg({ quality: 86, mozjpeg: true }).toFile(into);
    else if (!existsSync(into)) throw new Error(`Scene ${n} has no picture: pnpm story paint ${id} ${n}`);
  }
  const rec = `${work(id)}narration.mp3`;
  if (timing.audio === rec) copyFileSync(rec, `${dir}narration.mp3`);
  else if (timing.audio !== `${dir}narration.mp3`) copyFileSync(timing.audio, `${dir}narration.mp3`);

  const staged = staging(d, timing.sceneTimes, timing.cues, timing.seconds);
  // A story with a shot list is cut again to this recording.
  const list = shotList(d);
  if (list) await shotPictures(list);
  /** @type {Story} */
  const story = {
    id: d.id,
    title: d.title,
    titleEn: d.titleEn,
    description: d.description,
    place: d.place,
    moral: d.moral,
    number: d.number,
    published: d.published,
    themes: d.themes,
    summary: d.summary,
    ...(d.series ? { series: d.series } : {}),
    ...(d.youtube ? { youtube: d.youtube } : {}),
    ...(d.cover ? { cover: d.cover } : {}),
    ...(d.coverEn ? { coverEn: d.coverEn } : {}),
    ...(d.coverOneLine ? { coverOneLine: true } : {}),
    ...(Object.keys(d.translit).length ? { translit: d.translit } : {}),
    narration: {
      file: "narration.mp3",
      seconds: timing.seconds,
      credit: old?.narration.credit && old.narration.seconds === timing.seconds ? old.narration.credit : credit(d),
    },
    // Lightning is set by hand after timing; a remake keeps the old times.
    ...(old?.lightning ? { lightning: old.lightning } : {}),
    ...(list ? { shots: cutShots(list, timing.sceneTimes, timing.cues, timing.seconds) } : {}),
    scenes: d.scenes.map((s, i) => ({ img: `s${i + 1}.jpg`, alt: s.alt, t: timing.sceneTimes[i], ...staged[i], te: s.te, en: s.en })),
    cues: timing.cues,
  };
  writeFileSync(`${dir}story.json`, storyJson(story));
  if (draftPath(id) !== `${dir}draft.md`) copyFileSync(draftPath(id), `${dir}draft.md`);
  keepShotList();
  const found = [...problems(story, dir), ...libraryProblems(loadStories().map((s) => s.story), loadSeries())];
  if (found.length) throw new Error(`stories/${id}: ${found.join("\n")}`);
  say(`Written stories/${id}/: story.json, draft.md, img/, narration.mp3.\n`);
  say(readThrough(d));
  say(`\nNext: pnpm build, then listen through once; pnpm story video ${id} for YouTube.`);
}

/**
 * A story's camera, effects, cuts and moves, from its draft, into its
 * story.json: the recording, the timing and the words stay as they are. For
 * restaging a story that is already in, without recording it again.
 */
function cmdStage() {
  const path = `${storyDir(id)}story.json`;
  const story = /** @type {Story} */ (readJson(path));
  const d = parseDraft(readFileSync(draftPath(id), "utf8"));
  const found = draftProblems(d);
  if (found.length) throw new Error(`Draft problems:\n${found.join("\n")}`);
  if (d.scenes.length !== story.scenes.length) throw new Error(`The draft has ${d.scenes.length} scenes and the story ${story.scenes.length}: assemble it instead`);
  const staged = staging(
    d,
    story.scenes.map((s) => s.t),
    story.cues,
    story.narration.seconds,
  );
  story.scenes = story.scenes.map((s, i) => {
    const { img, alt, t, te, en } = s;
    return { img, alt, t, ...staged[i], te, en };
  });
  const bad = problems(story, storyDir(id));
  if (bad.length) throw new Error(`stories/${id}: ${bad.join("\n")}`);
  writeFileSync(path, storyJson(story));
  staged.forEach((s, i) => {
    const extra = [
      s.cut ? `cut ${s.cut}` : "",
      s.move ? `move at ${s.move[0]} s to ${s.move.slice(1).join(" ")}` : "",
      ...(s.areas ?? []).map((x) => `${x.kind} in ${x.box.join(" ")}`),
      s.beat ? `beat ${s.beat.img} ${s.beat.before ? "until" : "from"} ${s.beat.t} s` : "",
      s.depth ? `depth ${s.depth.back} + ${s.depth.front}` : "",
      ...(s.light ?? []).map((l) => [`light ${l.kind}`, l.at ? `at ${l.at.join(" ")}` : "", l.t !== undefined ? `at ${l.t} s` : "", l.box ? `across ${l.box.join(" ")}` : ""].filter(Boolean).join(" ")),
    ]
      .filter(Boolean)
      .join(", ");
    say(`Scene ${i + 1}: ${s.fx}, cam ${s.cam.join(" ")}${extra ? `, ${extra}` : ""}`);
  });
  say(`\nWritten stories/${id}/story.json. Next: pnpm build and look at it; pnpm story video ${id} for YouTube.`);
}

/** What a repaint keeps: everything but the one change. */
const KEEP =
  "Keep everything else exactly as it is: the same picture, the same framing and size, the same drawing style, line work and colours, every other thing in the same place. Do not add any text.";

/**
 * One repaint of a scene's picture for a beat or depth (about 5p), kept in
 * the work folder's paint/ and used again unless --again. The picture is
 * the story's own, so the story is assembled first.
 * @param {number} n @param {string} name @param {string} prompt
 */
async function repaint(n, name, prompt) {
  const painting = `${storyDir(id)}img/s${n}.jpg`;
  if (!existsSync(painting)) throw new Error(`Scene ${n} has no picture in stories/${id}/img/: assemble it first`);
  const dir = `${work(id)}paint/`;
  mkdirSync(dir, { recursive: true });
  const path = `${dir}s${n}-${name}-raw.jpg`;
  if (existsSync(path) && !rest.includes("--again")) say(`Using ${path} (--again repaints it, about 5p)`);
  else {
    say(`Repainting scene ${n} (${IMAGE_MODEL}, about 5p)…`);
    await savePicture(await paint(`Edit this picture. ${prompt} ${KEEP}`, [painting]), path);
  }
  return { painting, raw: path };
}

/** The scene a beat or depth command is for, from its draft. @param {"beat" | "depth"} what */
function layerScene(what) {
  const n = Number(rest[0]);
  const s = loadDraft(draftPath(id)).scenes[n - 1];
  if (!s) throw new Error(`pnpm story ${what} ${id} <scene number> [--again]`);
  if (!s[what]) throw new Error(`Scene ${n} has no ${what}: line in the draft`);
  return { n, s };
}

/**
 * A beat: the scene's picture repainted with one change, used inside the
 * beat's box, into stories/<id>/img/s<n>b.jpg. Then stage it.
 */
async function cmdBeat() {
  const { n, s } = layerScene("beat");
  const b = /** @type {NonNullable<typeof s.beat>} */ (s.beat);
  const { painting, raw } = await repaint(n, "beat", `Change only this: ${b.change}.`);
  const out = `${storyDir(id)}img/s${n}b.jpg`;
  await beatPicture(painting, raw, b.box, out);
  say(`Written ${out}: look at it beside s${n}.jpg, then pnpm story stage ${id}.`);
}

/**
 * Depth: the scene's picture repainted without its people (the plate), and
 * from the two, the back and the front layers into stories/<id>/img/.
 */
async function cmdDepth() {
  const { n, s } = layerScene("depth");
  const { painting, raw } = await repaint(n, "back", `Remove only these: ${s.depth}. Paint what would be behind them instead, so the place is empty of them.`);
  const back = `${storyDir(id)}img/s${n}-back.jpg`;
  const front = `${storyDir(id)}img/s${n}-front.png`;
  const cover = await depthLayers(painting, raw, back, front);
  say(`Written ${back} and ${front}: the people cover ${(cover * 100).toFixed(0)}% of the picture.`);
  if (cover < 0.02 || cover > 0.4) say("That is a lot or very little: look at the front layer, and leave depth out if its edges are not clean.");
  say(`Look at the front layer's edges, then pnpm story stage ${id}.`);
}

/** The story's shot list: in the work folder while it is made, then kept with the story. */
function shotsPath() {
  const inWork = `${work(id)}shots.md`;
  return existsSync(inWork) || !existsSync(`${storyDir(id)}shots.md`) ? inWork : `${storyDir(id)}shots.md`;
}

/** The shot list, checked, or null when the story has none. @param {Draft} d */
function shotList(d) {
  if (!existsSync(shotsPath())) return null;
  const list = parseShots(readFileSync(shotsPath(), "utf8"));
  const people = [...new Set([...d.characters.map((c) => c.id), ...d.scenes.flatMap((s) => s.who)])];
  const found = shotListProblems(list, d.scenes.length, people);
  if (found.length) throw new Error(`${shotsPath()}:\n${found.join("\n")}`);
  return list;
}

function keepShotList() {
  if (existsSync(shotsPath()) && shotsPath() !== `${storyDir(id)}shots.md`) copyFileSync(shotsPath(), `${storyDir(id)}shots.md`);
}

/** Where a shot's painting or clip is kept in the work folder. @param {import("./lib/shots.mjs").Picture} p */
const shotFile = (p) => `${work(id)}shots/${p.name}.${p.kind === "clip" ? "mp4" : "jpg"}`;

/** Whether a picture is made: in the work folder, or already with the story. @param {import("./lib/shots.mjs").Picture} p */
const shotMade = (p) => existsSync(shotFile(p)) || (p.kind !== "clip" && existsSync(`${storyDir(id)}img/${pictureFile(p.name)}`));

/** The shot list's pictures into the story's img/, and any it no longer has taken out. @param {import("./lib/shots.mjs").ShotList} list */
async function shotPictures(list) {
  const pics = list.pictures.filter((p) => p.kind !== "clip");
  const missing = pics.filter((p) => !shotMade(p));
  if (missing.length) throw new Error(`Not painted yet: ${missing.map((p) => p.name).join(", ")}. pnpm story shots ${id} --paint --budget=<pounds>`);
  const img = `${storyDir(id)}img/`;
  for (const p of pics) if (existsSync(shotFile(p))) await sharp(shotFile(p)).resize(SIZE.w, SIZE.h, { fit: "cover" }).jpeg({ quality: 80, mozjpeg: true }).toFile(`${img}${pictureFile(p.name)}`);
  const keep = new Set(pics.map((p) => pictureFile(p.name)));
  for (const f of readdirSync(img)) if (f.startsWith("p-") && !keep.has(f)) rmSync(`${img}${f}`);
}

/**
 * A story cut like a film (docs/kathalu/making-a-story.md, "Shots"): checks
 * its shots.md and says what is painted and what the rest costs; --paint
 * paints, inside the owner's budget; --write puts it in the story; --sheet
 * draws every shot's first and last frame to look at.
 */
async function cmdShots() {
  const d = loadDraft(draftPath(id));
  const list = shotList(d);
  if (!list) throw new Error(`No ${shotsPath()} yet. See "Shots" in docs/kathalu/making-a-story.md.`);
  if (rest.includes("--paint")) return paintShots(d, list);
  const path = `${storyDir(id)}story.json`;
  if (rest.includes("--write")) {
    const story = /** @type {Story} */ (readJson(path));
    if (story.scenes.length !== d.scenes.length) throw new Error("The story has a different set of scenes from the draft: assemble it first");
    await shotPictures(list);
    const shots = cutShots(list, story.scenes.map((s) => s.t), story.cues, story.narration.seconds);
    const { scenes, cues, ...head } = story;
    const next = { ...head, shots, scenes, cues };
    const bad = problems(next, storyDir(id));
    if (bad.length) throw new Error(`stories/${id}: ${bad.join("\n")}`);
    writeFileSync(path, storyJson(next));
    keepShotList();
    return say(`Written ${shots.length} shots into stories/${id}/. Next: pnpm story shots ${id} --sheet, and look at them.`);
  }
  if (rest.includes("--sheet")) {
    const story = /** @type {Story} */ (readJson(path));
    if (!story.shots) throw new Error(`Write the shots into the story first: pnpm story shots ${id} --write`);
    const dir = `${work(id)}shots/`;
    mkdirSync(dir, { recursive: true });
    const stills = await shotStills(filmOf(story, Math.round((story.narration.seconds + 3) * 100) / 100, 0, `${dir}frames/`));
    const [w, h, cols, rows] = [320, 180, 3, 12];
    for (let p = 0; p * cols * rows < stills.length; p++) {
      const part = stills.slice(p * cols * rows, (p + 1) * cols * rows);
      const tiles = await Promise.all(
        part.flatMap((two, k) => {
          const [left, top] = [(k % cols) * (2 * w + 12), Math.floor(k / cols) * (h + 8)];
          const n = p * cols * rows + k;
          const label = Buffer.from(`<svg xmlns="http://www.w3.org/2000/svg" width="92" height="17"><rect width="92" height="17"/><text x="3" y="13" font-family="sans-serif" font-size="12" fill="#ff0">${n + 1} · ${/** @type {Shot[]} */ (story.shots)[n].t} s</text></svg>`);
          return [...two.map(async (b, j) => ({ input: await sharp(b).resize(w, h).toBuffer(), left: left + j * w, top })), Promise.resolve({ input: label, left, top: top + h - 17 })];
        }),
      );
      const out = `${dir}sheet-${p + 1}.jpg`;
      await sharp({ create: { width: cols * (2 * w + 12), height: Math.ceil(part.length / cols) * (h + 8), channels: 3, background: "#111" } }).composite(tiles).jpeg({ quality: 85 }).toFile(out);
      say(out);
    }
    return say(`Each pair is a shot's first and last frame, with its number and start. Look for cut-off heads, then: pnpm story video ${id} wide`);
  }
  // The plan: what there is, what it costs, and each scene's sentences to cut on.
  const todo = list.pictures.filter((p) => !shotMade(p));
  const cost = todo.reduce((n, p) => n + PRICES[p.kind === "clip" ? ANIMATE_MODEL : IMAGE_MODEL], 0);
  const count = (/** @type {typeof todo} */ of) => `${of.filter((p) => p.kind !== "clip").length} pictures and ${of.filter((p) => p.kind === "clip").length} moving shots`;
  say(`${shotsPath()}: no problems. ${count(list.pictures)}; ${todo.length ? `${count(todo)} still to make, about ${pounds(cost)}` : "all made"}. This story has cost about ${pounds(money.spent)} so far, by this work folder's count.`);
  const timing = existsSync(path) ? /** @type {Story} */ (readJson(path)) : null;
  if (!timing || timing.scenes.length !== d.scenes.length) return say("Assemble the story to see its times.");
  const times = timing.scenes.map((s) => s.t);
  const shots = cutShots(list, times, timing.cues, timing.narration.seconds);
  const ends = shots.map((s, i) => (shots[i + 1]?.t ?? timing.narration.seconds) - s.t);
  say(`${shots.length} shots, ${(timing.narration.seconds / shots.length).toFixed(1)} s each on average.`);
  shots.forEach((s, i) => ends[i] > 12 && say(`  Long: shot ${i + 1} (${s.img}, at ${s.t} s) stays ${ends[i].toFixed(1)} s`));
  times.forEach((t, i) => {
    const end = times[i + 1] ?? timing.narration.seconds;
    say(`\nScene ${i + 1}, ${(end - t).toFixed(1)} s: shots at ${shots.filter((s) => s.t >= t && s.t < end).map((s) => `${(s.t - t).toFixed(1)} ${s.img.replace(/^p-|\.jpg$/g, "")}`).join(" · ")}`);
    timing.cues.filter((c) => c[0] >= t - 0.2 && c[0] < end - 0.2).forEach((c, k) => say(`  #${k + 1} at ${Math.max(0, c[0] - t).toFixed(1)}: ${c[2]}`));
  });
}

/** Paints the shot list's pictures, a few at a time, then its moving shots. @param {Draft} d @param {import("./lib/shots.mjs").ShotList} list */
async function paintShots(d, list) {
  const asked = rest.filter((a) => !a.startsWith("--"));
  const unknown = asked.filter((n) => !list.pictures.some((p) => p.name === n));
  if (unknown.length) throw new Error(`Not under Pictures in shots.md: ${unknown.join(", ")}`);
  const todo = list.pictures.filter((p) => (asked.length ? asked.includes(p.name) : !shotMade(p)));
  if (!todo.length) return say("Every picture is painted. To paint one again, name it.");
  const cost = todo.reduce((n, p) => n + PRICES[p.kind === "clip" ? ANIMATE_MODEL : IMAGE_MODEL], 0);
  say(`${todo.length} to make, about ${pounds(cost)}; about ${pounds(money.spent)} spent on this story so far.`);
  if (money.limit === Infinity) return say(`Nothing is painted without the owner's budget for the whole story: pnpm story shots ${id} --paint --budget=<pounds>`);
  // All or nothing: a half-painted story is no use, so ask before starting.
  if (money.spent + cost > money.limit) throw new Error(`That would pass the budget of ${pounds(money.limit)}: nothing painted. Ask the owner, or cut some pictures.`);
  needChecks(todo.filter((p) => p.kind !== "clip").map((p) => ({ name: p.name, words: d.scenes[p.scene - 1]?.te ?? "", brief: p.brief })));
  mkdirSync(`${work(id)}shots/`, { recursive: true });
  const own = (/** @type {string} */ name) => [`${work(id)}paint/${name}.jpg`, `${work(id)}shots/${name}.jpg`, `${storyDir(id)}img/${pictureFile(name)}`].find((f) => existsSync(f));
  /** @type {string[]} */
  const failed = [];
  const one = async (/** @type {typeof todo[number]} */ p) => {
    if (p.kind === "clip") {
      const from = own(p.of);
      if (!from) throw new Error(`no picture ${p.of}`);
      const bytes = await patiently(() => animate(readFileSync(from), "image/jpeg", clipPrompt(p)));
      keepOld(shotFile(p));
      writeFileSync(shotFile(p), bytes.bytes);
      return say(`  ${shotFile(p)}`);
    }
    const base = own(`s${p.scene}`);
    if (!base) throw new Error(`scene ${p.scene} has no painting yet`);
    const cast = p.who.map((w) => character(d, w));
    for (const c of cast) if (!c.sheet) throw new Error(`no sheet for ${c.who}: pnpm story paint ${id} sheet ${c.who}`);
    await savePicture(await paint(shotPrompt(p, cast.map((c) => `${c.who} (${c.look})`)), [base, ...cast.map((c) => c.sheet)]), shotFile(p));
  };
  // Pictures first: a moving shot may start from one of them.
  for (const group of [todo.filter((p) => p.kind !== "clip"), todo.filter((p) => p.kind === "clip")]) {
    const queue = [...group];
    await Promise.all(
      Array.from({ length: 4 }, async () => {
        for (let p; (p = queue.shift()); ) {
          try {
            await one(p);
          } catch (e) {
            failed.push(`${p.name}: ${e instanceof Error ? e.message : e}`);
          }
        }
      }),
    );
  }
  say(`\nAbout ${pounds(money.spent)} spent on this story of ${pounds(money.limit)}.`);
  if (failed.length) throw new Error(`Not made (run it again to try these):\n${failed.join("\n")}`);
  say(`Look at every one in ${work(id)}shots/ for doubled people, extra hands and written words; listen to a moving shot. Then: pnpm story shots ${id} --write`);
}

/** A clip request, waiting out Gemini's per-minute limit (a 429 is not charged). @template T @param {() => Promise<T>} send @returns {Promise<T>} */
async function patiently(send) {
  for (let attempt = 1; ; attempt++) {
    try {
      return await send();
    } catch (e) {
      if (/** @type {{ status?: number }} */ (e).status !== 429 || attempt >= 6) throw e;
      say("  Gemini's per-minute limit: waiting 70 s");
      await sleep(70000);
    }
  }
}

/**
 * A story's shots as the film tool takes them: the work folder's full-size
 * paintings where they are, else the story's own, and its moving shots'
 * frames, taken out of their clips into `frames`.
 * @param {Story} story @param {number} end @param {number} lead @param {string} frames
 * @returns {import("./lib/film.mjs").Film}
 */
function filmOf(story, end, lead, frames) {
  const still = rest.includes("--no-clips");
  const shots = /** @type {Shot[]} */ (story.shots).filter((s) => s.t < end).map(/** @returns {Shot} */ (s) => {
    const { clip, sound, ...plain } = s;
    return still || !clip ? plain : { ...plain, clip, ...(sound ? { sound } : {}) };
  });
  /** @type {Map<string, string[]>} */
  const clips = new Map();
  for (const { clip } of shots) {
    if (!clip || clips.has(clip)) continue;
    const file = `${work(id)}shots/${clip}.mp4`;
    if (!existsSync(file)) throw new Error(`The moving shot ${file} is not here (the work folder is not kept with the repo). --no-clips uses its still picture instead.`);
    const dir = `${frames}${clip}/`;
    rmSync(dir, { recursive: true, force: true });
    mkdirSync(dir, { recursive: true });
    ffmpeg(["-i", file, "-vf", `fps=${FPS},scale=1920:1080`, "-q:v", "2", `${dir}%04d.jpg`]);
    clips.set(clip, readdirSync(dir).sort().map((f) => `${dir}${f}`));
  }
  const art = (/** @type {string} */ img) => (img.startsWith("p-") && existsSync(`${work(id)}shots/${img.slice(2)}`) ? `${work(id)}shots/${img.slice(2)}` : `${storyDir(id)}img/${img}`);
  return { shots, end, lead, lightning: story.lightning ?? [], art, clip: (name) => clips.get(name) ?? [] };
}

/**
 * Puts a story's teaser before its finished video, joined without encoding
 * the film again.
 * @param {Story} story @param {import("./lib/video.mjs").Teaser} teaser @param {string} dir @param {string} video
 */
async function addTeaser(story, teaser, dir, video) {
  const film = { ...filmOf(story, 0, 0, `${dir}frames/`), shots: teaser.shots, end: teaser.seconds, lightning: [] };
  const files = await drawShots(film, `${dir}teaser/`, say);
  const list = (/** @type {string} */ path, /** @type {string[]} */ all) => writeFileSync(path, all.map((f) => `file '${f.replace(/'/g, "'\\''")}'\n`).join(""));
  list(`${dir}teaser.txt`, files);
  const clip = `${dir}teaser.mp4`;
  ffmpeg(["-f", "concat", "-safe", "0", "-i", `${dir}teaser.txt`, "-i", `${storyDir(id)}${story.narration.file}`, "-filter_complex", teaserGraph(teaser), "-map", "[vout]", "-map", "[aout]", "-c:v", "libx264", "-preset", "medium", "-crf", "20", "-c:a", "aac", "-b:a", "128k", "-t", String(teaser.seconds), clip]);
  list(`${dir}joined.txt`, [clip, video]);
  const joined = `${video}.joined.mp4`;
  ffmpeg(["-f", "concat", "-safe", "0", "-i", `${dir}joined.txt`, "-c", "copy", "-movflags", "+faststart", joined]);
  renameSync(joined, video);
}

/**
 * The video of a story with shots: every shot drawn (tools/lib/film.mjs),
 * joined, then the title, the sound and the end screen as on every video.
 * @param {Story} story @param {{ cuts: ("wide" | "short")[], dir: string, fonts: string, name: string, captions: boolean, intro: number, teaser?: import("./lib/video.mjs").Teaser }} v
 */
async function videoShots(story, v) {
  const lat = latinFor(story);
  const full = Math.round((story.narration.seconds + 3) * 100) / 100;
  const film = filmOf(story, full, v.intro, `${v.dir}frames/`);
  const files = await drawShots(film, `${v.dir}shots${v.intro ? "" : "-no-intro"}/`, say);
  const list = `${v.dir}shots.txt`;
  writeFileSync(list, files.map((f) => `file '${f.replace(/'/g, "'\\''")}'\n`).join(""));
  for (const cut of v.cuts) {
    const short = cut === "short";
    const stop = short ? shortCut(story.cues) : story.narration.seconds;
    const end = short ? Math.round((stop + 4) * 100) / 100 : full;
    const lead = short ? 0 : v.intro;
    const cues = story.cues.filter((c) => c[0] < stop);
    const ass = `${v.dir}${cut}.ass`;
    writeFileSync(ass, buildAss({ title: story.title, titleEn: story.titleEn, titleLat: lat(story.title), cues, lat: cues.map((c) => lat(c[2])), end, captions: v.captions, intro: lead, kind: coverKind(story) }, cut));
    const inputs = ["-f", "concat", "-safe", "0", "-i", list, "-i", `${storyDir(id)}narration.mp3`];
    let n = 2;
    const card = !short && !rest.includes("--no-end-screen") ? n++ : undefined;
    if (card !== undefined) inputs.push("-i", `${APP_DIR}${END_SCREEN.file}`);
    const veena = lead ? n++ : undefined;
    if (veena !== undefined) inputs.push("-i", `${APP_DIR}${INTRO.file}`);
    /** @type {import("./lib/video.mjs").FilmSound[]} */
    const sounds = [];
    film.shots.forEach((s, i) => {
      if (!s.clip || !s.sound || s.t >= end) return;
      const file = `${work(id)}shots/${s.clip}.mp4`;
      if (!hasSound(file)) return;
      inputs.push("-i", file);
      const at = i ? s.t + lead : 0;
      sounds.push({ input: n++, at, seconds: Math.round(((film.shots[i + 1]?.t ?? end) + lead - at) * 100) / 100, volume: s.sound });
    });
    const graph = `${v.dir}${cut}.filter`;
    writeFileSync(graph, filmGraph({ end, lead: v.intro, ass, fonts: v.fonts, sounds, ...(short ? { fadeAt: stop } : {}), ...(card !== undefined ? { endScreen: card } : {}), ...(veena !== undefined ? { intro: veena } : {}) }, cut));
    const out = `${v.dir}${v.name}${short ? "-short" : ""}.mp4`;
    const length = end + lead + (card !== undefined ? END_SCREEN.seconds : 0);
    say(`Joining ${out} (${length.toFixed(0)} s)…`);
    // Beside the old one until it is whole, so a half-made video is never taken for it.
    ffmpeg([...inputs, "-filter_complex_script", graph, "-map", "[vout]", "-map", "[aout]", "-c:v", "libx264", "-preset", "medium", "-crf", "20", "-c:a", "aac", "-b:a", "128k", "-movflags", "+faststart", "-t", String(length), `${out}.part.mp4`]);
    if (v.teaser && !short) await addTeaser(story, v.teaser, v.dir, `${out}.part.mp4`);
    renameSync(`${out}.part.mp4`, out);
  }
  say(`\nDone: ${v.dir}. Look at frames all through it, then: pnpm story youtube ${id}`);
}

/** The fonts the video and the cover draw with, into <dir>fonts/. @param {string} dir */
function copyFonts(dir) {
  const fonts = `${dir}fonts/`;
  mkdirSync(fonts, { recursive: true });
  for (const [pkg, file] of [
    ["mandali", "mandali-telugu-400-normal.woff"],
    ["mandali", "mandali-latin-400-normal.woff"],
    ["ramaraja", "ramaraja-telugu-400-normal.woff"],
    ["ramaraja", "ramaraja-latin-400-normal.woff"],
    ["alegreya-sans", "alegreya-sans-latin-400-normal.woff"],
    ["alegreya-sans", "alegreya-sans-latin-700-normal.woff"],
    ["noto-sans-telugu", "noto-sans-telugu-telugu-700-normal.woff"],
  ])
    copyFileSync(require.resolve(`@fontsource/${pkg}/files/${file}`), `${fonts}${file}`);
  return fonts;
}

/** What kind of tale the cover says it is: "A Panchatantra tale", "A Tenali Ramakrishna tale", else a village tale. @param {Story} story */
function coverKind(story) {
  const series = story.series && loadSeries().get(story.series.id);
  return series ? `A ${series.titleEn} tale` : "A Telugu village tale";
}

/**
 * The YouTube cover, 1280x720: one of the story's paintings (the first,
 * unless --cover=<n> picks another), its Telugu title large at the top, the
 * English title under it, and the channel's name on a vermilion badge at the
 * bottom left, since YouTube's time label covers the bottom right.
 * Drawn with sharp and ffmpeg and the site's fonts, so it is free.
 * @param {Story} story @param {string} dir @param {string} out @param {number} n
 */
async function makeCover(story, dir, out, n) {
  const words = { title: story.title, titleEn: story.titleEn, kind: coverKind(story), enY: story.coverEn, oneLine: story.coverOneLine, badge: /** @type {"left" | undefined} */ (story.coverEn === "bottom-left" ? undefined : "left") };
  await drawCover(words, `${storyDir(story.id)}img/${story.scenes[n - 1].img}`, dir, out);
}

/**
 * A cover from any painting and its words (a story's, or a set's).
 * @param {{ title: string, titleEn: string, kind: string, enY?: number | "right" | "left" | "bottom-left" | "none", badge?: "left", oneLine?: boolean }} words @param {string} painting @param {string} dir @param {string} out
 */
async function drawCover(words, painting, dir, out) {
  const fonts = copyFonts(dir);
  const ass = `${dir}cover.ass`;
  writeFileSync(ass, buildCoverAss(words));
  const shapes = `${dir}cover-shapes.png`;
  await sharp(Buffer.from(coverOverlaySvg(coverLayout(words).band, badgeBox(words)))).png().toFile(shapes);
  ffmpeg(["-i", painting, "-i", shapes, "-filter_complex", coverGraph(ass, fonts), "-map", "[vout]", "-frames:v", "1", "-q:v", "3", out]);
}

async function cmdVideo() {
  const story = /** @type {Story} */ (readJson(`${storyDir(id)}story.json`));
  const lat = latinFor(story);
  const dir = `${work(id)}video/`;
  const fonts = copyFonts(dir);

  // Captions are left out of the picture unless asked for; the .srt beside
  // the video is for uploading to YouTube as captions viewers can turn off.
  const captions = rest.includes("--captions");
  const animated = rest.includes("--animated");
  // The whole-story video opens with the channel's veena and title card
  // (--no-intro leaves it off); its captions come that much later too.
  const intro = !animated && !rest.includes("--no-intro") ? INTRO.seconds : 0;
  // --name=<n> writes <id>-<n>.mp4 and .srt beside the usual ones (a set's parts: --name=set).
  const name = `${id}${flag("name") ? `-${flag("name")}` : ""}`;
  // A teaser opens the story's own YouTube video (not a set's part of it).
  const teaserPath = `${storyDir(id)}teaser.json`;
  const teaser = intro && story.shots && !flag("name") && !rest.includes("--no-teaser") && existsSync(teaserPath) ? /** @type {import("./lib/video.mjs").Teaser} */ (readJson(teaserPath)) : undefined;
  const wrong = teaser ? teaserProblems(teaser, story) : [];
  if (wrong.length) throw new Error(`teaser.json: ${wrong.join("; ")}`);
  const before = teaser?.seconds ?? 0;
  /** @type {[number, number, string][]} */
  const cues = [...(teaser?.lines ?? []).map((l) => /** @type {[number, number, string]} */ ([l.at, l.at + l.to - l.from, l.te])), ...story.cues.map((c) => /** @type {[number, number, string]} */ ([c[0] + before + intro, c[1] + before + intro, c[2]]))];
  writeFileSync(`${dir}${name}.srt`, buildSrt(cues, cues.map((c) => lat(c[2]))));
  if (animated) return videoAnimated(story, lat, dir, fonts, captions);
  const asked = rest.filter((a) => !a.startsWith("--"));
  const cuts = asked.length ? asked : ["wide", "short"];
  if (story.shots) return videoShots(story, { cuts: /** @type {("wide" | "short")[]} */ (cuts), dir, fonts, name, captions, intro, teaser });
  // The weather, drawn once for the whole story by the page's own effects
  // and kept until the scenes or the effects change. --no-weather leaves it out.
  let weather = "";
  if (!rest.includes("--no-weather")) {
    const full = Math.round((story.narration.seconds + 3) * 100) / 100;
    weather = `${dir}weather-${overlayKey(story, full)}.mkv`;
    if (existsSync(weather)) say(`Weather: ${weather} (already drawn)`);
    else {
      say(`Drawing the weather in headless Chromium (${full.toFixed(0)} s of frames)…`);
      const t0 = Date.now();
      await renderOverlay(story, storyDir(id), full, `${weather}.part.mkv`, say);
      renameSync(`${weather}.part.mkv`, weather);
      say(`Weather drawn in ${((Date.now() - t0) / 1000).toFixed(0)} s: ${weather}`);
    }
  }
  for (const cut of /** @type {("wide" | "short")[]} */ (cuts)) {
    const short = cut === "short";
    const stop = short ? shortCut(story.cues) : story.narration.seconds;
    const end = Math.round((stop + (short ? 4 : 3)) * 100) / 100;
    const scenes = story.scenes.filter((s) => s.t < end);
    const cues = story.cues.filter((c) => c[0] < stop);
    const ass = `${dir}${cut}.ass`;
    const lead = short ? 0 : intro;
    writeFileSync(ass, buildAss({ title: story.title, titleEn: story.titleEn, titleLat: lat(story.title), cues, lat: cues.map((c) => lat(c[2])), end, captions, intro: lead, kind: coverKind(story) }, cut));
    const graph = `${dir}${cut}.filter`;
    const pics = videoPictures(scenes);
    // The channel's end screen follows the story on the wide cut (--no-end-screen leaves it off).
    const card = !short && !rest.includes("--no-end-screen");
    const cardInput = scenes.length + 1 + (weather ? 1 : 0) + pics.layers.length;
    const veenaInput = cardInput + (card ? 1 : 0);
    writeFileSync(graph, filterGraph({ scenes, end, ass, fonts, overlay: !!weather, ...(short ? { fadeAt: stop } : {}), ...(card ? { endScreen: cardInput } : {}), ...(lead ? { intro: veenaInput } : {}) }, cut));
    const out = `${dir}${name}${short ? "-short" : ""}.mp4`;
    const length = end + lead + (card ? END_SCREEN.seconds : 0);
    say(`Rendering ${out} (${length.toFixed(0)} s${lead ? `, with the ${lead} s opening` : ""}${card ? `, with the ${END_SCREEN.seconds} s end screen` : ""})…`);
    const inputs = pics.main.flatMap((f) => ["-i", `${storyDir(id)}img/${f}`]);
    const layers = pics.layers.flatMap((l) => ["-i", `${storyDir(id)}img/${l.img}`]);
    const cardIn = card ? ["-i", `${APP_DIR}${END_SCREEN.file}`] : [];
    ffmpeg([...inputs, "-i", `${storyDir(id)}narration.mp3`, ...(weather ? ["-i", weather] : []), ...layers, ...cardIn, ...(lead ? ["-i", `${APP_DIR}${INTRO.file}`] : []), "-filter_complex_script", graph, "-map", "[vout]", "-map", "[aout]", "-c:v", "libx264", "-preset", "medium", "-crf", "20", "-c:a", "aac", "-b:a", "128k", "-movflags", "+faststart", "-t", String(length), out]);
  }
  say(`\nDone: ${dir}. Upload by hand, with ${id}.srt as the Telugu captions, then add the link to the draft as youtube: and assemble again.`);
}

/** Whether a file has a sound track. @param {string} path */
const hasSound = (path) => execFileSync("ffprobe", ["-v", "error", "-show_entries", "stream=codec_type", "-of", "csv=p=0", path], { encoding: "utf8" }).includes("audio");

/** A clip's last frame, as a PNG. @param {string} path */
const lastFrame = (path) => ffmpegBytes(["-sseof", "-0.1", "-i", path, "-frames:v", "1", "-f", "image2pipe", "-vcodec", "png", "-"]);

/**
 * Optional and costly (see tools/lib/animation.mjs): a moving clip per stretch
 * of each scene, from its painting, into the work folder's clips/. Without
 * --go it only says how many clips and what they would cost. Numbers make
 * those scenes' clips again (older ones go to takes/). Each clip's sound is
 * transcribed: one with words in it is kept silent in the video.
 */
async function cmdAnimate() {
  const story = /** @type {Story} */ (readJson(`${storyDir(id)}story.json`));
  const d = loadDraft(draftPath(id));
  const go = rest.includes("--go");
  const redo = rest.filter((a) => /^\d+$/.test(a)).map(Number);
  const dir = `${work(id)}clips/`;
  mkdirSync(dir, { recursive: true });
  const logPath = `${dir}clips.json`;
  /** @type {Record<string, { usage: Record<string, number>, transcript: string, speech: boolean, at: string }>} */
  const log = existsSync(logPath) ? readJson(logPath) : {};
  const plan = clipPlan(story.scenes.map((x) => x.t), story.narration.seconds);
  /** @type {[number, number][]} */
  const todo = [];
  plan.forEach((n, i) => {
    for (let k = 1; k <= n; k++) if (redo.length ? redo.includes(i + 1) : !existsSync(`${dir}s${i + 1}-${k}.mp4`)) todo.push([i + 1, k]);
  });
  const all = plan.reduce((a, b) => a + b, 0);
  const perClip = pence(TOKENS_PER_CLIP);
  const estimate = todo.length * perClip;
  say(`${todo.length} clip${todo.length === 1 ? "" : "s"} to make (${all} for the whole story): about ${(todo.length * TOKENS_PER_CLIP).toLocaleString("en-GB")} tokens, about ${pounds(estimate)}; ${COST_NOTE}.`);
  if (!todo.length) return say(`Every clip is there. Next: pnpm story video ${id} --animated`);
  // The costly step: only on the owner's word, and never past the budget
  // they named. Without both, nothing is made.
  const budget = budgetPence(rest);
  const again = `pnpm story animate ${id}${redo.length ? ` ${redo.join(" ")}` : ""} --go --budget=<pounds the owner agreed>`;
  if (!go || budget === undefined) return say(`Nothing is made without --go and the owner's budget in pounds: ${again}`);
  if (estimate > budget) throw new Error(`About ${pounds(estimate)} is over the budget of ${pounds(budget)}: nothing made. Ask the owner, or make fewer scenes (pnpm story animate ${id} <n> …).`);
  say(`Budget: ${pounds(budget)}. Stopping before any clip that would go over it.`);
  let spent = 0;
  for (const [n, k] of todo) {
    // Stop before a clip that could take the spend past the budget.
    if (pence(spent) + perClip > budget) {
      say(`\nStopped at scene ${n}, clip ${k}: ${pounds(pence(spent))} spent, and another clip could pass the budget of ${pounds(budget)}.`);
      break;
    }
    const path = `${dir}s${n}-${k}.mp4`;
    keepOld(path);
    const [image, mime] = k === 1 ? [readFileSync(`${storyDir(id)}img/${story.scenes[n - 1].img}`), "image/jpeg"] : [lastFrame(`${dir}s${n}-${k - 1}.mp4`), "image/png"];
    say(`Scene ${n}, clip ${k} of ${plan[n - 1]} (${ANIMATE_MODEL})…`);
    let made;
    for (let attempt = 1; !made; attempt++) {
      try {
        made = await animate(image, mime, motionPrompt(d.scenes[n - 1].paint, k > 1));
      } catch (e) {
        // A 429 is the per-minute limit; it is not charged.
        if (/** @type {{ status?: number }} */ (e).status !== 429 || attempt >= 6) throw e;
        say("  Gemini's per-minute limit: waiting 70 s");
        await sleep(70000);
      }
    }
    writeFileSync(path, made.bytes);
    const words = hasSound(path) ? await transcribe(ffmpegBytes(["-i", path, "-vn", "-ac", "1", "-ar", "16000", "-f", "wav", "-"])) : "";
    const speech = hasSpeech(words);
    log[`s${n}-${k}`] = { usage: made.usage, transcript: words, speech, at: new Date().toISOString() };
    writeFileSync(logPath, `${JSON.stringify(log, null, 1)}\n`);
    spent += made.usage.total_tokens ?? 0;
    say(`  ${(made.usage.total_tokens ?? 0).toLocaleString("en-GB")} tokens${speech ? `; its sound has words ("${words.slice(0, 50)}"), so it is left out` : ""}`);
  }
  say(`\n${spent.toLocaleString("en-GB")} tokens, about ${pounds(pence(spent))} (every clip's are in ${logPath}).`);
  say(`Look through ${dir}, make any again with: pnpm story animate ${id} <n> --go; then: pnpm story video ${id} --animated`);
}

/**
 * The animated cut: each scene's clips, filled to its length, with the
 * narration and the clips' own sound quietly under it (and the captions,
 * with --captions).
 * @param {Story} story @param {(text: string) => string} lat @param {string} dir @param {string} fonts @param {boolean} [captions]
 */
async function videoAnimated(story, lat, dir, fonts, captions = false) {
  const clips = `${work(id)}clips/`;
  const log = existsSync(`${clips}clips.json`) ? readJson(`${clips}clips.json`) : {};
  const times = story.scenes.map((x) => x.t);
  const plan = clipPlan(times, story.narration.seconds);
  const end = Math.round((story.narration.seconds + 3) * 100) / 100;
  const frames = sceneFrames(times, end);
  const segs = `${clips}seg/`;
  mkdirSync(segs, { recursive: true });
  const pieces = [];
  for (const [i, n] of plan.entries()) {
    const files = Array.from({ length: n }, (_, k) => `${clips}s${i + 1}-${k + 1}.mp4`);
    const missing = files.filter((f) => !existsSync(f));
    if (missing.length) throw new Error(`No clip yet at ${missing[0]}: pnpm story animate ${id} --go`);
    const sound = files.flatMap((f, j) => (hasSound(f) && !log[`s${i + 1}-${j + 1}`]?.speech ? [j] : []));
    const out = `${segs}s${i + 1}.mp4`;
    ffmpeg([...files.flatMap((f) => ["-i", f]), "-filter_complex", sceneGraph({ clips: n, frames: frames[i], sound }), "-map", "[vout]", "-map", "[aout]", "-c:v", "libx264", "-preset", "veryfast", "-crf", "18", "-c:a", "aac", "-b:a", "160k", out]);
    pieces.push(out);
    say(`Scene ${i + 1}: ${(frames[i] / 30).toFixed(1)} s from ${n} clip${n > 1 ? "s" : ""}${sound.length < n ? ` (${n - sound.length} kept silent)` : ""}`);
  }
  writeFileSync(`${segs}list.txt`, pieces.map((p) => `file '${p}'\n`).join(""));
  ffmpeg(["-f", "concat", "-safe", "0", "-i", `${segs}list.txt`, "-c", "copy", `${segs}joined.mp4`]);
  const ass = `${dir}animated.ass`;
  writeFileSync(ass, buildAss({ title: story.title, titleEn: story.titleEn, titleLat: lat(story.title), cues: story.cues, lat: story.cues.map((c) => lat(c[2])), end, captions }, "wide"));
  const out = `${dir}${id}-animated.mp4`;
  say(`Rendering ${out} (${end.toFixed(0)} s)…`);
  ffmpeg(["-i", `${segs}joined.mp4`, "-i", `${storyDir(id)}narration.mp3`, "-filter_complex", finishGraph({ ass, fonts, end }), "-map", "[vout]", "-map", "[aout]", "-c:v", "libx264", "-preset", "medium", "-crf", "20", "-c:a", "aac", "-b:a", "160k", "-movflags", "+faststart", "-t", String(end), out]);
  say(`\nDone: ${out}. Upload by hand, with ${dir}${id}.srt as the Telugu captions.`);
}

function cmdNew() {
  const path = `${work(id)}draft.md`;
  if (existsSync(path)) throw new Error(`${path} is already there`);
  mkdirSync(work(id), { recursive: true });
  const next = Math.max(0, ...loadStories().map((s) => s.story.number)) + 1;
  writeFileSync(path, template(id, next, new Date().toISOString().slice(0, 10)));
  say(`Started ${path}. Fill it in, then: pnpm story check ${id}`);
}

function cmdCheck() {
  const path = draftPath(id);
  const d = parseDraft(readFileSync(path, "utf8"));
  const found = draftProblems(d);
  if (found.length) throw new Error(`${path}:\n${found.join("\n")}`);
  say(readThrough(d));
  const tags = speechTagWarnings(d);
  if (tags.length) say(`\nSpeech tags after a voiced quote (see "Speech tags" in docs/kathalu/making-a-story.md):\n${tags.map((t) => `  ${t}`).join("\n")}`);
  const approved = `${work(id)}approved.json`;
  const ok = existsSync(approved) && readJson(approved).hash === teluguHash(d);
  say(`\n${path}: no problems. ${ok ? "The owner has read this Telugu." : "Waiting for the owner to read the Telugu above."}`);
}

function cmdApprove() {
  const d = loadDraft(draftPath(id));
  mkdirSync(work(id), { recursive: true });
  writeFileSync(`${work(id)}approved.json`, `${JSON.stringify({ hash: teluguHash(d), at: new Date().toISOString() }, null, 2)}\n`);
  say(`Recorded: the owner has read the Telugu of ${id}. A change to it will need a new read.`);
}

/**
 * One story's paid steps in one go, for a session that makes one story: the
 * pictures (sheets, then scenes not yet painted), the narration (each
 * Gemini 429 waited out), and the timing. It ends with one contact sheet of
 * every picture and the Gemini requests paid for, for the owner to check
 * before assemble. Copy any picture to reuse (an ashram or court scene) to
 * the work folder's paint/s<n>.jpg first: a scene with a picture is not
 * painted again.
 */
async function cmdMake() {
  const d = loadDraft(draftPath(id));
  needApproval(d);
  const t0 = new Date();
  // The pictures and the voices together, before the first is paid for.
  const { sheets, scenes } = unpainted(d);
  const takes = hasVoices(d) ? toMake(d.scenes.map((_, i) => existsSync(`${work(id)}narration-s${i + 1}.wav`))).length : existsSync(`${work(id)}narration.mp3`) ? 0 : 1;
  needChecks(sceneBriefs(d, scenes));
  spend(`${sheets.length + scenes.length} picture(s) and ${takes} recording(s)`, (sheets.length + scenes.length) * PRICES[IMAGE_MODEL] + takes * PRICES[TTS_MODEL]);
  await cmdPaint([]);
  resume = true;
  await cmdRecord();
  await cmdTime();
  const dir = `${work(id)}paint/`;
  const files = [...readdirSync(dir).filter((f) => f.startsWith("sheet-")).sort(), ...d.scenes.map((_, i) => `s${i + 1}.jpg`)].filter((f) => existsSync(`${dir}${f}`));
  const [w, h, cols] = [640, 360, 3];
  const rows = Math.ceil(files.length / cols);
  const tiles = await Promise.all(files.map(async (f, i) => ({ input: await sharp(`${dir}${f}`).resize(w, h, { fit: "contain", background: "#b83a1e" }).toBuffer(), left: (i % cols) * (w + 8) + 8, top: Math.floor(i / cols) * (h + 8) + 8 })));
  const contact = `${dir}contact.jpg`;
  await sharp({ create: { width: cols * (w + 8) + 8, height: rows * (h + 8) + 8, channels: 3, background: "#b83a1e" } }).composite(tiles).jpeg({ quality: 82 }).toFile(contact);
  const paid = Object.entries(calls).map(([m, n]) => `${n} × ${m}`).join(", ") || "none";
  say(`\nMade ${id}, ${t0.toISOString().slice(11, 19)} to ${new Date().toISOString().slice(11, 19)} UTC.`);
  say(`This story so far: about ${pounds(money.spent)}, by this work folder's count.`);
  say(`Gemini requests paid for: ${paid}.`);
  say(`Every picture on one sheet: ${contact}. Narration: ${work(id)}narration.mp3.`);
  say(`Send the owner both. Repaint only what is really wrong (pnpm story paint ${id} <n>), then: pnpm story assemble ${id}`);
}

/** A flag's value: --name=value. @param {string} name */
const flag = (name) => rest.find((a) => a.startsWith(`--${name}=`))?.slice(name.length + 3);

/** A video's length in seconds, or 0 if it is missing or not a whole video. @param {string} path */
function videoSeconds(path) {
  if (!existsSync(path)) return 0;
  const r = spawnSync("ffprobe", ["-v", "error", "-show_entries", "format=duration", "-of", "csv=p=0", path], { encoding: "utf8" });
  return r.status === 0 ? Number(r.stdout.trim()) || 0 : 0;
}

/** The token and the channel it uploads to (1 unit). */
async function youtubeLogin() {
  const { token } = await accessToken();
  const channel = await myChannel(token);
  return { token, channel };
}

/**
 * Uploads a video, then its thumbnail and captions, and checks it came out
 * private. A thumbnail or captions that fail are reported, not fatal: the
 * video is already up, and they can be added in YouTube Studio.
 * @param {{ file: string, meta: ReturnType<typeof metadata>, thumbnail?: string, srt?: string, record: string }} u
 */
async function youtubeUpload(u) {
  const { token, channel } = await youtubeLogin();
  say(`Uploading to "${channel.title}" as ${u.meta.status.privacyStatus}…`);
  let shown = -1;
  const videoId = await uploadVideo(token, u.file, u.meta, (sent, size) => {
    const pc = Math.floor((sent / size) * 10) * 10;
    if (pc > shown) {
      say(`  ${pc}%`);
      shown = pc;
    }
  });
  const link = `https://youtu.be/${videoId}`;
  writeFileSync(u.record, `${JSON.stringify({ videoId, link, channel: channel.title, privacy: u.meta.status.privacyStatus, at: new Date().toISOString() }, null, 2)}\n`);
  say(`Uploaded: ${link} (written to ${u.record})`);
  let units = QUOTA.read + QUOTA.upload;
  if (u.thumbnail) {
    try {
      await setThumbnail(token, videoId, u.thumbnail);
      say("Thumbnail set.");
    } catch (e) {
      say(`Thumbnail not set: ${e instanceof Error ? e.message : e}. (Custom thumbnails need a phone-verified channel; it can be added in YouTube Studio.)`);
    }
    units += QUOTA.thumbnail;
  }
  if (u.srt) {
    try {
      await insertCaptions(token, videoId, u.srt, { language: "te", name: "Telugu, with English letters" });
      say("Captions added (Telugu, with English letters).");
    } catch (e) {
      say(`Captions not added: ${e instanceof Error ? e.message : e}. (They can be added in YouTube Studio from ${u.srt}.)`);
    }
    units += QUOTA.caption;
  }
  const st = await videoStatus(token, videoId);
  units += QUOTA.read;
  say(`On YouTube: "${st.title}", ${st.privacy}, made for kids: ${st.madeForKids}, upload ${st.upload}, processing ${st.processing ?? "unknown"}.`);
  if (st.privacy !== "private") say(`WARNING: the video is ${st.privacy}, not private. Check it in YouTube Studio now.`);
  say(`Cost: about ${units} of YouTube's ${QUOTA.daily} free daily units; no money, no Gemini credit.`);
  return { videoId, link };
}

/** Checks the token and says which channel it uploads to. 1 unit. */
async function youtubeCheck() {
  const { channel } = await youtubeLogin();
  say(`The YouTube token works. Channel: "${channel.title}" (${channel.id}). Long uploads: ${channel.longUploads}.`);
  say(`Cost: ${QUOTA.read} of YouTube's ${QUOTA.daily} free daily units; no money, no Gemini credit.`);
}

/**
 * A 5-second private test clip: a vermilion card and silence. --delete
 * removes the one recorded in youtube-test/uploaded.json, and only that:
 * there is deliberately no way here to delete a story's video.
 */
async function youtubeTestClip() {
  const dir = `${WORK}youtube-test/`;
  if (rest.includes("--delete")) {
    const record = `${dir}uploaded.json`;
    if (!existsSync(record)) return say("No test clip recorded; nothing deleted.");
    const { videoId } = readJson(record);
    const { token } = await accessToken();
    await deleteVideo(token, videoId);
    keepOld(record);
    return say(`Deleted the test clip ${videoId}. Cost: ${QUOTA.delete} of YouTube's ${QUOTA.daily} free daily units.`);
  }
  mkdirSync(dir, { recursive: true });
  const file = `${dir}test-clip.mp4`;
  ffmpeg(["-f", "lavfi", "-i", "color=c=0xb8231a:s=1280x720:r=30:d=5", "-f", "lavfi", "-i", "anullsrc=r=44100:cl=mono", "-t", "5", "-c:v", "libx264", "-pix_fmt", "yuv420p", "-c:a", "aac", "-shortest", "-movflags", "+faststart", file]);
  const thumbnail = `${dir}thumbnail.jpg`;
  await sharp(`${storyDir("gowri-hotel")}img/s1.jpg`).resize(1280, 720, { fit: "cover" }).jpeg({ quality: 85 }).toFile(thumbnail);
  const srt = `${dir}test.srt`;
  writeFileSync(srt, "1\n00:00:00,500 --> 00:00:04,500\nపరీక్ష\npareeksha (a test)\n");
  const meta = {
    snippet: {
      title: "TEST · Kathalu upload check (not a story, safe to delete)",
      description: "A 5-second private test of Kathalu's upload tool: a plain card and silence. Not a story. Safe to delete.",
      tags: ["test"],
      categoryId: "24",
      defaultLanguage: "te",
      defaultAudioLanguage: "te",
    },
    status: { privacyStatus: privacyFor("private"), selfDeclaredMadeForKids: false, containsSyntheticMedia: false, embeddable: false, license: "youtube" },
  };
  say(`Test clip: ${file} (5 s, ${statSync(file).size} bytes)`);
  if (!rest.includes("--go")) return say(`Nothing uploaded. Add --go to upload it (about ${QUOTA.read * 2 + QUOTA.upload + QUOTA.thumbnail + QUOTA.caption} units).`);
  await youtubeUpload({ file, meta, thumbnail, srt, record: `${dir}uploaded.json` });
}

/**
 * Brings an uploaded story's title, description and tags up to date
 * (videos.update, 50 units), with the same look-then-confirm as an upload.
 * Privacy, the video, its thumbnail and captions are left as they are.
 * @param {Story} story @param {ReturnType<typeof metadata>} meta @param {string} record
 */
async function youtubeUpdate(story, meta, record) {
  const videoId = flag("video") ?? (existsSync(record) ? readJson(record).videoId : story.youtube?.match(/(?:youtu\.be\/|v=)([\w-]{11})/)?.[1]);
  if (!videoId) throw new Error("No uploaded video for this story: give --video=<id>.");
  say(`Video:          https://youtu.be/${videoId} (privacy, video, thumbnail and captions unchanged)`);
  say(`Title:          ${meta.snippet.title}`);
  say(`Description:\n${meta.snippet.description.replace(/^/gm, "  | ")}`);
  say(`Tags:           ${meta.snippet.tags.join(", ")}`);
  const units = QUOTA.read + QUOTA.update + QUOTA.read;
  say(`Cost:           about ${units} of YouTube's ${QUOTA.daily} free daily units; no money, no Gemini credit.`);
  const code = confirmCode({ videoId, snippet: meta.snippet }, []);
  const given = flag("confirm");
  if (!given) return say(`\nNothing changed. Show the owner the above; on their yes: pnpm story youtube ${id} --update --confirm=${code}`);
  if (given !== code) throw new Error(`The confirm code is ${code} now, not ${given}: something changed since the owner saw it. Show them again.`);
  const { token } = await youtubeLogin();
  await updateSnippet(token, videoId, meta.snippet);
  const st = await videoStatus(token, videoId);
  say(`Updated: "${st.title}", ${st.privacy}. Cost: about ${units} units.`);
}

/** The cover flags to give again with --confirm, so the same thumbnail is made. */
function again() {
  return ["cover", "picture"].map((f) => (flag(f) ? ` --${f}=${flag(f)}` : "")).join("");
}

/**
 * The YouTube thumbnail, into out: the owner's own picture with --picture=<file>
 * (made 1280x720), else the cover drawn from scene n. Says which it is.
 * @param {Story} story @param {string} dir @param {string} out @param {number} n
 */
async function thumbnailFor(story, dir, out, n) {
  const picture = flag("picture");
  if (!picture) {
    await makeCover(story, dir, out, n);
    return `cover: ${story.scenes[n - 1].img} with the title`;
  }
  if (!existsSync(picture)) throw new Error(`--picture: no file at ${picture}`);
  await sharp(picture).resize(1280, 720, { fit: "cover" }).jpeg({ quality: 90 }).toFile(out);
  return `the owner's own picture, ${picture}`;
}

/**
 * A new thumbnail for an uploaded story (thumbnails.set, 50 units): the cover
 * drawn from the story's cover scene (or --cover=<n>), with the same
 * look-then-confirm as an upload. The video, its text, privacy and captions
 * are left as they are.
 * @param {Story} story @param {string} dir @param {string} record
 */
async function youtubeThumbnail(story, dir, record) {
  const videoId = flag("video") ?? (existsSync(record) ? readJson(record).videoId : story.youtube?.match(/(?:youtu\.be\/|v=)([\w-]{11})/)?.[1]);
  if (!videoId) throw new Error("No uploaded video for this story: give --video=<id>.");
  const coverAt = Number(flag("cover") ?? story.cover ?? 1);
  if (!Number.isInteger(coverAt) || coverAt < 1 || coverAt > story.scenes.length) throw new Error(`--cover is a scene number, 1 to ${story.scenes.length}`);
  const thumbnail = `${dir}thumbnail.jpg`;
  const what = await thumbnailFor(story, dir, thumbnail, coverAt);
  say(`Video:          https://youtu.be/${videoId} (video, text, privacy and captions unchanged)`);
  say(`Thumbnail:      ${thumbnail} (${what}, 1280x720, ${(statSync(thumbnail).size / 1e3).toFixed(0)} KB)`);
  const units = QUOTA.thumbnail;
  say(`Cost:           about ${units} of YouTube's ${QUOTA.daily} free daily units; no money, no Gemini credit.`);
  const code = confirmCode({ videoId, thumbnail: true }, [thumbnail]);
  const given = flag("confirm");
  if (!given) return say(`\nNothing changed. Show the owner the cover; on their yes: pnpm story youtube ${id} --thumbnail${again()} --confirm=${code}`);
  if (given !== code) throw new Error(`The confirm code is ${code} now, not ${given}: something changed since the owner saw it. Show them again.`);
  const { token } = await accessToken();
  await setThumbnail(token, videoId, thumbnail);
  say(`Thumbnail set on https://youtu.be/${videoId}. Cost: about ${units} units.`);
}

/**
 * A story to YouTube. Without --confirm it only shows what would be sent,
 * and a code from the exact metadata and files: the owner reads it, and the
 * upload runs only with that code. Nothing is sent to YouTube without it.
 */
async function cmdYoutube() {
  if (id === "check") return youtubeCheck();
  if (id === "test-clip") return youtubeTestClip();
  if (rest.includes("--set")) return youtubeSet();
  const story = /** @type {Story} */ (readJson(`${storyDir(id)}story.json`));
  const dir = `${work(id)}youtube/`;
  mkdirSync(dir, { recursive: true });
  const meta = metadata(story, { privacy: flag("privacy") });
  if (rest.includes("--update")) return youtubeUpdate(story, meta, `${dir}uploaded.json`);
  if (rest.includes("--thumbnail")) return youtubeThumbnail(story, dir, `${dir}uploaded.json`);
  const file = `${work(id)}video/${id}${rest.includes("--animated") ? "-animated" : ""}.mp4`;
  // The cover: a painting with the title on it, 1280x720 as YouTube likes.
  const coverAt = Number(flag("cover") ?? story.cover ?? 1);
  if (!Number.isInteger(coverAt) || coverAt < 1 || coverAt > story.scenes.length) throw new Error(`--cover is a scene number, 1 to ${story.scenes.length}`);
  const thumbnail = `${dir}thumbnail.jpg`;
  const what = await thumbnailFor(story, dir, thumbnail, coverAt);
  // The captions, as `pnpm story video` writes them: not burned in, so viewers can turn them off.
  const lat = latinFor(story);
  const srt = `${dir}${id}.srt`;
  // The video's own captions (`pnpm story video` writes them on its clock, the opening included), else fresh ones.
  const made = `${work(id)}video/${id}.srt`;
  if (!rest.includes("--animated") && existsSync(made)) copyFileSync(made, srt);
  else writeFileSync(srt, buildSrt(story.cues, story.cues.map((c) => lat(c[2]))));
  const record = `${dir}uploaded.json`;

  say(`Title:          ${meta.snippet.title}`);
  say(`Description:\n${meta.snippet.description.replace(/^/gm, "  | ")}`);
  say(`Tags:           ${meta.snippet.tags.join(", ")}`);
  say(`Category:       ${meta.snippet.categoryId} (Entertainment) · audio Telugu · title and description Telugu`);
  say(`Privacy:        ${meta.status.privacyStatus} (locked until Google's API audit passes)`);
  say(`Made for kids:  ${meta.status.selfDeclaredMadeForKids} · AI-made content declared: ${meta.status.containsSyntheticMedia}`);
  const seconds = videoSeconds(file);
  say(`Video:          ${file} ${!existsSync(file) ? `(not made yet: pnpm story video ${id}, free, about 3 minutes)` : seconds ? `(${seconds.toFixed(0)} s, ${(statSync(file).size / 1e6).toFixed(1)} MB)` : "(not a whole video: still rendering, or broken)"}`);
  say(`Thumbnail:      ${thumbnail} (${what}, 1280x720; --cover=<n> for another scene, --picture=<file> for the owner's own, ${(statSync(thumbnail).size / 1e3).toFixed(0)} KB)`);
  say(`Captions:       ${srt} (${story.cues.length} cues, Telugu with English letters, uploaded as a track)`);
  const units = QUOTA.read * 2 + QUOTA.upload + QUOTA.thumbnail + QUOTA.caption;
  say(`Cost:           about ${units} of YouTube's ${QUOTA.daily} free daily units; no money, no Gemini credit.`);
  if (existsSync(record)) say(`\nAlready uploaded: ${readJson(record).link}. Add --again to upload it a second time.`);
  if (!seconds) return say("\nNothing uploaded: make the video first.");
  const code = confirmCode(meta, [file, thumbnail, srt]);
  const given = flag("confirm");
  if (!given) return say(`\nNothing uploaded. Show the owner all of the above; on their yes: pnpm story youtube ${id}${again()} --confirm=${code}`);
  if (given !== code) throw new Error(`The confirm code is ${code} now, not ${given}: something changed since the owner saw it. Show them again.`);
  if (existsSync(record) && !rest.includes("--again")) throw new Error("Already uploaded; add --again to upload it a second time.");
  const { link } = await youtubeUpload({ file, meta, thumbnail, srt, record });
  say(`\nWhile it is private, leave youtube: out of the draft; add ${link} and assemble again once it is public.`);
}

// --- Sets: three stories, one YouTube video ----------------------------------

/** @typedef {import("./lib/set.mjs").StorySet} StorySet */

const setWork = (/** @type {string} */ sid) => `${WORK}sets/${sid}/`;

/** A set, its stories and the library's series, checked. @param {string} sid */
function loadSet(sid) {
  const path = `${APP_DIR}sets/${sid}.json`;
  if (!existsSync(path)) throw new Error(`No set at sets/${sid}.json (see "Story sets" in docs/kathalu/making-a-story.md)`);
  /** @type {StorySet} */
  const set = readJson(path);
  set.bridges ??= [];
  const all = new Map(loadStories().map((s) => [s.story.id, s.story]));
  const found = setProblems(set, all, (p) => existsSync(`${APP_DIR}stories/${p}`));
  if (set.id !== sid) found.unshift(`id "${set.id}" should match the file name`);
  if (found.length) throw new Error(`sets/${sid}.json:\n${found.join("\n")}`);
  const stories = new Map(set.stories.map((s) => [s.id, /** @type {Story} */ (all.get(s.id))]));
  const kind = setKind(set, [...stories.values()], loadSeries());
  return { set, stories, kind };
}

/** The bridges for the owner's read: Telugu, English letters, English. @param {StorySet} set @param {Map<string, Story>} stories */
function bridgesReadThrough(set, stories) {
  const out = [`${set.title} · ${set.titleEn}`, "", `About: ${set.about.te}`, `       ${set.about.en}`, ""];
  set.bridges.forEach((b, i) => {
    const lat = latinFor(/** @type {Story} */ (stories.get(set.stories[i + 1].id)));
    out.push(`Bridge ${i + 1}, into ${set.stories[i + 1].id} (over ${b.img}, read by ${set.voice ?? SET_VOICE})`, `  ${b.te}`, `  ${lat(b.te)}`, `  ${b.en}`, "");
  });
  if (set.trailer) {
    const lat = latinFor(/** @type {Story} */ (stories.get(set.stories[0].id)));
    out.push(`Trailer line, over the three stories side by side (read by ${set.voice ?? SET_VOICE})`, `  ${set.trailer.te}`, `  ${lat(set.trailer.te)}`, `  ${set.trailer.en}`, "");
  }
  return out.join("\n");
}

/** Whether the owner has read these bridges, word for word. @param {StorySet} set */
function bridgesApproved(set) {
  const path = `${setWork(set.id)}approved.json`;
  return existsSync(path) && readJson(path).hash === bridgesHash(set);
}

/**
 * Each bridge recorded once (a Gemini speech request, about 2p), and again
 * only when its words or the voice change. Returns their lengths.
 * @param {StorySet} set
 */
async function recordBridges(set) {
  /** @type {number[]} */
  const lengths = [];
  for (const [i, b] of set.bridges.entries()) lengths.push(await recordLine(set, `bridge-${i + 1}`, `Bridge ${i + 1}`, b.te));
  return lengths;
}

/**
 * One narrated line of a set (a bridge, or the trailer's line) into
 * <name>.wav and <name>-trim.wav in the set's work folder, recorded again
 * only when its words or the voice change (or with --again). Its length
 * trimmed, in seconds.
 * @param {StorySet} set @param {string} name @param {string} label @param {string} te
 */
async function recordLine(set, name, label, te) {
  const dir = setWork(set.id);
  const voice = set.voice ?? SET_VOICE;
  const b = { te };
  {
    const wav = `${dir}${name}.wav`;
    const note = `${dir}${name}.json`;
    // "lines": recorded as a multi-speaker request with no direction, as the
    // stories are; a one-voice take with a direction read the direction aloud
    // or the line twice (Set A, 2026-12-20), so those takes are made again.
    const want = createHash("sha256").update(`lines ${voice} ${b.te}`).digest("hex").slice(0, 16);
    if (existsSync(wav) && existsSync(note) && readJson(note).hash === want && !rest.includes("--again")) {
      say(`${label}: already recorded (${wav})`);
    } else if (set.proof && rest.includes("--quiet-bridges")) {
      // A proof set only, with no Gemini credit to spend: quiet of about the
      // line's length, so the joining can be checked. No note is written, so
      // the next run without the flag records the real line.
      const secs = Math.max(3, Math.round(b.te.length * 0.075 * 10) / 10);
      say(`${label}: ${secs} s of quiet in place of the line (--quiet-bridges; nothing paid for)`);
      ffmpeg(["-f", "lavfi", "-i", "anullsrc=r=44100:cl=mono", "-t", String(secs), `${dir}${name}-trim.wav`]);
      return secs;
    } else {
      // The narrator alone, in one multi-speaker request with no direction
      // (it takes two voices, so a second is named but given no line). A take
      // much longer than its words is taken again, as a story's scene is.
      const voices = { [NARRATOR]: voice, listener: voice === "Puck" ? "Charon" : "Puck" };
      const limit = b.te.length * 0.15 + 2;
      for (let take = 1; ; take++) {
        say(`${label}${take > 1 ? `, take ${take}` : ""} (${TTS_MODEL}, ${voice}, about 2p)…`);
        keepOld(wav);
        writeFileSync(wav, await speakLines([{ who: NARRATOR, text: b.te }], voices));
        const secs = seconds(wav);
        if (secs <= limit) break;
        if (take >= 3) {
          say(`  ${secs.toFixed(1)} s is long for its words; listen to it closely.`);
          break;
        }
        say(`  ${secs.toFixed(1)} s is long for its words (${limit.toFixed(1)} s at most); taking it again.`);
      }
      writeFileSync(note, `${JSON.stringify({ hash: want, te: b.te, voice, at: new Date().toISOString() }, null, 2)}\n`);
    }
    // The take's own quiet at either end is trimmed, so the bridge's lead and tail are what they say.
    const trimmed = `${dir}${name}-trim.wav`;
    ffmpeg(["-i", wav, "-af", "silenceremove=start_periods=1:start_threshold=-50dB,areverse,silenceremove=start_periods=1:start_threshold=-50dB,areverse", "-ar", "44100", trimmed]);
    return Math.round(seconds(trimmed) * 100) / 100;
  }
}

/** Where a story of a set is rendered: <id>-set.mp4, or <id>-collect.mp4 for a collection. @param {StorySet} set @param {string} sid */
const setRender = (set, sid) => `${work(sid)}video/${sid}-${set.collection ? "collect" : "set"}.mp4`;

/**
 * Each story's own wide video, with no opening and no end screen, into its
 * work folder as <id>-set.mp4. Rendered again only when its story.json is
 * newer (or with --again). Each is a child run of `pnpm story video`.
 * @param {StorySet} set
 */
function renderSetStories(set) {
  for (const { id: sid } of set.stories) {
    const out = setRender(set, sid);
    const fresh = videoSeconds(out) > 0 && statSync(out).mtimeMs > statSync(`${storyDir(sid)}story.json`).mtimeMs;
    if (fresh && !rest.includes("--again")) {
      say(`${sid}: already rendered (${out})`);
      continue;
    }
    // A collection's stories keep their own opening card and veena, between them.
    const how = set.collection ? ["--no-end-screen", "--name=collect"] : ["--no-intro", "--no-end-screen", "--name=set"];
    say(`${sid}: rendering its video (${set.collection ? "with its opening card" : "no opening"}, no end screen; weather in headless Chromium, a few minutes)…`);
    const r = spawnSync(process.execPath, [...process.execArgv, new URL(import.meta.url).pathname, "video", sid, "wide", ...how], { stdio: "inherit" });
    if (r.status !== 0) throw new Error(`Rendering ${sid} failed`);
  }
}

/**
 * The set step: checks the set, records its bridges (only once the owner has
 * read them, unless it is a proof set), renders each story, and joins the
 * opening, the stories, the bridges and one end screen into one video, with
 * its chapters, captions and cover, into $KATHALU_WORK/sets/<set-id>/.
 */
async function cmdSet() {
  const { set, stories, kind } = loadSet(id);
  const dir = setWork(id);
  mkdirSync(dir, { recursive: true });
  if (rest.includes("--check")) {
    say(bridgesReadThrough(set, stories));
    return say(`sets/${id}.json: no problems. ${bridgesApproved(set) ? "The owner has read these bridges." : "Waiting for the owner to read the bridges above."}`);
  }
  if (rest.includes("--approve")) {
    writeFileSync(`${dir}approved.json`, `${JSON.stringify({ hash: bridgesHash(set), at: new Date().toISOString() }, null, 2)}\n`);
    return say(`Recorded: the owner has read the bridges of ${id}. A change to them will need a new read.`);
  }
  // --cover: only the cover again (free), after a change to cover or coverEn.
  if (rest.includes("--cover")) {
    await drawCover({ title: set.title, titleEn: set.titleEn, kind, enY: set.coverEn, badge: set.coverBadge, oneLine: set.coverOneLine }, `${APP_DIR}stories/${picturePath(set.cover)}`, dir, `${dir}thumbnail.jpg`);
    return say(`Cover: ${dir}thumbnail.jpg`);
  }
  // A proof set is never uploaded (uploadable() refuses it), so its bridges
  // may be recorded unread; a real set's wait for the owner's read.
  // A collection with no bridges records nothing new: its stories were read and recorded already.
  if (!set.proof && set.bridges.length && !bridgesApproved(set))
    throw new Error(`The owner has not read these bridges yet.\nShow them: pnpm story set ${id} --check. Once they say it is right: pnpm story set ${id} --approve.`);

  const lengths = await recordBridges(set);
  const trailerSpeech = set.trailer ? await recordLine(set, "trailer", "Trailer line", set.trailer.te) : 0;
  renderSetStories(set);
  const parts = setParts(set, stories, lengths, trailerSpeech);
  const fonts = copyFonts(dir);

  // The opening card.
  const openPic = `${APP_DIR}stories/${picturePath(set.open ?? `${set.stories[0].id}/${stories.get(set.stories[0].id)?.scenes[0].img}`)}`;
  const openSecs = openSeconds(set);
  // A set's card lists its stories, so the video says what it holds after the hook.
  const list = set.collection ? [] : set.stories.map((s) => ({ te: stories.get(s.id)?.title ?? "", en: stories.get(s.id)?.titleEn ?? "" }));
  writeFileSync(`${dir}open.ass`, openAss({ title: set.title, titleEn: set.titleEn, kind, list, seconds: openSecs }));
  say(`Opening card (${openSecs} s)…`);
  ffmpeg(["-loop", "1", "-i", openPic, "-i", `${APP_DIR}${INTRO.file}`, "-filter_complex", openGraph(`${dir}open.ass`, fonts, openSecs, list.length > 0), "-map", "[vout]", "-map", "[aout]", "-c:v", "libx264", "-preset", "medium", "-crf", "18", "-c:a", "aac", "-b:a", "160k", "-t", String(openSecs), `${dir}open.mp4`]);
  // The hook, tagged "Coming up" so it reads as a preview.
  const hookPart = parts.find((p) => p.kind === "hook");
  if (hookPart && hookPart.kind === "hook") {
    const hs = /** @type {Story} */ (stories.get(hookPart.id));
    writeFileSync(`${dir}hook.ass`, hookAss({ te: hs.title, en: hs.titleEn }, hookPart.seconds));
    say(`Hook (${hookPart.seconds.toFixed(1)} s, from ${hookPart.id}, tagged "Coming up")…`);
    ffmpeg(["-ss", String(hookPart.start), "-t", String(hookPart.seconds), "-i", setRender(set, hookPart.id), "-vf", `ass='${`${dir}hook.ass`.replace(/[\\':]/g, (c) => `\\${c}`)}':fontsdir='${fonts.replace(/[\\':]/g, (c) => `\\${c}`)}':shaping=complex`, "-c:v", "libx264", "-preset", "medium", "-crf", "18", "-c:a", "aac", "-b:a", "160k", `${dir}hook.mp4`]);
  }
  // The trailer: quick lines from the stories, then the panels with the narrator's line.
  const trailerPart = parts.find((p) => p.kind === "trailer");
  if (set.trailer && trailerPart?.kind === "trailer") {
    const tr = set.trailer;
    const pieces = tr.clips.map((c, i) => {
      const out = `${dir}trailer-clip-${i + 1}.mp4`;
      const secs = Math.round((c.to - c.from) * FPS) / FPS;
      ffmpeg(["-ss", String(c.from), "-t", String(secs), "-i", setRender(set, c.id), "-c:v", "libx264", "-preset", "medium", "-crf", "18", "-c:a", "aac", "-b:a", "160k", out]);
      return { out, secs };
    });
    const panelSecs = Math.round((trailerPart.seconds - pieces.reduce((a, p) => a + p.secs, 0)) * FPS) / FPS;
    writeFileSync(`${dir}panels.ass`, panelsAss(set.stories.map((s) => stories.get(s.id)?.title ?? "")));
    const pics = tr.panels.flatMap((pn) => ["-loop", "1", "-i", `${APP_DIR}stories/${picturePath(pn.img)}`]);
    ffmpeg([...pics, "-i", `${dir}trailer-trim.wav`, "-i", `${APP_DIR}${INTRO.file}`, "-filter_complex", panelsGraph(tr.panels, panelSecs, `${dir}panels.ass`, fonts), "-map", "[vout]", "-map", "[aout]", "-c:v", "libx264", "-preset", "medium", "-crf", "18", "-c:a", "aac", "-b:a", "160k", "-t", String(panelSecs), `${dir}trailer-panels.mp4`]);
    const all = [...pieces, { out: `${dir}trailer-panels.mp4`, secs: panelSecs }];
    say(`Trailer (${trailerPart.seconds.toFixed(1)} s: ${pieces.length} lines from the stories, then the panels)…`);
    writeFileSync(`${dir}trailer-tag.ass`, trailerAss(pieces.reduce((a, p) => a + p.secs, 0)));
    ffmpeg([...all.flatMap((p) => ["-i", p.out]), "-filter_complex", trailerGraph(all.map((p) => p.secs), `${dir}trailer-tag.ass`, fonts), "-map", "[vout]", "-map", "[aout]", "-c:v", "libx264", "-preset", "medium", "-crf", "18", "-c:a", "aac", "-b:a", "160k", `${dir}trailer.mp4`]);
  }
  // The bridges.
  for (const p of parts) {
    if (p.kind !== "bridge") continue;
    const b = set.bridges[p.n - 1];
    say(`Bridge ${p.n} (${p.seconds.toFixed(1)} s, over ${b.img})…`);
    ffmpeg(["-loop", "1", "-i", `${APP_DIR}stories/${picturePath(b.img)}`, "-i", `${dir}bridge-${p.n}-trim.wav`, "-filter_complex", bridgeGraph(p.seconds), "-map", "[vout]", "-map", "[aout]", "-c:v", "libx264", "-preset", "medium", "-crf", "18", "-c:a", "aac", "-b:a", "160k", "-t", String(p.seconds), `${dir}bridge-${p.n}.mp4`]);
  }
  // The join.
  const inputs = parts.flatMap((p) => {
    if (p.kind === "open") return ["-i", `${dir}open.mp4`];
    if (p.kind === "hook") return ["-i", `${dir}hook.mp4`];
    if (p.kind === "trailer") return ["-i", `${dir}trailer.mp4`];
    if (p.kind === "bridge") return ["-i", `${dir}bridge-${p.n}.mp4`];
    if (p.kind === "end") return ["-i", `${APP_DIR}${END_SCREEN.file}`];
    return ["-ss", String(p.start), "-t", String(p.seconds), "-i", setRender(set, p.id)];
  });
  writeFileSync(`${dir}join.filter`, joinGraph(parts));
  const out = `${dir}${id}.mp4`;
  const length = setSeconds(parts);
  say(`Joining ${parts.length} parts into ${out} (${(length / 60).toFixed(1)} minutes)…`);
  keepOld(out);
  ffmpeg([...inputs, "-filter_complex_script", `${dir}join.filter`, "-map", "[vout]", "-map", "[aout]", "-c:v", "libx264", "-preset", "medium", "-crf", "20", "-c:a", "aac", "-b:a", "128k", "-movflags", "+faststart", "-t", String(length), out]);

  // Captions, chapters and the cover.
  writeFileSync(`${dir}${id}.srt`, setSrt(parts, set, stories, (s) => latinFor(s)));
  const ch = chapters(parts, stories);
  writeFileSync(`${dir}chapters.txt`, `${ch.map((c) => c.line).join("\n")}\n`);
  await drawCover({ title: set.title, titleEn: set.titleEn, kind, enY: set.coverEn, badge: set.coverBadge, oneLine: set.coverOneLine }, `${APP_DIR}stories/${picturePath(set.cover)}`, dir, `${dir}thumbnail.jpg`);
  writeFileSync(`${dir}parts.json`, `${JSON.stringify(parts, null, 1)}\n`);

  say(`\nDone: ${out} (${videoSeconds(out).toFixed(0)} s), ${id}.srt, chapters.txt, thumbnail.jpg in ${dir}`);
  say(`Parts: ${parts.map((p) => `${p.kind === "story" ? p.id : p.kind === "bridge" ? `bridge ${p.n}` : p.kind} at ${p.at.toFixed(1)} s`).join(", ")}`);
  say(`Chapters:\n${ch.map((c) => `  ${c.line}`).join("\n")}`);
  const paid = Object.entries(calls).map(([m, n]) => `${n} × ${m}`).join(", ") || (rest.includes("--quiet-bridges") ? "none (quiet bridges)" : "none (every bridge was already recorded)");
  say(`Gemini requests paid for: ${paid}.`);
  say(set.proof ? "\nA proof set: never uploaded." : `\nNext: pnpm story youtube ${id} --set (the dry run).`);
}

/**
 * A set to YouTube, as a story goes: the dry run shows everything and a
 * confirm code, and the upload runs only with that code. A proof set is
 * refused outright.
 */
async function youtubeSet() {
  const { set, stories, kind } = loadSet(id);
  uploadable(set);
  const dir = setWork(id);
  const file = `${dir}${id}.mp4`;
  const parts = existsSync(`${dir}parts.json`) ? /** @type {import("./lib/set.mjs").Part[]} */ (readJson(`${dir}parts.json`)) : [];
  if (!parts.length || !videoSeconds(file)) return say(`Nothing uploaded: make the set's video first: pnpm story set ${id}`);
  const ch = chapters(parts, stories);
  const meta = setMetadata(set, [...stories.values()], ch, { privacy: flag("privacy"), kind });
  const thumbnail = `${dir}thumbnail.jpg`;
  if (flag("picture")) {
    const picture = /** @type {string} */ (flag("picture"));
    if (!existsSync(picture)) throw new Error(`--picture: no file at ${picture}`);
    await sharp(picture).resize(1280, 720, { fit: "cover" }).jpeg({ quality: 90 }).toFile(thumbnail);
  }
  const srt = `${dir}${id}.srt`;
  const record = `${dir}uploaded.json`;
  const secs = videoSeconds(file);
  say(`Title:          ${meta.snippet.title}`);
  say(`Description:\n${meta.snippet.description.replace(/^/gm, "  | ")}`);
  say(`Tags:           ${meta.snippet.tags.join(", ")}`);
  say(`Category:       ${meta.snippet.categoryId} (Entertainment) · audio Telugu · title and description Telugu`);
  say(`Privacy:        ${meta.status.privacyStatus} (locked until Google's API audit passes)`);
  say(`Made for kids:  ${meta.status.selfDeclaredMadeForKids} · AI-made content declared: ${meta.status.containsSyntheticMedia}`);
  say(`Video:          ${file} (${(secs / 60).toFixed(1)} minutes, ${(statSync(file).size / 1e6).toFixed(1)} MB; ${ch.length} chapters)`);
  say(`Thumbnail:      ${thumbnail} (${flag("picture") ? `the owner's own picture, ${flag("picture")}` : `cover: ${set.cover} with the set's title`}, ${(statSync(thumbnail).size / 1e3).toFixed(0)} KB)`);
  say(`Captions:       ${srt} (Telugu with English letters, uploaded as a track)`);
  const units = QUOTA.read * 2 + QUOTA.upload + QUOTA.thumbnail + QUOTA.caption;
  say(`Cost:           about ${units} of YouTube's ${QUOTA.daily} free daily units; no money, no Gemini credit.`);
  if (existsSync(record)) say(`\nAlready uploaded: ${readJson(record).link}. Add --again to upload it a second time.`);
  const code = confirmCode(meta, [file, thumbnail, srt]);
  const given = flag("confirm");
  const pic = flag("picture") ? ` --picture=${flag("picture")}` : "";
  if (!given) return say(`\nNothing uploaded. Show the owner all of the above; on their yes: pnpm story youtube ${id} --set${pic} --confirm=${code}`);
  if (given !== code) throw new Error(`The confirm code is ${code} now, not ${given}: something changed since the owner saw it. Show them again.`);
  if (existsSync(record) && !rest.includes("--again")) throw new Error("Already uploaded; add --again to upload it a second time.");
  const { link } = await youtubeUpload({ file, meta, thumbnail, srt, record });
  say(`\nFill in the set's YouTube link in docs/kathalu/backlog.md: ${link}`);
}

/** @type {Record<string, () => unknown>} */
const COMMANDS = { youtube: cmdYoutube, new: cmdNew, check: cmdCheck, approve: cmdApprove, paint: () => cmdPaint(rest.filter((a) => !a.startsWith("--"))), keep: cmdKeep, record: cmdRecord, time: cmdTime, assemble: cmdAssemble, stage: cmdStage, shots: cmdShots, beat: cmdBeat, depth: cmdDepth, video: cmdVideo, animate: cmdAnimate, make: cmdMake, set: cmdSet };
if (!cmd || !(cmd in COMMANDS) || !id) {
  say(`pnpm story <${Object.keys(COMMANDS).join("|")}> <id>`);
  process.exit(1);
}
// What this story's paid requests come to, kept in its work folder (a set's
// and a test clip's are their own), and the owner's --budget for all of them.
const PAID = ["paint", "record", "make", "shots", "beat", "depth", "animate"];
if (PAID.includes(cmd)) {
  const path = `${work(id)}paid.json`;
  /** @type {Record<string, number>} */
  const paid = existsSync(path) ? readJson(path) : {};
  money.spent = Object.entries(paid).reduce((n, [model, count]) => n + (PRICES[model] ?? 0) * count, 0);
  money.save = (model) => {
    // Read again each time: paint and record may be running side by side.
    const now = existsSync(path) ? readJson(path) : {};
    now[model] = (now[model] ?? 0) + 1;
    mkdirSync(work(id), { recursive: true });
    writeFileSync(path, `${JSON.stringify(now)}\n`);
  };
  // animate keeps its own budget, for its clips alone.
  if (cmd !== "animate") money.limit = budgetPence(rest) ?? Infinity;
}
try {
  await COMMANDS[cmd]();
} catch (e) {
  console.error(e instanceof Error ? e.message : e);
  process.exit(1);
}
