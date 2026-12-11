// One firing, pure (no DOM): the board, the tray, dropping pieces, firing
// rows, heat, ash, gold seams and the end. `newFiring`, then `drop`,
// `rotate` and `mend`, which return events for the world to show and play.
// Each event that changes the board carries the board `after` it.
import { COLS, ROWS, SHAPES, POOLS, KILN, HEAT, ASH_EVERY, ASH_GAPS, ASH_MIN, SET_MIN, SET_PTS, STREAK_PTS, GOLD_TILE, GOLD, linePts } from './data.js';

export function rng(seed) {
  let a = seed >>> 0;
  return () => { a = (a + 0x6d2b79f5) >>> 0; let t = a; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
}

// ---------- shapes ----------
function norm(cells) {
  const r0 = Math.min(...cells.map((c) => c[0])), c0 = Math.min(...cells.map((c) => c[1]));
  const out = cells.map(([r, c]) => [r - r0, c - c0]).sort((a, b) => a[0] - b[0] || a[1] - b[1]);
  return { cells: out, w: Math.max(...out.map((c) => c[1])) + 1, h: Math.max(...out.map((c) => c[0])) + 1 };
}
const TURNS = {};
// a shape's distinct quarter turns, clockwise
export function turns(id) {
  if (TURNS[id]) return TURNS[id];
  const list = [], seen = new Set();
  let cur = norm(SHAPES[id]);
  for (let i = 0; i < 4; i++) {
    const key = cur.cells.join('|');
    if (!seen.has(key)) { seen.add(key); list.push(cur); }
    cur = norm(cur.cells.map(([r, c]) => [c, cur.h - 1 - r]));
  }
  return (TURNS[id] = list);
}
export const shapeOf = (p) => turns(p.id)[p.rot % turns(p.id).length];

// ---------- the board ----------
const emptyRow = () => new Array(COLS).fill('');
export const copyBoard = (b) => b.map((r) => r.slice());
const full = (row) => row.every((c) => c);
export const tilesIn = (row) => row.filter((c) => c).length;
export function stackTop(b) { for (let r = 0; r < ROWS; r++) if (b[r].some((c) => c)) return r; return ROWS; }

// Where a shape dropped down column `col` comes to rest: the row offset of
// its top, or -1 if it would stick out of the top (or the board's sides).
export function landing(b, shape, col) {
  if (col < 0 || col + shape.w > COLS) return -1;
  let y = ROWS - shape.h;
  for (const [r, c] of shape.cells) {
    let top = ROWS;
    for (let rr = 0; rr < ROWS; rr++) if (b[rr][col + c]) { top = rr; break; }
    // the lowest cell of the shape in this column decides
    const low = Math.max(...shape.cells.filter((q) => q[1] === c).map((q) => q[0]));
    if (r === low) y = Math.min(y, top - 1 - low);
  }
  return y;
}
export const fits = (b, shape, col) => landing(b, shape, col) >= 0;
// every place a tray piece could go: [{slot, rot, col, y}]
export function moves(F) {
  const out = [];
  F.tray.forEach((p, slot) => {
    if (!p) return;
    turns(p.id).forEach((sh, rot) => { for (let col = 0; col + sh.w <= COLS; col++) { const y = landing(F.board, sh, col); if (y >= 0) out.push({ slot, rot, col, y }); } });
  });
  return out;
}

// ---------- a firing ----------
// seed: for the bag, glazes and ash. kiln: a KILN id.
export function newFiring({ seed = 1, kiln = 'terracotta' } = {}) {
  const K = KILN[kiln] || KILN.terracotta;
  const F = {
    rand: rng(seed), kiln: K.id, K, board: Array.from({ length: ROWS }, emptyRow), bag: [], tray: [null, null, null],
    score: 0, rows: 0, heat: 0, streak: 0, gold: GOLD.start, flakes: 0, drops: 0,
    ashOn: K.ashFrom === 0, ashIn: K.ashFrom === 0 ? ASH_EVERY[0] : 0,
    over: false, why: null, fired: [],
    stats: { drops: 0, rows: 0, sets: 0, streak: 0, multi: 0, golds: 0, ash: 0, tiles: 0 },
  };
  for (let i = 0; i < 3; i++) F.tray[i] = deal(F);
  return F;
}
function deal(F) {
  if (!F.bag.length) {
    F.bag = POOLS[F.K.pool].slice();
    for (let i = F.bag.length - 1; i > 0; i--) { const j = Math.floor(F.rand() * (i + 1)); [F.bag[i], F.bag[j]] = [F.bag[j], F.bag[i]]; }
  }
  const id = F.bag.pop(), gl = F.K.glazes;
  return { id, rot: Math.floor(F.rand() * turns(id).length), glaze: gl[Math.floor(F.rand() * gl.length)] };
}

export function rotate(F, slot) {
  const p = F.tray[slot]; if (!p || F.over) return false;
  if (turns(p.id).length < 2) return false;
  p.rot = (p.rot + 1) % turns(p.id).length; return true;
}

// Rows of one glaze: a fired row with SET_MIN or more tiles of a glaze.
export function setGlaze(row) {
  const n = {}; for (const g of row) if (g && g !== 'k' && g !== 'g') n[g] = (n[g] || 0) + 1;
  for (const g in n) if (n[g] >= SET_MIN) return g;
  return null;
}
const heatMult = (F) => HEAT[F.heat].mult * F.K.mult;
// drops between ash rows now: shorter with heat, and at Blaze shorter still
// for every `heatEvery` rows past it
const pastBlaze = (F) => Math.max(0, Math.floor(F.rows / F.K.heatEvery) - (HEAT.length - 1));
export function ashEvery(F) { return Math.max(ASH_MIN, ASH_EVERY[F.heat] - pastBlaze(F)); }
export const ashGaps = (F) => (pastBlaze(F) >= 2 ? 3 : ASH_GAPS[F.heat]);

// Fire every full row: score them, keep them for the Courtyard, drop the rows
// above. `streak` is the streak this fire belongs to (0 for a mend).
function fireRows(F, ev, streak, gold) {
  const rows = []; for (let r = 0; r < ROWS; r++) if (full(F.board[r])) rows.push(r);
  if (!rows.length) return 0;
  const strings = rows.map((r) => F.board[r].join('')), sets = strings.map((s) => setGlaze(s.split('')));
  const m = heatMult(F), nSets = sets.filter(Boolean).length;
  let pts = linePts(rows.length) * m + nSets * SET_PTS * m + gold * GOLD_TILE * m;
  if (streak > 1) pts += STREAK_PTS * (streak - 1) * m;
  pts = Math.round(pts);
  F.score += pts; F.rows += rows.length; F.fired.push(...strings);
  F.stats.rows += rows.length; F.stats.sets += nSets; if (rows.length > 1) F.stats.multi++;
  const keep = F.board.filter((_, r) => !rows.includes(r));
  F.board = [...rows.map(emptyRow), ...keep];
  ev.push({ type: 'fire', rows, strings, sets, pts, streak, gold, after: copyBoard(F.board) });
  // gold flakes
  F.flakes += rows.length;
  while (F.flakes >= GOLD.flakes) { F.flakes -= GOLD.flakes; if (F.gold < GOLD.max) { F.gold++; ev.push({ type: 'gold', gold: F.gold }); } }
  // heat
  const want = Math.min(HEAT.length - 1, Math.floor(F.rows / F.K.heatEvery));
  if (want > F.heat) {
    F.heat = want; ev.push({ type: 'heat', heat: F.heat });
    if (!F.ashOn && F.heat >= F.K.ashFrom) { F.ashOn = true; F.ashIn = ashEvery(F); ev.push({ type: 'ashOn', ashIn: F.ashIn }); }
  }
  return rows.length;
}

// Drop tray piece `slot` down column `col` (in its current turn, or `rot`).
export function drop(F, slot, col, rot) {
  const p = F.tray[slot]; if (!p || F.over) return null;
  if (rot != null) p.rot = rot % turns(p.id).length;
  const sh = shapeOf(p), y = landing(F.board, sh, col);
  if (y < 0) return null;
  const ev = [], cells = sh.cells.map(([r, c]) => [y + r, col + c]);
  for (const [r, c] of cells) F.board[r][c] = p.glaze;
  F.drops++; F.stats.drops++; F.stats.tiles += cells.length;
  F.score += cells.length;
  ev.push({ type: 'land', cells, glaze: p.glaze, slot, id: p.id, rot: p.rot, col, y, after: copyBoard(F.board) });
  F.tray[slot] = deal(F);
  const n = fireRows(F, ev, F.streak + 1, 0);
  if (n) { F.streak++; F.stats.streak = Math.max(F.stats.streak, F.streak); } else F.streak = 0;
  // ash rises
  if (F.ashOn && !F.over) {
    F.ashIn--;
    if (F.ashIn <= 0) { riseAsh(F, ev); F.ashIn = ashEvery(F); }
  }
  if (!F.over) checkStuck(F, ev);
  return ev;
}

function riseAsh(F, ev) {
  const gaps = new Set();
  while (gaps.size < ashGaps(F)) gaps.add(Math.floor(F.rand() * COLS));
  const row = Array.from({ length: COLS }, (_, c) => (gaps.has(c) ? '' : 'k'));
  const spilled = F.board[0].some((c) => c);
  F.board = [...F.board.slice(1), row];
  F.stats.ash++;
  ev.push({ type: 'ash', gaps: [...gaps], spilled, after: copyBoard(F.board) });
  if (spilled) end(F, ev, 'overflow');
}

// A row a gold seam can mend: enough tiles, a few gaps.
export function canMend(F, r) {
  if (F.over || F.gold < 1 || r < 0 || r >= ROWS) return false;
  const n = tilesIn(F.board[r]);
  return n >= GOLD.minTiles && COLS - n <= GOLD.maxGaps && n < COLS;
}
export const mendable = (F) => { const out = []; for (let r = 0; r < ROWS; r++) if (canMend(F, r)) out.push(r); return out; };
export function mend(F, r) {
  if (!canMend(F, r)) return null;
  const ev = [], gaps = [];
  F.board[r].forEach((c, i) => { if (!c) { gaps.push(i); F.board[r][i] = 'g'; } });
  F.gold--; F.stats.golds++;
  ev.push({ type: 'mend', row: r, gaps, gold: F.gold, after: copyBoard(F.board) });
  fireRows(F, ev, 0, gaps.length);
  if (!F.over) checkStuck(F, ev);
  return ev;
}

// The firing ends when no tray piece fits anywhere and no gold seam can help.
function checkStuck(F, ev) {
  if (moves(F).length) return;
  if (mendable(F).length) { ev.push({ type: 'stuck', mend: true }); return; }
  end(F, ev, 'stuck');
}
function end(F, ev, why) { F.over = true; F.why = why; ev.push({ type: 'end', why }); }
// leave the firing early (from the pause card): it still counts
export function quench(F) { if (F.over) return []; const ev = []; end(F, ev, 'quench'); return ev; }
