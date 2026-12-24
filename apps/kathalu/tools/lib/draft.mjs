// @ts-check
// A story draft (draft.md): everything a story needs before it is painted,
// recorded and timed. Plain text, one "key: value" per line; a value carries
// on over the lines below it until the next key or heading.
//
//   title: చిల్లు కుండ
//   titleEn: The Leaky Pot
//   id: chillu-kunda
//   ...
//   ## Characters
//   - veerayya: Veerayya Tata, an old village potter ...
//   ## Spellings
//   - వీరయ్య: Veerayya
//   ## Voices
//   - veerayya: Algenib
//   ## Scene 1
//   fx: heat
//   cam: 1.04 0 0 1.22 -8 4
//   move: veerayya 1.3 0 12   (optional: a second camera move, from the start
//                              of veerayya's first line here, or "move: 3 …"
//                              from the scene's third sentence)
//   cut: black                (optional: fade through black into this scene,
//                              where the story jumps in time or place)
//   area: flame 73 30 6 12    (optional, one or two: a moving area, kind and
//                              box x% y% w% h% of the picture: flame, water,
//                              smoke, leaves, cloth)
//   light: glow 75 40         (optional, one or two: glow x% y%, dusk, dawn,
//                              flash <who|n>, shadow <who|n> x% y% w% h%)
//   beat: before 4 28 8 54 62: the thin man grins
//                             (optional, two a story at most: a second
//                              version of the picture, repainted inside the
//                              box x% y% w% h% with this one change, shown
//                              until (before) or from (after) a speaker's
//                              first line or sentence n, crossfaded; about 5p)
//   depth: the two running men (optional: who to lift off the background so
//                              they drift against it as the camera moves;
//                              wide outdoor scenes only; about 5p)
//   who: veerayya, children
//   paint: what the picture shows, for the painter
//   alt: the picture's alt text
//   te: the Telugu; a speaker's id just before a quote gives it their voice:
//       వీరయ్య ఇలా అన్నాడు: [veerayya] "చూస్తూ ఉండండి."
//   en: the English line

import { createHash } from "node:crypto";
import { existsSync, readFileSync } from "node:fs";

import { AREAS, EFFECTS, isBox, LIGHTS, SUMMARY_MAX, THEMES } from "../../scripts/story.mjs";

/**
 * @typedef {{ who: string, text: string }} SpokenLine a stretch of the Telugu and who says it (NARRATOR, or a speaker under Voices)
 * @typedef {{ kind: string, words: string[] }} DraftLight a light line: its kind and the words after it
 * @typedef {{ fx: string, cam: number[], cut: string, move: { from: string, to: number[] } | null, areas: { kind: string, box: number[] }[], light: DraftLight[], beat: { before: boolean, from: string, box: number[], change: string } | null, depth: string, who: string[], paint: string, alt: string, te: string, en: string, speakers: string[], lines: SpokenLine[], badMarks: string[] }} DraftScene
 * @typedef {{ id: string, look: string }} DraftCharacter
 * @typedef {{
 *   id: string, title: string, titleEn: string, number: number, published: string, themes: string[],
 *   summary: string, description: string, place: string, moral: string,
 *   series?: { id: string, part: number }, youtube?: string, cover?: number, coverEn?: number | "right" | "left" | "bottom-left" | "none", coverOneLine?: boolean, style?: string, voice: string, direction: string[],
 *   characters: DraftCharacter[], translit: Record<string, string>, voices: Record<string, string>, scenes: DraftScene[]
 * }} Draft
 */

const HEAD_KEYS = ["id", "title", "titleEn", "number", "published", "themes", "series", "summary", "description", "place", "moral", "youtube", "cover", "coverEn", "coverOneLine", "style", "voice", "direction"];
const SCENE_KEYS = ["fx", "cam", "cut", "move", "area", "light", "beat", "depth", "who", "paint", "alt", "te", "en"];
const KEY = /^([A-Za-z]+):\s*(.*)$/;
// Scene keys that can come more than once.
const MANY = ["area", "light"];
// Who reads everything that is not marked as someone's line.
export const NARRATOR = "narrator";
// A speaker mark: an id in square brackets just before a quote.
const MARK = /\[([^\]]*)\]\s*/g;
const MARKED_QUOTE = /\[([a-z0-9-]+)\]\s*"([^"]*)"/g;

/**
 * A scene's Telugu with its speaker marks: the Telugu as it is shown (marks
 * taken out), who speaks in order, and the lines to record. A marked line is
 * the words inside its quote; the narrator reads the rest, the quote marks
 * left out of what is spoken. A mark not just before a quote is a bad mark.
 * @param {string} marked
 */
export function splitSpeakers(marked) {
  const te = marked.replace(/\[([a-z0-9-]+)\]\s*(?=")/g, "").replace(/\s+/g, " ").trim();
  /** @type {string[]} */
  const speakers = [];
  /** @type {SpokenLine[]} */
  const lines = [];
  const narrate = (/** @type {string} */ text) => {
    const t = text.replace(/\s+/g, " ").trim();
    if (t) lines.push({ who: NARRATOR, text: t });
  };
  let from = 0;
  for (const m of marked.matchAll(MARKED_QUOTE)) {
    narrate(marked.slice(from, m.index));
    speakers.push(m[1]);
    lines.push({ who: m[1], text: m[2].trim() });
    from = (m.index ?? 0) + m[0].length;
  }
  narrate(marked.slice(from));
  const badMarks = [...marked.replace(MARKED_QUOTE, "").matchAll(MARK)].map((m) => m[0].trim());
  return { te, speakers, lines, badMarks };
}

/** Reads draft.md text into a Draft. Throws on a line it can't place. @param {string} text @returns {Draft} */
export function parseDraft(text) {
  /** @type {Record<string, string[]>} */
  const head = {};
  /** @type {Record<string, any>[]} */
  const scenes = [];
  /** @type {DraftCharacter[]} */
  const characters = [];
  /** @type {Record<string, string>} */
  const translit = {};
  /** @type {Record<string, string>} */
  const voices = {};
  let section = "head";
  /** @type {{ to: Record<string, any>, key: string } | null} */
  let open = null;
  const lines = text.replace(/\r/g, "").split("\n");
  lines.forEach((raw, n) => {
    const line = raw.trim();
    const where = `draft.md line ${n + 1}`;
    // A blank line ends a value; a comment is skipped.
    if (!line) open = null;
    if (!line || line.startsWith("<!--")) return;
    const h = /^##\s+(.*)$/.exec(line);
    if (h) {
      open = null;
      const name = h[1].trim().toLowerCase();
      if (name === "characters" || name === "spellings" || name === "voices") section = name;
      else if (/^scene\s+\d+$/.test(name)) {
        if (Number(name.split(/\s+/)[1]) !== scenes.length + 1) throw new Error(`${where}: scenes go in order, so this should be Scene ${scenes.length + 1}`);
        section = "scene";
        scenes.push({});
      } else throw new Error(`${where}: unknown heading "${h[1]}" (Characters, Spellings, Voices or Scene N)`);
      return;
    }
    if (line.startsWith("# ")) return; // a title line for the reader
    if (section === "characters" || section === "spellings" || section === "voices") {
      const m = /^-\s*([^:]+?)\s*:\s*(.*)$/.exec(line) ?? /^-\s*(\S+)\s*$/.exec(line);
      if (!m) throw new Error(`${where}: under ${section}, write "- name: ..."`);
      if (section === "characters") characters.push({ id: m[1], look: m[2] ?? "" });
      else if (section === "voices") voices[m[1]] = (m[2] ?? "").trim();
      else translit[m[1]] = m[2] ?? "";
      return;
    }
    const k = KEY.exec(line);
    if (k && (section === "head" ? HEAD_KEYS : SCENE_KEYS).includes(k[1])) {
      if (section === "head") {
        (head[k[1]] ??= []).push(k[2]);
        open = { to: head[k[1]], key: k[1] };
      } else {
        const scene = scenes[scenes.length - 1];
        if (MANY.includes(k[1])) {
          const list = /** @type {string[]} */ (/** @type {unknown} */ ((scene[k[1]] ??= /** @type {any} */ ([]))));
          list.push(k[2]);
          open = { to: list, key: k[1] };
          return;
        }
        if (k[1] in scene) throw new Error(`${where}: scene ${scenes.length} already has ${k[1]}`);
        scene[k[1]] = k[2];
        open = { to: scene, key: k[1] };
      }
      return;
    }
    if (!open) throw new Error(`${where}: "${line.slice(0, 40)}" belongs to no key (keys: ${(section === "head" ? HEAD_KEYS : SCENE_KEYS).join(", ")})`);
    // Carries on the value above. The Telugu keeps its paragraph breaks out:
    // a scene is one paragraph.
    if (Array.isArray(open.to)) open.to[open.to.length - 1] += ` ${line}`;
    else open.to[open.key] = `${open.to[open.key]} ${line}`.trim();
  });

  const one = (/** @type {string} */ key) => (head[key]?.[0] ?? "").trim();
  const series = one("series");
  const sm = /^([a-z0-9-]+)\s+(\d+)$/.exec(series);
  return {
    id: one("id"),
    title: one("title"),
    titleEn: one("titleEn"),
    number: Number(one("number")),
    published: one("published"),
    themes: one("themes").split(/[,\s]+/).filter(Boolean),
    summary: one("summary"),
    description: one("description"),
    place: one("place"),
    moral: one("moral"),
    ...(series ? { series: sm ? { id: sm[1], part: Number(sm[2]) } : { id: series, part: NaN } } : {}),
    ...(one("youtube") ? { youtube: one("youtube") } : {}),
    ...(one("cover") ? { cover: Number(one("cover")) } : {}),
    ...(one("coverOneLine") === "true" ? { coverOneLine: true } : {}),
    ...(one("coverEn") ? { coverEn: one("coverEn") === "right" ? "right" : one("coverEn") === "left" ? "left" : one("coverEn") === "bottom-left" ? "bottom-left" : one("coverEn") === "none" ? "none" : Number(one("coverEn")) } : {}),
    ...(one("style") ? { style: one("style") } : {}),
    voice: one("voice") || "Kore",
    direction: (head.direction ?? []).map((d) => d.trim()).filter(Boolean),
    characters,
    translit,
    voices,
    scenes: scenes.map((s) => ({
      fx: (s.fx ?? "").trim(),
      cam: (s.cam ?? "").trim().split(/[\s,]+/).filter(Boolean).map(Number),
      cut: (s.cut ?? "").trim(),
      move: parseMove(s.move),
      areas: (s.area ?? []).map((/** @type {string} */ a) => {
        const [kind, ...box] = a.trim().split(/[\s,]+/);
        return { kind, box: box.map(Number) };
      }),
      light: (s.light ?? []).map((/** @type {string} */ l) => {
        const [kind, ...words] = l.trim().split(/[\s,]+/);
        return { kind, words };
      }),
      beat: parseBeat(s.beat),
      depth: (s.depth ?? "").trim(),
      who: (s.who ?? "").split(/[,\s]+/).filter(Boolean),
      paint: (s.paint ?? "").trim(),
      alt: (s.alt ?? "").trim(),
      ...splitSpeakers((s.te ?? "").trim()),
      en: (s.en ?? "").trim(),
    })),
  };
}

/** Every problem with a draft, as sentences; empty if none. @param {Draft} d */
export function draftProblems(d) {
  const out = [];
  const themeIds = THEMES.map((t) => t.id);
  if (!/^[a-z0-9]+(-[a-z0-9]+)*$/.test(d.id)) out.push("id is the story's folder name: lower case words joined by -");
  for (const key of /** @type {const} */ (["title", "titleEn", "summary", "description", "place", "moral"])) if (!d[key]) out.push(`${key} is missing`);
  if (d.summary.length > SUMMARY_MAX) out.push(`summary is ${d.summary.length} characters; keep it to ${SUMMARY_MAX}`);
  if (!Number.isInteger(d.number) || d.number < 1) out.push("number is the story's place in the library: 1, 2, 3…");
  if (!/^\d{4}-\d{2}-\d{2}$/.test(d.published) || Number.isNaN(Date.parse(d.published))) out.push("published is a date, YYYY-MM-DD");
  if (!d.themes.length) out.push(`themes needs one or more of: ${themeIds.join(", ")}`);
  for (const t of d.themes) if (!themeIds.includes(t)) out.push(`unknown theme "${t}" (one of: ${themeIds.join(", ")})`);
  if (d.series && !Number.isInteger(d.series.part)) out.push('series is "<id> <part>", such as "tenali 3"');
  if (d.cover !== undefined && (!Number.isInteger(d.cover) || d.cover < 1 || d.cover > d.scenes.length)) out.push("cover is the number of the scene whose picture stands for the story");
  if (d.coverEn !== undefined && d.coverEn !== "right" && d.coverEn !== "left" && d.coverEn !== "bottom-left" && d.coverEn !== "none" && !(Number.isInteger(d.coverEn) && d.coverEn >= 200 && d.coverEn <= 560)) out.push("coverEn is how far down the YouTube cover (720 high) its English line goes: 200 to 560, right for the top right corner, left for the middle of the left edge, or bottom-left for the bottom left corner, or none for no English band");
  for (const [te, lat] of Object.entries(d.translit)) {
    if (!/^[ఀ-౿]+$/.test(te)) out.push(`spellings: "${te}" should be one Telugu word`);
    if (!/^[A-Za-z'-]+$/.test(lat)) out.push(`spellings: "${te}" should be spelled in plain English letters`);
  }
  const chars = new Set(d.characters.map((c) => c.id));
  if (d.scenes.length < 2) out.push("it needs at least two scenes");
  d.scenes.forEach((s, i) => {
    const at = `scene ${i + 1}`;
    if (!EFFECTS.includes(s.fx)) out.push(`${at}: fx is one of ${EFFECTS.join(", ")}`);
    if (s.cam.length !== 6 || s.cam.some((v) => !Number.isFinite(v)) || s.cam[0] < 1 || s.cam[3] < 1) out.push(`${at}: cam is six numbers, "scale x% y% scale x% y%", scales 1 or more`);
    for (const key of /** @type {const} */ (["paint", "alt", "te", "en"])) if (!s[key]) out.push(`${at}: ${key} is missing`);
    if (s.cut && (s.cut !== "black" || i === 0)) out.push(`${at}: cut is "black", to fade through black into a scene where the story jumps in time or place (not the first)`);
    if (s.move) {
      const [sc, x, y] = s.move.to;
      if (s.move.to.length !== 3 || [sc, x, y].some((v) => !Number.isFinite(v)) || sc < 1) out.push(`${at}: move is "<who or sentence number> scale x% y%", such as "move: veerayya 1.3 0 12", scale 1 or more`);
      else if (!/^\d+$/.test(s.move.from) && !s.speakers.includes(s.move.from)) out.push(`${at}: move starts at "${s.move.from}", who has no line in this scene (give a speaker with a marked line here, or a sentence number)`);
      else if (s.move.from === "1") out.push(`${at}: move from sentence 1 is the scene's start: change cam instead`);
    }
    if (s.areas.length > 2) out.push(`${at}: one or two moving areas a scene, no more`);
    for (const a of s.areas) if (!AREAS.includes(a.kind) || !isBox(a.box)) out.push(`${at}: area is "<kind> x% y% w% h%", kind one of ${AREAS.join(", ")}, the box inside the picture`);
    if (s.light.length > 2) out.push(`${at}: one or two light layers a scene, no more`);
    const from = (/** @type {string | undefined} */ w) => w !== undefined && (/^\d+$/.test(w) || s.speakers.includes(w));
    for (const l of s.light) {
      const nums = l.words.slice(l.kind === "glow" ? 0 : 1).map(Number);
      if (!LIGHTS.includes(l.kind)) out.push(`${at}: light is one of ${LIGHTS.join(", ")}`);
      else if (l.kind === "glow" && !(nums.length === 2 && nums.every((v) => Number.isFinite(v) && v >= 0 && v <= 100))) out.push(`${at}: light: glow x% y%, where the lamp or fire is`);
      else if ((l.kind === "dusk" || l.kind === "dawn") && l.words.length) out.push(`${at}: light: ${l.kind} takes nothing after it`);
      else if ((l.kind === "flash" || l.kind === "shadow") && !from(l.words[0])) out.push(`${at}: light: ${l.kind} starts at a speaker with a line in this scene, or a sentence number`);
      else if (l.kind === "flash" && l.words.length !== 1) out.push(`${at}: light: flash <who or sentence number>`);
      else if (l.kind === "shadow" && !isBox(nums)) out.push(`${at}: light: shadow <who or sentence number> x% y% w% h%, the box it passes across`);
    }
    if (s.beat) {
      const b = s.beat;
      if (!b.change || !isBox(b.box) || !/^(before|after)$/.test(b.from.split(" ")[0])) out.push(`${at}: beat is "<before|after> <who or sentence number> x% y% w% h%: the one change", such as "beat: after 3 20 10 40 60: he grins"`);
      else if (!from(b.from.split(" ")[1])) out.push(`${at}: beat starts at a speaker with a line in this scene, or a sentence number`);
      else if (b.from.split(" ")[1] === "1" && !b.before) out.push(`${at}: a beat after sentence 1 is the whole scene: repaint the picture instead`);
      if (s.areas.length || s.depth) out.push(`${at}: a beat goes in a scene without moving areas or depth`);
    }
    if (s.depth && s.areas.length) out.push(`${at}: depth goes in a scene without moving areas`);
    if (s.te && /[A-Za-z]/.test(s.te)) out.push(`${at}: te has English letters in it`);
    for (const w of s.who) if (!chars.has(w)) out.push(`${at}: who names "${w}", who is not under Characters`);
    for (const b of s.badMarks) out.push(`${at}: the speaker mark ${b} should be an id under Voices just before a quote: [veerayya] "..."`);
    for (const w of new Set(s.speakers)) if (!(w in d.voices)) out.push(`${at}: "${w}" speaks a line but has no voice under Voices`);
    if (new Set(s.speakers).size > 9) out.push(`${at}: more than nine speakers besides the narrator in one scene`);
  });
  if (d.scenes.filter((s) => s.beat).length > 2) out.push("two beats a story at most");
  for (const [who, voice] of Object.entries(d.voices)) {
    if (who === NARRATOR) out.push(`voices: the narrator's voice is the draft's voice: line, not one under Voices`);
    else if (!/^[a-z0-9]+(-[a-z0-9]+)*$/.test(who)) out.push(`voices: "${who}" should be an id: lower case words joined by -`);
    if (!/^[A-Z][a-z]+$/.test(voice)) out.push(`voices: "${who}" needs a Gemini voice name, such as Algenib`);
  }
  return out;
}

// Words that say who spoke: "అన్నాడు", "అని అడిగింది" and the like.
const SAID = /(అన్నాడు|అంది|అన్నది|అన్నారు|అడిగాడు|అడిగింది|అడిగారు|అనుకుంది|అనుకున్నాడు|అనుకున్నారు)$/;

/**
 * Speech tags after a voiced quote ("…," అన్నాడు, "…"). With character
 * voices the voice already says who speaks, and a tag after the quote breaks
 * it into character, narrator, character: say the tag before the quote and
 * keep the quote in one piece, or leave the tag out. Warnings, not problems:
 * the owner decides, and older stories have some.
 * @param {Draft} d
 */
export function speechTagWarnings(d) {
  /** @type {string[]} */
  const out = [];
  d.scenes.forEach((s, i) => {
    s.lines.forEach((l, j) => {
      const before = s.lines[j - 1];
      if (l.who !== NARRATOR || !before || before.who === NARRATOR) return;
      const first = l.text.split(/[.,!?;:]/)[0].trim();
      const words = first.split(/\s+/).filter(Boolean);
      // A tag that leads into the next speaker's quote is said before it: fine.
      const after = s.lines[j + 1];
      if (after && after.who !== before.who && /[,:]$/.test(l.text.trim()) && l.text.trim().slice(0, -1).trim() === first) return;
      if (words[0] === "అని" || (words.length <= 4 && words.some((w) => SAID.test(w))))
        out.push(`scene ${i + 1}: "${first}" after ${before.who}'s quote: say it before the quote, or leave it out`);
    });
  });
  return out;
}

/** A scene's move line, "<who or n> scale x y", or null. @param {string | undefined} text */
function parseMove(text) {
  const words = (text ?? "").trim().split(/[\s,]+/).filter(Boolean);
  if (!words.length) return null;
  return { from: words[0], to: words.slice(1).map(Number) };
}

/** A scene's beat line, "<before|after> <who or n> x y w h: change", or null. @param {string | undefined} text */
function parseBeat(text) {
  const t = (text ?? "").trim();
  if (!t) return null;
  const colon = t.indexOf(":");
  const words = (colon < 0 ? t : t.slice(0, colon)).split(/[\s,]+/).filter(Boolean);
  return { before: words[0] === "before", from: words.slice(0, 2).join(" "), box: words.slice(2).map(Number), change: colon < 0 ? "" : t.slice(colon + 1).trim() };
}

/** Words to match a line against a caption: no quotes, no punctuation. @param {string} text */
const bare = (text) => text.replace(/["“”‘’'.,!?;:—-]/g, " ").replace(/\s+/g, " ").trim();

/**
 * When a scene's second camera move starts, from the recording's captions:
 * the start of its nth sentence, or the moment the speaker's first line in
 * the scene starts, read off the caption it is in (a quote inside a longer
 * sentence starts that far along it, by its letters). Null if the line
 * can't be found in the captions.
 * @param {DraftScene} scene @param {[number, number, string][]} cues the scene's own captions
 */
export function moveStart(scene, cues) {
  return scene.move ? lineStart(scene, scene.move.from, cues) : null;
}

/**
 * When something starts in a scene: the start of its nth sentence (`from`
 * a number), or the moment a speaker's first line in it starts.
 * @param {DraftScene} scene @param {string} from @param {[number, number, string][]} cues the scene's own captions
 */
export function lineStart(scene, from, cues) {
  if (!cues.length) return null;
  if (/^\d+$/.test(from)) {
    const c = cues[Number(from) - 1];
    return c ? c[0] : null;
  }
  const line = scene.lines.find((l) => l.who === from);
  if (!line) return null;
  const head = bare(line.text).split(" ").slice(0, 3).join(" ");
  for (const [start, end, text] of cues) {
    const b = bare(text);
    const at = b.indexOf(head);
    if (at >= 0) return Math.round((start + ((end - start) * at) / Math.max(1, b.length)) * 100) / 100;
  }
  return null;
}

/**
 * The staging of each scene in story.json, from the draft and the scene
 * times: its effect, camera, cut, second move, moving areas and light.
 * @param {Draft} d @param {number[]} times @param {[number, number, string][]} cues @param {number} seconds
 */
export function staging(d, times, cues, seconds) {
  return d.scenes.map((s, i) => {
    const end = times[i + 1] ?? seconds;
    const own = cues.filter((c) => c[0] >= times[i] - 0.2 && c[0] < end - 0.2);
    const at = moveStart(s, own);
    if (s.move && at === null) throw new Error(`scene ${i + 1}: can't find where the move starts ("${s.move.from}") in the captions`);
    const light = s.light.map(/** @returns {import("../../scripts/story.mjs").Light} */ (l) => {
      if (l.kind === "glow") return { kind: l.kind, at: l.words.map(Number) };
      if (l.kind !== "flash" && l.kind !== "shadow") return { kind: l.kind };
      const t = lineStart(s, l.words[0], own);
      if (t === null) throw new Error(`scene ${i + 1}: can't find where the ${l.kind} starts ("${l.words[0]}") in the captions`);
      return { kind: l.kind, t, ...(l.kind === "shadow" ? { box: l.words.slice(1).map(Number) } : {}) };
    });
    const bt = s.beat ? lineStart(s, s.beat.from.split(" ")[1], own) : null;
    if (s.beat && bt === null) throw new Error(`scene ${i + 1}: can't find where the beat is ("${s.beat.from}") in the captions`);
    return {
      fx: s.fx,
      cam: s.cam,
      ...(s.cut ? { cut: s.cut } : {}),
      ...(s.move && at !== null ? { move: [at, ...s.move.to] } : {}),
      ...(s.areas.length ? { areas: s.areas } : {}),
      ...(light.length ? { light } : {}),
      ...(s.beat && bt !== null ? { beat: { img: `s${i + 1}b.jpg`, t: bt, ...(s.beat.before ? { before: true } : {}) } } : {}),
      ...(s.depth ? { depth: { back: `s${i + 1}-back.jpg`, front: `s${i + 1}-front.png` } } : {}),
    };
  });
}

/** Reads and checks a draft file. Throws with every problem. @param {string} path */
export function loadDraft(path) {
  if (!existsSync(path)) throw new Error(`No draft at ${path}. Start one with: pnpm story new <id>`);
  const draft = parseDraft(readFileSync(path, "utf8"));
  const problems = draftProblems(draft);
  if (problems.length) throw new Error(`Draft problems:\n${problems.join("\n")}`);
  return draft;
}

/**
 * The words the owner reads before a story is recorded: the title, the moral
 * and every scene's Telugu, with who speaks each marked line. Any change to
 * them needs a new read. (A story with no marks hashes as it did before marks.)
 * @param {Draft} d
 */
export function teluguHash(d) {
  const text = [d.title, d.moral, ...d.scenes.map((s) => (s.speakers.length ? `${s.te} [${s.speakers.join(",")}]` : s.te))].join("\n");
  return createHash("sha256").update(text).digest("hex").slice(0, 16);
}

/** Whether the draft gives any line to a voice other than the narrator's. @param {Draft} d */
export const hasVoices = (d) => d.scenes.some((s) => s.speakers.length > 0);

/**
 * One scene's recording request: its lines, and the voice of everyone in
 * them. The service wants two voices at least, so a scene the narrator tells
 * alone lists one more voice from the story, which says nothing.
 * @param {Draft} d @param {DraftScene} scene
 */
export function castFor(d, scene) {
  /** @type {Record<string, string>} */
  const voices = { [NARRATOR]: d.voice };
  for (const w of scene.speakers) voices[w] = d.voices[w];
  if (Object.keys(voices).length < 2) {
    const [other, voice] = Object.entries(d.voices).find(([, v]) => v !== d.voice) ?? ["listener", d.voice === "Puck" ? "Charon" : "Puck"];
    voices[other] = voice;
  }
  return { lines: scene.lines, voices };
}

/** A new draft, to fill in. @param {string} id @param {number} number @param {string} today */
export function template(id, number, today) {
  const scene = (/** @type {number} */ n) => `## Scene ${n}

fx: ${n === 1 ? "sun" : "clouds"}
cam: 1.04 0 0 1.2 -6 3
who: hero
paint: What the picture shows, for the painter: where, when, who is there and doing what, the light.
alt: The same, shorter, for someone who can't see it.
te: తెలుగు కథ, ఈ దృశ్యం.
en: The English line for this scene.
`;
  return `# A new Kathalu story

<!-- Fill in every line, then: pnpm story check ${id}. See docs/kathalu/making-a-story.md. -->

id: ${id}
title: తెలుగు పేరు
titleEn: The English title
number: ${number}
published: ${today}
themes: kind
summary: One line for its card, ${SUMMARY_MAX} characters at most.
description: Two sentences for search engines and link previews.
place: The village, and when, in a few words
moral: కథ నీతి, ఒక వాక్యంలో.
direction: Tell the opening slowly, with wonder.

## Characters

- hero: Who they are and how they look: age, build, face, hair, clothes, colours. The painter copies this every time.

## Spellings

${scene(1)}
${scene(2)}`;
}
