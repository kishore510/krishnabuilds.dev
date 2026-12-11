// The rules of a festival night, pure (no DOM), tested by
// scripts/brick-breaker.test.mjs. Fixed 1/120 s step. `newRun({seed, H})`,
// then `setBoard(r, x)`, `launch(r)` and `step(r)`; read and clear
// `r.events`. After a wall is cleared (`r.state === 'clear'`) the page shows
// a stall or a banner and calls `nextWall(r)`.
import {
  W, DT, HUD_H, FRAME, COLS, GAP, BW, BH, WALL_TOP, BOARD_FROM_BOTTOM, EMBER, BOARD, CRATES, FUSE_DELAY, BLAST_PTS,
  HEAT, LAST, heatLevel, HEAT_MULT, GIFT, GIFTS, GIFT_IDS, CANDLE, LIVES, MAX_LIVES, CHARMS, CHARM, PTS, WALLS, townOf, encoreOf,
} from './data.js';

export const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
export function rng(seed) {
  let a = seed >>> 0 || 1;
  return () => { a = (a + 0x6d2b79f5) >>> 0; let t = a; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
}
const PITCH_X = BW + GAP, PITCH_Y = BH + GAP;
export const cellX = (c) => FRAME + c * PITCH_X;
export const cellY = (row) => WALL_TOP + row * PITCH_Y;

export function newRun(o = {}) {
  const H = o.H || 640;
  const r = {
    seed: o.seed || 1, rand: rng(o.seed || 1), H, encore: !!o.encore,
    wall: o.wall !== undefined ? o.wall : o.encore ? WALLS.length : 0, end: (o.encore ? 2 : 1) * WALLS.length, won: false, lives: LIVES, score: 0, charms: { ...(o.charms || {}) },
    heat: 0, t: 0, wt: 0, rally: 0, speed: 0,
    board: { x: W / 2, tx: W / 2, w: BOARD.w, y: H - BOARD_FROM_BOTTOM },
    embers: [], grid: [], left: 0, gifts: [], sparks: [], blasts: [],
    powers: { wide: 0, slow: 0, candle: 0, catch: 0 }, candleT: 0,
    events: [], state: 'serve', over: false, lost: 0, netUsed: false, sinceBreak: 0, sparkN: 0,
    stats: { bricks: 0, gifts: 0, bestChain: 0, maxHeat: 0, walls: 0, flawless: 0, blazeT: 0, iron: 0 },
    feats: {},
  };
  startWall(r);
  return r;
}
const ev = (r, type, o) => r.events.push({ type, ...o });
export const mult = (r) => HEAT_MULT[heatLevel(r.heat)];
export const boardW = (r) => BOARD.w + 12 * (r.charms.long || 0) + (r.powers.wide > 0 ? BOARD.wide : 0);
export const speedOf = (r) => Math.min(EMBER.cap, r.speed + r.rally);
const linger = (r) => 1 + 0.5 * (r.charms.linger || 0);

// a wall's layout: mirrored on odd encores, with paper toughened to twine in a pattern
export function layout(i) {
  const w = WALLS[i % WALLS.length], enc = encoreOf(i);
  return w.rows.map((row, ri) => {
    let s = enc % 2 ? row.split('').reverse().join('') : row;
    if (enc > 0) s = s.split('').map((ch, c) => (ch === 'p' && (c + ri) % 3 === 0 ? 'd' : ch)).join('');
    return s;
  });
}
export function startWall(r) {
  const rows = layout(r.wall);
  r.grid = []; r.left = 0;
  rows.forEach((row, ri) => {
    const line = [];
    for (let c = 0; c < COLS; c++) {
      const C = CRATES[row[c]];
      if (!C) { line.push(null); continue; }
      line.push({ c, row: ri, x: cellX(c), y: cellY(ri), w: BW, h: BH, k: row[c], hp: C.hp, max: C.hp, hitT: 0 });
      if (!C.iron) r.left++;
    }
    r.grid.push(line);
  });
  r.speed = Math.min(EMBER.wallCap, EMBER.speed0 + EMBER.perWall * r.wall);
  r.rally = 0; r.wt = 0; r.lost = 0; r.wick = 0; r.netUsed = false; r.heat = 0;
  r.gifts = []; r.sparks = []; r.blasts = [];
  r.powers = { wide: 0, slow: 0, candle: 0, catch: 0 };
  r.board.y = r.H - BOARD_FROM_BOTTOM;
  serve(r);
  ev(r, 'wall', { i: r.wall, town: townOf(r.wall), name: WALLS[r.wall % WALLS.length].name, encore: encoreOf(r.wall) });
}
function serve(r) {
  r.embers = [{ x: r.board.x, y: r.board.y - EMBER.r, vx: 0, vy: 0, held: true, off: 0, heldT: 0, serve: true }];
  r.state = 'serve'; r.sinceBreak = 0;
}
export function setBoard(r, x) { r.board.tx = x; }
// let go of every held ember: a served one leans the way it sits on the board
export function launch(r) {
  let any = false;
  for (const e of r.embers) if (e.held) { release(r, e); any = true; }
  if (any) { r.state = 'play'; ev(r, 'launch', {}); }
  return any;
}
function release(r, e) {
  const half = r.board.w / 2, rel = clamp(e.off / half, -1, 1);
  let a = rel * EMBER.maxBounce * 0.8;
  if (e.serve && Math.abs(rel) < 0.05) a = (r.rand() < 0.5 ? -1 : 1) * (0.12 + r.rand() * 0.2);
  const s = speedOf(r);
  e.vx = Math.sin(a) * s; e.vy = -Math.cos(a) * s; e.held = false; e.serve = false;
  e.y = r.board.y - EMBER.r - 0.5;
}
function fixAngle(e, wander, rand) {
  const s = Math.hypot(e.vx, e.vy) || 1;
  if (wander) { const a = Math.atan2(e.vy, e.vx) + (rand() - 0.5) * 0.25; e.vx = Math.cos(a) * s; e.vy = Math.sin(a) * s; }
  const min = s * Math.sin(EMBER.minAngle);
  if (Math.abs(e.vy) < min) { const sy = e.vy < 0 ? -1 : e.vy > 0 ? 1 : -1, sx = e.vx < 0 ? -1 : 1; e.vy = sy * min; e.vx = sx * Math.sqrt(s * s - min * min); }
}

// ---------- crates ----------
function cellsNear(x, y, rad) {
  const c0 = Math.max(0, Math.floor((x - rad - FRAME) / PITCH_X)), c1 = Math.min(COLS - 1, Math.floor((x + rad - FRAME) / PITCH_X));
  const r0 = Math.max(0, Math.floor((y - rad - WALL_TOP) / PITCH_Y)), r1 = Math.floor((y + rad - WALL_TOP) / PITCH_Y);
  return { c0, c1, r0, r1 };
}
function setHeat(r, h) {
  const prev = heatLevel(r.heat);
  r.heat = clamp(h, 0, HEAT.max); r.stats.maxHeat = Math.max(r.stats.maxHeat, Math.floor(r.heat));
  const now = heatLevel(r.heat);
  if (now !== prev) ev(r, 'heat', { level: now, prev });
}
function damage(r, b, n, cause, chain) {
  const C = CRATES[b.k];
  if (C.iron && cause !== 'blast') { b.hitT = 0.12; ev(r, 'clank', { x: b.x + b.w / 2, y: b.y + b.h / 2 }); return; }
  b.hp -= n; b.hitT = 0.15;
  if (b.hp <= 0) breakCrate(r, b, cause, chain);
  else ev(r, 'hit', { x: b.x + b.w / 2, y: b.y + b.h / 2, k: b.k, hp: b.hp });
}
function breakCrate(r, b, cause, chain) {
  const C = CRATES[b.k];
  r.grid[b.row][b.c] = null;
  if (!C.iron) r.left--; else r.stats.iron++;
  setHeat(r, r.heat + (cause === 'blast' ? BLAST_PTS : 1));
  const pts = (C.iron ? PTS.ironBlast : C.pts) * mult(r);
  r.score += pts; r.stats.bricks++; r.sinceBreak = 0;
  ev(r, 'break', { x: b.x + b.w / 2, y: b.y + b.h / 2, k: b.k, row: b.row, c: b.c, pts, cause, mult: mult(r) });
  const luck = 1 + (r.charms.lucky || 0);
  if (C.gift || (!C.iron && r.rand() < GIFT.chance * luck)) dropGift(r, b.x + b.w / 2, b.y + b.h / 2);
  if (C.fuse) {
    const ch = chain || { n: 0 };
    ch.n++; r.stats.bestChain = Math.max(r.stats.bestChain, ch.n);
    if (ch.n >= 6) r.feats.chain = true;
    r.blasts.push({ c: b.c, row: b.row, x: b.x + b.w / 2, y: b.y + b.h / 2, at: r.t + FUSE_DELAY, chain: ch });
    ev(r, 'fuse', { x: b.x + b.w / 2, y: b.y + b.h / 2, n: ch.n });
  }
  if (r.charms.sparkler && cause !== 'spark') { r.sparkN++; if (r.sparkN % 12 === 0) burstCandle(r, 6); }
}
// the wick's end: each last crate goes up with no points but its own
function breakCrateLate(r, b) { const h = r.heat; breakCrate(r, b, 'wick'); r.heat = h; }
function blast(r, bl) {
  const reach = r.charms.star ? [[1, 0], [-1, 0], [0, 1], [0, -1], [1, 1], [1, -1], [-1, 1], [-1, -1]] : [[1, 0], [-1, 0], [0, 1], [0, -1]];
  ev(r, 'blast', { x: bl.x, y: bl.y, n: bl.chain.n });
  for (const [dc, dr] of reach) {
    const row = r.grid[bl.row + dr], b = row && row[bl.c + dc];
    if (!b) continue;
    if (CRATES[b.k].fuse) breakCrate(r, b, 'blast', bl.chain);
    else damage(r, b, 1, 'blast', bl.chain);
  }
}

// ---------- gifts ----------
function dropGift(r, x, y) {
  const pool = GIFT_IDS.filter((k) => k !== 'life' || r.lives < MAX_LIVES);
  let tot = 0; pool.forEach((k) => (tot += GIFTS[k].n));
  let p = r.rand() * tot, kind = pool[0];
  for (const k of pool) { p -= GIFTS[k].n; if (p <= 0) { kind = k; break; } }
  r.gifts.push({ kind, x, y, vy: GIFT.vy, t: 0 });
  ev(r, 'drop', { kind, x, y });
}
export function applyGift(r, kind) {
  const G = GIFTS[kind];
  if (kind === 'wide') r.powers.wide = G.t * linger(r);
  else if (kind === 'slow') r.powers.slow = G.t * linger(r);
  else if (kind === 'candle') { r.powers.candle = G.t * linger(r); r.candleT = 0; }
  else if (kind === 'catch') r.powers.catch = Math.round(G.uses * linger(r));
  else if (kind === 'life') r.lives = Math.min(MAX_LIVES, r.lives + 1);
  else if (kind === 'twin') {
    const free = r.embers.filter((e) => !e.held);
    if (!free.length) { launch(r); free.push(...r.embers); }
    const born = [];
    for (const e of free) for (const da of [-0.38, 0.38]) {
      if (r.embers.length + born.length >= EMBER.maxEmbers) break;
      const a = Math.atan2(e.vy, e.vx) + da, s = Math.hypot(e.vx, e.vy) || speedOf(r);
      const n = { x: e.x, y: e.y, vx: Math.cos(a) * s, vy: Math.sin(a) * s, held: false, off: 0, heldT: 0 };
      fixAngle(n); born.push(n);
    }
    r.embers.push(...born);
  }
  r.score += PTS.gift; r.stats.gifts++;
  ev(r, 'gift', { kind, x: r.board.x, y: r.board.y });
}
function burstCandle(r, n) {
  for (let i = 0; i < n; i++) r.sparks.push({ x: r.board.x + (i - (n - 1) / 2) * (r.board.w / n), y: r.board.y - 4, vx: (i - (n - 1) / 2) * 30 });
  ev(r, 'candle', { x: r.board.x, y: r.board.y, burst: true });
}

// ---------- the step ----------
export function step(r) {
  if (r.over || r.state === 'clear') return;
  r.t += DT; r.wt += DT; r.sinceBreak += DT;
  const B = r.board;
  // the board slides to where the thumb says, fast but not instantly
  const want = boardW(r);
  B.w += clamp(want - B.w, -160 * DT, 160 * DT);
  const tx = clamp(B.tx, FRAME + B.w / 2, W - FRAME - B.w / 2), d = tx - B.x;
  B.x += clamp(d, -BOARD.maxV * DT, BOARD.maxV * DT);
  B.x = clamp(B.x, FRAME + B.w / 2, W - FRAME - B.w / 2);
  for (const k of ['wide', 'slow', 'candle']) if (r.powers[k] > 0) { r.powers[k] -= DT; if (r.powers[k] <= 0) { r.powers[k] = 0; ev(r, 'powerEnd', { kind: k }); } }
  if (heatLevel(r.heat) === 2) r.stats.blazeT += DT;
  // the roman candle
  if (r.powers.candle > 0 && r.state === 'play') {
    r.candleT -= DT;
    if (r.candleT <= 0) { r.candleT = CANDLE.every; for (const s of [-1, 1]) r.sparks.push({ x: B.x + s * (B.w / 2 - 6), y: B.y - 4, vx: 0 }); ev(r, 'candle', { x: B.x, y: B.y }); }
  }
  // embers
  const f = r.powers.slow > 0 ? GIFTS.slow.f : 1, R = EMBER.r;
  for (let i = r.embers.length - 1; i >= 0; i--) {
    const e = r.embers[i];
    if (e.held) {
      e.x = clamp(B.x + e.off, FRAME + R, W - FRAME - R); e.y = B.y - R; e.heldT += DT;
      if (!e.serve && e.heldT > BOARD.catchHold) { release(r, e); ev(r, 'launch', {}); }
      continue;
    }
    e.x += e.vx * DT * f; e.y += e.vy * DT * f;
    const wander = r.sinceBreak > EMBER.stale;
    if (e.x < FRAME + R) { e.x = FRAME + R; e.vx = Math.abs(e.vx); fixAngle(e, wander, r.rand); ev(r, 'rail', { x: e.x, y: e.y }); }
    else if (e.x > W - FRAME - R) { e.x = W - FRAME - R; e.vx = -Math.abs(e.vx); fixAngle(e, wander, r.rand); ev(r, 'rail', { x: e.x, y: e.y }); }
    if (e.y < HUD_H + R) { e.y = HUD_H + R; e.vy = Math.abs(e.vy); fixAngle(e, wander, r.rand); ev(r, 'rail', { x: e.x, y: e.y, top: true }); }
    // the board
    if (e.vy > 0 && e.y + R >= B.y && e.y - R <= B.y + BOARD.h && e.x >= B.x - B.w / 2 - R && e.x <= B.x + B.w / 2 + R) {
      r.rally = Math.min(EMBER.rally, r.rally + EMBER.perHit);
      const rel = clamp((e.x - B.x) / (B.w / 2 + R * 0.5), -1, 1), a = rel * EMBER.maxBounce, s = speedOf(r);
      e.vx = Math.sin(a) * s; e.vy = -Math.cos(a) * s; e.y = B.y - R;
      setHeat(r, r.heat * (r.charms.hands ? HEAT.keepHands : HEAT.keep));
      r.sinceBreak = 0;
      if (r.powers.catch > 0) { r.powers.catch--; e.held = true; e.off = e.x - B.x; e.heldT = 0; ev(r, 'stick', { x: e.x, y: e.y, left: r.powers.catch }); }
      ev(r, 'board', { x: e.x, y: e.y, rel, edge: Math.abs(rel) > 0.75 });
      continue;
    }
    // crates
    hitCrates(r, e);
    if (e.y - R > r.H) {
      if (r.charms.net && !r.netUsed && e.vy > 0) { r.netUsed = true; e.y = r.H - R; e.vy = -Math.abs(e.vy); ev(r, 'net', { x: e.x }); continue; }
      r.embers.splice(i, 1); ev(r, 'fall', { x: e.x, left: r.embers.length });
    }
  }
  // sparks from the candle
  for (let i = r.sparks.length - 1; i >= 0; i--) {
    const s = r.sparks[i]; s.y -= CANDLE.v * DT; s.x += s.vx * DT;
    let hit = s.y < HUD_H;
    if (!hit) {
      const { c0, c1, r0, r1 } = cellsNear(s.x, s.y, 1);
      for (let rr = r0; rr <= r1 && !hit; rr++) for (let c = c0; c <= c1 && !hit; c++) {
        const b = r.grid[rr] && r.grid[rr][c];
        if (b && s.x >= b.x && s.x <= b.x + b.w && s.y >= b.y && s.y <= b.y + b.h) { damage(r, b, 1, 'spark'); hit = true; }
      }
    }
    if (hit) r.sparks.splice(i, 1);
  }
  // fuse blasts
  for (let i = r.blasts.length - 1; i >= 0; i--) if (r.blasts[i].at <= r.t) { const bl = r.blasts.splice(i, 1)[0]; blast(r, bl); }
  // gifts
  for (let i = r.gifts.length - 1; i >= 0; i--) {
    const g = r.gifts[i]; g.y += g.vy * DT; g.t += DT;
    if (r.charms.magnet) g.x += clamp(B.x - g.x, -70 * DT, 70 * DT);
    if (g.y + GIFT.h / 2 >= B.y && g.y - GIFT.h / 2 <= B.y + BOARD.h && Math.abs(g.x - B.x) <= B.w / 2 + GIFT.w / 2) { r.gifts.splice(i, 1); applyGift(r, g.kind); continue; }
    if (g.y - GIFT.h > r.H) { r.gifts.splice(i, 1); ev(r, 'miss', { kind: g.kind }); }
  }
  // the wick for the last few crates
  if (r.left > 0 && r.left <= LAST.n && r.state === 'play') {
    if (!r.wick) ev(r, 'wick', {});
    r.wick += DT;
    if (r.wick >= LAST.t) {
      ev(r, 'wickEnd', {});
      for (const row of r.grid) for (const b of row) if (b && !CRATES[b.k].iron) { breakCrateLate(r, b); }
    }
  }
  if (r.left <= 0 && !r.blasts.length) { clearWall(r); return; }
  if (!r.embers.length) loseEmber(r);
}
function hitCrates(r, e) {
  const R = EMBER.r, { c0, c1, r0, r1 } = cellsNear(e.x, e.y, R);
  let best = null, bestD = 1e9, bdx = 0, bdy = 0;
  const pierce = heatLevel(r.heat) === 2;
  for (let rr = r0; rr <= r1; rr++) {
    const row = r.grid[rr]; if (!row) continue;
    for (let c = c0; c <= c1; c++) {
      const b = row[c]; if (!b) continue;
      const cx = clamp(e.x, b.x, b.x + b.w), cy = clamp(e.y, b.y, b.y + b.h), dx = e.x - cx, dy = e.y - cy, d2 = dx * dx + dy * dy;
      if (d2 >= R * R) continue;
      if (pierce && b.hp === 1 && !CRATES[b.k].iron) { r.stats.pierced = (r.stats.pierced || 0) + 1; breakCrate(r, b, 'ember'); continue; }
      if (d2 < bestD) { bestD = d2; best = b; bdx = dx; bdy = dy; }
    }
  }
  if (!best) return;
  const b = best, ox = R - Math.abs(bdx), oy = R - Math.abs(bdy);
  const inside = bdx === 0 && bdy === 0;
  if (!inside && ox < oy) { e.vx = e.x < b.x + b.w / 2 ? -Math.abs(e.vx) : Math.abs(e.vx); e.x += (e.x < b.x + b.w / 2 ? -1 : 1) * ox; }
  else { e.vy = e.y < b.y + b.h / 2 ? -Math.abs(e.vy) : Math.abs(e.vy); e.y += (e.y < b.y + b.h / 2 ? -1 : 1) * (inside ? R : oy); }
  fixAngle(e, false, r.rand);
  damage(r, b, r.charms.heavy ? 2 : 1, 'ember');
}
function loseEmber(r) {
  r.lives--; r.lost++; r.rally = 0; setHeat(r, 0);
  r.powers = { wide: 0, slow: 0, candle: 0, catch: 0 }; r.gifts = []; r.sparks = [];
  if (r.lives <= 0) { r.over = true; r.state = 'over'; ev(r, 'lost', { lives: 0 }); ev(r, 'end', {}); return; }
  ev(r, 'lost', { lives: r.lives });
  serve(r);
}
function clearWall(r) {
  r.state = 'clear';
  const flawless = r.lost === 0, bonus = PTS.wall + PTS.perWall * r.wall + (flawless ? PTS.flawless : 0);
  r.score += bonus; r.stats.walls++;
  if (flawless) { r.stats.flawless++; r.feats.flawless = true; }
  if (r.wall + 1 >= 5) r.feats.lane = true;
  const x = r.embers.length ? r.embers[0].x : W / 2, y = r.embers.length ? r.embers[0].y : r.H / 2;
  r.embers = []; r.gifts = []; r.sparks = [];
  const last = r.wall + 1 >= r.end;
  ev(r, 'clear', { bonus, flawless, i: r.wall, stall: !last && stallAfter(r.wall), last, x, y });
}
export const stallAfter = (i) => (i + 1) % 2 === 0;
// the night goes on, or (after its last wall) ends in a win
export function nextWall(r) {
  if (r.state !== 'clear') return;
  if (r.wall + 1 >= r.end) { r.over = true; r.won = true; r.state = 'over'; if (!r.encore) r.feats.night = true; ev(r, 'end', { won: true }); return; }
  r.wall++; startWall(r);
}

// ---------- charms ----------
export function charmsOffered(r, unlocked) {
  const ok = CHARMS.filter((c) => (!c.feat || unlocked[c.id]) && (r.charms[c.id] || 0) < c.max && (c.id !== 'spare' || r.lives < MAX_LIVES));
  const pool = ok.slice(), out = [];
  while (out.length < 3 && pool.length) out.push(pool.splice(Math.floor(r.rand() * pool.length), 1)[0].id);
  return out;
}
export function pickCharm(r, id) {
  const C = CHARM[id]; if (!C || (r.charms[id] || 0) >= C.max) return false;
  r.charms[id] = (r.charms[id] || 0) + 1;
  if (id === 'spare') r.lives = Math.min(MAX_LIVES, r.lives + 1);
  ev(r, 'charm', { id });
  return true;
}
export function cratesLeft(r) { let n = 0; for (const row of r.grid) for (const b of row) if (b && !CRATES[b.k].iron) n++; return n; }
