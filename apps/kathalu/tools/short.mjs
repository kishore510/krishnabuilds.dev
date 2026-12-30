// @ts-check
// Full-screen YouTube Shorts (1080x1920) cut from a finished story: its own
// narration and pictures, no Gemini, no cost.
//
//   pnpm short cues <story>          the story's lines and times, to choose cuts from
//   pnpm short make <short>          shorts/<short>.json -> $KATHALU_WORK/shorts/<short>.mp4
//   pnpm short upload <short>        shows what would be sent
//   pnpm short upload <short> --go   uploads it, private (only on the owner's yes)
//
// The format of shorts/<short>.json is in docs/kathalu/making-a-story.md, "Shorts".
import { execFileSync, spawn } from "node:child_process";
import { existsSync, mkdirSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { createRequire } from "node:module";
import { homedir } from "node:os";
import { fileURLToPath } from "node:url";
import { accessToken, privacyFor, tagsLength, uploadVideo } from "./lib/youtube.mjs";

const APP = fileURLToPath(new URL("../", import.meta.url));
const require = createRequire(import.meta.url);
const FPS = 30;

/**
 * @typedef {[number, number, number]} Frame zoom, then the point of the picture to centre on, x% and y%
 * @typedef {{ at: number, picture: string, from: Frame, to: Frame, shake?: number }} Shot
 * @typedef {{ from: number, to: number, shots: Shot[] }} Cut a stretch of the narration, in seconds
 * @typedef {{ story: string, youtube?: string, hook: string[], hookTop?: number, end: string, title: string,
 *   full: string, fullEn: string, tags: string[], hashtags: string[], cuts: Cut[] }} Short
 * @typedef {[number, number, string]} Cue
 */

/** @param {string} name @returns {Short} */
export const loadShort = (name) => JSON.parse(readFileSync(`${APP}shorts/${name}.json`, "utf8"));
/** @param {string} id @returns {{ title: string, titleEn: string, scenes: { t: number }[], cues: Cue[] }} */
const loadStory = (id) => JSON.parse(readFileSync(`${APP}stories/${id}/story.json`, "utf8"));

/** A line in pieces short enough to read at a glance. @param {string} line */
export function pieces(line) {
  /** @type {string[]} */
  const out = [];
  let now = "";
  for (const word of line.replace(/["“”]/g, "").split(" ")) {
    now = now ? `${now} ${word}` : word;
    if (now.length >= 15 || (/[.!?:,]$/.test(word) && now.length > 6)) {
      out.push(now);
      now = "";
    }
  }
  if (now && now.length < 6 && out.length) out[out.length - 1] += ` ${now}`;
  else if (now) out.push(now);
  return out;
}

/**
 * The Short's own clock: its shots, words on screen and sound cuts.
 * @param {Short} short @param {Cue[]} cues
 */
export function plan(short, cues) {
  /** @type {{ t: number, e: number, img: string, c: number[], shake: number }[]} */
  const shots = [];
  /** @type {Cue[]} */
  const captions = [];
  /** @type {{ from: number, to: number, length: number }[]} */
  const sound = [];
  let t = 0;
  short.cuts.forEach((cut, n) => {
    const length = cut.to - cut.from;
    cut.shots.forEach((s, i) =>
      shots.push({ t: t + s.at, e: t + (cut.shots[i + 1]?.at ?? length), img: s.picture, c: [...s.from, ...s.to], shake: s.shake ?? 0 }),
    );
    const inside = cues.filter(([s, e]) => s >= cut.from - 0.1 && e <= cut.to + 0.1);
    for (const [s, e, line] of inside) {
      const parts = pieces(line);
      const total = parts.join("").length;
      let done = 0;
      for (const part of parts) {
        const start = s + ((e - s) * done) / total;
        done += part.length;
        captions.push([t + start - cut.from - 0.05, t + s + ((e - s) * done) / total - cut.from, part]);
      }
    }
    // The last cut's voice stops with its last word; the end card stays in silence.
    const last = n === short.cuts.length - 1 && inside.length;
    sound.push({ from: cut.from, to: last ? Math.max(...inside.map((c) => c[1])) + 0.15 : cut.to, length });
    t += length;
  });
  // Close small gaps, so the words don't blink.
  captions.forEach((c, i) => {
    const next = captions[i + 1];
    if (next && next[0] - c[1] < 0.6) c[1] = next[0];
  });
  return { seconds: t, shots, captions, sound };
}

/** What YouTube is sent. @param {Short} short @param {string} storyTitle */
export function shortMetadata(short, storyTitle) {
  return {
    snippet: {
      title: `${short.title} | ${storyTitle} #Shorts`,
      description: [
        `${storyTitle} · ${short.fullEn}`,
        `పూర్తి కథ మా ఛానల్‌లో: https://youtu.be/${short.full}\nThe full story, "${short.fullEn}", is on our channel.`,
        "తెలుగు కథల మండపం: కుటుంబమంతా కలిసి వినే తెలుగు కథలు.\nTelugu Kathala Mandapam: Telugu stories told aloud, for the whole family.",
        "గొంతులు కంప్యూటర్‌తో చేసినవి, బొమ్మలు AI తో గీసినవి.\nThe voices are computer-made and the pictures are AI-generated.",
        `#Shorts #తెలుగుకథలు #TeluguStories ${short.hashtags.join(" ")}`,
      ].join("\n\n"),
      tags: ["Telugu stories", "Telugu kathalu", "తెలుగు కథలు", ...short.tags, "Telugu shorts", "Telugu moral stories", storyTitle, short.fullEn, "Telugu Kathala Mandapam", "తెలుగు కథల మండపం"],
      categoryId: "24",
      defaultLanguage: "te",
      defaultAudioLanguage: "te",
    },
    status: { privacyStatus: privacyFor("private"), selfDeclaredMadeForKids: false, containsSyntheticMedia: false, embeddable: true, license: "youtube" },
  };
}

/** What is wrong with a Short, in words. @param {Short} short */
export function problems(short) {
  const out = [];
  const { seconds, captions } = plan(short, loadStory(short.story).cues);
  if (seconds > 59) out.push(`${seconds.toFixed(1)} s is too long: keep it under a minute`);
  if (!captions.length) out.push("no spoken line falls inside its cuts");
  for (const s of short.cuts.flatMap((c) => c.shots)) {
    if (!existsSync(picture(short, s.picture))) out.push(`no picture ${s.picture} in stories/${short.story}/img`);
    if (s.from[0] < 1 || s.to[0] < 1) out.push(`${s.picture}: a zoom under 1 leaves empty edges`);
  }
  const { title, tags } = shortMetadata(short, short.end).snippet;
  if ([...title].length > 100) out.push(`the title is ${[...title].length} characters; YouTube takes 100`);
  if (tagsLength(tags) > 500) out.push("the search words are over YouTube's 500 characters");
  return out;
}

/** @param {Short} short @param {string} name */
const picture = (short, name) => `${APP}stories/${short.story}/img/${name}.jpg`;

/** The page that draws every frame. @param {Short} short */
function page(short) {
  /** @param {string} pkg @param {string} file */
  const font = (pkg, file) => `data:font/woff;base64,${readFileSync(require.resolve(`@fontsource/${pkg}/files/${file}`)).toString("base64")}`;
  const top = short.hookTop ?? 190;
  return `<style>
@font-face{font-family:T;src:url(${font("noto-sans-telugu", "noto-sans-telugu-telugu-700-normal.woff")});unicode-range:U+0C00-0C7F,U+200C-200D}
@font-face{font-family:L;src:url(${font("alegreya-sans", "alegreya-sans-latin-700-normal.woff")})}
</style><canvas id="c" width="1080" height="1920"></canvas><script>
const canvas = document.getElementById("c"), x = canvas.getContext("2d", { alpha: false }), pictures = {};
x.imageSmoothingQuality = "high";
window.load = async (all) => {
  await document.fonts.load("80px T", "తెలుగు");
  await document.fonts.load("80px L", "Abc.");
  for (const k in all) { const i = new Image(); i.src = all[k]; await i.decode(); pictures[k] = i; }
};
function text(lines, y, size, fill, scale = 1, max = 960) {
  x.font = size + "px T, L";
  const out = [];
  for (const line of lines) {
    let now = "";
    for (const word of line.split(" ")) {
      if (now && x.measureText(now + " " + word).width > max) { out.push(now); now = word; } else now = now ? now + " " + word : word;
    }
    out.push(now);
  }
  x.save(); x.translate(540, y); x.scale(scale, scale); x.textAlign = "center"; x.lineJoin = "round";
  out.forEach((line, i) => {
    const at = (i - (out.length - 1) / 2) * size * 1.45;
    x.lineWidth = size * .26; x.strokeStyle = "#1c0603"; x.strokeText(line, 0, at); x.fillStyle = fill; x.fillText(line, 0, at);
  });
  x.restore();
}
function card(left, y, w, h, r) {
  x.fillStyle = "#b8231a"; x.beginPath(); x.roundRect(left, y, w, h, r); x.fill();
  x.lineWidth = 7; x.strokeStyle = "#f3b52f"; x.stroke();
}
function frame(t, shots, captions, seconds) {
  let s = shots[0];
  for (const q of shots) if (t >= q.t - 1e-6) s = q;
  const p = (t - s.t) / (s.e - s.t), ease = 1 - (1 - p) ** 2, c = [0, 1, 2].map((i) => s.c[i] + (s.c[i + 3] - s.c[i]) * ease);
  const im = pictures[s.img], punch = 1 + .05 * Math.max(0, 1 - (t - s.t) / .18);
  const h = 1920 * c[0] * punch, w = h * im.width / im.height;
  let left = 540 - c[1] / 100 * w, up = 960 - c[2] / 100 * h;
  if (s.shake) { const a = s.shake === 1 ? 9 : 4; up -= Math.abs(Math.sin(t * 15)) * a; left += Math.sin(t * 7.5) * a * .4; }
  x.drawImage(im, Math.min(0, Math.max(1080 - w, left)), Math.min(0, Math.max(1920 - h, up)), w, h);
  const g = x.createLinearGradient(0, 1000, 0, 1920);
  g.addColorStop(0, "rgba(20,5,0,0)"); g.addColorStop(.5, "rgba(20,5,0,.5)"); g.addColorStop(1, "rgba(20,5,0,.6)");
  x.fillStyle = g; x.fillRect(0, 1000, 1080, 920);
  if (t < 5) {
    x.globalAlpha = Math.min(1, (5 - t) / .3);
    card(50, ${top}, 980, 270, 36); text(${JSON.stringify(short.hook)}, ${top + 141}, 66, "#fff6e0", 1, 940);
    x.globalAlpha = 1;
  }
  if (t > seconds - 2) {
    x.globalAlpha = Math.min(1, (t - seconds + 2) / .25);
    card(90, 1140, 900, 330, 40); text([${JSON.stringify(short.end)}], 1255, 96, "#ffd35a"); text(["పూర్తి కథ మా ఛానల్‌లో"], 1395, 64, "#fff6e0");
    x.globalAlpha = 1;
  } else for (const [a, b, words] of captions) if (t >= a && t < b) text([words], 1300, 94, "#fff", .9 + .1 * Math.min(1, (t - a) / .1));
}
window.draw = (shots, captions, seconds, first, count) => Array.from({ length: count }, (_, i) => {
  frame((first + i) / ${FPS}, shots, captions, seconds);
  return canvas.toDataURL("image/jpeg", .95).slice(23);
});
</script>`;
}

/** @param {string} name */
async function make(name) {
  const short = loadShort(name);
  const wrong = problems(short);
  if (wrong.length) throw new Error(`shorts/${name}.json:\n- ${wrong.join("\n- ")}`);
  const { seconds, shots, captions, sound } = plan(short, loadStory(short.story).cues);
  const sharp = (await import("sharp")).default;
  /** @type {Record<string, string>} */
  const pictures = {};
  for (const { img } of shots) {
    pictures[img] ??= `data:image/jpeg;base64,${(await sharp(picture(short, img)).resize({ height: 2400, kernel: "lanczos3" }).sharpen({ sigma: 1.6, m1: 0.6, m2: 2 }).jpeg({ quality: 94 }).toBuffer()).toString("base64")}`;
  }
  const dir = outDir();
  const frames = Math.round(seconds * FPS);
  const { chromium } = createRequire(import.meta.url)("playwright");
  const html = page(short);
  // Three browsers draw a third each.
  const parts = await Promise.all(
    [0, 1, 2].map(async (k) => {
      const file = `${dir}${name}-${k}.mkv`;
      const browser = await chromium.launch();
      try {
        const tab = await browser.newPage();
        await tab.setContent(html);
        await tab.evaluate(`load(${JSON.stringify(pictures)})`);
        const ff = spawn("ffmpeg", ["-v", "error", "-y", "-f", "image2pipe", "-framerate", String(FPS), "-c:v", "mjpeg", "-i", "-", "-vf", "scale=out_range=tv:out_color_matrix=bt709,format=yuv420p", "-c:v", "libx264", "-preset", "ultrafast", "-crf", "10", "-threads", "1", file], { stdio: ["pipe", "inherit", "inherit"] });
        const closed = new Promise((done, fail) => ff.on("error", fail).on("close", (code) => (code ? fail(new Error(`ffmpeg stopped (${code})`)) : done(null))));
        const end = Math.round((frames * (k + 1)) / 3);
        for (let f = Math.round((frames * k) / 3); f < end; f += 10) {
          const drawn = /** @type {string[]} */ (await tab.evaluate(`draw(${JSON.stringify(shots)}, ${JSON.stringify(captions)}, ${seconds}, ${f}, ${Math.min(10, end - f)})`));
          for (const jpeg of drawn) if (!ff.stdin.write(Buffer.from(jpeg, "base64"))) await new Promise((r) => ff.stdin.once("drain", r));
        }
        ff.stdin.end();
        await closed;
      } finally {
        await browser.close();
      }
      return file;
    }),
  );
  const list = `${dir}${name}.txt`;
  writeFileSync(list, parts.map((p) => `file '${p}'\n`).join(""));
  const audio = [
    ...sound.map((s, i) => `[0:a]atrim=${s.from}:${s.to},asetpts=PTS-STARTPTS,afade=t=in:d=0.03,afade=t=out:st=${(s.to - s.from - 0.05).toFixed(3)}:d=0.05,apad,atrim=0:${s.length.toFixed(3)}[a${i}]`),
    `${sound.map((_, i) => `[a${i}]`).join("")}concat=n=${sound.length}:v=0:a=1,loudnorm=I=-14:TP=-1.5,aresample=44100[a]`,
  ].join(";");
  const out = `${dir}${name}.mp4`;
  execFileSync("ffmpeg", ["-v", "error", "-y", "-i", `${APP}stories/${short.story}/narration.mp3`, "-f", "concat", "-safe", "0", "-i", list, "-filter_complex", audio, "-map", "1:v", "-map", "[a]", "-c:v", "libx264", "-preset", "veryfast", "-crf", "18", "-c:a", "aac", "-b:a", "160k", "-movflags", "+faststart", "-t", String(seconds), out]);
  for (const f of [...parts, list]) rmSync(f);
  console.log(`${out} (${seconds.toFixed(1)} s)\nLook at frames of it: faces whole, the banner off the key picture. Then the owner listens.`);
}

function outDir() {
  const dir = `${process.env.KATHALU_WORK ?? `${homedir()}/kathalu-work`}/shorts/`;
  mkdirSync(dir, { recursive: true });
  return dir;
}

/** @param {string} name @param {boolean} go */
async function upload(name, go) {
  const short = loadShort(name);
  if (short.youtube) throw new Error(`${name} is already on YouTube: https://youtu.be/${short.youtube}`);
  const wrong = problems(short);
  if (wrong.length) throw new Error(wrong.join("\n"));
  const meta = shortMetadata(short, short.end);
  const file = `${outDir()}${name}.mp4`;
  console.log(`${meta.snippet.title}\n\n${meta.snippet.description}\n\nSearch words: ${meta.snippet.tags.join(", ")}\nPrivacy: ${meta.status.privacyStatus}. Free; about 1,600 of the day's 10,000 API units.\nFile: ${file}${existsSync(file) ? "" : " (not made yet)"}`);
  if (!go) return console.log(`\nNothing sent. On the owner's yes: pnpm short upload ${name} --go`);
  if (!existsSync(file)) throw new Error(`Make it first: pnpm short make ${name}`);
  const id = await uploadVideo((await accessToken()).token, file, meta);
  const path = `${APP}shorts/${name}.json`;
  writeFileSync(path, readFileSync(path, "utf8").replace(/("story": "[^"]*",)/, `$1\n  "youtube": "${id}",`));
  console.log(`https://youtu.be/${id} (private). Its id is now in shorts/${name}.json: commit it, so it isn't sent twice.`);
}

/** @param {string} id */
function cues(id) {
  const story = loadStory(id);
  story.scenes.forEach((s, i) => {
    console.log(`[scene ${i + 1}]`);
    const end = story.scenes[i + 1]?.t ?? Infinity;
    for (const [a, b, line] of story.cues) if (a >= s.t - 0.2 && a < end - 0.2) console.log(`  ${a} to ${b}  ${line}`);
  });
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const [command, name, ...rest] = process.argv.slice(2);
  try {
    if (command === "make" && name) await make(name);
    else if (command === "upload" && name) await upload(name, rest.includes("--go"));
    else if (command === "cues" && name) cues(name);
    else throw new Error("pnpm short cues <story> | make <short> | upload <short> [--go]");
  } catch (e) {
    console.error(e instanceof Error ? e.message : e);
    process.exit(1);
  }
}
