// Lexigrid's rules, pure and DOM-free (tested by scripts/lexigrid.test.mjs):
// which word belongs to which day, scoring a guess, the keyboard's colours,
// Strict press, the Proof Book's numbers and the share card.
import { ANSWERS, VALID } from './words.js';

export const LETTERS = 5, ROWS = 6;
export const ARCHIVE_DAYS = 30; // how far back the Proof Book lets you print a missed day

// ---------- days ----------
// Day 1 is 1 January 2024 on the player's own calendar, as the old game
// counted. Local dates are turned into UTC midnights before subtracting, so a
// clock change never makes a day 23 or 25 hours long.
const EPOCH = Date.UTC(2024, 0, 1);
export function dayNumber(d = new Date()) {
  return Math.round((Date.UTC(d.getFullYear(), d.getMonth(), d.getDate()) - EPOCH) / 864e5) + 1;
}
export function dateOf(day) { const u = new Date(EPOCH + (day - 1) * 864e5); return new Date(u.getUTCFullYear(), u.getUTCMonth(), u.getUTCDate()); }
export function msToMidnight(d = new Date()) { const n = new Date(d.getFullYear(), d.getMonth(), d.getDate() + 1); return n - d; }

// ---------- the daily order ----------
// The old game walked an A-Z list a word a day, so after one day you knew
// roughly what came next. Now each lap of the answers is its own fixed
// shuffle (the same for everyone), and the next lap is shuffled again.
const SEED = 0x1e816d;
function rng(seed) {
  let a = seed >>> 0;
  return () => { a = (a + 0x6d2b79f5) >>> 0; let t = a; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
}
const laps = [];
export function order(lap) {
  if (laps[lap]) return laps[lap];
  const n = ANSWERS.length, a = Array.from({ length: n }, (_, i) => i), r = rng(SEED + lap * 7919);
  for (let i = n - 1; i > 0; i--) { const j = Math.floor(r() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; }
  // never the same word two days running across a lap's seam
  if (lap > 0 && a[0] === order(lap - 1)[n - 1]) [a[0], a[1]] = [a[1], a[0]];
  return (laps[lap] = a);
}
export function answerFor(day) {
  const n = ANSWERS.length, i = Math.max(0, day - 1), lap = Math.floor(i / n);
  return ANSWERS[order(lap)[i - lap * n]];
}
export const isWord = (w) => VALID.has(w);

// ---------- scoring ----------
// 'hit': right letter, right place. 'near': in the word, elsewhere (each
// letter of the answer is used once, hits first). 'miss': not (or no more).
export function score(guess, target) {
  const res = Array(LETTERS).fill('miss'), left = {};
  for (let i = 0; i < LETTERS; i++) {
    if (guess[i] === target[i]) res[i] = 'hit';
    else left[target[i]] = (left[target[i]] || 0) + 1;
  }
  for (let i = 0; i < LETTERS; i++) {
    if (res[i] === 'hit') continue;
    if (left[guess[i]] > 0) { res[i] = 'near'; left[guess[i]]--; }
  }
  return res;
}
const RANK = { hit: 3, near: 2, miss: 1 };
export function keyState(guesses, target) {
  const k = {};
  for (const g of guesses) score(g, target).forEach((s, i) => { if (!k[g[i]] || RANK[s] > RANK[k[g[i]]]) k[g[i]] = s; });
  return k;
}
// How much of the word you have: each hit counts 1, each letter known to be
// in the word but not yet placed counts a half. 0..5; the music layers on it.
export function progress(guesses, target) {
  if (!guesses.length) return 0;
  const hits = new Set(), letters = {};
  for (const g of guesses) {
    const r = score(g, target), here = {};
    r.forEach((s, i) => { if (s === 'hit') hits.add(i); if (s !== 'miss') here[g[i]] = (here[g[i]] || 0) + 1; });
    for (const c in here) letters[c] = Math.max(letters[c] || 0, here[c]);
  }
  const placed = {}; for (const i of hits) placed[target[i]] = (placed[target[i]] || 0) + 1;
  let loose = 0; for (const c in letters) loose += Math.max(0, letters[c] - (placed[c] || 0));
  return Math.min(LETTERS, hits.size + loose * 0.5);
}

// The words in `list` that agree with everything the guesses so far said
// (the title's demo and the bots solve with it).
export function candidates(list, guesses, target) {
  const told = guesses.map((g) => [g, score(g, target).join()]);
  return list.filter((w) => told.every(([g, r]) => score(g, w).join() === r));
}

// Strict press: every hit stays where it is and every near is used again.
// Returns the reason a guess is refused, or null.
const ORD = ['1st', '2nd', '3rd', '4th', '5th'];
export function strictProblem(guess, guesses, target) {
  for (const g of guesses) {
    const r = score(g, target);
    for (let i = 0; i < LETTERS; i++) if (r[i] === 'hit' && guess[i] !== g[i]) return `${ORD[i]} letter must be ${g[i].toUpperCase()}`;
    const need = {};
    r.forEach((s, i) => { if (s !== 'miss') need[g[i]] = (need[g[i]] || 0) + 1; });
    for (const c in need) if ([...guess].filter((x) => x === c).length < need[c]) return `Use the ${c.toUpperCase()}`;
  }
  return null;
}

// What a guess would be told, in order of checks. null means it can be set.
export function refuse(guess, guesses, target, strict) {
  if (guess.length < LETTERS) return 'Five letters, please';
  if (!VALID.has(guess)) return 'Not in the word list';
  if (strict) return strictProblem(guess, guesses, target);
  return null;
}
export function status(guesses, target) {
  if (guesses.length && guesses[guesses.length - 1] === target) return 'won';
  return guesses.length >= ROWS ? 'lost' : 'playing';
}

// ---------- the Proof Book ----------
// `days` maps a day number to its sheet: { w: answer, g: [guesses], st:
// 'playing' | 'won' | 'lost', late: true if printed after its day, strict }.
// `legacy` is the old game's streak ({ streak, last, max }), joined on where
// the history runs out.
export function stats(days, today, legacy) {
  const dist = Array(ROWS).fill(0);
  let played = 0, won = 0, late = 0;
  for (const k in days) {
    const d = days[k];
    if (d.st === 'playing') continue;
    played++;
    if (d.late) late++;
    if (d.st === 'won') { won++; dist[d.g.length - 1]++; }
  }
  const onTime = (n) => days[n] && days[n].st === 'won' && !days[n].late;
  const run = (from) => {
    let n = from, c = 0;
    while (onTime(n)) { c++; n--; }
    if (legacy && legacy.streak > 0 && n === legacy.last && !days[n]) c += legacy.streak;
    return c;
  };
  const current = run(onTime(today) ? today : today - 1);
  let best = legacy ? legacy.max || 0 : 0;
  for (const k in days) { const n = +k; if (onTime(n) && !onTime(n + 1)) best = Math.max(best, run(n)); }
  best = Math.max(best, current);
  return { played, won, late, pct: played ? Math.round((won / played) * 100) : 0, dist, current, best };
}

// The share card: a grid of squares, never the letters.
const SQ = { hit: '🟦', near: '🟧', miss: '⬛' };
export function shareText(day, sheet) {
  const n = sheet.st === 'won' ? sheet.g.length : 'X';
  const rows = sheet.g.map((g) => score(g, sheet.w).map((s) => SQ[s]).join(''));
  return [`Lexigrid No. ${day} ${n}/${ROWS}${sheet.strict ? '*' : ''}${sheet.late ? ' (late edition)' : ''}`, ...rows, 'arcade.krishnabuilds.dev/games/lexigrid/'].join('\n');
}

// A comic word for a win, by how many guesses it took.
export const PRAISE = ['Hole in one!', 'Brilliant!', 'Splendid!', 'Neatly set!', 'Phew!', 'By a whisker!'];
