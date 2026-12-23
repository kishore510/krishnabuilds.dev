// How tools/assets/end-screen.mp4, the channel's 7-second end screen, is made
// (the owner's call, 2026-12-20; the bright card, to match the channel's new
// logo and banner, 2026-12-23): the still card (end-screen.jpg: the painting in
// channel/end-screen-background.jpg with the frames and words on it) with its
// palms, trees and marigolds swaying, drawn by the site's own src/life.js (the
// same leaves as in a story's scenes), and the soft veena outro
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

// The palms, the trees and the marigolds (x% y% w% h% of the card), clear of
// the frames, the words and everyone's faces.
export const END_LIFE = {
  areas: [
    [2.2, 14.5, 9.2, 17],
    [12.2, 29, 8, 16],
    [91.8, 21, 8.2, 20],
    [0, 82, 6, 13],
    [95, 83, 5, 12],
  ].map((box) => ({ kind: "leaves", box, amp: 1.8 })),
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
