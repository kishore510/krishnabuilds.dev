// @ts-check
// The animated video, an optional extra for YouTube: each scene's painting
// turned into short clips (Gemini, through the Interactions API), stitched to
// the narration's scene times with the captions and the clips' own sound
// under the voice. It costs far more than the rest of a story put together:
// Kaaki Gudlagooba's 20 clips came to £8.58 on the owner's bill (December
// 2026), so it is made only when the owner asks, and never past the budget
// they give (--budget). This module only works out the plan and writes
// text (prompts, filter graphs); tools/story.mjs calls Gemini and runs ffmpeg.

import { FPS } from "./video.mjs";

/** How long one clip is, in seconds. */
export const CLIP_SECONDS = 8;
/** What each clip came to on Kaaki Gudlagooba, for the plan's estimate. */
export const TOKENS_PER_CLIP = 48000;
/**
 * What a million tokens cost, in pence: Kaaki Gudlagooba's 20 clips were
 * about 965,000 tokens and £8.58 on the owner's bill (December 2026). Rounded
 * up, so the estimate errs high.
 */
export const PENCE_PER_MILLION_TOKENS = 900;
export const COST_NOTE = "about 43p a clip (Kaaki Gudlagooba: 20 clips, £8.58 on the owner's bill, December 2026)";

/** Pence for some tokens. @param {number} tokens */
export const pence = (tokens) => (tokens * PENCE_PER_MILLION_TOKENS) / 1e6;

/** Pounds, for the owner to read. @param {number} p pence */
export const pounds = (p) => `£${(p / 100).toFixed(2)}`;

/**
 * The owner's budget from --budget=<pounds>, in pence, or undefined if none
 * was given or it isn't a positive number.
 * @param {string[]} args
 */
export function budgetPence(args) {
  const arg = args.find((a) => a.startsWith("--budget="));
  const n = arg ? Number(arg.slice("--budget=".length).replace(/^£/, "")) : NaN;
  return Number.isFinite(n) && n > 0 ? Math.round(n * 100) : undefined;
}

/**
 * Clips per scene. A scene is filled by its clips played forwards, then the
 * last one backwards, so n clips cover (n + 1) x 8 seconds, with half a
 * second's slack (the fill loops if it falls short): one clip does a scene of
 * up to 16.5 s, and each later clip carries on from the last frame of the one
 * before.
 * @param {number[]} times scene start times @param {number} end the narration's length
 */
export function clipPlan(times, end) {
  return times.map((t, i) => {
    const dur = (times[i + 1] ?? end) - t;
    return Math.max(1, Math.ceil((dur - 0.5) / CLIP_SECONDS - 1));
  });
}

const STYLE =
  "Animate this painting as an 8 second clip for a children's storybook video. Keep the painted style, colours, characters and composition exactly as they are; " +
  "gentle, slow, natural movement; the camera stays still or drifts very slightly. Sound: only the natural sound of the place (wind, water, leaves, birds, night insects). " +
  "Nobody speaks or sings: no voices, no words, no music. No text, captions or logos.";

/**
 * What to ask for. Only the picture's brief goes in: given the story's lines,
 * the model reads them aloud (it did on four of Kaaki Gudlagooba's clips).
 * @param {string} paint the scene's picture brief @param {boolean} [carryOn] a later clip, from the last frame of the one before
 */
export function motionPrompt(paint, carryOn = false) {
  const on = carryOn ? " This frame is the middle of the scene: carry the same movement on calmly, with no new characters." : "";
  return `${STYLE}${on} The picture: ${paint}`;
}

/**
 * Whether a clip's sound has words in it, from its transcript: the clip's
 * sound is then left out of the video. Calls, hums and "music" are not words.
 * @param {string} transcript
 */
export function hasSpeech(transcript) {
  const words = transcript
    .toLowerCase()
    .replace(/[^\p{L}\p{M}\s]/gu, " ")
    .split(/\s+/)
    .filter((w) => w && w !== "music" && [...w.replace(/\p{M}/gu, "")].length >= 2);
  return words.length >= 3;
}

/**
 * The filter graph for one scene's piece of the video: its clips (inputs
 * 0..n-1) forwards, the last one backwards, looped to fill the scene's frames;
 * and the sound of the clips listed in `sound`, forwards, looped to its length.
 * @param {{ clips: number, frames: number, sound: number[] }} s
 */
export function sceneGraph({ clips, frames, sound }) {
  const dur = frames / FPS;
  const fit = "scale=1920:1080:force_original_aspect_ratio=increase,crop=1920:1080,fps=30,setsar=1";
  const last = clips - 1;
  const parts = Array.from({ length: clips }, (_, j) => `[${j}:v]${fit}[v${j}]`);
  parts.push(`[v${last}]split=2[vl][vb]`, "[vb]reverse[vr]");
  const order = [...Array.from({ length: last }, (_, j) => `[v${j}]`), "[vl]", "[vr]"];
  parts.push(`${order.join("")}concat=n=${order.length}:v=1:a=0,loop=loop=-1:size=32767,trim=end_frame=${frames},setpts=N/${FPS}/TB[vout]`);
  if (sound.length) {
    for (const j of sound) parts.push(`[${j}:a]aresample=44100,aformat=channel_layouts=mono[a${j}]`);
    const fadeAt = Math.max(0, dur - 0.6).toFixed(2);
    parts.push(`${sound.map((j) => `[a${j}]`).join("")}concat=n=${sound.length}:v=0:a=1,aloop=loop=-1:size=2147483647,atrim=end=${dur.toFixed(3)},afade=t=in:d=0.4,afade=t=out:st=${fadeAt}:d=0.6[aout]`);
  } else parts.push(`anullsrc=r=44100:cl=mono,atrim=end=${dur.toFixed(3)}[aout]`);
  return parts.join(";\n");
}

/**
 * The last pass: the joined scenes (input 0, with their sound) under the
 * captions, and the narration (input 1) over the clips' sound.
 * @param {{ ass: string, fonts: string, end: number, under?: number }} s
 */
export function finishGraph({ ass, fonts, end, under = 0.18 }) {
  const esc = (/** @type {string} */ p) => p.replace(/[\\':]/g, (c) => `\\${c}`);
  return [
    `[0:v]ass='${esc(ass)}':fontsdir='${esc(fonts)}':shaping=complex,format=yuv420p[vout]`,
    `[0:a]volume=${under}[under]`,
    `[1:a]aresample=44100,aformat=channel_layouts=mono,apad,atrim=0:${end}[voice]`,
    "[voice][under]amix=inputs=2:duration=first:normalize=0[aout]",
  ].join(";\n");
}
