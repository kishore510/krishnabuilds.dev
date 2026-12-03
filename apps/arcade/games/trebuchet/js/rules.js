// Trebuchet's rules, pure and DOM-free (tested by scripts/trebuchet.test.mjs).
//
// A turn: you move and act with each squad and aim the trebuchet, then end
// the turn. The host's turn then runs in a fixed order:
//   1. every foe moves along the path it showed you,
//   2. your stone lands (it was in the air while they moved),
//   3. every foe that can still strike, strikes the tile it showed you,
//   4. fire burns,
//   5. new foes arrive and every foe plans (and shows) its next move.
// Nothing is random during a siege, so `preview` can play step 1-4 on a copy
// and show you exactly what ending the turn will do.
import { COLS, ROWS, TILES, CH, SQUADS, FOES, AMMO, TREB_MIN, SIEGES, LAST_STAND, OATHS } from './data.js';

export const N = COLS * ROWS;
export const idx = (x, y) => y * COLS + x;
export const xy = (i) => [i % COLS, Math.floor(i / COLS)];
export const inb = (x, y) => x >= 0 && y >= 0 && x < COLS && y < ROWS;
export const DIRS = [[0, -1], [1, 0], [0, 1], [-1, 0]];
const dist = (a, b) => { const [ax, ay] = xy(a), [bx, by] = xy(b); return Math.abs(ax - bx) + Math.abs(ay - by); };
export { dist };
export function nbrs(i) { const [x, y] = xy(i), out = []; for (const [dx, dy] of DIRS) if (inb(x + dx, y + dy)) out.push(idx(x + dx, y + dy)); return out; }
const INF = 1e9;

export function rng(seed) { let a = seed >>> 0; return () => { a = (a + 0x6d2b79f5) >>> 0; let t = a; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }

// ---------- perks from the Works ----------
export function perksFrom(works) {
  const w = works || {};
  return {
    scatter: w.scatter ? 2 + (w.crew ? 1 : 0) : 0,
    fire: w.fire ? 2 + (w.crew ? 1 : 0) : 0,
    stoneDmg: AMMO.stone.dmg + (w.counter ? 1 : 0),
    range: w.longbow ? 1 : 0,
    masonry: w.masonry ? 1 : 0,
    keep: w.cellars ? 1 : 0,
  };
}

// ---------- setting up ----------
export function siegeDef(id) { return id === LAST_STAND.id ? LAST_STAND : SIEGES.find((s) => s.id === id); }

export function newSiege(id, opts = {}) {
  const def = siegeDef(id);
  const P = perksFrom(opts.works);
  const s = {
    id: def.id, turn: 1, hold: def.hold, phase: 'player', result: null, routed: false,
    tiles: [], units: [], nextId: 1, lob: null, ammo: { stone: Infinity, scatter: P.scatter, fire: P.fire }, stakes: 3, P,
    stats: { kills: 0, lost: 0, lobs: 0, wallsLost: 0, breached: false, keepDmg: 0, engines: 0, enginesKilled: 0, granaryLost: 0, housesLost: 0, trebHit: false, thunder: false },
    seed: (opts.seed >>> 0) || 1, events: [], seen: {},
  };
  def.map.forEach((row, y) => [...row].forEach((ch, x) => {
    const k = CH[ch] || 'grass', T = TILES[k];
    const t = { k, fire: 0, inside: false };
    if (T.hp) { t.hp = T.hp + ((T.tower || T.gate) ? P.masonry : 0) + (T.keep ? (def.keep - T.hp) + P.keep : 0); t.max = t.hp; }
    s.tiles[idx(x, y)] = t;
  }));
  markInside(s);
  for (const [k, x, y] of def.squads) addUnit(s, 'us', k, idx(x, y));
  s.trebAt = s.tiles.findIndex((t) => t.k === 'treb');
  s.keepAt = s.tiles.findIndex((t) => t.k === 'keep');
  arrive(s, 1);
  planAll(s);
  return s;
}

// Inside = everything you can reach from the keep without crossing a wall.
function markInside(s) {
  const k = s.tiles.findIndex((t) => t.k === 'keep');
  const seen = new Set([k]), q = [k];
  while (q.length) {
    const i = q.shift(); s.tiles[i].inside = true;
    for (const j of nbrs(i)) {
      const T = TILES[s.tiles[j].k];
      if (seen.has(j) || T.perch || T.water || s.tiles[j].k === 'rock' || s.tiles[j].k === 'rubble') continue;
      seen.add(j); q.push(j);
    }
  }
}

export function addUnit(s, side, k, at) {
  const D = side === 'us' ? SQUADS[k] : FOES[k];
  const u = { id: s.nextId++, side, k, at, hp: D.hp, max: D.hp, moved: false, acted: false, from: null, intent: null, stag: false, stun: false };
  if (k === 'thunder') u.loaded = false;
  s.units.push(u);
  return u;
}
export const unitAt = (s, i) => s.units.find((u) => u.at === i) || null;
export const unitById = (s, id) => s.units.find((u) => u.id === id) || null;
export const isStruct = (t) => !!TILES[t.k].hp;
export function foeWalkable(t) { const T = TILES[t.k]; return !T.hp && T.walk > 0; }
function usWalkable(t) { const T = TILES[t.k]; return T.perch || (!T.hp && T.walk > 0); }
const moveCost = (t) => (TILES[t.k].walk || 1);

// ---------- arrivals ----------
function waveFor(s, turn) {
  if (s.id === LAST_STAND.id) return lastStandWave(s, turn);
  const def = siegeDef(s.id); return def.waves[turn] || [];
}
function arrive(s, turn) {
  const wave = waveFor(s, turn).concat(s.late || []);
  s.late = [];
  for (const w of wave) {
    const [k, x, y] = w;
    const at = spawnTile(s, idx(x, y == null ? 1 : y));
    if (at < 0) { s.late.push(w); continue; }
    const u = addUnit(s, 'foe', k, at);
    if (FOES[k].engine) s.stats.engines++;
    s.events.push({ e: 'arrive', id: u.id, k, at });
    if (!s.seen[k]) { s.seen[k] = true; s.events.push({ e: 'hint', k }); }
  }
}
function spawnTile(s, want) {
  const ok = (i) => foeWalkable(s.tiles[i]) && !unitAt(s, i) && !s.tiles[i].inside;
  if (ok(want)) return want;
  const [wx, wy] = xy(want);
  let best = -1, bd = INF;
  for (let i = 0; i < N; i++) {
    const [x, y] = xy(i);
    if (!ok(i) || Math.abs(y - wy) > 1) continue;
    const d = Math.abs(x - wx) + Math.abs(y - wy) * 2;
    if (d < bd) { bd = d; best = i; }
  }
  return best;
}

// Last Stand waves: a seeded budget that grows with the turn.
function lastStandWave(s, turn) {
  const L = LAST_STAND, r = rng(s.seed * 7919 + turn * 104729);
  const foes = s.units.filter((u) => u.side === 'foe').length;
  let budget = L.budget(turn), room = L.maxFoes - foes;
  const kinds = Object.keys(L.cost).filter((k) => turn >= L.from[k]);
  const out = [], used = new Set();
  while (budget >= 1 && room > 0) {
    const k = kinds[Math.floor(r() * kinds.length)];
    if (L.cost[k] > budget + 0.01) { if (budget < 1.5) break; continue; }
    let x = Math.floor(r() * COLS); for (let n = 0; n < COLS && used.has(x); n++) x = (x + 1) % COLS;
    used.add(x); out.push([k, x]); budget -= L.cost[k]; room--;
  }
  return out;
}

// ---------- flow fields ----------
// fieldTo(goal, cost): for every tile, the cheapest cost of getting from it to
// a goal tile, where cost(j) is what it costs to step onto j (INF = never).
// Foes walk downhill on these, so a crowd flows around itself.
function fieldTo(goal, cost) {
  const d = new Array(N).fill(INF), done = new Array(N).fill(false);
  for (let i = 0; i < N; i++) if (goal(i)) d[i] = 0;
  const enter = (j) => (goal(j) ? 1 : cost(j)); // stepping onto the goal itself is one blow
  for (;;) {
    let j = -1, best = INF;
    for (let k = 0; k < N; k++) if (!done[k] && d[k] < best) { best = d[k]; j = k; }
    if (j < 0) break;
    done[j] = true;
    const c = enter(j);
    if (c >= INF) continue;
    for (const i of nbrs(j)) if (!done[i] && d[j] + c < d[i]) d[i] = d[j] + c;
  }
  // the cost of going on from i through its neighbour j
  d.via = (j) => { const c = enter(j); return c >= INF || d[j] >= INF ? INF : d[j] + c; };
  return d;
}
const blocked = (t) => TILES[t.k].water || t.k === 'rock';

// The fields each kind of foe follows, built once per planning pass. Walls
// cost the blows it takes to get through them; squads and other foes are
// stepped round where possible.
function fields(s) {
  const sq = new Map(); for (const u of s.units) sq.set(u.at, u);
  const extra = (j) => { const u = sq.get(j); return (u ? (u.side === 'us' ? 3 : 1.5) : 0) + (s.tiles[j].fire ? 1 : 0); };
  const keep = (j) => s.tiles[j].k === 'keep';
  const walk = fieldTo(keep, (j) => { const t = s.tiles[j]; if (blocked(t)) return INF; return (TILES[t.k].hp ? 1 + t.hp : moveCost(t)) + extra(j); });
  const open = (j) => { const t = s.tiles[j]; return foeWalkable(t) ? moveCost(t) + extra(j) : INF; };
  const scale = fieldTo((j) => !!TILES[s.tiles[j].k].wall, open);
  const dock = fieldTo((j) => s.tiles[j].k === 'wall', open);
  const hasGate = s.tiles.some((t) => t.k === 'gate');
  const ram = hasGate ? fieldTo((j) => s.tiles[j].k === 'gate', open) : walk;
  return { walk, scale, dock, ram };
}

// ---------- planning ----------
function occupancy(s) { const m = new Map(); for (const u of s.units) m.set(u.at, u); return m; }

export function planAll(s) {
  // plan in id order; each foe treats earlier foes as standing where they'll end up
  const occ = occupancy(s), F = fields(s);
  for (const f of s.units.filter((u) => u.side === 'foe').sort((a, b) => a.id - b.id)) {
    f.stag = false; f.stun = false;
    occ.delete(f.at);
    f.intent = plan(s, f, occ, F);
    if (f.intent) f.intent.wreck = FOES[f.k].wreck ?? FOES[f.k].dmg;
    occ.set(f.intent ? f.intent.dest : f.at, f);
  }
}

function targetValue(s, i) {
  const t = s.tiles[i], T = TILES[t.k], u = unitAt(s, i);
  if (u && u.side === 'us') return T.perch ? 8 : 6;
  if (!T.hp) return 0;
  if (t.k === 'treb') return 10;
  if (t.k === 'keep') return 7;
  if (t.k === 'tower') return 5;
  if (t.k === 'gate' || t.k === 'granary' || t.k === 'house') return 4;
  if (t.k === 'stakes') return 1;
  return 3;
}

function plan(s, f, occ, F) {
  const D = FOES[f.k], at = f.at;
  const inside = s.tiles[at].inside;
  if (D.ai === 'bombard') {
    if (!f.loaded) {
      // pick a row of three around the best target
      let best = null, bv = -1;
      for (let i = 0; i < N; i++) {
        const [x, y] = xy(i);
        if (x < 1 || x > COLS - 2) continue;
        const v = targetValue(s, idx(x - 1, y)) + targetValue(s, i) * 1.2 + targetValue(s, idx(x + 1, y));
        if (v > bv) { bv = v; best = i; }
      }
      const [x, y] = xy(best);
      f.aim = [idx(x - 1, y), best, idx(x + 1, y)];
      return { kind: 'load', path: [], dest: at, strike: null, tiles: f.aim.slice(), dmg: D.dmg };
    }
    return { kind: 'blast', path: [], dest: at, strike: null, tiles: f.aim.slice(), dmg: D.dmg };
  }
  if (D.ai === 'lob' && !inside) {
    let best = -1, bv = 0;
    for (let i = 0; i < N; i++) {
      const d = dist(at, i);
      if (d < 2 || d > D.range) continue;
      const v = targetValue(s, i) - d * 0.01;
      if (v > bv) { bv = v; best = i; }
    }
    if (best >= 0) return { kind: 'lob', path: [], dest: at, strike: best, dmg: D.dmg };
  }
  if (D.ai === 'shoot' && !inside) {
    // a squad within range now: shoot it
    const inRange = (from) => s.units.filter((u) => u.side === 'us' && dist(from, u.at) <= D.range).sort((a, b) => a.hp - b.hp || dist(from, a.at) - dist(from, b.at))[0];
    const now = inRange(at);
    if (now) return { kind: 'shoot', path: [], dest: at, strike: now.at, dmg: D.dmg };
  }
  let field = F.walk, kind = 'melee';
  if (!inside) {
    if (D.ai === 'scale' && F.scale[at] < INF) { field = F.scale; kind = 'climb'; }
    else if (D.ai === 'dock') { if (F.dock[at] >= INF) return { kind: 'wait', path: [], dest: at, strike: null }; field = F.dock; kind = 'dock'; }
    else if (D.ai === 'ram' && F.ram[at] < INF) { field = F.ram; kind = 'ram'; }
  }
  if (field[at] >= INF) return { kind: 'wait', path: [], dest: at, strike: null };
  const free = (j) => foeWalkable(s.tiles[j]) && !occ.has(j);
  // the best next tile from i, ignoring whether it is free
  const order = (i) => nbrs(i).filter((j) => field.via(j) < INF).sort((a, b) => field.via(a) - field.via(b) || xy(b)[1] - xy(a)[1] || Math.abs(xy(a)[0] - 3) - Math.abs(xy(b)[0] - 3));
  // walk downhill over free ground as far as the move allows
  let left = D.move, cur = at;
  const steps = [];
  let side = 1; // one sidestep a turn, to get round whoever is in front
  for (;;) {
    const ok = (j) => free(j) && moveCost(s.tiles[j]) <= left && !steps.includes(j) && j !== at;
    let n = nbrs(cur).filter((j) => ok(j) && field[j] < field[cur]).sort((a, b) => field[a] - field[b] || xy(b)[1] - xy(a)[1])[0];
    if (n == null && side > 0 && left >= 2) {
      // a level or slightly uphill tile that opens onto free downhill ground
      n = nbrs(cur).filter((j) => ok(j) && field[j] <= field[cur] + 1 && nbrs(j).some((k) => free(k) && k !== cur && field[k] < field[cur]))
        .sort((a, b) => field[a] - field[b])[0];
      if (n != null) side--;
    }
    if (n == null) break;
    left -= moveCost(s.tiles[n]); cur = n; steps.push(n);
    if (D.ai === 'shoot' && s.units.some((u) => u.side === 'us' && dist(cur, u.at) <= D.range)) break;
  }
  if (D.ai === 'shoot' && !inside) {
    const tgt = s.units.filter((u) => u.side === 'us' && dist(cur, u.at) <= D.range).sort((a, b) => a.hp - b.hp)[0];
    return tgt ? { kind: 'shoot', path: steps, dest: cur, strike: tgt.at, dmg: D.dmg } : { kind: 'march', path: steps, dest: cur, strike: null, dmg: D.dmg };
  }
  let strike = null;
  const next = order(cur)[0];
  if (next != null) {
    const t = s.tiles[next], o = occ.get(next);
    if (kind === 'climb' || kind === 'dock') { if (TILES[t.k].wall) strike = next; }
    else if (isStruct(t) || (o && o.side === 'us')) strike = next;
  }
  if (strike == null && (D.ai === 'walk' || inside)) {
    // nothing in the way: hit a squad standing next to it
    const adj = nbrs(cur).map((j) => occ.get(j)).filter((o) => o && o.side === 'us').sort((a, b) => a.hp - b.hp)[0];
    if (adj) strike = adj.at;
  }
  if (strike != null && kind !== 'climb' && kind !== 'dock' && kind !== 'ram') kind = 'melee';
  return { kind: strike == null ? (kind === 'ram' ? 'roll' : 'march') : kind, path: steps, dest: cur, strike, dmg: D.dmg };
}

// ---------- your squads ----------
// Tiles a squad can reach this turn: Map(tile -> {cost, prev}).
export function reach(s, u) {
  const out = new Map();
  if (u.moved || u.side !== 'us') return out;
  const D = SQUADS[u.k], d = new Map([[u.at, 0]]), prev = new Map(), q = [u.at];
  while (q.length) {
    q.sort((a, b) => d.get(a) - d.get(b));
    const i = q.shift();
    for (const j of nbrs(i)) {
      const t = s.tiles[j];
      if (!usWalkable(t)) continue;
      const o = unitAt(s, j);
      if (o && o.side === 'foe') continue;
      const nd = d.get(i) + moveCost(t);
      if (nd > D.move || (d.has(j) && d.get(j) <= nd)) continue;
      d.set(j, nd); prev.set(j, i); q.push(j);
    }
  }
  for (const [j, c] of d) if (j !== u.at && !unitAt(s, j)) out.set(j, { cost: c, prev: prev.get(j) });
  out.prev = prev;
  return out;
}
export function pathTo(s, u, to) {
  const r = reach(s, u), p = [];
  if (!r.has(to)) return null;
  for (let k = to; k !== u.at && k != null; k = r.prev.get(k)) p.unshift(k);
  return p;
}
export function archerRange(s, u) { return SQUADS.archer.range + s.P.range + (s.tiles[u.at].k === 'tower' ? 1 : 0); }

// What a squad can act on from where it stands: [{at, kind}]
export function targets(s, u) {
  if (u.acted || u.side !== 'us') return [];
  const out = [];
  if (u.k === 'archer') {
    const R = archerRange(s, u);
    for (const f of s.units) if (f.side === 'foe' && dist(u.at, f.at) <= R) out.push({ at: f.at, kind: 'shoot' });
  } else if (u.k === 'pike') {
    for (const j of nbrs(u.at)) { const f = unitAt(s, j); if (f && f.side === 'foe') out.push({ at: j, kind: 'shove' }); }
  } else if (u.k === 'mason') {
    for (const j of [u.at, ...nbrs(u.at)]) {
      const t = s.tiles[j], T = TILES[t.k];
      if (T.hp && t.k !== 'keep' && t.hp < t.max) out.push({ at: j, kind: 'mend' });
      else if (t.k === 'rubble' && !unitAt(s, j)) out.push({ at: j, kind: 'raise' });
      else if (s.stakes > 0 && (t.k === 'grass' || t.k === 'road' || t.k === 'court') && !unitAt(s, j) && !t.fire) out.push({ at: j, kind: 'stake' });
    }
  }
  return out;
}

export function move(s, id, to) {
  const u = unitById(s, id);
  if (!u || s.phase !== 'player') return false;
  const p = pathTo(s, u, to);
  if (!p) return false;
  s.events = [{ e: 'move', id, path: [u.at, ...p] }];
  u.from = u.at; u.at = to; u.moved = true;
  return true;
}
export function undo(s, id) {
  const u = unitById(s, id);
  if (!u || !u.moved || u.acted || u.from == null) return false;
  s.events = [{ e: 'move', id, path: [u.at, u.from], undo: true }];
  u.at = u.from; u.from = null; u.moved = false;
  return true;
}

export function act(s, id, at) {
  const u = unitById(s, id);
  if (!u || s.phase !== 'player') return false;
  const tg = targets(s, u).find((t) => t.at === at);
  if (!tg) return false;
  s.events = [];
  const ev = s.events;
  u.acted = true;
  if (tg.kind === 'shoot') {
    const f = unitAt(s, at);
    ev.push({ e: 'shoot', id, at });
    if (FOES[f.k].arrowproof) ev.push({ e: 'block', id: f.id, at });
    else hurt(s, f, SQUADS.archer.dmg, 'arrow');
  } else if (tg.kind === 'shove') {
    const f = unitAt(s, at), [ux, uy] = xy(u.at), [fx, fy] = xy(at);
    ev.push({ e: 'thrust', id, at });
    hurt(s, f, SQUADS.pike.dmg, 'pike');
    if (f.hp > 0) shove(s, f, fx - ux, fy - uy);
  } else if (tg.kind === 'mend') {
    const t = s.tiles[at]; t.hp = Math.min(t.max, t.hp + 1);
    ev.push({ e: 'mend', id, at, hp: t.hp });
  } else if (tg.kind === 'raise') {
    const t = s.tiles[at]; t.k = 'wall'; t.hp = 1; t.max = TILES.wall.hp;
    ev.push({ e: 'raise', id, at });
  } else if (tg.kind === 'stake') {
    const t = s.tiles[at]; s.stakes--; t.prev = t.k; t.k = 'stakes'; t.hp = 1; t.max = 1;
    ev.push({ e: 'stake', id, at });
  }
  return true;
}

function shove(s, f, dx, dy) {
  const ev = s.events;
  f.stag = true;
  if (FOES[f.k].heavy) { ev.push({ e: 'brace', id: f.id }); return; }
  const [x, y] = xy(f.at), nx = x + dx, ny = y + dy;
  const to = inb(nx, ny) ? idx(nx, ny) : -1;
  const t = to >= 0 ? s.tiles[to] : null;
  if (t && TILES[t.k].water) { ev.push({ e: 'push', id: f.id, from: f.at, to }); f.at = to; ev.push({ e: 'drown', id: f.id, at: to }); kill(s, f, 'drown'); return; }
  const o = to >= 0 ? unitAt(s, to) : null;
  if (!t || !foeWalkable(t) || o) {
    ev.push({ e: 'bump', id: f.id, at: f.at, into: to });
    hurt(s, f, 1, 'bump');
    if (o) hurt(s, o, 1, 'bump');
    return;
  }
  ev.push({ e: 'push', id: f.id, from: f.at, to });
  f.at = to;
  if (s.tiles[to].inside) s.stats.breached = true;
}

// ---------- the trebuchet ----------
export function trebReady(s) { return s.trebAt >= 0 && s.tiles[s.trebAt].k === 'treb' && s.phase === 'player'; }
export function canAim(s, at) { return trebReady(s) && dist(s.trebAt, at) >= TREB_MIN; }
export function aim(s, at, ammo) {
  ammo = ammo || 'stone';
  if (!canAim(s, at) || !(s.ammo[ammo] > 0)) return false;
  s.lob = { at, ammo };
  return true;
}
export function clearAim(s) { s.lob = null; }
export function lobTiles(at, ammo) { return ammo === 'stone' ? [at] : [at, ...nbrs(at)]; }

// ---------- damage ----------
function hurt(s, u, n, cause) {
  if (u.hp <= 0 || n <= 0) return;
  u.hp = Math.max(0, u.hp - n);
  s.events.push({ e: 'hurt', id: u.id, n, hp: u.hp, cause });
  if (u.hp <= 0) kill(s, u, cause);
}
function kill(s, u, cause) {
  u.hp = 0;
  s.units = s.units.filter((x) => x !== u);
  s.events.push({ e: 'die', id: u.id, side: u.side, k: u.k, at: u.at, cause });
  if (u.side === 'us') s.stats.lost++;
  else { s.stats.kills++; if (FOES[u.k].engine) s.stats.enginesKilled++; if (u.k === 'thunder') s.stats.thunder = true; }
}
// hit a tile: the unit standing there takes it, else the structure does
function hitTile(s, i, n, src, wreck) {
  const u = unitAt(s, i);
  if (u) { hurt(s, u, n, src); return u; }
  if (wreck != null) n = wreck;
  const t = s.tiles[i];
  if (!TILES[t.k].hp) { s.events.push({ e: 'miss', at: i, src }); return null; }
  t.hp = Math.max(0, t.hp - n);
  if (t.k === 'keep') s.stats.keepDmg += n;
  if (t.k === 'treb') s.stats.trebHit = true;
  s.events.push({ e: 'crack', at: i, n, hp: t.hp, k: t.k, src });
  if (t.hp <= 0 && t.k !== 'keep') {
    const was = t.k;
    if (TILES[was].wall || TILES[was].gate) s.stats.wallsLost++;
    if (was === 'granary') s.stats.granaryLost++;
    if (was === 'house') s.stats.housesLost++;
    t.k = was === 'stakes' ? (t.prev || 'grass') : 'rubble';
    delete t.hp; delete t.max;
    s.events.push({ e: 'break', at: i, was, now: t.k });
  }
  return null;
}

// ---------- the host's turn ----------
export function endTurn(s) {
  if (s.phase !== 'player') return false;
  s.events = [];
  resolve(s);
  if (!s.result) {
    s.turn++;
    if (s.turn > s.hold) { s.result = 'win'; s.phase = 'over'; s.events.push({ e: 'dawn' }); }
    else {
      arrive(s, s.turn);
      const foesLeft = s.units.some((u) => u.side === 'foe');
      const more = s.late.length || Object.keys(siegeDef(s.id).waves || {}).some((t) => +t > s.turn);
      if (!foesLeft && !more && s.id !== LAST_STAND.id) { s.result = 'win'; s.routed = true; s.phase = 'over'; s.events.push({ e: 'rout' }); }
      else {
        planAll(s);
        for (const u of s.units) if (u.side === 'us') { u.moved = false; u.acted = false; u.from = null; }
        s.events.push({ e: 'turn', turn: s.turn });
      }
    }
  }
  return true;
}

function resolve(s) {
  const ev = s.events;
  const foes = () => s.units.filter((u) => u.side === 'foe').sort((a, b) => a.id - b.id);
  // 1. moves
  for (const f of foes()) {
    if (!f.intent || f.stag || !f.intent.path.length) continue;
    const walked = [f.at];
    for (const j of f.intent.path) { if (!foeWalkable(s.tiles[j]) || unitAt(s, j)) break; f.at = j; walked.push(j); }
    if (walked.length > 1) ev.push({ e: 'march', id: f.id, path: walked });
    if (s.tiles[f.at].inside && !s.stats.breached) { s.stats.breached = true; ev.push({ e: 'hint', k: 'inside' }); }
  }
  // 2. the stone lands
  if (s.lob && trebReady(s)) {
    const { at, ammo } = s.lob, A = AMMO[ammo];
    s.ammo[ammo]--;
    ev.push({ e: 'lob', at, ammo, from: s.trebAt }); s.stats.lobs++;
    const dmg = ammo === 'stone' ? s.P.stoneDmg : A.dmg;
    for (const i of lobTiles(at, ammo)) {
      if (ammo === 'fire') {
        const t = s.tiles[i]; if (!TILES[t.k].hp && !TILES[t.k].water) { t.fire = A.burn; ev.push({ e: 'ignite', at: i }); }
      }
      const u = unitAt(s, i);
      if (u && u.side === 'foe') { u.stun = true; if (u.k === 'thunder') { u.loaded = false; } }
      hitTile(s, i, dmg, ammo);
    }
  }
  s.lob = null;
  // 3. strikes
  for (const f of foes()) {
    const I = f.intent;
    if (!I || f.hp <= 0 || !s.units.includes(f)) continue;
    if (f.stag || f.stun) { if (I.strike != null || I.tiles) ev.push({ e: 'spoiled', id: f.id }); continue; }
    if (I.kind === 'load') { f.loaded = true; ev.push({ e: 'load', id: f.id, tiles: I.tiles }); continue; }
    if (I.kind === 'blast') {
      f.loaded = false; ev.push({ e: 'blast', id: f.id, tiles: I.tiles });
      for (const i of I.tiles) hitTile(s, i, I.dmg, 'blast', I.wreck);
      if (s.tiles[s.keepAt].hp <= 0) break;
      continue;
    }
    if (I.strike == null) continue;
    if (I.kind === 'shoot') {
      ev.push({ e: 'arrow', id: f.id, at: I.strike });
      const o = unitAt(s, I.strike);
      if (o && o.side === 'us') hurt(s, o, I.dmg, 'arrow'); else ev.push({ e: 'miss', at: I.strike, src: 'arrow' });
    } else if (I.kind === 'lob') {
      ev.push({ e: 'rock', id: f.id, at: I.strike });
      hitTile(s, I.strike, I.dmg, 'rock', I.wreck);
    } else {
      if (dist(f.at, I.strike) !== 1) { ev.push({ e: 'whiff', id: f.id }); continue; }
      const o = unitAt(s, I.strike), t = s.tiles[I.strike];
      if (o && o.side === 'foe') continue;
      if (I.kind === 'climb' && !o) {
        const [fx, fy] = xy(f.at), [wx, wy] = xy(I.strike), bx = 2 * wx - fx, by = 2 * wy - fy;
        const over = inb(bx, by) ? idx(bx, by) : -1;
        if (!TILES[t.k].hp && foeWalkable(t)) { ev.push({ e: 'march', id: f.id, path: [f.at, I.strike] }); f.at = I.strike; }
        else if (over >= 0 && foeWalkable(s.tiles[over]) && !unitAt(s, over)) { ev.push({ e: 'climb', id: f.id, from: f.at, wall: I.strike, to: over }); f.at = over; }
        else ev.push({ e: 'whiff', id: f.id });
        if (s.tiles[f.at].inside && !s.stats.breached) { s.stats.breached = true; ev.push({ e: 'hint', k: 'inside' }); }
        continue;
      }
      if (I.kind === 'dock' && !o) {
        const [fx, fy] = xy(f.at), [wx, wy] = xy(I.strike), bx = 2 * wx - fx, by = 2 * wy - fy;
        const over = inb(bx, by) ? idx(bx, by) : -1;
        if (TILES[t.k].wall && over >= 0 && foeWalkable(s.tiles[over]) && !unitAt(s, over)) {
          const r = addUnit(s, 'foe', 'raider', over);
          r.intent = null;
          ev.push({ e: 'unload', id: f.id, wall: I.strike, nid: r.id, to: over });
          if (s.tiles[over].inside && !s.stats.breached) { s.stats.breached = true; ev.push({ e: 'hint', k: 'inside' }); }
        } else ev.push({ e: 'whiff', id: f.id });
        continue;
      }
      ev.push({ e: 'strike', id: f.id, at: I.strike, kind: I.kind });
      hitTile(s, I.strike, I.dmg, f.k, I.wreck);
    }
    if (s.tiles[s.keepAt].hp <= 0) break;
  }
  // 4. fire
  for (let i = 0; i < N; i++) {
    const t = s.tiles[i];
    if (!t.fire) continue;
    const u = unitAt(s, i);
    if (u) hurt(s, u, u.side === 'foe' && FOES[u.k].wood ? 2 : 1, 'fire');
    t.fire--;
    if (!t.fire) ev.push({ e: 'douse', at: i });
  }
  if (s.tiles[s.keepAt].hp <= 0) { s.result = 'loss'; s.phase = 'over'; ev.push({ e: 'fall' }); }
}

// ---------- preview: what ending the turn now would do ----------
export function clone(s) {
  const c = JSON.parse(JSON.stringify(s, (k, v) => (v === Infinity ? '__inf' : v)), (k, v) => (v === '__inf' ? Infinity : v));
  return c;
}
export function preview(s) {
  const c = clone(s);
  c.events = [];
  c.phase = 'player';
  resolve(c);
  return { after: c, events: c.events };
}

// ---------- the end ----------
export function oathsKept(s) {
  const st = s.stats, def = siegeDef(s.id);
  const test = {
    noLoss: () => st.lost === 0,
    walls: () => st.wallsLost === 0,
    sealed: () => !st.breached,
    keep: () => st.keepDmg === 0,
    granary: () => st.granaryLost === 0,
    houses: () => st.housesLost === 0,
    engines: () => st.engines > 0 && st.enginesKilled >= st.engines,
    treb: () => !st.trebHit,
    thunder: () => st.thunder,
  };
  return (def.oaths || []).map((o) => ({ id: o, text: OATHS[o], kept: s.result === 'win' && test[o]() }));
}
// seals: one for holding, one per oath kept (only on a win)
export function sealsEarned(s) {
  if (s.result !== 'win') return [false, false, false];
  const o = oathsKept(s);
  return [true, !!(o[0] && o[0].kept), !!(o[1] && o[1].kept)];
}
// a plain-words line for a foe's plan, for the info card
export function describeIntent(s, f) {
  const I = f.intent;
  if (!I) return 'Just arrived.';
  if (f.stag) return 'Staggered: loses this turn.';
  const tn = (i) => { const u = unitAt(s, i); if (u && u.side === 'us') return 'your ' + SQUADS[u.k].name.toLowerCase(); return 'the ' + (TILES[s.tiles[i].k].name || 'ground').toLowerCase(); };
  const hit = I.strike != null && unitAt(s, I.strike) ? I.dmg : (I.wreck ?? I.dmg);
  switch (I.kind) {
    case 'load': return 'Loading. Next turn it blasts the three marked tiles.';
    case 'blast': return `Blasts the three marked tiles for ${I.dmg} at the end of this turn.`;
    case 'shoot': return `${I.path.length ? 'Moves, then shoots' : 'Shoots'} at ${tn(I.strike)} for ${I.dmg}. Move off the marked tile to dodge.`;
    case 'lob': return `Lobs a rock at ${tn(I.strike)} for ${I.dmg}.`;
    case 'climb': return `Climbs ${tn(I.strike)}${unitAt(s, I.strike) ? ' (blocked: attacks it)' : ' into your courtyard'}.`;
    case 'dock': return unitAt(s, I.strike) ? `Attacks ${tn(I.strike)} on the wall.` : 'Drops a raider over the wall.';
    case 'ram': return `Rams ${tn(I.strike)} for ${hit}.`;
    case 'melee': return `${I.path.length ? 'Moves, then hits' : 'Hits'} ${tn(I.strike)} for ${hit}.`;
    case 'wait': return 'Blocked: waits.';
    default: return 'Marches closer.';
  }
}
