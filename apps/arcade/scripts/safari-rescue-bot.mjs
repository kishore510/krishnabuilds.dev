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
import { settle, makeSandbox } from '../games/safari-rescue/next/js/sandbox.js';
import { stepCrowd, inPark } from '../games/safari-rescue/next/js/visitors.js';
import { stepCrew } from '../games/safari-rescue/next/js/staff.js';
import { stepEcon, stars } from '../games/safari-rescue/next/js/economy.js';
export { settle };

// Run a whole park with visitors, staff and money for `days` game days.
// `careless` charges the top ticket and takes away the kiosk, the loos and
// the benches; `world` is a ready-made park ({ park, zoo, crew, econ, crowd },
// default: the sandbox). Returns the books and the rating.
export function runPark({ days = 3, seed = 1, careless = false, world, dt = 0.2, ticket } = {}) {
  const w = world || makeSandbox(seed);
  const { park, zoo, crew, econ, crowd } = w;
  if (careless) {
    econ.ticket = 28;
    for (const o of [...park.objects.values()]) if (['kiosk', 'toilets', 'bench'].includes(o.kind)) G.remove(park, o.x, o.y);
  }
  if (ticket) econ.ticket = ticket;
  const startMoney = park.money, dayLog = [];
  let time = 0, peak = 0;
  for (let k = 0; k < (days * DAY_SECONDS) / dt; k++) {
    park.time = time;
    const sky = skyAt(time, park.seed);
    Z.stepZoo(park, zoo, dt, sky);
    stepCrew(park, zoo, crew, econ, dt, sky);
    stepCrowd(park, zoo, crowd, crew, econ, dt, sky);
    time += dt;
    const out = stepEcon(park, zoo, crew, econ, skyAt(time, park.seed));
    if (out.day) dayLog.push({ visitors: out.day.visitors, net: Math.round(out.day.net), tickets: Math.round(out.day.lines.tickets), kiosk: Math.round(out.day.lines.kiosk) });
    peak = Math.max(peak, inPark(crowd));
  }
  return { ...w, days: dayLog, stars: +stars(econ).toFixed(2), gain: Math.round(park.money - startMoney), peak, health: +(zoo.animals.reduce((s, a) => s + a.health, 0) / zoo.animals.length).toFixed(3) };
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
  for (const careless of [false, true]) {
    const t0 = Date.now(), r = runPark({ days, seed, careless });
    console.log(`\nSANDBOX PARK, ${careless ? 'CARELESS ($28 ticket, no kiosk, loos or benches)' : 'WELL RUN'} · ${((Date.now() - t0) / 1000).toFixed(1)}s`);
    console.log(`  stars ${r.stars} · money ${r.gain >= 0 ? '+' : ''}${r.gain} · most in the park at once ${r.peak} · animal health ${r.health}`);
    for (const [i, d] of r.days.entries()) console.log(`  day ${i + 1}: ${d.visitors} visitors, tickets $${d.tickets}, kiosk $${d.kiosk}, net $${d.net}`);
  }
}
