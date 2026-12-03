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
import { SPECIES_ORDER, DAY_SECONDS } from '../games/safari-rescue/next/js/data.js';

import { settle } from '../games/safari-rescue/next/js/sandbox.js';
export { settle };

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
