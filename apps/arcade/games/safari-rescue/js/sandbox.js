// Ready-made parks: habitats built for a species (the right fence, room,
// water, shade, food, mud or a pool), a trail out to each, and a full
// sandbox park with every species, visitor buildings and staff. Used by the
// sandbox start and by the bots. Pure: no DOM.
import { TOOLS, SPECIES, SANDBOX_MONEY, T } from './data.js';
import * as G from './grid.js';
import * as Z from './animals.js';
import { makeCrew, hire } from './staff.js';
import { makeEcon } from './economy.js';
import { makeCrowd } from './visitors.js';

// a w x h rectangle of dry land with nothing built on it, clear of other
// habitats; scenery on its edge is cleared for the fence, scenery inside stays
const free = (park, x, y) => G.inMap(park, x, y) && park.terrain[G.idx(park, x, y)] !== T.WATER && !park.build[G.idx(park, x, y)];
export function findRect(park, w, h, taken, from = 'tl') {
  const ys = [...Array(Math.max(0, park.h - h - 2))].map((_, k) => 1 + k), xs = [...Array(Math.max(0, park.w - w - 2))].map((_, k) => 1 + k);
  if (from.includes('b')) ys.reverse();
  if (from.includes('r')) xs.reverse();
  for (const y of ys) for (const x of xs) {
    let ok = true;
    for (let yy = y - 1; yy <= y + h && ok; yy++) for (let xx = x - 1; xx <= x + w && ok; xx++) if (taken.has(G.idx(park, xx, yy))) ok = false;
    for (let yy = y; ok && yy < y + h; yy++) for (let xx = x; ok && xx < x + w; xx++) if (!free(park, xx, yy)) ok = false;
    if (ok) { for (let yy = y - 1; yy <= y + h; yy++) for (let xx = x - 1; xx <= x + w; xx++) taken.add(G.idx(park, xx, yy)); return { x, y, w, h }; }
  }
  return null;
}
export function ring(park, tool, r) {
  const cells = [];
  for (let k = 0; k < r.w; k++) cells.push({ x: r.x + k, y: r.y }, { x: r.x + k, y: r.y + r.h - 1 });
  for (let k = 1; k < r.h - 1; k++) cells.push({ x: r.x, y: r.y + k }, { x: r.x + r.w - 1, y: r.y + k });
  for (const c of cells) park.scen[G.idx(park, c.x, c.y)] = 0;
  G.place(park, tool, cells);
}
// put an object at the first free spot inside the rectangle, scanning from a corner
export function put(park, tool, r, from = 'tl') {
  const t = TOOLS[tool];
  const xs = [...Array(Math.max(0, r.w - 2 - t.w + 1))].map((_, k) => r.x + 1 + k), ys = [...Array(Math.max(0, r.h - 2 - t.h + 1))].map((_, k) => r.y + 1 + k);
  if (from.includes('r')) xs.reverse();
  if (from.includes('b')) ys.reverse();
  for (const y of ys) for (const x of xs) if (G.canPlace(park, tool, x, y, 1e9).ok) { G.place(park, tool, [{ x, y }]); return true; }
  return false;
}

// Build one habitat for a species and bring a group in. Returns the group
// (and the habitat's rectangle as group.rect).
export function settle(park, zoo, species, cared, taken, from = 'tl') {
  const sp = SPECIES[species], [na, nc] = sp.arrive, n = na + nc;
  const area = cared ? Math.ceil(sp.space * (na + nc * 0.4) * 1.3) : Math.max(6, Math.ceil(sp.space * n * 0.25));
  const side = Math.ceil(Math.sqrt(area)) + 2;
  const r = findRect(park, side + (cared ? 1 : 0), side, taken, from);
  if (!r) throw new Error(`no room for ${species}`);
  ring(park, cared ? { standard: 'fence', strong: 'strong', tall: 'tall' }[sp.fence] : 'fence', r);
  if (cared) {
    put(park, sp.cool.includes('pool') ? 'pool' : 'trough', r, 'tl');
    put(park, 'shelter', r, 'br');
    if (sp.cool.includes('wallow')) put(park, 'wallow', r, 'bl');
    if (sp.food.includes('feeder')) put(park, 'hay', r, 'tr');
    if (sp.food.includes('browse')) { put(park, 'browse', r, 'tr'); put(park, 'browse', r, 'bl'); }
    if (species === 'rhino') put(park, 'rocks', r, 'br');
  }
  const reg = park.regions.id[G.idx(park, r.x + 1, r.y + 1)];
  const group = Z.arrive(park, zoo, species, reg, { origin: 'arrival' });
  group.rect = r;
  return group;
}

// Lay a trail from beside a habitat's fence to the nearest trail, the
// shortest way round anything in the way. Returns the tiles laid.
export function connectTrail(park, r) {
  const { w, h } = park, n = w * h, prev = new Int32Array(n).fill(-2), q = [];
  const isTrail = (i) => park.build[i] === 1 || park.build[i] === 4;
  for (let x = r.x - 1; x <= r.x + r.w; x++) for (let y = r.y - 1; y <= r.y + r.h; y++) {
    if (x !== r.x - 1 && x !== r.x + r.w && y !== r.y - 1 && y !== r.y + r.h) continue;
    if (!G.inMap(park, x, y)) continue;
    const i = G.idx(park, x, y);
    if (isTrail(i)) return [];
    if (G.canPlace(park, 'path', x, y, 1e9).ok) { prev[i] = -1; q.push(i); }
  }
  let found = -1;
  for (let head = 0; head < q.length && found < 0; head++) {
    const i = q[head], x = i % w, y = (i / w) | 0;
    for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
      const nx = x + dx, ny = y + dy;
      if (!G.inMap(park, nx, ny)) continue;
      const j = G.idx(park, nx, ny);
      if (prev[j] !== -2) continue;
      if (isTrail(j)) { found = i; break; }
      if (!G.canPlace(park, 'path', nx, ny, 1e9).ok) continue;
      prev[j] = i; q.push(j);
    }
  }
  if (found < 0) return [];
  const cells = [];
  for (let i = found; i >= 0; i = prev[i]) cells.push({ x: i % w, y: (i / w) | 0 });
  G.place(park, 'path', cells);
  return cells;
}
// the free spot touching a trail nearest to (x, y), in tiles
export function besideTrail(park, tool, x, y, money = 1e9) {
  let best = null, bd = 1e9;
  for (let ty = 1; ty < park.h - 1; ty++) for (let tx = 1; tx < park.w - 1; tx++) {
    const d = Math.hypot(tx - x, ty - y);
    if (d >= bd) continue;
    if (G.canPlace(park, tool, tx, ty, money).ok) { bd = d; best = { x: tx, y: ty }; }
  }
  if (best) G.place(park, tool, [best]);
  return best;
}

// A sandbox park: the starting herd plus a habitat for each other species,
// trails to them, a deck and a sign at each, a kiosk, toilets and benches by
// the lodge, a vet hut and a ranger post, and a team of staff.
export function makeSandbox(seed = 1) {
  const park = G.makePark(seed);
  park.money = 1e9;
  const zoo = Z.makeZoo(seed + 11);
  const hb = G.START.habitat;
  Z.startHerd(park, zoo, park.regions.id[G.idx(park, hb.x0 + 3, hb.y1 - 3)], 6);
  const taken = new Set();
  for (let y = hb.y0 - 1; y <= hb.y1 + 1; y++) for (let x = hb.x0 - 1; x <= hb.x1 + 1; x++) taken.add(G.idx(park, x, y));
  // keep the trail's edges and the lodge clear
  for (let i = 0; i < park.build.length; i++) if (park.build[i] === 1 || park.build[i] === 4 || park.build[i] === 19) taken.add(i);
  const corners = { elephant: 'br', giraffe: 'tr', rhino: 'bl', warthog: 'tl' };
  for (const sp of ['elephant', 'giraffe', 'rhino', 'warthog']) {
    let g;
    try { g = settle(park, zoo, sp, true, taken, corners[sp]); } catch { continue; }
    const path = connectTrail(park, g.rect);
    // a deck on the fence where the new trail meets it, and a sign beside it
    const c = path[path.length - 1] || { x: g.rect.x, y: g.rect.y + g.rect.h };
    besideTrail(park, 'deck', c.x, c.y);
    besideTrail(park, 'sign', c.x, c.y);
  }
  // the starting habitat gets a deck too
  besideTrail(park, 'deck', 12, hb.y1 + 2);
  const L = G.START.lodge;
  besideTrail(park, 'kiosk', L.x + 6, L.y);
  besideTrail(park, 'toilets', L.x + 9, L.y);
  for (const [x, y] of [[20, 26], [30, 24], [44, 26], [52, 30]]) besideTrail(park, 'bench', x, y);
  // rescues: a vet hut and a ranger post along the trail from the gate
  besideTrail(park, 'vet', L.x + 13, L.y);
  besideTrail(park, 'ranger', L.x + 18, L.y - 3);
  park.undo = [];
  park.money = SANDBOX_MONEY;
  const crew = makeCrew(seed + 21);
  for (const k of ['keeper', 'keeper', 'vet', 'ranger', 'guide']) hire(crew, park, k);
  return { park, zoo, crew, econ: makeEcon(), crowd: makeCrowd(seed + 31) };
}
