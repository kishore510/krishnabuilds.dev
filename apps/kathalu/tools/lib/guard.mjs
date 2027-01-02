// The checks before a step that costs money, so a mistake is caught while it
// is still free: what would be paid for, whether the owner's budget covers all
// of it, and whether each picture's brief was read against the words.

import { pounds } from "./animation.mjs";

/**
 * Which scenes to record (or paint), from 0. One asked for is always made
 * again; otherwise only those not made yet, unless every one is asked for.
 * @param {boolean[]} made whether each scene has one already
 * @param {{ only?: number, again?: boolean }} [ask] `only` counts from 1
 */
export function toMake(made, ask = {}) {
  if (ask.only !== undefined) {
    if (!(ask.only >= 1 && ask.only <= made.length && Number.isInteger(ask.only))) throw new Error(`There is no scene ${ask.only}`);
    return [ask.only - 1];
  }
  return made.flatMap((m, i) => (m && !ask.again ? [] : [i]));
}

/**
 * Why a paid step may not start, or undefined. All or nothing: a step that
 * would run out of budget half way is not begun.
 * @param {{ cost: number, spent: number, limit: number }} m pence
 */
export function spendProblem({ cost, spent, limit }) {
  if (cost <= 0) return undefined;
  if (limit === Infinity) return "Nothing was paid for. Once the owner has agreed a limit for the whole story, add --budget=<pounds>.";
  if (spent + cost > limit) return `That would pass the budget of ${pounds(limit)} (${pounds(spent)} spent, about ${pounds(cost)} to go), so nothing was paid for. Ask the owner first.`;
  return undefined;
}

/** @typedef {{ name: string, words: string, brief: string }} Brief */

const line = (/** @type {string} */ s) => s.replace(/\s+/g, " ").trim();

/** The blocks of checks.md, by picture name. @param {string} text */
function blocks(text) {
  /** @type {Map<string, { words: string, brief: string, checked: string }>} */
  const out = new Map();
  for (const part of text.split(/^## /m).slice(1)) {
    const get = (/** @type {string} */ key) => part.match(new RegExp(`^${key}:[ \\t]*(.*)$`, "m"))?.[1].trim() ?? "";
    out.set(part.split("\n")[0].trim(), { words: get("words"), brief: get("brief"), checked: get("checked") });
  }
  return out;
}

/**
 * The names of the pictures not yet checked against the words: nothing after
 * `checked:`, or the words or the brief have changed since.
 * @param {string} text checks.md @param {Brief[]} briefs
 */
export function unchecked(text, briefs) {
  const have = blocks(text);
  return briefs.filter((b) => {
    const c = have.get(b.name);
    return !c?.checked || c.words !== line(b.words) || c.brief !== line(b.brief);
  }).map((b) => b.name);
}

/** checks.md with a block for each of these to fill in, the others kept. @param {string} text @param {Brief[]} briefs @param {string[]} names */
export function askChecks(text, briefs, names) {
  const have = blocks(text);
  for (const b of briefs) if (names.includes(b.name)) have.set(b.name, { words: line(b.words), brief: line(b.brief), checked: "" });
  return [
    "# Each picture against the words, before it is paid for",
    "",
    "After `checked:`, say in a few words what you checked: the moment, who and how",
    "many, the same things looking the same, time and weather, would they really,",
    "the facts. If anything is wrong, put the brief right first.",
    ...[...have].map(([name, c]) => `\n## ${name}\n\nwords: ${c.words}\nbrief: ${c.brief}\nchecked:${c.checked ? ` ${c.checked}` : ""}`),
    "",
  ].join("\n");
}
