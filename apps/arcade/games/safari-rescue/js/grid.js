// The park's tile grid: terrain, scenery, what you have built, the placement
// rules, undo, and which tiles make up each fenced habitat. Pure: no DOM.
import { TILE, MAP_W, MAP_H, T, SC, B, TOOLS, REMOVE_REFUND, CLEAR_COST, AREA_MAX, START_MONEY, isFenceCode, isTrailCode, FENCE_KIND, PLOTS, PLOT_ORDER, PLOT_SPLIT } from './data.js';

const LINE_CODES = [B.PATH, B.FENCE, B.STRONG, B.TALL];
const CODE_TOOL = { [B.PATH]: 'path', [B.FENCE]: 'fence', [B.STRONG]: 'strong', [B.TALL]: 'tall' };

export function rng(seed) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

// smooth value noise in 0..1
function hash2(x, y, s) { let h = Math.imul(x, 374761393) + Math.imul(y, 668265263) + Math.imul(s, 1442695041); h = Math.imul(h ^ (h >>> 13), 1274126177); return ((h ^ (h >>> 16)) >>> 0) / 4294967296; }
export function noise(x, y, s) {
  const xi = Math.floor(x), yi = Math.floor(y), xf = x - xi, yf = y - yi;
  const u = xf * xf * (3 - 2 * xf), v = yf * yf * (3 - 2 * yf);
  const a = hash2(xi, yi, s), b = hash2(xi + 1, yi, s), c = hash2(xi, yi + 1, s), d = hash2(xi + 1, yi + 1, s);
  return a + (b - a) * u + (c - a) * v + (a - b - c + d) * u * v;
}

// The river's centre line, in tiles, as a function of the tile row (fractional).
export function riverX(park, y) { const p = park.riverP; return 37.5 + 3.2 * Math.sin(y * 0.16 + p[0]) + 1.6 * Math.sin(y * 0.41 + p[1]); }
export const RIVER_HALF = 1.35; // half width in tiles

// The starting park: where the gate, main trail, bridge, first habitat,
// its waterhole and trough sit. Kept as data so tests and the herd use it.
export const START = {
  gate: { x: 0, y: 33 },
  trail: [[0, 33], [9, 33], [9, 27], [27, 27], [27, 25], [46, 25], [46, 31], [63, 31]],
  spur: [[9, 27], [9, 23]],
  habitat: { x0: 2, y0: 4, x1: 22, y1: 21, name: 'Grassland Plains' },
  waterhole: { cx: 15.5, cy: 9.5, rx: 3.1, ry: 2.0 },
  trough: { x: 5, y: 17 },
  shadeTrees: [[18, 16], [6, 8], [20, 7]],
  lodge: { x: 3, y: 31 }, // 3 x 2, its front on the trail by the gate
};

export const idx = (park, x, y) => y * park.w + x;
export const inMap = (park, x, y) => x >= 0 && y >= 0 && x < park.w && y < park.h;

export function makePark(seed = 1) {
  const w = MAP_W, h = MAP_H, n = w * h;
  const r = rng(seed);
  const park = {
    seed, w, h,
    terrain: new Uint8Array(n), scen: new Uint8Array(n), build: new Uint8Array(n), obj: new Int32Array(n).fill(-1),
    variant: new Uint8Array(n), // per-tile random for drawing
    objects: new Map(), nextId: 1,
    wear: new Float32Array(n), // fence tiles wear down (rangers mend them)
    money: START_MONEY, undo: [], rev: 0, time: 0,
    riverP: [r() * 6.28, r() * 6.28],
    regions: null,
    plot: new Uint8Array(n),  // which plot each tile is in (an index into PLOT_ORDER)
    extra: new Uint8Array(n), // scenery that the plots' looks added (phase 5)
    cleared: new Set(), // tiles whose scenery was cleared by hand (saved)
    dried: new Uint8Array(n), // waterhole tiles dried out in the drought (seasons.js)
    land: new Set(PLOT_ORDER), // plots owned; a story park starts with home only (startLand)
  };
  // terrain
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    const i = y * w + x;
    park.variant[i] = (r() * 256) | 0;
    const n1 = noise(x * 0.13, y * 0.13, seed), n2 = noise(x * 0.21 + 40, y * 0.21, seed + 7);
    let t = T.GRASS;
    if (n1 > 0.68) t = T.DRY; else if (n2 > 0.66) t = T.TALL;
    const d = Math.abs(x + 0.5 - riverX(park, y + 0.5));
    if (d < RIVER_HALF) t = T.WATER;
    else if (d < RIVER_HALF + 1.2 && t === T.DRY) t = T.GRASS; // greener by the river
    const wh = START.waterhole, ex = (x + 0.5 - wh.cx) / wh.rx, ey = (y + 0.5 - wh.cy) / wh.ry;
    if (ex * ex + ey * ey < 1) t = T.WATER;
    park.terrain[i] = t;
  }
  // built at the start (not in the undo history)
  const lay = (pts, code) => {
    for (let k = 1; k < pts.length; k++) {
      const [ax, ay] = pts[k - 1], [bx, by] = pts[k];
      const sx = Math.sign(bx - ax), sy = Math.sign(by - ay);
      for (let x = ax, y = ay; ; x += sx, y += sy) {
        const i = idx(park, x, y);
        park.build[i] = park.terrain[i] === T.WATER ? B.BRIDGE : code;
        if (x === bx && y === by) break;
      }
    }
  };
  lay(START.trail, B.PATH); lay(START.spur, B.PATH);
  const hb = START.habitat;
  for (let x = hb.x0; x <= hb.x1; x++) { park.build[idx(park, x, hb.y0)] = B.FENCE; park.build[idx(park, x, hb.y1)] = B.FENCE; }
  for (let y = hb.y0; y <= hb.y1; y++) { park.build[idx(park, hb.x0, y)] = B.FENCE; park.build[idx(park, hb.x1, y)] = B.FENCE; }
  addObject(park, 'trough', START.trough.x, START.trough.y);
  // scenery: acacias, bushes and boulders, kept off water, builds and the trail's edges
  const free = (x, y, pad) => {
    for (let yy = y - pad; yy <= y + pad; yy++) for (let xx = x - pad; xx <= x + pad; xx++) {
      if (!inMap(park, xx, yy)) continue;
      const i = idx(park, xx, yy);
      if (park.build[i] || park.scen[i]) return false;
      if (xx === x && yy === y && park.terrain[i] === T.WATER) return false;
    }
    return true;
  };
  for (const [x, y] of START.shadeTrees) park.scen[idx(park, x, y)] = SC.TREE;
  const scatter = (code, count, pad) => {
    for (let k = 0, tries = 0; k < count && tries < count * 40; tries++) {
      const x = 1 + ((r() * (w - 2)) | 0), y = 1 + ((r() * (h - 2)) | 0);
      if (!free(x, y, pad)) continue;
      const i = idx(park, x, y);
      if (code === SC.TREE && park.terrain[i] === T.DRY && r() < 0.5) continue;
      park.scen[i] = code; k++;
    }
  };
  scatter(SC.TREE, 34, 1);
  scatter(SC.ROCK, 14, 1);
  scatter(SC.BUSH, 70, 0);
  // keep the habitat roomy: no rocks inside, and only a few bushes
  for (let y = hb.y0 + 1; y < hb.y1; y++) for (let x = hb.x0 + 1; x < hb.x1; x++) {
    const i = idx(park, x, y);
    if (park.scen[i] === SC.ROCK || (park.scen[i] === SC.BUSH && park.variant[i] % 3)) park.scen[i] = SC.NONE;
    if (park.scen[i] === SC.TREE && !START.shadeTrees.some(([a, b]) => a === x && b === y)) park.scen[i] = SC.NONE;
  }
  // the lodge by the gate (after the scenery, so older parks keep theirs)
  placeLodge(park);
  // the plots, and the looks of the land across the river (phase 5: its own
  // random stream, after everything else, so older parks keep their scenery)
  plotLooks(park, seed);
  park.regions = computeRegions(park);
  return park;
}

// ---------- land ----------
// Which plot a tile is in: west of the river is home; east of it, the woods
// above PLOT_SPLIT and the hill below.
export function plotAt(park, x, y) {
  if (x + 0.5 <= riverX(park, y + 0.5)) return 0;
  return y < PLOT_SPLIT ? 1 : 2;
}
export const plotId = (park, x, y) => PLOT_ORDER[park.plot[idx(park, x, y)]];
export const owns = (park, x, y) => park.land.has(plotId(park, x, y));
export const startLand = (park) => { park.land = new Set(['home']); park.rev++; };
export function buyPlot(park, id) {
  const P = PLOTS[id];
  if (!P || park.land.has(id)) return { ok: false, why: 'Already yours' };
  if (park.money < P.cost) return { ok: false, why: 'Not enough money' };
  park.money -= P.cost; park.land.add(id); park.rev++;
  return { ok: true, cost: P.cost };
}
function plotLooks(park, seed) {
  const r = rng(seed * 31 + 977), { w, h } = park;
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) park.plot[idx(park, x, y)] = plotAt(park, x, y);
  const clear = (x, y, pad) => {
    for (let yy = y - pad; yy <= y + pad; yy++) for (let xx = x - pad; xx <= x + pad; xx++) {
      if (!inMap(park, xx, yy)) continue;
      const i = idx(park, xx, yy);
      if (park.build[i] || park.obj[i] >= 0 || park.scen[i]) return false;
      if (xx === x && yy === y && park.terrain[i] === T.WATER) return false;
    }
    return true;
  };
  for (let y = 1; y < h - 1; y++) for (let x = 1; x < w - 1; x++) {
    const i = idx(park, x, y), look = PLOTS[PLOT_ORDER[park.plot[i]]].look, v = r();
    if (park.terrain[i] === T.WATER) continue;
    if (look === 'woods') {
      if (park.terrain[i] === T.DRY) park.terrain[i] = T.GRASS; // green by the river
      if (v < 0.075 && clear(x, y, 1)) { park.scen[i] = SC.TREE; park.extra[i] = 1; }
      else if (v > 0.95 && clear(x, y, 0)) { park.scen[i] = SC.BUSH; park.extra[i] = 1; }
    } else if (look === 'kopje') {
      if (park.terrain[i] === T.GRASS && noise(x * 0.3, y * 0.3, seed + 5) > 0.55) park.terrain[i] = T.DRY;
      if (v < 0.07 && clear(x, y, 0)) { park.scen[i] = SC.ROCK; park.extra[i] = 1; }
    }
  }
}

function placeLodge(park) {
  const L = START.lodge, t = TOOLS.lodge;
  for (let y = L.y; y < L.y + t.h; y++) for (let x = L.x; x < L.x + t.w; x++) {
    const i = idx(park, x, y);
    if (park.build[i] || park.terrain[i] === T.WATER) return null;
  }
  for (let y = L.y; y < L.y + t.h; y++) for (let x = L.x; x < L.x + t.w; x++) park.scen[idx(park, x, y)] = SC.NONE;
  return addObject(park, 'lodge', L.x, L.y);
}
export const lodgeOf = (park) => { for (const o of park.objects.values()) if (o.kind === 'lodge') return o; return null; };

function addObject(park, kind, x, y, id, extra) {
  const t = TOOLS[kind];
  const o = { id: id || park.nextId++, kind, x, y, w: t.w, h: t.h };
  if (t.fill) o.fill = 1;
  if (kind === 'tree') o.born = park.time || 0;
  if (extra) Object.assign(o, extra);
  if (o.id >= park.nextId) park.nextId = o.id + 1;
  park.objects.set(o.id, o);
  for (let yy = y; yy < y + o.h; yy++) for (let xx = x; xx < x + o.w; xx++) { const i = idx(park, xx, yy); park.build[i] = t.code; park.obj[i] = o.id; }
  return o;
}
function dropObject(park, o) {
  park.objects.delete(o.id);
  for (let yy = o.y; yy < o.y + o.h; yy++) for (let xx = o.x; xx < o.x + o.w; xx++) { const i = idx(park, xx, yy); park.build[i] = B.NONE; park.obj[i] = -1; }
}

// ---------- the placement rules ----------
// Tiles round a footprint: straight neighbours (`diag` adds the corners).
function around(park, x, y, w, h, diag, test) {
  for (let yy = y - 1; yy <= y + h; yy++) for (let xx = x - 1; xx <= x + w; xx++) {
    const inside = xx >= x && xx < x + w && yy >= y && yy < y + h;
    if (inside || !inMap(park, xx, yy)) continue;
    const corner = (xx < x || xx >= x + w) && (yy < y || yy >= y + h);
    if (corner && !diag) continue;
    if (test(idx(park, xx, yy))) return true;
  }
  return false;
}
export const touchesTrail = (park, x, y, w, h) => around(park, x, y, w, h, false, (i) => isTrailCode(park.build[i]));
// `rules` false skips what only matters when building by hand (a save being restored)
// what clearing a tile costs (0: nothing to clear)
export const clearCost = (park, x, y) => (inMap(park, x, y) ? CLEAR_COST[park.scen[idx(park, x, y)]] || 0 : 0);
export function canPlace(park, toolId, x, y, money = park.money, rules = true) {
  const t = TOOLS[toolId];
  if (!t || (t.fixed && rules)) return { ok: false, why: 'Unknown' };
  if (t.clear) {
    if (!inMap(park, x, y)) return { ok: false, why: 'Off the map' };
    const cost = clearCost(park, x, y);
    if (!cost || park.build[idx(park, x, y)]) return { ok: false, why: 'Nothing to clear' };
    if (rules && !owns(park, x, y)) return { ok: false, why: 'Not your land yet' };
    if (money < cost) return { ok: false, why: 'Not enough money' };
    return { ok: true, why: '' };
  }
  for (let yy = y; yy < y + t.h; yy++) for (let xx = x; xx < x + t.w; xx++) {
    if (!inMap(park, xx, yy)) return { ok: false, why: 'Off the map' };
    const i = idx(park, xx, yy);
    if (park.terrain[i] === T.WATER) return { ok: false, why: 'Water' };
    if (park.build[i]) return { ok: false, why: 'Already built' };
    if (park.scen[i] === SC.TREE) return { ok: false, why: 'A tree' };
    if (park.scen[i] === SC.ROCK) return { ok: false, why: 'A boulder' };
    if (park.scen[i] === SC.BUSH) return { ok: false, why: 'A bush' };
    if (rules && !owns(park, xx, yy)) return { ok: false, why: 'Not your land yet' };
  }
  if (rules && t.trail && !touchesTrail(park, x, y, t.w, t.h)) return { ok: false, why: 'Must touch a trail' };
  if (rules && t.fence && !around(park, x, y, t.w, t.h, true, (i) => isFenceCode(park.build[i]))) return { ok: false, why: 'Must touch a fence' };
  if (money < t.cost) return { ok: false, why: 'Not enough money' };
  return { ok: true, why: '' };
}

// The tiles a line tool paints from a to b: a straight row along whichever
// axis the drag went further on.
export function lineCells(a, b) {
  const dx = b.x - a.x, dy = b.y - a.y, out = [];
  if (Math.abs(dx) >= Math.abs(dy)) { const s = Math.sign(dx) || 1; for (let k = 0; k <= Math.abs(dx); k++) out.push({ x: a.x + k * s, y: a.y }); }
  else { const s = Math.sign(dy); for (let k = 0; k <= Math.abs(dy); k++) out.push({ x: a.x, y: a.y + k * s }); }
  return out;
}

// The tiles of a dragged rectangle from a to b, at most AREA_MAX a side.
export function areaCells(a, b) {
  const sx = Math.sign(b.x - a.x) || 1, sy = Math.sign(b.y - a.y) || 1, out = [];
  const nx = Math.min(AREA_MAX, Math.abs(b.x - a.x) + 1), ny = Math.min(AREA_MAX, Math.abs(b.y - a.y) + 1);
  for (let j = 0; j < ny; j++) for (let k = 0; k < nx; k++) out.push({ x: a.x + k * sx, y: a.y + j * sy });
  return out;
}

// Which tiles would place, and what it costs, without changing anything.
export function plan(park, toolId, cells) {
  const t = TOOLS[toolId], res = [];
  let money = park.money;
  const taken = new Set();
  for (const c of cells) {
    let ok = canPlace(park, toolId, c.x, c.y, money);
    if (ok.ok) for (let yy = c.y; yy < c.y + t.h; yy++) for (let xx = c.x; xx < c.x + t.w; xx++) if (taken.has(yy * park.w + xx)) ok = { ok: false, why: 'Overlaps' };
    if (ok.ok) { money -= t.clear ? clearCost(park, c.x, c.y) : t.cost; for (let yy = c.y; yy < c.y + t.h; yy++) for (let xx = c.x; xx < c.x + t.w; xx++) taken.add(yy * park.w + xx); }
    res.push({ x: c.x, y: c.y, ok: ok.ok, why: ok.why });
  }
  return { cells: res, cost: park.money - money, count: res.filter((c) => c.ok).length };
}

// Place a tool on every cell that can take it. One call is one undo step.
export function place(park, toolId, cells, animalTiles = []) {
  const t = TOOLS[toolId], p = plan(park, toolId, cells);
  const done = [];
  for (const c of p.cells) {
    if (!c.ok) continue;
    if (t.clear) { const i = idx(park, c.x, c.y); done.push({ x: c.x, y: c.y, scen: park.scen[i], extra: park.extra[i] }); park.scen[i] = SC.NONE; park.extra[i] = 0; park.cleared.add(i); }
    else if (t.obj) { const o = addObject(park, toolId, c.x, c.y); done.push({ x: c.x, y: c.y, id: o.id }); }
    else { park.build[idx(park, c.x, c.y)] = t.code; done.push({ x: c.x, y: c.y }); }
  }
  if (!done.length) return { placed: [], cost: 0, why: p.cells.find((c) => !c.ok)?.why || 'Nothing to place' };
  park.money -= p.cost;
  park.undo.push({ type: 'place', tool: toolId, cells: done, cost: p.cost });
  if (park.undo.length > 60) park.undo.shift();
  changed(park);
  return { placed: done, cost: p.cost, why: '' };
}

// What stands on a tile, for inspecting and removing.
export function thingAt(park, x, y) {
  if (!inMap(park, x, y)) return null;
  const i = idx(park, x, y), b = park.build[i];
  if (park.obj[i] >= 0) { const o = park.objects.get(park.obj[i]); if (o) return { kind: o.kind, obj: o, x: o.x, y: o.y, w: o.w, h: o.h }; }
  if (CODE_TOOL[b]) return { kind: CODE_TOOL[b], x, y, w: 1, h: 1 };
  if (b === B.BRIDGE) return { kind: 'bridge', x, y, w: 1, h: 1 };
  const s = park.scen[i];
  if (s === SC.TREE) return { kind: 'tree', x, y, w: 1, h: 1 };
  if (s === SC.BUSH) return { kind: 'bush', x, y, w: 1, h: 1 };
  if (s === SC.ROCK) return { kind: 'rock', x, y, w: 1, h: 1 };
  if (park.terrain[i] === T.WATER) return { kind: 'water', x, y, w: 1, h: 1 };
  return null;
}

// Would this change let any animal out of a closed habitat?
function letsOut(park, apply, revert, animalTiles) {
  if (!animalTiles.length) return false;
  const before = park.regions || computeRegions(park);
  apply();
  const after = computeRegions(park);
  revert();
  return animalTiles.some((i) => !before.open[before.id[i]] && after.open[after.id[i]]);
}

export function remove(park, x, y, animalTiles = []) {
  const th = thingAt(park, x, y);
  if (!th || !TOOLS[th.kind] || (TOOLS[th.kind].obj && !th.obj)) return { ok: false, why: th?.kind === 'bridge' ? 'The bridge stays' : 'Nothing to remove' };
  if (TOOLS[th.kind].fixed) return { ok: false, why: `The ${TOOLS[th.kind].name.toLowerCase()} stays` };
  if (!owns(park, x, y)) return { ok: false, why: 'Not your land' };
  const t = TOOLS[th.kind], i = idx(park, x, y);
  if (isFenceCode(t.code)) { const code = park.build[i]; if (letsOut(park, () => { park.build[i] = B.NONE; }, () => { park.build[i] = code; }, animalTiles)) return { ok: false, why: 'The animals would get out' }; }
  const refund = Math.round(t.cost * REMOVE_REFUND);
  const keep = th.obj ? { fill: th.obj.fill, born: th.obj.born } : null;
  if (th.obj) dropObject(park, th.obj); else { park.build[i] = B.NONE; park.wear[i] = 0; }
  park.money += refund;
  park.undo.push({ type: 'remove', tool: th.kind, cells: [{ x: th.x, y: th.y, id: th.obj?.id, keep }], refund });
  changed(park);
  return { ok: true, refund, kind: th.kind };
}

export function undo(park, animalTiles = []) {
  const a = park.undo[park.undo.length - 1];
  if (!a) return { ok: false, why: 'Nothing to undo' };
  if (a.type === 'place') {
    if (isFenceCode(TOOLS[a.tool].code)) {
      const cells = a.cells.map((c) => idx(park, c.x, c.y)), code = TOOLS[a.tool].code;
      if (letsOut(park, () => cells.forEach((i) => { park.build[i] = B.NONE; }), () => cells.forEach((i) => { park.build[i] = code; }), animalTiles)) return { ok: false, why: 'The animals would get out' };
    }
    for (const c of a.cells) {
      if (TOOLS[a.tool].clear) { if (!park.build[idx(park, c.x, c.y)]) { park.scen[idx(park, c.x, c.y)] = c.scen; park.extra[idx(park, c.x, c.y)] = c.extra; park.cleared.delete(idx(park, c.x, c.y)); } }
      else if (c.id) dropObject(park, park.objects.get(c.id)); else { park.build[idx(park, c.x, c.y)] = B.NONE; park.wear[idx(park, c.x, c.y)] = 0; }
    }
    park.money += a.cost;
  } else {
    for (const c of a.cells) {
      if (TOOLS[a.tool].obj) addObject(park, a.tool, c.x, c.y, c.id, c.keep); else park.build[idx(park, c.x, c.y)] = TOOLS[a.tool].code;
    }
    park.money -= a.refund;
  }
  park.undo.pop();
  changed(park);
  return { ok: true, action: a };
}

function changed(park) { park.rev++; park.regions = computeRegions(park); }

// ---------- habitats ----------
// Ground that animals could roam to, joined 8 ways (so a fence that only
// touches at a corner leaves a gap). A region that reaches the map's edge is
// open; one that doesn't is a closed habitat.
export const barrier = (park, i) => isFenceCode(park.build[i]) || (park.terrain[i] === T.WATER && park.build[i] !== B.BRIDGE);
export function computeRegions(park) {
  const { w, h } = park, n = w * h, id = new Int32Array(n).fill(-1), open = [], size = [];
  const q = new Int32Array(n);
  let label = 0;
  for (let s = 0; s < n; s++) {
    if (id[s] >= 0 || barrier(park, s)) continue;
    let head = 0, tail = 0, isOpen = false, count = 0;
    q[tail++] = s; id[s] = label;
    while (head < tail) {
      const i = q[head++], x = i % w, y = (i / w) | 0;
      count++;
      if (x === 0 || y === 0 || x === w - 1 || y === h - 1) isOpen = true;
      for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) {
        if (!dx && !dy) continue;
        const nx = x + dx, ny = y + dy;
        if (nx < 0 || ny < 0 || nx >= w || ny >= h) continue;
        const j = ny * w + nx;
        if (id[j] >= 0 || barrier(park, j)) continue;
        id[j] = label; q[tail++] = j;
      }
    }
    open.push(isOpen); size.push(count); label++;
  }
  return { id, open, size };
}

// Where an animal may stand.
export function walkable(park, x, y, region) {
  if (!inMap(park, x, y)) return false;
  const i = idx(park, x, y);
  if (barrier(park, i)) return false;
  const b = park.build[i];
  if ((b >= B.TROUGH && b !== B.BRIDGE && b !== B.WALLOW && b !== B.SHELTER) || park.scen[i]) return false;
  return region == null || park.regions.id[i] === region;
}
export const tileOf = (wx, wy) => ({ x: Math.floor(wx / TILE), y: Math.floor(wy / TILE) });

// Everything that makes up a habitat. Each spot is a walkable tile `i`, with
// the direction (dx, dy) of what it serves and, for objects, the object's id.
//   drink:  beside water, a trough or a pool (src: water | trough | pool)
//   shade:  beside a tree (scenery, or a planted tree: id) or under a shelter
//   browse: beside a tree or a browse feeder (id)
//   feeder: beside a hay feeder (id)
//   wallow: in a mud wallow (id);  pool: beside a pool (id);  rub: beside rocks
//   grass:  how many grassy tiles it has; fence: count of each fence kind on its edge
export function habitatInfo(park, region) {
  const tiles = [], drink = [], shade = [], browse = [], feeder = [], wallow = [], pool = [], rub = [];
  const fence = { standard: 0, strong: 0, tall: 0 }, fenceTiles = [];
  const seenFence = new Set();
  let grass = 0;
  const { w, h } = park;
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    if (!walkable(park, x, y, region)) continue;
    const i = idx(park, x, y), b = park.build[i];
    tiles.push(i);
    if ((park.terrain[i] === T.GRASS || park.terrain[i] === T.TALL) && !b) grass++;
    if (b === B.WALLOW) wallow.push({ i, dx: 0, dy: 0, id: park.obj[i] });
    if (b === B.SHELTER) shade.push({ i, dx: 0, dy: 0, src: 'shelter', id: park.obj[i] });
    for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) {
      if (!dx && !dy) continue;
      const nx = x + dx, ny = y + dy;
      if (!inMap(park, nx, ny)) continue;
      const j = idx(park, nx, ny), nb = park.build[j];
      if (isFenceCode(nb) && !seenFence.has(j)) { seenFence.add(j); fence[FENCE_KIND[nb]]++; fenceTiles.push(j); }
      if (dx && dy) continue; // the rest only count straight neighbours
      if (park.terrain[j] === T.WATER && nb !== B.BRIDGE && !nb && !park.dried[j]) drink.push({ i, dx, dy, src: 'water' });
      else if (nb === B.TROUGH) drink.push({ i, dx, dy, src: 'trough', id: park.obj[j] });
      else if (nb === B.POOL) { drink.push({ i, dx, dy, src: 'pool', id: park.obj[j] }); pool.push({ i, dx, dy, id: park.obj[j] }); }
      if (park.scen[j] === SC.TREE) { shade.push({ i, dx, dy, src: 'tree' }); browse.push({ i, dx, dy, src: 'tree' }); }
      if (nb === B.TREE) { shade.push({ i, dx, dy, src: 'tree', id: park.obj[j] }); browse.push({ i, dx, dy, src: 'tree', id: park.obj[j] }); }
      if (nb === B.BROWSE) browse.push({ i, dx, dy, src: 'feeder', id: park.obj[j] });
      if (nb === B.HAY) feeder.push({ i, dx, dy, id: park.obj[j] });
      if (nb === B.ROCKS || park.scen[j] === SC.ROCK) rub.push({ i, dx, dy });
    }
  }
  return { region, tiles, drink, shade, browse, feeder, wallow, pool, rub, grass, fence, fenceTiles };
}

// A planted tree's growth, 0..1 over two game days.
export const growth = (o, time, daySeconds) => (o && o.kind === 'tree' ? Math.max(0, Math.min(1, (time - (o.born || 0)) / (2 * daySeconds))) : 1);

// ---------- saving ----------
export function parkToSave(park) {
  const builds = [];
  for (let i = 0; i < park.build.length; i++) if (LINE_CODES.includes(park.build[i])) builds.push(i, park.build[i]);
  const wear = [];
  for (let i = 0; i < park.wear.length; i++) if (park.wear[i] > 0.005 && isFenceCode(park.build[i])) wear.push(i, Math.round(park.wear[i] * 100));
  return {
    seed: park.seed, money: park.money, builds, wear, land: [...park.land], cleared: [...park.cleared],
    objects: [...park.objects.values()].map((o) => {
      const s = { id: o.id, kind: o.kind, x: o.x, y: o.y };
      if (o.fill != null) s.fill = +o.fill.toFixed(3);
      if (o.born != null) s.born = Math.round(o.born);
      return s;
    }),
  };
}
export function parkFromSave(s) {
  const park = makePark(s.seed);
  for (let i = 0; i < park.build.length; i++) if (LINE_CODES.includes(park.build[i])) park.build[i] = B.NONE;
  for (const o of [...park.objects.values()]) dropObject(park, o);
  park.nextId = 1;
  for (let k = 0; k + 1 < s.builds.length; k += 2) {
    const i = s.builds[k], code = s.builds[k + 1];
    if (i >= 0 && i < park.build.length && LINE_CODES.includes(code) && park.terrain[i] !== T.WATER) { park.build[i] = code; park.scen[i] = SC.NONE; }
  }
  for (const o of s.objects || []) {
    if (!TOOLS[o.kind]) continue;
    // scenery that a later version added never pushes out what was built
    for (let yy = o.y; yy < o.y + TOOLS[o.kind].h; yy++) for (let xx = o.x; xx < o.x + TOOLS[o.kind].w; xx++) if (inMap(park, xx, yy)) park.scen[idx(park, xx, yy)] = SC.NONE;
    const ok = canPlace(park, o.kind, o.x, o.y, Infinity, false);
    if (ok.ok) {
      const extra = {};
      if (TOOLS[o.kind].fill) extra.fill = Number.isFinite(o.fill) ? Math.max(0, Math.min(1, o.fill)) : 1;
      if (o.kind === 'tree') extra.born = Number.isFinite(o.born) ? o.born : -1e9;
      addObject(park, o.kind, o.x, o.y, o.id, extra);
    }
  }
  for (const i of Array.isArray(s.cleared) ? s.cleared : []) if (Number.isInteger(i) && i >= 0 && i < park.scen.length && park.scen[i]) { park.scen[i] = SC.NONE; park.extra[i] = 0; park.cleared.add(i); }
  if (!lodgeOf(park)) placeLodge(park); // saves from before phase 3 had none
  const w = Array.isArray(s.wear) ? s.wear : [];
  for (let k = 0; k + 1 < w.length; k += 2) { const i = w[k]; if (Number.isInteger(i) && i >= 0 && i < park.wear.length && isFenceCode(park.build[i])) park.wear[i] = Math.max(0, Math.min(1, w[k + 1] / 100)); }
  if (Number.isFinite(s.money)) park.money = Math.round(s.money);
  // land: a save from before phase 5 owns every plot
  park.land = new Set(['home', ...(Array.isArray(s.land) ? s.land : PLOT_ORDER).filter((id) => PLOTS[id])]);
  changed(park);
  // the plots' added scenery stays out of habitats that were already closed
  let moved = false;
  for (let i = 0; i < park.scen.length; i++) if (park.extra[i] && park.scen[i] && !park.regions.open[park.regions.id[i]] && park.regions.id[i] >= 0) { park.scen[i] = SC.NONE; park.extra[i] = 0; moved = true; }
  if (moved) changed(park);
  park.rev = 0;
  return park;
}

export const center = (x, y) => ({ x: (x + 0.5) * TILE, y: (y + 0.5) * TILE });
