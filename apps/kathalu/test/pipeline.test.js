import { readdirSync, readFileSync } from "node:fs";
import { runInNewContext } from "node:vm";

import { describe, expect, it } from "vitest";

import { APP_DIR } from "../scripts/story.mjs";
import { latinFor } from "../scripts/translit.mjs";
import { castFor, draftProblems, hasVoices, moveStart, staging, speechTagWarnings, NARRATOR, parseDraft, splitSpeakers, teluguHash, template } from "../tools/lib/draft.mjs";
import { bridge, fillHoles, peopleMask } from "../tools/lib/layers.mjs";
import { capPieces, compareCues, numbersInWords, piecesFromSilences, sentences, timeStory, unLatin } from "../tools/lib/timing.mjs";
import { budgetPence, clipPlan, finishGraph, hasSpeech, motionPrompt, pence, pounds, sceneGraph, TOKENS_PER_CLIP } from "../tools/lib/animation.mjs";
import { shotFrames } from "../tools/lib/film.mjs";
import { money, paying, TTS_MODEL } from "../tools/lib/services.mjs";
import { cutShots, parseShots, shotListProblems, shotPrompt } from "../tools/lib/shots.mjs";
import { assTime, buildAss, buildCoverAss, buildSrt, camExpr, CHANNEL, coverGraph, coverLayout, coverLines, coverOverlaySvg, END_SCREEN, filmGraph, filterGraph, INTRO, MOTION, sceneFrames, shortCut, teaserGraph, teaserProblems, videoPictures } from "../tools/lib/video.mjs";

const read = (path) => readFileSync(`${APP_DIR}${path}`, "utf8");
const story = JSON.parse(read("stories/chillu-kunda/story.json"));

describe("draft.md", () => {
  const draft = parseDraft(read("stories/chillu-kunda/draft.md"));

  it("Chillu Kunda's draft has no problems and says what its story.json says", () => {
    expect(draftProblems(draft)).toEqual([]);
    expect(draft.title).toBe(story.title);
    expect(draft.themes).toEqual(story.themes);
    expect(draft.translit).toEqual(story.translit);
    expect(draft.scenes.map((s) => s.te)).toEqual(story.scenes.map((s) => s.te));
    expect(draft.scenes.map((s) => s.cam)).toEqual(story.scenes.map((s) => s.cam));
    expect(draft.characters.map((c) => c.id)).toEqual(["veerayya", "erramatti-children"]);
  });

  it("reads a scene's cut and second move, and finds when the move starts", () => {
    expect(draft.scenes[4].cut).toBe("black");
    expect(draft.scenes[2].move).toEqual({ from: "veerayya", to: [1.32, 0, 13] });
    const cues = story.cues.filter((c) => c[0] >= story.scenes[2].t && c[0] < story.scenes[3].t);
    // "చూస్తూ ఉండండి" starts about halfway into its sentence, at 50.04 s in the recording.
    const at = moveStart(draft.scenes[2], cues);
    expect(at).toBeGreaterThan(49.4);
    expect(at).toBeLessThan(50.1);
    expect(moveStart({ ...draft.scenes[2], move: { from: "2", to: [1.2, 0, 0] } }, cues)).toBe(cues[1][0]);
    const staged = staging(draft, story.scenes.map((s) => s.t), story.cues, story.narration.seconds);
    expect(staged.map((s) => s.cut ?? "")).toEqual(story.scenes.map((s) => s.cut ?? ""));
    expect(staged[2].move).toEqual(story.scenes[2].move);
  });

  it("catches a move by someone with no line in the scene, and a cut that isn't black", () => {
    const text = read("stories/chillu-kunda/draft.md").replace("move: veerayya", "move: villagers").replace("cut: black", "cut: wipe");
    const found = draftProblems(parseDraft(text)).join("\n");
    expect(found).toMatch(/scene 3: move starts at "villagers"/);
    expect(found).toMatch(/scene 5: cut is "black"/);
  });

  it("a new draft's template reads back with no problems", () => {
    const d = parseDraft(template("new-one", 6, "2026-12-20"));
    expect(draftProblems(d)).toEqual([]);
    expect(d.number).toBe(6);
    expect(d.scenes).toHaveLength(2);
  });

  it("a value carries on over lines, and a blank line ends it", () => {
    const d = parseDraft("id: a\nsummary: one\ntwo\n\n## Scene 1\nte: మొదటి\nరెండవ\nen: x");
    expect(d.summary).toBe("one two");
    expect(d.scenes[0].te).toBe("మొదటి రెండవ");
    expect(() => parseDraft("id: a\n\nstray line")).toThrow(/belongs to no key/);
    expect(() => parseDraft("## Scene 2")).toThrow(/Scene 1/);
  });

  it("catches a bad effect, a stranger in a scene and English in the Telugu", () => {
    const d = parseDraft(read("stories/chillu-kunda/draft.md"));
    d.scenes[0].fx = "snow";
    d.scenes[1].who = ["ravana"];
    d.scenes[2].te += " hello";
    const found = draftProblems(d).join("\n");
    expect(found).toMatch(/scene 1: fx/);
    expect(found).toMatch(/scene 2: who names "ravana"/);
    expect(found).toMatch(/scene 3: te has English letters/);
  });

  it("flags a speech tag after a voiced quote, and not one before it", () => {
    const d = parseDraft(read("stories/paamu-veepu/draft.md"));
    expect(speechTagWarnings(d)).toEqual([]);
    const split = parseDraft(read("stories/paamu-veepu/draft.md").replace("చెబుతాను. కానీ", 'చెబుతాను," అన్నాడు. [vishnusharma] "కానీ'));
    expect(speechTagWarnings(split)).toEqual([`scene 2: "అన్నాడు" after vishnusharma's quote: say it before the quote, or leave it out`]);
    const old = speechTagWarnings(parseDraft(read("stories/chillu-kunda/draft.md"))).join("\n");
    expect(old).toMatch(/scene 3: "అని పిల్లలు పకపకా నవ్వారు"/);
  });

  it("the owner's read covers the Telugu, and only the Telugu", () => {
    const d = parseDraft(read("stories/chillu-kunda/draft.md"));
    const before = teluguHash(d);
    d.scenes[0].en = "Changed English.";
    expect(teluguHash(d)).toBe(before);
    d.scenes[0].te += " మళ్లీ.";
    expect(teluguHash(d)).not.toBe(before);
  });
});

describe("voices", () => {
  const draft = parseDraft(read("stories/chillu-kunda/draft.md"));

  it("a speaker mark gives a quote its voice and stays out of the Telugu shown", () => {
    const { te, speakers, lines, badMarks } = splitSpeakers('వీరయ్య నవ్వి, [veerayya] "చూస్తూ ఉండండి," అన్నాడు.');
    expect(te).toBe('వీరయ్య నవ్వి, "చూస్తూ ఉండండి," అన్నాడు.');
    expect(speakers).toEqual(["veerayya"]);
    expect(lines).toEqual([
      { who: NARRATOR, text: "వీరయ్య నవ్వి," },
      { who: "veerayya", text: "చూస్తూ ఉండండి," },
      { who: NARRATOR, text: "అన్నాడు." },
    ]);
    expect(badMarks).toEqual([]);
    expect(splitSpeakers("[veerayya] చూస్తూ").badMarks).toEqual(["[veerayya]"]);
    expect(splitSpeakers('"ఎవరు?" అన్నారు.').lines).toEqual([{ who: NARRATOR, text: '"ఎవరు?" అన్నారు.' }]);
  });

  it("Chillu Kunda's marks leave its Telugu as the page has it, with a voice for each speaker", () => {
    expect(draft.scenes.map((s) => s.te)).toEqual(story.scenes.map((s) => s.te));
    expect(draft.voices).toEqual({ veerayya: "Algenib", "erramatti-children": "Leda", villagers: "Orus" });
    expect(draft.scenes[2].speakers).toEqual(["erramatti-children", "veerayya"]);
    expect(hasVoices(draft)).toBe(true);
  });

  it("each scene goes as one request, with two voices at least", () => {
    expect(castFor(draft, draft.scenes[2]).voices).toEqual({ narrator: "Kore", "erramatti-children": "Leda", veerayya: "Algenib" });
    expect(castFor(draft, draft.scenes[2]).lines.map((l) => l.who)).toEqual([NARRATOR, "erramatti-children", NARRATOR, "veerayya", NARRATOR]);
    const alone = castFor(draft, draft.scenes[0]);
    expect(Object.keys(alone.voices)).toHaveLength(2);
    expect(alone.lines.every((l) => l.who === NARRATOR)).toBe(true);
  });

  it("catches a speaker with no voice and a mark in the wrong place", () => {
    const d = parseDraft(read("stories/chillu-kunda/draft.md").replace("- villagers: Orus\n", "").replace("ఆ ఏడు వానలు", "[veerayya] ఆ ఏడు వానలు"));
    const found = draftProblems(d).join("\n");
    expect(found).toMatch(/scene 2: "villagers" speaks a line but has no voice/);
    expect(found).toMatch(/scene 1: the speaker mark \[veerayya\]/);
  });

  it("the owner's read covers who speaks, and a story with no marks hashes as before", () => {
    const marked = teluguHash(draft);
    const plain = parseDraft(read("stories/chillu-kunda/draft.md").replace(/\[[a-z-]+\] (?=")/g, ""));
    expect(teluguHash(plain)).not.toBe(marked);
    expect(hasVoices(plain)).toBe(false);
    const swapped = parseDraft(read("stories/chillu-kunda/draft.md").replace('[veerayya] "చూస్తూ', '[villagers] "చూస్తూ'));
    expect(teluguHash(swapped)).not.toBe(marked);
  });
});

describe("timing", () => {
  it("cuts the Gemini stories into the same sentences as their captions", () => {
    for (const id of ["chillu-kunda", "pichhuka-moola"]) {
      const s = JSON.parse(read(`stories/${id}/story.json`));
      expect(s.scenes.flatMap((x) => sentences(x.te))).toEqual(s.cues.map((c) => c[2]));
    }
  });

  it("keeps a quote with who said it", () => {
    expect(sentences('"ఎందుకు?" అని అడిగాడు. సరే.')).toEqual(['"ఎందుకు?" అని అడిగాడు.', "సరే."]);
    expect(sentences('అతను "రా. కూర్చో." అన్నాడు.')).toEqual(['అతను "రా. కూర్చో." అన్నాడు.']);
  });

  it("finds the speech between pauses and cuts long pieces", () => {
    const log = "[silencedetect] silence_start: 3.4\n[silencedetect] silence_end: 3.9 | silence_duration: 0.5\n[silencedetect] silence_start: 9.95\n[silencedetect] silence_end: 10.0 | silence_duration: 0.05";
    expect(piecesFromSilences(log, 10)).toEqual([
      { start: 0, end: 3.4 },
      { start: 3.9, end: 9.95 },
    ]);
    expect(capPieces([{ start: 0, end: 60 }])).toHaveLength(3);
  });

  it("shares a piece between its sentences by length, and takes two pieces for one sentence", () => {
    const pieces = [
      { start: 0, end: 4, text: "అమ్మ వచ్చింది. నాన్న వచ్చాడు." },
      { start: 5, end: 7, text: "పిల్లలు ఆడుకుంటూ" },
      { start: 7.5, end: 9, text: "నవ్వారు." },
    ];
    const r = timeStory(["అమ్మ వచ్చింది. నాన్న వచ్చాడు.", "పిల్లలు ఆడుకుంటూ నవ్వారు."], pieces);
    expect(r.cues.map((c) => c[2])).toEqual(["అమ్మ వచ్చింది.", "నాన్న వచ్చాడు.", "పిల్లలు ఆడుకుంటూ నవ్వారు."]);
    expect(r.cues[0][0]).toBe(0);
    expect(r.cues[0][1]).toBeGreaterThan(1.5);
    expect(r.cues[0][1]).toBeLessThan(2.5);
    expect(r.cues[1][1]).toBe(4);
    expect(r.cues[2]).toEqual([5, 9, "పిల్లలు ఆడుకుంటూ నవ్వారు."]);
    expect(r.sceneTimes).toEqual([0, 5]);
    expect(r.missing).toEqual([]);
  });

  it("reports a word that did not come back", () => {
    const r = timeStory(["ఒక రాజు ఉండేవాడు. అతనికి ఏడుగురు కొడుకులు."], [{ start: 0, end: 4, text: "ఒక రాజు ఉండేవాడు. అతనికి కొడుకులు." }]);
    expect(r.missing).toEqual(["ఏడుగురు"]);
  });

  it("puts back a name the transcriber wrote in English letters", () => {
    const paras = story.scenes.map((s) => s.te);
    expect(unLatin("Erramattipalle అనే ఊరు", paras, latinFor(story))).toBe("ఎర్రమట్టిపల్లె అనే ఊరు");
  });

  it("compares new captions with old", () => {
    const c = compareCues(
      [
        [0, 1, "a"],
        [1.2, 2, "b"],
      ],
      [
        [0, 1.1, "a"],
        [1.2, 2, "b"],
      ],
    );
    expect(c).toMatchObject({ same: true, max: 0.1 });
  });
});

describe("video", () => {
  it("cuts frames on the scene times without drift", () => {
    const f = sceneFrames([0, 19.14, 35.71], 50);
    expect(f.reduce((a, b) => a + b)).toBe(1500);
    expect(f[0]).toBe(574);
  });

  it("moves the camera as the player does", () => {
    // ffmpeg's expressions, run as JavaScript.
    const run = (expr, vars) => Function(...Object.keys(vars), "iff", "lt", "max", "min", "pow", `return ${expr.replace(/\bif\(/g, "iff(")}`)(...Object.values(vars), (c, a, b) => (c ? a : b), (a, b) => a < b, Math.max, Math.min, Math.pow);
    const e = camExpr([1.2, -8, 4, 1, 0, 0], 101);
    expect(run(e.z, { on: 0 })).toBeCloseTo(1.2);
    expect(run(e.z, { on: 50 })).toBeCloseTo(1.1);
    expect(run(e.z, { on: 100 })).toBeCloseTo(1);
    // translate(-8%) scale(1.2): the window's left edge is 8%/1.2 right of where a centred window's would be.
    const x = run(e.x, { on: 0, zoom: 1.2, iw: 1200 });
    expect(x).toBeCloseTo(600 + (8 * 1200) / 120 - 500);
    // At scale 1 there is nothing to shift.
    expect(run(e.x, { on: 100, zoom: 1, iw: 1200 })).toBeCloseTo(0);
  });

  it("writes subtitles with the English letters under each caption, only when asked", () => {
    const s = { title: "చిల్లు కుండ", titleEn: "The Leaky Pot", titleLat: "Chillu kunda", cues: /** @type {[number, number, string][]} */ ([[0.5, 2, "ఒక {ఊరు}."]]), lat: ["Oka ooru."], end: 5 };
    const ass = buildAss({ ...s, captions: true }, "wide");
    expect(ass).toMatch(/Dialogue: 0,0:00:00.35,0:00:03.50,Cap,,0,0,0,,ఒక ఊరు\.\\N\{[^}]+\}Oka ooru\./);
    expect(assTime(3725.5)).toBe("1:02:05.50");
    // By default the picture has the title and the site, and no captions.
    const plain = buildAss(s, "wide");
    expect(plain).not.toMatch(/,Cap,/);
    expect(plain).toMatch(/,Title,/);
    expect(plain).toMatch(/,Site,/);
  });

  it("writes the captions as an SRT file to upload", () => {
    const srt = buildSrt(
      [
        [0.5, 2, "ఒక {ఊరు}."],
        [2.4, 3725.5, "అంతే."],
      ],
      ["Oka ooru.", "Ante."],
    );
    expect(srt).toBe("1\n00:00:00,350 --> 00:00:02,250\nఒక ఊరు.\nOka ooru.\n\n2\n00:00:02,250 --> 01:02:07,000\nఅంతే.\nAnte.\n");
  });

  it("ends the Short after a whole sentence, before a minute", () => {
    expect(shortCut(story.cues)).toBeLessThanOrEqual(54);
    expect(story.cues.some((c) => c[1] === shortCut(story.cues))).toBe(true);
    const g = filterGraph({ scenes: story.scenes.slice(0, 2), end: 30, ass: "/w/x.ass", fonts: "/w/f/", fadeAt: 27 }, "short");
    expect(g).toMatch(/xfade=transition=fade/);
    expect(g).toMatch(/pad=1080:1920/);
    expect(g).toMatch(/afade=t=out:st=27/);
  });
});

describe("motion: the fades and the camera (src/motion.js)", () => {
  const S = [
    { t: 0, cam: [1, 0, 0, 1, 0, 0] },
    { t: 10, cam: [1, 0, 0, 1.2, 5, 0] },
    { t: 20, cam: [1, 0, 0, 1, 0, 0], cut: "black" },
  ];

  it("crossfades into a scene over the last, and fades through black where marked", () => {
    expect(MOTION.look(S, 5)).toEqual({ i: 0, op: 1, prev: -1, fx: 1 });
    // Halfway through the crossfade into scene 2: scene 1 under it.
    const mid = MOTION.look(S, 10 + MOTION.FADE.cross / 2);
    expect([mid.i, mid.prev]).toEqual([1, 0]);
    expect(mid.op).toBeCloseTo(0.5);
    expect(mid.fx).toBeCloseTo(0.5);
    // Fading out to black before scene 3, then in from black, with nothing under it.
    const out = MOTION.look(S, 20 - MOTION.FADE.out / 2);
    expect(out.i).toBe(1);
    expect(out.op).toBeCloseTo(0.5);
    expect(out.prev).toBe(-1);
    expect(MOTION.look(S, 20).op).toBe(0);
    // A shot's straight cut: the next picture at once, over nothing.
    expect(MOTION.look([{ t: 0 }, { t: 5, cut: "hard" }], 5)).toEqual({ i: 1, op: 1, prev: -1, fx: 1 });
    expect(MOTION.look(S, 20 + MOTION.FADE.in)).toEqual({ i: 2, op: 1, prev: -1, fx: 1 });
  });

  it("flashes the lightning and stops", () => {
    expect(MOTION.flashAt([4], 3.9)).toBe(0);
    expect(MOTION.flashAt([4], 4.4)).toBeCloseTo(0.6);
    expect(MOTION.flashAt([4], 4)).toBeCloseTo(0.85);
    expect(MOTION.flashAt([4], 4.59)).toBeCloseTo(0.05, 1);
    expect(MOTION.flashAt([4], 4 + MOTION.FLASH.d)).toBeCloseTo(0);
    expect(MOTION.flashAt([4], 4.7)).toBe(0);
  });

  it("moves the camera a second time from a line's start, in the video as on the page", () => {
    const run = (expr, vars) => Function(...Object.keys(vars), "iff", "lt", "max", "min", "pow", `return ${expr.replace(/\bif\(/g, "iff(")}`)(...Object.values(vars), (c, a, b) => (c ? a : b), (a, b) => a < b, Math.max, Math.min, Math.pow);
    const scene = { t: 10, cam: [1.04, 0, 0, 1.1, 0, 3], move: [16, 1.32, 0, 13] };
    const end = 20;
    // Held until the move, then pushed in to its end.
    expect(MOTION.camAt(scene, end, 16)).toEqual([1.1, 0, 3]);
    expect(MOTION.camAt(scene, end, 20)[0]).toBeCloseTo(1.32);
    expect(MOTION.camAt(scene, end, 20)[2]).toBeCloseTo(13);
    const frames = 300;
    const e = camExpr(scene.cam, frames, { at: 180, to: [1.32, 0, 13] });
    for (const t of [10, 12, 15.9, 16, 17, 18.5, 19.95]) {
      const on = Math.round((t - 10) * 30);
      // The video's frame on, against the page's time t at the same moment.
      const [sc, , y] = MOTION.camAt(scene, end, 10 + (on <= 180 ? (on / 180) * 6 : 6 + ((on - 180) / 119) * 4));
      const zoom = run(e.z, { on });
      expect(zoom).toBeCloseTo(sc, 3);
      // y as a share of the picture, back from zoompan's window position.
      const ih = 1000;
      const win = run(e.y, { on, zoom, ih });
      expect(((ih / 2 - ih / (2 * zoom) - win) * 100 * zoom) / ih).toBeCloseTo(y, 2);
    }
  });

  it("writes the fades and the weather into the graph", () => {
    const scenes = [
      { t: 0, cam: [1, 0, 0, 1, 0, 0] },
      { t: 10, cam: [1, 0, 0, 1, 0, 0] },
      { t: 20, cam: [1, 0, 0, 1, 0, 0], cut: "black" },
    ];
    const g = filterGraph({ scenes, end: 30, ass: "/w/x.ass", fonts: "/w/f/", overlay: true }, "wide");
    // Scene 1 runs on under scene 2 for the crossfade; scene 2 fades out to black.
    expect(g).toMatch(/\[0:v\][^;]*d=318:/);
    expect(g).toMatch(/\[1:v\][^;]*d=300:[^;]*fade=t=out:st=9.5:d=0.5\[v1\]/);
    expect(g).toMatch(/\[2:v\][^;]*fade=t=in:st=0:d=0.7\[v2\]/);
    expect(g).toMatch(/\[v0\]\[v1\]xfade=transition=fade:duration=0.6:offset=10\[j1\]/);
    expect(g).toMatch(/\[j1\]\[v2\]concat=n=2/);
    expect(g).toMatch(/\[4:v\]format=rgba\[fx\];\n\[j2\]\[fx\]overlay/);
  });

  it("opens the wide cut with the veena and the title card, and moves everything on", () => {
    const scenes = [{ t: 0, cam: [1, 0, 0, 1, 0, 0] }];
    const g = filterGraph({ scenes, end: 30, ass: "/w/x.ass", fonts: "/w/f/", overlay: true, endScreen: 3, intro: 4 }, "wide");
    expect(g).toMatch(new RegExp(`tpad=start_duration=${INTRO.seconds}:start_mode=clone,fade=t=in`));
    expect(g).toMatch(new RegExp(`\\[2:v\\]format=rgba,tpad=start_duration=${INTRO.seconds}:color=black@0\\[fx\\]`));
    expect(g).toMatch(new RegExp(`adelay=${INTRO.seconds * 1000}:all=1`));
    expect(g).toMatch(/\[4:a\]volume=[\d.]+,apad\[veena\]/);
    expect(g).toMatch(new RegExp(`trim=duration=${30 + INTRO.seconds}\\[story\\]`));
    expect(g).toMatch(new RegExp(`atrim=0:${30 + INTRO.seconds + END_SCREEN.seconds}\\[aout\\]`));
    // The subtitles and the captions come later by the same.
    const s = { title: "ఎగిరిన వల", titleEn: "The Net That Flew", titleLat: "Egirina vala", cues: /** @type {[number, number, string][]} */ ([[0.5, 2, "ఒక ఊరు."]]), lat: ["Oka ooru."], end: 30, intro: INTRO.seconds, kind: "A Panchatantra tale" };
    const ass = buildAss(s, "wide");
    expect(ass).toMatch(/,Card,,0,0,0,,\{\\pos\(960,215\)[^}]*\}ఎగిరిన వల/);
    expect(ass).toMatch(/The Net That Flew · A Panchatantra tale/);
    expect(ass).toMatch(/,Channel,/);
    expect(ass).not.toMatch(/,Title,/);
    // The site line follows the last caption (2 s + 1.5 s), moved on by the opening.
    expect(ass).toContain(`Dialogue: 0,${assTime(2 + 1.5 + INTRO.seconds)},${assTime(30 + INTRO.seconds)},Site,`);
    expect(buildSrt([[0.5, 2, "ఒక ఊరు."]], ["Oka ooru."], 2)).toMatch(/^1\n00:00:02,350 --> /);
    // The Short is as it was.
    expect(buildAss(s, "short")).toMatch(/,Title,/);
  });

  it("adds the channel's end screen after the story, with its own sound under it", () => {
    const scenes = [{ t: 0, cam: [1, 0, 0, 1, 0, 0] }];
    const g = filterGraph({ scenes, end: 30, ass: "/w/x.ass", fonts: "/w/f/", endScreen: 2 }, "wide");
    expect(g).toMatch(/trim=duration=30\[story\]/);
    expect(g).toMatch(new RegExp(`\\[2:v\\]scale=1920:1080[^;]*trim=duration=${END_SCREEN.seconds}[^;]*fade=t=in`));
    expect(g).toMatch(/\[story\]\[card\]concat=n=2:v=1:a=0\[vout\]/);
    expect(g).toMatch(/atrim=0:30,aformat=[^;]*\[told\]/);
    expect(g).toMatch(new RegExp(`\\[2:a\\][^;]*atrim=0:${END_SCREEN.seconds}[^;]*afade=t=in[^;]*\\[outro\\]`));
    expect(g).toMatch(new RegExp(`\\[told\\]\\[outro\\]concat=n=2:v=0:a=1,atrim=0:${30 + END_SCREEN.seconds}\\[aout\\]`));
    expect(END_SCREEN.seconds).toBeGreaterThanOrEqual(5);
    // Without it, nothing changes.
    expect(filterGraph({ scenes, end: 30, ass: "/w/x.ass", fonts: "/w/f/" }, "wide")).not.toMatch(/\[card\]/);
  });
});

describe("life: moving areas and light (src/life.js)", () => {
  // life.js run here as the page runs it, without a page.
  const ctx = { window: {}, document: {}, Math };
  runInNewContext(read("src/life.js"), ctx);
  const LIFE = ctx.window.kathaluLife();

  it("lays a picture point where the video's camera puts it", () => {
    const run = (expr, vars) => Function(...Object.keys(vars), "iff", "lt", "max", "min", "pow", `return ${expr.replace(/\bif\(/g, "iff(")}`)(...Object.values(vars), (c, a, b) => (c ? a : b), (a, b) => a < b, Math.max, Math.min, Math.pow);
    const cam = [1.2, -8, 4, 1.2, -8, 4];
    const e = camExpr(cam, 100);
    const [iw, ih] = [5504, 3072];
    const zoom = run(e.z, { on: 0 });
    const wx = run(e.x, { on: 0, zoom, iw });
    const wy = run(e.y, { on: 0, zoom, ih });
    const P = LIFE.place({ naturalWidth: 1376, naturalHeight: 768 }, 960, 540, [1.2, -8, 4], "fill");
    for (const [u, v] of [[0.5, 0.5], [0.3, 0.7], [0.8, 0.2]]) {
      // Where zoompan's window puts the picture point, on a 960x540 frame.
      const X = ((u * iw - wx) / (iw / zoom)) * 960;
      const Y = ((v * ih - wy) / (ih / zoom)) * 540;
      expect(P.ax + P.bx * u).toBeCloseTo(X, 6);
      expect(P.ay + P.by * v).toBeCloseTo(Y, 6);
    }
  });

  it("holds leaves at their foot, cloth at its top, and keeps every sway small", () => {
    expect(LIFE.sway("leaves", 1, 3.3, 5)).toBeCloseTo(0);
    expect(LIFE.sway("cloth", 0, 3.3, 5)).toBeCloseTo(0);
    expect(LIFE.sway("flame", 1, 3.3, 5)).toBeCloseTo(0);
    for (const kind of ["leaves", "cloth", "water", "flame"])
      for (let t = 0; t < 20; t += 0.37)
        for (const f of [0, 0.3, 0.7, 1]) expect(Math.abs(LIFE.sway(kind, f, t, 5))).toBeLessThanOrEqual(5 * 2.1);
  });

  it("reads area and light lines, and works out when a flash or shadow comes", () => {
    const text = read("stories/chillu-kunda/draft.md").replace(
      "fx: heat\n",
      "fx: heat\narea: water 10 70 30 20\narea: leaves 0 0 20 30\nlight: flash 3\nlight: shadow 2 50 20 20 50\n",
    );
    const d = parseDraft(text);
    expect(draftProblems(d)).toEqual([]);
    expect(d.scenes[0].areas).toEqual([
      { kind: "water", box: [10, 70, 30, 20] },
      { kind: "leaves", box: [0, 0, 20, 30] },
    ]);
    const staged = staging(d, story.scenes.map((s) => s.t), story.cues, story.narration.seconds);
    expect(staged[0].light).toEqual([
      { kind: "flash", t: story.cues[2][0] },
      { kind: "shadow", t: story.cues[1][0], box: [50, 20, 20, 50] },
    ]);
  });

  it("catches too many areas, a box off the picture, and a glow with no place, but allows life in every scene", () => {
    let text = read("stories/chillu-kunda/draft.md").replace("fx: heat\n", "fx: heat\narea: flame 1 1 5 5\narea: smoke 1 1 5 5\narea: water 90 90 20 5\nlight: glow\nlight: flash villagers\n");
    let found = draftProblems(parseDraft(text)).join("\n");
    expect(found).toMatch(/scene 1: one or two moving areas/);
    expect(found).toMatch(/scene 1: area is "<kind> x% y% w% h%"/);
    expect(found).toMatch(/scene 1: light: glow x% y%/);
    expect(found).toMatch(/scene 1: light: flash starts at a speaker/);
    text = read("stories/chillu-kunda/draft.md").replace(/^(fx: .*)$/gm, "$1\narea: leaves 0 0 20 20");
    expect(draftProblems(parseDraft(text))).toEqual([]);
  });
});

describe("layers: a beat and depth (V3)", () => {
  it("fades a beat in on its line, or out where it comes before", () => {
    expect(MOTION.beatOp({ beat: { t: 10 } }, 9)).toBe(0);
    expect(MOTION.beatOp({ beat: { t: 10 } }, 10.3)).toBeCloseTo(0.5);
    expect(MOTION.beatOp({ beat: { t: 10 } }, 11)).toBe(1);
    expect(MOTION.beatOp({ beat: { t: 10, before: true } }, 9)).toBe(1);
    expect(MOTION.beatOp({ beat: { t: 10, before: true } }, 11)).toBe(0);
    expect(MOTION.beatOp({}, 11)).toBe(0);
  });

  it("moves the front a little further than the back, and holds still where the camera does", () => {
    const d = MOTION.deeper({ t: 5, cam: [1, 0, 0, 1.2, -4, 2], move: [8, 1.3, 0, 10] });
    expect(d.cam[0]).toBe(1);
    expect(d.cam[3]).toBeCloseTo(1 + 0.2 * (1 + MOTION.DEPTH));
    expect(d.cam[4]).toBeCloseTo(-4 * (1 + MOTION.DEPTH));
    expect(d.move[0]).toBe(8);
    expect(d.move[1]).toBeCloseTo(1 + 0.3 * (1 + MOTION.DEPTH));
    expect(MOTION.deeper({ t: 0, cam: [1, 0, 0, 1, 0, 0] }).cam).toEqual([1, 0, 0, 1, 0, 0]);
  });

  it("bridges a notch, fills a hole, and finds the people a plate takes out", () => {
    const w = 20;
    const h = 20;
    const m = new Uint8Array(w * h);
    // A ring with a gap of one pixel at the top.
    for (let y = 5; y < 15; y++) for (let x = 5; x < 15; x++) if (y === 5 || y === 14 || x === 5 || x === 14) m[y * w + x] = 1;
    m[5 * w + 10] = 0;
    const b = bridge(m, w, h, 3);
    expect(b[5 * w + 10]).toBe(1);
    const f = fillHoles(b, w, h);
    expect(f[10 * w + 10]).toBe(1);
    expect(f[0]).toBe(0);
    const px = (/** @type {(x: number, y: number) => number} */ v) => {
      const p = Buffer.alloc(200 * 120 * 3);
      for (let y = 0; y < 120; y++) for (let x = 0; x < 200; x++) p.fill(v(x, y), (y * 200 + x) * 3, (y * 200 + x) * 3 + 3);
      return { w: 200, h: 120, px: p };
    };
    const painting = px((x, y) => (x >= 80 && x < 120 && y >= 30 && y < 100 ? 200 : 60));
    const plate = px(() => 60);
    const mask = peopleMask(painting, plate);
    expect(mask[60 * 200 + 100]).toBe(1);
    expect(mask[10 * 200 + 10]).toBe(0);
  });

  it("reads beat and depth lines and stages them, and keeps beats few", () => {
    const text = read("stories/chillu-kunda/draft.md")
      .replace("fx: heat\n", "fx: heat\nbeat: before 3 20 10 40 60: he grins\n")
      .replace(/(## Scene 2\n\nfx: [a-z]+\n)/, "$1depth: the boy\n");
    const d = parseDraft(text);
    expect(draftProblems(d)).toEqual([]);
    expect(d.scenes[0].beat).toEqual({ before: true, from: "before 3", box: [20, 10, 40, 60], change: "he grins" });
    const staged = staging(d, story.scenes.map((s) => s.t), story.cues, story.narration.seconds);
    expect(staged[0].beat).toEqual({ img: "s1b.jpg", t: story.cues[2][0], before: true });
    expect(staged[1].depth).toEqual({ back: "s2-back.jpg", front: "s2-front.png" });
    const many = read("stories/chillu-kunda/draft.md").replace(/^(fx: .*)$/gm, "$1\nbeat: after 2 0 0 50 50: a change");
    expect(draftProblems(parseDraft(many)).join("\n")).toMatch(/two beats a story at most/);
    const bad = read("stories/chillu-kunda/draft.md").replace("fx: heat\n", "fx: heat\nbeat: soon 3 20 10 40 60\narea: water 0 0 10 10\n");
    const found = draftProblems(parseDraft(bad)).join("\n");
    expect(found).toMatch(/scene 1: beat is "<before\|after>/);
    expect(found).toMatch(/scene 1: a beat goes in a scene without moving areas or depth/);
  });

  it("lays a depth scene's front on the deeper camera, and a beat's picture fading on its line", () => {
    const scenes = [
      { t: 0, img: "s1.jpg", cam: [1, 0, 0, 1.2, 0, 0], depth: { back: "s1-back.jpg", front: "s1-front.png" } },
      { t: 10, img: "s2.jpg", cam: [1, 0, 0, 1, 0, 0], beat: { img: "s2b.jpg", t: 14, before: true } },
      { t: 20, img: "s3.jpg", cam: [1, 0, 0, 1, 0, 0], cut: "black" },
    ];
    expect(videoPictures(scenes)).toEqual({
      main: ["s1-back.jpg", "s2.jpg", "s3.jpg"],
      layers: [
        { scene: 0, kind: "front", img: "s1-front.png" },
        { scene: 1, kind: "beat", img: "s2b.jpg" },
      ],
    });
    const g = filterGraph({ scenes, end: 30, ass: "/w/x.ass", fonts: "/w/f/", overlay: true }, "wide");
    // Inputs: 3 pictures, the narration (3), the weather (4), then the front (5) and the beat (6).
    expect(g).toMatch(/\[5:v\]format=rgba,scale=5504:3072[^;]*\[l0_0\]/);
    expect(g).toMatch(/\[b0_0\]\[l0_0\]overlay=0:0,format=yuv420p\[b0_1\]/);
    expect(g).toMatch(/\[6:v\][^;]*fade=t=out:st=4:d=0.6:alpha=1\[l1_0\]/);
    expect(g).toMatch(/\[b1_1\]null,fade=t=out:st=9.5:d=0.5\[v1\]/);
    expect(g).toMatch(/\[4:v\]format=rgba\[fx\]/);
  });
});

describe("animated video", () => {
  it("takes one clip for a scene of up to 16.5 s, and one more for each 8 s after", () => {
    expect(clipPlan([0, 10, 27, 43, 70], 80)).toEqual([1, 2, 1, 3, 1]);
    const k = JSON.parse(read("stories/kaaki-gudlagooba/story.json"));
    const plan = clipPlan(k.scenes.map((x) => x.t), k.narration.seconds);
    expect(plan.reduce((a, b) => a + b, 0)).toBe(20);
  });

  it("asks only for the picture's movement, never the story's lines", () => {
    const p = motionPrompt("The old crow stands on a rock.");
    expect(p).toContain("The picture: The old crow stands on a rock.");
    expect(p).toMatch(/Nobody speaks/);
    expect(motionPrompt("x", true)).toMatch(/carry the same movement on/);
  });

  it("finds words in a clip's sound, but not calls, hums or music", () => {
    expect(hasSpeech("")).toBe(false);
    expect(hasSpeech("music")).toBe(false);
    expect(hasSpeech("ఆ ఆ ఆ")).toBe(false);
    expect(hasSpeech("ఊ")).toBe(false);
    expect(hasSpeech("అఫ్ రేడ్ అవ్వద్దు, నేను ఒక ప్లాన్ ఉంది.")).toBe(true);
    expect(hasSpeech("You see, the Moon never came down.")).toBe(true);
  });

  it("fills a scene with its clips forwards, the last one backwards, and its frames exactly", () => {
    const g = sceneGraph({ clips: 2, frames: 573, sound: [0] });
    expect(g).toContain("[v0][vl][vr]concat=n=3");
    expect(g).toContain("trim=end_frame=573");
    expect(g).toContain("[a0]concat=n=1");
    expect(g).not.toContain("[1:a]");
    expect(sceneGraph({ clips: 1, frames: 300, sound: [] })).toContain("anullsrc");
  });

  it("puts the narration over the clips' sound, which stays quiet", () => {
    const g = finishGraph({ ass: "/w/a.ass", fonts: "/w/fonts/", end: 243.3 });
    expect(g).toContain("[0:a]volume=0.18");
    expect(g).toContain("atrim=0:243.3");
    expect(g).toContain("amix=inputs=2:duration=first:normalize=0");
  });

  it("needs the owner's budget in pounds, and estimates at least what Kaaki Gudlagooba cost", () => {
    expect(budgetPence(["--go"])).toBeUndefined();
    expect(budgetPence(["--go", "--budget=0"])).toBeUndefined();
    expect(budgetPence(["--go", "--budget=abc"])).toBeUndefined();
    expect(budgetPence(["--budget=2"])).toBe(200);
    expect(budgetPence(["--budget=£1.50"])).toBe(150);
    // 20 clips came to £8.58 on the owner's bill: the estimate must not be lower.
    expect(pence(20 * TOKENS_PER_CLIP)).toBeGreaterThanOrEqual(858);
    expect(pence(965000)).toBeGreaterThanOrEqual(858);
    expect(pounds(858)).toBe("£8.58");
  });
});

const gowriShort = () => ({ title: "గౌరి హోటల్", titleEn: "Gowri's Hotel", kind: "A Telugu village tale" });

describe("the YouTube cover", () => {
  it("puts the Telugu title at the top, the English under it, and the channel on the badge", () => {
    const gowri = buildCoverAss({ title: "గౌరి హోటల్", titleEn: "Gowri's Hotel", kind: "A Telugu village tale" });
    expect(gowri).toContain(",Title,,0,0,0,,గౌరి హోటల్");
    expect(gowri).toContain("Gowri's Hotel · A Telugu village tale");
    expect(gowri).toContain(CHANNEL.te);
    expect(gowri).toContain(CHANNEL.en);
    expect(CHANNEL.en).toBe("Telugu Kathala Mandapam");
    const long = buildCoverAss({ title: "కాకులకూ గుడ్లగూబలకూ పగ ఎందుకు?", titleEn: "Why the Crows and the Owls Became Enemies", kind: "A classic Telugu tale" });
    // A long title keeps the kind of tale, on a second line in a taller band.
    expect(long).toContain(",Sub,,0,0,0,,{\\pos(640,");
    expect(long).toContain("A classic Telugu tale");
    expect(long).not.toContain("Enemies · A classic");
    const cat = { title: "పాలు తాగని పిల్లి", titleEn: "The Cat That Wouldn't Drink Milk", kind: "A Tenali Ramakrishna tale" };
    expect(coverLayout(cat)).toMatchObject({ en: cat.titleEn, sub: cat.kind, band: { h: 110 } });
    expect(buildCoverAss(gowriShort())).not.toContain(",Sub,");
    // A long title goes on two big lines rather than shrinking (2026-12-21).
    expect(long).toContain("Style: Title,Noto Sans Telugu,124,");
    expect(long).toContain(",Title,,0,0,0,,కాకులకూ గుడ్లగూబలకూ\\Nపగ ఎందుకు?");
    expect(coverLines("పాలు తాగని పిల్లి")).toEqual(["పాలు తాగని పిల్లి"]);
    // The owner's look: a bold title, top left, and the English on a band under it.
    expect(gowri).toContain("Style: Title,Noto Sans Telugu,156,");
    expect(coverLayout({ title: "గౌరి హోటల్", titleEn: "Gowri's Hotel", kind: "A Telugu village tale" }).band.y).toBe(276);
    const crane = { title: "అబద్ధాల కొంగ", titleEn: "The Crane's Sweet Lies", kind: "A Panchatantra tale", enY: 400 };
    expect(buildCoverAss(crane)).toContain(",En,,0,0,0,,{\\pos(640,438)}The Crane's Sweet Lies · A Panchatantra tale");
    expect(coverLayout(crane).band).toMatchObject({ y: 400, h: 76 });
    // coverEn: left puts the band at the left edge, halfway down.
    const day = { title: "పంచతంత్రం: ఆశ్రమంలో ఒక రోజు", titleEn: "Panchatantra: One Day at the Ashram", kind: "Three Panchatantra tales", enY: /** @type {"left"} */ ("left") };
    const lb = coverLayout(day).band;
    expect(lb).toMatchObject({ x: 28, y: 360 - lb.h / 2 });
    expect(buildCoverAss(day)).toContain(`{\\pos(${Math.round(28 + lb.w / 2)},`);
    // coverEn: right puts the band in the top right corner, beside the title.
    const well = { title: "బావి నీళ్ళు", titleEn: "The Greedy Landlord's Well", kind: "A Telugu village tale", enY: /** @type {"right"} */ ("right") };
    const wb = coverLayout(well).band;
    expect(wb).toMatchObject({ y: 28, h: 110 });
    expect(wb.x + wb.w).toBe(1252);
    expect(buildCoverAss(well)).toContain(`,En,,0,0,0,,{\\pos(${Math.round(wb.x + wb.w / 2)},68)}The Greedy Landlord's Well`);
  });

  it("lays the shapes over the painting, then the words", () => {
    expect(coverOverlaySvg({ x: 100, y: 400, w: 600, h: 76 })).toContain('fill="#8a1810"');
    expect(coverOverlaySvg({ x: 100, y: 400, w: 600, h: 76 })).toContain('<rect x="100" y="400" width="600" height="76" rx="16" fill="#5c1a12"');
    const g = coverGraph("/w/cover.ass", "/w/fonts/");
    expect(g).toMatch(/^\[0:v\]scale=1280:720/);
    expect(g).toContain("[pic][1:v]overlay=0:0,ass='/w/cover.ass':fontsdir='/w/fonts/':shaping=complex[vout]");
  });
});

describe("numbers in a transcript", () => {
  it("turns the transcriber's digits back into the words that were said", () => {
    expect(numbersInWords("3")).toBe("మూడు");
    expect(numbersInWords("మిగిలిన 3 కూజాలను, 10")).toBe("మిగిలిన మూడు కూజాలను, పది");
    expect(numbersInWords("1509")).toBe("1509");
  });
});

describe("shots.md", () => {
  const text = `## Words
- pickle: green mango in red masala
<!-- a note
over two lines -->
## Pictures
- jar: 1: Close on the jar,
  {pickle}
- jar-red: 1 edit: Change: the jar is full of {pickle}
- faces: 2 malli subbamma: The two women
- knock: clip s1: He knocks
## Scene 1
- 0 s1 1 50 50 > 1.2 60 40 | clip knock 0.9
- #2 jar 1.5 100 50 > 1.5 50 50 | fade | dust | light flash 0.5
- 4 jar-red 1.1 50 50 > 1 50 50
## Scene 2
- 0 s2 1 50 50 > 1.1 50 50 | black | area flame 10 10 5 5 | light glow 12 12
- #1+2 faces 1.2 50 50 > 1.3 50 50`;
  const cues = [
    [0, 1, "ఒకటి."],
    [1.5, 3, "రెండు."],
    [10, 12, "మూడు."],
  ];

  it("reads the pictures and times the cut from the recording", () => {
    const list = parseShots(text);
    expect(shotListProblems(list, 2, ["malli", "subbamma"])).toEqual([]);
    expect(list.pictures.map((p) => [p.name, p.kind, p.scene, p.who])).toEqual([
      ["jar", "shot", 1, []],
      ["jar-red", "edit", 1, []],
      ["faces", "shot", 2, ["malli", "subbamma"]],
      ["knock", "clip", 0, []],
    ]);
    expect(list.pictures[0].brief).toBe("Close on the jar, green mango in red masala");
    expect(cutShots(list, [0, 10], cues, 20)).toEqual([
      { t: 0, img: "s1.jpg", fx: "none", cam: [1, 0, 0, 1.2, -10, 10], clip: "knock", sound: 0.9 },
      // Looking at the edge: moved as far as the picture goes, no further.
      { t: 1.5, img: "p-jar.jpg", fx: "dust", cam: [1.5, -25, 0, 1.5, 0, 0], light: [{ kind: "flash", t: 2 }] },
      { t: 4, img: "p-jar-red.jpg", fx: "none", cam: [1.1, 0, 0, 1, 0, 0], cut: "hard" },
      { t: 10, img: "s2.jpg", fx: "none", cam: [1, 0, 0, 1.1, 0, 0], cut: "black", areas: [{ kind: "flame", box: [10, 10, 5, 5] }], light: [{ kind: "glow", at: [12, 12] }] },
      { t: 12, img: "p-faces.jpg", fx: "none", cam: [1.2, 0, 0, 1.3, 0, 0], cut: "hard" },
    ]);
    expect(shotPrompt(list.pictures[2], ["malli (a bride)", "subbamma (her mother-in-law)"])).toMatch(/NEW CAMERA SHOT[\s\S]*malli \(a bride\)[\s\S]*The two women/);
    expect(shotPrompt(list.pictures[1], [])).toMatch(/^Repaint the first picture exactly/);
  });

  it("catches a picture nobody paints, one no shot uses, unknown people and shots out of place", () => {
    const list = parseShots(text.replace("- 4 jar-red", "- 4 jar-blue").replace("2 malli", "3 mali"));
    const found = shotListProblems(list, 2, ["malli", "subbamma"]).join("\n");
    expect(found).toMatch(/no picture "jar-blue"/);
    expect(found).toMatch(/picture jar-red is in no shot/);
    expect(found).toMatch(/"mali" is not under Characters/);
    expect(found).toMatch(/there is no scene 3/);
    expect(() => cutShots(parseShots(text.replace("- 4 jar-red", "- 11 jar-red")), [0, 10], cues, 20)).toThrow(/after scene 1 ends/);
    expect(() => cutShots(parseShots(text.replace("- #2", "- #5")), [0, 10], cues, 20)).toThrow(/2 sentences, no #5/);
    expect(() => parseShots(text.replace("| dust", "| dusty"))).toThrow(/line 13: unknown "dusty"/);
  });

  it("a teaser says only words the story's own recording has at that time", () => {
    const own = JSON.parse(read("stories/sankranti-chinna-kottu/story.json"));
    const teaser = JSON.parse(read("stories/sankranti-chinna-kottu/teaser.json"));
    expect(teaserProblems(teaser, own)).toEqual([]);
    const pics = readdirSync(`${APP_DIR}stories/sankranti-chinna-kottu/img`);
    for (const s of teaser.shots) expect(pics).toContain(s.img);
    expect(teaserProblems({ ...teaser, lines: [{ ...teaser.lines[0], te: "కొత్త మాట" }] }, own)[0]).toMatch(/not said there/);
    expect(teaserProblems({ ...teaser, seconds: 5 }, own).join()).toMatch(/does not fit/);
    expect(teaserGraph(teaser)).toMatch(/amix=inputs=2/);
  });

  it("the pickle story's shot list says what its story.json says", () => {
    const s = JSON.parse(read("stories/attamma-aavakaaya/story.json"));
    const list = parseShots(read("stories/attamma-aavakaaya/shots.md"));
    expect(cutShots(list, s.scenes.map((x) => x.t), s.cues, s.narration.seconds)).toEqual(s.shots);
  });

  it("draws every frame once, the opening on the first shot, and lays a moving shot's sound over the story's", () => {
    const span = shotFrames({ shots: [{ t: 0 }, { t: 1.5 }, { t: 4.01 }], end: 10, lead: INTRO.seconds });
    expect(span[0].from).toBe(0);
    expect(span.at(-1).to).toBe(Math.round(11.2 * 30));
    span.slice(1).forEach((s, i) => expect(s.from).toBe(span[i].to));
    const g = filmGraph({ end: 10, lead: INTRO.seconds, ass: "/a.ass", fonts: "/f/", endScreen: 2, intro: 3, sounds: [{ input: 4, at: 0, seconds: 7.2, volume: 0.9 }] }, "wide");
    expect(g).toMatch(/\[4:a\].*volume=0.9,adelay=0:all=1\[own0\]/);
    // A clip's sound that starts late stays with its picture.
    expect(g).toMatch(/\[4:a\]aresample=44100:async=1:first_pts=0,/);
    expect(g).toMatch(/\[quiet\]\[own0\]amix=inputs=2.*\[told\]/);
    expect(g.match(/\[told\]\[outro\]/g)).toHaveLength(1);
    expect(filmGraph({ end: 10, lead: INTRO.seconds, ass: "/a.ass", fonts: "/f/", fadeAt: 6 }, "short")).toMatch(/trim=start=1.2:duration=10.*scale=1032:576/);
  });
});

describe("the owner's budget", () => {
  it("counts what is paid, and never sends a request that would pass it", async () => {
    let sent = 0;
    const send = async () => ++sent;
    Object.assign(money, { spent: 0, limit: 5 });
    // Side by side: the third would pass 5p, though none has come back yet.
    const got = await Promise.allSettled([paying(TTS_MODEL, send), paying(TTS_MODEL, send), paying(TTS_MODEL, send)]);
    expect(got.map((g) => g.status)).toEqual(["fulfilled", "fulfilled", "rejected"]);
    expect(got[2].reason.message).toMatch(/Stopped at the budget/);
    expect(sent).toBe(2);
    expect(money.spent).toBe(4);
    // A request that fails is not counted.
    Object.assign(money, { spent: 0, limit: Infinity });
    await expect(paying(TTS_MODEL, () => Promise.reject(new Error("500")))).rejects.toThrow("500");
    expect(money.spent).toBe(0);
  });
});
