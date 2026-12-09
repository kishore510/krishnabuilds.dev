// Going home: a week passes in a moment. Weather (with dry and wet spells),
// soil, the water butt, trays, growth and weeds, then a report of what
// happened for the next visit's card. Pure.
import { CROPS, SOIL, GRID, P, WATER, WEEDS, BEDS, MULCH, TRAY } from './data.js';
import { makeWeek, rnd, nextWalkround, clampWeek, advanceSpell } from './weather.js';
import { growWeek, heightOf, stageAt, stageIndex } from './crops.js';
import { couchWeek, weedsNear, otherWeedsWeek, weedCover } from './weeds.js';
import { cultivation, newVisit, crowdOf, bedAt } from './plot.js';
import { pestsWeek, slugsOut, coverOf, troubleFactor, flowersInBloom } from './pests.js';
import { compostWeek, soilWeek, recordRotation, soilFactor, covered, newYear } from './soil.js';
import { WILDLIFE, RAISED, VARIETIES, PRODUCE } from './data.js';
import { kitchenWeek, closeYear } from './kitchen.js';
import { harvestWeek } from './harvest.js';
import { buttCap, roofOf } from './build.js';
import { walkDue, walkRound, settleOwed, payRent, checkGoals, committeeLine, briefing, goalList } from './site.js';
import { perennialsWeek, perennialsNewYear } from './perennials.js';
import { greenhouseWeek, greenhouseNewYear } from './greenhouse.js';
import { folkWeek } from './folk.js';
import { PERENNIALS } from './data.js';

const DAY = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
const plural = (n, a, b = a + 's') => `${n} ${n === 1 ? a : b}`;
const lower = (k) => CROPS[k].name.toLowerCase();
const many = (k, n) => (n === 1 ? lower(k) : k === 'potato' ? 'potatoes' : k === 'bean' ? 'broad beans' : k === 'runner' ? 'runner beans' : `${lower(k)}s`);
const bedsText = (ids) => { const u = [...new Set(ids)].sort((a, b) => a - b); return u.length === 1 ? `bed ${u[0]}` : u.length <= 3 ? `beds ${u.join(', ')}` : `${u.length} beds`; };

export function passWeek(S) {
  const fromWeek = S.week, wk = clampWeek(S.week + 1);
  S.weeds = S.weeds || []; S.trays = S.trays || [];
  // Gwen walks round (or comes back to re-inspect) the plot as the visit left it
  const walkKind = S.com ? walkDue(S) : null;
  const walk = walkKind ? walkRound(S, walkKind) : null;
  // the kitchen first: the swap table's honesty box, the basket home, the meals
  const kit = kitchenWeek(S);
  const owedPaid = S.com ? settleOwed(S) : 0;
  const spell = advanceSpell(S, wk);
  const days = makeWeek(S, wk);
  // ---- how much each cell's plants and weeds drink ----
  const thirst = new Float32Array(GRID.W * GRID.H);
  for (const p of S.plants) if (!p.dead && stageIndex(p) >= 2) thirst[p.y * GRID.W + Math.floor(p.x)] += 0.0007 * (CROPS[p.crop].thirst || 1) * Math.min(1.5, 0.2 + heightOf(p) / 40);
  for (const w of S.weeds) if (w.top) thirst[w.y * GRID.W + Math.floor(w.x)] += 0.001 * weedCover(w);
  // ---- the soil, day by day ----
  const soilTs = [];
  let rain = 0;
  for (const d of days) {
    rain += d.rain;
    for (let i = 0; i < S.cells.length; i++) {
      const c = S.cells[i];
      if (c.kind !== 'bed' && c.kind !== 'grass') continue;
      let dry = (SOIL.dryBase + SOIL.dryPerDeg * Math.max(0, d.t)) * (c.state === 'turf' || c.kind === 'grass' ? SOIL.turfDry : 1);
      if (d.sym === 'sun') dry *= 1.25;
      dry += Math.min(0.008, thirst[i]);
      if (c.mulch > 0) dry *= MULCH.dryCut;
      // a dry surface crusts and slows the loss: soil never dries as fast as it wets
      dry *= 0.3 + 0.7 * Math.min(1, c.moist / 0.7);
      c.moist = Math.max(0, Math.min(1, c.moist + d.rain * SOIL.rainWet * (c.mulch > 0 ? 0.85 : 1) - dry));
      // above field capacity it drains: quickly through good crumb, slowly through a pan
      if (c.moist > SOIL.field) c.moist -= (c.moist - SOIL.field) * (0.12 + 0.3 * c.struct + (c.raised ? RAISED.drain : 0));
    }
    const wet = d.rain > 0;
    S.soilT += (d.t - S.soilT) * SOIL.soilLag * (wet ? SOIL.wetLag : 1);
    soilTs.push(Math.round(S.soilT * 10) / 10);
  }
  const buttWas = S.butt;
  S.butt = Math.min(1, Math.max(0, S.butt + (rain * roofOf(S)) / buttCap(S) - 0.02 * WATER.butt / buttCap(S)));
  // forked soil settles (rain settles it faster); mulch rots down; the carrots' scent fades
  for (const c of S.cells) {
    if (c.loose > 0) c.loose = Math.max(0, c.loose - (rain > 15 ? 2 : 1));
    if (c.mulch > 0) { c.mulch--; if (!c.mulch) { c.fert = Math.min(1, c.fert + 0.02); c.struct = Math.min(1, c.struct + 0.02); } }
    if (c.scent) c.scent--;
  }
  // ---- seed trays on the shed windowsill: a little warmer, never frosted ----
  const trayReady = [];
  for (const t of S.trays) {
    const k = CROPS[t.crop], youngAt = stageAt(t.crop, 'young'), was = t.gdd;
    for (const d of days) t.gdd += Math.max(0, d.t + TRAY.warm - k.base) * (t.gdd < stageAt(t.crop, 'seedling') ? 0.8 : 1);
    if (was < youngAt && t.gdd >= youngAt) trayReady.push(t);
  }
  // ---- crops ----
  // raised beds drain and warm sooner in spring
  const raisedTs = soilTs.map((t) => Math.round((t + RAISED.warm) * 10) / 10);
  const rowMap = new Map();
  for (const p of S.plants) { if (!rowMap.has(p.y)) rowMap.set(p.y, []); rowMap.get(p.y).push(p); }
  const by = {}; // crop -> { up, stages: {id: n}, killed: {why: n}, bolt, rot, nip, waiting, wilting, beds }
  const get = (k) => (by[k] = by[k] || { up: 0, stages: {}, killed: {}, bolt: 0, rot: 0, nip: 0, waiting: 0, coldWait: 0, dryWait: 0, wilting: 0, beds: [], tall: 0, crowded: 0 });
  for (const p of S.plants) {
    if (p.dead) continue;
    const c = S.cells[p.y * GRID.W + Math.floor(p.x)], k = CROPS[p.crop], r = get(p.crop);
    const crowd = crowdOf(S, p, rowMap);
    const extra = troubleFactor(p) * soilFactor(S, p, c) * (VARIETIES[p.var]?.vigour || 1);
    const ev = growWeek(p, days, c.raised ? raisedTs : soilTs, c, { weeds: weedsNear(S, p.x, p.y), crowd, rand: () => rnd(S), week: wk, fleece: coverOf(S, p) === 'fleece', extra });
    const bed = bedAt(Math.floor(p.x), p.y);
    // legumes in flower feed the soil a little (vetch in green manure too); hungry crops use it up
    if (k.family === 'Legumes' && ['flowering', 'pods', 'ready'].includes(p.stage)) c.fert = Math.min(1, c.fert + 0.005);
    else if (k.cover) { if (stageIndex(p) >= 3) c.fert = Math.min(1, c.fert + 0.002); }
    else c.fert = Math.max(0, c.fert - 0.002 - (stageIndex(p) >= 2 ? k.hungry : 0));
    if (ev.rot) r.rot++;
    if (ev.killed) { r.killed[ev.killed] = (r.killed[ev.killed] || 0) + 1; if (bed) r.beds.push(bed.id); }
    if (ev.nip) r.nip++;
    if (ev.bolt) { r.bolt++; if (bed) r.beds.push(bed.id); }
    if (ev.up) r.up++;
    else if (ev.stage) r.stages[ev.stage] = (r.stages[ev.stage] || 0) + 1;
    if (!p.dead && stageIndex(p) <= 1) {
      r.waiting++;
      if (S.soilT < k.minSoil) r.coldWait++; else if (c.moist <= 0.18) r.dryWait++;
    }
    if (!p.dead && stageIndex(p) >= 2 && c.moist < WATER.wiltAt && p.stage !== 'over') { r.wilting++; if (bed) r.beds.push(bed.id); }
    if (!p.dead && crowd > 1.2 && stageIndex(p) >= 2 && stageIndex(p) <= 4) r.crowded++;
    if (!p.dead) r.tall = Math.max(r.tall, heightOf(p));
  }
  // ---- pests, diseases and the wildlife that eats them ----
  const pests = pestsWeek(S, days, wk);
  S.plants = S.plants.filter((p) => !p.dead);
  recordRotation(S);
  const crop = harvestWeek(S, wk);
  // ---- the perennials and the greenhouse ----
  const per = perennialsWeek(S, S.soilT);
  const gh = greenhouseWeek(S, days);
  // ---- weeds ----
  const couch = couchWeek(S, S.soilT, wk);
  const weeds = otherWeedsWeek(S, days, S.soilT, wk, { covered: (x, y) => covered(S, x, y) });
  // the flower strip self-seeds into the beds either side of it
  if (flowersInBloom(S)) for (const c of S.cells) if (c.kind === 'bed' && c.state !== 'turf') { const i = S.cells.indexOf(c), x = i % GRID.W; if (x >= 17 && x <= 29) c.seed = Math.min(1, c.seed + WILDLIFE.selfSeed); }
  // ---- the soil and the compost bays ----
  soilWeek(S, rain);
  const meanT = days.reduce((a, d) => a + d.t, 0) / 7;
  const barrows = compostWeek(S, meanT);
  // ---- the calendar ----
  S.week++;
  let page = null, rent = null, brief = null, metEnd = [];
  if (S.week > 52) {
    if (S.com) { metEnd = checkGoals(S, true); if (S.com.step < 4) rent = payRent(S); }
    const goals = S.goals ? goalList(S) : null;
    page = closeYear(S);
    if (goals) page.goals = { title: goals.title, done: goals.goals.filter((g) => g.done).length, of: goals.goals.length, list: goals.goals.filter((g) => g.done).map((g) => g.text) };
    S.week = 1; S.year++; newYear(S);
    perennialsNewYear(S); greenhouseNewYear(S);
    if (S.com) { S.com.best = 0; S.com.bad = 0; }
  }
  newVisit(S);
  const met = S.com ? [...metEnd, ...checkGoals(S)] : [];
  if (page && S.com) brief = briefing(S);
  const frostKill = Object.entries(by).some(([kc, r]) => r.killed.frost && CROPS[kc].tender);
  if (S.folk) folkWeek(S, { dryStart: spell?.started === 'dry', frostKill, walk });
  const out = slugsOut(S, days);
  // ---- the report: the worst news first ----
  const lines = [];
  const add = (tone, who, what, pri) => lines.push({ tone, who, what, pri });
  if (spell?.started === 'dry') add('warn', 'Dry spell', 'high pressure has settled in: no rain likely for weeks', 3);
  if (spell?.started === 'wet') add('info', 'Wet spell', 'a run of lows: rain most days', 5);
  if (spell?.ended === 'dry') add('good', 'Dry spell', rain > 0 ? 'broken at last by rain' : 'easing off', 4);
  for (const [kc, r] of Object.entries(by)) {
    const name = CROPS[kc].name;
    if (r.killed.frost) add('bad', `${DAY[(days.findIndex((d) => d.min <= 0) + 1) % 7]} frost`, `killed ${plural(r.killed.frost, lower(kc), many(kc, 2))}: too tender for the cold`, 0);
    if (r.killed.drought) add('bad', name, `${r.killed.drought} died of thirst in ${bedsText(r.beds)}`, 0);
    if (r.rot) add('bad', 'Seed sown', `${r.rot} ${lower(kc)} seed rotted in cold, wet soil`, 1);
    if (r.bolt) add('bad', name, `${r.bolt} bolted, running to seed (${bedsText(r.beds)})`, 1);
    if (r.nip) add('warn', 'Frost', `nipped the tops of ${plural(r.nip, lower(kc), many(kc, 2))}; they will shoot again`, 2);
    if (r.wilting) add('warn', name, `wilting in ${bedsText(r.beds)}: the soil is dry, water them`, 2);
    if (r.up) add('good', name, `${r.up} came up this week`, 4);
    for (const [stg, n] of Object.entries(r.stages)) {
      const what = stg === 'flowering' ? `first flowers on ${n}` : stg === 'ready' ? `${n} ready (${CROPS[kc].stages.find((s) => s.id === 'ready').name.toLowerCase()})` : stg === 'over' ? `${n} going over` : stg === 'pods' ? `pods setting on ${n}` : `${n} now ${CROPS[kc].stages.find((s) => s.id === stg).name.toLowerCase()}`;
      add(stg === 'over' ? 'warn' : 'good', name, what, stg === 'ready' ? 3 : 5);
    }
    if (r.crowded >= 3) add('warn', name, `${r.crowded} too crowded: thin them out`, 3);
    if (r.waiting && !r.up) add('info', 'Seed sown', r.coldWait ? `${r.waiting} ${lower(kc)} waiting: soil ${S.soilT.toFixed(1)}°C, it needs ${CROPS[kc].minSoil}°C` : r.dryWait ? `${r.waiting} ${lower(kc)} waiting for rain: the soil is too dry` : `${r.waiting} ${lower(kc)} not up yet (${CROPS[kc].up})`, 6);
    if (!r.up && !Object.keys(r.stages).length && !r.wilting && !r.waiting && r.tall > 4 && !r.bolt) add('good', name, `growing on, up to ${Math.round(r.tall)} cm`, 7);
  }
  for (const t of trayReady) add('good', 'Seed tray', `${CROPS[t.crop].name.toLowerCase()} ready to plant out`, 3);
  // weeds
  const seeding = S.weeds.filter((w) => w.top && w.stage === 'seeding' && WEEDS[w.kind].annual);
  if (seeding.length) { const bs = seeding.map((w) => bedAt(Math.floor(w.x), w.y)?.id).filter(Boolean); add('bad', WEEDS[seeding[0].kind].name, `${plural(seeding.length, 'weed')} setting seed in ${bedsText(bs)}: pull them now`, 1); }
  if (weeds.clocks) add('bad', 'Dandelion', 'seed clocks blowing across the plot', 2);
  if (weeds.up >= 4) { const top = Object.entries(weeds.upKinds).sort((a, b) => b[1] - a[1])[0][0]; add('warn', 'Weed seedlings', `${weeds.up} came up in the worked beds, mostly ${WEEDS[top].name.toLowerCase()}: hoe them while small`, 3); }
  if (weeds.regrew) { const kinds = [...new Set(S.weeds.filter((w) => w.top && w.gdd < 1 && !WEEDS[w.kind].annual).map((w) => WEEDS[w.kind].name.toLowerCase()))]; add('bad', 'Roots left in', `${weeds.regrew} shooting again${kinds.length ? ` (${kinds.join(', ')})` : ''}`, 2); }
  if (couch.regrew) add('bad', 'Couch grass', `new shoots from ${plural(couch.regrew, 'snapped root')}`, 2);
  if (couch.crept > 0.3) add('bad', 'Couch grass', `crept ${Math.round(couch.crept * 50)} cm under the beds${couch.branched ? `, into ${plural(couch.branched, 'new row')}` : ''}`, 4);
  else if (S.soilT < 5) add('info', 'Couch grass', 'sitting still while the soil is cold', 8);
  const wetDays = days.filter((d) => d.rain).length;
  if (rain > 25) add('info', 'Water butt', S.butt >= 0.99 ? `full after ${wetDays} days of rain` : `topped up by ${wetDays} wet days`, 7);
  else if (!wetDays) add('warn', 'Dry week', `no rain at all; the beds are drying out${S.butt < 0.25 ? ', and the butt is low' : ''}`, 3);
  if (S.butt < 0.05 && buttWas >= 0.05) add('warn', 'Water butt', 'empty: the trough by the gate is a long walk', 3);
  if (barrows) add('good', 'Compost bays', `${plural(barrows, 'barrow')} of crumbly compost ready in bay 3`, 5);
  // pests and diseases
  const eaten = Object.entries(pests.eaten);
  if (eaten.length) { const n = eaten.reduce((a, [, v]) => a + v, 0), top = eaten.sort((a, b) => b[1] - a[1])[0][0]; add('bad', 'Slugs', `ate ${n} ${n === 1 ? lower(top) : many(top, 2)} seedling${n === 1 ? '' : 's'} in ${bedsText(pests.eatenBeds)}`, 1); }
  else if (pests.holes >= 3) add('warn', 'Slugs', `holes in the leaves of ${pests.holes} plants`, 4);
  if (pests.blightNew) add('bad', 'Potato blight', `brown patches on ${plural(pests.blightNew, 'potato', 'potatoes')}: cut the haulm to save the tubers`, 0);
  if (pests.haulmDead) add('bad', 'Blight', `killed the tops of ${plural(pests.haulmDead, 'potato', 'potatoes')}${pests.tubers ? `; ${pests.tubers} with rotting tubers` : ', the tubers are sound'}`, 1);
  if (pests.pigeons) add('bad', 'Pigeons', `stripped ${plural(pests.pigeons, 'brassica')} in ${bedsText(pests.pigeonBeds)}: net them`, 1);
  if (pests.mice) add('bad', 'Mice', `dug up ${pests.mice} sown seed${pests.mice > 1 ? 's' : ''}: sow peas and beans in trays while it is cold`, 2);
  if (pests.club) add('bad', 'Clubroot', `swollen roots on ${plural(pests.club, 'brassica')}: brassicas grew in that soil before`, 2);
  if (pests.fly) add('bad', 'Carrot fly', `larvae tunnelling in ${plural(pests.fly, 'root')}: fleece keeps the fly out`, 2);
  if (pests.cats) add('warn', 'Cabbage whites', `eggs on ${plural(pests.cats, 'brassica')} in ${bedsText(pests.catBeds)}: pick the caterpillars off`, 2);
  if (pests.blackfly) add('warn', 'Blackfly', `thick on ${plural(pests.blackfly, 'bean')}: pinch out the tops`, 2);
  if (pests.mildew) add('warn', 'Powdery mildew', `white leaves on ${pests.mildew}: water at the roots`, 4);
  if (pests.frogs) add('good', 'The pond', 'a frog has moved in: fewer slugs on wet nights', 3);
  if (pests.hog) add('good', 'Log pile', 'a hedgehog has moved in: it hunts slugs at night', 3);
  if (pests.bloom) add('good', 'Flower strip', 'in bloom: hoverflies and ladybirds for the blackfly', 4);
  if (pests.caught >= 4) add('good', 'Beer traps', `caught about ${pests.caught} slugs`, 6);
  if (pests.trapsDry) add('info', 'Beer traps', `${plural(pests.trapsDry, 'trap')} dry: top up the beer`, 6);
  if (out >= 8 && days.slice(4).some((d) => d.rain)) add('info', 'Slugs', `${out} out on the beds this morning: pick them off`, 5);
  // the harvest and the kitchen
  const prodList = (o) => Object.entries(o).map(([p, n]) => `${Math.round(n * 10) / 10} ${PRODUCE[p].name.toLowerCase()}`).join(', ');
  if (kit.coins > 0) add('good', 'Swap table', `£${kit.coins.toFixed(2)} in the honesty box for ${prodList(kit.sold)}${kit.glut.length ? ` (a glut of ${PRODUCE[kit.glut[0]].name.toLowerCase()}: half price after ${5})` : ''}`, 2);
  if (kit.unsold >= 1) add('info', 'Swap table', `${Math.round(kit.unsold)} left over came back to the kitchen`, 6);
  if (kit.meals) add('good', 'Kitchen', `${kit.meals} of ${kit.want} meals from the plot this week`, 5);
  const spoiled = Object.keys(kit.spoiled);
  if (spoiled.length) add('warn', 'Kitchen', `${prodList(kit.spoiled)} went over before it was eaten: onto the compost`, 3);
  if (Object.keys(kit.storeGone).length) add('warn', 'The store', `${prodList(kit.storeGone)} past keeping: thrown out`, 3);
  if (kit.rotting >= 0.3) add('bad', 'The store', 'something is rotting in a sack: sort it before it spreads', 1);
  if (crop.marrows) add('warn', 'Courgette', `${crop.marrows === 1 ? 'one' : crop.marrows} left too long turned into a marrow`, 3);
  if (crop.stopped) add('warn', 'Picking', `${crop.stopped} plants left unpicked set seed and stopped cropping`, 3);
  if (crop.volunteers) add('info', 'Volunteers', `${crop.volunteers} potatoes came up where tubers were missed last summer`, 4);
  // the perennials, the greenhouse, the site
  const perName = (p) => PERENNIALS[p.kind].name;
  for (const p of per.ready) add('good', perName(p), p.kind === 'asparagus' ? 'spears up: ready to cut' : p.kind === 'rhubarb' ? 'stalks ready to pull' : p.kind === 'currant' ? 'the strings of currants are black: pick them' : 'apples ready to pick', 2);
  for (const p of per.weedy) add('warn', perName(p), 'weeds are taking over: weed it, then mulch', 3);
  if (gh.frost) add('bad', 'Greenhouse', 'a hard frost finished the tomatoes', 2);
  else if (gh.dry) add('warn', 'Greenhouse', 'the tomatoes went dry all week: water them every visit', 2);
  if (gh.ripe) add('good', 'Greenhouse', 'the first tomatoes are turning red', 2);
  for (const g of met) add('good', 'Goal', `${g.text.charAt(0).toLowerCase()}${g.text.slice(1)}: done!`, 1);
  if (owedPaid > 0) add('info', 'Rent', `£${owedPaid.toFixed(2)} of the rent owed came out of the honesty box`, 6);
  if (walk) add(walk.kind === 'nod' || walk.kind === 'cleared' || walk.kind === 'withdrawn' ? 'good' : 'bad', walk.kind === 'recheck' ? 'Re-inspection' : 'Walk-round', { nod: `Gwen walked round: ${Math.round(walk.score * 100)}% worked, a nod`, cleared: 'Gwen walked round: the letter is off your file', note: 'Gwen left a friendly note', warning: 'a warning letter from the committee', withdrawn: 'the re-inspection passed: letter withdrawn', notice: 'a notice to quit from the committee', lost: 'plot 14 has gone back to the committee' }[walk.kind], 0);
  lines.sort((a, b) => a.pri - b.pri);
  const wr = nextWalkround(S.week), cult = cultivation(S);
  const until = (wr - clampWeek(S.week) + 52) % 52;
  const committee = { weeks: until, beds: cult.beds, of: cult.of, need: Math.ceil(cult.of / 3), ...(S.com ? committeeLine(S, until) : {}) };
  const report = { page, from: fromWeek, to: S.week, year: S.year, days, rain, soilT: Math.round(S.soilT * 10) / 10, spell: S.spell ? { ...S.spell } : null, lines: lines.slice(0, 8).map(({ tone, who, what }) => ({ tone, who, what })), committee, walk, rent, brief, lost: walk?.kind === 'lost' };
  S.last = report;
  S.log.push({ week: S.week, year: S.year, rain, spell: S.spell?.kind || null, t: Math.round(days.reduce((a, d) => a + d.t, 0) / 7), lines: report.lines.map((l) => `${l.who}: ${l.what}`) });
  if (S.log.length > 60) S.log.shift();
  return report;
}

export const toneColor = (t) => ({ good: P.good, warn: P.warn, bad: P.bad, info: P.water }[t] || P.ink);
export const bedsOf = BEDS;
