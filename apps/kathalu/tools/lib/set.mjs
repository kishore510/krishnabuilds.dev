// @ts-check
// A set: three linked stories as one YouTube video (docs/kathalu/plan.md,
// "Story sets"). On the site nothing changes: each story keeps its own page.
// The video is an opening card with the set's title and the veena, then each
// story's own wide video (no opening, no end screen) with a short narrated
// bridge before the second and the third, then the channel's end screen once,
// at the very end. Chapters start at each story (a bridge belongs to the
// story it leads into), and the captions are the stories' own, moved to
// their place, with the bridges' lines added.
//
// Since 2026-12-21 a set may open with a hook: a few seconds of its best
// moment, before the title, because viewers decide in the first seconds
// (the channel's retention fell most in the first 20). And a set may be a
// collection: 2 to 12 stories already on the site, joined with no bridges
// (or a spoken line before each, read and recorded as a set's bridges)
// and nothing else recorded, each opening with its own title card and veena,
// for the long compilations that rank in search and play on family TVs.
//
// A set is apps/kathalu/sets/<set-id>.json. This module only plans and
// writes text (the timeline, chapters, captions and ffmpeg graphs);
// tools/story.mjs records the bridges and runs ffmpeg.

import { createHash } from "node:crypto";

import { buildSrt, camExpr, END_SCREEN, FPS, INTRO } from "./video.mjs";

/** @typedef {import("../../scripts/story.mjs").Story} Story */

/**
 * @typedef {{
 *   id: string,
 *   title: string,
 *   titleEn: string,
 *   about: { te: string, en: string },
 *   kind?: string,
 *   voice?: string,
 *   proof?: boolean,
 *   collection?: boolean,
 *   hook?: { id: string, from: number, to: number },
 *   stories: { id: string, from?: number, to?: number }[],
 *   bridges: { te: string, en: string, img: string }[],
 *   open?: string,
 *   cover: string,
 *   coverBadge?: "left",
 *   coverOneLine?: boolean,
 *   search?: { te: string, en: string, tags: string[] },
 *   trailer?: Trailer,
 *   madeBeforeTrailers?: true,
 *   coverEn?: number | "right" | "left" | "bottom-left" | "none",
 * }} StorySet
 */

/**
 * A trailer (the owner's call, Set C, 2026-12-21: a single cut-out moment
 * didn't read as a hook): two to four quick lines from the stories, each in
 * its own voice over its own moving picture, then the stories side by side as
 * panels while the narrator says what the video holds. In place of a hook.
 * `from` and `to` are seconds in a story's own narration; a panel is a
 * picture, `x` the percent across it to centre the panel on. A clip's `line`
 * is the words it cuts, as the story's text has them: chosen with the drafts,
 * so each story is written with a line worth cutting (the owner's call,
 * 2026-12-21), and checked against the story's captions once it is made.
 * Every new three-story set has one; Sets A and B, made before trailers,
 * say `madeBeforeTrailers`.
 * @typedef {{
 *   clips: { id: string, from: number, to: number, line?: string }[],
 *   te: string,
 *   en: string,
 *   panels: { img: string, x: number }[],
 * }} Trailer
 */
export const TRAILER = { clip: { min: 1, max: 6 }, fade: 0.15, lead: 0.6, tail: 0.8, gap: 18, stagger: 0.25, veena: 0.45 };

/** The trailer's length: its clips, then the panels for the narrator's line. @param {Trailer} tr @param {number} speech the line's recording, in seconds */
export const trailerSeconds = (tr, speech) => {
  const frames = (/** @type {number} */ s) => Math.round(s * FPS) / FPS;
  return frames(tr.clips.reduce((a, c) => a + frames(c.to - c.from), 0) + frames(TRAILER.lead + speech + TRAILER.tail));
};

/** The narrator of the bridges, unless the set names another: the one the recent stories use. */
export const SET_VOICE = "Achernar";

/** The opening card: the set's title over a picture, with the channel's veena. */
export const SET_OPEN = { seconds: 3, list: 6.5 };

/**
 * How long a set's opening card stays up: long enough to read the list of
 * its stories (the owner's call, 2026-12-21: a hook with nothing after it to
 * say what the video holds looked like a bad join). A collection keeps the
 * short card, since each of its stories has its own title card.
 * @param {StorySet} set
 */
export const openSeconds = (set) => (set.collection ? SET_OPEN.seconds : SET_OPEN.list);

/** A hook: a few seconds from one of the set's stories, before the opening card. */
export const HOOK = { min: 4, max: 15 };

/** How many stories a set or a collection holds. @param {StorySet} set */
export const storyCount = (set) => (set.collection ? { min: 2, max: 12 } : { min: 3, max: 3 });

/** A bridge: quiet before and after the line, over a picture from the next story. */
export const BRIDGE = { lead: 0.8, tail: 1.2 };

/** Every part fades in from black and out to black, so the joins are soft. */
export const JOIN_FADE = 0.5;

const SIZE = "1920x1080";

/**
 * What is wrong with a set, as sentences: empty when it can be made.
 * @param {StorySet} set
 * @param {Map<string, Story>} stories every story in the library, by id
 * @param {(path: string) => boolean} exists whether a file under stories/ is there
 */
export function setProblems(set, stories, exists) {
  const out = [];
  if (!/^[a-z0-9]+(-[a-z0-9]+)*$/.test(set.id ?? "")) out.push("id: lowercase words joined by hyphens");
  for (const k of /** @type {const} */ (["title", "titleEn"])) if (!set[k]?.trim()) out.push(`${k}: missing`);
  if (!set.about?.te?.trim() || !set.about?.en?.trim()) out.push("about: a line in Telugu (te) and in English (en), for the description");
  const count = storyCount(set);
  if (!Array.isArray(set.stories) || set.stories.length < count.min || set.stories.length > count.max)
    out.push(set.collection ? "stories: 2 to 12 for a collection, in the order they play" : "stories: three, in the order they are told");
  const ids = (set.stories ?? []).map((s) => s.id);
  if (new Set(ids).size !== ids.length) out.push("stories: the same story twice");
  for (const [i, s] of (set.stories ?? []).entries()) {
    const story = stories.get(s.id);
    if (!story) {
      out.push(`stories[${i}]: no story ${s.id} in stories/`);
      continue;
    }
    const n = story.scenes.length;
    const from = s.from ?? 1;
    const to = s.to ?? n;
    if (!Number.isInteger(from) || !Number.isInteger(to) || from < 1 || to > n || from > to) out.push(`stories[${i}] (${s.id}): from and to are scene numbers, 1 to ${n}, from no later than to`);
  }
  if (set.collection) {
    if (set.bridges?.length && set.bridges.length !== ids.length - 1) out.push("bridges: in a collection, none or one before each story but the first");
    if ((set.stories ?? []).some((s) => s.from !== undefined || s.to !== undefined)) out.push("stories: a collection plays whole stories (no from or to)");
  } else if (!Array.isArray(set.bridges) || set.bridges.length !== Math.max(0, ids.length - 1)) out.push("bridges: one before each story but the first");
  if (set.hook !== undefined) {
    const h = set.hook;
    const story = stories.get(h?.id);
    if (!ids.includes(h?.id) || !story) out.push("hook: id is one of the set's stories");
    else if (!(typeof h.from === "number" && typeof h.to === "number" && h.from >= 0 && h.to <= story.narration.seconds && h.to - h.from >= HOOK.min && h.to - h.from <= HOOK.max))
      out.push(`hook: from and to are seconds in ${h.id}'s own narration, ${HOOK.min} to ${HOOK.max} s apart`);
  }
  for (const [i, b] of (set.bridges ?? []).entries()) {
    if (!b.te?.trim()) out.push(`bridges[${i}]: te, the Telugu line, is missing`);
    if (!b.en?.trim()) out.push(`bridges[${i}]: en, the English, is missing`);
    if (b.te && b.te.length > 400) out.push(`bridges[${i}]: one or two lines, not a scene (${b.te.length} characters)`);
    if (!picture(b.img, exists)) out.push(`bridges[${i}]: img is <story>/<picture>, a picture in stories/ (${b.img})`);
  }
  if (set.open !== undefined && !picture(set.open, exists)) out.push(`open: no picture at stories/${set.open}`);
  if (!picture(set.cover, exists)) out.push(`cover: no picture at stories/${set.cover}`);
  if (!set.trailer && !set.proof && !set.collection && !set.madeBeforeTrailers)
    out.push("trailer: missing; every new set opens with one (see \"trailer\" in docs/kathalu/making-a-story.md)");
  if (set.madeBeforeTrailers !== undefined && (set.madeBeforeTrailers !== true || set.trailer)) out.push("madeBeforeTrailers: true, only for Sets A and B, which have no trailer");
  if (set.trailer !== undefined) {
    const tr = set.trailer;
    if (set.hook) out.push("trailer: in place of a hook, not as well");
    if (!tr.te?.trim() || !tr.en?.trim() || tr.te.length > 300) out.push("trailer: te and en, the narrator's line, one or two sentences");
    if (!Array.isArray(tr.clips) || tr.clips.length < 2 || tr.clips.length > 4) out.push("trailer: clips, two to four");
    for (const [i, c] of (tr.clips ?? []).entries()) {
      const story = stories.get(c?.id);
      if (!ids.includes(c?.id) || !story) out.push(`trailer.clips[${i}]: id is one of the set's stories`);
      else if (!(c.from >= 0 && c.to <= story.narration.seconds && c.to - c.from >= TRAILER.clip.min && c.to - c.from <= TRAILER.clip.max))
        out.push(`trailer.clips[${i}]: from and to are seconds in ${c.id}'s own narration, ${TRAILER.clip.min} to ${TRAILER.clip.max} s apart`);
      else if (c.line !== undefined && !clipCues(story, c).some((q) => plain(q[2]).includes(plain(c.line ?? ""))))
        out.push(`trailer.clips[${i}]: ${c.from} to ${c.to} s in ${c.id} doesn't cut its line "${c.line}"`);
    }
    if (!Array.isArray(tr.panels) || tr.panels.length !== 3) out.push("trailer: panels, three");
    for (const [i, pn] of (tr.panels ?? []).entries())
      if (!picture(pn?.img, exists) || !(pn.x >= 0 && pn.x <= 100)) out.push(`trailer.panels[${i}]: img is <story>/<picture> and x a percent across it`);
  }
  if (set.coverBadge !== undefined && set.coverBadge !== "left") out.push("coverBadge: left, or leave it out for the bottom right");
  if (set.coverOneLine !== undefined && typeof set.coverOneLine !== "boolean") out.push("coverOneLine: true keeps a long title on one smaller line, where two would cover a face");
  if (set.search !== undefined && (!set.search.te?.trim() || !set.search.en?.trim() || !Array.isArray(set.search.tags) || !set.search.tags.length))
    out.push("search: { te, en, tags }: extra search words for the description's second line and the tags, such as a festival's");
  if (set.coverEn !== undefined && set.coverEn !== "right" && set.coverEn !== "left" && set.coverEn !== "bottom-left" && set.coverEn !== "none" && !(Number.isInteger(set.coverEn) && set.coverEn >= 0 && set.coverEn <= 600)) out.push("coverEn: right, left, bottom-left, none, or the English band's top in cover pixels (0 to 600)");
  return out;
}

/** The captions a trailer clip overlaps. @param {Story} story @param {{ from: number, to: number }} c */
const clipCues = (story, c) => (story.cues ?? []).filter((q) => q[1] > c.from && q[0] < c.to);
/** Words only, for matching a line to a caption. @param {string} t */
const plain = (t) => t.replace(/[\s"“”'‘’!?,.:;—-]+/g, " ").trim();

/** @param {string | undefined} img @param {(path: string) => boolean} exists */
function picture(img, exists) {
  const m = /^([a-z0-9-]+)\/([\w-]+\.(?:jpg|png))$/.exec(img ?? "");
  return !!m && exists(`${m[1]}/img/${m[2]}`);
}

/** A set's picture (story/picture.jpg) as a path under stories/. @param {string} img */
export const picturePath = (img) => img.replace("/", "/img/");

/**
 * What kind of tales the set is, for the opening card and the cover.
 * @param {StorySet} set @param {Story[]} stories @param {Map<string, { titleEn: string }>} series
 */
export function setKind(set, stories, series) {
  if (set.kind) return set.kind;
  const ids = new Set(stories.map((s) => s.series?.id ?? ""));
  const one = ids.size === 1 ? series.get([...ids][0]) : undefined;
  const n = ["", "One", "Two", "Three", "Four", "Five", "Six", "Seven", "Eight", "Nine", "Ten", "Eleven", "Twelve"][stories.length] ?? String(stories.length);
  return one ? `${n} ${one.titleEn} tales` : `${n} Telugu village tales`;
}

/** Where a story is cut for the set: from its scene `from` to the end of scene `to` (seconds in its own video). @param {Story} story @param {{ from?: number, to?: number }} s */
export function storyRange(story, s) {
  const n = story.scenes.length;
  const from = s.from ?? 1;
  const to = s.to ?? n;
  const start = story.scenes[from - 1].t;
  // The whole story's video runs 3 s past the narration and shows the site's
  // name from 1.5 s after the last caption (tools/lib/video.mjs); the set cuts
  // just before that, so the name doesn't flash up between stories.
  const last = story.cues?.length ? story.cues[story.cues.length - 1][1] : story.narration.seconds;
  const end = to < n ? story.scenes[to].t : Math.min(story.narration.seconds + 3, Math.round((last + 1.4) * 100) / 100);
  return { start, end };
}

/**
 * A story's (or the hook's) `start` and `end` are times in its rendered
 * video; `lead` is how far into that video the story's own clock starts
 * (a collection's stories keep their opening card, INTRO.seconds; a set's
 * have none, 0).
 * @typedef {{ kind: "open", at: number, seconds: number }
 *   | { kind: "story" | "hook", at: number, seconds: number, id: string, start: number, end: number, lead: number }
 *   | { kind: "bridge", at: number, seconds: number, n: number, speech: number }
 *   | { kind: "trailer", at: number, seconds: number, speech: number }
 *   | { kind: "end", at: number, seconds: number }} Part
 */

/**
 * The set's timeline: every part in order, with where it starts in the
 * joined video. Times are rounded to frames so the joins don't drift.
 * @param {StorySet} set @param {Map<string, Story>} stories @param {number[]} speech each bridge's recording, in seconds
 * @param {number} [trailerSpeech] the trailer's line, in seconds, when the set has a trailer
 * @returns {Part[]}
 */
export function setParts(set, stories, speech, trailerSpeech = 0) {
  const frames = (/** @type {number} */ s) => Math.round(s * FPS) / FPS;
  /** @type {Part[]} */
  const parts = [];
  let at = 0;
  /** @param {Part} p */
  const add = (p) => {
    parts.push(p);
    at = frames(at + p.seconds);
  };
  const lead = set.collection ? INTRO.seconds : 0;
  if (set.hook) {
    const h = set.hook;
    add({ kind: "hook", at, id: h.id, start: h.from + lead, end: h.to + lead, lead, seconds: frames(h.to - h.from) });
  }
  if (set.trailer) {
    if (!(trailerSpeech > 0)) throw new Error("The trailer's line has no recording yet");
    add({ kind: "trailer", at, speech: trailerSpeech, seconds: trailerSeconds(set.trailer, trailerSpeech) });
  }
  add({ kind: "open", at, seconds: openSeconds(set) });
  set.stories.forEach((s, i) => {
    if (i > 0 && (!set.collection || set.bridges?.length)) {
      const sp = speech[i - 1];
      if (!(sp > 0)) throw new Error(`Bridge ${i} has no recording yet`);
      add({ kind: "bridge", at, n: i, speech: sp, seconds: frames(BRIDGE.lead + sp + BRIDGE.tail) });
    }
    const story = /** @type {Story} */ (stories.get(s.id));
    const r = storyRange(story, s);
    // A collection's story plays from its own opening card.
    const start = set.collection ? 0 : r.start;
    const end = r.end + lead;
    add({ kind: "story", at, id: s.id, start, end, lead, seconds: frames(end - start) });
  });
  add({ kind: "end", at, seconds: END_SCREEN.seconds });
  return parts;
}

/** The joined video's length. @param {Part[]} parts */
export const setSeconds = (parts) => {
  const last = parts[parts.length - 1];
  return Math.round((last.at + last.seconds) * 100) / 100;
};

/** A time as YouTube's chapters write it: 0:00, 4:05, 1:02:03. @param {number} t */
export function chapterTime(t) {
  const s = Math.floor(t);
  const h = Math.floor(s / 3600);
  const m = Math.floor(s / 60) % 60;
  const ss = String(s % 60).padStart(2, "0");
  return h ? `${h}:${String(m).padStart(2, "0")}:${ss}` : `${m}:${ss}`;
}

/**
 * The chapters: one for each story, from the bridge that leads into it (the
 * first from 0:00, with the opening). YouTube wants the first at 0:00, at
 * least three, and each 10 seconds or more.
 * @param {Part[]} parts @param {Map<string, Story>} stories
 */
export function chapters(parts, stories) {
  /** @type {{ t: number, id: string, line: string }[]} */
  const out = [];
  parts.forEach((p, i) => {
    if (p.kind !== "story") return;
    const prev = parts[i - 1];
    const t = out.length === 0 ? 0 : prev?.kind === "bridge" ? prev.at : p.at;
    const s = /** @type {Story} */ (stories.get(p.id));
    out.push({ t, id: p.id, line: `${chapterTime(t)} ${s.titleEn} · ${s.title}` });
  });
  return out;
}

/**
 * The set's captions as SubRip: each story's own, moved to its place in the
 * joined video, and each bridge's line while it is spoken.
 * @param {Part[]} parts @param {StorySet} set @param {Map<string, Story>} stories
 * @param {(story: Story) => (text: string) => string} latin English letters for a story's words
 */
export function setSrt(parts, set, stories, latin) {
  /** @type {[number, number, string][]} */
  const cues = [];
  /** @type {string[]} */
  const lat = [];
  const r2 = (/** @type {number} */ x) => Math.round(x * 100) / 100;
  for (const [i, p] of parts.entries()) {
    if (p.kind === "story" || p.kind === "hook") {
      const s = /** @type {Story} */ (stories.get(p.id));
      const l = latin(s);
      for (const c of s.cues) {
        const [a, b] = [c[0] + p.lead, c[1] + p.lead];
        if (a < p.start - 0.05 || a >= p.end) continue;
        cues.push([r2(p.at + a - p.start), r2(p.at + Math.min(b, p.end) - p.start), c[2]]);
        lat.push(l(c[2]));
      }
    }
    if (p.kind === "trailer" && set.trailer) {
      const tr = set.trailer;
      const at = p.at + p.seconds - TRAILER.tail - p.speech;
      cues.push([r2(at), r2(at + p.speech), tr.te]);
      lat.push(latin(/** @type {Story} */ (stories.get(set.stories[0].id)))(tr.te));
    }
    if (p.kind === "bridge") {
      const b = set.bridges[p.n - 1];
      const next = parts[i + 1];
      const l = latin(/** @type {Story} */ (stories.get(next?.kind === "story" ? next.id : "")));
      cues.push([r2(p.at + BRIDGE.lead), r2(p.at + BRIDGE.lead + p.speech), b.te]);
      lat.push(l(b.te));
    }
  }
  return buildSrt(cues, lat);
}

/** Text safe inside an ASS event. @param {string} text */
const assText = (text) => text.replace(/\\/g, "＼").replace(/[{}]/g, "").replace(/\n/g, " ");

/**
 * The opening card's words, as subtitles: the set's Telugu title large, the
 * English title and what kind of tales under it, and the channel, as the
 * single story's opening card has them.
 * With `list`, the stories the video holds, numbered under the titles, and
 * the card stays up `seconds` (openSeconds) so they can be read.
 * @param {{ title: string, titleEn: string, kind: string, list?: { te: string, en: string }[], seconds?: number }} s
 */
export function openAss(s) {
  const fad = "\\fad(600,700)";
  const secs = s.seconds ?? SET_OPEN.seconds;
  const [a, b] = ["0:00:00.30", `0:00:0${(secs - 0.1).toFixed(2)}`];
  const list = s.list ?? [];
  // With a list, the titles move up and the list goes under them.
  const y = list.length ? { box: 450, boxH: 360, te: 175, en: 300, kind: 365, first: 470, gap: 92 } : { box: 330, boxH: 230, te: 250, en: 390, kind: 470, first: 0, gap: 0 };
  const ev = (/** @type {number} */ layer, /** @type {string} */ style, /** @type {string} */ text, start = a) => `Dialogue: ${layer},${start},${b},${style},,0,0,0,,${text}`;
  return `${[
    "[Script Info]",
    "ScriptType: v4.00+",
    "PlayResX: 1920",
    "PlayResY: 1080",
    "WrapStyle: 0",
    "ScaledBorderAndShadow: yes",
    "",
    "[V4+ Styles]",
    "Format: Name, Fontname, Fontsize, PrimaryColour, SecondaryColour, OutlineColour, BackColour, Bold, Italic, Underline, StrikeOut, ScaleX, ScaleY, Spacing, Angle, BorderStyle, Outline, Shadow, Alignment, MarginL, MarginR, MarginV, Encoding",
    `Style: Card,Noto Sans Telugu,${[...s.title].length > 18 ? 112 : 140},&H00E0F6FF,&H00FFFFFF,&H001A1F5B,&H64000000,-1,0,0,0,100,100,0,0,1,9,4,5,0,0,0,1`,
    "Style: CardEn,Alegreya Sans,62,&H00E0F6FF,&H00FFFFFF,&H001A1F5B,&H64000000,-1,0,0,0,100,100,0,0,1,5,3,5,0,0,0,1",
    "Style: Kind,Alegreya Sans,50,&H0080D8F3,&H00FFFFFF,&H001A1F5B,&H64000000,-1,0,0,0,100,100,0,0,1,4,2,5,0,0,0,1",
    "Style: List,Noto Sans Telugu,54,&H00E0F6FF,&H00FFFFFF,&H001A1F5B,&H64000000,-1,0,0,0,100,100,0,0,1,4,2,5,0,0,0,1",
    "Style: Channel,Noto Sans Telugu,60,&H00E0F6FF,&H00FFFFFF,&H001F2A8A,&H00000000,-1,0,0,0,100,100,0,0,3,14,0,2,0,0,48,1",
    "",
    "[Events]",
    "Format: Layer, Start, End, Style, Name, MarginL, MarginR, MarginV, Effect, Text",
    ev(0, "Card", `{\\pos(960,${y.box})\\p1\\bord0\\shad0\\1c&H000000&\\1a&HA0&\\blur40${fad}}m -820 -${y.boxH} l 820 -${y.boxH} l 820 ${y.boxH} l -820 ${y.boxH}{\\p0}`),
    ev(1, "Card", `{\\pos(960,${y.te})${fad}}${assText(s.title)}`),
    ev(1, "CardEn", `{\\pos(960,${y.en})${fad}}${assText(s.titleEn)}`, "0:00:00.60"),
    ev(1, "Kind", `{\\pos(960,${y.kind})${fad}}${assText(s.kind)}`, "0:00:00.90"),
    ...list.map((l, i) =>
      ev(1, "List", `{\\pos(960,${y.first + i * y.gap})${fad}}${i + 1}. ${assText(l.te)}  {\\fnAlegreya Sans\\fs48}·  ${assText(l.en)}`, `0:00:0${(1.4 + i * 0.6).toFixed(2)}`),
    ),
    ev(1, "Channel", `{${fad}}తెలుగు కథల మండపం  {\\fnAlegreya Sans\\fs54}·  Telugu Kathala Mandapam`),
  ].join("\n")}\n`;
}

/**
 * The hook's tag, so it reads as a preview and not a bad join (the owner's
 * catch, Set C, 2026-12-21): "త్వరలో · Coming up" and the story it is from,
 * in the top left corner for the whole hook.
 * @param {{ te: string, en: string }} story the hook's story's titles
 * @param {number} seconds the hook's length
 */
export function hookAss(story, seconds) {
  const fad = "\\fad(400,400)";
  const end = `0:00:${(seconds - 0.05).toFixed(2).padStart(5, "0")}`;
  return `${[
    "[Script Info]",
    "ScriptType: v4.00+",
    "PlayResX: 1920",
    "PlayResY: 1080",
    "WrapStyle: 0",
    "ScaledBorderAndShadow: yes",
    "",
    "[V4+ Styles]",
    "Format: Name, Fontname, Fontsize, PrimaryColour, SecondaryColour, OutlineColour, BackColour, Bold, Italic, Underline, StrikeOut, ScaleX, ScaleY, Spacing, Angle, BorderStyle, Outline, Shadow, Alignment, MarginL, MarginR, MarginV, Encoding",
    "Style: Tag,Noto Sans Telugu,58,&H00E0F6FF,&H00FFFFFF,&H001F2A8A,&H00000000,-1,0,0,0,100,100,0,0,3,16,0,7,56,0,48,1",
    "Style: From,Noto Sans Telugu,44,&H00E0F6FF,&H00FFFFFF,&H001A1F5B,&H64000000,-1,0,0,0,100,100,0,0,1,4,2,7,64,0,150,1",
    "",
    "[Events]",
    "Format: Layer, Start, End, Style, Name, MarginL, MarginR, MarginV, Effect, Text",
    `Dialogue: 1,0:00:00.20,${end},Tag,,0,0,0,,{${fad}}త్వరలో  {\\fnAlegreya Sans\\fs52}·  Coming up`,
    `Dialogue: 1,0:00:00.50,${end},From,,0,0,0,,{${fad}}${assText(story.te)}  {\\fnAlegreya Sans\\fs40}·  ${assText(story.en)}`,
  ].join("\n")}\n`;
}

/**
 * The trailer's words over its panels: each story's Telugu title at the foot
 * of its panel, as the panel fades in.
 * @param {string[]} titles the three stories' Telugu titles
 */
export function panelsAss(titles) {
  const w = (1920 - TRAILER.gap * 4) / 3;
  return `${[
    "[Script Info]",
    "ScriptType: v4.00+",
    "PlayResX: 1920",
    "PlayResY: 1080",
    "WrapStyle: 0",
    "ScaledBorderAndShadow: yes",
    "",
    "[V4+ Styles]",
    "Format: Name, Fontname, Fontsize, PrimaryColour, SecondaryColour, OutlineColour, BackColour, Bold, Italic, Underline, StrikeOut, ScaleX, ScaleY, Spacing, Angle, BorderStyle, Outline, Shadow, Alignment, MarginL, MarginR, MarginV, Encoding",
    "Style: Panel,Noto Sans Telugu,66,&H00E0F6FF,&H00FFFFFF,&H001A1F5B,&H64000000,-1,0,0,0,100,100,0,0,1,6,3,2,0,0,0,1",
    "Style: Channel,Noto Sans Telugu,60,&H00E0F6FF,&H00FFFFFF,&H001F2A8A,&H00000000,-1,0,0,0,100,100,0,0,3,14,0,8,0,0,56,1",
    "",
    "[Events]",
    "Format: Layer, Start, End, Style, Name, MarginL, MarginR, MarginV, Effect, Text",
    ...titles.map((te, i) => {
      const x = Math.round(TRAILER.gap + i * (w + TRAILER.gap) + w / 2);
      const start = (0.3 + i * TRAILER.stagger).toFixed(2);
      return `Dialogue: 1,0:00:0${start},0:00:59.00,Panel,,0,0,0,,{\\pos(${x},1020)\\fad(400,0)}${assText(te)}`;
    }),
    // The channel's badge over the panels, as on the opening card.
    "Dialogue: 2,0:00:00.20,0:00:59.00,Channel,,0,0,0,,{\\fad(500,0)}తెలుగు కథల మండపం  {\\fnAlegreya Sans\\fs54}·  Telugu Kathala Mandapam",
  ].join("\n")}\n`;
}

/**
 * The trailer's panels: three pictures (inputs 0 to 2) side by side on the
 * vermilion page, each a tall slice centred at its x%, fading in one after
 * another with a slow push, the titles (ass), and the narrator's line
 * (input 3) after the channel's veena (input 4) has begun under it.
 * @param {{ x: number }[]} panels @param {number} seconds @param {string} ass @param {string} fonts
 */
export function panelsGraph(panels, seconds, ass, fonts) {
  const w = Math.round((1920 - TRAILER.gap * 4) / 3);
  const h = 1080 - TRAILER.gap * 2;
  const frames = Math.round(seconds * FPS);
  const lines = panels.map((pn, i) => {
    // The picture at panel height, cut to the panel's width round its x%.
    const sw = Math.round((h * 16) / 9);
    const cx = Math.min(Math.max(Math.round((pn.x / 100) * sw - w / 2), 0), sw - w);
    const z = `min(1+0.06*on/${frames},1.06)`;
    return `[${i}:v]scale=${sw * 2}:${h * 2},crop=${w * 2}:${h * 2}:${cx * 2}:0,setsar=1,zoompan=z='${z}':x='iw/2-(iw/zoom/2)':y='ih/2-(ih/zoom/2)':d=${frames}:s=${w}x${h}:fps=${FPS},format=yuva420p,fade=t=in:st=${(i * TRAILER.stagger).toFixed(2)}:d=0.5:alpha=1[p${i}]`;
  });
  const x = (/** @type {number} */ i) => TRAILER.gap + i * (w + TRAILER.gap);
  return [
    ...lines,
    `color=c=0xB8231A:s=${SIZE}:r=${FPS}:d=${seconds}[bg]`,
    `[bg][p0]overlay=${x(0)}:${TRAILER.gap}[b0]`,
    `[b0][p1]overlay=${x(1)}:${TRAILER.gap}[b1]`,
    `[b1][p2]overlay=${x(2)}:${TRAILER.gap},ass='${esc(ass)}':fontsdir='${esc(fonts)}':shaping=complex,format=yuv420p,trim=duration=${seconds}[vout]`,
    `[3:a]aresample=44100,aformat=channel_layouts=stereo,adelay=${Math.round(TRAILER.lead * 1000)}:all=1,apad,atrim=0:${seconds}[line]`,
    `[4:a]aresample=44100,aformat=channel_layouts=stereo,volume=${TRAILER.veena},apad,atrim=0:${seconds}[veena]`,
    `[line][veena]amix=inputs=2:normalize=0:duration=first[aout]`,
  ].join(";\n");
}

/**
 * The trailer joined: its clips (inputs 0 to n-1) and its panels (input n),
 * each with a quick fade, one after another.
 * The clips carry a corner tag, "నేటి కథల్లో · In today's episode" (ass),
 * so they read as a preview of the episode, not a bad join.
 * @param {number[]} seconds each piece's length, the panels last
 * @param {string} [ass] the tag's subtitles @param {string} [fonts]
 */
export function trailerGraph(seconds, ass, fonts) {
  const FMT = "aformat=sample_rates=44100:channel_layouts=stereo";
  const f = TRAILER.fade;
  const lines = seconds.map((d, i) =>
    [
      `[${i}:v]scale=${SIZE.replace("x", ":")},setsar=1,fps=${FPS},format=yuv420p,trim=duration=${d},setpts=PTS-STARTPTS,fade=t=in:st=0:d=${f},fade=t=out:st=${(d - f).toFixed(3)}:d=${f}[v${i}]`,
      `[${i}:a]aresample=44100,${FMT},apad,atrim=0:${d},asetpts=PTS-STARTPTS,afade=t=in:st=0:d=${f},afade=t=out:st=${(d - f).toFixed(3)}:d=${f}[a${i}]`,
    ].join(";\n"),
  );
  const join = `${seconds.map((_, i) => `[v${i}][a${i}]`).join("")}concat=n=${seconds.length}:v=1:a=1`;
  if (!ass || !fonts) return [...lines, `${join}[vout][aout]`].join(";\n");
  return [...lines, `${join}[vj][aout]`, `[vj]ass='${esc(ass)}':fontsdir='${esc(fonts)}':shaping=complex[vout]`].join(";\n");
}

/**
 * The trailer's corner tag, in the top left over its clips (the owner's
 * call, Set C, 2026-12-21), gone before the panels.
 * @param {number} clips the clips' length together, in seconds
 */
export function trailerAss(clips) {
  const end = `0:00:${(clips - 0.1).toFixed(2).padStart(5, "0")}`;
  return `${[
    "[Script Info]",
    "ScriptType: v4.00+",
    "PlayResX: 1920",
    "PlayResY: 1080",
    "WrapStyle: 0",
    "ScaledBorderAndShadow: yes",
    "",
    "[V4+ Styles]",
    "Format: Name, Fontname, Fontsize, PrimaryColour, SecondaryColour, OutlineColour, BackColour, Bold, Italic, Underline, StrikeOut, ScaleX, ScaleY, Spacing, Angle, BorderStyle, Outline, Shadow, Alignment, MarginL, MarginR, MarginV, Encoding",
    "Style: Tag,Noto Sans Telugu,58,&H00E0F6FF,&H00FFFFFF,&H001F2A8A,&H00000000,-1,0,0,0,100,100,0,0,3,16,0,7,56,0,48,1",
    "",
    "[Events]",
    "Format: Layer, Start, End, Style, Name, MarginL, MarginR, MarginV, Effect, Text",
    `Dialogue: 1,0:00:00.10,${end},Tag,,0,0,0,,{\\fad(300,300)}నేటి కథల్లో  {\\fnAlegreya Sans\\fs52}·  In today's episode`,
  ].join("\n")}\n`;
}

/** A path safe inside an ffmpeg filter option. @param {string} p */
const esc = (p) => p.replace(/[\\':]/g, (c) => `\\${c}`);

/**
 * The opening card's ffmpeg graph: the picture (input 0) on a slow push in,
 * the words, and the veena (input 1), all fading in from black.
 * @param {string} ass @param {string} fonts
 */
export function openGraph(ass, fonts, seconds = SET_OPEN.seconds, dim = false) {
  // Under a list of stories the painting goes dark, so the words read at phone size.
  const dark = dim ? ",colorchannelmixer=rr=0.38:gg=0.34:bb=0.34" : "";
  const frames = Math.round(seconds * FPS);
  const e = camExpr([1, 0, 0, 1.06, 0, -2], frames);
  return [
    `[0:v]scale=5504:3072,setsar=1,zoompan=z='${e.z}':x='${e.x}':y='${e.y}':d=${frames}:s=${SIZE}:fps=${FPS}${dark},ass='${esc(ass)}':fontsdir='${esc(fonts)}':shaping=complex,format=yuv420p,trim=duration=${seconds}[vout]`,
    `[1:a]aresample=44100,volume=${INTRO.volume},apad,atrim=0:${seconds}[aout]`,
  ].join(";\n");
}

/**
 * A bridge's ffmpeg graph: the picture (input 0) on a slow push in, the
 * narrated line (input 1) after a short quiet, then quiet to the end.
 * @param {number} seconds the bridge's length
 */
export function bridgeGraph(seconds) {
  const frames = Math.round(seconds * FPS);
  const e = camExpr([1.02, 0, 0, 1.1, 0, 0], frames);
  return [
    `[0:v]scale=5504:3072,setsar=1,zoompan=z='${e.z}':x='${e.x}':y='${e.y}':d=${frames}:s=${SIZE}:fps=${FPS},format=yuv420p,trim=duration=${seconds}[vout]`,
    `[1:a]aresample=44100,adelay=${Math.round(BRIDGE.lead * 1000)}:all=1,apad,atrim=0:${seconds}[aout]`,
  ].join(";\n");
}

/**
 * The join: every part (input i is parts[i], a story's already cut to its
 * range with -ss and -t) made the same size, rate and sound, faded in from
 * black and out to black, and joined end to end. The end screen fades in
 * only, as the single story's does.
 * @param {Part[]} parts
 */
export function joinGraph(parts) {
  const FMT = "aformat=sample_rates=44100:channel_layouts=stereo";
  const lines = parts.map((p, i) => {
    const d = p.seconds;
    const out = p.kind === "end" ? "" : `,fade=t=out:st=${(d - JOIN_FADE).toFixed(3)}:d=${JOIN_FADE}`;
    const aout = p.kind === "end" ? "" : `,afade=t=out:st=${(d - JOIN_FADE).toFixed(3)}:d=${JOIN_FADE}`;
    const fin = p.kind === "end" ? END_SCREEN.fadeIn : JOIN_FADE;
    return [
      `[${i}:v]scale=${SIZE.replace("x", ":")},setsar=1,fps=${FPS},format=yuv420p,trim=duration=${d},setpts=PTS-STARTPTS,fade=t=in:st=0:d=${fin}${out}[v${i}]`,
      `[${i}:a]aresample=44100,${FMT},apad,atrim=0:${d},asetpts=PTS-STARTPTS,afade=t=in:st=0:d=${fin}${aout}[a${i}]`,
    ].join(";\n");
  });
  const ins = parts.map((_, i) => `[v${i}][a${i}]`).join("");
  return [...lines, `${ins}concat=n=${parts.length}:v=1:a=1[vout][aout]`].join(";\n");
}

/** What the owner read of a set: the bridges' Telugu and who reads them. @param {StorySet} set */
export const bridgesHash = (set) =>
  createHash("sha256")
    .update(JSON.stringify([set.voice ?? SET_VOICE, set.bridges.map((b) => b.te), ...(set.trailer ? [set.trailer.te] : [])]))
    .digest("hex")
    .slice(0, 16);

/**
 * A set may go to YouTube unless it is a proof: a set made from stories
 * already on the channel, to check the joining, never to upload.
 * @param {StorySet} set
 */
export function uploadable(set) {
  if (set.proof) throw new Error(`${set.id} is a proof set (proof: true): it is never uploaded. Its stories are already on the channel.`);
  return true;
}
