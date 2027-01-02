import { describe, expect, it } from "vitest";

import { askChecks, spendProblem, toMake, unchecked } from "../tools/lib/guard.mjs";

describe("what would be paid for", () => {
  const made = [true, true, false, false];

  it("makes only what is missing", () => {
    expect(toMake(made)).toEqual([2, 3]);
    expect(toMake([true, true])).toEqual([]);
  });

  it("makes one again, or all again, only when asked", () => {
    expect(toMake(made, { only: 1 })).toEqual([0]);
    expect(toMake(made, { again: true })).toEqual([0, 1, 2, 3]);
  });

  it("refuses a scene that isn't there", () => {
    expect(() => toMake(made, { only: 5 })).toThrow("no scene 5");
    expect(() => toMake(made, { only: NaN })).toThrow("no scene");
  });
});

describe("the owner's budget", () => {
  it("nothing is paid for without one", () => {
    expect(spendProblem({ cost: 24, spent: 0, limit: Infinity })).toContain("--budget");
  });

  it("a step that would run out half way is not begun", () => {
    // The Ten-Day Bet, 2 January 2027: every scene again, and 12 left unrecorded.
    expect(spendProblem({ cost: 100, spent: 166, limit: 230 })).toContain("nothing was paid for");
    expect(spendProblem({ cost: 24, spent: 166, limit: 230 })).toBeUndefined();
  });

  it("a step with nothing to pay for needs no budget", () => {
    expect(spendProblem({ cost: 0, spent: 300, limit: Infinity })).toBeUndefined();
  });
});

describe("each picture against the words", () => {
  const briefs = [
    { name: "s1", words: "తలుపు తీస్తే, నలభై మంది!", brief: "About thirty faces in three rows." },
    { name: "s2", words: "పిల్లి దూకింది.", brief: "The cat leaps, he throws up his hands." },
  ];
  const fill = (/** @type {string} */ text) => text.replace(/^checked:$/gm, "checked: moment, forty people, night rain");

  it("asks for every one, then passes once they are filled in", () => {
    expect(unchecked("", briefs)).toEqual(["s1", "s2"]);
    const asked = askChecks("", briefs, ["s1", "s2"]);
    expect(unchecked(asked, briefs)).toEqual(["s1", "s2"]);
    expect(unchecked(fill(asked), briefs)).toEqual([]);
  });

  it("asks again when the words or the brief change, and keeps the others", () => {
    const done = fill(askChecks("", briefs, ["s1", "s2"]));
    const changed = [briefs[0], { ...briefs[1], brief: "He sits, head down." }];
    expect(unchecked(done, changed)).toEqual(["s2"]);
    expect(unchecked(askChecks(done, changed, ["s2"]), changed)).toEqual(["s2"]);
    expect(unchecked(done, [{ ...briefs[0], words: "ఇంకో మాట." }])).toEqual(["s1"]);
  });
});
