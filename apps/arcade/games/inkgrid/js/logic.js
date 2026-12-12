// Inkgrid's rules, pure and DOM-free (tested by scripts/inkgrid.test.mjs).
// A grid is H x W cells, row-major. Cell knowledge: -1 unknown, 0 empty,
// 1 ink. A clue is the list of ink runs in a line, [0] for an empty line.

export function cluesOf(line) {
  const out = []; let run = 0;
  for (const v of line) { if (v === 1) run++; else if (run) { out.push(run); run = 0; } }
  if (run) out.push(run);
  return out.length ? out : [0];
}
export const sameClue = (a, b) => a.length === b.length && a.every((v, i) => v === b[i]);
export function rowOf(g, W, r) { return Array.from({ length: W }, (_, c) => g[r * W + c]); }
export function colOf(g, W, H, c) { return Array.from({ length: H }, (_, r) => g[r * W + c]); }
export function puzzleClues(sol, H, W) {
  const rows = [], cols = [];
  for (let r = 0; r < H; r++) rows.push(cluesOf(rowOf(sol, W, r)));
  for (let c = 0; c < W; c++) cols.push(cluesOf(colOf(sol, W, H, c)));
  return { rows, cols };
}

// Everything a line's clue and its known cells force. Returns null when no
// placement fits, else a new line (known cells kept, forced ones set).
// ok(i, j): blocks j.. can be placed in cells i.. consistently.
export function solveLine(clue, line) {
  const n = line.length, blocks = clue.length === 1 && clue[0] === 0 ? [] : clue, k = blocks.length;
  const memo = new Int8Array((n + 2) * (k + 1)).fill(-1);
  // prefix of "a 1 is known at or after i" lets the end case run in O(1)
  const oneAfter = new Int32Array(n + 1); oneAfter[n] = n;
  for (let i = n - 1; i >= 0; i--) oneAfter[i] = line[i] === 1 ? i : oneAfter[i + 1];
  const zeroBefore = new Int32Array(n + 1); // count of known 0s in [0, i)
  for (let i = 0; i < n; i++) zeroBefore[i + 1] = zeroBefore[i] + (line[i] === 0 ? 1 : 0);
  const noZero = (a, b) => zeroBefore[b] - zeroBefore[a] === 0; // cells [a, b) can all be ink
  function ok(i, j) {
    if (i > n) return false;
    const key = i * (k + 1) + j;
    if (memo[key] >= 0) return memo[key] === 1;
    let res;
    if (j === k) res = oneAfter[Math.min(i, n)] >= n;
    else {
      const len = blocks[j];
      res = false;
      if (i < n && line[i] !== 1 && ok(i + 1, j)) res = true;
      if (!res && i + len <= n && noZero(i, i + len) && (i + len === n || line[i + len] !== 1)) {
        res = i + len === n ? ok(n, j + 1) : ok(i + len + 1, j + 1);
      }
    }
    memo[key] = res ? 1 : 0;
    return res;
  }
  if (!ok(0, 0)) return null;
  const can0 = new Uint8Array(n), can1 = new Uint8Array(n), seen = new Uint8Array((n + 2) * (k + 1));
  const stack = [[0, 0]];
  while (stack.length) {
    const [i, j] = stack.pop(), key = i * (k + 1) + j;
    if (seen[key]) continue; seen[key] = 1;
    if (j === k) { for (let x = i; x < n; x++) can0[x] = 1; continue; }
    const len = blocks[j];
    if (i < n && line[i] !== 1 && ok(i + 1, j)) { can0[i] = 1; stack.push([i + 1, j]); }
    if (i + len <= n && noZero(i, i + len) && (i + len === n || line[i + len] !== 1)) {
      const ni = i + len === n ? n : i + len + 1;
      if (ok(ni, j + 1)) {
        for (let x = i; x < i + len; x++) can1[x] = 1;
        if (i + len < n) can0[i + len] = 1;
        stack.push([ni, j + 1]);
      }
    }
  }
  const out = line.slice();
  for (let x = 0; x < n; x++) {
    if (out[x] !== -1) continue;
    if (can1[x] && !can0[x]) out[x] = 1; else if (can0[x] && !can1[x]) out[x] = 0;
  }
  return out;
}

// One line deduction on grid knowledge `g`: the line (rows first, then
// columns, the one that settles most cells) and what it settles. null when
// no line yields anything; { bad } when a line has no placement.
export function nextLine(g, clues, H, W, prefer) {
  let best = null;
  const tryLine = (type, i) => {
    const cur = type === 'r' ? rowOf(g, W, i) : colOf(g, W, H, i);
    if (!cur.includes(-1)) return false;
    const res = solveLine(type === 'r' ? clues.rows[i] : clues.cols[i], cur);
    if (!res) { best = { bad: true, type, i }; return true; }
    const cells = [];
    for (let x = 0; x < cur.length; x++) if (cur[x] === -1 && res[x] !== -1) cells.push({ idx: type === 'r' ? i * W + x : x * W + i, v: res[x] });
    if (cells.length && (!best || cells.length > best.cells.length || (prefer && prefer(type, i) && !prefer(best.type, best.i)))) best = { type, i, cells };
    return false;
  };
  for (let r = 0; r < H; r++) if (tryLine('r', r)) return best;
  for (let c = 0; c < W; c++) if (tryLine('c', c)) return best;
  return best;
}

// Solve by lines alone. Returns { g, steps, rounds, stuck, bad }. A round
// is a sweep over every line that changed, the depth of reasoning needed.
export function lineSolve(clues, H, W, start) {
  const g = start ? Int8Array.from(start) : new Int8Array(H * W).fill(-1);
  let rowDirty = new Uint8Array(H).fill(1), colDirty = new Uint8Array(W).fill(1), steps = 0, rounds = 0;
  for (;;) {
    let changed = false; rounds++;
    const nr = new Uint8Array(H), nc = new Uint8Array(W);
    for (let r = 0; r < H; r++) {
      if (!rowDirty[r]) continue;
      const cur = rowOf(g, W, r); if (!cur.includes(-1)) continue;
      const res = solveLine(clues.rows[r], cur); if (!res) return { g, steps, rounds, bad: true };
      let any = false;
      for (let c = 0; c < W; c++) if (cur[c] === -1 && res[c] !== -1) { g[r * W + c] = res[c]; nc[c] = 1; any = true; }
      if (any) { steps++; changed = true; }
    }
    for (let c = 0; c < W; c++) {
      if (!colDirty[c] && !nc[c]) continue;
      const cur = colOf(g, W, H, c); if (!cur.includes(-1)) continue;
      const res = solveLine(clues.cols[c], cur); if (!res) return { g, steps, rounds, bad: true };
      let any = false;
      for (let r = 0; r < H; r++) if (cur[r] === -1 && res[r] !== -1) { g[r * W + c] = res[r]; nr[r] = 1; any = true; }
      if (any) { steps++; changed = true; }
    }
    rowDirty = nr; colDirty = new Uint8Array(W);
    if (!changed) break;
  }
  return { g, steps, rounds, stuck: g.includes(-1) };
}

// Count solutions (up to cap) by line logic plus branching: proves a grid
// with givens is unique even when lines alone would stall.
export function countSolutions(clues, H, W, start, cap = 2) {
  let found = 0;
  const go = (g) => {
    if (found >= cap) return;
    const res = lineSolve(clues, H, W, g);
    if (res.bad) return;
    const i = res.g.indexOf(-1);
    if (i < 0) { found++; return; }
    for (const v of [1, 0]) { const h = Int8Array.from(res.g); h[i] = v; go(h); if (found >= cap) return; }
  };
  go(start ? Int8Array.from(start) : new Int8Array(H * W).fill(-1));
  return found;
}

// A small seeded generator (mulberry32).
export function rng(seed) {
  let a = seed >>> 0;
  return () => { a = (a + 0x6d2b79f5) >>> 0; let t = a; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
}

// Givens for a panel: cells revealed at the start so lines alone finish it.
// Greedy (reveal a stalled cell, ink first, seeded), then trimmed: a given
// stays only while taking it out would leave lines stuck.
export function findGivens(sol, H, W, seed) {
  const clues = puzzleClues(sol, H, W), r = rng(seed);
  const start = () => new Int8Array(H * W).fill(-1);
  const givens = [];
  for (;;) {
    const g = start(); for (const i of givens) g[i] = sol[i];
    const res = lineSolve(clues, H, W, g);
    if (!res.stuck) break;
    const open = []; for (let i = 0; i < H * W; i++) if (res.g[i] === -1) open.push(i);
    const ink = open.filter((i) => sol[i] === 1), pool = ink.length ? ink : open;
    givens.push(pool[Math.floor(r() * pool.length)]);
  }
  for (let k = givens.length - 1; k >= 0; k--) {
    const trial = givens.filter((_, x) => x !== k), g = start(); for (const i of trial) g[i] = sol[i];
    if (!lineSolve(clues, H, W, g).stuck) givens.splice(k, 1);
  }
  return givens.sort((a, b) => a - b);
}

// What a hint should say about a line deduction, in words.
export function lineWhy(d, clue) {
  const where = d.type === 'r' ? `row ${d.i + 1}` : `column ${d.i + 1}`, c = clue.join(' ');
  const ink = d.cells.filter((x) => x.v === 1).length, empty = d.cells.length - ink;
  if (clue.length === 1 && clue[0] === 0) return `The clue for ${where} is 0: nothing is inked there at all.`;
  if (ink && !empty) return `In ${where}, every way the blocks ${c} can fit covers the lit squares: ink them.`;
  if (!ink) return `In ${where}, no block of ${c} can reach the lit squares: they stay empty.`;
  return `In ${where}, every way ${c} can fit inks some lit squares and leaves the others empty.`;
}
