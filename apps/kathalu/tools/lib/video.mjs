// @ts-check
// A story as a video, from the same clock the page plays to: each scene's
// picture with its camera, the captions in Telugu with English letters under
// them, and the narration. Two cuts: the whole story at 1920x1080 for
// YouTube, and a vertical one under a minute for Shorts, with the picture in
// a turmeric frame on the vermilion page. The weather effects are left out.
// This module only writes text (the subtitles and the ffmpeg filter graph);
// tools/story.mjs runs ffmpeg.

export const FPS = 30;
const RED = "0xb8231a";
const GOLD = "0xf3b52f";
export const SITE = "kathalu.krishnabuilds.dev";

/**
 * The camera of one scene as zoompan expressions, to match the player: an
 * eased move from [scale, x%, y%] to the next, the shift clamped so no edge
 * shows. `on` is the frame within the scene.
 * @param {number[]} cam @param {number} frames
 */
export function camExpr(cam, frames) {
  const [z0, x0, y0, z1, x1, y1] = cam;
  const k = `(on/${Math.max(1, frames - 1)})`;
  const ease = `if(lt(${k},0.5),2*${k}*${k},1-pow(2-2*${k},2)/2)`;
  const z = `(${z0}+${z1 - z0}*${ease})`;
  const m = `((zoom-1)*50)`;
  const sx = `max(-${m},min(${m},${x0}+${x1 - x0}*${ease}))`;
  const sy = `max(-${m},min(${m},${y0}+${y1 - y0}*${ease}))`;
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
 */
export function buildSrt(cues, lat) {
  return cues
    .map(([start, stop, text], i) => {
      const next = cues[i + 1] ? Math.max(stop, cues[i + 1][0] - 0.15) : stop + 1.5;
      return `${i + 1}\n${srtTime(Math.max(0, start - 0.15))} --> ${srtTime(next)}\n${text.replace(/[{}]/g, "")}\n${lat[i] ?? ""}\n`;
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
 * @param {{ title: string, titleEn: string, titleLat: string, cues: [number, number, string][], lat: string[], end: number, captions?: boolean }} s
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
    "[Events]",
    "Format: Layer, Start, End, Style, Name, MarginL, MarginR, MarginV, Effect, Text",
  ];
  const ev = (/** @type {number} */ a, /** @type {number} */ b, /** @type {string} */ style, /** @type {string} */ text) => lines.push(`Dialogue: 0,${assTime(a)},${assTime(b)},${style},,0,0,0,,${text}`);
  const sub = `{\\fnAlegreya Sans\\fs${wide ? 44 : 50}\\c&H002FB5F3&}`;
  const titleEnd = wide ? 5 : s.end;
  ev(0, titleEnd, "Title", `${assText(s.title)}\\N${sub}${assText(s.titleLat)} · ${assText(s.titleEn)}`);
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
 * The ffmpeg filter graph for one cut. Inputs 0..n-1 are the scenes'
 * pictures, input n the narration.
 * @param {{ scenes: { cam: number[], t: number }[], end: number, ass: string, fonts: string, fadeAt?: number }} s
 * @param {"wide" | "short"} cut
 */
export function filterGraph(s, cut) {
  const frames = sceneFrames(
    s.scenes.map((x) => x.t),
    s.end,
  );
  const size = cut === "wide" ? "1920x1080" : "1032x576";
  const parts = s.scenes.map((scene, i) => {
    const e = camExpr(scene.cam, frames[i]);
    // Zooming from a large copy keeps the slow camera from stepping.
    return `[${i}:v]scale=5504:3072,setsar=1,zoompan=z='${e.z}':x='${e.x}':y='${e.y}':d=${frames[i]}:s=${size}:fps=${FPS}[v${i}]`;
  });
  const n = s.scenes.length;
  const joined = `${s.scenes.map((_, i) => `[v${i}]`).join("")}concat=n=${n}:v=1:a=0`;
  const frame = cut === "wide" ? "" : `,pad=1056:600:12:12:color=${GOLD},pad=1080:1920:12:440:color=${RED}`;
  const ass = s.ass.replace(/[\\':]/g, (c) => `\\${c}`);
  const fonts = s.fonts.replace(/[\\':]/g, (c) => `\\${c}`);
  const video = `${joined}${frame},ass='${ass}':fontsdir='${fonts}':shaping=complex,format=yuv420p[vout]`;
  const fade = s.fadeAt !== undefined ? `,afade=t=out:st=${s.fadeAt}:d=1.2` : "";
  const audio = `[${n}:a]apad${fade},atrim=0:${s.end}[aout]`;
  return [...parts, video, audio].join(";\n");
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
 * on a deep-red band with a gold edge, under the title or, with a draft's
 * `coverEn` (enY), further down in a quiet part of the picture; and the
 * channel's name on a deep vermilion badge in the bottom right, near-white
 * so it reads small. Sized to read on a phone, where a thumbnail is about
 * 170 px wide. The band's width is estimated from the text.
 * @param {{ title: string, titleEn: string, kind: string, enY?: number }} s
 */
export function coverLayout(s) {
  const n = [...s.title].length;
  const size = n <= 12 ? 150 : n <= 18 ? 120 : 86;
  const en = s.titleEn.length + s.kind.length > 46 ? s.titleEn : `${s.titleEn} · ${s.kind}`;
  const enSize = 54;
  const w = Math.min(1200, Math.round(en.length * enSize * 0.3) + 90);
  const h = 76;
  const y = s.enY ?? Math.round(28 + size * 1.5 + 14);
  return { size, en, enSize, band: { x: Math.round(640 - w / 2), y, w, h } };
}

/**
 * The YouTube cover's words, as subtitles drawn on one frame (see coverLayout).
 * @param {{ title: string, titleEn: string, kind: string, enY?: number }} s
 */
export function buildCoverAss(s) {
  const { size, en, enSize, band } = coverLayout(s);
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
    "Style: Badge,Noto Sans Telugu,58,&H00FFFFFF,&H00FFFFFF,&H00080C3A,&H00000000,-1,0,0,0,100,100,0,0,1,1.5,0,5,0,0,0,1",
    "Style: BadgeEn,Alegreya Sans,42,&H00E0F6FF,&H00FFFFFF,&H00080C3A,&H00000000,-1,0,0,0,100,100,0,0,1,1,0,5,0,0,0,1",
    "",
    "[Events]",
    "Format: Layer, Start, End, Style, Name, MarginL, MarginR, MarginV, Effect, Text",
    ev("Title", assText(s.title)),
    ev("En", `{\\pos(640,${band.y + band.h / 2})}${assText(en)}`),
    ev("Badge", `{\\pos(${BADGE.x + BADGE.w / 2},${BADGE.y + 46})}${CHANNEL.te}`),
    ev("BadgeEn", `{\\pos(${BADGE.x + BADGE.w / 2},${BADGE.y + 100})}${CHANNEL.en}`),
  ].join("\n")}\n`;
}

/** Where the badge sits on the cover. */
export const BADGE = { x: 1280 - 28 - 400, y: 720 - 28 - 132, w: 400, h: 132 };

/**
 * The cover's shapes, as an SVG laid over the painting: a soft dark fade down
 * from the top, behind the title; the English title's band, deep red with a
 * gold edge; and the badge, a rounded vermilion box.
 * @param {{ x: number, y: number, w: number, h: number }} band
 */
export function coverOverlaySvg(band) {
  const box = (/** @type {{ x: number, y: number, w: number, h: number }} */ b, /** @type {string} */ fill) =>
    `<rect x="${b.x + 3}" y="${b.y + 5}" width="${b.w}" height="${b.h}" rx="16" fill="#000" fill-opacity="0.35"/>
<rect x="${b.x}" y="${b.y}" width="${b.w}" height="${b.h}" rx="16" fill="${fill}" stroke="#f3b52f" stroke-width="3"/>`;
  return `<svg xmlns="http://www.w3.org/2000/svg" width="1280" height="720">
<defs><linearGradient id="fade" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#000" stop-opacity="0.45"/><stop offset="1" stop-color="#000" stop-opacity="0"/></linearGradient></defs>
<rect width="1280" height="300" fill="url(#fade)"/>
${box(band, "#5c1a12")}
${box(BADGE, "#8a1810")}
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
