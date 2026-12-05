// Shard Rush's rules: the bench of shards, matching, specials and their
// combos, frost and slag, gravity, reshuffles, the window being lit, and
// Rush scoring. Pure (no DOM, no clock): a move is resolved at once into a
// list of steps, which the view then animates. Tested by
// scripts/shard-rush.test.mjs.
import { N, LETTERS, RUSH } from './data.js';

// ---------- seeded random, kept on the board so a board can be cloned ----------
export function rand(b) {
  let t = (b.rs = (b.rs + 0x6d2b79f5) | 0);
  t = Math.imul(t ^ (t >>> 15), t | 1);
  t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
}
const ri = (b, n) => Math.floor(rand(b) * n);

export const rc = (i) => [Math.floor(i / N), i % N];
export const at = (r, c) => r * N + c;
const inB = (r, c) => r >= 0 && r < N && c >= 0 && c < N;
export function neighbors(i) {
  const [r, c] = rc(i), out = [];
  if (r > 0) out.push(i - N);
  if (r < N - 1) out.push(i + N);
  if (c > 0) out.push(i - 1);
  if (c < N - 1) out.push(i + 1);
  return out;
}
export const adjacent = (i, j) => { const [r1, c1] = rc(i), [r2, c2] = rc(j); return Math.abs(r1 - r2) + Math.abs(c1 - c2) === 1; };

function mk(b, c) { return { id: b.nextId++, c, sp: null, frost: 0 }; }
export const isSlag = (g) => !!g && g.c < 0;
export const movable = (g) => !!g && g.c >= 0 && !g.frost;
function swapCells(b, i, j) { const t = b.cells[i]; b.cells[i] = b.cells[j]; b.cells[j] = t; }

// ---------- building a bench ----------
function makesRun(b, r, c, col) {
  const g = (rr, cc) => b.cells[at(rr, cc)];
  if (c >= 2 && g(r, c - 1) && g(r, c - 1).c === col && g(r, c - 2) && g(r, c - 2).c === col) return true;
  if (r >= 2 && g(r - 1, c) && g(r - 1, c).c === col && g(r - 2, c) && g(r - 2, c).c === col) return true;
  return false;
}
export function newBoard({ seed = 1, colors = 5, mask = null } = {}) {
  const b = { cells: new Array(N * N).fill(null), colors, rs: (seed | 0) || 1, nextId: 1 };
  for (let i = 0; i < N * N; i++) {
    const [r, c] = rc(i);
    let col, tries = 0;
    do { col = ri(b, colors); } while (++tries < 30 && makesRun(b, r, c, col));
    b.cells[i] = mk(b, col);
  }
  if (mask) {
    for (let r = 0; r < N; r++) for (let c = 0; c < N; c++) {
      const ch = mask[r][c], g = b.cells[at(r, c)];
      if (ch === 's') g.c = -1;
      else if (ch === 'f') g.frost = 1;
      else if (ch === 'F') g.frost = 2;
    }
  }
  let guard = 0;
  while ((findRuns(b).length || !hasMove(b)) && guard++ < 60) shuffle(b);
  return b;
}
export function clone(b, reseed) {
  return { cells: b.cells.map((g) => (g ? { ...g } : null)), colors: b.colors, rs: reseed != null ? reseed : b.rs, nextId: b.nextId };
}

// ---------- finding matches and moves ----------
export function findRuns(b) {
  const runs = [], cells = b.cells;
  const same = (i, col) => cells[i] && cells[i].c === col;
  for (let r = 0; r < N; r++) {
    let c = 0;
    while (c < N) {
      const g = cells[at(r, c)];
      if (!g || g.c < 0) { c++; continue; }
      let e = c + 1;
      while (e < N && same(at(r, e), g.c)) e++;
      if (e - c >= 3) { const run = []; for (let k = c; k < e; k++) run.push(at(r, k)); runs.push({ dir: 'h', cells: run, c: g.c }); }
      c = e;
    }
  }
  for (let c = 0; c < N; c++) {
    let r = 0;
    while (r < N) {
      const g = cells[at(r, c)];
      if (!g || g.c < 0) { r++; continue; }
      let e = r + 1;
      while (e < N && same(at(e, c), g.c)) e++;
      if (e - r >= 3) { const run = []; for (let k = r; k < e; k++) run.push(at(k, c)); runs.push({ dir: 'v', cells: run, c: g.c }); }
      r = e;
    }
  }
  return runs;
}
function runAt(b, i) {
  const g = b.cells[i]; if (!g || g.c < 0) return false;
  const [r, c] = rc(i), same = (rr, cc) => inB(rr, cc) && b.cells[at(rr, cc)] && b.cells[at(rr, cc)].c === g.c;
  let n = 1; for (let k = c - 1; same(r, k); k--) n++; for (let k = c + 1; same(r, k); k++) n++;
  if (n >= 3) return true;
  n = 1; for (let k = r - 1; same(k, c); k--) n++; for (let k = r + 1; same(k, c); k++) n++;
  return n >= 3;
}
function swapWorks(b, i, j) {
  const g = b.cells[i], h = b.cells[j];
  if (!movable(g) || !movable(h)) return false;
  if (g.sp === 'prism' || h.sp === 'prism' || (g.sp && h.sp)) return true;
  swapCells(b, i, j); const ok = runAt(b, i) || runAt(b, j); swapCells(b, i, j);
  return ok;
}
export function findMoves(b) {
  const out = [];
  for (let i = 0; i < N * N; i++) {
    const [r, c] = rc(i);
    if (c < N - 1 && swapWorks(b, i, i + 1)) out.push([i, i + 1]);
    if (r < N - 1 && swapWorks(b, i, i + N)) out.push([i, i + N]);
  }
  return out;
}
export function hasMove(b) {
  for (let i = 0; i < N * N; i++) {
    const [r, c] = rc(i);
    if (c < N - 1 && swapWorks(b, i, i + 1)) return true;
    if (r < N - 1 && swapWorks(b, i, i + N)) return true;
  }
  return false;
}

// Move the loose plain shards around until there's no match and a move.
export function shuffle(b) {
  const idxs = [];
  for (let i = 0; i < N * N; i++) { const g = b.cells[i]; if (movable(g) && !g.sp) idxs.push(i); }
  const gems = idxs.map((i) => b.cells[i]);
  for (let t = 0; t < 200; t++) {
    for (let k = gems.length - 1; k > 0; k--) { const m = ri(b, k + 1); const x = gems[k]; gems[k] = gems[m]; gems[m] = x; }
    idxs.forEach((i, k) => { b.cells[i] = gems[k]; });
    if (t > 120) for (const g of gems) g.c = ri(b, b.colors); // a stubborn bench: recolour too
    if (!findRuns(b).length && hasMove(b)) return true;
  }
  return false;
}

// ---------- what a special clears ----------
function commonColor(b) {
  const n = new Array(6).fill(0);
  for (const g of b.cells) if (g && g.c >= 0 && g.sp !== 'prism') n[g.c]++;
  let best = 0; for (let k = 1; k < 6; k++) if (n[k] > n[best]) best = k;
  return best;
}
function area(b, i, kind, tgt) {
  const [r, c] = rc(i), out = [];
  const box = (rad) => { for (let rr = r - rad; rr <= r + rad; rr++) for (let cc = c - rad; cc <= c + rad; cc++) if (inB(rr, cc)) out.push(at(rr, cc)); };
  if (kind === 'h' || kind === 'cross') for (let k = 0; k < N; k++) out.push(at(r, k));
  if (kind === 'v' || kind === 'cross') for (let k = 0; k < N; k++) out.push(at(k, c));
  if (kind === 'nova') box(1);
  if (kind === 'big') box(2);
  if (kind === 'wide') for (let d = -1; d <= 1; d++) for (let k = 0; k < N; k++) { if (inB(r + d, k)) out.push(at(r + d, k)); if (inB(k, c + d)) out.push(at(k, c + d)); }
  if (kind === 'prism') b.cells.forEach((g, k) => { if (g && g.c === tgt) out.push(k); });
  if (kind === 'all') for (let k = 0; k < N * N; k++) out.push(k);
  return out;
}

// ---------- one step of clearing ----------
// `swap` ([i, j]) only steers where a new special lands; `forced` is a set
// of cells hit by a combo or a booster instead of by matches.
function step(b, swap, forced) {
  const toClear = new Set(), runCells = new Set(), made = [], beams = [], madeSet = new Set();
  const fired = new Set(forced ? forced.fired : []);
  if (forced) {
    for (const i of forced.clear) toClear.add(i);
    beams.push(...forced.beams);
  } else {
    const runs = findRuns(b);
    if (!runs.length) return null;
    // join runs that share a shard into one shape
    const parent = runs.map((_, k) => k), find = (k) => (parent[k] === k ? k : (parent[k] = find(parent[k])));
    const owner = new Map();
    runs.forEach((run, k) => run.cells.forEach((i) => { if (owner.has(i)) parent[find(k)] = find(owner.get(i)); else owner.set(i, k); }));
    const groups = new Map();
    runs.forEach((run, k) => { const g = find(k); if (!groups.has(g)) groups.set(g, []); groups.get(g).push(run); });
    for (const grp of groups.values()) {
      const cells = new Set(); grp.forEach((run) => run.cells.forEach((i) => cells.add(i)));
      cells.forEach((i) => { toClear.add(i); runCells.add(i); });
      const max = Math.max(...grp.map((run) => run.cells.length));
      const hasH = grp.some((run) => run.dir === 'h'), hasV = grp.some((run) => run.dir === 'v');
      const sp = max >= 5 ? 'prism' : hasH && hasV ? 'nova' : max === 4 ? grp.find((run) => run.cells.length === 4).dir : null;
      if (!sp) continue;
      const cand = [...cells].filter((i) => { const g = b.cells[i]; return g && !g.sp && !g.frost; }).sort((x, y) => x - y);
      if (!cand.length) continue;
      let trig = swap && cand.find((i) => i === swap[0] || i === swap[1]);
      if (trig == null && sp === 'nova') {
        const counts = new Map(); grp.forEach((run) => run.cells.forEach((i) => counts.set(i, (counts.get(i) || 0) + 1)));
        trig = cand.find((i) => counts.get(i) > 1);
      }
      if (trig == null) trig = cand[Math.floor(cand.length / 2)];
      made.push({ idx: trig, sp, c: b.cells[trig].c });
      madeSet.add(trig); toClear.delete(trig);
    }
  }
  // set off any special caught up in it
  const queue = [...toClear].filter((i) => b.cells[i] && b.cells[i].sp && !fired.has(i));
  while (queue.length) {
    const i = queue.shift();
    if (fired.has(i)) continue;
    fired.add(i);
    const g = b.cells[i];
    if (!g || !g.sp || g.frost) continue;
    const tgt = g.sp === 'prism' ? commonColor(b) : null;
    beams.push({ kind: g.sp, idx: i, c: g.c, tgt });
    for (const k of area(b, i, g.sp, tgt)) {
      if (madeSet.has(k) || toClear.has(k)) continue;
      toClear.add(k);
      const h = b.cells[k];
      if (h && h.sp && !fired.has(k)) queue.push(k);
    }
  }
  // apply: frost soaks up a hit; anything else breaks
  const cleared = [], melted = [], hit = new Set();
  for (const i of toClear) {
    const g = b.cells[i]; if (!g) continue;
    hit.add(i);
    if (g.frost > 0) { g.frost--; melted.push({ idx: i, id: g.id, frost: g.frost }); continue; }
    cleared.push({ idx: i, id: g.id, c: g.c, sp: g.sp });
    b.cells[i] = null;
  }
  // a match also knocks the slag and melts the frost right beside it
  for (const i of runCells) for (const n of neighbors(i)) {
    if (hit.has(n) || madeSet.has(n)) continue;
    const g = b.cells[n]; if (!g) continue;
    if (g.c < 0) { hit.add(n); cleared.push({ idx: n, id: g.id, c: -1, sp: null }); b.cells[n] = null; }
    else if (g.frost > 0) { hit.add(n); g.frost--; melted.push({ idx: n, id: g.id, frost: g.frost }); }
  }
  for (const m of made) { const g = b.cells[m.idx]; g.sp = m.sp; m.id = g.id; }
  if (!cleared.length && !melted.length && !made.length) return null;
  return { cleared, melted, made, beams };
}

// Drop everything down and fill the gaps from the top. `from` is the row a
// new shard starts falling from (negative: above the bench).
function gravity(b) {
  const spawns = [];
  for (let c = 0; c < N; c++) {
    let write = N - 1;
    for (let r = N - 1; r >= 0; r--) {
      const g = b.cells[at(r, c)];
      if (!g) continue;
      if (r !== write) { b.cells[at(write, c)] = g; b.cells[at(r, c)] = null; }
      write--;
    }
    const n = write + 1;
    for (let r = write; r >= 0; r--) { const g = mk(b, ri(b, b.colors)); b.cells[at(r, c)] = g; spawns.push({ id: g.id, idx: at(r, c), c: g.c, from: r - n }); }
  }
  return spawns;
}
export const snap = (b) => b.cells.map((g) => (g ? g.id : 0));

function resolveAll(b, swap, forced) {
  const steps = [];
  let s = step(b, swap, forced), guard = 0;
  while (s && guard++ < 60) {
    s.spawns = gravity(b);
    s.snap = snap(b);
    steps.push(s);
    s = step(b, null, null);
  }
  return steps;
}
// After a move: reshuffle if nothing can be done.
function settle(b, out) {
  if (!hasMove(b)) { shuffle(b); out.shuffle = snap(b); }
  return out;
}

// ---------- moves ----------
function combo(b, j, i) {
  const A = b.cells[j], B = b.cells[i], clear = new Set([i, j]), beams = [], fired = new Set([i, j]);
  const add = (cells) => cells.forEach((k) => clear.add(k));
  if (A.sp === 'prism' && B.sp === 'prism') {
    add(area(b, j, 'all')); beams.push({ kind: 'all', idx: j });
  } else if (A.sp === 'prism' || B.sp === 'prism') {
    const P = A.sp === 'prism' ? j : i, Q = P === j ? i : j, q = b.cells[Q];
    if (!q.sp) { add(area(b, P, 'prism', q.c)); beams.push({ kind: 'prism', idx: P, tgt: q.c }); }
    else {
      // every shard of that colour turns into the other special, then they all go off
      const turn = [];
      b.cells.forEach((g, k) => { if (g && g.c === q.c && g.sp !== 'prism' && !g.frost) { g.sp = q.sp === 'nova' ? 'nova' : rand(b) < 0.5 ? 'h' : 'v'; clear.add(k); turn.push(k); } });
      fired.delete(Q);
      beams.push({ kind: 'prism', idx: P, tgt: q.c, turn });
    }
  } else {
    const kinds = [A.sp, B.sp], beamsN = kinds.filter((k) => k === 'h' || k === 'v').length;
    const kind = beamsN === 2 ? 'cross' : beamsN === 1 ? 'wide' : 'big';
    add(area(b, j, kind)); beams.push({ kind, idx: j });
  }
  return { clear, fired, beams };
}
export function play(b, i, j) {
  if (i == null || j == null || !adjacent(i, j)) return { ok: false, why: 'far' };
  const g = b.cells[i], h = b.cells[j];
  if (!movable(g) || !movable(h)) return { ok: false, why: 'stuck' };
  swapCells(b, i, j); // g is now at j
  let steps;
  if ((g.sp && h.sp) || g.sp === 'prism' || h.sp === 'prism') steps = resolveAll(b, null, combo(b, j, i));
  else {
    if (!runAt(b, i) && !runAt(b, j)) { swapCells(b, i, j); return { ok: false, why: 'nomatch' }; }
    steps = resolveAll(b, [i, j]);
  }
  return settle(b, { ok: true, steps });
}

// ---------- boosters (no move used) ----------
export function chisel(b, i) {
  const g = b.cells[i]; if (!g) return { ok: false };
  g.frost = 0;
  return settle(b, { ok: true, steps: resolveAll(b, null, { clear: [i], fired: [], beams: [{ kind: 'chisel', idx: i }] }) });
}
export function sunbeam(b, r) {
  if (r < 0 || r >= N) return { ok: false };
  const row = []; for (let c = 0; c < N; c++) row.push(at(r, c));
  return settle(b, { ok: true, steps: resolveAll(b, null, { clear: row, fired: [], beams: [{ kind: 'sun', idx: at(r, 0) }] }) });
}
export function tongs(b, i, j) {
  if (!adjacent(i, j)) return { ok: false, why: 'far' };
  const g = b.cells[i], h = b.cells[j];
  if (!movable(g) || !movable(h)) return { ok: false, why: 'stuck' };
  swapCells(b, i, j);
  const steps = (g.sp && h.sp) || g.sp === 'prism' || h.sp === 'prism' ? resolveAll(b, null, combo(b, j, i)) : resolveAll(b, [i, j]);
  return settle(b, { ok: true, steps, swapped: true });
}
// The finale: each move left turns a shard into a Beam, then they all go off.
export function sunburst(b, n) {
  const pool = [];
  b.cells.forEach((g, k) => { if (g && g.c >= 0 && !g.sp && !g.frost) pool.push(k); });
  const turn = [];
  for (let k = 0; k < n && pool.length; k++) { const m = ri(b, pool.length); const idx = pool.splice(m, 1)[0]; b.cells[idx].sp = rand(b) < 0.5 ? 'h' : 'v'; turn.push({ idx, id: b.cells[idx].id, sp: b.cells[idx].sp }); }
  if (!turn.length) return { ok: true, steps: [], turn };
  return settle(b, { ok: true, turn, steps: resolveAll(b, null, { clear: turn.map((t) => t.idx), fired: [], beams: [] }) });
}

// ---------- the window ----------
// Each coloured pane takes `per` shards of its colour to light.
export function newWindow(pic, per = 1) {
  const panes = [], queue = [[], [], [], [], [], []];
  pic.forEach((row, r) => [...row].forEach((ch, c) => {
    if (ch === '.') return;
    const k = LETTERS.indexOf(ch);
    panes.push({ r, c, color: k, lit: k < 0, fill: 0 });
  }));
  // panes light from the bottom up, from the middle out
  panes.forEach((p, k) => { if (p.color >= 0) queue[p.color].push(k); });
  queue.forEach((q) => q.sort((a, b) => panes[b].r - panes[a].r || Math.abs(panes[a].c - 3) - Math.abs(panes[b].c - 3) || panes[a].c - panes[b].c));
  const total = queue.reduce((s, q) => s + q.length, 0);
  return { panes, queue, per, left: total, total };
}
// a shard of `color` goes to the next pane of that colour; returns the pane
// (or -1 if that colour is all lit) and whether this shard lit it
export function feed(win, color) {
  const q = win.queue[color];
  if (!q || !q.length) return { pane: -1, lit: false };
  const k = q[0], p = win.panes[k];
  p.fill++;
  if (p.fill < win.per) return { pane: k, lit: false };
  q.shift(); p.lit = true; win.left--;
  return { pane: k, lit: true };
}
// shards still wanted, per colour
export const needs = (win) => win.queue.map((q) => (q.length ? q.length * win.per - win.panes[q[0]].fill : 0));

// ---------- a window level ----------
export function newLevel(spec, seed) {
  return { spec, board: newBoard({ seed, colors: spec.colors, mask: spec.bench }), win: newWindow(spec.pic, spec.per || 1), moves: spec.moves, used: 0, state: 'play' };
}
// light panes for what a move cleared, in order; `lit` pairs each cleared
// shard with the pane it lit (-1 if its colour had nothing left to light)
function feedSteps(L, out) {
  out.lit = [];
  for (const s of out.steps) for (const g of s.cleared) if (g.c >= 0) { const f = feed(L.win, g.c); out.lit.push({ id: g.id, pane: f.pane, lit: f.lit, c: g.c }); }
  if (L.win.left === 0) L.state = 'won';
  return out;
}
export function levelMove(L, i, j) {
  if (L.state !== 'play') return { ok: false, why: 'over' };
  const out = play(L.board, i, j);
  if (!out.ok) return out;
  L.moves--; L.used++;
  feedSteps(L, out);
  if (L.state === 'play' && L.moves <= 0) L.state = 'lost';
  return out;
}
export function levelBooster(L, kind, a, b2) {
  if (L.state !== 'play') return { ok: false, why: 'over' };
  const out = kind === 'chisel' ? chisel(L.board, a) : kind === 'sunbeam' ? sunbeam(L.board, a) : tongs(L.board, a, b2);
  if (!out.ok) return out;
  return feedSteps(L, out);
}
export const isRadiant = (L) => L.state === 'won' && L.moves >= L.spec.radiant;

// ---------- Rush scoring ----------
// points for a resolved move: each step's shards x the cascade step x mult
export function rushScore(steps, mult) {
  let pts = 0;
  steps.forEach((s, k) => { pts += s.cleared.length * RUSH.perShard * (k + 1) * mult; });
  return Math.round(pts);
}
// seconds won back by a move's specials and long cascades
export function rushTime(steps) {
  let t = 0;
  for (const s of steps) for (const m of s.made) t += m.sp === 'prism' ? RUSH.timeFor.prism : m.sp === 'nova' ? RUSH.timeFor.nova : RUSH.timeFor.beam;
  if (steps.length >= 3) t += (steps.length - 2) * RUSH.timeFor.cascade;
  return t;
}
