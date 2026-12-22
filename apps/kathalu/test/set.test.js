import { existsSync, readdirSync, readFileSync } from "node:fs";

import { describe, expect, it } from "vitest";

import { APP_DIR, loadSeries, loadStories } from "../scripts/story.mjs";
import { latinFor } from "../scripts/translit.mjs";
import { BRIDGE, bridgeGraph, bridgesHash, chapters, chapterTime, hookAss, joinGraph, openAss, openGraph, openSeconds, SET_OPEN, setKind, setParts, setProblems, setSeconds, setSrt, storyRange, uploadable } from "../tools/lib/set.mjs";
import { END_SCREEN } from "../tools/lib/video.mjs";
import { setMetadata, tagsLength } from "../tools/lib/youtube.mjs";

const all = new Map(loadStories().map((s) => [s.story.id, s.story]));
const exists = (/** @type {string} */ p) => existsSync(`${APP_DIR}stories/${p}`);
const proof = JSON.parse(readFileSync(`${APP_DIR}sets/proof-tenali.json`, "utf8"));
const stories = new Map(proof.stories.map((/** @type {{ id: string }} */ s) => [s.id, all.get(s.id)]));
const speech = [9.4, 7.1];
const parts = setParts(proof, stories, speech);

describe("sets/", () => {
  it("every set file is a set with no problems, named by its id", () => {
    for (const f of readdirSync(`${APP_DIR}sets/`).filter((x) => x.endsWith(".json"))) {
      const set = JSON.parse(readFileSync(`${APP_DIR}sets/${f}`, "utf8"));
      expect(set.id).toBe(f.replace(/\.json$/, ""));
      expect(setProblems(set, all, exists)).toEqual([]);
    }
  });

  it("a new three-story set needs a trailer, and a clip's line must be the words it cuts", () => {
    const setC = JSON.parse(readFileSync(`${APP_DIR}sets/aaru-ruchulu.json`, "utf8"));
    const { trailer, ...bare } = setC;
    expect(setProblems(bare, all, exists).join()).toMatch(/trailer: missing/);
    expect(setProblems({ ...bare, madeBeforeTrailers: true }, all, exists)).toEqual([]);
    expect(setProblems({ ...setC, madeBeforeTrailers: true }, all, exists).join()).toMatch(/madeBeforeTrailers/);
    const wrong = { ...trailer, clips: [{ ...trailer.clips[0], line: "ఉగాది పచ్చడి" }, ...trailer.clips.slice(1)] };
    expect(setProblems({ ...setC, trailer: wrong }, all, exists).join()).toMatch(/doesn't cut its line/);
  });

  it("the proof set is never uploaded", () => {
    expect(() => uploadable(proof)).toThrow(/proof set/);
    expect(uploadable({ ...proof, proof: undefined })).toBe(true);
  });

  it("finds what is wrong", () => {
    const bad = { ...proof, id: "Bad Id", stories: [{ id: "nope" }, { id: "rayala-sabha", from: 3, to: 2 }], bridges: [{ te: "", en: "x", img: "rayala-sabha/s99.jpg" }], cover: "x.jpg" };
    const found = setProblems(bad, all, exists).join("\n");
    expect(found).toMatch(/id:/);
    expect(found).toMatch(/three/);
    expect(found).toMatch(/no story nope/);
    expect(found).toMatch(/from and to/);
    expect(found).toMatch(/te, the Telugu line/);
    expect(found).toMatch(/bridges\[0\]: img/);
    expect(found).toMatch(/cover:/);
  });

  it("a change to a bridge's Telugu or the voice needs a new read", () => {
    const h = bridgesHash(proof);
    expect(bridgesHash({ ...proof })).toBe(h);
    expect(bridgesHash({ ...proof, voice: "Kore" })).not.toBe(h);
    expect(bridgesHash({ ...proof, bridges: [{ ...proof.bridges[0], te: `${proof.bridges[0].te} ` }, proof.bridges[1]] })).not.toBe(h);
    // The English isn't read for the recording.
    expect(bridgesHash({ ...proof, bridges: [{ ...proof.bridges[0], en: "other" }, proof.bridges[1]] })).toBe(h);
  });
});

describe("the set's video", () => {
  it("opens, tells the three with a bridge before the second and third, and ends once", () => {
    expect(parts.map((p) => (p.kind === "story" ? p.id : p.kind))).toEqual(["open", "rayala-sabha", "bridge", "dongala-thota", "bridge", "pilli-paalu", "end"]);
    for (let i = 1; i < parts.length; i++) expect(parts[i].at).toBeCloseTo(parts[i - 1].at + parts[i - 1].seconds, 1);
    expect(parts[0].seconds).toBe(SET_OPEN.list);
    expect(parts.at(-1)?.seconds).toBe(END_SCREEN.seconds);
    const b = parts[2];
    expect(b.kind === "bridge" && b.seconds).toBeCloseTo(BRIDGE.lead + speech[0] + BRIDGE.tail, 1);
    expect(setSeconds(parts)).toBeGreaterThan(600);
  });

  it("refuses to plan a bridge with no recording", () => {
    expect(() => setParts(proof, stories, [9])).toThrow(/Bridge 2/);
  });

  it("cuts a story to its scenes, to leave out each page's own frame", () => {
    const s = /** @type {import("../scripts/story.mjs").Story} */ (all.get("rayala-sabha"));
    // Cut before the site's name, which the story's own video shows 1.5 s after its last caption.
    const last = s.cues[s.cues.length - 1][1];
    expect(storyRange(s, {}).end).toBeCloseTo(Math.min(s.narration.seconds + 3, last + 1.4), 2);
    expect(storyRange(s, {}).end).toBeLessThan(last + 1.5);
    expect(storyRange(s, { from: 2, to: 9 })).toEqual({ start: s.scenes[1].t, end: s.scenes[9].t });
  });

  it("has a chapter for each story, the first at 0:00, each from its bridge", () => {
    const ch = chapters(parts, stories);
    expect(ch.map((c) => c.id)).toEqual(["rayala-sabha", "dongala-thota", "pilli-paalu"]);
    expect(ch[0].line.startsWith("0:00 How Tenali Came to the Court · ")).toBe(true);
    expect(ch[1].t).toBe(parts[2].at);
    // YouTube wants each chapter 10 s or more.
    for (let i = 1; i < ch.length; i++) expect(ch[i].t - ch[i - 1].t).toBeGreaterThan(10);
    expect(chapterTime(0)).toBe("0:00");
    expect(chapterTime(245.7)).toBe("4:05");
    expect(chapterTime(3723)).toBe("1:02:03");
  });

  it("moves each story's captions to its place, and captions the bridges", () => {
    const srt = setSrt(parts, proof, stories, (s) => latinFor(s));
    const blocks = srt.trim().split("\n\n");
    const total = [...stories.values()].reduce((n, s) => n + s.cues.length, 0);
    expect(blocks.length).toBe(total + 2);
    const second = /** @type {import("../scripts/story.mjs").Story} */ (all.get("dongala-thota"));
    const at = blocks.findIndex((b) => b.includes(second.cues[0][2]));
    expect(blocks[at - 1]).toContain(proof.bridges[0].te);
    // The bridge's English letters come from the story it leads into.
    expect(blocks[at - 1]).toContain("Ramakrishna");
    const start = (/** @type {string} */ b) => {
      const [h, m, s] = b.split("\n")[1].split(" --> ")[0].split(":");
      return Number(h) * 3600 + Number(m) * 60 + Number(s.replace(",", "."));
    };
    expect(start(blocks[at])).toBeCloseTo(parts[3].at + second.cues[0][0] - 0.15, 1);
  });

  it("joins every part with a fade, the end screen fading in only", () => {
    const g = joinGraph(parts);
    expect(g).toContain(`concat=n=${parts.length}:v=1:a=1[vout][aout]`);
    expect((g.match(/(?<!a)fade=t=out/g) ?? []).length).toBe(parts.length - 1);
    expect((g.match(/afade=t=out/g) ?? []).length).toBe(parts.length - 1);
    expect(g).toContain(`[6:v]scale=1920:1080,setsar=1,fps=30,format=yuv420p,trim=duration=${END_SCREEN.seconds},setpts=PTS-STARTPTS,fade=t=in:st=0:d=${END_SCREEN.fadeIn}[v6]`);
    expect(bridgeGraph(10)).toContain(`adelay=${BRIDGE.lead * 1000}:all=1`);
  });

  it("names the set on its opening card, and what kind of tales they are", () => {
    const kind = setKind(proof, [...stories.values()], loadSeries());
    expect(kind).toBe("Three Tenali Ramakrishna tales");
    expect(setKind({ ...proof, kind: "Three tales" }, [], loadSeries())).toBe("Three tales");
    const ass = openAss({ title: proof.title, titleEn: proof.titleEn, kind });
    expect(ass).toContain(proof.title);
    expect(ass).toContain("Three Tenali Ramakrishna tales");
    expect(ass).toContain("Telugu Kathala Mandapam");
  });

  it("lists a set's stories on its card, which stays up long enough to read them", () => {
    const list = [...stories.values()].map((s) => ({ te: s.title, en: s.titleEn }));
    const ass = openAss({ title: proof.title, titleEn: proof.titleEn, kind: "Three Tenali Ramakrishna tales", list, seconds: openSeconds(proof) });
    list.forEach((l, i) => expect(ass).toContain(`${i + 1}. ${l.te}`));
    expect(openSeconds(proof)).toBe(SET_OPEN.list);
    expect(openSeconds({ ...proof, collection: true })).toBe(SET_OPEN.seconds);
  });

  it("tags the hook as a preview, with the story it is from", () => {
    const ass = hookAss({ te: "చింతచెట్టు కింద దుకాణం", en: "The Barber under the Tamarind Tree" }, 11.83);
    expect(ass).toContain("Coming up");
    expect(ass).toContain("త్వరలో");
    expect(ass).toContain("The Barber under the Tamarind Tree");
    expect(ass).toContain(",0:00:11.78,");
  });
});

describe("the set on YouTube", () => {
  const meta = setMetadata(proof, [...stories.values()], chapters(parts, stories));

  it("fits YouTube's limits, private, not for kids", () => {
    expect(meta.snippet.title.length).toBeLessThanOrEqual(100);
    expect(Buffer.byteLength(meta.snippet.description)).toBeLessThanOrEqual(5000);
    expect(tagsLength(meta.snippet.tags)).toBeLessThanOrEqual(500);
    expect(meta.status.privacyStatus).toBe("private");
    expect(meta.status.selfDeclaredMadeForKids).toBe(false);
  });

  it("lists the chapters from 0:00 and links each story's page", () => {
    const d = meta.snippet.description;
    expect(d).toMatch(/\n0:00 How Tenali Came to the Court/);
    for (const id of stories.keys()) expect(d).toContain(`https://kathalu.krishnabuilds.dev/${id}/`);
    expect(d).toContain("AI-generated");
    expect(meta.snippet.tags).toContain("Tenali Ramakrishna tales");
  });

  it("puts a set's own search words in the description and first in the tags", () => {
    const search = { te: "సంక్రాంతి కథలు", en: "Sankranti Stories", tags: ["Sankranti stories", "సంక్రాంతి కథలు"] };
    const m = setMetadata({ ...proof, search }, [...stories.values()], chapters(parts, stories));
    expect(m.snippet.description.split("\n")[1]).toContain("సంక్రాంతి కథలు | Sankranti Stories");
    expect(m.snippet.tags.slice(0, 2)).toEqual(search.tags);
    expect(tagsLength(m.snippet.tags)).toBeLessThanOrEqual(500);
  });

  it("is in Telugu as well as English", () => {
    const d = meta.snippet.description;
    expect(d.startsWith(proof.title)).toBe(true);
    const telugu = (d.match(/[\u0C00-\u0C7F]/g) ?? []).length;
    const latin = (d.match(/[A-Za-z]/g) ?? []).length;
    expect(telugu / latin).toBeGreaterThan(0.3);
  });
});

describe("a hook and a collection (2026-12-21)", () => {
  it("plays the hook before the opening card, with its captions", () => {
    const hooked = { ...proof, hook: { id: "dongala-thota", from: 20, to: 28 } };
    expect(setProblems(hooked, all, exists)).toEqual([]);
    const p = setParts(hooked, stories, speech);
    expect(p.map((x) => x.kind).slice(0, 3)).toEqual(["hook", "open", "story"]);
    expect(p[0]).toMatchObject({ id: "dongala-thota", start: 20, end: 28, seconds: 8 });
    expect(chapters(p, stories)[0].t).toBe(0);
    expect(setProblems({ ...proof, hook: { id: "dongala-thota", from: 20, to: 60 } }, all, exists).join()).toMatch(/hook/);
    expect(setProblems({ ...proof, hook: { id: "gowri-hotel", from: 1, to: 8 } }, all, exists).join()).toMatch(/hook/);
  });

  it("joins whole stories with no bridges, each from its own opening card", () => {
    const ids = ["paamu-veepu", "kaaki-gudlagooba", "simham-kundelu", "abaddhala-konga", "egirina-vala"];
    const col = { id: "col", title: "పంచతంత్ర కథలు", titleEn: "Panchatantra Stories", about: { te: "క", en: "x" }, collection: true, stories: ids.map((id) => ({ id })), cover: "egirina-vala/s1.jpg" };
    expect(setProblems(col, all, exists)).toEqual([]);
    expect(setProblems({ ...col, bridges: proof.bridges }, all, exists).join()).toMatch(/none or one before each/);
    const st = new Map(ids.map((id) => [id, all.get(id)]));
    const p = setParts(col, st, []);
    expect(p.filter((x) => x.kind === "bridge")).toEqual([]);
    expect(p.filter((x) => x.kind === "story").every((x) => x.kind === "story" && x.start === 0 && x.lead > 0)).toBe(true);
    expect(chapters(p, st)).toHaveLength(5);
    expect(setKind(col, [...st.values()], loadSeries())).toBe("Five Panchatantra tales");
    const srt = setSrt(p, col, st, (s) => latinFor(s));
    expect(srt).toContain(all.get("egirina-vala")?.cues[0][2]);
  });
});

describe("the opening card's picture", () => {
  it("goes dark under a list of stories, and stays bright without one", () => {
    expect(openGraph("open.ass", "fonts", 6.5, true)).toContain("colorchannelmixer");
    expect(openGraph("open.ass", "fonts", 3)).not.toContain("colorchannelmixer");
  });
});
