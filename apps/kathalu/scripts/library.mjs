// @ts-check
// How the library is arranged: which stories go in each theme and series,
// and which two to offer at the end of a story. Plain functions over the
// stories, newest first, so test/library.test.js can check them.

import { THEMES } from "./story.mjs";

/** @typedef {import("./story.mjs").Story} Story @typedef {import("./story.mjs").Series} Series */

/** Minutes, rounded, at least 1. @param {Story} story */
export const minutes = (story) => Math.max(1, Math.round(story.narration.seconds / 60));

/** The themes that have stories, in THEMES order, each with its stories newest first. @param {Story[]} stories */
export function themeShelves(stories) {
  return THEMES.map((theme) => ({ theme, stories: stories.filter((s) => s.themes.includes(theme.id)) })).filter((t) => t.stories.length);
}

/** The series that have stories, newest-updated first, each with its stories in part order. @param {Story[]} stories @param {Map<string, Series>} series */
export function seriesShelves(stories, series) {
  return [...series.values()]
    .map((s) => ({
      series: s,
      stories: stories.filter((x) => x.series?.id === s.id).sort((a, b) => (a.series?.part ?? 0) - (b.series?.part ?? 0)),
    }))
    .filter((s) => s.stories.length)
    .sort((a, b) => Math.max(...b.stories.map((x) => x.number)) - Math.max(...a.stories.map((x) => x.number)));
}

/**
 * Up to two stories to play after this one: first the next part of its
 * series, or else the next older story in its first theme (wrapping round to
 * the newest); then the newest story in the library not already chosen.
 * @param {Story} story @param {Story[]} stories newest first
 */
export function playNext(story, stories) {
  const others = stories.filter((s) => s.id !== story.id);
  /** @type {Story | undefined} */
  let first;
  if (story.series) {
    const sid = story.series.id;
    const part = story.series.part;
    first = others.filter((s) => s.series?.id === sid && (s.series?.part ?? 0) > part).sort((a, b) => (a.series?.part ?? 0) - (b.series?.part ?? 0))[0];
  }
  if (!first) {
    const shelf = stories.filter((s) => s.themes.includes(story.themes[0]));
    const at = shelf.findIndex((s) => s.id === story.id);
    first = [...shelf.slice(at + 1), ...shelf.slice(0, at)][0];
  }
  const second = others.find((s) => s !== first);
  return /** @type {Story[]} */ ([first, second].filter(Boolean));
}

/**
 * Every other story, in the order "And then another" plays them after this
 * one: what playNext offers first, then the rest of the library, newest
 * first. The player skips any already played in this sitting, so a long
 * listen goes through the library once and then stops.
 * @param {Story} story @param {Story[]} stories newest first
 */
export function playOrder(story, stories) {
  const first = playNext(story, stories);
  return [...first, ...stories.filter((s) => s.id !== story.id && !first.includes(s))];
}
