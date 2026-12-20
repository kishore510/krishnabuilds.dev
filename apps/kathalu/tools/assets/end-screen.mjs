// How tools/assets/end-screen.mp4, the channel's 7-second end screen, is made
// (the owner's call, 2026-12-20): the still card (end-screen.jpg) with its six
// oil lamps flickering and glowing, drawn by the site's own src/life.js (the
// same flames as in a story's scenes), and the soft veena outro
// (end-veena.mp3, from veena.py) under it. The "Next story" frame and the
// Subscribe circle stay still, so YouTube's end screen elements sit on them.
// Not run by the build or by `pnpm story video`, which only uses the MP4;
// run it again after changing the card or the sound:
//     node tools/assets/end-screen.mjs
import { copyFileSync, mkdirSync, mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { execFileSync } from "node:child_process";
import { renderOverlay } from "../lib/overlay.mjs";

const here = new URL(".", import.meta.url).pathname;
const SECONDS = 7;
// The outro sits well under the story's voice (the owner's call, 2026-12-20: softer).
const VOLUME = 0.45;

// The six lamp flames (x% y% w% h% of the card), moving more than a story's
// flames (amp), and the light round them.
export const END_LIFE = {
  // Each box reaches well above its flame, so the flame has room to leap.
  areas: [
    [7.55, 79.5, 1.4, 7.0],
    [17.1, 82.0, 1.3, 6.4],
    [22.2, 83.8, 1.2, 5.3],
    [76.6, 84.0, 1.2, 5.1],
    [81.5, 82.4, 1.2, 5.8],
    [90.7, 77.8, 1.6, 8.8],
  ].map((box) => ({ kind: "flame", box, amp: 2.6 })),
  // A small flickering glow round each flame, and a warm breath over each
  // group of lamps.
  light: [
    ...[
      [8.4, 84.5, 0.07],
      [17.8, 87, 0.05],
      [22.8, 88, 0.045],
      [77.2, 88, 0.045],
      [82.1, 87, 0.05],
      [91.5, 84.5, 0.07],
    ].map(([x, y, r]) => ({ kind: "glow", at: [x, y], r, flicker: 1.6 })),
    { kind: "glow", at: [14, 88] },
    { kind: "glow", at: [86, 88] },
  ],
};

const work = mkdtempSync(join(tmpdir(), "end-screen-"));
try {
  mkdirSync(join(work, "img"));
  copyFileSync(join(here, "end-screen.jpg"), join(work, "img", "end-screen.jpg"));
  const story = {
    scenes: [{ t: 0, fx: "none", img: "end-screen.jpg", cam: [1, 0, 0, 1, 0, 0], ...END_LIFE }],
    narration: { seconds: SECONDS },
  };
  const life = join(work, "life.mkv");
  await renderOverlay(story, `${work}/`, SECONDS, life, (t) => console.log(t));
  execFileSync("ffmpeg", ["-hide_banner", "-loglevel", "error", "-y", "-loop", "1", "-framerate", "30", "-t", String(SECONDS), "-i", join(here, "end-screen.jpg"), "-i", life, "-i", join(here, "end-veena.mp3"), "-filter_complex", "[0:v]format=yuv420p[c];[c][1:v]overlay=0:0,format=yuv420p[v]", "-map", "[v]", "-map", "2:a", "-af", `volume=${VOLUME}`, "-c:v", "libx264", "-preset", "slow", "-crf", "20", "-c:a", "aac", "-b:a", "128k", "-ar", "44100", "-t", String(SECONDS), "-movflags", "+faststart", join(here, "end-screen.mp4")], { stdio: "inherit" });
  console.log(`Written ${join(here, "end-screen.mp4")}`);
} finally {
  rmSync(work, { recursive: true, force: true });
}
