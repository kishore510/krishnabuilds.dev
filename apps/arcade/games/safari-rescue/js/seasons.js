// The seasons' events: the waterhole shrinking in the dry season's drought,
// the first rain of the wet season, and a migrating herd that passes over
// open ground on a few wet-season days. Pure: no DOM. Everything follows
// from the sky (sky.js gives `drought` 0..1 and `migration`), so nothing
// here is saved except which events have already been announced.
import { TILE, SEASONS, SPECIES } from './data.js';
import { START, idx, inMap, barrier, rng } from './grid.js';
import { makeZoo, newAnimal, frolic } from './animals.js';

export function makeSeasons(seed = 13) {
  return { seed, dried: -1, rainSeason: 0, droughtSaid: -1, migSaid: -1, wave: null, wild: [], events: [] };
}

// ---------- the drought ----------
// The waterhole's tiles, each with how far from the middle it is (0..1).
let holeCache = null;
function holeTiles(park) {
  if (holeCache && holeCache.seed === park.seed) return holeCache.list;
  const wh = START.waterhole, list = [];
  for (let y = 0; y < park.h; y++) for (let x = 0; x < park.w; x++) {
    const ex = (x + 0.5 - wh.cx) / wh.rx, ey = (y + 0.5 - wh.cy) / wh.ry, r = Math.sqrt(ex * ex + ey * ey);
    if (r < 1) list.push({ i: idx(park, x, y), r });
  }
  holeCache = { seed: park.seed, list };
  return list;
}
// How much of the waterhole is left (0..1 of its size) at this drought.
export const waterLeft = (drought) => Math.max(0, 1 - drought);
// Dry out the rim tiles; the animals lose those drinking spots.
export function applyDrought(park, zoo, drought) {
  const left = waterLeft(drought);
  let n = 0;
  for (const { i, r } of holeTiles(park)) {
    const dry = r >= left ? 1 : 0;
    if (park.dried[i] !== dry) { park.dried[i] = dry; n++; }
  }
  if (n && zoo) zoo.dirty = true;
  return n;
}

// ---------- the migration ----------
// A route from the north edge to the south edge over open ground (no
// fences, buildings or water; trails and scenery are fine), keeping to a
// lane a few tiles in from the east edge, where it can be seen. Returns
// tile points, or null if the park leaves no way through.
export function migrationRoute(park) {
  const { w, h } = park, n = w * h, cost = new Float32Array(n).fill(Infinity), prev = new Int32Array(n).fill(-1);
  const reg = park.regions;
  const ok = (i) => !barrier(park, i) && reg.open[reg.id[i]] && (park.obj[i] < 0);
  const lane = w - 7, off = (x) => Math.abs(x - lane);
  const open = [];
  for (let x = (w / 2) | 0; x < w; x++) { const i = idx(park, x, 0); if (ok(i)) { cost[i] = off(x) * 0.3; open.push(i); } }
  // a simple Dijkstra (the grid is small)
  const done = new Uint8Array(n);
  let end = -1;
  while (open.length) {
    let bi = 0; for (let k = 1; k < open.length; k++) if (cost[open[k]] < cost[open[bi]]) bi = k;
    const i = open[bi]; open[bi] = open[open.length - 1]; open.pop();
    if (done[i]) continue; done[i] = 1;
    const x = i % w, y = (i / w) | 0;
    if (y === h - 1) { end = i; break; }
    for (const [dx, dy] of [[0, 1], [1, 0], [-1, 0], [0, -1], [1, 1], [-1, 1]]) {
      const nx = x + dx, ny = y + dy;
      if (!inMap(park, nx, ny)) continue;
      const j = idx(park, nx, ny);
      if (done[j] || !ok(j)) continue;
      // diagonal steps must not cut a corner
      if (dx && dy && (!ok(idx(park, x + dx, y)) || !ok(idx(park, x, y + dy)))) continue;
      const c = cost[i] + (dx && dy ? 1.42 : 1) + off(nx) * 0.06 + (dy < 0 ? 2 : 0);
      if (c < cost[j]) { cost[j] = c; prev[j] = i; open.push(j); }
    }
  }
  if (end < 0) return null;
  const pts = [];
  for (let i = end; i >= 0; i = prev[i]) pts.push({ x: (i % w + 0.5) * TILE, y: (((i / w) | 0) + 0.5) * TILE });
  pts.reverse();
  // walk on from off the top edge and off the bottom one
  pts.unshift({ x: pts[0].x, y: -3 * TILE });
  pts.push({ x: pts[pts.length - 1].x, y: (h + 3) * TILE });
  return pts;
}
function pointAt(route, s) {
  let k = 0;
  while (k < route.length - 2 && s > route[k + 1].d) k++;
  const a = route[k], b = route[k + 1], t = Math.max(0, Math.min(1, (s - a.d) / Math.max(1, b.d - a.d)));
  return { x: a.x + (b.x - a.x) * t, y: a.y + (b.y - a.y) * t, dx: b.x - a.x, dy: b.y - a.y };
}
// Start a wave: zebras in a loose column, an elephant family at the back.
function startWave(st, park, day) {
  const pts = migrationRoute(park);
  if (!pts) return null;
  let d = 0; pts[0].d = 0;
  for (let k = 1; k < pts.length; k++) { d += Math.hypot(pts[k].x - pts[k - 1].x, pts[k].y - pts[k - 1].y); pts[k].d = d; }
  const r = rng(st.seed * 977 + day), zoo = makeZoo(st.seed + day), M = SEASONS.migration, wild = [];
  const add = (species, calf, gap) => {
    const a = newAnimal(zoo, { species, calf, x: 0, y: 0, origin: 'wild' });
    a.id = -(wild.length + 1); a.wild = true;
    a.s = -gap; a.side = (r() - 0.5) * 2.4 * TILE; a.state = 'walk'; a.dur = 4 + r() * 10; a.st = 0; a.health = 1;
    wild.push(a);
  };
  let gap = 0;
  for (let k = 0; k < M.zebras; k++) { gap += 18 + r() * 26; add('zebra', k > 2 && r() < 0.25, gap); }
  gap += 90;
  for (let k = 0; k < M.elephants; k++) { gap += 50 + r() * 30; add('elephant', false, gap); }
  add('elephant', true, gap - 30);
  return { day, route: pts, length: d, wild };
}
function stepWave(wave, dt, r) {
  let out = 0;
  for (const a of wave.wild) {
    const sp = SPECIES[a.species], stride = a.calf ? sp.stride * 0.7 : sp.stride;
    a.st += dt;
    // walk, with stops to graze; a calf keeps close to the one in front
    if (a.st > a.dur) { a.st = 0; if (a.state === 'walk') { a.state = 'graze'; a.dur = 2 + r() * 6; } else { a.state = 'walk'; a.dur = 6 + r() * 12; } }
    const behind = wave.wild.filter((b) => b !== a && b.s > a.s && b.s - a.s < 30).length;
    const go = a.state === 'walk' || a.s < 0 || behind === 0 && a.s < wave.wild[0].s - 160;
    const target = go ? sp.walk * (a.calf ? 1.05 : 1) : 0;
    a.speed += (target - a.speed) * Math.min(1, dt * 3);
    if (go && a.state === 'graze') a.state = 'walk';
    a.s += a.speed * dt;
    const p = pointAt(wave.route, Math.max(0, a.s)), len = Math.hypot(p.dx, p.dy) || 1;
    a.x = p.x + (-p.dy / len) * a.side; a.y = p.y + (p.dx / len) * a.side;
    if (Math.abs(p.dx) > 4) a.face = p.dx > 0 ? 1 : -1;
    a.gait = (a.gait + (a.speed * dt) / stride) % 1;
    a.blink -= dt; if (a.blink < -0.14) a.blink = 2 + r() * 4;
    if (a.s > wave.length) out++;
  }
  return out === wave.wild.length;
}

// ---------- the step ----------
// Call every sim step. Events: { kind: 'drought' | 'rains' | 'migration' |
// 'herdGone' | 'blocked' }.
export function stepSeasons(st, park, zoo, sky, dt) {
  // the waterhole follows the drought in steps of a tenth
  const lvl = Math.round(sky.drought * 10) / 10;
  if (lvl !== st.dried) { st.dried = lvl; applyDrought(park, zoo, lvl); }
  if (sky.drought > 0.45 && st.droughtSaid !== sky.season) { st.droughtSaid = sky.season; st.events.push({ kind: 'drought', first: sky.season === 0 }); }
  // the first real rain of each wet season
  if (sky.wet && sky.rain > 0.3 && st.rainSeason !== sky.season) {
    st.rainSeason = sky.season;
    const n = zoo ? frolic(park, zoo) : 0;
    st.events.push({ kind: 'rains', n });
  }
  // the migration: a wave a day, setting out mid-morning
  if (sky.migration && !st.wave && sky.tod > 0.34 && sky.tod < 0.6 && st.lastWave !== sky.day) {
    st.lastWave = sky.day;
    st.wave = startWave(st, park, sky.day);
    if (st.migSaid !== sky.season) { st.migSaid = sky.season; st.events.push({ kind: st.wave ? 'migration' : 'blocked' }); }
  }
  if (st.wave) {
    if (!st.r) st.r = rng(st.seed);
    if (stepWave(st.wave, dt, st.r)) { st.wave = null; st.events.push({ kind: 'herdGone' }); }
  }
  st.wild = st.wave ? st.wave.wild : [];
  if (st.events.length > 20) st.events.splice(0, st.events.length - 20);
}
export const seasonsToSave = (st) => ({ rainSeason: st.rainSeason, droughtSaid: st.droughtSaid, migSaid: st.migSaid, lastWave: st.lastWave ?? -1 });
export function seasonsFromSave(s, seed) {
  const st = makeSeasons(seed);
  if (s && typeof s === 'object') for (const k of ['rainSeason', 'droughtSaid', 'migSaid', 'lastWave']) if (Number.isInteger(s[k])) st[k] = s[k];
  return st;
}
