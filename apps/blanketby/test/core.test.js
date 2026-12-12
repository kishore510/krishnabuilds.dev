// src/core.js is a classic script (it is inlined into pages), so it is run
// here with new Function and its global read back.
import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";

const src = readFileSync(new URL("../src/core.js", import.meta.url), "utf8");
const Core = new Function(`${src}\nreturn BlanketbyCore;`)();

const scenes = [
  { camera: [0, 0, 1], text: ["a"], on: ["dusk", "smoke"], set: { moss: "start" } },
  { camera: [0, 0, 1], text: ["b"], on: ["night"], off: ["smoke"], set: { moss: "lane" } },
  { camera: [0, 0, 1], text: ["c"], on: ["smoke"] },
];

describe("sceneState", () => {
  it("carries flags and settings into later scenes", () => {
    expect(Core.sceneState(scenes, 0)).toEqual({ flags: ["dusk", "smoke"], set: { moss: "start" } });
    expect(Core.sceneState(scenes, 1)).toEqual({ flags: ["dusk", "night"], set: { moss: "lane" } });
    expect(Core.sceneState(scenes, 2)).toEqual({ flags: ["dusk", "night", "smoke"], set: { moss: "lane" } });
  });

  it("going back undoes later scenes", () => {
    Core.sceneState(scenes, 2);
    expect(Core.sceneState(scenes, 0).flags).toEqual(["dusk", "smoke"]);
  });
});

describe("slowness", () => {
  it("winds down from 1 to 2.5 over the story", () => {
    expect(Core.slowness(0, 12)).toBe(1);
    expect(Core.slowness(11, 12)).toBe(2.5);
    expect(Core.slowness(5, 12)).toBeGreaterThan(Core.slowness(4, 12));
    expect(Core.slowness(0, 1)).toBe(1);
  });
});

describe("sceneGap", () => {
  it("pauses longer between scenes as the story goes on, and longest at the end", () => {
    expect(Core.sceneGap(0, 12)).toBe(2.5);
    expect(Core.sceneGap(10, 12)).toBeGreaterThan(Core.sceneGap(5, 12));
    expect(Core.sceneGap(10, 12)).toBeLessThan(5.5);
    expect(Core.sceneGap(11, 12)).toBe(6);
  });
});

describe("cameraTransform", () => {
  it("scales, then centres the spot", () => {
    expect(Core.cameraTransform([600, 800, 1.5])).toBe("scale(1.5) translate(-600px, -800px)");
  });
});

describe("sleep timer", () => {
  it("cycles off, 10, 20, 30 and back to off", () => {
    expect([0, 10, 20, 30].map(Core.nextTimer)).toEqual([10, 20, 30, 0]);
  });

  it("labels the minutes left, rounded up", () => {
    expect(Core.timerLabel(0)).toBe("Timer off");
    expect(Core.timerLabel(-5)).toBe("Timer off");
    expect(Core.timerLabel(60000)).toBe("1 min left");
    expect(Core.timerLabel(61000)).toBe("2 min left");
  });
});

describe("readPrefs", () => {
  it("falls back to music on and no timer", () => {
    expect(Core.readPrefs(null)).toEqual({ music: true, timer: 0 });
    expect(Core.readPrefs("not json")).toEqual({ music: true, timer: 0 });
    expect(Core.readPrefs('{"music":"yes","timer":7}')).toEqual({ music: true, timer: 0 });
  });

  it("keeps valid saved choices", () => {
    expect(Core.readPrefs('{"music":false,"timer":20}')).toEqual({ music: false, timer: 20 });
  });
});

describe("readLast", () => {
  it("reads the last story, its scene and how it was played", () => {
    expect(Core.readLast('{"id":"moss-lights-the-lanterns","scene":4,"listen":true}')).toEqual({ id: "moss-lights-the-lanterns", scene: 4, listen: true, done: false });
    expect(Core.readLast('{"id":"pip","scene":2,"done":true}')).toEqual({ id: "pip", scene: 2, listen: false, done: true });
  });

  it("ignores anything broken", () => {
    expect(Core.readLast(null)).toBeNull();
    expect(Core.readLast("not json")).toBeNull();
    expect(Core.readLast('{"id":"../x"}')).toBeNull();
    expect(Core.readLast('{"id":"pip","scene":-3}')).toEqual({ id: "pip", scene: 0, listen: false, done: false });
    expect(Core.readLast('{"id":"pip","scene":1.5}')?.scene).toBe(0);
  });
});

describe("resumeAt", () => {
  const last = { id: "pip", scene: 5, listen: false, done: false };
  it("carries on from the scene a story was left at", () => {
    expect(Core.resumeAt(last, "pip", 12)).toBe(5);
  });

  it("starts again after goodnight, for another story, or out of range", () => {
    expect(Core.resumeAt({ ...last, done: true }, "pip", 12)).toBe(0);
    expect(Core.resumeAt(last, "nell", 12)).toBe(0);
    expect(Core.resumeAt(last, "pip", 5)).toBe(0);
    expect(Core.resumeAt(null, "pip", 12)).toBe(0);
  });
});
