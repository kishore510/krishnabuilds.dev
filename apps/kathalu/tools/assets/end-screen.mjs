// How tools/assets/end-screen.mp4, the channel's 7-second end screen, is made
// (the owner's call, 2026-12-20; bright, to match the channel's new logo and
// banner, 2026-12-23): the painting in channel/end-screen-background.jpg with
// a breeze in its palms and marigolds, Seenu waving goodbye and marigold
// petals falling, then the frames and words on top, and the soft veena outro
// (end-veena.mp3, from veena.py) under it. The "Next story" frame and the
// Subscribe circle stay still, so YouTube's end screen elements sit on them;
// only their labels breathe a little. Drawn frame by frame in headless
// Chromium (a few seconds), which also writes the still, end-screen.jpg.
// Not run by the build or by `pnpm story video`, which only uses the MP4;
// run it again after changing the card or the sound:
//     node tools/assets/end-screen.mjs
import { spawn } from "node:child_process";
import { once } from "node:events";
import { readFileSync, writeFileSync } from "node:fs";
import { createRequire } from "node:module";
import { join } from "node:path";

const { chromium } = createRequire(import.meta.url)("playwright");
const here = new URL(".", import.meta.url).pathname;
const SECONDS = 7;
const FPS = 30;
const PAGES = 4;
// The outro sits well under the story's voice (the owner's call, 2026-12-20: softer).
const VOLUME = 0.45;

const uri = (/** @type {string} */ path, /** @type {string} */ mime) => `data:${mime};base64,${readFileSync(path).toString("base64")}`;
const font = (/** @type {string} */ f) => uri(new URL(`../../node_modules/@fontsource/${f}`, import.meta.url).pathname, "font/woff");

// What sways: `x` is where the bend starts, is full, stops being full and ends
// (card pixels), and `y` the top and the foot, which holds still. The picture
// is stretched between them, never laid over itself, so nothing shows double.
// Clear of the words and everyone's faces; the last is Seenu's raised hand.
const SWAY = [
  { x: [0, 60, 370, 420], y: [60, 530], amp: 20, hz: 0.32, at: 0 },
  { x: [1690, 1750, 1880, 1920], y: [130, 560], amp: 14, hz: 0.27, at: 2.2 },
  { x: [0, 20, 90, 120], y: [860, 1070], amp: 13, hz: 0.42, at: 0.6 },
  { x: [1820, 1845, 1900, 1920], y: [885, 1070], amp: 11, hz: 0.45, at: 2.9 },
  { x: [1814, 1832, 1894, 1920], y: [680, 885], amp: 23, hz: 1, at: 0 },
];

const html = `<!doctype html><meta charset="utf-8"><style>
@font-face{font-family:E;font-weight:700;src:url(${font("alegreya-sans/files/alegreya-sans-latin-700-normal.woff")});unicode-range:U+20-7E,U+B7}
@font-face{font-family:T;font-weight:700;src:url(${font("noto-sans-telugu/files/noto-sans-telugu-telugu-700-normal.woff")})}
*{margin:0;box-sizing:border-box}
body{width:1920px;height:1080px;font:700 42px E,T;overflow:hidden}
body>*{position:absolute}
.title{left:0;right:0;top:14px;text-align:center;font-size:112px;line-height:170px;color:#b8231a;-webkit-text-stroke:20px #fff6dc;paint-order:stroke fill;filter:drop-shadow(0 5px 0 rgba(90,20,10,.5))}
.frame{background:#fff6dc;border:16px solid #b8231a;box-shadow:0 0 0 6px #f3b52f,0 12px 0 6px rgba(60,15,5,.25)}
.tag{background:#b8231a;color:#fff6dc;border:5px solid #f3b52f;border-radius:40px;display:flex;align-items:center;justify-content:center;white-space:pre;box-shadow:0 5px 0 rgba(60,15,5,.35)}
</style>
<canvas id="c" width="1920" height="1080" style="left:0;top:0"></canvas>
<div class="title">తెలుగు కథల మండపం</div>
<div class="frame" style="left:400px;top:246px;width:840px;height:482px;border-radius:30px"></div>
<div class="tag" id="next" style="left:570px;top:206px;width:500px;height:78px">తదుపరి కథ · Next Story</div>
<div class="frame" style="left:1340px;top:232px;width:376px;height:376px;border-radius:50%"></div>
<div class="tag" id="sub" style="left:1298px;top:206px;width:460px;height:78px">సబ్‌స్క్రైబ్ · Subscribe</div>
<div class="tag" style="left:680px;top:984px;width:560px;height:66px;font-size:38px">kathalu.krishnabuilds.dev</div>
<script>
const SWAY = ${JSON.stringify(SWAY)};
const cx = document.getElementById("c").getContext("2d");
const bg = new Image();
window.ready = Promise.all([new Promise((ok) => { bg.onload = ok; bg.src = "${uri(join(here, "channel/end-screen-background.jpg"), "image/jpeg")}"; }), document.fonts.load("700 42px E"), document.fonts.load("700 42px T", "తె")]);
let seed = 20261223;
const rand = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
// Petals fall only between the characters, never across a face.
const lane = (r) => (r < 0.72 ? 455 + (r / 0.72) * 830 : r < 0.86 ? (r - 0.72) * 300 : 1885 + (r - 0.86) * 200);
const PETALS = Array.from({ length: 34 }, () => ({ x: lane(rand()), y: rand() * 1200, v: 70 + rand() * 80, r: 9 + rand() * 8, a: rand() * 6.3, w: 0.8 + rand() * 1.4, c: ["#ff9a1f", "#ffb52e", "#f97316", "#ffd34d"][Math.floor(rand() * 4)] }));
function sway({ x: [x0, x1, x2, x3], y: [top, foot], amp, hz, at }, t) {
  const wind = amp * (Math.sin(6.283 * hz * t + at) + 0.2 * Math.sin(6.283 * hz * 2.3 * t + at));
  for (let y = top; y < foot; y++) {
    const f = (foot - y) / (foot - top);
    const d = wind * f ** 1.3 * Math.min(1, (y - top) / 40);
    cx.drawImage(bg, x0, y, x1 - x0, 1, x0, y, x1 - x0 + d, 1);
    cx.drawImage(bg, x2, y, x3 - x2, 1, x2 + d, y, x3 - x2 - d, 1);
    cx.drawImage(bg, x1, y, x2 - x1, 1, x1 + d, y, x2 - x1, 1);
  }
}
window.frame = (t) => {
  cx.drawImage(bg, 0, 0, 1920, 1080);
  for (const s of SWAY) sway(s, t);
  for (const p of PETALS) {
    const y = ((p.y + p.v * t) % 1160) - 40;
    const turn = p.a + p.w * t;
    cx.save();
    cx.translate(p.x + 34 * Math.sin(turn), y);
    cx.rotate(turn);
    cx.scale(1, 0.35 + 0.3 * Math.abs(Math.sin(turn * 1.6)));
    cx.beginPath();
    cx.moveTo(-p.r, 0); cx.quadraticCurveTo(0, -p.r * 1.5, p.r, 0); cx.quadraticCurveTo(0, p.r * 1.5, -p.r, 0);
    cx.fillStyle = p.c; cx.strokeStyle = "rgba(150,60,10,.55)"; cx.lineWidth = 2;
    cx.fill(); cx.stroke();
    cx.restore();
  }
  const beat = (at) => 1 + 0.055 * Math.max(0, Math.sin(3.1416 * (t - at))) ** 2;
  document.getElementById("next").style.transform = "scale(" + beat(0) + ")";
  document.getElementById("sub").style.transform = "scale(" + beat(0.5) + ")";
};
</script>`;

const browser = await chromium.launch();
try {
  const pages = await Promise.all(
    Array.from({ length: PAGES }, async () => {
      const page = await browser.newPage({ viewport: { width: 1920, height: 1080 } });
      await page.setContent(html);
      await page.evaluate("window.ready.then(() => true)");
      return page;
    }),
  );
  const ff = spawn("ffmpeg", ["-hide_banner", "-loglevel", "error", "-y", "-f", "image2pipe", "-framerate", String(FPS), "-c:v", "mjpeg", "-i", "-", "-i", join(here, "end-veena.mp3"), "-map", "0:v", "-map", "1:a", "-af", `volume=${VOLUME}`, "-vf", "scale=out_range=tv,format=yuv420p", "-c:v", "libx264", "-preset", "slow", "-crf", "20", "-c:a", "aac", "-b:a", "128k", "-ar", "44100", "-t", String(SECONDS), "-movflags", "+faststart", join(here, "end-screen.mp4")], { stdio: ["pipe", "inherit", "inherit"] });
  const done = once(ff, "close");
  for (let f = 0; f < SECONDS * FPS; f += PAGES) {
    const shots = await Promise.all(
      pages.map(async (page, i) => {
        await page.evaluate(`window.frame(${(f + i) / FPS})`);
        return page.screenshot({ type: "jpeg", quality: 95 });
      }),
    );
    if (f === 0) writeFileSync(join(here, "end-screen.jpg"), shots[0]);
    for (const [i, s] of shots.entries()) if (f + i < SECONDS * FPS && !ff.stdin.write(s)) await once(ff.stdin, "drain");
  }
  ff.stdin.end();
  const [code] = await done;
  if (code) throw new Error(`ffmpeg stopped (${code})`);
  console.log(`Written ${join(here, "end-screen.mp4")}`);
} finally {
  await browser.close();
}
