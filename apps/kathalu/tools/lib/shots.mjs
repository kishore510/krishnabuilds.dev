// @ts-check
// A story's shot list (shots.md, beside its draft.md): the extra pictures to
// paint and the cut, many camera shots a scene, like a film. Plain text:
//
//   ## Words                      (optional: a phrase used in several briefs)
//   - avakaya: real Andhra mango pickle, chunky green-skinned pieces ...
//   ## Pictures
//   - 4b: 4: Close, looking down into the jar: {avakaya}
//   - 4c: 4 malli subbamma: The two women, heads together ...
//   - 8x: 8 edit: Change: the rice is mixed orange-red with {avakaya}
//   - knock: clip s1: He pounds on the door, three heavy knocks ...
//   ## Scene 4
//   - 0 4a 1.25 60 40 > 1.06 50 50 | black | dust
//   - 4.3 4b 1.3 45 50 > 1.05 50 50
//   - #3 s4 1.75 58 32 > 1.9 58 30 | area smoke 62 14 7 48 | light glow 50 88
//
// A picture is its name, the scene it belongs to and who is in it (their
// character sheets go with it), then the brief. `edit` repaints the scene's
// picture with one change; `clip <picture>` is a moving 8 second shot.
// A shot is when it starts (seconds into its scene, or #n, its nth
// sentence, or #n+1.5), a picture (s4 is the scene's own painting), then
// from and to: scale and the point it looks at, x% y% of the picture. A
// straight cut unless it says `fade` (a crossfade) or `black`.
// This module only reads and works out; tools/story.mjs paints and writes.

import { AREAS, EFFECTS, isBox, LIGHTS } from "../../scripts/story.mjs";

/**
 * @typedef {{ name: string, kind: "shot" | "edit" | "clip", scene: number, of: string, who: string[], brief: string }} Picture `scene` for a shot or an edit, `of` (a picture's name) for a clip
 * @typedef {{ at: string, img: string, from: number[], to: number[], cut: "fade" | "black" | "hard", fx: string, areas: { kind: string, box: number[] }[], light: { kind: string, at?: number[], after?: number }[], clip: string, sound: number, line: number }} CutShot
 * @typedef {{ pictures: Picture[], scenes: CutShot[][] }} ShotList
 * @typedef {import("../../scripts/story.mjs").Shot} Shot
 */

/** A scene's own painting, or its beat's. */
const OWN = /^s\d+b?$/;
const NAME = /^[a-z0-9]+(-[a-z0-9]+)*$/;
const AT = /^(\d+(\.\d+)?|#\d+(\+\d+(\.\d+)?)?)$/;
const round = (/** @type {number} */ v) => Math.round(v * 100) / 100;

/** Reads shots.md. Throws on a line it can't place. @param {string} text @returns {ShotList} */
export function parseShots(text) {
  /** @type {Record<string, string>} */
  const words = {};
  /** @type {{ line: number, text: string }[]} */
  const pics = [];
  /** @type {CutShot[][]} */
  const scenes = [];
  let section = "";
  /** @type {{ line: number, text: string } | null} */
  let open = null;
  /** @type {{ line: number, text: string }[]} */
  const phrases = [];
  // Comments go, their lines stay, so a problem names the right line.
  const plain = text.replace(/\r/g, "").replace(/<!--[\s\S]*?-->/g, (c) => c.replace(/[^\n]/g, ""));
  plain.split("\n").forEach((raw, n) => {
    const line = raw.trim();
    const where = `shots.md line ${n + 1}`;
    if (!line) open = null;
    if (!line || line.startsWith("# ")) return;
    const h = /^##\s+(.*)$/.exec(line);
    if (h) {
      open = null;
      section = h[1].trim().toLowerCase();
      const m = /^scene\s+(\d+)$/.exec(section);
      if (m) {
        if (Number(m[1]) !== scenes.length + 1) throw new Error(`${where}: scenes go in order, so this should be Scene ${scenes.length + 1}`);
        scenes.push([]);
        section = "scene";
      } else if (section !== "words" && section !== "pictures") throw new Error(`${where}: unknown heading "${h[1]}" (Words, Pictures or Scene N)`);
      return;
    }
    if (line.startsWith("- ")) {
      const item = { line: n + 1, text: line.slice(2).trim() };
      if (section === "scene") scenes[scenes.length - 1].push(parseCut(item.text, n + 1));
      else if (section === "words") phrases.push((open = item));
      else if (section === "pictures") pics.push((open = item));
      else throw new Error(`${where}: goes under Words, Pictures or Scene N`);
    } else if (open) open.text += ` ${line}`;
    else throw new Error(`${where}: "${line.slice(0, 40)}" should start with "- "`);
  });
  for (const p of phrases) {
    const m = /^([a-z0-9-]+)\s*:\s*(.+)$/.exec(p.text);
    if (!m) throw new Error(`shots.md line ${p.line}: under Words, write "- name: the phrase"`);
    words[m[1]] = m[2];
  }
  const pictures = pics.map(({ line, text: t }) => {
    const m = /^(\S+)\s*:\s*([^:]*?)\s*:\s*(.+)$/.exec(t);
    if (!m) throw new Error(`shots.md line ${line}: a picture is "- name: <scene> [who ...]: the brief"`);
    const brief = m[3].replace(/\{([a-z0-9-]+)\}/g, (_, w) => {
      if (!(w in words)) throw new Error(`shots.md line ${line}: {${w}} is not under Words`);
      return words[w];
    });
    const [first, ...rest] = m[2].split(/[\s,]+/).filter(Boolean);
    if (first === "clip") return { name: m[1], kind: /** @type {const} */ ("clip"), scene: 0, of: rest.join(" "), who: [], brief };
    const edit = rest[0] === "edit";
    return { name: m[1], kind: edit ? /** @type {const} */ ("edit") : /** @type {const} */ ("shot"), scene: Number(first), of: "", who: edit ? rest.slice(1) : rest, brief };
  });
  return { pictures, scenes };
}

/** One line of the cut. @param {string} text @param {number} line @returns {CutShot} */
function parseCut(text, line) {
  const bad = (/** @type {string} */ why) => new Error(`shots.md line ${line}: ${why}`);
  const [head, ...opts] = text.split("|").map((p) => p.trim());
  const [a, b, ...more] = head.split(">").map((p) => p.trim().split(/\s+/));
  const from = a.slice(2).map(Number);
  const to = (b ?? []).map(Number);
  if (more.length || !AT.test(a[0]) || from.length !== 3 || to.length !== 3 || [...from, ...to].some((v) => !Number.isFinite(v))) throw bad('a shot is "- <seconds or #sentence> <picture> <scale x% y%> > <scale x% y%>"');
  /** @type {CutShot} */
  const s = { at: a[0], img: a[1], from, to, cut: "hard", fx: "none", areas: [], light: [], clip: "", sound: 0, line };
  for (const o of opts) {
    const [w, ...v] = o.split(/\s+/);
    if (w === "fade" || w === "black") s.cut = w;
    else if (EFFECTS.includes(w)) s.fx = w;
    else if (w === "area") s.areas.push({ kind: v[0], box: v.slice(1).map(Number) });
    else if (w === "light") s.light.push({ kind: v[0], ...(v[0] === "flash" ? { after: Number(v[1]) } : v.length > 1 ? { at: v.slice(1).map(Number) } : {}) });
    else if (w === "clip") {
      s.clip = v[0] ?? "";
      s.sound = Number(v[1] ?? 0);
    } else throw bad(`unknown "${o}" (fade, black, an effect, area, light or clip)`);
  }
  return s;
}

/** Every problem with a shot list, as sentences; empty if none. @param {ShotList} list @param {number} sceneCount @param {string[]} people */
export function shotListProblems(list, sceneCount, people) {
  const out = [];
  const byName = new Map(list.pictures.map((p) => [p.name, p]));
  const isPicture = (/** @type {string} */ n) => (OWN.test(n) && parseInt(n.slice(1), 10) >= 1 && parseInt(n.slice(1), 10) <= sceneCount) || (byName.has(n) && byName.get(n)?.kind !== "clip");
  if (byName.size !== list.pictures.length) out.push("two pictures have the same name");
  for (const p of list.pictures) {
    if (!NAME.test(p.name) || OWN.test(p.name)) out.push(`picture "${p.name}": a name is lower case letters, numbers and -, and not a scene's own (s4)`);
    if (p.kind === "clip" ? !isPicture(p.of) : !Number.isInteger(p.scene) || p.scene < 1 || p.scene > sceneCount) out.push(`picture ${p.name}: ${p.kind === "clip" ? `clip moves a picture, and "${p.of}" is not one` : `there is no scene ${p.scene}`}`);
    for (const w of p.who) if (!people.includes(w)) out.push(`picture ${p.name}: "${w}" is not under Characters in the draft`);
  }
  if (list.scenes.length !== sceneCount) out.push(`the cut has ${list.scenes.length} scenes and the story ${sceneCount}`);
  list.scenes.forEach((shots, i) => {
    if (shots[0]?.at !== "0" && shots[0]?.at !== "#1") out.push(`scene ${i + 1}: its first shot starts at 0`);
    for (const s of shots) {
      const at = `line ${s.line}`;
      if (!isPicture(s.img)) out.push(`${at}: no picture "${s.img}" under Pictures`);
      if (s.from[0] < 1 || s.to[0] < 1) out.push(`${at}: a scale is 1 or more`);
      if (s.clip && byName.get(s.clip)?.kind !== "clip") out.push(`${at}: no clip "${s.clip}" under Pictures`);
      if (!(s.sound >= 0 && s.sound <= 1)) out.push(`${at}: a clip's sound is 0 to 1`);
      if (s.areas.some((a) => !AREAS.includes(a.kind) || !isBox(a.box))) out.push(`${at}: area is "<kind> x% y% w% h%", kind one of ${AREAS.join(", ")}`);
      if (s.light.some((l) => !LIGHTS.includes(l.kind) || l.kind === "shadow" || (l.kind === "flash" && !(Number(l.after) >= 0)) || (l.kind === "glow" && l.at?.length !== 2))) out.push(`${at}: light is glow x% y%, dusk, dawn, or flash <seconds into the shot>`);
    }
  });
  const used = new Set(list.scenes.flat().flatMap((s) => [s.img, s.clip]));
  for (const p of list.pictures) if (!used.has(p.name) && list.scenes.length) out.push(`picture ${p.name} is in no shot: cut it in, or leave it out before it is paid for`);
  return out;
}

/** The file a picture has in the story's img/. @param {string} name */
export const pictureFile = (name) => (OWN.test(name) ? `${name}.jpg` : `p-${name}.jpg`);

/** The camera for a scale and the point it looks at: the shift that centres it, no edge showing. @param {number[]} v */
function camera([z, x, y]) {
  const most = (z - 1) * 50;
  const shift = (/** @type {number} */ p) => round(Math.max(-most, Math.min(most, (50 - p) * z))) + 0;
  return [z, shift(x), shift(y)];
}

/**
 * The shots for story.json, timed from the recording.
 * @param {ShotList} list @param {number[]} times the scenes' starts @param {[number, number, string][]} cues @param {number} seconds
 * @returns {Shot[]}
 */
export function cutShots(list, times, cues, seconds) {
  /** @type {Shot[]} */
  const out = [];
  list.scenes.forEach((shots, i) => {
    const end = times[i + 1] ?? seconds;
    const own = cues.filter((c) => c[0] >= times[i] - 0.2 && c[0] < end - 0.2);
    shots.forEach((s, k) => {
      const m = /^#(\d+)(?:\+(.*))?$/.exec(s.at);
      if (m && !own[Number(m[1]) - 1]) throw new Error(`shots.md line ${s.line}: scene ${i + 1} has ${own.length} sentences, no #${m[1]}`);
      const t = k === 0 ? times[i] : round(m ? own[Number(m[1]) - 1][0] + Number(m[2] ?? 0) : times[i] + Number(s.at));
      if (k && t >= end) throw new Error(`shots.md line ${s.line}: starts at ${t} s, after scene ${i + 1} ends (${end} s)`);
      if (out.length && t <= out[out.length - 1].t) throw new Error(`shots.md line ${s.line}: starts at ${t} s, not after the shot before it`);
      out.push({
        t,
        img: pictureFile(s.img),
        fx: s.fx,
        cam: [...camera(s.from), ...camera(s.to)],
        ...(out.length && s.cut !== "fade" ? { cut: s.cut } : {}),
        ...(s.areas.length ? { areas: s.areas } : {}),
        ...(s.light.length ? { light: s.light.map(({ after, ...l }) => (after === undefined ? l : { ...l, t: round(t + after) })) } : {}),
        ...(s.clip ? { clip: s.clip, ...(s.sound ? { sound: s.sound } : {}) } : {}),
      });
    });
  });
  return out;
}

/**
 * The prompt for a picture. The scene's own painting goes first, then the
 * sheets of the people in it.
 * @param {Picture} p @param {string[]} looks each person's id and look, in the sheets' order
 */
export function shotPrompt(p, looks) {
  if (p.kind === "edit") return `Repaint the first picture exactly as it is, the same size, layout, people, faces, clothes, place, light and painting style, with only this change.\n${p.brief}\nNo text or letters.`;
  return [
    "The first picture is one moment of a Telugu village story. Paint a NEW CAMERA SHOT from the same moment, the way a film cuts from the wide shot to a closer one. Keep the same place, light and time of day and exactly the same painting style; do not copy the first picture's layout.",
    ...(looks.length ? [`The other pictures are character sheets, in this order: ${looks.join("; ")}. Each person must match their sheet's face, hair, clothes and jewellery exactly.`] : []),
    p.brief,
    "Drawn sharp and rich, strong light and depth. Each person appears only once, and nobody is added who is not named. Natural hands with five fingers. A wide landscape picture, 16:9. No text, letters, numbers, captions, borders or frames.",
  ].join("\n");
}

/** The prompt for a moving shot. @param {Picture} p */
export const clipPrompt = (p) => `Animate this painting as an 8 second shot for a storybook film. Keep the painted style, colours, clothes and composition exactly as they are. ${p.brief} Nobody new comes in. Nobody speaks: no voices, no words, no music. No text.`;
