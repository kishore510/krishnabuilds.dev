import { readdirSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { loadShort, pieces, plan, problems, shortMetadata } from "../tools/short.mjs";

const names = readdirSync(new URL("../shorts/", import.meta.url)).map((f) => f.replace(".json", ""));

describe("Shorts", () => {
  it.each(names)("%s has its pictures, its words and a title that fits", (name) => {
    expect(problems(loadShort(name))).toEqual([]);
  });

  it("puts the words and the sound on the Short's own clock", () => {
    const short = { ...loadShort(names[0]), cuts: [
      { from: 10, to: 12, shots: [{ at: 0, picture: "s1", from: [1, 50, 50], to: [1, 50, 50] }] },
      { from: 30, to: 35, shots: [{ at: 0, picture: "s2", from: [1, 50, 50], to: [1, 50, 50] }] },
    ] };
    const p = plan(short, [[10, 12, "ఒకటి"], [20, 21, "కాదు"], [30, 32, "రెండు"]]);
    expect(p.seconds).toBe(7);
    expect(p.shots.map((s) => [s.t, s.e])).toEqual([[0, 2], [2, 7]]);
    expect(p.captions.map((c) => c[2])).toEqual(["ఒకటి", "రెండు"]);
    expect(p.captions[1][0]).toBeCloseTo(1.95);
    expect(p.sound[1]).toEqual({ from: 30, to: 32.15, length: 5 });
  });

  it("loses no word when it splits a line", () => {
    const line = "గోపీకి కోపం వచ్చింది: ముందు మీ ఇంట్లో వాళ్లని అడుగు, రా!";
    expect(pieces(line).join(" ")).toBe(line);
  });

  it("uploads private, and points to the full story", () => {
    const short = loadShort("cat");
    const meta = shortMetadata(short, short.end);
    expect(meta.status.privacyStatus).toBe("private");
    expect(meta.snippet.description).toContain(`https://youtu.be/${short.full}`);
  });
});
