import { describe, expect, it } from "vitest";

import { fold, lengthBand, pick, searchIndex } from "../scripts/search.mjs";
import { loadSeries, loadStories } from "../scripts/story.mjs";

const all = loadStories().map((s) => s.story);
const index = searchIndex(all, loadSeries());
const ids = (want) => pick(index, want, fold).map((e) => e.id);

describe("search", () => {
  it("folds the ways English letters spell Telugu into one", () => {
    expect(fold("Thenaali")).toBe(fold("tenali"));
    expect(fold("Veerayya")).toBe(fold("virayya"));
    expect(fold("Krishnadevaraya")).toBe(fold("krisnadevaraya"));
    expect(fold("తెనాలి!")).toBe("తెనాలి");
  });

  it("finds the Tenali stories from Telugu or English letters", () => {
    const tenali = all.filter((s) => s.series?.id === "tenali").map((s) => s.id);
    expect(tenali.length).toBeGreaterThan(0);
    for (const q of ["tenali", "Thenaali", "తెనాలి"]) expect(ids({ q })).toEqual(expect.arrayContaining(tenali));
    expect(ids({ q: "tenali" }).sort()).toEqual(ids({ q: "తెనాలి" }).sort());
  });

  it("needs every word of the query, and finds nothing for nonsense", () => {
    expect(ids({ q: "zzqx" })).toEqual([]);
    expect(ids({ q: "crane" })).toContain("abaddhala-konga");
    expect(ids({ q: "crane tenali" })).toEqual([]);
  });

  it("sorts newest, oldest, shortest and A to Z, and filters", () => {
    expect(ids({})).toEqual(all.map((s) => s.id));
    expect(ids({ sort: "oldest" })).toEqual([...all].reverse().map((s) => s.id));
    const secs = pick(index, { sort: "shortest" }, fold).map((e) => e.sec);
    expect(secs).toEqual([...secs].sort((a, b) => a - b));
    const names = pick(index, { sort: "az" }, fold).map((e) => e.en.toLowerCase());
    expect(names).toEqual([...names].sort());
    expect(pick(index, { theme: "animals" }, fold).every((e) => e.themes.includes("animals"))).toBe(true);
    const parts = pick(index, { series: "panchatantra" }, fold).map((e) => e.part);
    expect(parts).toEqual([...parts].sort((a, b) => a - b));
    expect(pick(index, { len: "short" }, fold).every((e) => e.len === "short")).toBe(true);
  });

  it("sorts the most listened first, newest first among equals", () => {
    const heard = index.map((e, i) => ({ ...e, listens: i === 3 ? 50 : i === 5 ? 9 : 0 }));
    const order = pick(heard, { sort: "listens" }, fold).map((e) => e.id);
    expect(order.slice(0, 2)).toEqual([index[3].id, index[5].id]);
    expect(order.slice(2)).toEqual(index.filter((_, i) => i !== 3 && i !== 5).map((e) => e.id));
  });

  it("puts every story in a length band", () => {
    expect([1, 2, 3, 4, 9].map(lengthBand)).toEqual(["short", "short", "medium", "long", "long"]);
  });

  it("keeps the index small", () => {
    expect(JSON.stringify(index).length / index.length).toBeLessThan(1500);
  });
});
