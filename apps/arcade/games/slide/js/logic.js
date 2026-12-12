// Slide's rules, pure and DOM-free (tested by scripts/slide.test.mjs).
// A board of size n is an array of n*n numbers: tile v (1..n*n-1) belongs at
// index v-1, and 0 is the gap, which belongs in the last cell. A move slides
// tiles toward the gap; every tile that moves counts as one move, so a whole
// line slid at once costs as many moves as tiles it carried.

export const goal = (n) => { const a = []; for (let i = 1; i < n * n; i++) a.push(i); a.push(0); return a; };
export const isSolved = (b) => { for (let i = 0; i < b.length - 1; i++) if (b[i] !== i + 1) return false; return b[b.length - 1] === 0; };
export const sizeOf = (b) => Math.round(Math.sqrt(b.length));
export const home = (b, i) => b[i] !== 0 && b[i] === i + 1;
export const homeCount = (b) => { let k = 0; for (let i = 0; i < b.length; i++) if (b[i] && b[i] === i + 1) k++; return k; };

// Solvable when the inversion count and the gap's row from the bottom suit
// the board's width (odd widths: even inversions; even widths: inversions
// plus the gap's row from the bottom, counted from 1, is odd).
export function isSolvable(b) {
  const n = sizeOf(b); let inv = 0;
  const t = b.filter((v) => v);
  for (let i = 0; i < t.length; i++) for (let j = i + 1; j < t.length; j++) if (t[i] > t[j]) inv++;
  if (n % 2) return inv % 2 === 0;
  const rowFromBottom = n - Math.floor(b.indexOf(0) / n);
  return (inv + rowFromBottom) % 2 === 1;
}

// The tiles a tap on cell i would carry, nearest the gap first, or null when
// i is not on the gap's row or column.
export function lineFor(b, i) {
  const n = sizeOf(b), g = b.indexOf(0);
  if (i === g || i < 0 || i >= b.length) return null;
  const gr = Math.floor(g / n), gc = g % n, r = Math.floor(i / n), c = i % n;
  if (r !== gr && c !== gc) return null;
  const step = r === gr ? (c > gc ? 1 : -1) : (r > gr ? n : -n);
  const out = [];
  for (let k = g + step; ; k += step) { out.push(k); if (k === i) break; }
  return out;
}
// Slide the line to cell i. Returns the moves as [from, to] cell pairs in the
// order the tiles moved (nearest the gap first), or null if i can't move.
export function slide(b, i) {
  const line = lineFor(b, i); if (!line) return null;
  const moves = []; let g = b.indexOf(0);
  for (const k of line) { b[g] = b[k]; b[k] = 0; moves.push([k, g]); g = k; }
  return moves;
}
// A swipe or arrow key: the tile next to the gap on the far side of `dir`
// moves toward it ('up' moves the tile below the gap up).
export function cellFor(b, dir) {
  const n = sizeOf(b), g = b.indexOf(0), r = Math.floor(g / n), c = g % n;
  if (dir === 'up') return r < n - 1 ? g + n : -1;
  if (dir === 'down') return r > 0 ? g - n : -1;
  if (dir === 'left') return c < n - 1 ? g + 1 : -1;
  if (dir === 'right') return c > 0 ? g - 1 : -1;
  return -1;
}
export const neighbours = (n, g) => {
  const r = Math.floor(g / n), c = g % n, out = [];
  if (r > 0) out.push(g - n); if (r < n - 1) out.push(g + n); if (c > 0) out.push(g - 1); if (c < n - 1) out.push(g + 1);
  return out;
};

// ---------- seeded randomness ----------
export function rng(seed) {
  let s = seed >>> 0 || 1;
  return () => { s = (s + 0x6d2b79f5) >>> 0; let t = s; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
}
// A scramble by a random walk of the gap (never straight back), so it is
// always solvable.
export function walk(n, steps, rand) {
  const b = goal(n); let g = b.length - 1, last = -1;
  for (let s = 0; s < steps; s++) {
    const opts = neighbours(n, g).filter((k) => k !== last);
    const k = opts[Math.floor(rand() * opts.length)];
    b[g] = b[k]; b[k] = 0; last = g; g = k;
  }
  return b;
}

// ---------- the solver ----------
// Manhattan distance plus linear conflicts: an admissible estimate of the
// moves left, used by IDA* (optimal, for the bank's par) and weighted A*
// (fast and near-optimal, for hints and the bots).
export function heuristic(b) {
  const n = sizeOf(b); let h = 0;
  for (let i = 0; i < b.length; i++) { const v = b[i]; if (!v) continue; const t = v - 1; h += Math.abs(Math.floor(i / n) - Math.floor(t / n)) + Math.abs((i % n) - (t % n)); }
  return h + conflicts(b, n);
}
function conflicts(b, n) {
  let extra = 0;
  for (let line = 0; line < n; line++) {
    for (const rowWise of [true, false]) {
      // tiles in this line whose goal is in this line, in order along it
      const ts = [];
      for (let k = 0; k < n; k++) {
        const i = rowWise ? line * n + k : k * n + line, v = b[i]; if (!v) continue;
        const t = v - 1;
        if (rowWise ? Math.floor(t / n) === line : t % n === line) ts.push(rowWise ? t % n : Math.floor(t / n));
      }
      if (ts.length < 2) continue;
      // fewest tiles to take out so the rest are in order = len - longest increasing run
      const lis = [];
      for (const x of ts) { let lo = 0, hi = lis.length; while (lo < hi) { const m = (lo + hi) >> 1; if (lis[m] < x) lo = m + 1; else hi = m; } lis[lo] = x; }
      extra += 2 * (ts.length - lis.length);
    }
  }
  return extra;
}

// IDA*: the shortest solution's length, or -1 if more than `limit` nodes were
// needed. Returns { len, path } with path as the cells the gap moved to.
export function optimal(start, limit = 5e7) {
  const b = start.slice(), n = sizeOf(b);
  if (isSolved(b)) return { len: 0, path: [] };
  let bound = heuristic(b), nodes = 0; const path = [];
  const nb = []; for (let g = 0; g < b.length; g++) nb.push(neighbours(n, g));
  let man = 0; for (let i = 0; i < b.length; i++) { const v = b[i]; if (v) man += md(n, i, v - 1); }
  function md(n, i, t) { return Math.abs(Math.floor(i / n) - Math.floor(t / n)) + Math.abs((i % n) - (t % n)); }
  function search(g, cost, man, prev) {
    nodes++; if (nodes > limit) return -2;
    const h = man + conflicts(b, n), f = cost + h;
    if (f > bound) return f;
    if (man === 0) return -1;
    let min = Infinity;
    for (const k of nb[g]) {
      if (k === prev) continue;
      const v = b[k], t = v - 1, dm = md(n, g, t) - md(n, k, t);
      b[g] = v; b[k] = 0; path.push(k);
      const r = search(k, cost + 1, man + dm, g);
      if (r === -1) return -1;
      if (r === -2) return -2;
      path.pop(); b[k] = v; b[g] = 0;
      if (r < min) min = r;
    }
    return min;
  }
  for (;;) {
    const r = search(b.indexOf(0), 0, man, -1);
    if (r === -1) return { len: path.length, path: path.slice(), nodes };
    if (r === -2 || r === Infinity) return { len: -1, path: [], nodes };
    bound = r;
  }
}

// Weighted A*: a solution quickly, at most about `w` times the shortest.
// Returns the gap's cells in order, or null past `limit` expansions.
export function quick(start, w = 1.6, limit = 200000) {
  const n = sizeOf(start), key = (b) => b.join(',');
  const open = new Heap(), seen = new Map();
  const s0 = { b: start.slice(), g: 0, gap: start.indexOf(0), parent: null, cell: -1 };
  open.push(s0, w * heuristic(s0.b)); seen.set(key(s0.b), 0);
  let exp = 0;
  while (open.size) {
    const s = open.pop();
    if (isSolved(s.b)) { const out = []; for (let x = s; x.parent; x = x.parent) out.push(x.cell); return out.reverse(); }
    if (++exp > limit) return null;
    for (const k of neighbours(n, s.gap)) {
      if (s.parent && k === s.parent.gap) continue;
      const b = s.b.slice(); b[s.gap] = b[k]; b[k] = 0;
      const kk = key(b), g = s.g + 1, old = seen.get(kk);
      if (old !== undefined && old <= g) continue;
      seen.set(kk, g);
      open.push({ b, g, gap: k, parent: s, cell: k }, g + w * heuristic(b));
    }
  }
  return null;
}
class Heap {
  constructor() { this.a = []; this.p = []; }
  get size() { return this.a.length; }
  push(x, pr) {
    const a = this.a, p = this.p; a.push(x); p.push(pr); let i = a.length - 1;
    while (i > 0) { const j = (i - 1) >> 1; if (p[j] <= pr) break; a[i] = a[j]; p[i] = p[j]; i = j; }
    a[i] = x; p[i] = pr;
  }
  pop() {
    const a = this.a, p = this.p, top = a[0], x = a.pop(), px = p.pop();
    if (a.length) {
      let i = 0; const L = a.length;
      for (;;) { let c = 2 * i + 1; if (c >= L) break; if (c + 1 < L && p[c + 1] < p[c]) c++; if (p[c] >= px) break; a[i] = a[c]; p[i] = p[c]; i = c; }
      a[i] = x; p[i] = px;
    }
    return top;
  }
}

// ---------- focus ----------
// How sharply a solved slide projects: 1 soft (solved), 2 clear, 3 sharp,
// from the moves taken against the par (the shortest solution).
export function focusFor(moves, par, F) {
  if (moves <= Math.ceil(par * F.sharp) + F.slack) return 3;
  if (moves <= Math.ceil(par * F.clear) + F.slack) return 2;
  return 1;
}
