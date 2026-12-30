// @ts-check
// A story as a video, from the same clock the page plays to: each scene's
// picture with its camera, the captions in Telugu with English letters under
// them, and the narration. Two cuts: the whole story at 1920x1080 for
// YouTube, and a vertical one under a minute for Shorts, with the picture in
// a turmeric frame on the vermilion page. The fades between scenes and the
// camera follow src/motion.js, as the page does; the weather is drawn by the
// page's own src/fx.js in headless Chromium (tools/lib/overlay.mjs) and laid
// over the pictures. This module only writes text (the subtitles and the
// ffmpeg filter graph); tools/story.mjs runs ffmpeg.

import { readFileSync } from "node:fs";
import { runInNewContext } from "node:vm";

export const FPS = 30;

/**
 * The page's motion numbers and functions (src/motion.js), run here so the
 * video's fades and lightning follow the same ones.
 * @type {{ FADE: { cross: number, out: number, in: number }, FLASH: { d: number, at: number[] }, outFor: (S: { t: number }[], i: number) => number, look: (S: { t: number, cut?: string }[], t: number) => { i: number, op: number, prev: number, fx: number }, camAt: (s: { t: number, cam: number[], move?: number[] }, end: number, t: number, glide?: boolean) => number[], flashAt: (bolts: number[], t: number) => number, BEAT: number, DEPTH: number, deeper: (s: { t: number, cam: number[], move?: number[] }) => { t: number, cam: number[], move?: number[] }, beatOp: (s: { beat?: { t: number, before?: boolean } }, t: number) => number }}
 */
export const MOTION = (() => {
  /** @type {{ window: Record<string, any> }} */
  const ctx = { window: {} };
  runInNewContext(readFileSync(new URL("../../src/motion.js", import.meta.url), "utf8"), ctx);
  return ctx.window.kathaluMotion;
})();
const RED = "0xb8231a";
const GOLD = "0xf3b52f";
export const SITE = "kathalu.krishnabuilds.dev";

/**
 * The channel's end screen (the owner's, 2026-12-19): a card after the
 * story on the wide cut (made by tools/assets/end-screen.mjs: since
 * 2026-12-23 the bright village card, its palms swaying, with a soft veena
 * outro under it), with a frame for "Next story" and a circle for
 * "Subscribe" that the owner fills in YouTube Studio's end screen editor.
 * YouTube shows end screen elements over the last 5 to 20 seconds of a
 * video, so it lasts long enough for them. Not on the Short: Shorts have
 * no end screens.
 */
/**
 * The channel's opening on the wide cut (the owner's, 2026-12-19): the first
 * painting fades in with the story's title as a card, while the veena
 * (`tools/assets/veena.mp3`, the sound signature, the same on every
 * episode) plays under it; the narration starts `seconds` in. Not on the
 * Short, where viewers swipe away in the first second.
 */
export const INTRO = { file: "tools/assets/veena.mp3", seconds: 1.2, volume: 0.55, fadeIn: 0.5 };

/**
 * A teaser before the opening (the owner's, 2026-12-30: the question that
 * keeps people watching comes first): a few shots of the story to come, under
 * lines cut from its own recording, then black. Kept as `teaser.json` in the
 * story's folder and only on its YouTube video, never on the site's page.
 * @typedef {{ seconds: number, lines: { at: number, from: number, to: number, te: string }[], shots: import("../../scripts/story.mjs").Shot[] }} Teaser
 */

/** What is wrong with a teaser: its words must be the story's own, already read and recorded. @param {Teaser} teaser @param {{ narration: { seconds: number }, cues: [number, number, string][] }} story */
export function teaserProblems(teaser, story) {
  const out = [];
  if (!(teaser.seconds > 0 && teaser.seconds <= 15)) out.push("a teaser is 15 s at most");
  if (teaser.shots[0]?.t !== 0) out.push("its first shot starts at 0");
  teaser.shots.forEach((s, i) => {
    if (s.t >= (teaser.shots[i + 1]?.t ?? teaser.seconds)) out.push(`shot ${i + 1} ends before it starts`);
  });
  let last = 0;
  for (const l of teaser.lines) {
    const end = l.at + l.to - l.from;
    if (l.from >= l.to || l.at < last || end > teaser.seconds) out.push(`"${l.te}" does not fit its place`);
    last = end;
    if (!story.cues.some(([a, b, te]) => a - 0.5 <= l.from && l.to <= b + 0.5 && te.includes(l.te))) out.push(`"${l.te}" is not said there in the story`);
  }
  return out;
}

/** The teaser's picture (input 0) and its lines from the narration (input 1), ending on black. @param {Teaser} t */
export function teaserGraph(t) {
  const n = t.lines.length;
  return [
    `[0:v]settb=1/${FPS},fade=t=out:st=${(t.seconds - 0.7).toFixed(2)}:d=0.5,format=yuv420p[vout]`,
    `[1:a]aresample=44100,asplit=${n}${t.lines.map((_, i) => `[s${i}]`).join("")}`,
    ...t.lines.map((l, i) => {
      const d = l.to - l.from;
      return `[s${i}]atrim=${l.from}:${l.to},asetpts=PTS-STARTPTS,afade=t=in:d=0.03,afade=t=out:st=${(d - 0.08).toFixed(2)}:d=0.08,adelay=${Math.round(l.at * 1000)}:all=1[l${i}]`;
    }),
    `${t.lines.map((_, i) => `[l${i}]`).join("")}amix=inputs=${n}:normalize=0,apad,atrim=0:${t.seconds}[aout]`,
  ].join(";\n");
}

export const END_SCREEN = { file: "tools/assets/end-screen.mp4", seconds: 7, fadeIn: 0.6 };

/**
 * The camera of one scene as zoompan expressions, to match the player
 * (camAt in src/motion.js): an eased move from [scale, x%, y%] to the next,
 * the shift clamped so no edge shows; with `move`, a second move from frame
 * `at` to the scene's end. `on` is the frame within the scene; past the end
 * (while the next scene crossfades in) the camera holds.
 * @param {number[]} cam @param {number} frames @param {{ at: number, to: number[] }} [move]
 */
export function camExpr(cam, frames, move) {
  const [z0, x0, y0, z1, x1, y1] = cam;
  const ease = (/** @type {string} */ k) => `if(lt(${k},0.5),2*${k}*${k},1-pow(2-2*${k},2)/2)`;
  const k1 = `min(1,on/${Math.max(1, move ? move.at : frames - 1)})`;
  const lerp = (/** @type {number} */ a, /** @type {number} */ b, /** @type {string} */ e) => `(${a}+${b - a}*${e})`;
  const e1 = ease(k1);
  let z = lerp(z0, z1, e1);
  let rx = lerp(x0, x1, e1);
  let ry = lerp(y0, y1, e1);
  if (move) {
    const [z2, x2, y2] = move.to;
    const e2 = ease(`min(1,max(0,(on-${move.at})/${Math.max(1, frames - 1 - move.at)}))`);
    const two = (/** @type {string} */ a, /** @type {string} */ b) => `if(lt(on,${move.at}),${a},${b})`;
    z = two(z, lerp(z1, z2, e2));
    rx = two(rx, lerp(x1, x2, e2));
    ry = two(ry, lerp(y1, y2, e2));
  }
  const m = `((zoom-1)*50)`;
  const sx = `max(-${m},min(${m},${rx}))`;
  const sy = `max(-${m},min(${m},${ry}))`;
  // translate(x%) scale(z) about the centre: the window's centre sits x%/z
  // of the width from the picture's centre, the other way.
  return {
    z,
    x: `iw/2-(${sx})*iw/(100*zoom)-iw/(2*zoom)`,
    y: `ih/2-(${sy})*ih/(100*zoom)-ih/(2*zoom)`,
  };
}

/** Frames per scene, so the cuts land on the scene times without drift. @param {number[]} times @param {number} end */
export function sceneFrames(times, end) {
  const at = [...times, end].map((t) => Math.round(t * FPS));
  return times.map((_, i) => at[i + 1] - at[i]);
}

/** @param {number} t */
export function assTime(t) {
  const cs = Math.max(0, Math.round(t * 100));
  const h = Math.floor(cs / 360000);
  const m = Math.floor(cs / 6000) % 60;
  const s = Math.floor(cs / 100) % 60;
  return `${h}:${String(m).padStart(2, "0")}:${String(s).padStart(2, "0")}.${String(cs % 100).padStart(2, "0")}`;
}

/** @param {number} t */
const srtTime = (t) => assTime(t).replace(/^(\d+):/, (_, h) => `${h.padStart(2, "0")}:`).replace(".", ",") + "0";

/**
 * The captions as a SubRip file, to upload to YouTube as captions viewers
 * can turn on and off: each sentence in Telugu, its English letters under it,
 * shown as on the page, from just before it until the next one starts.
 * @param {[number, number, string][]} cues
 * @param {string[]} lat
 * @param {number} [offset] seconds to move every caption on by (the opening, on the wide cut)
 */
export function buildSrt(cues, lat, offset = 0) {
  return cues
    .map(([start, stop, text], i) => {
      const next = cues[i + 1] ? Math.max(stop, cues[i + 1][0] - 0.15) : stop + 1.5;
      return `${i + 1}\n${srtTime(offset + Math.max(0, start - 0.15))} --> ${srtTime(offset + next)}\n${text.replace(/[{}]/g, "")}\n${lat[i] ?? ""}\n`;
    })
    .join("\n");
}

/** Text safe inside an ASS event. @param {string} text */
const assText = (text) => text.replace(/\\/g, "＼").replace(/[{}]/g, "").replace(/\n/g, " ");

/**
 * The subtitles for one cut: the title card, the site at the end and, only
 * when asked (`captions`), each sentence burned into the picture. By
 * default the captions are left off: YouTube captions the video itself, and
 * text that can't be turned off gets in the way (the owner's call,
 * 2026-12-17). `buildSrt` writes them as a file to upload instead.
 * With `intro` (seconds, the wide cut only), everything comes that much
 * later and the title is the opening card: large and centred high, on a
 * soft dark shadow so it reads on a busy painting, with the series and the
 * channel's name, fading out a few seconds into the story.
 * @param {{ title: string, titleEn: string, titleLat: string, cues: [number, number, string][], lat: string[], end: number, captions?: boolean, intro?: number, kind?: string }} s
 * @param {"wide" | "short"} cut
 */
export function buildAss(s, cut) {
  const wide = cut === "wide";
  const [W, H] = wide ? [1920, 1080] : [1080, 1920];
  const te = wide ? 64 : 78;
  const la = wide ? 40 : 52;
  // Captions: bottom of the picture on the wide cut; under the framed
  // picture, from the top down, on the short one.
  const capAlign = wide ? 2 : 8;
  const capV = wide ? 60 : 1080;
  const lines = [
    "[Script Info]",
    "ScriptType: v4.00+",
    `PlayResX: ${W}`,
    `PlayResY: ${H}`,
    "WrapStyle: 0",
    "ScaledBorderAndShadow: yes",
    "",
    "[V4+ Styles]",
    "Format: Name, Fontname, Fontsize, PrimaryColour, SecondaryColour, OutlineColour, BackColour, Bold, Italic, Underline, StrikeOut, ScaleX, ScaleY, Spacing, Angle, BorderStyle, Outline, Shadow, Alignment, MarginL, MarginR, MarginV, Encoding",
    // On the wide cut the captions sit on the picture, in a dark box.
    `Style: Cap,Mandali,${te},&H00E0F6FF,&H00FFFFFF,${wide ? "&H50070B3A" : "&H00070B3A"},&H80000000,0,0,0,0,100,100,0,0,${wide ? 3 : 1},${wide ? 14 : 3},0,${capAlign},${wide ? 200 : 70},${wide ? 200 : 70},${capV},1`,
    `Style: Title,Ramaraja,${wide ? 88 : 96},&H002FB5F3,&H00FFFFFF,&H00070B3A,&H80000000,0,0,0,0,100,100,0,0,1,${wide ? 4 : 0},${wide ? 2 : 0},${wide ? 7 : 8},${wide ? 70 : 60},60,${wide ? 50 : 170},1`,
    `Style: Site,Alegreya Sans,${wide ? 44 : 52},&H00E0F6FF,&H00FFFFFF,&H00070B3A,&H80000000,0,0,0,0,100,100,0,0,1,${wide ? 3 : 0},0,${wide ? 5 : 2},60,60,${wide ? 0 : 160},1`,
    "",
    "Style: Card,Noto Sans Telugu,150,&H00E0F6FF,&H00FFFFFF,&H001A1F5B,&H64000000,-1,0,0,0,100,100,0,0,1,9,4,5,0,0,0,1",
    "Style: CardEn,Alegreya Sans,62,&H00E0F6FF,&H00FFFFFF,&H001A1F5B,&H64000000,-1,0,0,0,100,100,0,0,1,5,3,5,0,0,0,1",
    "Style: Channel,Noto Sans Telugu,60,&H00E0F6FF,&H00FFFFFF,&H001F2A8A,&H00000000,-1,0,0,0,100,100,0,0,3,14,0,2,0,0,48,1",
    "",
    "[Events]",
    "Format: Layer, Start, End, Style, Name, MarginL, MarginR, MarginV, Effect, Text",
  ];
  const off = wide ? (s.intro ?? 0) : 0;
  const ev = (/** @type {number} */ a, /** @type {number} */ b, /** @type {string} */ style, /** @type {string} */ text, layer = 0) => lines.push(`Dialogue: ${layer},${assTime(off + a)},${assTime(off + b)},${style},,0,0,0,,${text}`);
  const sub = `{\\fnAlegreya Sans\\fs${wide ? 44 : 50}\\c&H002FB5F3&}`;
  if (off) {
    // The opening card, from just after the fade-in until 2.6 s into the story.
    const [a, b] = [0.2 - off, 2.6];
    const fad = "\\fad(500,700)";
    ev(a, b, "Card", `{\\pos(960,280)\\p1\\bord0\\shad0\\1c&H000000&\\1a&HA0&\\blur40${fad}}m -760 -190 l 760 -190 l 760 190 l -760 190{\\p0}`, 0);
    ev(a, b, "Card", `{\\pos(960,215)${fad}}${assText(s.title)}`, 1);
    ev(a + 0.3, b, "CardEn", `{\\pos(960,345)${fad}}${assText(s.titleEn)}${s.kind ? ` · ${assText(s.kind)}` : ""}`, 1);
    ev(a, b, "Channel", `{${fad}}తెలుగు కథల మండపం  {\\fnAlegreya Sans\\fs54}·  Telugu Kathala Mandapam`, 1);
  } else {
    const titleEnd = wide ? 5 : s.end;
    ev(0, titleEnd, "Title", `${assText(s.title)}\\N${sub}${assText(s.titleLat)} · ${assText(s.titleEn)}`);
  }
  // As on the page: a caption shows from just before its sentence until the
  // next one starts.
  const tail = s.cues.length ? s.cues[s.cues.length - 1][1] + 1.5 : s.end;
  if (s.captions)
    s.cues.forEach(([start, , text], i) => {
      const next = s.cues[i + 1] ? s.cues[i + 1][0] - 0.15 : Math.min(tail, s.end);
      ev(Math.max(0, start - 0.15), next, "Cap", `${assText(text)}\\N{\\fnAlegreya Sans\\fs${la}\\c&H00A8D8F0&}${assText(s.lat[i] ?? "")}`);
    });
  const siteLine = wide ? SITE : `Hear how it ends at\\N${SITE}`;
  ev(wide ? tail : Math.max(0, s.end - 4), s.end, "Site", siteLine);
  return `${lines.join("\n")}\n`;
}

/**
 * @typedef {{ cam: number[], t: number, cut?: string, move?: number[], img?: string, beat?: { img: string, t: number, before?: boolean }, depth?: { back: string, front: string } }} VideoScene
 */

/**
 * The pictures the video reads, in input order: each scene's picture (the
 * back layer where it has depth), then, after the narration and the
 * weather, the depth scenes' fronts and the beats' pictures.
 * @param {VideoScene[]} scenes
 */
export function videoPictures(scenes) {
  const main = scenes.map((s) => (s.depth ? s.depth.back : /** @type {string} */ (s.img)));
  /** @type {{ scene: number, kind: "front" | "beat", img: string }[]} */
  const layers = [];
  scenes.forEach((s, i) => s.depth && layers.push({ scene: i, kind: "front", img: s.depth.front }));
  scenes.forEach((s, i) => s.beat && layers.push({ scene: i, kind: "beat", img: s.beat.img }));
  return { main, layers };
}

/**
 * The ffmpeg filter graph for one cut. Inputs 0..n-1 are the scenes'
 * pictures, input n the narration, and input n+1, with `overlay`, the
 * weather (a video with see-through pixels, 1920x1080, from the story's
 * start); then the layers in videoPictures' order. Each scene crossfades in
 * over the last, or with `cut: "black"` the last fades to black and it
 * fades in from black, as on the page. A depth scene's front moves on the
 * deeper camera over its back; a beat's picture fades in (or out) over the
 * scene on its line. With `endScreen` (the input number of END_SCREEN's
 * video: the card with its lamps flickering, and the veena outro), the card
 * follows the story for END_SCREEN.seconds, fading in from black, with its
 * own sound.
 * With `intro` (the input number of INTRO's sound), the first picture
 * holds still for INTRO.seconds at the start, fading in from black, the
 * weather and the narration come that much later, and the veena plays
 * under the opening.
 * @param {{ scenes: VideoScene[], end: number, ass: string, fonts: string, fadeAt?: number, overlay?: boolean, endScreen?: number, intro?: number }} s
 * @param {"wide" | "short"} cut
 */
export function filterGraph(s, cut) {
  const S = s.scenes;
  const frames = sceneFrames(
    S.map((x) => x.t),
    s.end,
  );
  const size = cut === "wide" ? "1920x1080" : "1032x576";
  const { FADE } = MOTION;
  const cross = Math.round(FADE.cross * FPS);
  const starts = frames.map((_, i) => frames.slice(0, i).reduce((a, b) => a + b, 0));
  const first = S.length + 1 + (s.overlay ? 1 : 0);
  const layers = videoPictures(S).layers.map((l, k) => ({ ...l, input: first + k }));
  const parts = S.map((scene, i) => {
    const next = S[i + 1];
    // A scene that crossfades into the next runs on under it, holding still.
    const d = frames[i] + (next && next.cut !== "black" ? cross : 0);
    const move = scene.move ? { at: Math.round((scene.move[0] - scene.t) * FPS), to: scene.move.slice(1) } : undefined;
    const e = camExpr(scene.cam, frames[i], move);
    let fades = "";
    if (i > 0 && scene.cut === "black") fades += `,fade=t=in:st=0:d=${FADE.in}`;
    if (next && next.cut === "black") {
      const o = Math.round(MOTION.outFor(S, i + 1) * FPS);
      fades += `,fade=t=out:st=${(frames[i] - o) / FPS}:d=${o / FPS}`;
    }
    // Zooming from a large copy keeps the slow camera from stepping.
    const zoom = (/** @type {{ z: string, x: string, y: string }} */ c) => `scale=5504:3072,setsar=1,zoompan=z='${c.z}':x='${c.x}':y='${c.y}':d=${d}:s=${size}:fps=${FPS},settb=1/${FPS}`;
    const own = layers.filter((l) => l.scene === i);
    if (!own.length) return `[${i}:v]${zoom(e)}${fades}[v${i}]`;
    const lines = [`[${i}:v]${zoom(e)}[b${i}_0]`];
    own.forEach((l, k) => {
      let pic;
      if (l.kind === "front") {
        const deep = MOTION.deeper(scene);
        const dm = deep.move ? { at: Math.round((deep.move[0] - scene.t) * FPS), to: deep.move.slice(1) } : undefined;
        pic = `format=rgba,${zoom(camExpr(deep.cam, frames[i], dm))}`;
      } else {
        const b = /** @type {{ t: number, before?: boolean }} */ (scene.beat);
        pic = `${zoom(e)},format=yuva420p,fade=t=${b.before ? "out" : "in"}:st=${Math.round((b.t - scene.t) * 100) / 100}:d=${MOTION.BEAT}:alpha=1`;
      }
      lines.push(`[${l.input}:v]${pic}[l${i}_${k}]`, `[b${i}_${k}][l${i}_${k}]overlay=0:0,format=yuv420p[b${i}_${k + 1}]`);
    });
    lines.push(`[b${i}_${own.length}]null${fades}[v${i}]`);
    return lines.join(";\n");
  });
  // Joined one by one: a crossfade from the next scene's start, or straight
  // on after a fade to black.
  const joins = [];
  let acc = "v0";
  for (let i = 1; i < S.length; i++) {
    const to = `j${i}`;
    joins.push(S[i].cut === "black" ? `[${acc}][v${i}]concat=n=2:v=1:a=0,settb=1/${FPS}[${to}]` : `[${acc}][v${i}]xfade=transition=fade:duration=${cross / FPS}:offset=${starts[i] / FPS}[${to}]`);
    acc = to;
  }
  const n = S.length;
  const lead = s.intro !== undefined ? INTRO.seconds : 0;
  const opening = lead ? [`[${acc}]tpad=start_duration=${lead}:start_mode=clone,fade=t=in:st=0:d=${INTRO.fadeIn}[open]`] : [];
  if (lead) acc = "open";
  const weather = s.overlay ? [`[${n + 1}:v]${cut === "wide" ? "" : `scale=${size.replace("x", ":")},`}format=rgba${lead ? `,tpad=start_duration=${lead}:color=black@0` : ""}[fx]`, `[${acc}][fx]overlay=0:0:eof_action=pass[pic]`] : [];
  return [...parts, ...joins, ...opening, ...weather, ...ending(s, cut, s.overlay ? "[pic]" : `[${acc}]`, n)].join(";\n");
}

/** @typedef {{ input: number, at: number, seconds: number, volume: number }} FilmSound a moving shot's own sound: its input, when it starts in the video, how long and how loud */

/**
 * The end of every graph: the words and the frame over the finished picture
 * `pic`, the end screen, and the sound (narration in input `narration`).
 * @param {{ end: number, ass: string, fonts: string, fadeAt?: number, endScreen?: number, intro?: number, sounds?: FilmSound[] }} s
 * @param {"wide" | "short"} cut @param {string} pic @param {number} narration
 */
function ending(s, cut, pic, narration) {
  const n = narration;
  const size = cut === "wide" ? "1920x1080" : "1032x576";
  const lead = s.intro !== undefined ? INTRO.seconds : 0;
  const frame = cut === "wide" ? "" : `pad=1056:600:12:12:color=${GOLD},pad=1080:1920:12:440:color=${RED},`;
  const ass = s.ass.replace(/[\\':]/g, (c) => `\\${c}`);
  const fonts = s.fonts.replace(/[\\':]/g, (c) => `\\${c}`);
  const card = s.endScreen !== undefined;
  const video = `${pic}${frame}ass='${ass}':fontsdir='${fonts}':shaping=complex,format=yuv420p${card ? `,trim=duration=${s.end + lead}` : ""}[${card ? "story" : "vout"}]`;
  const end = card
    ? [
        `[${s.endScreen}:v]scale=${size.replace("x", ":")},setsar=1,fps=${FPS},format=yuv420p,trim=duration=${END_SCREEN.seconds},setpts=PTS-STARTPTS,fade=t=in:st=0:d=${END_SCREEN.fadeIn}[card]`,
        `[story][card]concat=n=2:v=1:a=0[vout]`,
      ]
    : [];
  const fade = s.fadeAt !== undefined ? `,afade=t=out:st=${s.fadeAt}:d=1.2` : "";
  const total = s.end + lead + (card ? END_SCREEN.seconds : 0);
  // The story's sound runs to the end of the story; the end screen brings
  // its own (the veena outro), faded in with the card.
  const storyEnd = s.end + lead;
  const out = card ? "told" : "aout";
  const until = card ? storyEnd : total;
  // Both halves the same before they are joined.
  const FMT = ",aformat=sample_rates=44100:channel_layouts=stereo";
  const audio = lead
    ? [`[${n}:a]adelay=${lead * 1000}:all=1,apad${fade}[story_a]`, `[${s.intro}:a]volume=${INTRO.volume},apad[veena]`, `[veena][story_a]amix=inputs=2:normalize=0:duration=first,atrim=0:${until}${card ? FMT : ""}[${out}]`]
    : [`[${n}:a]apad${fade},atrim=0:${until}${card ? FMT : ""}[${out}]`];
  if (card) audio.push(`[${s.endScreen}:a]aresample=44100,apad,atrim=0:${END_SCREEN.seconds},asetpts=PTS-STARTPTS,afade=t=in:st=0:d=${END_SCREEN.fadeIn}${FMT}[outro]`, `[told][outro]concat=n=2:v=0:a=1,atrim=0:${total}[aout]`);
  if (s.sounds?.length) {
    // Laid over the finished story sound, held under full volume.
    const k = audio.findIndex((l) => l.endsWith(`[${out}]`));
    audio[k] = audio[k].replace(/\[\w+\]$/, "[quiet]");
    // first_pts: a clip whose sound starts late keeps its silence, so it stays with the picture.
    const own = s.sounds.map((x, i) => `[${x.input}:a]aresample=44100:async=1:first_pts=0,atrim=0:${x.seconds},asetpts=PTS-STARTPTS,volume=${x.volume},adelay=${Math.round(x.at * 1000)}:all=1[own${i}]`);
    audio.splice(k + 1, 0, ...own, `[quiet]${own.map((_, i) => `[own${i}]`).join("")}amix=inputs=${own.length + 1}:normalize=0:duration=first,alimiter=limit=0.95:level=0${FMT}[${out}]`);
  }
  return [video, ...end, ...audio];
}

/**
 * The filter graph for a story with shots: input 0 is the finished picture
 * (its shots joined, the opening, weather and fades already in it) and input
 * 1 the narration. The rest is as filterGraph.
 * @param {{ end: number, lead: number, ass: string, fonts: string, fadeAt?: number, endScreen?: number, intro?: number, sounds?: FilmSound[] }} s `lead`: the opening in the picture, cut off for the Short
 * @param {"wide" | "short"} cut
 */
export function filmGraph(s, cut) {
  const pic = cut === "wide" ? `[0:v]setsar=1,settb=1/${FPS}[pic]` : `[0:v]trim=start=${s.lead}:duration=${s.end},setpts=PTS-STARTPTS,scale=1032:576,setsar=1,settb=1/${FPS}[pic]`;
  return [pic, ...ending(s, cut, "[pic]", 1)].join(";\n");
}

/** Where the short cut ends: after the last sentence that is done by `max` seconds. @param {[number, number, string][]} cues @param {number} [max] */
export function shortCut(cues, max = 54) {
  const done = cues.filter((c) => c[1] <= max);
  return done.length ? done[done.length - 1][1] : Math.min(max, cues[0]?.[1] ?? max);
}

/** The YouTube channel's name, on the cover's badge. */
export const CHANNEL = { te: "తెలుగు కథల మండపం", en: "Telugu Kathala Mandapam" };

/**
 * Where the cover's words and shapes go (1280x720), in the owner's look
 * (2026-12-19): the Telugu title large and bold at the top left, cream with a
 * thick dark-maroon outline; the English title and what kind of tale it is
 * (on a second line when the title is long)
 * on a deep-red band with a gold edge, under the title or, with a draft's
 * `coverEn` (enY), further down in a quiet part of the picture, or with
 * `coverEn: right`, in the top right corner, beside the title, or with
 * `coverEn: left`, at the left edge halfway down; and the
 * channel's name on a deep vermilion badge in the bottom right, near-white
 * so it reads small. Sized to read on a phone, where a thumbnail is about
 * 170 px wide. The band's width is estimated from the text.
 * @param {{ title: string, titleEn: string, kind: string, enY?: number | "right" | "left" | "bottom-left" | "none", oneLine?: boolean }} s
 */
export function coverLayout(s) {
  const n = [...s.title].length;
  // A long title goes on two lines rather than shrinking: the Telugu has to
  // read at the size of a search result (the owner's call, 2026-12-21).
  // `oneLine` keeps it on one, smaller, where a second line would cover a face.
  const lines = s.oneLine ? [s.title] : coverLines(s.title);
  const size = lines.length === 2 ? 124 : n <= 12 ? 156 : s.oneLine ? 112 : 132;
  // A long English title puts the kind of tale on a second line, so it is never left off.
  const two = s.titleEn.length + s.kind.length > 46;
  const en = two ? s.titleEn : `${s.titleEn} · ${s.kind}`;
  const sub = two ? s.kind : "";
  const enSize = 54;
  const subSize = 40;
  const w = Math.min(1200, Math.round(Math.max(en.length * enSize, sub.length * subSize) * 0.3) + 90);
  const h = two ? 110 : 76;
  if (s.enY === "right") return { size, lines, en, enSize, sub, subSize, band: { x: 1280 - 28 - w, y: 28, w, h } };
  // "none": no English band, only the Telugu title and the badge (the owner's
  // call on a busy cover, 2026-12-21: the English is in the title under it).
  if (s.enY === "none") return { size, lines, en, enSize, sub, subSize, band: { x: 0, y: 0, w: 0, h: 0 } };
  if (s.enY === "bottom-left") return { size, lines, en, enSize, sub, subSize, band: { x: 28, y: 720 - 28 - h, w, h } };
  if (s.enY === "left") return { size, lines, en, enSize, sub, subSize, band: { x: 28, y: Math.round(360 - h / 2), w, h } };
  const y = s.enY ?? Math.round(28 + size * 1.5 * lines.length - (lines.length - 1) * size * 0.25 + 14);
  return { size, lines, en, enSize, sub, subSize, band: { x: Math.round(640 - w / 2), y, w, h } };
}

/**
 * The cover's Telugu title as one line, or two when it is long (past 18
 * letters with their marks): split at the space nearest the middle.
 * @param {string} title
 */
export function coverLines(title) {
  const n = [...title].length;
  if (n <= 18) return [title];
  const spaces = [...title.matchAll(/ /g)].map((m) => m.index ?? 0);
  if (!spaces.length) return [title];
  const mid = title.length / 2;
  const at = spaces.reduce((a, b) => (Math.abs(b - mid) < Math.abs(a - mid) ? b : a));
  return [title.slice(0, at), title.slice(at + 1)];
}

/**
 * The YouTube cover's words, as subtitles drawn on one frame (see coverLayout).
 * @param {{ title: string, titleEn: string, kind: string, enY?: number | "right" | "left" | "bottom-left" | "none", badge?: "left", oneLine?: boolean }} s
 */
export function buildCoverAss(s) {
  const { size, lines, en, enSize, sub, subSize, band } = coverLayout(s);
  const badge = badgeBox(s);
  const cx = s.enY === "right" || s.enY === "left" || s.enY === "bottom-left" ? Math.round(band.x + band.w / 2) : 640;
  const ev = (/** @type {string} */ style, /** @type {string} */ text) => `Dialogue: 0,0:00:00.00,0:00:05.00,${style},,0,0,0,,${text}`;
  return `${[
    "[Script Info]",
    "ScriptType: v4.00+",
    "PlayResX: 1280",
    "PlayResY: 720",
    "WrapStyle: 0",
    "ScaledBorderAndShadow: yes",
    "",
    "[V4+ Styles]",
    "Format: Name, Fontname, Fontsize, PrimaryColour, SecondaryColour, OutlineColour, BackColour, Bold, Italic, Underline, StrikeOut, ScaleX, ScaleY, Spacing, Angle, BorderStyle, Outline, Shadow, Alignment, MarginL, MarginR, MarginV, Encoding",
    `Style: Title,Noto Sans Telugu,${size},&H00E0F6FF,&H00FFFFFF,&H00080A3A,&H90000000,-1,0,0,0,100,100,0,0,1,7,5,7,60,60,24,1`,
    `Style: En,Alegreya Sans,${enSize},&H00E0F6FF,&H00FFFFFF,&H00080A3A,&H00000000,-1,0,0,0,100,100,0,0,1,1,0,5,0,0,0,1`,
    `Style: Sub,Alegreya Sans,${subSize},&H0080D8F3,&H00FFFFFF,&H00080A3A,&H00000000,-1,0,0,0,100,100,0,0,1,1,0,5,0,0,0,1`,
    "Style: Badge,Noto Sans Telugu,58,&H00FFFFFF,&H00FFFFFF,&H00080C3A,&H00000000,-1,0,0,0,100,100,0,0,1,1.5,0,5,0,0,0,1",
    "Style: BadgeEn,Alegreya Sans,42,&H00E0F6FF,&H00FFFFFF,&H00080C3A,&H00000000,-1,0,0,0,100,100,0,0,1,1,0,5,0,0,0,1",
    "",
    "[Events]",
    "Format: Layer, Start, End, Style, Name, MarginL, MarginR, MarginV, Effect, Text",
    ev("Title", lines.map(assText).join("\\N")),
    ...(band.w ? [ev("En", `{\\pos(${cx},${sub ? band.y + 40 : band.y + band.h / 2})}${assText(en)}`)] : []),
    ...(sub && band.w ? [ev("Sub", `{\\pos(${cx},${band.y + 84})}${assText(sub)}`)] : []),
    ev("Badge", `{\\pos(${badge.x + badge.w / 2},${badge.y + 46})}${CHANNEL.te}`),
    ev("BadgeEn", `{\\pos(${badge.x + badge.w / 2},${badge.y + 100})}${CHANNEL.en}`),
  ].join("\n")}\n`;
}

/** Where the badge sits on the cover. */
export const BADGE = { x: 1280 - 28 - 400, y: 720 - 28 - 132, w: 400, h: 132 };

/** The badge's place: bottom right, or bottom left with `badge: "left"` (a set's coverBadge). @param {{ badge?: "left" }} s */
export const badgeBox = (s) => (s.badge === "left" ? { ...BADGE, x: 28 } : BADGE);

/**
 * The cover's shapes, as an SVG laid over the painting: a soft dark fade down
 * from the top, behind the title; the English title's band, deep red with a
 * gold edge; and the badge, a rounded vermilion box.
 * @param {{ x: number, y: number, w: number, h: number }} band @param {{ x: number, y: number, w: number, h: number }} [badge]
 */
export function coverOverlaySvg(band, badge = BADGE) {
  const box = (/** @type {{ x: number, y: number, w: number, h: number }} */ b, /** @type {string} */ fill) =>
    `<rect x="${b.x + 3}" y="${b.y + 5}" width="${b.w}" height="${b.h}" rx="16" fill="#000" fill-opacity="0.35"/>
<rect x="${b.x}" y="${b.y}" width="${b.w}" height="${b.h}" rx="16" fill="${fill}" stroke="#f3b52f" stroke-width="3"/>`;
  return `<svg xmlns="http://www.w3.org/2000/svg" width="1280" height="720">
<defs><linearGradient id="fade" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#000" stop-opacity="0.45"/><stop offset="1" stop-color="#000" stop-opacity="0"/></linearGradient></defs>
<rect width="1280" height="420" fill="url(#fade)"/>
${band.w ? box(band, "#5c1a12") : ""}
${box(badge, "#8a1810")}
</svg>`;
}

/**
 * The cover's ffmpeg filter: the painting (input 0), the shapes (input 1),
 * then the words.
 * @param {string} ass @param {string} fonts
 */
export function coverGraph(ass, fonts) {
  const esc = (/** @type {string} */ p) => p.replace(/\\/g, "/").replace(/:/g, "\\:").replace(/'/g, "\\'");
  return `[0:v]scale=1280:720:force_original_aspect_ratio=increase,crop=1280:720,setsar=1[pic];[pic][1:v]overlay=0:0,ass='${esc(ass)}':fontsdir='${esc(fonts)}':shaping=complex[vout]`;
}
