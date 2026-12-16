import { describe, expect, it } from "vitest";

import { minutes, playNext, playOrder, seriesShelves, themeShelves } from "../scripts/library.mjs";

/** A made-up story with just what the library looks at. */
const s = (number, themes, series) => ({ id: `s${number}`, number, themes, series, narration: { seconds: 100 } });
// Newest first, as loadStories gives them.
const lib = [s(6, ["kind"], { id: "tenali", part: 2 }), s(5, ["clever"]), s(4, ["kind", "animals"]), s(3, ["clever"], { id: "tenali", part: 1 }), s(2, ["clever"]), s(1, ["kind"])];
const ids = (list) => list.map((x) => x.id);

describe("library", () => {
  it("lists themes in the fixed order, skipping empty ones, newest first", () => {
    const shelves = themeShelves(lib);
    expect(shelves.map((t) => t.theme.id)).toEqual(["clever", "kind", "animals"]);
    expect(ids(shelves[0].stories)).toEqual(["s5", "s3", "s2"]);
  });

  it("lists series in part order, skipping ones with no stories", () => {
    const series = new Map([
      ["tenali", { id: "tenali" }],
      ["panchatantra", { id: "panchatantra" }],
    ]);
    const shelves = seriesShelves(lib, series);
    expect(shelves.map((x) => x.series.id)).toEqual(["tenali"]);
    expect(ids(shelves[0].stories)).toEqual(["s3", "s6"]);
  });

  it("plays every other story once, starting with what playNext offers", () => {
    expect(ids(playOrder(lib[3], lib))).toEqual(["s6", "s5", "s4", "s2", "s1"]);
    expect(ids(playOrder(lib[0], lib))).toEqual(["s4", "s5", "s3", "s2", "s1"]);
  });

  it("offers the next part of a series, then the newest story", () => {
    expect(ids(playNext(lib[3], lib))).toEqual(["s6", "s5"]);
  });

  it("offers the next older story in the first theme, wrapping round", () => {
    expect(ids(playNext(lib[1], lib))).toEqual(["s3", "s6"]);
    expect(ids(playNext(lib[4], lib))).toEqual(["s5", "s6"]);
  });

  it("never offers the story itself or the same one twice", () => {
    for (const story of lib) {
      const next = ids(playNext(story, lib));
      expect(next).not.toContain(story.id);
      expect(new Set(next).size).toBe(next.length);
    }
  });

  it("rounds lengths to whole minutes, at least one", () => {
    expect(minutes({ narration: { seconds: 20 } })).toBe(1);
    expect(minutes({ narration: { seconds: 149 } })).toBe(2);
  });
});
