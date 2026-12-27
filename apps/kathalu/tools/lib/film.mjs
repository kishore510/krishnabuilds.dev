// @ts-check
// A story's shots (story.json `shots`) as film: every frame of the picture,
// drawn in headless Chromium with the page's own camera, fades, weather and
// moving areas (src/motion.js, src/fx.js, src/life.js), so the YouTube video
// and the site follow the same numbers. Each shot becomes its own file, a
// few drawn side by side, and is kept: change one shot and only that one is
// drawn again. tools/story.mjs joins them and adds the sound.

import { spawn } from "node:child_process";
import { createHash } from "node:crypto";
import { existsSync, mkdirSync, readdirSync, readFileSync, renameSync, rmSync } from "node:fs";
import { createRequire } from "node:module";
import { availableParallelism } from "node:os";

import { FPS, INTRO, MOTION } from "./video.mjs";

const read = (/** @type {string} */ f) => readFileSync(new URL(`../../src/${f}`, import.meta.url), "utf8");
const W = 1920;
const H = 1080;

/** @typedef {import("../../scripts/story.mjs").Shot} Shot */
/** @typedef {{ shots: Shot[], end: number, lead: number, lightning: number[], art: (img: string) => string, clip: (name: string) => string[] }} Film `end` in seconds of the story, `lead` the opening before it, `art` a picture's path, `clip` a moving shot's frames at FPS */

/** The page that draws the frames. */
function page() {
  return `<!doctype html><body style="margin:0"><canvas id="c" width="${W}" height="${H}"></canvas>
<script>${read("motion.js")}</script><script>${read("fx.js")}</script><script>${read("life.js")}</script>
<script>
// A small seeded random (Park and Miller), so the same shot draws the same.
let seed = 1;
const rand = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
const out = document.getElementById("c");
const ox = out.getContext("2d", { alpha: false });
ox.imageSmoothingQuality = "high";
// The weather is drawn at the size of a desktop story page, at twice the pixels.
const wc = new OffscreenCanvas(${W}, ${H});
const cx = wc.getContext("2d");
cx.setTransform(2, 0, 0, 2, 0, 0);
const FX = window.kathaluFx(rand);
const LIFE = window.kathaluLife();
const KM = window.kathaluMotion;
const IM = {};
FX.size(${W / 2}, ${H / 2});
window.load = async (name, src) => {
  const im = new Image();
  im.src = src;
  await im.decode();
  IM[name] = im;
};
window.drop = () => { for (const k in IM) delete IM[k]; };
let cur = -1;
const put = (im, cam) => {
  const w = ${W} * cam[0], h = ${H} * cam[0];
  ox.drawImage(im, ${W / 2} + (cam[1] * ${W}) / 100 - w / 2, ${H / 2} + (cam[2] * ${H}) / 100 - h / 2, w, h);
};
window.frames = (F, i, from, n) => {
  const { S, end, lead, bolts } = F;
  const list = [];
  for (let f = from; f < from + n; f++) {
    // A cut lands on the nearest frame, so an edge frame can fall just outside its shot: keep it in.
    const t = Math.max(i ? S[i].t : -lead, Math.min(f / ${FPS} - lead, S[i + 1] ? S[i + 1].t - 1e-3 : end));
    const L = KM.look(S, t);
    const s = S[L.i];
    const stop = S[L.i + 1] ? S[L.i + 1].t : end;
    const cam = KM.camAt(s, stop, t, true);
    ox.globalAlpha = 1;
    ox.fillStyle = "#000";
    ox.fillRect(0, 0, ${W}, ${H});
    if (L.prev >= 0) put(IM[S[L.prev].img], KM.camAt(S[L.prev], s.t, s.t, true));
    ox.globalAlpha = L.op;
    if (s.clip && s.frames) {
      // A moving shot plays from its start and holds its last frame; the first one starts with the film, the opening included.
      const k = Math.min(s.frames - 1, Math.max(0, Math.floor((t - (L.i ? s.t : -lead)) * ${FPS} + 1e-4)));
      ox.drawImage(IM["clip" + k], 0, 0, ${W}, ${H});
    } else {
      put(IM[s.img], cam);
      if (cur !== L.i) {
        cur = L.i;
        seed = 1000 + cur * 77;
        FX.spawn(s.fx);
      }
      FX.draw(cx, s.fx, t, ${60 / FPS});
      if (s.areas || s.light) LIFE.draw(cx, ${W / 2}, ${H / 2}, s, IM[s.img], cam, t, Math.min(1, Math.max(0, (t - s.t) / (stop - s.t))), "fill", KM.flashAt);
      ox.globalAlpha = L.fx;
      ox.drawImage(wc, 0, 0);
    }
    ox.globalAlpha = 1;
    const flash = KM.flashAt(bolts, t);
    if (flash > 0) {
      ox.fillStyle = "rgba(255,255,255," + flash + ")";
      ox.fillRect(0, 0, ${W}, ${H});
    }
    const dark = lead ? 1 - f / ${FPS} / ${INTRO.fadeIn} : 0;
    if (dark > 0) {
      ox.fillStyle = "rgba(0,0,0," + dark + ")";
      ox.fillRect(0, 0, ${W}, ${H});
    }
    list.push(out.toDataURL("image/jpeg", 0.95).slice(23));
  }
  return list;
};
</script></body>`;
}

/** The frames each shot has, so the cuts land on their times without drift. @param {{ shots: { t: number }[], end: number, lead: number }} film */
export function shotFrames(film) {
  const at = (/** @type {number} */ t) => Math.round((t + film.lead) * FPS);
  return film.shots.map((s, i) => ({ from: i ? at(s.t) : 0, to: at(film.shots[i + 1]?.t ?? film.end) }));
}

/** What the page needs for shot i: the shots with the clips' lengths, and the pictures to load. @param {Film} film @param {number} i */
function needs(film, i) {
  const s = film.shots[i];
  const frames = s.clip ? film.clip(s.clip) : [];
  const pics = [s.img, ...(i && !s.cut ? [film.shots[i - 1].img] : [])];
  return { frames, pics: [...new Set(pics)].map((img) => ({ name: img, path: film.art(img) })) };
}

/** A short hash of all a shot's frames depend on, for the file it is kept in. @param {Film} film @param {number} i @param {string} code */
function shotKey(film, i, code) {
  const { frames, pics } = needs(film, i);
  const h = createHash("sha256").update(code);
  h.update(JSON.stringify([i, film.shots.slice(Math.max(0, i - 1), i + 2), film.end, film.lead, film.lightning]));
  for (const p of [...pics.map((x) => x.path), ...frames]) h.update(readFileSync(p));
  return h.digest("hex").slice(0, 16);
}

/**
 * Runs `each` over the shots in `todo`, a few browsers side by side, with
 * its frames ready to be asked for.
 * @param {Film} film @param {number[]} todo
 * @param {(i: number, draw: (from: number, n: number) => Promise<Buffer[]>) => Promise<void>} each
 */
async function withPages(film, todo, each) {
  // Playwright comes with the cloud container, not with this app.
  const { chromium } = createRequire(import.meta.url)("playwright");
  const queue = [...todo];
  const url = (/** @type {string} */ path) => `data:image/${path.endsWith(".png") ? "png" : "jpeg"};base64,${readFileSync(path).toString("base64")}`;
  const worker = async () => {
    const browser = await chromium.launch();
    try {
      const tab = await browser.newPage();
      await tab.setContent(page());
      for (let i; (i = queue.shift()) !== undefined; ) {
        const { frames, pics } = needs(film, i);
        await tab.evaluate("window.drop()");
        for (const p of pics) await tab.evaluate(`window.load(${JSON.stringify(p.name)}, ${JSON.stringify(url(p.path))})`);
        for (const [k, f] of frames.entries()) await tab.evaluate(`window.load("clip${k}", ${JSON.stringify(url(f))})`);
        const S = film.shots.map((s, k) => (k === i && frames.length ? { ...s, frames: frames.length } : s));
        const F = JSON.stringify({ S, end: film.end, lead: film.lead, bolts: film.lightning });
        await tab.evaluate("cur = -1");
        await each(i, async (from, n) => /** @type {string[]} */ (await tab.evaluate(`window.frames(${F}, ${i}, ${from}, ${n})`)).map((b) => Buffer.from(b, "base64")));
      }
    } catch (e) {
      queue.length = 0;
      throw e;
    } finally {
      await browser.close();
    }
  };
  const n = Math.max(1, Math.min(4, availableParallelism(), todo.length));
  const done = await Promise.allSettled(Array.from({ length: n }, worker));
  for (const d of done) if (d.status === "rejected") throw d.reason;
}

/**
 * Draws the film's shots into `dir`, one .mkv each, and gives their paths in
 * order. A shot already there is used again; files of older cuts are cleared.
 * @param {Film} film @param {string} dir @param {(text: string) => void} say
 */
export async function drawShots(film, dir, say) {
  mkdirSync(dir, { recursive: true });
  const code = page();
  const span = shotFrames(film);
  const files = film.shots.map((_, i) => `${dir}${shotKey(film, i, code)}.mkv`);
  // The longest first, so the browsers finish together.
  const todo = files.flatMap((f, i) => (existsSync(f) ? [] : [i])).sort((a, b) => span[b].to - span[b].from - (span[a].to - span[a].from));
  const total = todo.reduce((n, i) => n + span[i].to - span[i].from, 0);
  say(todo.length ? `Drawing ${todo.length} of ${files.length} shots (${Math.round(total / FPS)} s of film; the rest are already drawn)…` : `All ${files.length} shots are already drawn.`);
  const t0 = Date.now();
  let done = 0;
  let told = 0;
  await withPages(film, todo, async (i, draw) => {
    const part = `${files[i]}.part.mkv`;
    const ff = spawn("ffmpeg", ["-hide_banner", "-loglevel", "error", "-y", "-f", "image2pipe", "-framerate", String(FPS), "-c:v", "mjpeg", "-i", "-", "-vf", "scale=out_range=tv:out_color_matrix=bt709,format=yuv420p", "-c:v", "libx264", "-preset", "ultrafast", "-crf", "12", "-threads", "1", part], { stdio: ["pipe", "inherit", "inherit"] });
    const closed = new Promise((ok, no) => ff.on("close", (c) => (c === 0 ? ok(undefined) : no(new Error(`ffmpeg failed drawing shot ${i + 1} (${c})`)))));
    // A dead ffmpeg is reported by `closed`, not by the broken pipe.
    ff.stdin.on("error", () => {});
    const BATCH = 15;
    for (let f = span[i].from; f < span[i].to; f += BATCH) {
      for (const jpg of await draw(f, Math.min(BATCH, span[i].to - f)))
        if (!ff.stdin.write(jpg)) await Promise.race([new Promise((r) => ff.stdin.once("drain", r)), closed]);
    }
    ff.stdin.end();
    await closed;
    renameSync(part, files[i]);
    done += span[i].to - span[i].from;
    if (done / total >= told + 0.1) {
      told = Math.floor((done / total) * 10) / 10;
      say(`  ${Math.round(told * 100)}% (${((Date.now() - t0) / 1000).toFixed(0)} s so far)`);
    }
  });
  const keep = new Set(files);
  for (const f of readdirSync(dir)) if (/^[0-9a-f]{16}\.mkv/.test(f) && !keep.has(`${dir}${f}`)) rmSync(`${dir}${f}`);
  return files;
}

/** Each shot's first and last full frame, as JPEGs, to look through the cut before it is drawn. @param {Film} film */
export async function shotStills(film) {
  const span = shotFrames(film);
  /** @type {Buffer[][]} */
  const stills = [];
  await withPages(film, film.shots.map((_, i) => i), async (i, draw) => {
    // Past the fade in, and before a fade out.
    const { from, to } = span[i];
    const pad = Math.min(Math.round(MOTION.FADE.in * FPS), (to - from) >> 2);
    stills[i] = [...(await draw(from + pad, 1)), ...(await draw(to - 1 - pad, 1))];
  });
  return stills;
}
