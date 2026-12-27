import { describe, expect, it } from "vitest";

import { readFileSync } from "node:fs";
import { runInNewContext } from "node:vm";

import { APP_DIR, AREAS, coverScene, isLive, libraryProblems, LIGHTS, loadSeries, loadStories, problems, SUMMARY_MAX } from "../scripts/story.mjs";

describe("stories", () => {
  it("every story passes its checks", () => {
    expect(() => loadStories()).not.toThrow();
  });

  it("captions fall inside the narration and scenes cover it in order", () => {
    for (const { story } of loadStories()) {
      const last = story.cues[story.cues.length - 1];
      expect(last[1]).toBeLessThanOrEqual(story.narration.seconds + 0.5);
      expect(story.scenes[0].t).toBe(0);
    }
  });

  it("catches a cut that isn't black and a move outside its scene", () => {
    const [{ story, dir }] = loadStories();
    const broken = JSON.parse(JSON.stringify(story));
    broken.scenes[0].cut = "black";
    broken.scenes[1].move = [broken.scenes[2].t + 5, 1.2, 0, 0];
    const found = problems(broken, dir).join("\n");
    expect(found).toMatch(/scene 1: cut is "black"/);
    expect(found).toMatch(/scene 2: move starts at/);
  });

  it("checks the same kinds of area and light that the page draws", () => {
    const ctx = { window: {}, document: {}, Math };
    runInNewContext(readFileSync(`${APP_DIR}src/life.js`, "utf8"), ctx);
    const life = ctx.window.kathaluLife();
    expect(life.AREAS).toEqual(AREAS);
    expect(life.LIGHTS).toEqual(LIGHTS);
  });

  it("catches an unknown area, a box off the picture and a flash with no time", () => {
    const [{ story, dir }] = loadStories();
    const broken = JSON.parse(JSON.stringify(story));
    broken.scenes[0].areas = [{ kind: "fire", box: [0, 0, 10, 10] }];
    broken.scenes[1].areas = [{ kind: "flame", box: [95, 0, 10, 10] }];
    broken.scenes[2].light = [{ kind: "flash" }];
    const found = problems(broken, dir).join("\n");
    expect(found).toMatch(/scene 1: an area is/);
    expect(found).toMatch(/scene 2: an area is/);
    expect(found).toMatch(/scene 3: a flash has a time t/);
  });

  it("catches shots out of order, with no picture, crossfading into themselves, or missing a scene's start", () => {
    const { story, dir } = loadStories().find((x) => x.story.shots);
    const shot = JSON.parse(JSON.stringify(story));
    expect(problems(shot, dir)).toEqual([]);
    shot.shots[1].t = 0;
    shot.shots[2].img = "nope.jpg";
    shot.shots = shot.shots.filter((x) => x.t !== shot.scenes[3].t);
    const k = shot.shots.findIndex((x, i) => i > 3 && x.img === shot.shots[i - 1].img);
    delete shot.shots[k].cut;
    const found = problems(shot, dir).join("\n");
    expect(found).toMatch(/shot 2: starts at 0, out of order/);
    expect(found).toMatch(/shot 3: picture img\/nope.jpg is missing/);
    expect(found).toMatch(/scene 4: no shot starts with it/);
    expect(found).toMatch(/a picture can't crossfade into itself/);
  });

  it("catches a beat with no picture or outside its scene, depth with moving areas, and too many beats", () => {
    const [{ story, dir }] = loadStories();
    const broken = JSON.parse(JSON.stringify(story));
    broken.scenes[0].beat = { img: "nope.jpg", t: 1 };
    broken.scenes[1].beat = { img: broken.scenes[1].img, t: broken.scenes[2].t + 1 };
    broken.scenes[2].depth = { back: "nope.jpg", front: broken.scenes[2].img };
    broken.scenes[2].areas = [{ kind: "flame", box: [0, 0, 10, 10] }];
    broken.scenes[3].beat = { img: broken.scenes[3].img, t: broken.scenes[3].t + 1 };
    const found = problems(broken, dir).join("\n");
    expect(found).toMatch(/scene 1: a beat is \{ img, t, before\? \}/);
    expect(found).toMatch(/scene 2: a beat's time t is inside the scene/);
    expect(found).toMatch(/scene 3: depth is \{ back, front \}/);
    expect(found).toMatch(/scene 3: depth goes in a scene without moving areas/);
    expect(found).toMatch(/two beats a story at most/);
  });

  it("catches a scene out of order and a missing picture", () => {
    const [{ story, dir }] = loadStories();
    const broken = JSON.parse(JSON.stringify(story));
    broken.scenes[2].t = 1;
    broken.scenes[3].img = "nope.jpg";
    const found = problems(broken, dir).join("\n");
    expect(found).toMatch(/scene 3: starts at 1, out of order/);
    expect(found).toMatch(/scene 4: picture img\/nope.jpg is missing/);
  });
});

describe("library fields", () => {
  it("catches a bad theme, a long summary and a bad date", () => {
    const [{ story, dir }] = loadStories();
    const broken = { ...story, themes: ["clever", "pirates"], summary: "x".repeat(SUMMARY_MAX + 1), published: "13 Dec" };
    const found = problems(broken, dir).join("\n");
    expect(found).toMatch(/unknown theme "pirates"/);
    expect(found).toMatch(/summary is \d+ characters/);
    expect(found).toMatch(/published is a date/);
  });

  it("picks the cover scene, and catches one past the last scene", () => {
    const { story, dir } = loadStories().find((s) => s.story.cover === undefined) ?? loadStories()[0];
    expect(coverScene(story)).toBe(story.scenes[0]);
    expect(coverScene({ ...story, cover: 2 })).toBe(story.scenes[1]);
    expect(problems({ ...story, cover: story.scenes.length + 1 }, dir).join("\n")).toMatch(/cover is the number of the scene/);
  });

  it("gives every Panchatantra story a cover from the tale, not the ashram frame", () => {
    for (const { story } of loadStories().filter((s) => s.story.series?.id === "panchatantra")) {
      expect(story.cover ?? 1, story.id).toBeGreaterThan(1);
      expect(story.cover ?? 1, story.id).toBeLessThan(story.scenes.length);
    }
  });

  it("catches a bad translit spelling", () => {
    const [{ story, dir }] = loadStories();
    const found = problems({ ...story, translit: { "Veerayya": "Veerayya", "సోముల": "Sōmula" } }, dir).join("\n");
    expect(found).toMatch(/"Veerayya" should be a Telugu word/);
    expect(found).toMatch(/"సోముల" should be spelled in plain English letters/);
  });

  it("catches a repeated number, an unknown series and a repeated part", () => {
    const stories = loadStories().map((s) => s.story);
    const [a, b] = stories;
    const found = libraryProblems(
      [
        { ...a, series: { id: "tenali", part: 1 } },
        { ...b, number: a.number, series: { id: "tenali", part: 1 } },
        { ...stories[2], series: { id: "nope", part: 1 } },
      ],
      loadSeries(),
    ).join("\n");
    expect(found).toMatch(/number \d+ is also/);
    expect(found).toMatch(/part 1 of tenali is also/);
    expect(found).toMatch(/unknown series "nope"/);
  });

  it("every story is numbered once, newest first", () => {
    const numbers = loadStories().map((s) => s.story.number);
    expect(numbers).toEqual([...numbers].sort((x, y) => y - x));
    expect(new Set(numbers).size).toBe(numbers.length);
  });
});

describe("a story dated ahead", () => {
  it("goes live at noon UK time on its date, winter and summer", () => {
    const winter = { published: "2027-01-26" };
    expect(isLive(winter, new Date("2027-01-25T23:00:00Z"))).toBe(false);
    expect(isLive(winter, new Date("2027-01-26T11:59:00Z"))).toBe(false);
    expect(isLive(winter, new Date("2027-01-26T12:00:00Z"))).toBe(true);
    expect(isLive(winter, new Date("2027-02-01T03:00:00Z"))).toBe(true);
    const summer = { published: "2027-07-06" };
    expect(isLive(summer, new Date("2027-07-06T10:59:00Z"))).toBe(false);
    expect(isLive(summer, new Date("2027-07-06T11:00:00Z"))).toBe(true);
  });
});
