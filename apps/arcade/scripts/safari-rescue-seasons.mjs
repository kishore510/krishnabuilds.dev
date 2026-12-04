// Safari Rescue's season bot: plays a new story park from day 1 for whole
// seasons, with everything the game runs each step (animals, staff,
// visitors, rescues, the seasons, the story, the books), and a scripted
// player making the choices. Used to tune the economy (phase 6) and by the
// tests.
//
// - "good": builds the second trough, a kiosk, loos, benches and the vet hut
//   early, hires a keeper, prices the ticket at what visitors think is fair,
//   answers calls it can afford, builds each rescued species a proper
//   habitat (the right fence, water, shade, food), releases what it cannot
//   house, takes on a vet, a ranger and a guide as the park grows, clears
//   the snares and buys the woods when it can.
// - "careless": charges the top ticket, builds the vet hut late and nothing
//   for visitors, hires nobody, puts every rescued animal in the zebras'
//   habitat whatever it needs, and takes a loan whenever money runs out.
// - `switchAt`: a careless park that turns good from that day (recovery).
//
//   node --no-warnings scripts/safari-rescue-seasons.mjs [days] [seed]
import * as G from '../games/safari-rescue/js/grid.js';
import * as Z from '../games/safari-rescue/js/animals.js';
import * as E from '../games/safari-rescue/js/economy.js';
import * as RS from '../games/safari-rescue/js/rescues.js';
import * as M from '../games/safari-rescue/js/mission.js';
import * as ST from '../games/safari-rescue/js/story.js';
import * as SE from '../games/safari-rescue/js/seasons.js';
import { skyAt } from '../games/safari-rescue/js/sky.js';
import { makeCrew, hire, stepCrew } from '../games/safari-rescue/js/staff.js';
import { makeCrowd, stepCrowd } from '../games/safari-rescue/js/visitors.js';
import { put, connectTrail, besideTrail } from '../games/safari-rescue/js/sandbox.js';
import { DAY_SECONDS, SPECIES, TOOLS, T, TICKET, PLOTS } from '../games/safari-rescue/js/data.js';
import { autopilot } from './safari-rescue-pilot.mjs';

const FENCE_TOOL = { standard: 'fence', strong: 'strong', tall: 'tall' };

// a new story park, as main.js's newPark() makes it
export function storyWorld(seed = 1) {
  const park = G.makePark(seed);
  G.startLand(park);
  const zoo = Z.makeZoo(seed + 11);
  const hb = G.START.habitat;
  Z.startHerd(park, zoo, park.regions.id[G.idx(park, hb.x0 + 3, hb.y1 - 3)], 6);
  const R = RS.makeRescue(seed + 41, 0); R.storyMode = true; R.random = false;
  return { park, zoo, crew: makeCrew(seed + 21), econ: E.makeEcon(), crowd: makeCrowd(seed + 31), R, st: ST.makeStory(), se: SE.makeSeasons(seed + 51), home: park.regions.id[G.idx(park, hb.x0 + 3, hb.y1 - 3)] };
}

// spend money on the books the way main.js does
function build(w, tool, cells) {
  const r = G.place(w.park, tool, cells);
  if (r.cost) E.note(w.econ, 'build', -r.cost);
  return r.placed.length > 0;
}
function near(w, tool, x, y) {
  const before = w.park.money, at = besideTrail(w.park, tool, x, y, w.park.money);
  if (at) E.note(w.econ, 'build', -(before - w.park.money));
  return at;
}
const count = (park, kind) => [...park.objects.values()].filter((o) => o.kind === kind).length;

// A clear rectangle of owned dry land, a tile of margin round it free of
// buildings, nearest to (x, y) in tiles.
function findSpot(park, wd, ht, x0, y0) {
  let best = null, bd = 1e9;
  for (let y = 1; y + ht < park.h - 1; y++) for (let x = 1; x + wd < park.w - 1; x++) {
    const d = Math.hypot(x + wd / 2 - x0, y + ht / 2 - y0);
    if (d >= bd) continue;
    let ok = true;
    for (let yy = y - 1; yy <= y + ht && ok; yy++) for (let xx = x - 1; xx <= x + wd && ok; xx++) {
      const i = G.idx(park, xx, yy);
      if (park.build[i] || park.obj[i] >= 0) ok = false;
      else if (yy >= y && yy < y + ht && xx >= x && xx < x + wd && (park.terrain[i] === T.WATER || !G.owns(park, xx, yy))) ok = false;
    }
    if (ok) { bd = d; best = { x, y, w: wd, h: ht }; }
  }
  return best;
}
// What a habitat for n adults of a species costs, roughly (to save up for).
function habitatPlan(sp, n) {
  const S = SPECIES[sp], side = Math.max(7, Math.ceil(Math.sqrt(S.space * n * 1.3)) + 2);
  const r = { w: side + 1, h: side };
  const fence = TOOLS[FENCE_TOOL[S.fence]].cost * 2 * (r.w + r.h - 2);
  const extras = (S.cool.includes('pool') ? 600 : 250) + (S.cool.includes('wallow') ? 350 : 0) + (S.food.includes('feeder') ? 300 : 0) + (S.food.includes('browse') ? 800 : 0) + 120 * 2;
  return { ...r, cost: fence + extras + 200 };
}
// Build a habitat for a species: fence ring (clearing scenery in the way),
// water, food, shade trees, mud, and a trail to it. Returns its region.
function buildHabitat(w, sp, n, near0) {
  const { park } = w, S = SPECIES[sp], p = habitatPlan(sp, n);
  if (park.money < p.cost) return null;
  const r = findSpot(park, p.w, p.h, near0.x, near0.y);
  if (!r) return null;
  const cells = [];
  for (let k = 0; k < r.w; k++) cells.push({ x: r.x + k, y: r.y }, { x: r.x + k, y: r.y + r.h - 1 });
  for (let k = 1; k < r.h - 1; k++) cells.push({ x: r.x, y: r.y + k }, { x: r.x + r.w - 1, y: r.y + k });
  build(w, 'clear', cells);
  build(w, FENCE_TOOL[S.fence], cells);
  const money = park.money;
  put(park, S.cool.includes('pool') ? 'pool' : 'trough', r, 'tl');
  if (S.cool.includes('wallow')) put(park, 'wallow', r, 'bl');
  if (S.food.includes('feeder')) put(park, 'hay', r, 'tr');
  if (S.food.includes('browse') && !S.food.includes('graze')) { put(park, 'browse', r, 'tr'); put(park, 'browse', r, 'bl'); }
  else if (S.food.includes('browse')) put(park, 'browse', r, 'br');
  put(park, 'tree', r, 'br'); put(park, 'tree', r, 'bl');
  if (sp === 'rhino') put(park, 'rocks', r, 'tr');
  E.note(w.econ, 'build', -(money - park.money));
  const before = park.money;
  connectTrail(park, r);
  E.note(w.econ, 'build', -(before - park.money));
  const reg = park.regions.id[G.idx(park, r.x + 1, r.y + 1)];
  return park.regions.open[reg] ? null : reg;
}
// the habitat a species lives in already (a closed one with a fence that holds it)
function habitatOf(w, sp) {
  Z.sync(w.park, w.zoo);
  for (const [reg, h] of w.zoo.hab) if (!h.open && h.count[sp] && Z.fenceOk(h, sp)) {
    const need = h.spaceNeed + SPECIES[sp].space;
    if (h.tiles.length >= need * 0.9) return reg;
  }
  for (const reg of w.built?.[sp] || []) if (!w.zoo.hab.has(reg) && !w.park.regions.open[reg]) return reg;
  return null;
}

// the player's choices, a few times an hour of park time
function think(w, style, day, sky) {
  const { park, zoo, crew, econ, R, st } = w;
  const L = G.START.lodge;
  const good = style === 'good';
  if (park.money < 300 && econ.loans < 2) E.takeLoan(econ, park);
  if (!good) {
    econ.ticket = 28;
    if (day >= 3 && !RS.vetHut(park) && park.money > TOOLS.vet.cost + 200) near(w, 'vet', L.x + 13, L.y);
  } else {
    // the ticket at what visitors think is fair, once a morning
    if (w.priced !== day) { w.priced = day; econ.ticket = Math.max(TICKET.min, Math.min(TICKET.max, E.fairTicket(econ) - 1)); }
    if (econ.loans && park.money > 14000) E.repayLoan(econ, park);
    // day one: water first, then the visitors' basics and the vet hut
    if (count(park, 'trough') + count(park, 'pool') < 2) build(w, 'trough', [{ x: 8, y: 16 }]) || build(w, 'trough', [{ x: 12, y: 16 }]);
    if (!count(park, 'kiosk')) near(w, 'kiosk', L.x + 6, L.y);
    if (!count(park, 'toilets')) near(w, 'toilets', L.x + 9, L.y);
    if (!crew.list.some((p) => p.kind === 'keeper')) hire(crew, park, 'keeper');
    if (!RS.vetHut(park) && park.money > TOOLS.vet.cost + 400) near(w, 'vet', L.x + 13, L.y);
    if (count(park, 'bench') < 3 && park.money > 1500) near(w, 'bench', [20, 30, 44][count(park, 'bench')], 26);
    if (!count(park, 'sign') && park.money > 1500) near(w, 'sign', 12, G.START.habitat.y1 + 2);
    if (!count(park, 'deck') && park.money > 2500) near(w, 'deck', 12, G.START.habitat.y1 + 2);
    // staff as the park grows
    const has = (k) => crew.list.filter((p) => p.kind === k).length;
    if (!has('vet') && R.ward.length && park.money > 2500) hire(crew, park, 'vet');
    if (!has('guide') && econ.lastDay?.visitors > 35 && park.money > 3000) hire(crew, park, 'guide');
    if (has('keeper') < 2 && zoo.animals.length > 14 && park.money > 3000) hire(crew, park, 'keeper');
    // chapter 2: the ranger post, the snares, the woods
    if (st.ch >= 1) {
      if (!RS.rangerPost(park) && park.money > TOOLS.ranger.cost + 1500) near(w, 'ranger', L.x + 18, L.y - 3);
      if (RS.rangerPost(park) && !has('ranger')) hire(crew, park, 'ranger');
      if (has('ranger')) st.snares.forEach((s, k) => ST.clearSnare(st, k));
      if (!park.land.has('woods') && park.money > PLOTS.woods.cost + 2500) { const r = G.buyPlot(park, 'woods'); if (r.ok) E.note(econ, 'land', -r.cost); }
    }
  }
  // a call on the radio: go if it can be afforded (careless: only the story's)
  const c = R.call;
  if (c && !RS.blocked(R, park, zoo, c) && (c.story || (good && park.money > c.cost + 1500))) {
    const call = RS.accept(R, park, zoo, econ);
    const m = M.makeMission(call);
    for (let k = 0; k < 200 * 30 && !m.done; k++) M.stepMission(m, autopilot(m), 1 / 30);
    RS.finish(R, zoo, econ, park, m.out, park.time);
    w.missions.push({ day, type: call.type, species: call.species, ok: m.out.ok, story: !!call.story });
  }
  // patients who are well again
  for (const a of R.ward.filter((b) => b.ward.heal >= 1 && (!b.calf || !R.ward.some((m) => m.id === b.mum)))) {
    if (!R.ward.includes(a)) continue;
    if (!good) { RS.placePatient(R, zoo, park, a, w.home, park.time); continue; }
    let reg = habitatOf(w, a.species);
    if (reg == null && RS.cannotRelease(a, R)) {
      reg = buildHabitat(w, a.species, { zebra: 4, warthog: 4, elephant: 2, giraffe: 3, rhino: 1.5 }[a.species], a.species === 'giraffe' || !park.land.has('home') ? { x: 52, y: 12 } : { x: 30, y: 12 });
      if (reg == null && a.species === 'giraffe') reg = buildHabitat(w, a.species, 3, { x: 30, y: 12 });
      if (reg != null) (w.built[a.species] ||= []).push(reg);
    }
    if (reg != null) RS.placePatient(R, zoo, park, a, reg, park.time);
    else if (!RS.cannotRelease(a, R)) RS.release(R, zoo, econ, a, day);
  }
}

// Run a story park for `days` game days. Returns a line per day and totals.
export function runSeasons({ days = 24, seed = 1, style = 'good', switchAt = 0, dt = 0.25, world } = {}) {
  const w = world || storyWorld(seed);
  w.built = {}; w.missions = [];
  const { park, zoo, crew, econ, crowd, R, st, se } = w;
  const log = [], goals = {};
  let time = park.time || 0, thinkT = 0, minMoney = park.money;
  for (let k = 0; k < (days * DAY_SECONDS) / dt; k++) {
    park.time = time;
    const sky = skyAt(time, park.seed);
    const now = switchAt && sky.day >= switchAt ? 'good' : style;
    Z.stepZoo(park, zoo, dt, sky);
    stepCrew(park, zoo, crew, econ, dt, sky);
    stepCrowd(park, zoo, crowd, crew, econ, dt, sky);
    RS.stepRescue(R, park, zoo, crew, econ, dt, time);
    SE.stepSeasons(se, park, zoo, sky, dt);
    ST.stepStory(st, { park, zoo, R, econ, crew, sky, story: st, ui: { did: {} } }, dt, time);
    for (const e of st.events.splice(0)) {
      if (e.kind === 'goal') goals[e.goal.id] = sky.day;
      if (e.kind === 'end') ST.nextChapter(st, 'no');
    }
    R.events.length = 0; se.events.length = 0; crew.events.length = 0; crowd.events.length = 0;
    if ((thinkT -= dt) <= 0) { thinkT = 6; think(w, now, sky.day, sky); }
    time += dt;
    const out = E.stepEcon(park, zoo, crew, econ, skyAt(time, park.seed), R.ward);
    minMoney = Math.min(minMoney, park.money);
    if (out.day) {
      const as = zoo.animals;
      log.push({
        day: out.day.no, money: Math.round(park.money), net: Math.round(out.day.net), visitors: out.day.visitors, ticket: econ.ticket,
        stars: +E.stars(econ).toFixed(2), avg: +(econ.reviews.reduce((s, v) => s + v, 0) / econ.reviews.length).toFixed(2), rep: +econ.rep.toFixed(2), fame: +econ.fame.toFixed(2), lines: Object.fromEntries(Object.entries(out.day.lines).filter(([, v]) => v).map(([k, v]) => [k, Math.round(v)])), mood: +(as.reduce((s, a) => s + Z.moodScore(a), 0) / as.length).toFixed(2),
        sick: as.filter((a) => a.health < 0.4).length, animals: as.length, staff: crew.list.length, loans: econ.loans, ch: st.ch,
      });
    }
  }
  return { ...w, log, goals, minMoney: Math.round(minMoney), money: Math.round(park.money), stars: +E.stars(econ).toFixed(2), ch: st.ch, done: Object.keys(st.done) };
}

if (import.meta.url === `file://${process.argv[1]}`) {
  const days = +(process.argv[2] || 24), seed = +(process.argv[3] || 1);
  for (const [name, o] of [['GOOD', { style: 'good' }], ['CARELESS', { style: 'careless' }], ['CARELESS, THEN GOOD FROM DAY 13', { style: 'careless', switchAt: 13 }]]) {
    const t0 = Date.now(), r = runSeasons({ days, seed, ...o });
    console.log(`\n${name} · ${days} days · seed ${seed} · ${((Date.now() - t0) / 1000).toFixed(1)}s`);
    console.log(`  money $${r.money} (lowest $${r.minMoney}) · stars ${r.stars} · chapter ${r.ch + 1} · goals ${r.done.join(' ')}`);
    console.log(`  goals by day: ${Object.entries(r.goals).map(([g, d]) => `${g}@${d}`).join(' ')}`);
    console.log(`  missions: ${r.missions.map((m) => `${m.day}:${m.type}/${m.species}${m.ok ? '' : ' FAIL'}`).join(' ')}`);
    for (const d of r.log) console.log(process.env.LINES ? JSON.stringify(d.lines) : '', `  day ${String(d.day).padStart(2)}: $${String(d.money).padStart(6)} net ${String(d.net).padStart(5)} · ${String(d.visitors).padStart(3)} visitors at $${d.ticket} · ${d.stars}★ (${d.avg}+${d.rep}+${d.fame}) · mood ${d.mood} · ${d.animals} animals (${d.sick} sick) · ${d.staff} staff · loans ${d.loans} · ch ${d.ch + 1}`);
  }
}
