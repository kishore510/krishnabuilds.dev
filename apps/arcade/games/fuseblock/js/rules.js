// The rules of a descent, pure (no DOM): Pip's running and turning, charges
// and blasts, rubble, gear, ore, boulders that roll, the critters and their
// tells, the four bosses, the trapped crew, lamps, the lift and the Deep.
// Fixed step (DT). newRun(opts), then each step setInput / place / detonate
// and step(r); read and clear r.events.
import {
  COLS, ROWS, DT, PIP, LAMPS, CHARGE, BOULDER, GEAR, GEAR_IDS, GEAR_WEIGHT, GEAR_SAFE, GEAR_N, ORE_CHANCE,
  CRITTERS, SKITTER, FIZZ, MULTI, CRUSH_X, BOSSES, BOSS_HIT_T, CHAMBERS, SEAMS, DEEP, DEEP_SHAPES, DEEP_NAMES, CREW_BY,
} from './data.js';

export const ROCK = 1, RUBBLE = 2, FLOOR = 0;
export const idx = (c, r) => r * COLS + c;
export const inside = (c, r) => c >= 0 && r >= 0 && c < COLS && r < ROWS;
const inner = (c, r) => c >= 1 && r >= 1 && c < COLS - 1 && r < ROWS - 1;
const DIRS = [[1, 0], [-1, 0], [0, 1], [0, -1]];
const sign = (v) => (v > 0 ? 1 : v < 0 ? -1 : 0);

export function rng(seed) {
  let a = seed >>> 0 || 1;
  return () => { a = (a + 0x6d2b79f5) >>> 0; let t = a; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
}
const pick = (r, arr) => arr[Math.floor(r.rand() * arr.length)];
const ev = (r, type, o) => r.events.push(Object.assign({ type }, o));

// ---------- chambers ----------
export const BOSS_AT = CHAMBERS.map((c, i) => (c.boss ? i : -1)).filter((i) => i >= 0);
export const seamOf = (i) => (i < CHAMBERS.length ? CHAMBERS[i].seam : -1);
export const chamberName = (i) => (i < CHAMBERS.length ? CHAMBERS[i].name : DEEP_NAMES[(i - CHAMBERS.length) % DEEP_NAMES.length]);
export const startChamber = (seam) => CHAMBERS.findIndex((c) => c.seam === seam);

// the map of chamber i: the hand-made ones, then the Deep from its seed
export function chamberMap(i, seed) {
  if (i < CHAMBERS.length) return CHAMBERS[i].map;
  const d = i - CHAMBERS.length, R = { rand: rng((seed ^ Math.imul(d + 1, 0x9e3779b1)) >>> 0) };
  const shape = DEEP_SHAPES[d % DEEP_SHAPES.length];
  const g = [];
  for (let y = 0; y < ROWS; y++) {
    if (y === 0 || y === ROWS - 1) { g.push('#'.repeat(COLS).split('')); continue; }
    const row = ('#' + shape[(y - 1) % shape.length] + '#').split('');
    g.push(row);
  }
  g[1][1] = 'P'; g[1][2] = '.'; g[2][1] = '.';
  const open = [];
  for (let y = 1; y < ROWS - 1; y++) for (let x = 1; x < COLS - 1; x++) if (g[y][x] === '.' && x + y > 4) open.push([x, y]);
  const take = (test) => { for (let k = 0; k < 200; k++) { const j = Math.floor(R.rand() * open.length), p = open[j]; if (p && g[p[1]][p[0]] === '.' && test(p)) { return p; } } return null; };
  const far = (n) => (p) => p[0] + p[1] - 2 >= n;
  const L = take(far(9)); if (L) g[L[1]][L[0]] = 'L'; else g[ROWS - 2][COLS - 2] = 'L';
  const nb = 2 + Math.floor(R.rand() * 2);
  // a boulder may not cut any part of the chamber off from Pip
  const whole = () => {
    let all = 0; for (const row of g) for (const ch of row) if (ch !== '#' && ch !== 'o') all++;
    const seen = new Set(['1,1']), q = [[1, 1]];
    while (q.length) { const [x, y] = q.pop(); for (const [dx, dy] of DIRS) { const nx = x + dx, ny = y + dy, k = nx + ',' + ny; if (!seen.has(k) && g[ny][nx] !== '#' && g[ny][nx] !== 'o') { seen.add(k); q.push([nx, ny]); } } }
    return seen.size === all;
  };
  for (let k = 0; k < nb; k++) { const p = take(far(4)); if (p) { g[p[1]][p[0]] = 'o'; if (!whole()) g[p[1]][p[0]] = '.'; } }
  const kinds = 'gsbmf', n = Math.min(7, 5 + Math.floor(d / 3));
  for (let k = 0; k < n; k++) { const p = take(far(7)); if (p) g[p[1]][p[0]] = kinds[Math.floor(R.rand() * (d < 2 ? 3 : 5))]; }
  for (const [x, y] of open) if (g[y][x] === '.' && R.rand() < 0.5) g[y][x] = '+';
  return g.map((row) => row.join(''));
}

// ---------- a new descent ----------
export function newRun(o) {
  o = o || {};
  const seed = (o.seed >>> 0) || 1;
  const start = Math.max(0, Math.min(SEAMS.length - 1, o.seam | 0));
  const kit = (o.kit || []).filter((k) => CREW_BY[k]);
  const r = {
    seed, rand: rng(seed), kit, has: Object.fromEntries(kit.map((k) => [k, true])),
    rescued: new Set(o.rescued || []), newCrew: [], startSeam: start,
    chamber: startChamber(start), lives: LAMPS, maxLives: LAMPS, score: 0, heat: 0, t: 0,
    gear: { charge: 1 + start, range: 2 + start, boots: start >= 2 ? 1 : 0, shove: 0, plunger: 0, hat: 0 },
    stats: { kills: 0, crushed: 0, gear: 0, ore: 0, crew: 0, chambers: 0, bosses: 0, bestMulti: 1 },
    won: false, over: false, events: [], input: { x: 0, y: 0 }, nextId: 1,
  };
  if (r.has.bea) r.gear.range++;
  if (r.has.tam) r.gear.charge++;
  if (r.has.cogs) r.gear.plunger = 1;
  if (r.has.wren) r.gear.boots = Math.min(GEAR.boots.max, r.gear.boots + 1);
  if (r.has.nell) r.gear.shove = 1;
  if (r.has.fen) { r.lives++; r.maxLives++; }
  for (const k of GEAR_IDS) r.gear[k] = Math.min(GEAR[k].max, r.gear[k]);
  loadChamber(r, r.chamber);
  return r;
}

export function loadChamber(r, i) {
  const map = chamberMap(i, r.seed), def = CHAMBERS[i];
  r.chamber = i; r.seam = seamOf(i); r.deep = i >= CHAMBERS.length;
  r.grid = new Uint8Array(COLS * ROWS); r.flame = new Float32Array(COLS * ROWS); r.flameBy = new Int32Array(COLS * ROWS);
  r.hidden = new Map(); r.stash = new Set();
  r.charges = []; r.boulders = []; r.critters = []; r.pickups = []; r.blasts = []; r.rocks = [];
  r.boss = null; r.crew = null; r.lift = null; r.liftOpen = false; r.state = 'play'; r.liftT = 0; r.ct = 0; r.lostHere = false;
  const rubble = [];
  for (let y = 0; y < ROWS; y++) for (let x = 0; x < COLS; x++) {
    const ch = map[y][x], k = idx(x, y);
    if (ch === '#') r.grid[k] = ROCK;
    else if (ch === '+') { r.grid[k] = RUBBLE; rubble.push(k); }
    else if (ch === 'c') {
      r.grid[k] = RUBBLE;
      const id = def && def.crew;
      if (id && !r.rescued.has(id) && !r.newCrew.includes(id)) r.crew = { c: x, r: y, id, state: 'hidden', t: 0 };
      else r.stash.add(k);
    }
    else if (ch === 'o') r.boulders.push({ id: r.nextId++, c: x, r: y, x, y, roll: null, spin: 0 });
    else if (ch === 'P') r.start = { c: x, r: y };
    else if (ch === 'L') r.lift = { c: x, r: y };
    else if (ch === 'B') r.boss = makeBoss(r, def.boss, x, y);
    else if (CRITTERS[ch]) r.critters.push(makeCritter(r, ch, x, y));
  }
  // gear hidden in the rubble (not in the boss chambers)
  if (!(def && def.boss)) {
    for (let n = 0; n < GEAR_N && rubble.length; n++) { const j = Math.floor(r.rand() * rubble.length); r.hidden.set(rubble[j], true); rubble.splice(j, 1); }
  }
  r.pip = { x: r.start.c, y: r.start.r, face: [0, 1], moving: false, safe: 0.8, dying: 0, ghosts: new Set(), walk: 0 };
  if (r.has.hob) r.gear.hat = 1;
  ev(r, 'chamber', { i, name: chamberName(i), seam: r.seam, deep: r.deep, boss: r.boss ? r.boss.kind : null, crew: !!r.crew });
}

function makeCritter(r, ch, x, y) {
  const D = CRITTERS[ch];
  return { id: r.nextId++, k: ch, kind: D.id, c: x, r: y, tc: x, tr: y, p: 1, x, y, dir: pick(r, DIRS), speed: D.speed, st: 'walk', t: 0, cool: 1.5 + r.rand() * 2, dead: false, deathT: 0, inRubble: false };
}
function makeBoss(r, kind, x, y) {
  const B = BOSSES[kind];
  return { kind, name: B.name, hp: B.hp, max: B.hp, bx: x, by: y, tbx: x, tby: y, p: 1, x, y, st: kind === 'mole' ? 'up' : kind === 'queen' ? 'fly' : 'idle', t: kind === 'mole' ? 3.2 : 1.6, hitT: 0, dead: false, deathT: 0, dir: [0, 0], lane: [], cool: 3.5, lays: 0, warn: null, T: 0, speed: 1 };
}

// ---------- queries ----------
export const cell = (r, c, y) => (inside(c, y) ? r.grid[idx(c, y)] : ROCK);
export const pipCell = (r) => [Math.round(r.pip.x), Math.round(r.pip.y)];
export function chargeAt(r, c, y) { for (const ch of r.charges) if (Math.round(ch.x) === c && Math.round(ch.y) === y) return ch; return null; }
export function boulderAt(r, c, y) { for (const b of r.boulders) if (Math.round(b.x) === c && Math.round(b.y) === y) return b; return null; }
function bossCovers(b, c, y) { if (!b || b.dead) return false; const bx = Math.round(b.x), by = Math.round(b.y); return c >= bx && c <= bx + 1 && y >= by && y <= by + 1; }
// a cell a charge or a boulder can move into
function freeFor(r, c, y, self) {
  if (cell(r, c, y) !== FLOOR) return false;
  if (r.lift && r.lift.c === c && r.lift.r === y) return false; // nothing rolls or slides onto the lift
  const ch = chargeAt(r, c, y); if (ch && ch !== self) return false;
  const b = boulderAt(r, c, y); if (b && b !== self) return false;
  return true;
}
function critterAt(r, c, y) { for (const k of r.critters) if (!k.dead && Math.round(k.x) === c && Math.round(k.y) === y) return k; return null; }
export function pipPass(r, c, y) {
  if (cell(r, c, y) !== FLOOR) return false;
  if (boulderAt(r, c, y)) return false;
  const ch = chargeAt(r, c, y);
  if (ch && !r.pip.ghosts.has(ch.id)) return false;
  return true;
}
function critterPass(r, k, c, y) {
  if (k.k === 'm') return inner(c, y) && !boulderAt(r, c, y);
  const t = cell(r, c, y);
  if (t === ROCK || (t === RUBBLE && k.k !== 'b')) return false;
  if (boulderAt(r, c, y) || chargeAt(r, c, y)) return false;
  if (r.lift && r.lift.c === c && r.lift.r === y && r.liftOpen) return false;
  return true;
}

// where a blast from (c, y) reaches: cells, and the boulders it shoves
export function blastReach(r, c, y, range) {
  const cells = [[c, y, 0, 0, 0]], pushes = [];
  for (const [dx, dy] of DIRS) {
    for (let i = 1; i <= range; i++) {
      const x = c + dx * i, yy = y + dy * i;
      const t = cell(r, x, yy);
      if (t === ROCK) break;
      const b = boulderAt(r, x, yy);
      if (b) { pushes.push([b, dx, dy]); break; }
      cells.push([x, yy, dx, dy, i]);
      if (t === RUBBLE || chargeAt(r, x, yy)) break;
    }
  }
  return { cells, pushes };
}

// Seconds until fire reaches each cell (Infinity: no fire coming). Charges
// set each other off down the line; a held plunger charge counts from when it would go by itself.
// Boss warnings (cracks, the drill's lane, rock shadows) count too.
export function danger(r) {
  const D = new Float32Array(COLS * ROWS).fill(Infinity);
  for (let k = 0; k < D.length; k++) if (r.flame[k] > 0) D[k] = 0;
  const T = new Map();
  for (const ch of r.charges) T.set(ch, ch.chainT >= 0 ? ch.chainT : ch.held ? CHARGE.heldMax - ch.heldT : ch.fuse);
  for (let pass = 0; pass < 4; pass++) {
    let changed = false;
    for (const ch of r.charges) {
      const t = T.get(ch); if (t === Infinity) continue;
      for (const [x, y] of blastReach(r, Math.round(ch.x), Math.round(ch.y), ch.range).cells) {
        const other = chargeAt(r, x, y);
        if (other && other !== ch && T.get(other) > t + CHARGE.chain) { T.set(other, t + CHARGE.chain); changed = true; }
      }
    }
    if (!changed) break;
  }
  for (const ch of r.charges) {
    const t = T.get(ch); if (t === Infinity) continue;
    for (const [x, y] of blastReach(r, Math.round(ch.x), Math.round(ch.y), ch.range).cells) { const k = idx(x, y); D[k] = Math.min(D[k], t); }
  }
  for (const rk of r.rocks) { const k = idx(rk.c, rk.r); D[k] = Math.min(D[k], rk.t); }
  const b = r.boss;
  if (b && !b.dead && b.warn) for (const [x, y] of b.warn) if (inside(x, y)) { const k = idx(x, y); D[k] = Math.min(D[k], b.st === 'charge' ? 0 : b.t); }
  return D;
}

// ---------- input ----------
export function setInput(r, x, y) { r.input.x = x; r.input.y = y; }
export function place(r) {
  const p = r.pip;
  if (r.state !== 'play' || p.dying) return false;
  const [c, y] = pipCell(r);
  const mine = r.charges.filter((ch) => ch.owner === 'pip').length;
  if (mine >= r.gear.charge || chargeAt(r, c, y) || cell(r, c, y) !== FLOOR) return false;
  const ch = { id: r.nextId++, c, r: y, x: c, y, owner: 'pip', range: r.gear.range, fuse: r.has.ash ? CHARGE.quickFuse : CHARGE.fuse, held: !!r.gear.plunger, heldT: 0, chainT: -1, slide: null };
  r.charges.push(ch); p.ghosts.add(ch.id);
  ev(r, 'place', { c, r: y, held: ch.held });
  return true;
}
export function detonate(r) {
  if (r.state !== 'play' || !r.gear.plunger) return false;
  let n = 0;
  for (const ch of r.charges) if (ch.owner === 'pip' && ch.held && ch.chainT < 0) { ch.chainT = 0.02 + n * 0.04; n++; }
  if (n) ev(r, 'plunge', { n });
  return n > 0;
}
export const heldCount = (r) => r.charges.filter((ch) => ch.owner === 'pip' && ch.held && ch.chainT < 0).length;

// ---------- the step ----------
export function step(r) {
  if (r.over) return;
  r.t += DT; r.ct += DT;
  r.heat = Math.max(0, r.heat - DT * 0.06);
  if (r.state === 'lift') { r.liftT -= DT; if (r.liftT <= 0) nextChamber(r); return; }
  stepPip(r);
  stepCharges(r);
  stepBoulders(r);
  stepFlames(r);
  stepCooldowns(r);
  for (const k of r.critters) stepCritter(r, k);
  if (r.boss) stepBoss(r, r.boss);
  stepRocks(r);
  stepPickups(r);
  hurtChecks(r);
  r.critters = r.critters.filter((k) => !k.dead || k.deathT < 0.8);
  // the lift opens when nothing is left alive
  if (!r.liftOpen && r.critters.every((k) => k.dead) && (!r.boss || r.boss.dead)) {
    r.liftOpen = true; ev(r, 'liftOpen', { c: r.lift.c, r: r.lift.r });
  }
  if (r.liftOpen && !r.pip.dying && r.state === 'play') {
    const [c, y] = pipCell(r);
    if (c === r.lift.c && y === r.lift.r && Math.abs(r.pip.x - c) < 0.25 && Math.abs(r.pip.y - y) < 0.25) ride(r);
  }
}

function ride(r) {
  r.state = 'lift'; r.liftT = 1.7;
  const secs = r.ct, bonus = 200 + Math.max(0, Math.round(90 - secs)) * 5 + (r.lostHere ? 0 : 300);
  r.score += bonus; r.stats.chambers++;
  r.pip.x = r.lift.c; r.pip.y = r.lift.r;
  ev(r, 'lift', { bonus, flawless: !r.lostHere, secs });
}
function nextChamber(r) {
  const was = r.seam;
  loadChamber(r, r.chamber + 1);
  if (r.seam !== was) ev(r, 'seam', { seam: r.seam, deep: r.deep });
}

// ---------- Pip ----------
// the walkable cell nearest the start that has no critter close by and no fire coming
function respawnAt(r) {
  const D = danger(r), seen = new Set([idx(r.start.c, r.start.r)]), q = [[r.start.c, r.start.r]];
  let fallback = null;
  while (q.length) {
    const [c, y] = q.shift();
    const near = r.critters.some((k) => !k.dead && Math.abs(k.x - c) + Math.abs(k.y - y) < 4) || (r.boss && !r.boss.dead && Math.abs(r.boss.x + 0.5 - c) + Math.abs(r.boss.y + 0.5 - y) < 4);
    if (D[idx(c, y)] === Infinity && !boulderAt(r, c, y) && !chargeAt(r, c, y)) { if (!near) return [c, y]; if (!fallback) fallback = [c, y]; }
    for (const [dx, dy] of DIRS) { const nx = c + dx, ny = y + dy, k = idx(nx, ny); if (!seen.has(k) && cell(r, nx, ny) === FLOOR) { seen.add(k); q.push([nx, ny]); } }
  }
  return fallback || [r.start.c, r.start.r];
}
function stepPip(r) {
  const p = r.pip;
  if (p.safe > 0) p.safe -= DT;
  if (p.dying > 0) {
    p.dying -= DT;
    if (p.dying <= 0) {
      if (r.lives <= 0) { r.over = true; r.state = 'over'; ev(r, 'over', {}); return; }
      const [sc, sy] = respawnAt(r); p.x = sc; p.y = sy; p.safe = PIP.respawnSafe; p.ghosts.clear(); p.dying = 0; p.face = [0, 1];
      if (r.has.hob) r.gear.hat = 1;
      ev(r, 'respawn', {});
    }
    return;
  }
  // drop ghosts once Pip has stepped off them
  for (const id of p.ghosts) { const ch = r.charges.find((q) => q.id === id); if (!ch || Math.abs(ch.x - p.x) >= 0.98 || Math.abs(ch.y - p.y) >= 0.98) p.ghosts.delete(id); }
  const ix = r.input.x, iy = r.input.y;
  const ax = Math.abs(ix), ay = Math.abs(iy);
  p.moving = false;
  if (ax < 0.01 && ay < 0.01) return;
  const main = ax >= ay ? [sign(ix), 0] : [0, sign(iy)];
  const side = ax >= ay ? (ay > 0.38 * ax ? [0, sign(iy)] : null) : (ax > 0.38 * ay ? [sign(ix), 0] : null);
  p.face = main;
  const stepLen = (PIP.speed + r.gear.boots * PIP.bootStep) * DT;
  let moved = tryDir(r, main, stepLen);
  if (!moved && side) { moved = tryDir(r, side, stepLen); if (moved) p.face = side; }
  p.moving = moved;
  if (moved) p.walk += stepLen;
}
function tryDir(r, d, len) {
  const p = r.pip, along = d[0] ? 'x' : 'y', perp = d[0] ? 'y' : 'x', s = d[0] || d[1];
  const lane = Math.round(p[perp]), off = p[perp] - lane;
  const at = (a, l) => (d[0] ? [a, l] : [l, a]);
  if (Math.abs(off) > 1e-4) {
    // between lanes: slide into the nearest lane that leads somewhere
    const a = Math.round(p[along]);
    const lanes = [lane, lane + (off > 0 ? 1 : -1)];
    for (const l of lanes) {
      const dist = Math.abs(p[perp] - l);
      const [nx, ny] = at(a + s, l);
      if (dist <= PIP.assist && pipPass(r, nx, ny)) { p[perp] += sign(l - p[perp]) * Math.min(len, dist); if (Math.abs(p[perp] - l) < 1e-4) p[perp] = l; return true; }
    }
    return false;
  }
  p[perp] = lane;
  let a = p[along], left = len;
  const base = Math.round(a);
  if ((a - base) * s < -1e-6) { const mv = Math.min(left, Math.abs(base - a)); a += s * mv; left -= mv; p[along] = a; if (left <= 1e-6) return true; }
  const here = Math.round(p[along]);
  const [nx, ny] = at(here + s, lane);
  if (pipPass(r, nx, ny)) { p[along] = Math.min(Math.max(p[along] + s * left, here - 1), here + 1); return true; }
  if (Math.abs(p[along] - here) > 1e-4) { p[along] = here; return true; }
  // blocked at a centre: shove a charge, or (Dot's kit) roll a boulder
  const ch = chargeAt(r, nx, ny);
  if (ch && r.gear.shove && !ch.slide && freeFor(r, nx + d[0], ny + d[1], ch)) { ch.slide = [d[0], d[1]]; ev(r, 'shove', { c: nx, r: ny }); }
  const b = boulderAt(r, nx, ny);
  if (b && r.has.dot && !b.roll && freeFor(r, nx + d[0], ny + d[1], b)) { b.roll = [d[0], d[1]]; b.by = 'pip'; ev(r, 'roll', { c: nx, r: ny }); }
  return false;
}

function hurtPip(r, cause) {
  const p = r.pip;
  if (p.dying > 0 || p.safe > 0 || r.state !== 'play') return;
  if (r.gear.hat) { r.gear.hat = 0; p.safe = PIP.hatSafe; ev(r, 'hat', { x: p.x, y: p.y }); return; }
  r.lives--; p.dying = PIP.dieT; r.lostHere = true; r.heat = 0;
  ev(r, 'hurt', { x: p.x, y: p.y, cause, last: r.lives <= 0 });
}

// ---------- charges and blasts ----------
function stepCharges(r) {
  for (const ch of r.charges) {
    if (ch.slide) {
      const [dx, dy] = ch.slide, cx = Math.round(ch.x), cy = Math.round(ch.y);
      const atCentre = (ch.x - cx) * dx + (ch.y - cy) * dy >= -1e-6;
      if (atCentre && (!freeFor(r, cx + dx, cy + dy, ch) || critterAt(r, cx + dx, cy + dy) || bossCovers(r.boss, cx + dx, cy + dy))) { ch.x = cx; ch.y = cy; ch.slide = null; ev(r, 'stopSlide', { c: cx, r: cy }); }
      else { ch.x += dx * CHARGE.slide * DT; ch.y += dy * CHARGE.slide * DT; }
    }
    if (ch.chainT >= 0) { ch.chainT -= DT; if (ch.chainT <= 0) ch.go = true; }
    else if (ch.held) { ch.heldT += DT; if (ch.heldT >= CHARGE.heldMax) ch.go = true; }
    else { ch.fuse -= DT; if (ch.fuse <= 0) ch.go = true; }
  }
  const going = r.charges.filter((ch) => ch.go);
  if (!going.length) return;
  r.charges = r.charges.filter((ch) => !ch.go);
  for (const ch of going) explode(r, ch);
}
function explode(r, ch) {
  const c = Math.round(ch.x), y = Math.round(ch.y);
  const blast = { id: r.nextId++, c, r: y, arms: [], t: 0, owner: ch.owner, kills: 0 };
  // the charge is gone, so the blast can pass where it sat
  const { cells, pushes } = blastReach(r, c, y, ch.range);
  const reach = { '1,0': 0, '-1,0': 0, '0,1': 0, '0,-1': 0 };
  for (const [x, yy, dx, dy, i] of cells) {
    const k = idx(x, yy);
    r.flame[k] = Math.max(r.flame[k], CHARGE.flame); r.flameBy[k] = blast.id;
    if (i) reach[dx + ',' + dy] = Math.max(reach[dx + ',' + dy], i);
    if (r.grid[k] === RUBBLE) breakRubble(r, x, yy);
    const other = chargeAt(r, x, yy);
    if (other && other.chainT < 0) other.chainT = CHARGE.chain;
    if (other && other.chainT > CHARGE.chain) other.chainT = CHARGE.chain;
  }
  blast.arms = Object.entries(reach).map(([d, n]) => { const [dx, dy] = d.split(',').map(Number); return [dx, dy, n]; });
  r.blasts.push(blast);
  for (const [b, dx, dy] of pushes) pushBoulder(r, b, dx, dy, blast.id);
  ev(r, 'blast', { c, r: y, range: ch.range, owner: ch.owner, n: cells.length });
}
function breakRubble(r, x, y) {
  const k = idx(x, y);
  r.grid[k] = FLOOR;
  let what = 'stones';
  if (r.crew && r.crew.state === 'hidden' && r.crew.c === x && r.crew.r === y) { r.crew.state = 'free'; r.crew.t = 0; what = 'crew'; ev(r, 'free', { c: x, r: y, id: r.crew.id }); }
  else if (r.hidden.has(k)) {
    r.hidden.delete(k);
    const pool = [];
    for (const g of GEAR_IDS) if (r.gear[g] < GEAR[g].max && !(g === 'hat' && r.pickups.some((q) => q.gear === 'hat'))) for (let w = 0; w < GEAR_WEIGHT[g]; w++) pool.push(g);
    if (pool.length) { r.pickups.push({ c: x, r: y, kind: 'gear', gear: pick(r, pool), age: 0 }); what = 'gear'; }
  } else if (r.stash.has(k)) { r.stash.delete(k); r.pickups.push({ c: x, r: y, kind: 'ore', value: 100, age: 0, big: true }); what = 'ore'; }
  else if (r.rand() < ORE_CHANCE) { r.pickups.push({ c: x, r: y, kind: 'ore', value: r.rand() < 0.25 ? 50 : 20, age: 0 }); what = 'ore'; }
  ev(r, 'rubble', { c: x, r: y, what, borer: r.critters.some((q) => !q.dead && q.k === 'b' && Math.round(q.x) === x && Math.round(q.y) === y) });
}
function stepFlames(r) {
  for (let k = 0; k < r.flame.length; k++) if (r.flame[k] > 0) { r.flame[k] -= DT; if (r.flame[k] <= 0) { r.flame[k] = 0; r.flameBy[k] = 0; } }
  for (const b of r.blasts) b.t += DT;
  r.blasts = r.blasts.filter((b) => b.t < CHARGE.flame + 0.1);
}

// ---------- boulders ----------
function pushBoulder(r, b, dx, dy, by) {
  if (b.roll) return;
  const c = Math.round(b.x), y = Math.round(b.y);
  // nowhere to roll: the first blast cracks it, the second breaks it up, so a boulder never seals a chamber for good
  if (!freeFor(r, c + dx, y + dy, b)) {
    if (b.cracked) { b.dead = true; ev(r, 'smash', { c, r: y }); } else { b.cracked = true; ev(r, 'thud', { c, r: y, crack: true }); }
    return;
  }
  b.roll = [dx, dy]; b.by = by; b.crushed = 0;
  ev(r, 'roll', { c, r: y });
}
function stepBoulders(r) {
  for (const b of r.boulders) {
    if (!b.roll) continue;
    const [dx, dy] = b.roll, c = Math.round(b.x), y = Math.round(b.y);
    const atCentre = (b.x - c) * dx + (b.y - y) * dy >= -1e-6;
    if (atCentre && (!freeFor(r, c + dx, y + dy, b))) { b.x = c; b.y = y; b.roll = null; ev(r, 'stop', { c, r: y }); continue; }
    b.x += dx * BOULDER.speed * DT; b.y += dy * BOULDER.speed * DT; b.spin += (dx + dy) * BOULDER.speed * DT;
    const nc = Math.round(b.x), ny = Math.round(b.y);
    // crush what's in the cell it rolls into
    for (const k of r.critters) if (!k.dead && Math.abs(k.x - b.x) < 0.62 && Math.abs(k.y - b.y) < 0.62) { b.crushed++; killCritter(r, k, 'crush', null, b.crushed); }
    if (Math.abs(r.pip.x - b.x) < 0.6 && Math.abs(r.pip.y - b.y) < 0.6) hurtPip(r, 'boulder');
    const boss = r.boss;
    if (boss && !boss.dead && !(boss.kind === 'mole' && boss.st === 'under') && boss.kind !== 'queen' && bossCovers(boss, nc, ny)) {
      hitBoss(r, boss, 2, 'boulder');
      b.dead = true; ev(r, 'smash', { c: nc, r: ny });
    }
  }
  r.boulders = r.boulders.filter((b) => !b.dead);
}

// ---------- critters ----------
function killCritter(r, k, cause, blastId, nth) {
  if (k.dead) return;
  k.dead = true; k.deathT = 0;
  if (cause === 'quake') { ev(r, 'kill', { x: k.x, y: k.y, k: k.k, pts: 0, cause, mult: 1 }); return; }
  let mult = 1;
  if (blastId) { const b = r.blasts.find((q) => q.id === blastId); if (b) { b.kills++; mult = MULTI[Math.min(MULTI.length - 1, b.kills)]; } }
  if (cause === 'crush') mult = CRUSH_X * Math.max(1, nth || 1);
  const pts = CRITTERS[k.k].pts * mult;
  r.score += pts; r.stats.kills++; if (cause === 'crush') r.stats.crushed++;
  r.stats.bestMulti = Math.max(r.stats.bestMulti, mult);
  r.heat = Math.min(10, r.heat + 1);
  ev(r, 'kill', { x: k.x, y: k.y, k: k.k, pts, cause, mult });
}
function choose(r, k, opts) {
  // opts: list of [dx,dy]; prefer straight on for grubbles, towards Pip for the hunters
  const [pc, py] = pipCell(r);
  const back = [-k.dir[0], -k.dir[1]];
  let o = opts.filter((d) => !(d[0] === back[0] && d[1] === back[1]));
  if (!o.length) o = opts;
  if (!o.length) return null;
  // moths are drawn to the glow of a lit fuse, so a charge can lure one in
  if (k.k === 'm') {
    let lure = null, ld = 6;
    for (const ch of r.charges) { if (ch.held) continue; const d = Math.abs(ch.x - k.c) + Math.abs(ch.y - k.r); if (d < ld) { ld = d; lure = ch; } }
    if (lure && r.rand() < 0.85) { const to = (d) => Math.abs(k.c + d[0] - lure.x) + Math.abs(k.r + d[1] - lure.y); return [...opts].sort((a, b) => to(a) - to(b))[0]; }
  }
  // moths like to settle over open floor, so they can be caught
  if (k.k === 'm' && r.rand() < 0.75) { const low = o.filter((d) => cell(r, k.c + d[0], k.r + d[1]) !== ROCK); if (low.length) o = low; }
  const toward = (d) => Math.abs(k.c + d[0] - pc) + Math.abs(k.r + d[1] - py);
  const chase = { g: 0, s: 0.25, b: 0.4, m: 0.15, f: 0.2 }[k.k];
  if (r.rand() < chase && !r.pip.dying) { o.sort((a, b) => toward(a) - toward(b)); return o[0]; }
  if (k.k === 'g' && o.some((d) => d[0] === k.dir[0] && d[1] === k.dir[1]) && r.rand() < 0.7) return k.dir;
  return pick(r, o);
}
function stepCritter(r, k) {
  if (k.dead) { k.deathT += DT; return; }
  k.t += DT;
  if (k.st === 'rear') { if (k.t >= SKITTER.rear) { k.st = 'dash'; k.t = 0; ev(r, 'dash', { x: k.x, y: k.y }); } return; }
  if (k.st === 'daze') { if (k.t >= SKITTER.daze) { k.st = 'walk'; k.t = 0; k.cool = SKITTER.rest; } return; }
  const speed = k.st === 'dash' ? SKITTER.dash : k.speed;
  if (k.p < 1) {
    k.p = Math.min(1, k.p + speed * DT);
    k.x = k.c + (k.tc - k.c) * k.p; k.y = k.r + (k.tr - k.r) * k.p;
    if (k.p < 1) return;
    k.c = k.tc; k.r = k.tr; k.x = k.c; k.y = k.r;
  }
  k.inRubble = cell(r, k.c, k.r) === RUBBLE;
  // at a cell centre: decide
  if (k.st === 'dash') {
    if (critterPass(r, k, k.c + k.dir[0], k.r + k.dir[1])) { k.tc = k.c + k.dir[0]; k.tr = k.r + k.dir[1]; k.p = 0; }
    else { k.st = 'daze'; k.t = 0; ev(r, 'bonk', { x: k.x, y: k.y }); }
    return;
  }
  if (k.k === 's' && k.cool <= 0 && !r.pip.dying && r.pip.safe <= 0) {
    const d = sight(r, k);
    if (d) { k.st = 'rear'; k.t = 0; k.dir = d; ev(r, 'rear', { x: k.x, y: k.y }); return; }
  }
  if (k.k === 'f') {
    const [pc, py] = pipCell(r);
    if (k.cool <= 0 && !r.pip.dying && Math.abs(pc - k.c) + Math.abs(py - k.r) <= FIZZ.near && !chargeAt(r, k.c, k.r) && cell(r, k.c, k.r) === FLOOR) {
      r.charges.push({ id: r.nextId++, c: k.c, r: k.r, x: k.c, y: k.r, owner: 'fizz', range: FIZZ.range, fuse: FIZZ.fuse, held: false, heldT: 0, chainT: -1, slide: null });
      k.cool = FIZZ.cool + r.rand(); k.fleeFrom = [k.c, k.r];
      ev(r, 'spark', { c: k.c, r: k.r });
    }
  }
  let opts = DIRS.filter(([dx, dy]) => critterPass(r, k, k.c + dx, k.r + dy));
  if (k.k === 's' || k.k === 'f' || k.k === 'm') {
    const D = danger(r);
    const safe = opts.filter(([dx, dy]) => D[idx(k.c + dx, k.r + dy)] > 1.3);
    if (safe.length || D[idx(k.c, k.r)] <= 1.3) opts = safe.length ? safe : opts;
    else opts = []; // safe where it is: wait
  }
  if (k.k === 'f' && k.fleeFrom && opts.length) {
    const far = (d) => Math.abs(k.c + d[0] - k.fleeFrom[0]) + Math.abs(k.r + d[1] - k.fleeFrom[1]);
    opts.sort((a, b) => far(b) - far(a)); k.dir = opts[0]; k.fleeFrom = null;
  } else {
    const d = choose(r, k, opts);
    if (!d) { k.wait = (k.wait || 0) + DT; return; }
    k.dir = d;
  }
  k.tc = k.c + k.dir[0]; k.tr = k.r + k.dir[1]; k.p = 0;
}
function stepCooldowns(r) { for (const k of r.critters) if ((k.k === 'f' || k.k === 's') && !k.dead) k.cool -= DT; }
// a Skitter sees Pip down a straight, open tunnel
function sight(r, k) {
  const [pc, py] = pipCell(r);
  if (pc !== k.c && py !== k.r) return null;
  const dx = sign(pc - k.c), dy = sign(py - k.r), n = Math.abs(pc - k.c) + Math.abs(py - k.r);
  if (!n || n > SKITTER.see) return null;
  for (let i = 1; i < n; i++) { const x = k.c + dx * i, y = k.r + dy * i; if (cell(r, x, y) !== FLOOR || boulderAt(r, x, y) || chargeAt(r, x, y)) return null; }
  return [dx, dy];
}

// ---------- bosses ----------
function footFree(r, bx, by, opts) {
  for (const [x, y] of [[bx, by], [bx + 1, by], [bx, by + 1], [bx + 1, by + 1]]) {
    if (!inner(x, y)) return false;
    const t = cell(r, x, y);
    if (t === ROCK) return false;
    if (t === RUBBLE && !(opts && opts.rubble)) return false;
    if (boulderAt(r, x, y) && !(opts && opts.boulder)) return false;
    if (chargeAt(r, x, y) && !(opts && opts.charges)) return false;
  }
  return true;
}
const foot = (bx, by) => [[bx, by], [bx + 1, by], [bx, by + 1], [bx + 1, by + 1]];
function vulnerable(b) {
  if (b.dead) return false;
  if (b.kind === 'mole') return b.st !== 'under' && b.st !== 'warn';
  if (b.kind === 'drill') return b.st === 'stun';
  return true;
}
function hitBoss(r, b, n, cause) {
  if (b.dead || b.hitT > 0) return;
  if (cause !== 'boulder' && !vulnerable(b)) { b.hitT = 0.4; ev(r, 'clank', { x: b.x + 0.5, y: b.y + 0.5 }); return; }
  if (cause !== 'boulder' && r.has.brin) n *= 2;
  b.hp = Math.max(0, b.hp - n); b.hitT = BOSS_HIT_T;
  r.score += 100 * n; r.heat = Math.min(10, r.heat + 1);
  ev(r, 'bossHit', { x: b.x + 0.5, y: b.y + 0.5, hp: b.hp, cause });
  if (b.hp <= 0) {
    b.dead = true; b.deathT = 0; b.warn = null;
    const pts = BOSSES[b.kind].pts; r.score += pts; r.stats.bosses++; r.heat = 10;
    for (const k of r.critters) if (!k.dead) killCritter(r, k, 'quake');
    r.rocks = [];
    // a beaten boss gives a lamp back
    if (r.lives < r.maxLives) { r.lives++; ev(r, 'lamp', {}); }
    ev(r, 'bossDie', { x: b.x + 0.5, y: b.y + 0.5, kind: b.kind, pts });
    if (b.kind === 'golem') { r.won = true; ev(r, 'won', {}); }
  }
}
function moveBossTiles(r, b, speed) {
  if (b.p >= 1) return true;
  b.p = Math.min(1, b.p + speed * DT);
  b.x = b.bx + (b.tbx - b.bx) * b.p; b.y = b.by + (b.tby - b.by) * b.p;
  if (b.p >= 1) { b.bx = b.tbx; b.by = b.tby; b.x = b.bx; b.y = b.by; return true; }
  return false;
}
function stepBoss(r, b) {
  if (b.dead) { b.deathT += DT; return; }
  if (b.hitT > 0) b.hitT -= DT;
  b.t -= DT; b.T += DT;
  const p = r.pip, [pc, py] = pipCell(r);
  const ftx = Math.max(1, Math.min(COLS - 3, pc - (pc > b.x + 0.5 ? 1 : 0)));
  const fty = Math.max(1, Math.min(ROWS - 3, py - (py > b.y + 0.5 ? 1 : 0)));
  if (b.kind === 'mole') {
    if (b.st === 'up' && b.t <= 0) { b.st = 'dig'; b.t = 0.55; ev(r, 'bossDig', {}); }
    else if (b.st === 'dig' && b.t <= 0) { b.st = 'under'; b.t = b.hp <= 3 ? 1.7 : 2.2; }
    else if (b.st === 'under') {
      const tx = pc - 0.5, ty = py - 0.5, dx = tx - b.x, dy = ty - b.y, d = Math.hypot(dx, dy), v = 2.6 * DT;
      if (d > v) { b.x += (dx / d) * v; b.y += (dy / d) * v; }
      b.x = Math.max(1, Math.min(COLS - 3, b.x)); b.y = Math.max(1, Math.min(ROWS - 3, b.y));
      if (b.t <= 0) {
        // surface at the nearest spot with no rock or boulder
        let best = null, bd = Infinity;
        for (let y = 1; y <= ROWS - 3; y++) for (let x = 1; x <= COLS - 3; x++) {
          if (!footFree(r, x, y, { rubble: true, charges: true })) continue;
          const dd = Math.hypot(x - b.x, y - b.y); if (dd < bd) { bd = dd; best = [x, y]; }
        }
        b.bx = b.tbx = best[0]; b.by = b.tby = best[1]; b.x = b.bx; b.y = b.by;
        b.st = 'warn'; b.t = b.hp <= 3 ? 0.85 : 1.05; b.warn = foot(b.bx, b.by);
        ev(r, 'bossWarn', { x: b.x + 0.5, y: b.y + 0.5 });
      }
    } else if (b.st === 'warn' && b.t <= 0) {
      b.warn = null; b.st = 'up'; b.t = 2.6;
      for (const [x, y] of foot(b.bx, b.by)) {
        if (r.grid[idx(x, y)] === RUBBLE) { r.grid[idx(x, y)] = FLOOR; ev(r, 'rubble', { c: x, r: y, what: 'stones' }); }
        const ch = chargeAt(r, x, y); if (ch && ch.chainT < 0) ch.chainT = 0.01;
        for (const k of r.critters) if (!k.dead && Math.round(k.x) === x && Math.round(k.y) === y) killCritter(r, k, 'quake');
      }
      ev(r, 'erupt', { x: b.x + 0.5, y: b.y + 0.5 });
      if (b.hp <= 3 && r.critters.filter((k) => !k.dead).length < 2) {
        const spots = [];
        for (const [dx, dy] of [[-1, 0], [2, 0], [0, -1], [0, 2], [-1, 1], [2, 1], [1, -1], [1, 2]]) { const x = b.bx + dx, y = b.by + dy; if (inner(x, y) && cell(r, x, y) === FLOOR && !boulderAt(r, x, y) && !chargeAt(r, x, y)) spots.push([x, y]); }
        if (spots.length) { const [x, y] = pick(r, spots); r.critters.push(makeCritter(r, 'g', x, y)); ev(r, 'spawn', { x, y }); }
      }
    }
  } else if (b.kind === 'drill') {
    if (b.st === 'idle' && b.t <= 0) {
      const rowHit = py >= b.by && py <= b.by + 1, colHit = pc >= b.bx && pc <= b.bx + 1;
      if (rowHit || colHit) aimDrill(r, b, rowHit ? [sign(pc - b.bx - 0.5) || 1, 0] : [0, sign(py - b.by - 0.5) || 1]);
      else { b.st = 'line'; b.t = 2.4; }
    } else if (b.st === 'line') {
      if (moveBossTiles(r, b, 1.8)) {
        const rowHit = py >= b.by && py <= b.by + 1, colHit = pc >= b.bx && pc <= b.bx + 1;
        if (rowHit || colHit || b.t <= 0) { aimDrill(r, b, rowHit ? [sign(pc - b.bx - 0.5) || 1, 0] : colHit ? [0, sign(py - b.by - 0.5) || 1] : (Math.abs(pc - b.bx) > Math.abs(py - b.by) ? [sign(pc - b.bx) || 1, 0] : [0, sign(py - b.by) || 1])); }
        else {
          const gx = Math.abs(pc - b.bx - 0.5), gy = Math.abs(py - b.by - 0.5);
          const tries = gx < gy ? [[sign(pc - b.bx - 0.5), 0], [0, sign(py - b.by - 0.5)]] : [[0, sign(py - b.by - 0.5)], [sign(pc - b.bx - 0.5), 0]];
          const d = tries.find(([dx, dy]) => (dx || dy) && footFree(r, b.bx + dx, b.by + dy));
          if (d) { b.tbx = b.bx + d[0]; b.tby = b.by + d[1]; b.p = 0; } else aimDrill(r, b, [sign(pc - b.bx - 0.5) || 1, 0]);
        }
      }
    } else if (b.st === 'warn' && b.t <= 0) { b.st = 'charge'; ev(r, 'bossCharge', {}); }
    else if (b.st === 'charge') {
      if (moveBossTiles(r, b, 7.5)) {
        const [dx, dy] = b.dir, nx = b.bx + dx, ny = b.by + dy;
        const cells = foot(nx, ny).filter(([x, y]) => !(x >= b.bx && x <= b.bx + 1 && y >= b.by && y <= b.by + 1));
        let crash = false;
        for (const [x, y] of cells) {
          if (!inner(x, y) || cell(r, x, y) === ROCK) crash = true;
          const bo = boulderAt(r, x, y); if (bo) { bo.dead = true; crash = true; ev(r, 'smash', { c: x, r: y }); hitBoss(r, b, 1, 'boulder'); }
        }
        r.boulders = r.boulders.filter((q) => !q.dead);
        if (crash || b.dead) { if (!b.dead) { b.st = 'stun'; b.t = 2.5; b.warn = null; ev(r, 'crash', { x: b.x + 0.5, y: b.y + 0.5 }); } }
        else {
          for (const [x, y] of cells) {
            if (r.grid[idx(x, y)] === RUBBLE) { r.grid[idx(x, y)] = FLOOR; ev(r, 'rubble', { c: x, r: y, what: 'stones' }); }
            const ch = chargeAt(r, x, y); if (ch && ch.chainT < 0) ch.chainT = 0.01;
          }
          b.tbx = nx; b.tby = ny; b.p = 0;
        }
      }
    } else if (b.st === 'stun' && b.t <= 0) { b.st = 'idle'; b.t = 0.9; }
  } else if (b.kind === 'queen') {
    const tx = 6 + 4.6 * Math.sin(b.T * 0.42), ty = 4 + 2.7 * Math.sin(b.T * 0.84 + 0.6);
    const sp = b.st === 'lay' ? 0.2 : 1;
    b.x += (tx - b.x) * Math.min(1, DT * 1.6 * sp); b.y += (ty - b.y) * Math.min(1, DT * 1.6 * sp);
    b.cool -= DT;
    if (b.st === 'fly' && b.cool <= 0) { b.st = 'lay'; b.t = 0.8; ev(r, 'bossWarn', { x: b.x + 0.5, y: b.y + 0.5 }); }
    else if (b.st === 'lay' && b.t <= 0) {
      b.st = 'fly'; b.cool = b.hp <= 3 ? 3.4 : 4.2; b.lays++;
      const spots = [];
      for (let y = py - 3; y <= py + 3; y++) for (let x = pc - 3; x <= pc + 3; x++) if (inner(x, y) && cell(r, x, y) === FLOOR && !chargeAt(r, x, y) && !boulderAt(r, x, y) && !(x === pc && y === py)) spots.push([x, y]);
      const put = (x, y) => r.charges.push({ id: r.nextId++, c: x, r: y, x, y, owner: 'boss', range: 2, fuse: 2.6, held: false, heldT: 0, chainT: -1, slide: null });
      let n = 0;
      if (cell(r, pc, py) === FLOOR && !chargeAt(r, pc, py)) { put(pc, py); r.pip.ghosts.add(r.charges[r.charges.length - 1].id); n++; }
      while (n < 3 && spots.length) { const j = Math.floor(r.rand() * spots.length); const [x, y] = spots.splice(j, 1)[0]; put(x, y); n++; }
      ev(r, 'eggs', { n });
      if (b.hp <= 4 && b.lays % 2 === 0 && r.critters.filter((k) => !k.dead).length < 2) { const x = Math.round(b.x), y = Math.round(b.y); r.critters.push(makeCritter(r, 'm', x, y)); ev(r, 'spawn', { x, y }); }
    }
  } else if (b.kind === 'golem') {
    b.cool -= DT;
    if ((b.st === 'idle' && b.t <= 0) || b.st === 'walk') {
      b.st = 'walk';
      if (moveBossTiles(r, b, b.hp <= 4 ? 1.15 : 0.85)) {
        if (b.cool <= 0) { b.st = 'stomp'; b.t = 0.85; ev(r, 'bossWarn', { x: b.x + 0.5, y: b.y + 0.5 }); }
        else {
          const dx = sign(ftx - b.bx), dy = sign(fty - b.by);
          const tries = Math.abs(ftx - b.bx) >= Math.abs(fty - b.by) ? [[dx, 0], [0, dy], [0, dy || 1], [0, -(dy || 1)]] : [[0, dy], [dx, 0], [dx || 1, 0], [-(dx || 1), 0]];
          const d = tries.find(([x, y]) => (x || y) && footFree(r, b.bx + x, b.by + y));
          if (d) { b.tbx = b.bx + d[0]; b.tby = b.by + d[1]; b.p = 0; b.dir = d; }
        }
      }
    } else if (b.st === 'stomp' && b.t <= 0) {
      b.st = 'walk'; b.cool = b.hp <= 4 ? 4.0 : 5.0;
      const spots = [];
      for (let y = py - 4; y <= py + 4; y++) for (let x = pc - 4; x <= pc + 4; x++) if (inner(x, y) && cell(r, x, y) === FLOOR && !bossCovers(b, x, y) && !(r.lift && r.lift.c === x && r.lift.r === y) && !(x === pc && y === py)) spots.push([x, y]);
      const targets = [[pc, py]];
      while (targets.length < 5 && spots.length) targets.push(spots.splice(Math.floor(r.rand() * spots.length), 1)[0]);
      for (const [x, y] of targets) r.rocks.push({ c: x, r: y, t: 1.15, boulder: r.rand() < 0.34 });
      ev(r, 'stomp', { x: b.x + 0.5, y: b.y + 0.5 });
    }
  }
  // touching a boss hurts (not while it's underground)
  if (!(b.kind === 'mole' && (b.st === 'under' || b.st === 'warn')) && !p.dying) {
    if (p.x > b.x - 0.6 && p.x < b.x + 1.6 && p.y > b.y - 0.6 && p.y < b.y + 1.6) hurtPip(r, 'boss');
  }
  if (b.kind === 'drill' && b.st === 'charge') for (const k of r.critters) if (!k.dead && k.x > b.x - 0.6 && k.x < b.x + 1.6 && k.y > b.y - 0.6 && k.y < b.y + 1.6) killCritter(r, k, 'quake');
  // fire on the boss
  if (!(b.kind === 'mole' && (b.st === 'under' || b.st === 'warn'))) {
    const bx = Math.round(b.x), by = Math.round(b.y);
    for (const [x, y] of foot(bx, by)) if (inside(x, y) && r.flame[idx(x, y)] > 0) { hitBoss(r, b, 1, 'blast'); break; }
  }
}
function aimDrill(r, b, d) {
  b.dir = d; b.st = 'warn'; b.t = 0.95;
  const lane = [];
  let x = b.bx, y = b.by;
  for (let i = 0; i < 16; i++) {
    x += d[0]; y += d[1];
    const cells = foot(x, y);
    if (cells.some(([cx, cy]) => !inner(cx, cy) || cell(r, cx, cy) === ROCK)) break;
    for (const c of cells) lane.push(c);
    if (cells.some(([cx, cy]) => boulderAt(r, cx, cy))) break;
  }
  b.warn = lane;
  ev(r, 'bossWarn', { x: b.x + 0.5, y: b.y + 0.5 });
}

// ---------- falling rocks ----------
function stepRocks(r) {
  for (const rk of r.rocks) {
    rk.t -= DT;
    if (rk.t > 0) continue;
    rk.done = true;
    const { c, r: y } = rk, k = idx(c, y);
    let hitSomething = false;
    if (Math.abs(r.pip.x - c) < 0.6 && Math.abs(r.pip.y - y) < 0.6) { hurtPip(r, 'rock'); hitSomething = true; }
    for (const q of r.critters) if (!q.dead && Math.abs(q.x - c) < 0.6 && Math.abs(q.y - y) < 0.6) { killCritter(r, q, 'quake'); hitSomething = true; }
    const ch = chargeAt(r, c, y); if (ch) { if (ch.chainT < 0) ch.chainT = 0.01; hitSomething = true; }
    const onLift = r.lift && r.lift.c === c && r.lift.r === y;
    if (r.grid[k] === FLOOR && !hitSomething && !onLift && !boulderAt(r, c, y) && !(r.boss && bossCovers(r.boss, c, y))) {
      r.pickups = r.pickups.filter((q) => !(q.c === c && q.r === y && q.kind === 'ore'));
      if (rk.boulder && !r.pickups.some((q) => q.c === c && q.r === y)) r.boulders.push({ id: r.nextId++, c, r: y, x: c, y, roll: null, spin: 0 });
      else if (!r.pickups.some((q) => q.c === c && q.r === y)) r.grid[k] = RUBBLE;
    }
    ev(r, 'rock', { c, r: y, boulder: rk.boulder });
  }
  r.rocks = r.rocks.filter((rk) => !rk.done);
}

// ---------- pickups, the crew, hurting ----------
function stepPickups(r) {
  const p = r.pip;
  for (const q of r.pickups) {
    q.age += DT;
    if (q.kind === 'ore' && r.has.moss && !p.dying) {
      const dx = p.x - q.c, dy = p.y - q.r, d = Math.hypot(dx, dy);
      if (d < 2.6 && d > 0.05) { q.fx = (q.fx || q.c) + (dx / d) * 5 * DT; q.fy = (q.fy || q.r) + (dy / d) * 5 * DT; if (Math.hypot(p.x - q.fx, p.y - q.fy) < 0.4) q.take = true; }
    }
  }
  if (!p.dying) {
    const [c, y] = pipCell(r);
    for (const q of r.pickups) {
      if (!(q.take || (q.c === c && q.r === y))) continue;
      q.gone = true;
      if (q.kind === 'gear') { r.gear[q.gear] = Math.min(GEAR[q.gear].max, r.gear[q.gear] + 1); r.stats.gear++; r.score += 50; r.heat = Math.min(10, r.heat + 1); ev(r, 'gear', { c: q.c, r: q.r, gear: q.gear }); }
      else { r.score += q.value; r.stats.ore += q.value; ev(r, 'ore', { c: q.c, r: q.r, value: q.value }); }
    }
    if (r.crew && r.crew.state === 'free') {
      r.crew.t += DT;
      if (Math.abs(r.crew.c - p.x) < 0.7 && Math.abs(r.crew.r - p.y) < 0.7) {
        r.crew.state = 'saved'; r.crew.t = 0; r.newCrew.push(r.crew.id); r.stats.crew++; r.score += 250;
        ev(r, 'saved', { c: r.crew.c, r: r.crew.r, id: r.crew.id });
      }
    } else if (r.crew && r.crew.state === 'saved') r.crew.t += DT;
  }
  // fire burns gear that's been lying about
  for (const q of r.pickups) if (!q.gone && q.kind === 'gear' && q.age > GEAR_SAFE && r.flame[idx(q.c, q.r)] > 0) { q.gone = true; ev(r, 'burn', { c: q.c, r: q.r, gear: q.gear }); }
  r.pickups = r.pickups.filter((q) => !q.gone);
}
function hurtChecks(r) {
  const p = r.pip;
  for (const k of r.critters) {
    if (k.dead) continue;
    const kc = Math.round(k.x), ky = Math.round(k.y), f = r.flame[idx(kc, ky)];
    if (f > 0) { killCritter(r, k, 'blast', r.flameBy[idx(kc, ky)]); continue; }
    // a borer tunnelling through rubble is out of reach, and can't reach Pip either
    if (k.k === 'b' && cell(r, kc, ky) === RUBBLE) continue;
    // a moth up over rock or rubble is out of reach both ways
    if (k.k === 'm' && cell(r, kc, ky) !== FLOOR) continue;
    if (!p.dying && Math.abs(k.x - p.x) < 0.56 && Math.abs(k.y - p.y) < 0.56) hurtPip(r, k.k);
  }
  if (!p.dying) { const [c, y] = pipCell(r); if (r.flame[idx(c, y)] > 0) hurtPip(r, 'blast'); }
}

// ---------- helpers for the world and the bots ----------
export const alive = (r) => r.critters.filter((k) => !k.dead).length + (r.boss && !r.boss.dead ? 1 : 0);
export function stepFor(r, sec) { const n = Math.round(sec / DT); for (let i = 0; i < n && !r.over; i++) step(r); }
