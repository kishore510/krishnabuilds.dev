// A ready-made midsummer plot to try the pests, protection, soil and the
// harvest on without growing a year first. Saved under its own key, so the player's
// own plot is never touched. Pure: no DOM.
import { BEDS, GRID, CROPS, KIT } from './data.js';
import { newGame, addPlant } from './plot.js';
import { passWeek } from './week.js';
import { rnd } from './weather.js';
import { stageAt } from './crops.js';

// growing degree days a little past a stage, so a row is ripe in week 26
const at = (crop, st, more = 15) => stageAt(crop, st) + more;

const dig = (S, b) => { for (let y = b.y0; y <= b.y1; y++) for (let x = b.x0; x <= b.x1; x++) { const c = S.cells[y * GRID.W + x]; c.state = 'dug'; c.struct = 0.55; c.seed = 0.08; c.moist = 0.6; } };
function row(S, crop, b, yo, gdd, o = {}) {
  const y = b.y0 + yo, k = CROPS[crop], gap = Math.max(k.spacing, 0.2), out = [];
  for (let x = b.x0 + gap / 2 + 0.05; x < b.x1 + 0.95; x += gap) out.push(addPlant(S, crop, Math.round(x * 100) / 100, y, { gdd: gdd * (0.92 + rnd(S) * 0.16), sown: 14, ...o }));
  return out;
}

export function newSandbox(seed = 7) {
  const S = newGame(seed);
  S.sandbox = 1;
  S.week = 26; S.soilT = 15; S.coins = 40; S.year = 2;
  S.plants = []; S.drills = []; S.couch = []; S.weeds = [];
  // the last holder's beds 1-8 dug and growing; 9 and 10 still turf
  for (const b of BEDS.slice(0, 8)) dig(S, b);
  const [b1, b2, b3, b4, b5, b6, b7, b8] = BEDS;
  // bed 1: broad beans ready to pick, and a row in flower with blackfly on the tips
  row(S, 'bean', b1, 2, at('bean', 'ready')); row(S, 'bean', b1, 4, 450).forEach((p, i) => { if (i % 2) p.aph = 0.25; });
  // bed 2: potatoes in flower, one row earthed up, blight just starting on the other
  row(S, 'potato', b2, 2, 400, { earthed: 1 }); row(S, 'potato', b2, 5, 400).forEach((p, i) => { if (i < 2) p.blight = 0.08; });
  // bed 3: brassicas; cabbages netted, the kale not, with caterpillars
  row(S, 'cabbage', b3, 2, at('cabbage', 'ready')); row(S, 'kale', b3, 5, 600).forEach((p, i) => { if (i % 2 === 0) { p.cats = 2 + (i % 3); p.hit = 0.2; } });
  // bed 4: carrots under fleece, onions beside them
  row(S, 'carrot', b4, 2, 300); row(S, 'onion', b4, 5, 500);
  // bed 5: lettuces the slugs have found, and courgettes
  row(S, 'lettuce', b5, 2, at('lettuce', 'ready')).forEach((p, i) => { if (i % 3 === 0) p.hit = 0.25; });
  row(S, 'courgette', b5, 5, at('courgette', 'ready'));
  // bed 6: runners up their poles, peas on sticks
  row(S, 'runner', b6, 2, 200); row(S, 'pea', b6, 5, at('pea', 'ready'));
  // bed 7: beetroot and parsnips
  row(S, 'beet', b7, 3, at('beet', 'ready')); row(S, 'parsnip', b7, 5, 500);
  // bed 8: green manure resting the soil
  for (let yo = 1; yo <= 5; yo += 2) row(S, 'greenman', b8, yo, 340);
  S.covers = [{ id: S.nextId++, kind: 'net', bed: b3.id, y: b3.y0 + 2 }, { id: S.nextId++, kind: 'fleece', bed: b4.id, y: b4.y0 + 2 }];
  S.traps = [{ id: S.nextId++, x: b5.x0 + 3, y: b5.y0 + 2, beer: 2, caught: 0 }];
  S.kit = { ...Object.fromEntries(Object.entries(KIT).map(([k, v]) => [k, v.start])), net: 2, fleece: 1, collars: 10, traps: 2, poles: 4, sticks: 6, lime: 1, straw: 3 };
  S.wild = { pond: { week: 14, year: 1 }, logs: { week: 12, year: 1 }, flowers: { week: 16, year: 2 }, frogs: 3, hog: 1 };
  S.slugs = S.slugs.map((v, i) => (i === 4 ? 0.55 : 0.3));
  S.heap = { g: 1.6, b: 0.9, vol: 6, p: 0.6, r: 0.5, turned: 5 };
  S.mulch = 2; S.manure = { n: 3, age: 4 };
  S.hist = { 3: { Potatoes: 1 }, 2: { Brassicas: 1 }, 4: { Onions: 1 }, 9: { Brassicas: 1 } };
  S.inv = { ...S.inv, lettuce: 300, carrot: 200, flyaway: 200, greenman: 200, kale: 40 };
  // a week passes so the plot has weather, pests out and a report
  const report = passWeek(S);
  S.log = []; S.notes = [];
  return { S, report };
}
