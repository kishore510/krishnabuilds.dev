// Safari Rescue's care bot: runs the sanctuary headless for game days and
// reports how the animals fare. A "cared" keeper builds each species the
// habitat it needs (the right fence, room, water, shade, food, mud or a pool)
// and refills the feeders every morning; a "neglected" one gives them a
// cramped pen with a plain fence and nothing else. The tests use it to check
// that cared-for animals stay healthy and neglected ones decline.
//
//   node --no-warnings scripts/safari-rescue-bot.mjs [days] [seed]
import * as G from '../games/safari-rescue/next/js/grid.js';
import * as Z from '../games/safari-rescue/next/js/animals.js';
import { skyAt } from '../games/safari-rescue/next/js/sky.js';
import { SPECIES, SPECIES_ORDER, DAY_SECONDS, TOOLS } from '../games/safari-rescue/next/js/data.js';

// a w x h rectangle of dry land with no path or building on it, clear of
// other habitats; scenery on its edge is cleared for the fence, scenery
// inside stays (shade)
const free = (park, x, y) => G.inMap(park, x, y) && park.terrain[G.idx(park, x, y)] !== 3 && !park.build[G.idx(park, x, y)];
function findRect(park, w, h, taken) {
  for (let y = 1; y + h < park.h - 1; y++) for (let x = 1; x + w < park.w - 1; x++) {
    let ok = true;
    for (let yy = y - 1; yy <= y + h && ok; yy++) for (let xx = x - 1; xx <= x + w && ok; xx++) if (taken.has(G.idx(park, xx, yy))) ok = false;
    for (let yy = y; ok && yy < y + h; yy++) for (let xx = x; ok && xx < x + w; xx++) if (!free(park, xx, yy)) ok = false;
    if (ok) { for (let yy = y - 1; yy <= y + h; yy++) for (let xx = x - 1; xx <= x + w; xx++) taken.add(G.idx(park, xx, yy)); return { x, y, w, h }; }
  }
  return null;
}
function ring(park, tool, r) {
  const cells = [];
  for (let k = 0; k < r.w; k++) cells.push({ x: r.x + k, y: r.y }, { x: r.x + k, y: r.y + r.h - 1 });
  for (let k = 1; k < r.h - 1; k++) cells.push({ x: r.x, y: r.y + k }, { x: r.x + r.w - 1, y: r.y + k });
  for (const c of cells) park.scen[G.idx(park, c.x, c.y)] = 0;
  G.place(park, tool, cells);
}
// put an object at the first free spot inside the rectangle, scanning from a corner
function put(park, tool, r, from = 'tl') {
  const t = TOOLS[tool];
  const xs = [...Array(r.w - 2 - t.w + 1)].map((_, k) => r.x + 1 + k), ys = [...Array(r.h - 2 - t.h + 1)].map((_, k) => r.y + 1 + k);
  if (from.includes('r')) xs.reverse();
  if (from.includes('b')) ys.reverse();
  for (const y of ys) for (const x of xs) if (G.canPlace(park, tool, x, y, 1e9).ok) { G.place(park, tool, [{ x, y }]); return true; }
  return false;
}

// Build one habitat for a species and bring a group in. Returns the group.
export function settle(park, zoo, species, cared, taken) {
  const sp = SPECIES[species], [na, nc] = sp.arrive, n = na + nc;
  const area = cared ? Math.ceil(sp.space * (na + nc * 0.4) * 1.3) : Math.max(6, Math.ceil(sp.space * n * 0.25));
  const side = Math.ceil(Math.sqrt(area)) + 2;
  const r = findRect(park, side + (cared ? 1 : 0), side, taken);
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
  return Z.arrive(park, zoo, species, reg, { origin: 'arrival' });
}

// Run a park for `days` game days. Returns per-species health and mood.
export function run({ cared = true, days = 4, seed = 1, species = SPECIES_ORDER, dt = 0.25 } = {}) {
  const park = G.makePark(seed);
  park.money = 1e7;
  const zoo = Z.makeZoo(seed + 11);
  // the starting zebras stay where they are (the start habitat is already
  // a good one); a neglected run moves them into a pen like the others
  const taken = new Set();
  const hb = G.START.habitat;
  for (let y = hb.y0 - 1; y <= hb.y1 + 1; y++) for (let x = hb.x0 - 1; x <= hb.x1 + 1; x++) taken.add(G.idx(park, x, y));
  for (const sp of species) settle(park, zoo, sp, cared, taken);
  let time = 0;
  const low = {};
  for (let k = 0; k < (days * DAY_SECONDS) / dt; k++) {
    park.time = time;
    const sky = skyAt(time, park.seed);
    Z.stepZoo(park, zoo, dt, sky);
    time += dt;
    // the keeper refills every feeder each morning
    if (cared && Math.abs(sky.tod - 0.3) < dt / DAY_SECONDS) for (const o of park.objects.values()) if (o.kind === 'hay' || o.kind === 'browse') o.fill = 1;
    for (const a of zoo.animals) {
      const l = (low[a.species] ||= { health: 1, hunger: 1, thirst: 1, shade: 1, space: 1, company: 1 });
      for (const key in l) l[key] = Math.min(l[key], a[key]);
    }
  }
  const out = {};
  for (const sp of species) {
    const g = zoo.animals.filter((a) => a.species === sp);
    out[sp] = {
      n: g.length,
      health: +(g.reduce((s, a) => s + a.health, 0) / g.length).toFixed(3),
      lowest: +Math.min(...g.map((a) => a.health)).toFixed(3),
      mood: +(g.reduce((s, a) => s + Z.moodScore(a), 0) / g.length).toFixed(3),
      everLow: +low[sp].health.toFixed(3),
      // the lowest each need fell to, for any one of them, over the whole run
      worst: Object.fromEntries(['hunger', 'thirst', 'shade', 'space', 'company'].map((k) => [k, +low[sp][k].toFixed(2)])),
    };
  }
  return { park, zoo, out };
}

if (import.meta.url === `file://${process.argv[1]}`) {
  const days = +(process.argv[2] || 4), seed = +(process.argv[3] || 1);
  for (const cared of [true, false]) {
    const t0 = Date.now(), { out } = run({ cared, days, seed });
    console.log(`\n${cared ? 'CARED FOR' : 'NEGLECTED'} · ${days} days · seed ${seed} · ${((Date.now() - t0) / 1000).toFixed(1)}s`);
    for (const [sp, r] of Object.entries(out)) console.log(`  ${sp.padEnd(9)} n=${r.n} health ${r.health} (lowest ${r.lowest}, ever ${r.everLow}) mood ${r.mood}  worst ${JSON.stringify(r.worst)}`);
  }
}
