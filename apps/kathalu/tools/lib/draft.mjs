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
//   who: veerayya, children
//   paint: what the picture shows, for the painter
//   alt: the picture's alt text
//   te: the Telugu; a speaker's id just before a quote gives it their voice:
//       వీరయ్య ఇలా అన్నాడు: [veerayya] "చూస్తూ ఉండండి."
//   en: the English line

import { createHash } from "node:crypto";
import { existsSync, readFileSync } from "node:fs";

import { EFFECTS, SUMMARY_MAX, THEMES } from "../../scripts/story.mjs";

/**
 * @typedef {{ who: string, text: string }} SpokenLine a stretch of the Telugu and who says it (NARRATOR, or a speaker under Voices)
 * @typedef {{ fx: string, cam: number[], who: string[], paint: string, alt: string, te: string, en: string, speakers: string[], lines: SpokenLine[], badMarks: string[] }} DraftScene
 * @typedef {{ id: string, look: string }} DraftCharacter
 * @typedef {{
 *   id: string, title: string, titleEn: string, number: number, published: string, themes: string[],
 *   summary: string, description: string, place: string, moral: string,
 *   series?: { id: string, part: number }, youtube?: string, cover?: number, coverEn?: number, style?: string, voice: string, direction: string[],
 *   characters: DraftCharacter[], translit: Record<string, string>, voices: Record<string, string>, scenes: DraftScene[]
 * }} Draft
 */

const HEAD_KEYS = ["id", "title", "titleEn", "number", "published", "themes", "series", "summary", "description", "place", "moral", "youtube", "cover", "coverEn", "style", "voice", "direction"];
const SCENE_KEYS = ["fx", "cam", "who", "paint", "alt", "te", "en"];
const KEY = /^([A-Za-z]+):\s*(.*)$/;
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
  /** @type {Record<string, string>[]} */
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
    ...(one("coverEn") ? { coverEn: Number(one("coverEn")) } : {}),
    ...(one("style") ? { style: one("style") } : {}),
    voice: one("voice") || "Kore",
    direction: (head.direction ?? []).map((d) => d.trim()).filter(Boolean),
    characters,
    translit,
    voices,
    scenes: scenes.map((s) => ({
      fx: (s.fx ?? "").trim(),
      cam: (s.cam ?? "").trim().split(/[\s,]+/).filter(Boolean).map(Number),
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
  if (d.coverEn !== undefined && !(Number.isInteger(d.coverEn) && d.coverEn >= 200 && d.coverEn <= 560)) out.push("coverEn is how far down the YouTube cover (720 high) its English line goes: 200 to 560");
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
    if (s.te && /[A-Za-z]/.test(s.te)) out.push(`${at}: te has English letters in it`);
    for (const w of s.who) if (!chars.has(w)) out.push(`${at}: who names "${w}", who is not under Characters`);
    for (const b of s.badMarks) out.push(`${at}: the speaker mark ${b} should be an id under Voices just before a quote: [veerayya] "..."`);
    for (const w of new Set(s.speakers)) if (!(w in d.voices)) out.push(`${at}: "${w}" speaks a line but has no voice under Voices`);
    if (new Set(s.speakers).size > 9) out.push(`${at}: more than nine speakers besides the narrator in one scene`);
  });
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
