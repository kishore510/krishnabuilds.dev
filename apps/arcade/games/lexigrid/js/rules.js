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

// The marks as one number (base 3, hit 2 / near 1 / miss 0): fast enough
// to compare thousands of guesses against hundreds of answers.
export function code(guess, target) {
  const r = [0, 0, 0, 0, 0], left = {};
  for (let i = 0; i < LETTERS; i++) { if (guess[i] === target[i]) r[i] = 2; else left[target[i]] = (left[target[i]] || 0) + 1; }
  for (let i = 0; i < LETTERS; i++) if (r[i] !== 2 && left[guess[i]] > 0) { r[i] = 1; left[guess[i]]--; }
  return r[0] * 81 + r[1] * 27 + r[2] * 9 + r[3] * 3 + r[4];
}
export const ALL_HIT = 242;

// The words in `list` that agree with everything the guesses so far said
// (the title's demo, the Proofreader and the bots solve with it).
export function candidates(list, guesses, target) {
  const told = guesses.map((g) => [g, code(g, target)]);
  return list.filter((w) => told.every(([g, c]) => code(g, w) === c));
}

// ---------- the Proofreader ----------
// How many answers a guess leaves on average, if each answer in `set` is
// equally likely (guessing the word itself leaves none).
export function expected(g, set) {
  const m = new Map();
  for (const t of set) { const k = code(g, t); m.set(k, (m.get(k) || 0) + 1); }
  let s = 0; for (const [k, v] of m) s += k === ALL_HIT ? 0 : v * v;
  return s / set.length;
}
// The best first guess over every answer, worked out once (the test checks it).
export const OPENER = { word: 'arise', e: 19.32 };
export function bestGuess(set) {
  if (set.length === ANSWERS.length) return OPENER;
  if (set.length <= 2) return { word: set[0], e: (set.length - 1) / set.length };
  let word = set[0], e = Infinity;
  for (const g of ANSWERS) { const x = expected(g, set); if (x < e - 1e-9 || (Math.abs(x - e) < 1e-9 && set.includes(g) && !set.includes(word))) { e = x; word = g; } }
  return { word, e };
}
const clamp01 = (x) => Math.max(0, Math.min(1, x));
// For each guess: how many answers could still be the word before and after
// it, what it was expected to leave, the Proofreader's own pick, and a skill
// (how close to the best pick, 0-99) and luck (how much better or worse the
// marks fell than expected, 0-99, 50 even).
export function analyse(sheet) {
  let set = ANSWERS.slice();
  const rows = [];
  sheet.g.forEach((g, i) => {
    const before = set.length, eYou = expected(g, set), best = bestGuess(set);
    const told = code(g, sheet.w), next = set.filter((w) => code(g, w) === told && w !== g);
    // a word outside the answers (a practice or old sheet) still has to stay possible
    if (!next.includes(sheet.w) && g !== sheet.w) next.push(sheet.w);
    const span = Math.log(before + 1) - Math.log(best.e + 1);
    const skill = before <= 1 ? (g === sheet.w ? 99 : 0) : Math.round(99 * clamp01(span > 0 ? (Math.log(before + 1) - Math.log(eYou + 1)) / span : 1));
    const left = g === sheet.w ? 0 : next.length;
    const luck = before <= 1 ? 50 : Math.round(99 * clamp01(0.5 + 0.25 * Math.log2((eYou + 1) / (left + 1))));
    rows.push({ g, before, after: left, eYou, best: best.word, eBest: best.e, skill, luck, fits: set.includes(g) });
    set = next;
  });
  const avg = (k) => Math.round(rows.reduce((s, r) => s + r[k], 0) / Math.max(1, rows.length));
  return { rows, skill: avg('skill'), luck: avg('luck') };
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
  if (guesses.includes(guess)) return 'Already set that one';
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

// ---------- everyone's tally ----------
// `t` is the server's tally for a day ({ players, dist: [6], lost }, see
// src/lexigrid-tally.js); `tries` is this sheet's (0 if lost). `beat` is the
// share of the other players who took more tries or lost (null if nobody
// else has printed it yet); `avg` is the winners' average tries.
export function compare(t, tries) {
  const won = t.dist.reduce((a, b) => a + b, 0);
  const avg = won ? t.dist.reduce((a, n, i) => a + n * (i + 1), 0) / won : 0;
  const others = t.players - 1;
  let worse = 0;
  if (tries) { worse = t.lost; for (let i = tries; i < ROWS; i++) worse += t.dist[i]; }
  return { players: t.players, won, avg, solved: t.players ? Math.round((won / t.players) * 100) : 0, beat: others > 0 ? Math.round((Math.min(worse, others) / others) * 100) : null };
}
