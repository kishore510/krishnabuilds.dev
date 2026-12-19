// @ts-check
// The weather for a story's video: the page's own effects (src/fx.js),
// drawn frame by frame in headless Chromium on the story's clock and piped
// to ffmpeg as a video with see-through pixels, which the video lays over
// its pictures. So the rain, the fireflies and the lamp on YouTube are the
// ones on the site, fading in and out with the pictures as there (look in
// src/motion.js), with the lightning on top. The small life in a painting
// and its light (src/life.js) come too: a moving area bends the painting's
// own pixels, so the page is given the paintings and the camera, and lays
// them as the video's camera does ("fill": zoompan stretches the picture to
// the frame), so they sit exactly over the video's picture.
//
// It draws at the size of a desktop story page (960x540 CSS pixels) at
// twice the pixels, 1920x1080, so drops and sparks are the size they are on
// the site. A seeded random makes the same video every time.

import { spawn } from "node:child_process";
import { createHash } from "node:crypto";
import { readFileSync } from "node:fs";
import { createRequire } from "node:module";

import { FPS } from "./video.mjs";

const SRC = new URL("../../src/", import.meta.url);
const read = (/** @type {string} */ f) => readFileSync(new URL(f, SRC), "utf8");
export const OVERLAY = { w: 960, h: 540, scale: 2 };

/** @typedef {{ t: number, fx: string, img: string, cam: number[], cut?: string, move?: number[], areas?: { kind: string, box: number[] }[], light?: { kind: string, at?: number[], t?: number, box?: number[] }[] }} OverlayScene */

/** Whether a scene has life of its own to draw, which needs its painting. @param {OverlayScene} s */
const lively = (s) => !!(s.areas || s.light);

/**
 * What the overlay depends on, as a short hash: a new one is drawn only
 * when the scenes, the lightning or the effects' code change.
 * @param {{ scenes: OverlayScene[], lightning?: number[] }} story @param {number} end
 */
export function overlayKey(story, end) {
  const scenes = story.scenes.map((s) => [s.t, s.fx, s.cut ?? "", ...(lively(s) ? [s.img, s.cam, s.move ?? [], s.areas ?? [], s.light ?? []] : [])]);
  const what = JSON.stringify([scenes, story.lightning ?? [], end, FPS, OVERLAY, read("fx.js"), read("motion.js"), read("life.js")]);
  return createHash("sha256").update(what).digest("hex").slice(0, 12);
}

/** The page that draws the frames: the site's own effects and motion, and a frame loop. */
function page() {
  return `<!doctype html><html><body style="margin:0;background:transparent">
<canvas id="c" width="${OVERLAY.w * OVERLAY.scale}" height="${OVERLAY.h * OVERLAY.scale}"></canvas>
<script>${read("motion.js")}</script>
<script>${read("fx.js")}</script>
<script>${read("life.js")}</script>
<script>
// A small seeded random (Park and Miller), so the same story draws the same.
let seed = 20261219;
const rand = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
const cv = document.getElementById("c");
const cx = cv.getContext("2d");
cx.setTransform(${OVERLAY.scale}, 0, 0, ${OVERLAY.scale}, 0, 0);
const FX = window.kathaluFx(rand);
const LIFE = window.kathaluLife();
const KM = window.kathaluMotion;
const IM = {};
window.loadImages = (list) => Promise.all(list.map(([i, src]) => new Promise((ok, no) => {
  const im = new Image();
  im.onload = () => ok((IM[i] = im));
  im.onerror = () => no(new Error("picture " + i + " did not load"));
  im.src = src;
})));
FX.size(${OVERLAY.w}, ${OVERLAY.h});
let cur = -1;
window.frames = (S, bolts, from, n, fps) => {
  const out = [];
  for (let f = from; f < from + n; f++) {
    const t = f / fps;
    const L = window.kathaluMotion.look(S, t);
    if (L.i !== cur) {
      cur = L.i;
      FX.spawn(S[cur].fx);
    }
    FX.draw(cx, S[cur].fx, t, 60 / fps);
    const s = S[cur];
    if (s.areas || s.light) LIFE.draw(cx, ${OVERLAY.w}, ${OVERLAY.h}, s, IM[cur], KM.camAt(s, s.end, t), t, Math.min(1, Math.max(0, (t - s.t) / (s.end - s.t))), "fill", KM.flashAt);
    // The weather fades with its picture, as the page fades its canvas.
    if (L.fx < 1) {
      cx.globalCompositeOperation = "destination-in";
      cx.fillStyle = "rgba(0,0,0," + L.fx + ")";
      cx.fillRect(0, 0, ${OVERLAY.w}, ${OVERLAY.h});
      cx.globalCompositeOperation = "source-over";
    }
    const flash = window.kathaluMotion.flashAt(bolts, t);
    if (flash > 0) {
      cx.fillStyle = "rgba(255,255,255," + flash + ")";
      cx.fillRect(0, 0, ${OVERLAY.w}, ${OVERLAY.h});
    }
    out.push(cv.toDataURL("image/png").slice(22));
  }
  return out;
};
</script></body></html>`;
}

/**
 * Draws the weather for the first `end` seconds of a story into `out` (a
 * .mkv, FFV1 with alpha). `dir` is the story's folder, for its paintings.
 * Reports progress through `say`.
 * @param {{ scenes: OverlayScene[], lightning?: number[], narration: { seconds: number } }} story
 * @param {string} dir @param {number} end @param {string} out @param {(text: string) => void} say
 */
export async function renderOverlay(story, dir, end, out, say) {
  // Playwright comes with the cloud container, not with this app.
  const { chromium } = createRequire(import.meta.url)("playwright");
  const browser = await chromium.launch();
  const ff = spawn("ffmpeg", ["-hide_banner", "-loglevel", "error", "-y", "-f", "image2pipe", "-framerate", String(FPS), "-c:v", "png", "-i", "-", "-c:v", "ffv1", "-pix_fmt", "bgra", out], { stdio: ["pipe", "inherit", "inherit"] });
  const done = new Promise((resolve, reject) => ff.on("close", (code) => (code === 0 ? resolve(undefined) : reject(new Error(`ffmpeg failed drawing the weather (${code})`)))));
  try {
    const tab = await browser.newPage();
    await tab.setContent(page());
    const total = Math.ceil(end * FPS);
    const scenes = story.scenes.map((s, i) => {
      const { t, fx, cut, cam, move, areas, light } = s;
      const sceneEnd = story.scenes[i + 1]?.t ?? story.narration.seconds;
      return { t, fx, ...(cut ? { cut } : {}), ...(lively(s) ? { cam, end: sceneEnd, ...(move ? { move } : {}), ...(areas ? { areas } : {}), ...(light ? { light } : {}) } : {}) };
    });
    const pictures = story.scenes.flatMap((s, i) => (lively(s) ? [[i, `data:image/jpeg;base64,${readFileSync(`${dir}img/${s.img}`).toString("base64")}`]] : []));
    await tab.evaluate(`window.loadImages(${JSON.stringify(pictures)})`);
    const started = Date.now();
    const BATCH = 30;
    for (let f = 0; f < total; f += BATCH) {
      const call = `window.frames(${JSON.stringify(scenes)}, ${JSON.stringify(story.lightning ?? [])}, ${f}, ${Math.min(BATCH, total - f)}, ${FPS})`;
      const pngs = /** @type {string[]} */ (await tab.evaluate(call));
      for (const b of pngs) if (!ff.stdin.write(Buffer.from(b, "base64"))) await new Promise((r) => ff.stdin.once("drain", r));
      if (f % (BATCH * 20) === 0 && f) say(`  weather: ${Math.round(f / FPS)} of ${Math.round(end)} s (${((Date.now() - started) / 1000).toFixed(0)} s so far)`);
    }
  } finally {
    ff.stdin.end();
    await browser.close();
  }
  await done;
}
