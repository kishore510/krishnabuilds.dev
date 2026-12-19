// @ts-check
// Finding a story on the All stories page (/all/). The build writes
// /search.json, one small entry per story, and the page filters it as you
// type, on the device: nothing is sent anywhere. test/search.test.js checks
// both halves.
//
// Each entry carries `k`, everything a listener might type to find the
// story, folded by `fold`: its titles in Telugu, English letters and
// English, the summary and description, the place, the people in it, and its
// series and themes in both languages. The page folds the query the same way
// (the build inlines `fold` into it), so "tenali", "Thenaali" and "తెనాలి"
// all find the Tenali Ramakrishna stories.

import { minutes } from "./library.mjs";
import { THEMES } from "./story.mjs";
import { latinFor, namesIn, translit } from "./translit.mjs";

/** @typedef {import("./story.mjs").Story} Story @typedef {import("./story.mjs").Series} Series */

/**
 * Text folded for matching: lower case, no marks or punctuation, and the
 * spellings English letters give Telugu in more than one way made one
 * (aa and a, ee and i, oo and u, th and t, a doubled letter and a single one).
 * Telugu script is kept as it is. Inlined into the page as source, so it
 * uses nothing from outside itself.
 * @param {string} text
 */
export function fold(text) {
  return text
    .normalize("NFKD")
    .toLowerCase()
    .replace(/\p{Script=Inherited}/gu, "")
    .replace(/[^a-z0-9\p{Script=Telugu}]+/gu, " ")
    .replace(/([kgcjtdpb])h+/g, "$1")
    .replace(/sh/g, "s")
    .replace(/ee/g, "i")
    .replace(/oo/g, "u")
    .replace(/w/g, "v")
    .replace(/([a-z])\1+/g, "$1")
    .trim();
}

/** The story's length band for the filter. @param {number} min */
export const lengthBand = (min) => (min <= 2 ? "short" : min <= 3 ? "medium" : "long");

/** The length filter's choices, in order. */
export const LENGTHS = [
  { id: "short", label: "Up to 2 min" },
  { id: "medium", label: "About 3 min" },
  { id: "long", label: "4 min or more" },
];

/**
 * The search index: one entry per story, in the order given (newest first).
 * @param {Story[]} stories @param {Map<string, Series>} series
 */
export function searchIndex(stories, series) {
  const themeById = new Map(THEMES.map((t) => [t.id, t]));
  return stories.map((story) => {
    const lat = latinFor(story);
    const s = story.series ? series.get(story.series.id) : undefined;
    const themes = story.themes.map((t) => themeById.get(t)).filter((t) => t !== undefined);
    const words = [
      story.title,
      lat(story.title),
      story.titleEn,
      story.summary,
      story.description,
      story.place,
      ...namesIn(story.scenes.map((x) => x.en)),
      ...(s ? [s.title, translit(s.title), s.titleEn] : []),
      ...themes.flatMap((t) => [t.title, t.titleEn]),
    ];
    const min = minutes(story);
    return {
      id: story.id,
      n: story.number,
      sec: Math.round(story.narration.seconds),
      len: lengthBand(min),
      en: story.titleEn,
      ...(story.series ? { series: story.series.id, part: story.series.part } : {}),
      themes: story.themes,
      k: [...new Set(words.map(fold))].join(" | "),
      /** @type {number | undefined} filled in the page from /api/listens */
      listens: undefined,
    };
  });
}

/** @typedef {ReturnType<typeof searchIndex>[number]} Entry */

/**
 * The stories the page shows, in order: those matching every word of the
 * query and every filter, sorted. The page does the same with the same
 * function, inlined. Uses nothing from outside itself but `fold`.
 * @param {Entry[]} index
 * @param {{ q?: string, sort?: string, theme?: string, series?: string, len?: string }} want
 * @param {(text: string) => string} foldText
 */
export function pick(index, want, foldText) {
  const words = foldText(want.q ?? "").split(" ").filter(Boolean);
  const out = index.filter(
    (e) =>
      words.every((w) => e.k.includes(w)) &&
      (!want.theme || e.themes.includes(want.theme)) &&
      (!want.series || e.series === want.series) &&
      (!want.len || e.len === want.len),
  );
  /** @type {Record<string, (a: Entry, b: Entry) => number>} */
  const by = {
    newest: (a, b) => b.n - a.n,
    oldest: (a, b) => a.n - b.n,
    shortest: (a, b) => a.sec - b.sec || b.n - a.n,
    az: (a, b) => a.en.localeCompare(b.en, "en", { sensitivity: "base" }),
    // Listens are added to the entries in the page, from /api/listens.
    listens: (a, b) => (b.listens ?? 0) - (a.listens ?? 0) || b.n - a.n,
  };
  // A series filter reads best in part order, unless a sort was chosen.
  const order = want.sort && by[want.sort] ? by[want.sort] : want.series ? (/** @type {Entry} */ a, /** @type {Entry} */ b) => (a.part ?? 0) - (b.part ?? 0) : by.newest;
  return out.sort(order);
}
