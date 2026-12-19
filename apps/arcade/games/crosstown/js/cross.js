// Crosstown's rules, pure and DOM-free (tested by scripts/crosstown.test.mjs):
// building a crossword from a quarter's clue bank, numbering it, choosing its
// landmark (a word whose letters sit in circled squares), the town's fixed
// neighbourhoods and the night shift's fresh ones, and a puzzle in play.
import { BANK } from './bank.js';
import { QUARTERS, NB, specFor, SHIFT_SPEC } from './data.js';

// ---------- seeded randomness (integer maths, the same everywhere) ----------
export function rng(seed) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0; let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
export function hashStr(s) { let h = 2166136261; for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 16777619); } return h >>> 0; }
function shuffle(arr, R) { for (let i = arr.length - 1; i > 0; i--) { const j = Math.floor(R() * (i + 1)); [arr[i], arr[j]] = [arr[j], arr[i]]; } return arr; }

// ---------- building a grid ----------
// The board while building: "r,c" -> { ch, a, d } (a / d: an across / down
// word already runs through the cell). Words follow the usual crossword
// rules: letters agree where words cross, no two words touch side by side,
// nothing butts onto either end, and every word after the first crosses one
// already placed. The whole grid stays within maxW x maxH.
const key = (r, c) => r + ',' + c;
function fits(B, box, word, r, c, dir, spec, first) {
  const dr = dir === 'A' ? 0 : 1, dc = dir === 'A' ? 1 : 0, n = word.length;
  if (B.has(key(r - dr, c - dc)) || B.has(key(r + dr * n, c + dc * n))) return -1;
  let cross = 0;
  for (let i = 0; i < n; i++) {
    const rr = r + dr * i, cc = c + dc * i, cell = B.get(key(rr, cc));
    if (cell) {
      if (cell.ch !== word[i] || (dir === 'A' ? cell.a : cell.d)) return -1;
      cross++;
    } else if (B.has(key(rr + dc, cc + dr)) || B.has(key(rr - dc, cc - dr))) return -1;
  }
  if ((!first && !cross) || cross === n) return -1;
  const r1 = Math.min(box.r0, r), c1 = Math.min(box.c0, c), r2 = Math.max(box.r1, r + dr * (n - 1)), c2 = Math.max(box.c1, c + dc * (n - 1));
  if (c2 - c1 + 1 > spec.maxW || r2 - r1 + 1 > spec.maxH) return -1;
  return cross;
}
function put(B, box, word, r, c, dir) {
  const dr = dir === 'A' ? 0 : 1, dc = dir === 'A' ? 1 : 0;
  for (let i = 0; i < word.length; i++) {
    const k = key(r + dr * i, c + dc * i), cell = B.get(k) || { ch: word[i], a: false, d: false };
    if (dir === 'A') cell.a = true; else cell.d = true;
    B.set(k, cell);
  }
  box.r0 = Math.min(box.r0, r); box.c0 = Math.min(box.c0, c);
  box.r1 = Math.max(box.r1, r + dr * (word.length - 1)); box.c1 = Math.max(box.c1, c + dc * (word.length - 1));
}
// Every place a word could cross the board, scored: more crossings first,
// then the grid kept compact and close to square, then a little chance.
function bestSpot(B, box, word, spec, R) {
  let best = null;
  for (const [k, cell] of B) {
    const [cr, cc] = k.split(',').map(Number);
    for (let i = 0; i < word.length; i++) {
      if (word[i] !== cell.ch) continue;
      for (const dir of ['A', 'D']) {
        if (dir === 'A' ? cell.a : cell.d) continue;
        const r = dir === 'A' ? cr : cr - i, c = dir === 'A' ? cc - i : cc;
        const x = fits(B, box, word, r, c, dir, spec, false);
        if (x < 1) continue;
        const r2 = Math.max(box.r1, dir === 'D' ? r + word.length - 1 : r), c2 = Math.max(box.c1, dir === 'A' ? c + word.length - 1 : c);
        const w = c2 - Math.min(box.c0, c) + 1, h = r2 - Math.min(box.r0, r) + 1;
        const score = x * 14 - w * h * 0.3 - Math.abs(w - h) * 1.5 + R() * 4;
        if (!best || score > best.score) best = { r, c, dir, score, x };
      }
    }
  }
  return best;
}
function attempt(entries, spec, R) {
  // shuffled, words not used lately first (entries marked `pen` go last)
  const order = shuffle(entries.slice(), R).sort((a, b) => (a.pen ? 1 : 0) - (b.pen ? 1 : 0));
  const firstI = order.findIndex((e) => e.w.length >= 5 && e.w.length <= Math.min(spec.maxW, 8));
  if (firstI < 0) return null;
  const B = new Map(), box = { r0: 0, c0: 0, r1: 0, c1: 0 }, placed = [];
  const first = order.splice(firstI, 1)[0];
  put(B, box, first.w, 0, 0, 'A'); placed.push({ e: first, r: 0, c: 0, dir: 'A' });
  // each step, the word and spot that cross the most (a few candidates at a
  // time, so the grid interlocks rather than branching like a tree)
  let cross = 0;
  while (placed.length < spec.target && order.length) {
    let pick = null, pi = -1;
    const look = Math.min(order.length, 14);
    for (let i = 0; i < look; i++) {
      const s = bestSpot(B, box, order[i].w, spec, R);
      if (s && (!pick || s.score + (order[i].pen ? -6 : 0) > pick.score)) { pick = { ...s, score: s.score + (order[i].pen ? -6 : 0) }; pi = i; }
    }
    if (!pick) { if (order.length > look) { order.splice(0, look); continue; } break; }
    const e = order.splice(pi, 1)[0];
    put(B, box, e.w, pick.r, pick.c, pick.dir); placed.push({ e, r: pick.r, c: pick.c, dir: pick.dir }); cross += pick.x;
  }
  const w = box.c1 - box.c0 + 1, h = box.r1 - box.r0 + 1;
  return { placed, box, w, h, cross, score: Math.min(placed.length, spec.target) * 100 + (cross - placed.length + 1) * 14 - w * h * 0.25 - Math.abs(w - h) * 2 };
}
// The finished grid: cells (letters, '' for town), the words numbered in
// reading order, and for each cell the words that run through it.
function finish(best) {
  const { placed, box, w, h } = best;
  const cells = new Array(w * h).fill('');
  const starts = new Map();
  for (const p of placed) {
    const r = p.r - box.r0, c = p.c - box.c0;
    p.rr = r; p.cc = c;
    for (let i = 0; i < p.e.w.length; i++) cells[(r + (p.dir === 'D' ? i : 0)) * w + c + (p.dir === 'A' ? i : 0)] = p.e.w[i];
    starts.set(r * w + c, true);
  }
  const nums = new Map();
  [...starts.keys()].sort((a, b) => a - b).forEach((idx, i) => nums.set(idx, i + 1));
  const words = placed.map((p) => {
    const idxs = [];
    for (let i = 0; i < p.e.w.length; i++) idxs.push((p.rr + (p.dir === 'D' ? i : 0)) * w + p.cc + (p.dir === 'A' ? i : 0));
    return { num: nums.get(p.rr * w + p.cc), dir: p.dir, ans: p.e.w, clue: p.e.clue, cells: idxs };
  }).sort((a, b) => (a.dir === b.dir ? a.num - b.num : a.dir === 'A' ? -1 : 1));
  const cw = cells.map(() => []);
  words.forEach((wd, wi) => wd.cells.forEach((idx) => cw[idx].push(wi)));
  return { w, h, cells, words, cw, nums: Object.fromEntries(nums), cross: best.cross };
}
// A crossword from these entries: the best of several seeded attempts, or
// null if none reaches spec.min words.
export function buildGrid(entries, seed, spec, tries = 30) {
  const R = rng(seed);
  let best = null;
  for (let t = 0; t < tries; t++) {
    const a = attempt(entries, spec, R);
    if (a && a.placed.length >= spec.min && (!best || a.score > best.score)) best = a;
  }
  return best ? finish(best) : null;
}

// ---------- the landmark ----------
// A word from the bank that is not on the grid, whose letters can each be
// given a different square of the grid (spread over as many streets as can
// be). Its letters are circled, in no order: name it to light the landmark.
export function pickMystery(puz, pool, seed) {
  const R = rng(seed ^ 0x5bd1e995);
  const onGrid = new Set(puz.words.map((w) => w.ans));
  const ok = (e) => !onGrid.has(e.w) && ![...onGrid].some((g) => g.includes(e.w) || e.w.includes(g));
  const cands = shuffle(pool.filter((e) => ok(e) && e.w.length >= 4 && e.w.length <= 7), R);
  cands.sort((a, b) => (a.pen ? 1 : 0) - (b.pen ? 1 : 0) || (a.w.length >= 5 ? 0 : 1) - (b.w.length >= 5 ? 0 : 1));
  for (const e of cands) {
    const cells = assign(puz, e.w, R);
    if (cells) return { ans: e.w, clue: e.clue, cells };
  }
  return null;
}
function assign(puz, word, R) {
  const used = new Set(), wordUse = new Array(puz.words.length).fill(0), out = [];
  const letters = shuffle([...word].map((ch, i) => ({ ch, i })), R);
  for (const { ch } of letters) {
    let best = -1, bs = -1e9;
    for (let idx = 0; idx < puz.cells.length; idx++) {
      if (puz.cells[idx] !== ch || used.has(idx)) continue;
      const ws = puz.cw[idx], s = -ws.reduce((t, wi) => t + wordUse[wi] * 10, 0) - (ws.length > 1 ? 3 : 0) + R() * 2;
      if (s > bs) { bs = s; best = idx; }
    }
    if (best < 0) return null;
    used.add(best); out.push(best); puz.cw[best].forEach((wi) => wordUse[wi]++);
  }
  // spread over at least three streets (or every letter on its own street)
  const streets = new Set(); out.forEach((idx) => puz.cw[idx].forEach((wi) => streets.add(wi)));
  if (streets.size < Math.min(3, out.length)) return null;
  return out.sort((a, b) => a - b);
}

// ---------- the town and the night shift ----------
const memo = new Map();
// Neighbourhood n (0-3) of quarter qi: the same grid for everyone. Words on
// the quarter's earlier grids, and their landmarks, are used only when the
// rest of the bank runs short.
export function neighbourhood(qi, n) {
  const k = qi + ':' + n;
  if (memo.has(k)) return memo.get(k);
  const q = QUARTERS[qi], bank = BANK[q.id];
  const used = new Set(), mysUsed = new Set();
  for (let j = 0; j < n; j++) { const p = neighbourhood(qi, j); p.words.forEach((w) => used.add(w.ans)); used.add(p.mys.ans); mysUsed.add(p.mys.ans); }
  const pool = bank.map((e) => ({ ...e, pen: used.has(e.w) }));
  const spec = specFor(qi, n);
  let seed = hashStr(q.id + ':' + n), puz = null;
  for (let t = 0; t < 20 && !puz; t++, seed = (seed + 0x9e3779b9) >>> 0) {
    const g = buildGrid(pool, seed, spec);
    if (!g) continue;
    g.mys = pickMystery(g, pool.filter((e) => !mysUsed.has(e.w)), seed);
    if (g.mys) puz = g;
  }
  if (!puz) throw new Error('no grid for ' + k);
  Object.assign(puz, { kind: 'nb', qi, n, seed });
  memo.set(k, puz);
  return puz;
}
// A night shift: a fresh grid from any quarter's whole bank.
export function shiftPuzzle(qi, seed) {
  const bank = BANK[QUARTERS[qi].id];
  let s = seed >>> 0, puz = null;
  for (let t = 0; t < 20 && !puz; t++, s = (s + 0x9e3779b9) >>> 0) {
    const g = buildGrid(bank, s, SHIFT_SPEC);
    if (!g) continue;
    g.mys = pickMystery(g, bank, s);
    if (g.mys) puz = g;
  }
  if (!puz) throw new Error('no shift grid');
  return Object.assign(puz, { kind: 'shift', qi, n: 0, seed: seed >>> 0 });
}
export const allNeighbourhoods = () => QUARTERS.flatMap((_, qi) => Array.from({ length: NB }, (_, n) => neighbourhood(qi, n)));

// ---------- a puzzle in play ----------
// fill: the letter typed in each cell. A street is solved (and its letters
// locked) when every letter is right. help: streets given a letter or a
// check, which glow white instead of gold. The landmark is named by typing
// it; its own lantern shows one of its letters at a time.
export function newPlay(puz) {
  return { puz, fill: puz.cells.map(() => ''), solved: new Set(), help: new Set(), wrongs: 0, crossings: 0, allLit: false, mys: { solved: false, early: false, shown: 0, guesses: 0 } };
}
export const isCell = (p, idx) => !!p.puz.cells[idx];
export const locked = (p, idx) => p.puz.cw[idx].some((wi) => p.solved.has(wi));
export const wordFilled = (p, wi) => p.puz.words[wi].cells.every((i) => p.fill[i]);
export const wordRight = (p, wi) => p.puz.words[wi].cells.every((i) => p.fill[i] === p.puz.cells[i]);
// After a cell changes: any street through it that is now full is solved
// (right) or wrong. Returns { solved: [wi], wrong: [wi] }.
function settle(p, idx) {
  const out = { solved: [], wrong: [] };
  for (const wi of p.puz.cw[idx]) {
    if (p.solved.has(wi) || !wordFilled(p, wi)) continue;
    if (wordRight(p, wi)) { p.solved.add(wi); out.solved.push(wi); } else { out.wrong.push(wi); p.wrongs++; }
  }
  if (out.solved.length > 1) p.crossings++;
  if (out.solved.length && p.solved.size === p.puz.words.length) p.allLit = true;
  return out;
}
export function setLetter(p, idx, ch) {
  if (!isCell(p, idx) || locked(p, idx)) return null;
  ch = (ch || '').toUpperCase();
  if (ch && !/^[A-Z]$/.test(ch)) return null;
  p.fill[idx] = ch;
  return ch ? settle(p, idx) : { solved: [], wrong: [] };
}
// The lantern: the right letter in one cell; every street through it counts as helped.
export function lantern(p, idx) {
  if (!isCell(p, idx) || locked(p, idx)) return null;
  p.puz.cw[idx].forEach((wi) => p.help.add(wi));
  p.fill[idx] = p.puz.cells[idx];
  return settle(p, idx);
}
// Check a street: the cells holding a wrong letter. Counts as help if any letter is in.
export function check(p, wi) {
  const W = p.puz.words[wi];
  if (p.solved.has(wi) || !W.cells.some((i) => p.fill[i])) return [];
  p.help.add(wi);
  return W.cells.filter((i) => p.fill[i] && p.fill[i] !== p.puz.cells[i]);
}
// Circled letters that are known: those in a solved street.
export const knownCircles = (p) => p.puz.mys.cells.filter((i) => locked(p, i));
export function guessMystery(p, s) {
  if (p.mys.solved) return false;
  if ((s || '').toUpperCase() === p.puz.mys.ans) { p.mys.solved = true; p.mys.early = !p.allLit; return true; }
  p.mys.guesses++; return false;
}
// The landmark's lantern: shows its next letter; showing the last names it.
export function mysteryLantern(p) {
  if (p.mys.solved) return false;
  p.mys.shown = Math.min(p.puz.mys.ans.length, p.mys.shown + 1);
  if (p.mys.shown >= p.puz.mys.ans.length) { p.mys.solved = true; p.mys.early = !p.allLit; }
  return true;
}
export const isDone = (p) => p.allLit && p.mys.solved;
export const goldCount = (p) => [...p.solved].filter((wi) => !p.help.has(wi)).length;
// how the landmark went: 0 not named, 1 named after a lantern, 2 named, 3 named early
export const landmarkGrade = (p) => (!p.mys.solved ? 0 : p.mys.shown ? 1 : p.mys.early ? 3 : 2);
export const progress = (p) => p.solved.size / p.puz.words.length;

// ---------- saving a puzzle in play ----------
export function toSave(p) {
  return { fill: p.fill.map((c, i) => (p.puz.cells[i] ? c || '.' : '#')).join(''), help: [...p.help], wrongs: p.wrongs, crossings: p.crossings, mys: { ...p.mys } };
}
export function fromSave(puz, g) {
  const p = newPlay(puz);
  if (!g || typeof g.fill !== 'string' || g.fill.length !== puz.cells.length) return null;
  for (let i = 0; i < puz.cells.length; i++) {
    const ch = g.fill[i];
    if (!puz.cells[i]) { if (ch !== '#') return null; continue; }
    if (ch === '#') return null;
    p.fill[i] = /^[A-Z]$/.test(ch) ? ch : '';
  }
  puz.words.forEach((_, wi) => { if (wordRight(p, wi)) p.solved.add(wi); });
  p.allLit = p.solved.size === puz.words.length;
  if (Array.isArray(g.help)) g.help.forEach((wi) => { if (Number.isInteger(wi) && wi >= 0 && wi < puz.words.length) p.help.add(wi); });
  p.wrongs = Math.max(0, Math.floor(+g.wrongs || 0)); p.crossings = Math.max(0, Math.floor(+g.crossings || 0));
  const m = g.mys || {};
  p.mys.solved = !!m.solved; p.mys.early = !!m.early && p.mys.solved;
  p.mys.shown = Math.max(0, Math.min(puz.mys.ans.length, Math.floor(+m.shown || 0)));
  p.mys.guesses = Math.max(0, Math.floor(+m.guesses || 0));
  return p;
}
