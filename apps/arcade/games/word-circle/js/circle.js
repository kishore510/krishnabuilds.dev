// Word Circle's rules: the dictionary, choosing a circle's letters and words,
// the road's order (never the same circle twice), the daily circle, playing a
// circle (words, bonus words, hints) and laying out the board. Pure: no DOM,
// no canvas, tested by scripts/word-circle.test.mjs.
import { FAMILIAR, EXTRA } from './words.js';
import { specFor, DAILY_SPEC } from './data.js';

export const FAM = new Set(FAMILIAR.split(' '));
export const EXT = new Set(EXTRA.split(' '));
export const isWord = (w) => FAM.has(w) || EXT.has(w);

// ---------- seeded random ----------
export function rng(seed) {
  let a = seed >>> 0;
  return () => { a = (a + 0x6d2b79f5) >>> 0; let t = a; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
}
export function hashStr(s) { let h = 2166136261; for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 16777619); } return h >>> 0; }
export function shuffle(a, r) { for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(r() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; }

// ---------- letter counts ----------
const A = 97;
function counts(w) { const c = new Uint8Array(26); for (let i = 0; i < w.length; i++) c[w.charCodeAt(i) - A]++; return c; }
function fits(wc, rc) { for (let i = 0; i < 26; i++) if (wc[i] > rc[i]) return false; return true; }
let famIdx = null, extIdx = null;
function mask(w) { let m = 0; for (let i = 0; i < w.length; i++) m |= 1 << (w.charCodeAt(i) - A); return m; }
const index = (set) => [...set].map((w) => [w, counts(w), mask(w)]);
// Every word in the dictionary that can be spelled from `letters`. A word
// with a letter the circle lacks is ruled out by its letter mask first.
export function wordsFrom(letters, minLen = 3) {
  if (!famIdx) { famIdx = index(FAM); extIdx = index(EXT); }
  const rc = counts(letters), n = letters.length, not = ~mask(letters);
  const pick = (idx) => { const out = []; for (const [w, c, m] of idx) if (!(m & not) && w.length >= minLen && w.length <= n && fits(c, rc)) out.push(w); return out; };
  return { fam: pick(famIdx), ext: pick(extIdx) };
}

// ---------- roots ----------
// The roots of length L: familiar words, one per set of letters (anagrams
// share a circle), in alphabetical order.
const rootCache = {};
export function roots(L) {
  if (rootCache[L]) return rootCache[L];
  const seen = new Set(), out = [];
  for (const w of [...FAM].sort()) {
    if (w.length !== L || !/[aeiou]/.test(w)) continue;
    const k = [...w].sort().join('');
    if (seen.has(k)) continue;
    seen.add(k); out.push(w);
  }
  return (rootCache[L] = out);
}
// A fixed shuffle of the roots of length L for one seed (a player's road).
const permCache = {};
export function order(L, seed) {
  const k = L + ':' + seed;
  if (permCache[k]) return permCache[k];
  return (permCache[k] = shuffle(roots(L).slice(), rng(hashStr('road' + seed + ':' + L))));
}

// ---------- making a circle ----------
// The board's words: the root always, then a spread of lengths, everyday
// words first. Everything else the letters spell is a bonus word.
export function makeCircle(root, spec, seed) {
  const r = rng(hashStr(root + ':' + seed));
  const { fam, ext } = wordsFrom(root, 3);
  const cands = fam.filter((w) => w.length >= spec.minLen && w !== root);
  const want = Math.min(spec.max, Math.max(spec.min, Math.round(spec.min + (spec.max - spec.min) * r())));
  const words = [root];
  // the other full-length anagrams go on the board too (it would be unfair to
  // call them bonus), then lengths taken in turn, longest first, at random
  for (const w of cands) if (w.length === root.length && words.length < want) words.push(w);
  const byLen = {};
  for (const w of shuffle(cands.filter((w) => w.length < root.length), r)) (byLen[w.length] = byLen[w.length] || []).push(w);
  const lens = Object.keys(byLen).map(Number).sort((a, b) => b - a);
  let added = true;
  while (words.length < want && added) {
    added = false;
    for (const L of lens) if (byLen[L].length && words.length < want) { words.push(byLen[L].shift()); added = true; }
  }
  const board = new Set(words);
  const bonus = new Set([...fam, ...ext].filter((w) => !board.has(w)));
  let letters = root.split('');
  for (let i = 0; i < 8 && (letters.join('') === root || board.has(letters.join(''))); i++) shuffle(letters, r);
  return { root, letters, words: sortWords(words), bonus, rare: new Set(ext) };
}
export function sortWords(ws) { return ws.slice().sort((a, b) => a.length - b.length || (a < b ? -1 : 1)); }
// Can this root make a fair circle for the spec?
// Plurals and -s verbs ("brains", "earns") are skipped as roots: their
// circles are the singular's again plus an S.
export function rootFits(root, spec) {
  if (root.endsWith('s') && FAM.has(root.slice(0, -1))) return false;
  const { fam } = wordsFrom(root, 3);
  return fam.filter((w) => w.length >= spec.minLen).length >= spec.min;
}

// The road: circle n of a player's road. `cursor` holds, per root length,
// how far down that length's shuffled order they are; it only moves forward,
// so a root is never used twice until the whole length is used up (then the
// next lap reshuffles). Returns the circle and the new cursor.
export function roadCircle(n, seed, cursor) {
  const spec = specFor(n);
  const cur = Object.assign({}, cursor);
  for (let guard = 0; guard < 50000; guard++) {
    const k = cur[spec.L] || 0, lap = Math.floor(k / roots(spec.L).length);
    const list = order(spec.L, seed + lap * 7919);
    const root = list[k % list.length];
    cur[spec.L] = k + 1;
    if (rootFits(root, spec)) return { circle: makeCircle(root, spec, seed + n), cursor: cur, spec };
  }
  throw new Error('no root');
}

// The daily circle: the same for everyone on a given date (YYYY-MM-DD).
// Days walk one by one through a fixed shuffle of the fair 7-letter roots,
// so no daily comes round again for years.
let dailyList = null;
export function dailyCircle(date) {
  if (!dailyList) dailyList = order(DAILY_SPEC.L, 'daily').filter((r) => rootFits(r, DAILY_SPEC));
  const day = Math.floor(Date.UTC(+date.slice(0, 4), +date.slice(5, 7) - 1, +date.slice(8, 10)) / 86400000);
  return makeCircle(dailyList[((day % dailyList.length) + dailyList.length) % dailyList.length], DAILY_SPEC, hashStr(date));
}

// ---------- playing ----------
export function newPlay(circle, saved) {
  const p = { c: circle, found: new Set(), bonus: new Set(), shown: {}, hints: 0, lenses: 0 };
  if (saved) {
    for (const w of saved.found || []) if (circle.words.includes(w)) p.found.add(w);
    for (const w of saved.bonus || []) if (circle.bonus.has(w)) p.bonus.add(w);
    for (const w of Object.keys(saved.shown || {})) if (circle.words.includes(w)) p.shown[w] = (saved.shown[w] || []).filter((i) => i >= 0 && i < w.length);
    p.hints = saved.hints | 0; p.lenses = saved.lenses | 0;
  }
  return p;
}
export function playSnapshot(p) { return { root: p.c.root, found: [...p.found], bonus: [...p.bonus], shown: p.shown, hints: p.hints, lenses: p.lenses }; }
export const solved = (p) => p.c.words.every((w) => p.found.has(w));
// What a swiped word is.
export function submit(p, w) {
  w = w.toLowerCase();
  if (w.length < 3) return { kind: 'short', word: w };
  if (p.c.words.includes(w)) {
    if (p.found.has(w)) return { kind: 'again', word: w };
    p.found.add(w); delete p.shown[w];
    return { kind: 'word', word: w, solved: solved(p) };
  }
  if (p.c.bonus.has(w)) {
    if (p.bonus.has(w)) return { kind: 'againBonus', word: w };
    p.bonus.add(w);
    return { kind: 'bonus', word: w, rare: p.c.rare.has(w) };
  }
  return { kind: 'no', word: w };
}
// The word a hint goes to: the one picked, else the unfound word with the
// fewest letters still hidden (shortest first).
export function hintTarget(p, picked) {
  if (picked && p.c.words.includes(picked) && !p.found.has(picked)) return picked;
  const left = p.c.words.filter((w) => !p.found.has(w));
  left.sort((a, b) => (a.length - (p.shown[a] || []).length) - (b.length - (p.shown[b] || []).length) || a.length - b.length || (a < b ? -1 : 1));
  return left[0] || null;
}
// Show one more letter (the first hidden one). If that would show the whole
// word, the word counts as found.
export function reveal(p, picked) {
  const w = hintTarget(p, picked);
  if (!w) return null;
  const s = (p.shown[w] = p.shown[w] || []);
  let i = 0; while (s.includes(i)) i++;
  s.push(i); p.hints++;
  if (s.length >= w.length) { p.found.add(w); delete p.shown[w]; return { word: w, i, done: true, solved: solved(p) }; }
  return { word: w, i, done: false };
}
export function lens(p, picked) {
  const w = hintTarget(p, picked);
  if (!w) return null;
  p.found.add(w); delete p.shown[w]; p.lenses++;
  return { word: w, solved: solved(p) };
}

// ---------- the board ----------
// Lays the words out in columns of letter boxes inside w x h. Picks the
// number of columns that gives (about) the biggest boxes. Returns the box size and
// each word's top-left corner.
export function layoutBoard(words, w, h, maxBox = 44) {
  let best = null; const opts = [];
  for (let cols = 1; cols <= 4; cols++) {
    const per = Math.ceil(words.length / cols);
    const colsW = [];
    for (let c = 0; c < cols; c++) { const part = words.slice(c * per, (c + 1) * per); if (part.length) colsW.push(Math.max(...part.map((x) => x.length))); }
    const n = colsW.length, rows = Math.min(per, words.length);
    // width: sum(len*s + (len-1)*0.12s) + (n-1)*0.7s ; height: rows*s + (rows-1)*0.3s
    const units = colsW.reduce((a, L) => a + L + (L - 1) * 0.12, 0) + (n - 1) * 0.7;
    const s = Math.min(maxBox, w / units, h / (rows + (rows - 1) * 0.3));
    opts.push({ s, cols: n, per, colsW, rows });
  }
  // the most columns that keep the boxes within 10% of the biggest: a tall
  // single column reads worse than two
  const top = Math.max(...opts.map((o) => o.s));
  best = opts.filter((o) => o.s >= top * 0.9).sort((a, b) => b.cols - a.cols)[0];
  const { s, per, colsW, rows } = best, g = s * 0.12, rg = s * 0.3, cg = s * 0.7;
  const totalW = colsW.reduce((a, L) => a + L * s + (L - 1) * g, 0) + (colsW.length - 1) * cg;
  const totalH = rows * s + (rows - 1) * rg;
  let x = (w - totalW) / 2;
  const items = [];
  colsW.forEach((L, c) => {
    const part = words.slice(c * per, (c + 1) * per);
    part.forEach((word, r) => items.push({ word, x, y: (h - totalH) / 2 + r * (s + rg) }));
    x += L * s + (L - 1) * g + cg;
  });
  return { s, g, items };
}
