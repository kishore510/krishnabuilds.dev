// Sudoku's pure logic: the grid, candidates, a human-style solver that knows
// nine techniques, grading, the credit a placement earns, hints, and the
// shuffles that turn one bank puzzle into billions. No DOM; tested by
// scripts/sudoku.test.mjs.
//
// A grid is 81 digits (0 = empty), cell i = row * 9 + col. Candidates are
// bitmasks with bit d set for digit d (bits 1-9).

export const ALL = 0x3fe;
export const TECHS = 9; // 1 Single, 2 Hidden single, 3 Pointing, 4 Claiming, 5 Pair, 6 Hidden pair, 7 Triple, 8 X-Wing, 9 Y-Wing

export const row = (i) => Math.floor(i / 9);
export const col = (i) => i % 9;
export const box = (i) => Math.floor(i / 27) * 3 + Math.floor((i % 9) / 3);

// houses 0-8 rows, 9-17 columns, 18-26 boxes
export const HOUSES = [];
for (let r = 0; r < 9; r++) HOUSES.push([...Array(9)].map((_, c) => r * 9 + c));
for (let c = 0; c < 9; c++) HOUSES.push([...Array(9)].map((_, r) => r * 9 + c));
for (let b = 0; b < 9; b++) HOUSES.push([...Array(9)].map((_, k) => (Math.floor(b / 3) * 3 + Math.floor(k / 3)) * 9 + (b % 3) * 3 + (k % 3)));
export const HOUSES_OF = [...Array(81)].map((_, i) => [row(i), 9 + col(i), 18 + box(i)]);
export const PEERS = [...Array(81)].map((_, i) => {
  const s = new Set(); for (const h of HOUSES_OF[i]) for (const j of HOUSES[h]) if (j !== i) s.add(j);
  return [...s];
});
const PEER_SET = PEERS.map((p) => new Set(p));
export const sees = (a, b) => a !== b && PEER_SET[a].has(b);
export const houseName = (h) => (h < 9 ? `row ${h + 1}` : h < 18 ? `column ${h - 8}` : `box ${h - 17}`);
export const houseKind = (h) => (h < 9 ? 'row' : h < 18 ? 'column' : 'box');

const POP = new Uint8Array(1024);
for (let m = 1; m < 1024; m++) POP[m] = POP[m >> 1] + (m & 1);
export const pop = (m) => POP[m];
export function digitsOf(m) { const out = []; for (let d = 1; d <= 9; d++) if (m & (1 << d)) out.push(d); return out; }
const firstDigit = (m) => { for (let d = 1; d <= 9; d++) if (m & (1 << d)) return d; return 0; };

export function parse(s) { return [...s].map((ch) => (ch >= '1' && ch <= '9' ? +ch : 0)); }
export function str(g) { return g.map((d) => d || '.').join(''); }

// a small seeded random (mulberry32)
export function rng(seed) {
  let a = seed >>> 0;
  return () => { a = (a + 0x6d2b79f5) >>> 0; let t = a; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
}
export function shuffle(a, rand) { for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(rand() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; }

// ---------- plain candidates and conflicts ----------
export function candidates(g) {
  const c = new Uint16Array(81);
  for (let i = 0; i < 81; i++) {
    if (g[i]) continue;
    let m = ALL; for (const j of PEERS[i]) if (g[j]) m &= ~(1 << g[j]);
    c[i] = m;
  }
  return c;
}
// cells whose digit repeats in one of their houses
export function conflicts(g) {
  const bad = new Set();
  for (const h of HOUSES) {
    const at = {};
    for (const i of h) if (g[i]) (at[g[i]] = at[g[i]] || []).push(i);
    for (const k in at) if (at[k].length > 1) at[k].forEach((i) => bad.add(i));
  }
  return bad;
}
// a house is full when it holds 1-9 once each
export function houseDone(g, h) { let m = 0; for (const i of HOUSES[h]) { if (!g[i]) return false; m |= 1 << g[i]; } return m === ALL; }
export function solvedGrid(g, sol) { for (let i = 0; i < 81; i++) if (g[i] !== sol[i]) return false; return true; }

// ---------- brute force: count solutions (up to `cap`) ----------
export function countSolutions(g0, cap = 2, out) {
  const g = Int8Array.from(g0), rows = new Uint16Array(9), cols = new Uint16Array(9), boxes = new Uint16Array(9);
  for (let i = 0; i < 81; i++) if (g[i]) {
    const b = 1 << g[i];
    if ((rows[row(i)] | cols[col(i)] | boxes[box(i)]) & b) return 0;
    rows[row(i)] |= b; cols[col(i)] |= b; boxes[box(i)] |= b;
  }
  let n = 0;
  const BOX = [...Array(81)].map((_, i) => box(i));
  function go() {
    let best = -1, bm = 0, bc = 10;
    for (let i = 0; i < 81; i++) {
      if (g[i]) continue;
      const m = ALL & ~(rows[(i / 9) | 0] | cols[i % 9] | boxes[BOX[i]]), k = POP[m];
      if (k < bc) { bc = k; best = i; bm = m; if (k <= 1) break; }
    }
    if (best < 0) { n++; if (out && !out.length) out.push(...g); return; }
    if (!bc) return;
    const r = (best / 9) | 0, c = best % 9, bx = BOX[best];
    for (let d = 1; d <= 9 && n < cap; d++) {
      const b = 1 << d; if (!(bm & b)) continue;
      g[best] = d; rows[r] |= b; cols[c] |= b; boxes[bx] |= b;
      go();
      g[best] = 0; rows[r] &= ~b; cols[c] &= ~b; boxes[bx] &= ~b;
    }
  }
  go();
  return n;
}
export function solution(g) { const out = []; return countSolutions(g, 1, out) === 1 ? out : null; }

// ---------- the human solver ----------
// A state is { g, c }: digits and candidates. Each technique returns a step
// { tech, place: [cell, digit] } or { tech, elim: [[cell, digit], ...] },
// with what it points at for hints: `house`, `houses`, `cells`, `digits`.
export function state(g) { const s = { g: Int8Array.from(g), c: null }; s.c = candidates(s.g); return s; }
export function place(s, i, d) {
  s.g[i] = d; s.c[i] = 0;
  const b = ~(1 << d); for (const j of PEERS[i]) s.c[j] &= b;
}
export function apply(s, step) {
  if (step.place) place(s, step.place[0], step.place[1]);
  else for (const [i, d] of step.elim) s.c[i] &= ~(1 << d);
}
function where(s, h, d) { const b = 1 << d, out = []; for (const i of HOUSES[h]) if (s.c[i] & b) out.push(i); return out; }
function hasDigit(s, h, d) { for (const i of HOUSES[h]) if (s.g[i] === d) return true; return false; }

const T = {
  // 1. a cell with only one digit left
  1(s) {
    for (let i = 0; i < 81; i++) if (!s.g[i] && POP[s.c[i]] === 1) {
      const d = firstDigit(s.c[i]);
      // the house it was last in, for the hint: the one with fewest gaps
      let h = HOUSES_OF[i][0], gaps = 10;
      for (const hh of HOUSES_OF[i]) { const k = HOUSES[hh].filter((j) => !s.g[j]).length; if (k < gaps) { gaps = k; h = hh; } }
      return { tech: 1, place: [i, d], house: h, houses: HOUSES_OF[i], cells: [i], digits: [d] };
    }
    return null;
  },
  // 2. a digit with only one place left in a house (boxes first, as people look)
  2(s, boxesOnly) {
    for (const h of boxesOnly ? HOUSE_ORDER.slice(0, 9) : HOUSE_ORDER) {
      for (let d = 1; d <= 9; d++) {
        const w = where(s, h, d);
        if (w.length === 1 && !hasDigit(s, h, d)) return { tech: 2, place: [w[0], d], house: h, cells: w, digits: [d] };
      }
    }
    return null;
  },
  // 3. in a box, a digit only in one row or column: not elsewhere on that line
  3(s) {
    for (let b = 18; b < 27; b++) for (let d = 1; d <= 9; d++) {
      const w = where(s, b, d); if (w.length < 2) continue;
      for (const line of [row(w[0]), 9 + col(w[0])]) {
        if (!w.every((i) => HOUSES_OF[i].includes(line))) continue;
        const elim = HOUSES[line].filter((i) => box(i) !== b - 18 && s.c[i] & (1 << d)).map((i) => [i, d]);
        if (elim.length) return { tech: 3, elim, house: b, houses: [b, line], cells: w, digits: [d] };
      }
    }
    return null;
  },
  // 4. on a line, a digit only in one box: not elsewhere in that box
  4(s) {
    for (let h = 0; h < 18; h++) for (let d = 1; d <= 9; d++) {
      const w = where(s, h, d); if (w.length < 2) continue;
      const b = box(w[0]); if (!w.every((i) => box(i) === b)) continue;
      const elim = HOUSES[18 + b].filter((i) => !HOUSES_OF[i].includes(h) && s.c[i] & (1 << d)).map((i) => [i, d]);
      if (elim.length) return { tech: 4, elim, house: h, houses: [h, 18 + b], cells: w, digits: [d] };
    }
    return null;
  },
  // 5. two cells in a house with the same two digits: those digits leave the rest
  5(s) {
    for (const h of HOUSE_ORDER) {
      const two = HOUSES[h].filter((i) => !s.g[i] && POP[s.c[i]] === 2);
      for (let a = 0; a < two.length; a++) for (let b = a + 1; b < two.length; b++) {
        const m = s.c[two[a]]; if (s.c[two[b]] !== m) continue;
        const elim = [];
        for (const i of HOUSES[h]) if (i !== two[a] && i !== two[b] && s.c[i] & m) for (const d of digitsOf(s.c[i] & m)) elim.push([i, d]);
        if (elim.length) return { tech: 5, elim, house: h, houses: [h], cells: [two[a], two[b]], digits: digitsOf(m) };
      }
    }
    return null;
  },
  // 6. two digits that share the same two cells in a house: other digits leave those cells
  6(s) {
    for (const h of HOUSE_ORDER) {
      const pos = {};
      for (let d = 1; d <= 9; d++) { if (hasDigit(s, h, d)) continue; const w = where(s, h, d); if (w.length === 2) pos[d] = w; }
      const ds = Object.keys(pos).map(Number);
      for (let a = 0; a < ds.length; a++) for (let b = a + 1; b < ds.length; b++) {
        const p = pos[ds[a]], q = pos[ds[b]];
        if (p[0] !== q[0] || p[1] !== q[1]) continue;
        const keep = (1 << ds[a]) | (1 << ds[b]), elim = [];
        for (const i of p) for (const d of digitsOf(s.c[i] & ~keep)) elim.push([i, d]);
        if (elim.length) return { tech: 6, elim, house: h, houses: [h], cells: p, digits: [ds[a], ds[b]] };
      }
    }
    return null;
  },
  // 7. three cells in a house holding just three digits between them
  7(s) {
    for (const h of HOUSE_ORDER) {
      const cs = HOUSES[h].filter((i) => !s.g[i] && POP[s.c[i]] >= 2 && POP[s.c[i]] <= 3);
      for (let a = 0; a < cs.length; a++) for (let b = a + 1; b < cs.length; b++) for (let e = b + 1; e < cs.length; e++) {
        const m = s.c[cs[a]] | s.c[cs[b]] | s.c[cs[e]]; if (POP[m] !== 3) continue;
        const trio = [cs[a], cs[b], cs[e]], elim = [];
        for (const i of HOUSES[h]) if (!trio.includes(i) && s.c[i] & m) for (const d of digitsOf(s.c[i] & m)) elim.push([i, d]);
        if (elim.length) return { tech: 7, elim, house: h, houses: [h], cells: trio, digits: digitsOf(m) };
      }
    }
    return null;
  },
  // 8. a digit in exactly two places on each of two rows, in the same two columns (or the other way round)
  8(s) {
    for (let d = 1; d <= 9; d++) for (const [base, cross] of [[0, 9], [9, 0]]) {
      const lines = [];
      for (let h = base; h < base + 9; h++) { const w = where(s, h, d); if (w.length === 2) lines.push([h, w]); }
      for (let a = 0; a < lines.length; a++) for (let b = a + 1; b < lines.length; b++) {
        const [h1, w1] = lines[a], [h2, w2] = lines[b];
        const k = (i) => (base === 0 ? col(i) : row(i));
        if (k(w1[0]) !== k(w2[0]) || k(w1[1]) !== k(w2[1])) continue;
        const elim = [];
        for (const x of [k(w1[0]), k(w1[1])]) for (const i of HOUSES[cross + x]) if (i !== w1[0] && i !== w1[1] && i !== w2[0] && i !== w2[1] && s.c[i] & (1 << d)) elim.push([i, d]);
        if (elim.length) return { tech: 8, elim, house: h1, houses: [h1, h2, cross + k(w1[0]), cross + k(w1[1])], cells: [...w1, ...w2], digits: [d] };
      }
    }
    return null;
  },
  // 9. a pivot {a,b} seeing pincers {a,c} and {b,c}: c leaves every cell that sees both pincers
  9(s) {
    const bi = []; for (let i = 0; i < 81; i++) if (!s.g[i] && POP[s.c[i]] === 2) bi.push(i);
    for (const p of bi) {
      const [a, b] = digitsOf(s.c[p]);
      const near = bi.filter((q) => q !== p && sees(p, q));
      for (const q1 of near) {
        if (!(s.c[q1] & (1 << a)) || s.c[q1] & (1 << b)) continue;
        const c = firstDigit(s.c[q1] & ~(1 << a));
        for (const q2 of near) {
          if (q2 === q1 || s.c[q2] !== ((1 << b) | (1 << c))) continue;
          const elim = [];
          for (let i = 0; i < 81; i++) if (i !== p && i !== q1 && i !== q2 && s.c[i] & (1 << c) && sees(i, q1) && sees(i, q2)) elim.push([i, c]);
          if (elim.length) return { tech: 9, elim, cells: [p, q1, q2], digits: [a, b, c], houses: [] };
        }
      }
    }
    return null;
  },
};
const HOUSE_ORDER = [18, 19, 20, 21, 22, 23, 24, 25, 26, 0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13, 14, 15, 16, 17];

// the easiest step there is, using techniques up to `max`; a hidden single
// in a box comes first, as that's how people scan
export function nextStep(s, max = TECHS) {
  if (max >= 2) { const st = T[2](s, true); if (st) return st; }
  for (let t = 1; t <= max; t++) { const st = T[t](s); if (st) return st; }
  return null;
}
export function findStep(s, tech) { return T[tech](s); }
export function isSolved(s) { for (let i = 0; i < 81; i++) if (!s.g[i]) return false; return true; }
// broken: an empty cell with nothing left
function broken(s) { for (let i = 0; i < 81; i++) if (!s.g[i] && !s.c[i]) return true; return false; }

// Solve as a person would, easiest step first. `top` is the hardest
// technique it needed; `uses` counts each technique's steps.
export function humanSolve(g, max = TECHS) {
  const s = state(g), uses = Array(TECHS + 1).fill(0);
  let top = 0, steps = 0;
  for (;;) {
    if (isSolved(s)) return { solved: true, top, uses, steps };
    if (broken(s)) return { solved: false, top, uses, steps, broken: true };
    const st = nextStep(s, max); if (!st) return { solved: false, top, uses, steps };
    apply(s, st); uses[st.tech]++; steps++; if (st.tech > top) top = st.tech;
  }
}

// Grades: I singles, II + pointing and claiming, III + pairs, IV + triples
// and X-Wings, V + Y-Wings. A puzzle's grade comes from its hardest step.
export const GRADE_OF_TECH = [0, 1, 1, 2, 2, 3, 3, 4, 4, 5];
export function gradeOf(g) { const r = humanSolve(g); return r.solved ? GRADE_OF_TECH[r.top] : 0; }

// ---------- credit and hints ----------
// What did a placement need? First what the cell is right now: the only
// place for d in its box (Hidden single, the way people scan), the only
// digit the cell can take (Single), the only place on its row or column
// (Hidden single). If none, the hardest technique of the easiest line that
// reaches (cell i = d) from the grid `g` (correct digits only): singles
// alone, then each technique in turn. 0: no line of ours reaches it (a
// hunch, or a technique beyond these nine).
export function creditFor(g, i, d) {
  const g0 = Array.from(g); g0[i] = 0;
  const c = candidates(g0), b = 1 << d;
  if (!(c[i] & b)) return 0;
  const only = (h) => HOUSES[h].every((j) => j === i || !(c[j] & b));
  const [r, cl, bx] = HOUSES_OF[i];
  if (only(bx)) return 2;
  if (POP[c[i]] === 1) return 1;
  if (only(r) || only(cl)) return 2;
  for (let max = 1; max <= TECHS; max++) {
    const s = state(g0);
    for (let n = 0; n < 200; n++) {
      if (s.g[i]) return s.g[i] === d ? Math.max(max, 1) : 0;
      const st = nextStep(s, max); if (!st) break;
      apply(s, st);
    }
    if (s.g[i]) return s.g[i] === d ? max : 0;
  }
  return 0;
}
// The next placement from here, and the steps before it that make it
// possible: { place: [i, d], steps: [...], key } where `key` is the hardest
// step (what the hint explains). Null when nothing of ours gets further.
export function hintFrom(g) {
  const s = state(g), steps = [];
  for (let n = 0; n < 400; n++) {
    const st = nextStep(s); if (!st) return null;
    steps.push(st);
    if (st.place) {
      let key = steps[0];
      for (const x of steps) if (x.tech > key.tech) key = x;
      return { place: st.place, final: st, steps, key };
    }
    apply(s, st);
  }
  return null;
}

// ---------- making new puzzles from a bank one ----------
// A shuffle that keeps every row, column and box (and so the grade):
// relabel the digits, reorder bands and the rows inside each, stacks and the
// columns inside each, and maybe transpose.
export function transform(seed) {
  const rand = rng(seed), perm3 = () => shuffle([0, 1, 2], rand);
  const digits = [0, ...shuffle([1, 2, 3, 4, 5, 6, 7, 8, 9], rand)];
  const bands = perm3(), stacks = perm3();
  const rows = [], cols = [];
  for (const b of bands) { const p = perm3(); for (const r of p) rows.push(b * 3 + r); }
  for (const s of stacks) { const p = perm3(); for (const c of p) cols.push(s * 3 + c); }
  const flip = rand() < 0.5;
  return { digits, rows, cols, flip };
}
export function applyTransform(g, tf) {
  const out = Array(81);
  for (let r = 0; r < 9; r++) for (let c = 0; c < 9; c++) {
    const v = g[tf.rows[r] * 9 + tf.cols[c]];
    out[tf.flip ? c * 9 + r : r * 9 + c] = tf.digits[v];
  }
  return out;
}
