// The rules of a sky, with no DOM: making a sky that never needs a guess,
// the solver that proves it (and gives hints), and a sky in play. Tested by
// scripts/comet-watch.test.mjs.
//
// A sky is a grid of clouds. Some hide comets. Sweep a cloud and either clear
// sky shows, with a number for the comets in the eight cells around it, or
// you've swept a comet and your lens cracks. Three cracks and the night
// clouds over. Every sky starts with a patch already open, and the solver
// below checks the rest can be worked out from there by logic alone.

export function rng(seed) {
  let a = seed >>> 0;
  return () => { a = (a + 0x6d2b79f5) >>> 0; let t = a; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
}
export const LENSES = 3;

const NB = new Map();
export function neighbours(cols, rows) {
  const key = cols * 100 + rows;
  if (NB.has(key)) return NB.get(key);
  const out = [];
  for (let r = 0; r < rows; r++) for (let c = 0; c < cols; c++) {
    const a = [];
    for (let dr = -1; dr <= 1; dr++) for (let dc = -1; dc <= 1; dc++) {
      if (!dr && !dc) continue;
      const rr = r + dr, cc = c + dc;
      if (rr >= 0 && rr < rows && cc >= 0 && cc < cols) a.push(rr * cols + cc);
    }
    out.push(a);
  }
  NB.set(key, out);
  return out;
}
export function countsOf(cols, rows, comets) {
  const nb = neighbours(cols, rows);
  return comets.map((m, i) => (m ? -1 : nb[i].reduce((s, j) => s + comets[j], 0)));
}

// ---------- the solver ----------
// Knowledge of a sky: know[i] is 0 unknown, 1 clear and swept (its number is
// read from the truth, as sweeping it would), 2 a known comet. A deduction
// names the rule, the numbers it came from, and the cells it settles.
export function knowledge(cols, rows, comets) {
  return { cols, rows, nb: neighbours(cols, rows), counts: countsOf(cols, rows, comets), comets, know: new Uint8Array(cols * rows), total: comets.reduce((s, v) => s + v, 0) };
}
// sweep a cell known to be clear; open sky floods outward
export function open(K, i) {
  const stack = [i];
  while (stack.length) {
    const j = stack.pop();
    if (K.know[j]) continue;
    K.know[j] = 1;
    if (K.counts[j] === 0) for (const k of K.nb[j]) if (!K.know[k]) stack.push(k);
  }
}
// each swept number with clouds left round it: which clouds, and how many comets they still hide
function constraints(K) {
  const out = [];
  for (let i = 0; i < K.know.length; i++) {
    if (K.know[i] !== 1 || K.counts[i] === 0) continue;
    const U = []; let need = K.counts[i];
    for (const j of K.nb[i]) { if (K.know[j] === 0) U.push(j); else if (K.know[j] === 2) need--; }
    if (U.length) out.push({ i, U, need });
  }
  return out;
}
// One deduction, or null if the sky is stuck. Rules, simplest first:
// 'clear' a number with all its comets found; 'full' a number with as many
// clouds left as comets; 'pair' two numbers that share clouds; 'count' the
// comets left in the whole sky.
export function step(K) {
  const cs = constraints(K);
  for (const c of cs) {
    if (c.need === 0) return { rule: 'clear', from: [c.i], safe: c.U, comets: [] };
    if (c.need === c.U.length) return { rule: 'full', from: [c.i], safe: [], comets: c.U };
  }
  for (const a of cs) for (const b of cs) {
    if (a === b) continue;
    const ra = (a.i / K.cols) | 0, rb = (b.i / K.cols) | 0, ca = a.i % K.cols, cb = b.i % K.cols;
    if (Math.abs(ra - rb) > 2 || Math.abs(ca - cb) > 2) continue;
    const inB = new Set(b.U);
    const onlyA = a.U.filter((j) => !inB.has(j));
    if (onlyA.length === a.U.length) continue; // nothing shared
    const inA = new Set(a.U), onlyB = b.U.filter((j) => !inA.has(j));
    // a needs more comets than b can share with it: the rest of a are all comets, the rest of b all clear
    if (a.need - b.need === onlyA.length && (onlyA.length || onlyB.length)) return { rule: 'pair', from: [a.i, b.i], safe: onlyB, comets: onlyA };
  }
  const unknown = []; let left = K.total;
  for (let i = 0; i < K.know.length; i++) { if (K.know[i] === 0) unknown.push(i); else if (K.know[i] === 2) left--; }
  if (unknown.length && left === 0) return { rule: 'count', from: [], safe: unknown, comets: [] };
  if (unknown.length && left === unknown.length) return { rule: 'count', from: [], safe: [], comets: unknown };
  return null;
}
export function apply(K, d) { for (const j of d.comets) K.know[j] = 2; for (const j of d.safe) open(K, j); }
export function allClear(K) { for (let i = 0; i < K.know.length; i++) if (!K.know[i] && !K.comets[i]) return false; return true; }
// Work the sky out from what's known; returns the deductions it took, or null if it gets stuck.
export function solve(K, limit) {
  const steps = [];
  while (!allClear(K)) {
    const d = step(K);
    if (!d || steps.length > (limit || 1e5)) return null;
    apply(K, d); steps.push(d);
  }
  return steps;
}

// ---------- making a sky ----------
// Seeded tries until one can be worked out from its opening with no guess.
// The opening is a cell near the middle and its eight neighbours, all clear,
// so it always opens a patch. Same seed, same sky, on every device.
export function makeSky(field, seed) {
  const { cols, rows } = field, n = field.comets, N = cols * rows;
  for (let k = 0; k < 4000; k++) {
    const r = rng((seed ^ Math.imul(k + 1, 0x9e3779b1)) >>> 0);
    const oc = Math.floor(cols / 2 - 1.5 + r() * 3), or = Math.floor(rows / 2 - 2 + r() * 4);
    const start = or * cols + oc, keep = new Set([start, ...neighbours(cols, rows)[start]]);
    const cand = [];
    for (let i = 0; i < N; i++) if (!keep.has(i)) cand.push(i);
    for (let i = cand.length - 1; i > 0; i--) { const j = Math.floor(r() * (i + 1)); [cand[i], cand[j]] = [cand[j], cand[i]]; }
    const comets = new Array(N).fill(0);
    for (let i = 0; i < n; i++) comets[cand[i]] = 1;
    const K = knowledge(cols, rows, comets); open(K, start);
    const steps = solve(K);
    if (!steps) continue;
    const list = cand.slice(0, n);
    return { cols, rows, n, comets, start, great: list[Math.floor(r() * n)], tries: k + 1, steps: steps.length };
  }
  throw new Error('no sky');
}

// ---------- a sky in play ----------
// st[i]: 0 a cloud, 1 swept clear, 2 marked as a comet, 3 a comet swept by
// mistake (a crack). Marks are the player's own and can be wrong.
export function newGame(field, seed, extra) {
  const sky = makeSky(field, seed), N = sky.cols * sky.rows;
  const G = { field: field.id, seed, ...sky, counts: countsOf(sky.cols, sky.rows, sky.comets), nb: neighbours(sky.cols, sky.rows), st: new Uint8Array(N), cracks: 0, hints: 0, sec: 0, over: null, ...(extra || {}) };
  flood(G, sky.start);
  return G;
}
// sweep clear sky from i outward; returns [cell, ring] pairs, ring = steps from i
function flood(G, i) {
  const out = [], q = [[i, 0]], seen = new Set([i]);
  while (q.length) {
    const [j, d] = q.shift();
    if (G.st[j] !== 0 || G.comets[j]) continue;
    G.st[j] = 1; out.push([j, d]);
    if (G.counts[j] === 0) for (const k of G.nb[j]) if (!seen.has(k) && G.st[k] === 0) { seen.add(k); q.push([k, d + 1]); }
  }
  return out;
}
export const cometsLeft = (G) => G.n - G.st.reduce((s, v) => s + (v >= 2 ? 1 : 0), 0);
export const swept = (G) => G.st.reduce((s, v) => s + (v === 1 ? 1 : 0), 0);
export const progress = (G) => swept(G) / (G.st.length - G.n);
export const isWon = (G) => swept(G) === G.st.length - G.n;
function settle(G) {
  if (G.over) return;
  if (G.cracks >= LENSES) G.over = 'lost';
  else if (isWon(G)) G.over = 'won';
}
// Sweep one cloud. Returns { opened, cracked } (cracked: the comet's cell or -1).
export function sweep(G, i) {
  if (G.over || G.st[i] !== 0) return { opened: [], cracked: -1 };
  if (G.comets[i]) { G.st[i] = 3; G.cracks++; settle(G); return { opened: [], cracked: i }; }
  const opened = flood(G, i); settle(G);
  return { opened, cracked: -1 };
}
// Mark or unmark a cloud as a comet. Returns the new state, or null.
export function toggleMark(G, i) {
  if (G.over || (G.st[i] !== 0 && G.st[i] !== 2)) return null;
  G.st[i] = G.st[i] === 2 ? 0 : 2;
  return G.st[i];
}
// Tap a number whose comets are all marked: sweep every other cloud round it.
// Returns null if the marks don't add up yet; a wrong mark means a crack.
export function chord(G, i) {
  if (G.over || G.st[i] !== 1 || G.counts[i] <= 0) return null;
  let marked = 0; const hidden = [];
  for (const j of G.nb[i]) { if (G.st[j] >= 2) marked++; else if (G.st[j] === 0) hidden.push(j); }
  if (marked !== G.counts[i] || !hidden.length) return null;
  const res = { opened: [], cracked: -1, cracks: [] };
  for (const j of hidden) {
    if (G.st[j] !== 0) continue;
    if (G.comets[j]) { G.st[j] = 3; G.cracks++; res.cracks.push(j); res.cracked = j; continue; }
    for (const [k, d] of flood(G, j)) res.opened.push([k, d + 1]);
  }
  settle(G);
  return res;
}

// ---------- hints ----------
const WORD = ['', 'one', 'two', 'three', 'four', 'five', 'six', 'seven', 'eight'];
// The next thing a careful watcher could know, with why: a wrong mark first,
// else the first deduction from the player's own sweeps and right marks.
export function hintFor(G) {
  if (G.over) return null;
  for (let i = 0; i < G.st.length; i++) if (G.st[i] === 2 && !G.comets[i]) return { act: 'unmark', cells: [i], from: [], rule: 'wrong', why: 'This mark is wrong: there is no comet behind this cloud.' };
  const K = knowledge(G.cols, G.rows, G.comets);
  for (let i = 0; i < G.st.length; i++) K.know[i] = G.st[i] === 1 ? 1 : G.st[i] >= 2 ? 2 : 0;
  const d = step(K);
  if (!d) return null;
  const n = (i) => G.counts[i];
  let why;
  if (d.rule === 'clear') why = `This ${n(d.from[0])} already touches ${n(d.from[0]) === 1 ? 'its comet' : `all ${WORD[n(d.from[0])]} of its comets`}, so every other cloud around it is clear sky.`;
  else if (d.rule === 'full') why = `This ${n(d.from[0])} has only ${WORD[d.comets.length]} cloud${d.comets.length > 1 ? 's' : ''} left around it, so ${d.comets.length > 1 ? 'they all hide comets' : 'it hides a comet'}.`;
  else if (d.rule === 'pair') why = `Compare the two lit numbers: they share clouds, and the first needs more comets than the shared clouds can hold. So its other clouds are comets${d.safe.length ? ", and the second number's other clouds are clear" : ''}.`;
  else why = d.comets.length ? 'Count the comets left: every cloud still standing hides one.' : 'Every comet is found: the rest of the sky is clear.';
  return d.comets.length ? { act: 'mark', cells: d.comets, from: d.from, rule: d.rule, why } : { act: 'sweep', cells: d.safe, from: d.from, rule: d.rule, why };
}

// ---------- saving a sky in play ----------
export function toSave(G) { return { kind: G.kind, day: G.day || 0, field: G.field, seed: G.seed, st: Array.from(G.st).join(''), cracks: G.cracks, hints: G.hints, sec: Math.round(G.sec * 10) / 10 }; }
// Rebuild from a save (the sky from its seed, then the player's cells).
// Returns null if the save doesn't fit the sky.
export function fromSave(g, field) {
  const G = newGame(field, g.seed, { kind: g.kind, day: g.day });
  if (typeof g.st !== 'string' || g.st.length !== G.st.length || !/^[0-3]+$/.test(g.st)) return null;
  for (let i = 0; i < G.st.length; i++) {
    const v = +g.st[i];
    if ((v === 1 && G.comets[i]) || (v === 3 && !G.comets[i])) return null;
    G.st[i] = v;
  }
  G.cracks = G.st.reduce((s, v) => s + (v === 3 ? 1 : 0), 0);
  if (G.cracks >= LENSES) return null;
  G.hints = Math.max(0, Math.floor(+g.hints || 0)); G.sec = Math.max(0, Math.min(359999, +g.sec || 0));
  return isWon(G) ? null : G;
}
