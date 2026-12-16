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
//   ## Scene 1
//   fx: heat
//   cam: 1.04 0 0 1.22 -8 4
//   who: veerayya, children
//   paint: what the picture shows, for the painter
//   alt: the picture's alt text
//   te: the Telugu
//   en: the English line

import { createHash } from "node:crypto";
import { existsSync, readFileSync } from "node:fs";

import { EFFECTS, SUMMARY_MAX, THEMES } from "../../scripts/story.mjs";

/**
 * @typedef {{ fx: string, cam: number[], who: string[], paint: string, alt: string, te: string, en: string }} DraftScene
 * @typedef {{ id: string, look: string }} DraftCharacter
 * @typedef {{
 *   id: string, title: string, titleEn: string, number: number, published: string, themes: string[],
 *   summary: string, description: string, place: string, moral: string,
 *   series?: { id: string, part: number }, youtube?: string, style?: string, voice: string, direction: string[],
 *   characters: DraftCharacter[], translit: Record<string, string>, scenes: DraftScene[]
 * }} Draft
 */

const HEAD_KEYS = ["id", "title", "titleEn", "number", "published", "themes", "series", "summary", "description", "place", "moral", "youtube", "style", "voice", "direction"];
const SCENE_KEYS = ["fx", "cam", "who", "paint", "alt", "te", "en"];
const KEY = /^([A-Za-z]+):\s*(.*)$/;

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
      if (name === "characters" || name === "spellings") section = name;
      else if (/^scene\s+\d+$/.test(name)) {
        if (Number(name.split(/\s+/)[1]) !== scenes.length + 1) throw new Error(`${where}: scenes go in order, so this should be Scene ${scenes.length + 1}`);
        section = "scene";
        scenes.push({});
      } else throw new Error(`${where}: unknown heading "${h[1]}" (Characters, Spellings or Scene N)`);
      return;
    }
    if (line.startsWith("# ")) return; // a title line for the reader
    if (section === "characters" || section === "spellings") {
      const m = /^-\s*([^:]+?)\s*:\s*(.*)$/.exec(line) ?? /^-\s*(\S+)\s*$/.exec(line);
      if (!m) throw new Error(`${where}: under ${section}, write "- name: ..."`);
      if (section === "characters") characters.push({ id: m[1], look: m[2] ?? "" });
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
    ...(one("style") ? { style: one("style") } : {}),
    voice: one("voice") || "Kore",
    direction: (head.direction ?? []).map((d) => d.trim()).filter(Boolean),
    characters,
    translit,
    scenes: scenes.map((s) => ({
      fx: (s.fx ?? "").trim(),
      cam: (s.cam ?? "").trim().split(/[\s,]+/).filter(Boolean).map(Number),
      who: (s.who ?? "").split(/[,\s]+/).filter(Boolean),
      paint: (s.paint ?? "").trim(),
      alt: (s.alt ?? "").trim(),
      te: (s.te ?? "").trim(),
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
 * and every scene's Telugu. Any change to them needs a new read.
 * @param {Draft} d
 */
export function teluguHash(d) {
  const text = [d.title, d.moral, ...d.scenes.map((s) => s.te)].join("\n");
  return createHash("sha256").update(text).digest("hex").slice(0, 16);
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
