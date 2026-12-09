// Losing the Plot (the allotment sim at games/losing-the-plot/):
// the calendar and weather, the plot grid, the hand jobs, the broad bean's
// growth, couch grass, the week passing and the save; pests and the soil;
// the harvest, the kitchen, the store, the swap table and structures.
import test from 'node:test';
import assert from 'node:assert/strict';

const base = '../games/losing-the-plot/js/';
const D = await import(base + 'data.js');
const W = await import(base + 'weather.js');
const PL = await import(base + 'plot.js');
const C = await import(base + 'crops.js');
const K = await import(base + 'weeds.js');
const WK = await import(base + 'week.js');
const SV = await import(base + 'save.js');
const HV = await import(base + 'harvest.js');
const KI = await import(base + 'kitchen.js');
const BU = await import(base + 'build.js');

// a plot with no couch and no plants, for clean experiments
function bare(seed = 3) {
  const S = PL.newGame(seed);
  S.couch = []; S.plants = []; S.drills = [];
  return S;
}
const cell = (S, x, y) => S.cells[y * D.GRID.W + x];

test('the calendar names weeks the way a gardener would', () => {
  assert.equal(W.partOfMonth(8), 'late February');
  assert.equal(W.partOfMonth(9), 'early March');
  assert.equal(W.partOfMonth(23), 'early June');
  assert.equal(W.monthOf(52), 11);
  assert.equal(W.clampWeek(53), 1);
  assert.equal(W.seasonOf(28), 'summer');
  assert.equal(W.nextWalkround(14), 26);
  assert.equal(W.nextWalkround(52), 52);
  // the climate curve: cold in winter, warm in July, smooth in between
  assert.ok(W.meanTemp(3) < 6 && W.meanTemp(29) > 16);
  for (let w = 1; w < 52; w++) assert.ok(Math.abs(W.meanTemp(w + 1) - W.meanTemp(w)) < 1.2, `week ${w}`);
  assert.ok(W.daylightFor(25) > W.daylightFor(8));
});

test('a week of weather is seeded and plausible', () => {
  const a = { rs: 9 }, b = { rs: 9 };
  assert.deepEqual(W.makeWeek(a, 10), W.makeWeek(b, 10));
  let frosts = 0, summerFrosts = 0, rain = 0;
  const S = { rs: 4 };
  for (let i = 0; i < 40; i++) {
    for (const d of W.makeWeek(S, 4)) { if (d.min <= 0) frosts++; if (d.rain) rain++; }
    for (const d of W.makeWeek(S, 29)) if (d.min <= -1) summerFrosts++;
  }
  assert.ok(frosts > 40, 'January has frosts');
  assert.equal(summerFrosts, 0, 'no frost in July');
  assert.ok(rain > 80 && rain < 220);
});

test('the plot: ten beds of 6 x 7 cells, a path and the features, on one grid', () => {
  assert.equal(D.BEDS.length, 10);
  for (const b of D.BEDS) {
    assert.equal(b.x1 - b.x0 + 1, 6); assert.equal(b.y1 - b.y0 + 1, 7);
    for (let y = b.y0; y <= b.y1; y++) for (let x = b.x0; x <= b.x1; x++) assert.equal(PL.kindAt(x, y), 'bed');
  }
  const S = PL.newGame(1);
  assert.equal(S.cells.length, D.GRID.W * D.GRID.H);
  assert.equal(S.cells.filter((c) => c.kind === 'bed').length, 420);
  assert.equal(PL.kindAt(20, 9), 'path');
  assert.equal(PL.kindAt(2, 2), 'shed');
  assert.equal(PL.kindAt(3, 15), 'compost');
  assert.equal(PL.kindAt(16, 3), 'grass');
});

test('a new game: plot 14 under couch, with Ada\'s row of beans in bed 1', () => {
  const a = PL.newGame(7), b = PL.newGame(7);
  assert.deepEqual(JSON.stringify(a), JSON.stringify(b), 'same seed, same plot');
  assert.equal(a.week, D.START_WEEK);
  assert.ok(a.plants.length >= 12 && a.plants.every((p) => p.crop === 'bean' && p.stage === 'young'));
  assert.ok(a.couch.length > 30);
  assert.ok(D.BEDS.slice(1).every((bd) => PL.bedState(a, bd).dug === 0), 'the other beds are turf');
  assert.equal(PL.bedState(a, D.BEDS[0]).dug, 1);
  assert.equal(a.inv.bean, 24);
  assert.ok(a.visit.day >= 170 && a.visit.energy === 100);
});

test('forking turns turf to dug, loosens it and costs daylight and energy', () => {
  const S = bare();
  const before = { ...S.visit };
  const r = PL.forkCell(S, 18, 3, 1);
  assert.ok(r.ok && r.full && r.was === 'turf');
  assert.equal(cell(S, 18, 3).state, 'dug');
  assert.ok(cell(S, 18, 3).loose > 0);
  assert.equal(S.visit.day, before.day - D.JOBS.forkTurf.day);
  assert.equal(S.visit.energy, before.energy - D.JOBS.forkTurf.energy);
  // half a push leaves it rough
  const h = PL.forkCell(S, 19, 3, 0.4);
  assert.ok(h.ok && !h.full); assert.equal(cell(S, 19, 3).state, 'rough');
  // not the path, and not where something grows
  assert.equal(PL.forkCell(S, 20, 9).why, 'path');
  const T = PL.newGame(7);
  const p = T.plants[0];
  assert.equal(PL.forkCell(T, Math.floor(p.x), p.y).why, 'crop');
  // digging wet soil spoils the crumb
  const c = cell(S, 20, 4); c.moist = 0.95; const s0 = c.struct;
  assert.ok(PL.forkCell(S, 20, 4).wet); assert.ok(c.struct < s0);
});

test('a drill needs dug soil in one bed; seed needs a drill and room', () => {
  const S = bare();
  assert.equal(PL.drawDrill(S, 3, 17.1, 22.9).why, 'undug');
  for (let x = 17; x <= 22; x++) PL.forkCell(S, x, 3);
  assert.ok(PL.drawDrill(S, 3, 17.1, 19).ok);
  assert.ok(PL.drawDrill(S, 3, 18.5, 22.9).joined, 'an overlapping drill joins the first');
  assert.equal(S.drills.length, 1);
  assert.equal(PL.drawDrill(S, 3, 17.1, 17.2).why, 'short');
  assert.equal(PL.sowSeed(S, 'bean', 18, 4).why, 'drill');
  assert.ok(PL.sowSeed(S, 'bean', 18, 3).ok);
  assert.equal(PL.sowSeed(S, 'bean', 18.1, 3).why, 'close', 'beans want 20 cm');
  assert.ok(PL.sowSeed(S, 'bean', 18.4, 3).ok);
  assert.equal(S.inv.bean, 22);
  S.inv.bean = 0;
  assert.equal(PL.sowSeed(S, 'bean', 19, 3).why, 'none');
});

// grow a plant through the weeks with average weather
function grow(p, fromWeek, weeks, o = {}) {
  const cl = { moist: o.moist ?? 0.6, fert: 0.5 };
  let soilT = o.soilT ?? W.meanTemp(fromWeek) - 1;
  const seen = {};
  for (let i = 0; i < weeks; i++) {
    const t = W.meanTemp(fromWeek + i) + (o.dt || 0);
    const days = Array.from({ length: 7 }, () => ({ t, min: t - 4 + (o.frost || 0), rain: 0 }));
    const soilTs = days.map((d) => (soilT += (d.t - soilT) * 0.3));
    C.growWeek(p, days, soilTs, cl, { weeds: o.couch || 0, crowd: o.crowd || 0, rand: () => 0.99 });
    if (!(p.stage in seen)) seen[p.stage] = fromWeek + i + 1;
  }
  return seen;
}

test('a broad bean sown in March comes up, flowers and crops on time', () => {
  const p = { crop: 'bean', gdd: 0, v: 1 };
  const seen = grow(p, 9, 26);
  assert.ok(seen.seedling >= 11 && seen.seedling <= 15, `up in week ${seen.seedling}`);
  assert.ok(seen.flowering >= 18 && seen.flowering <= 23, `flowers in week ${seen.flowering}`);
  assert.ok(seen.ready >= 23 && seen.ready <= 29, `pods ready in week ${seen.ready}`);
  assert.ok(C.heightOf(p) > 80);
  // the stages run in order and the height never jumps back
  const order = D.CROPS.bean.stages.map((s) => s.id);
  const weeks = order.filter((s) => seen[s]).map((s) => seen[s]);
  assert.deepEqual(weeks, [...weeks].sort((a, b) => a - b));
});

test('an autumn-sown bean overwinters small and crops in early summer', () => {
  const p = { crop: 'bean', gdd: 0, v: 2 };
  const seen = grow(p, 45, 30, { soilT: 9 });
  assert.ok(C.stageIndex({ crop: 'bean', gdd: p.gdd }) >= 7);
  assert.ok(seen.young <= 52 || seen.young < 8, 'young by midwinter');
  const flower = seen.flowering > 40 ? seen.flowering - 52 : seen.flowering;
  assert.ok(flower >= 14 && flower <= 21, `flowers in week ${flower}`);
});

test('seed waits in cold soil, may rot if cold and wet, and frost nips grown tops', () => {
  const p = { crop: 'bean', gdd: 0, v: 3 };
  grow(p, 2, 4, { soilT: 3, dt: -2 });
  assert.equal(C.stageIndex(p), 0, 'nothing happens below 5°C');
  const q = { crop: 'bean', gdd: 0, v: 4 };
  const days = Array.from({ length: 7 }, () => ({ t: 3, min: 0, rain: 5 }));
  let ev = {};
  for (let i = 0; i < 6 && !ev.rot; i++) ev = C.growWeek(q, days, days.map(() => 3), { moist: 0.95, fert: 0.5 }, { rand: () => 0.1 });
  assert.ok(ev.rot && q.dead === 'rot');
  const r = { crop: 'bean', gdd: 400, v: 5 };
  const hard = Array.from({ length: 7 }, (_, i) => ({ t: 6, min: i === 3 ? -5 : 2, rain: 0 }));
  ev = C.growWeek(r, hard, hard.map(() => 6), { moist: 0.6, fert: 0.5 }, { rand: () => 0.9 });
  assert.ok(ev.nip && r.nip === 1);
  assert.ok(r.gdd < 400 + 30);
});

test('weeds and drought slow a crop', () => {
  const a = { crop: 'bean', gdd: 200, v: 1 }, b = { crop: 'bean', gdd: 200, v: 1 }, c = { crop: 'bean', gdd: 200, v: 1 };
  grow(a, 14, 6); grow(b, 14, 6, { couch: 1.5 }); grow(c, 14, 6, { moist: 0.1 });
  assert.ok(b.gdd < a.gdd * 0.85, 'couch competes');
  assert.ok(c.gdd < a.gdd * 0.6, 'a parched crop barely grows');
});

test('couch pulled from firm soil snaps and leaves pieces; forked soil gives it up whole', () => {
  const S = bare();
  const k = K.addCouch(S, 3, 17.2, 21.8, 8);
  const sx = k.shoots[1];
  const r = K.pullCouch(S, k, sx, 1);
  assert.ok(!r.whole);
  assert.ok(r.cm <= 61, `only about 60 cm from firm soil (${r.cm})`);
  assert.equal(r.left.length, 2, 'a piece left either side');
  assert.ok(r.left.every((p) => p.snapEnd));
  // fork the whole run, then pull: it comes out whole
  const T = bare();
  const k2 = K.addCouch(T, 3, 17.2, 21.8, 8);
  for (let x = 17; x <= 21; x++) PL.forkCell(T, x, 3);
  assert.ok(K.pullSpan(T, k2, k2.shoots[0]).loose);
  const r2 = K.pullCouch(T, k2, k2.shoots[0], 1);
  assert.ok(r2.whole); assert.equal(T.couch.length, 0);
  assert.equal(r2.cm, Math.round((21.8 - 17.2) * 50));
  // pulled too fast (q < 1) it snaps even from loose soil
  const U2 = bare();
  const k3 = K.addCouch(U2, 3, 17.2, 19.8, 8);
  for (let x = 17; x <= 19; x++) PL.forkCell(U2, x, 3);
  const r3 = K.pullCouch(U2, k3, k3.shoots[0], 0.4);
  assert.ok(!r3.whole && U2.couch.length >= 1);
});

test('a snapped piece shoots again in a week or two; couch creeps when warm, sits when cold', () => {
  const S = bare();
  const k = K.addCouch(S, 3, 17.2, 18.6, 8, { shoots: [17.9] });
  K.pullCouch(S, k, 17.9, 1);
  const bits = S.couch.filter((p) => p.snapped);
  assert.ok(bits.length >= 1 && bits.every((p) => !p.shoots.length));
  K.couchWeek(S, 9, 14); K.couchWeek(S, 9, 15);
  assert.ok(S.couch.every((p) => p.shoots.length > 0), 'every bit has shot again');
  const T = bare();
  K.addCouch(T, 3, 18, 19, 8);
  const len = () => T.couch.reduce((a, p) => a + p.x1 - p.x0, 0);
  K.couchWeek(T, 3, 4);
  assert.equal(len(), 1, 'cold soil: no growth');
  for (let i = 0; i < 10; i++) K.couchWeek(T, 12, 16 + i);
  assert.ok(len() > 1.3, `crept to ${len().toFixed(2)} cells`);
  for (const p of T.couch) { const b = D.BEDS[1]; assert.ok(p.x0 >= b.x0 && p.x1 <= b.x1 + 1, 'stays in its bed'); }
});

test('going home: a week passes, a new visit starts and the report says what happened', () => {
  const S = PL.newGame(11);
  for (let x = 17; x <= 22; x++) PL.forkCell(S, x, 3);
  PL.drawDrill(S, 3, 17.1, 22.9);
  for (let x = 17.3; x < 22.9; x += 0.4) PL.sowSeed(S, 'bean', x, 3);
  S.visit.day = 0;
  const r = WK.passWeek(S);
  assert.equal(S.week, 9); assert.equal(r.from, 8); assert.equal(r.to, 9);
  assert.equal(r.days.length, 7);
  assert.equal(S.visit.day, S.visit.dayMax);
  assert.ok(r.lines.length >= 1 && r.lines.every((l) => l.who && l.what));
  assert.ok(r.lines.some((l) => /beans|Seed sown/i.test(l.who)));
  assert.equal(r.committee.weeks, 4);
  let up = 0;
  for (let i = 0; i < 8; i++) up += WK.passWeek(S).lines.filter((l) => /came up/.test(l.what)).length;
  assert.ok(up >= 1, 'the beans came up');
  // the year turns over
  S.week = 52; WK.passWeek(S);
  assert.equal(S.week, 1); assert.equal(S.year, 2);
});

test('the save round-trips, migrates and rejects garbage', () => {
  const S = PL.newGame(5);
  PL.forkCell(S, 18, 3); WK.passWeek(S);
  const back = SV.validate(SV.migrate(JSON.parse(JSON.stringify({ ...S, settings: { calm: true }, view: { mode: 'side', row: 3, x: 20 } }))));
  assert.ok(back);
  assert.equal(back.week, S.week); assert.equal(back.cells[3 * 50 + 18].state, 'dug');
  assert.equal(back.plants.length, S.plants.length); assert.equal(back.couch.length, S.couch.length);
  assert.ok(back.settings.calm); assert.equal(back.view.mode, 'side');
  assert.equal(SV.validate(SV.migrate(null)), null);
  assert.equal(SV.validate(SV.migrate({ v: 99 })), null);
  assert.equal(SV.validate(SV.migrate({ v: 1, cells: [1, 2] })), null);
  // bad fields are clamped or dropped, not trusted
  const bad = JSON.parse(JSON.stringify(S));
  bad.plants.push({ id: 999, crop: 'triffid', x: 3, y: 3 });
  bad.cells[0].moist = 7; bad.week = 80; bad.couch.push({ id: 1000, y: 3, x0: 5, x1: 2 });
  const v = SV.validate(SV.migrate(bad));
  assert.equal(v.plants.length, S.plants.length);
  assert.equal(v.cells[0].moist, 1); assert.equal(v.week, 52);
  assert.equal(v.couch.length, S.couch.length);
  assert.ok(v.nextId > Math.max(...v.plants.map((p) => p.id), ...v.couch.map((k) => k.id)));
  // storage helpers
  const mem = { d: {}, getItem(k) { return this.d[k] ?? null; }, setItem(k, x) { this.d[k] = x; } };
  assert.ok(SV.store(mem, S));
  assert.equal(SV.load(mem).week, S.week);
  assert.equal(SV.SAVE_KEY, 'losingThePlotSave');
});

test('cultivation: the committee counts beds that are dug and not lost to weeds', () => {
  const S = PL.newGame(2);
  const before = PL.cultivation(S).beds;
  const b = D.BEDS[1];
  S.couch = S.couch.filter((k) => !(k.y >= b.y0 && k.y <= b.y1 && k.x0 < b.x1 + 1 && k.x1 > b.x0));
  for (let y = b.y0; y <= b.y1; y++) for (let x = b.x0; x <= b.x1; x++) PL.forkCell(S, x, y);
  assert.equal(PL.cultivation(S).beds, before + 1);
});

// ---------- phase 2: the growing year ----------
const BOT = await import('./losing-the-plot-bot.mjs');

test('every crop comes up and crops near its design timing, sown in season', () => {
  // weeks from sowing to ready, average weather (design.md, the crop table)
  const want = { bean: [14, 19], pea: [10, 16], runner: [10, 14], kale: [16, 21], cabbage: [17, 24], carrot: [11, 17], parsnip: [28, 36], beet: [8, 14], onion: [19, 25], potato: [12, 17], courgette: [8, 12], lettuce: [5, 14] };
  for (const k of D.CROP_ORDER.filter((c) => !D.CROPS[c].cover)) {
    const K = D.CROPS[k], from = K.sow[0][0] + 2;
    const p = { crop: k, gdd: 0, v: 1 };
    const seen = grow(p, from, 45, { soilT: Math.max(W.meanTemp(from) - 0.5, K.minSoil + 0.5) });
    const wks = seen.ready - from;
    assert.ok(seen.seedling - from <= (k === 'parsnip' ? 8 : 6), `${k} up in ${seen.seedling - from} weeks`);
    assert.ok(wks >= want[k][0] && wks <= want[k][1], `${k} ready after ${wks} weeks`);
    // every stage has art-able heights that never fall before the crop is over
    const hs = K.stages.slice(0, K.stages.findIndex((s) => s.id === 'ready')).map((s) => s.h); // (onion tops fall over when ready)
    assert.deepEqual(hs, [...hs].sort((a, b) => a - b), `${k} heights grow`);
  }
});

test('tender crops die in a frost once up; hardy ones are nipped; seed below ground waits', () => {
  const frost = Array.from({ length: 7 }, (_, i) => ({ t: 8, min: i === 2 ? -1 : 4, rain: 0 }));
  const up = { crop: 'courgette', gdd: 120, v: 1 }, seed = { crop: 'courgette', gdd: 5, v: 2 };
  assert.equal(C.growWeek(up, frost, frost.map(() => 9), { moist: 0.6, fert: 0.5 }).killed, 'frost');
  assert.ok(!C.growWeek(seed, frost, frost.map(() => 9), { moist: 0.6, fert: 0.5 }).killed);
  const spud = { crop: 'potato', gdd: 200, v: 3 };
  assert.ok(C.growWeek(spud, frost, frost.map(() => 9), { moist: 0.6, fert: 0.5 }, { rand: () => 0.9 }).nip, 'frost blackens potato tops');
  // the card's advice knows the window, the soil and the frost
  assert.equal(C.sowAdvice('courgette', 15, 12).tone, 'bad');
  assert.equal(C.sowAdvice('courgette', 17, 12, true).tone, 'good', 'a tray on the windowsill is fine');
  assert.equal(C.sowAdvice('carrot', 18, 10).tone, 'good');
  assert.match(C.sowAdvice('carrot', 12, 5).text, /Too early/);
  assert.match(C.sowAdvice('carrot', 40, 10).text, /Late/);
  assert.match(C.sowAdvice('carrot', 15, 5).text, /soil is 5.0°C/);
  assert.match(C.sowAdvice('beet', 13, 9).text, /bolt/);
});

test('drought wilts, then kills; heat and drought bolt lettuce; a cold start bolts beetroot', () => {
  const hot = Array.from({ length: 7 }, () => ({ t: 22, min: 14, rain: 0 }));
  const dryCell = { moist: 0.05, fert: 0.5 };
  const s = { crop: 'lettuce', gdd: 60, v: 1 };
  C.growWeek(s, hot, hot.map(() => 18), dryCell, { rand: () => 0.99 });
  C.growWeek(s, hot, hot.map(() => 18), dryCell, { rand: () => 0.99 });
  assert.equal(s.dead, 'drought', 'a seedling dies after two parched weeks');
  const l = { crop: 'lettuce', gdd: 260, v: 2 };
  const ev = C.growWeek(l, hot, hot.map(() => 18), { moist: 0.2, fert: 0.5 }, { rand: () => 0.1 });
  assert.ok(ev.bolt && l.bolt && l.stage === 'over' && C.stageName(l) === 'Bolted');
  const b = { crop: 'beet', gdd: 70, v: 3 };
  const cold = Array.from({ length: 7 }, () => ({ t: 6, min: 2, rain: 2 }));
  for (let i = 0; i < 3; i++) C.growWeek(b, cold, cold.map(() => 8), { moist: 0.6, fert: 0.5 }, { rand: () => 0.99 });
  assert.ok(b.vern >= 3);
  b.gdd = 330;
  assert.ok(C.growWeek(b, cold, cold.map(() => 8), { moist: 0.6, fert: 0.5 }, { rand: () => 0.1 }).bolt);
});

test('crowded seedlings grow slowly until thinned; wide crops want every other row', () => {
  const a = { crop: 'carrot', gdd: 220, v: 1 }, b = { crop: 'carrot', gdd: 220, v: 1 };
  grow(a, 20, 6); grow(b, 20, 6, { crowd: 2 });
  assert.ok(b.gdd < a.gdd * 0.75, 'crowded carrots lag');
  const S = bare();
  for (let x = 0; x < 20; x++) PL.addPlant(S, 'carrot', 18 + x * 0.1, 3, { gdd: 200 });
  const mid = S.plants[10];
  assert.ok(PL.crowdOf(S, mid) > 1);
  const r = PL.pullCrop(S, S.plants[11]);
  assert.equal(r.kind, 'thinned');
  for (let i = S.plants.length - 1; i >= 0; i -= 2) PL.pullCrop(S, S.plants[i]);
  assert.ok(PL.crowdOf(S, S.plants[3]) < 0.5, 'thinned to 10 cm');
  const cab = PL.addPlant(S, 'cabbage', 30.5, 4, { gdd: 300 });
  PL.addPlant(S, 'cabbage', 30.6, 5, { gdd: 300 });
  assert.ok(PL.crowdOf(S, cab) > 0.4, 'a cabbage in the next row shades it');
});

test('annual weeds come up from the seed bank in worked soil, not turf or mulch, and seed if left', () => {
  const S = bare();
  S.weeds = [];
  const b = D.BEDS[2];
  for (let y = b.y0; y <= b.y0 + 2; y++) for (let x = b.x0; x <= b.x1; x++) PL.forkCell(S, x, y);
  for (let x = b.x0; x <= b.x1; x++) cell(S, x, b.y0 + 2).mulch = 10;
  for (const c of S.cells) { c.moist = 0.6; c.seed = c.kind === 'bed' ? 0.5 : 0; }
  const days = Array.from({ length: 7 }, () => ({ t: 12, min: 6, rain: 2 }));
  const out = K.otherWeedsWeek(S, days, 11, 18);
  assert.ok(out.up > 5);
  assert.ok(S.weeds.every((w) => cell(S, Math.floor(w.x), w.y).state !== 'turf' && !cell(S, Math.floor(w.x), w.y).mulch));
  // left alone they flower and seed into the bank round them
  const w = S.weeds.find((q) => q.kind === 'groundsel') || K.addWeed(S, 'groundsel', b.x0 + 2.5, b.y0);
  w.gdd = 215; w.stage = K.weedStage(w);
  const c0 = cell(S, Math.floor(w.x), w.y).seed;
  K.otherWeedsWeek(S, days, 11, 18);
  assert.ok(cell(S, Math.floor(w.x), w.y).seed > c0 - 0.2, 'seeding feeds the bank');
  // bittercress in seed pops when pulled, flinging seed round it
  const bc = K.addWeed(S, 'bittercress', b.x0 + 4.5, b.y0 + 1, { gdd: 180 });
  bc.stage = K.weedStage(bc);
  const next = cell(S, Math.floor(bc.x) - 2, bc.y), before = next.seed;
  const r = K.pullWeed(S, bc);
  assert.ok(r.popped && r.gone && next.seed > before);
});

test('dandelion roots snap in firm soil and regrow; bindweed always snaps but weakens', () => {
  const S = bare();
  S.weeds = [];
  const d = K.addWeed(S, 'dandelion', 18.5, 3, { gdd: 300, root: 20 });
  let r = K.pullWeed(S, d);
  assert.ok(!r.whole && !r.gone && d.root > 10 && !d.top && d.regrow === 3, 'firm: 8 cm comes, the rest stays');
  for (let i = 0; i < 4; i++) K.otherWeedsWeek(S, Array.from({ length: 7 }, () => ({ t: 12, min: 5, rain: 1 })), 10, 20);
  assert.ok(d.top, 'it shoots again');
  PL.forkCell(S, 18, 3);
  r = K.pullWeed(S, d);
  assert.ok(r.whole && r.gone, 'forked loose, it comes out whole');
  const bw = K.addWeed(S, 'bindweed', 30.5, 4, { gdd: 100 });
  let pulls = 0;
  while (S.weeds.includes(bw) && pulls < 12) { bw.top = true; r = K.pullWeed(S, bw); pulls++; }
  assert.ok(pulls >= 4 && pulls <= 7, `gone after ${pulls} pulls`);
});

test('the hoe: skims over, slices seedlings at the right depth, cuts onions when too deep', () => {
  const S = bare();
  S.weeds = [];
  for (let x = 17; x <= 22; x++) PL.forkCell(S, x, 3);
  for (const c of S.cells) c.moist = 0.5;
  const add = () => { for (let i = 0; i < 6; i++) K.addWeed(S, 'groundsel', 17.5 + i * 0.9, 3, { gdd: 20 }); };
  add();
  assert.equal(PL.hoeRange(S, 3, 17, 23, 0.05).missed, 6, 'too shallow: it skims over');
  const r = PL.hoeRange(S, 3, 17, 23, 0.4);
  assert.equal(r.killed, 6); assert.equal(S.weeds.length, 0);
  const onion = PL.addPlant(S, 'onion', 19.5, 3, { gdd: 200 });
  add();
  const g0 = onion.gdd;
  const deep = PL.hoeRange(S, 3, 17, 23, 0.9);
  assert.ok(deep.cut.includes(onion) && onion.gdd < g0, 'too deep: the onion roots are cut');
  // in wet soil some hoed seedlings re-root
  S.weeds = []; add(); for (const c of S.cells) c.moist = 0.9;
  let re = 0;
  for (let i = 0; i < 5; i++) { re += PL.hoeRange(S, 3, 17, 23, 0.4).rerooted; }
  assert.ok(re > 0);
  // turf: the hoe bounces off
  assert.ok(PL.hoeRange(S, 3, 24, 26, 0.4).turf > 0);
});

test('water: the can fills from the butt, then the trough; it cannot waterlog a cell', () => {
  const S = bare();
  const b = D.BEDS[1];
  for (let x = b.x0; x <= b.x1; x++) cell(S, x, 3).moist = 0.1;
  S.butt = 0.05; S.can = 0;
  const day0 = S.visit.day;
  const r = PL.waterRow(S, b, 3, 0.7);
  assert.ok(r.litres > 50 && r.fills >= 5 && r.trough >= 4, 'an empty butt means the long walk');
  for (let x = b.x0; x <= b.x1; x++) assert.ok(cell(S, x, 3).moist >= 0.68);
  assert.ok(day0 - S.visit.day > 30);
  S.butt = 1; S.can = 10;
  cell(S, 18, 4).moist = 0.85;
  PL.pour(S, 18.5, 4, 10);
  assert.ok(cell(S, 18, 4).moist <= 0.9);
  assert.equal(PL.fillCan(S), 'butt');
});

test('mulch keeps the soil moist and smothers seedlings, but waits for sown seed', () => {
  const S = bare();
  const b = D.BEDS[1];
  for (let y = 3; y <= 4; y++) for (let x = b.x0; x <= b.x1; x++) { PL.forkCell(S, x, y); cell(S, x, y).moist = 0.6; }
  K.addWeed(S, 'chickweed', b.x0 + 1.5, 3, { gdd: 10 });
  assert.ok(PL.mulchRow(S, b, 3).smothered >= 1);
  assert.equal(S.mulch, D.MULCH.barrows - 1);
  PL.drawDrill(S, 4, b.x0, b.x1 + 1); PL.sowSeed(S, 'bean', b.x0 + 0.5, 4);
  assert.equal(PL.mulchRow(S, b, 4).why, 'seed');
  S.plants = []; S.weeds = [];
  S.last = null; S.spell = { kind: 'dry', left: 3 };
  WK.passWeek(S);
  assert.ok(cell(S, b.x0, 3).moist > cell(S, b.x0, 4).moist + 0.05, 'the mulched row stays moister');
});

test('trays: sow on the windowsill, plant out when young, with a little shock', () => {
  const S = bare();
  S.inv.cabbage = 40;
  assert.equal(PL.sowTray(S, 'carrot').why, 'direct');
  const t = PL.sowTray(S, 'cabbage').tray;
  assert.equal(t.n, 12); assert.equal(S.inv.cabbage, 28);
  for (let x = 17; x <= 22; x++) PL.forkCell(S, x, 3);
  assert.equal(PL.plantOut(S, t, 17.5, 3).why, 'small');
  S.week = 14;
  for (let i = 0; i < 6 && !PL.trayReady(t); i++) WK.passWeek(S);
  assert.ok(PL.trayReady(t), 'ready to plant out in a few weeks');
  const p = PL.plantOut(S, t, 17.5, 3).plant;
  assert.ok(p.shock >= 1 && p.gdd === t.gdd);
  assert.equal(PL.plantOut(S, t, 17.7, 3).why, 'close');
  assert.equal(t.n, 11);
});

test('dry and wet spells: summers bring dry spells, autumns wet ones, with rests between', () => {
  const S = { rs: 11, spell: null };
  const dry = Array(13).fill(0), wet = Array(13).fill(0);
  let runs = 0;
  for (let y = 0; y < 40; y++) for (let w = 1; w <= 52; w++) {
    const r = W.advanceSpell(S, w);
    if (r?.started) runs++;
    if (S.spell?.kind === 'dry') dry[W.monthOf(w)]++;
    if (S.spell?.kind === 'wet') wet[W.monthOf(w)]++;
  }
  assert.ok(runs / 40 > 1 && runs / 40 < 5, `${(runs / 40).toFixed(1)} spells a year`);
  assert.ok(dry[5] + dry[6] > dry[0] + dry[11] + 5, 'dry spells in summer');
  assert.ok(wet[10] + wet[11] > wet[5] + wet[6], 'wet spells in late autumn');
  // a dry spell's week: hardly any rain
  const sp = { rs: 3, spell: { kind: 'dry', left: 3 } };
  let rain = 0;
  for (let i = 0; i < 10; i++) rain += W.makeWeek(sp, 26).filter((d) => d.rain).length;
  assert.ok(rain < 8);
});

test('a phase 1 save migrates to the current version and keeps the plot', () => {
  const S = PL.newGame(4);
  PL.forkCell(S, 18, 3);
  const v1 = JSON.parse(JSON.stringify(S));
  v1.v = 1; delete v1.weeds; delete v1.trays; delete v1.can; delete v1.mulch; delete v1.spell;
  v1.inv = { bean: 20 };
  const back = SV.validate(SV.migrate(v1));
  assert.equal(back.v, SV.SAVE_VERSION);
  assert.equal(back.cells[3 * 50 + 18].state, 'dug');
  assert.equal(back.inv.bean, 20); assert.equal(back.inv.carrot, 0);
  assert.deepEqual(back.weeds, []); assert.equal(back.mulch, D.MULCH.barrows);
  // a version 2 save keeps its weeds, trays and plant state
  S.inv.lettuce = 30; PL.sowTray(S, 'lettuce');
  S.plants[0].bolt = 1; S.plants[0].q = 0.7;
  const v2 = SV.validate(SV.migrate(JSON.parse(JSON.stringify(S))));
  assert.equal(v2.weeds.length, S.weeds.length); assert.equal(v2.trays.length, 1);
  assert.equal(v2.plants[0].bolt, 1); assert.equal(v2.plants[0].q, 0.7);
});

test('the gardener bot: a good gardener out-grows a careless one', () => {
  const good = BOT.playYear(7919, 'good', 30), bad = BOT.playYear(7919, 'careless', 30);
  assert.ok(good.yield > bad.yield * 1.4, `good ${good.yield}, careless ${bad.yield}`);
  assert.ok(good.kinds >= 5, `${good.kinds} crops`);
  assert.ok(bad.lost.drought >= good.lost.drought, 'the careless one loses more to drought');
  assert.ok(bad.bank > good.bank, 'and lets weeds seed');
});

// ---------- phase 3: pests, protection and the soil ----------
const PE = await import(base + 'pests.js');
const SO = await import(base + 'soil.js');
const SB = await import(base + 'sandbox.js');
const bed = (id) => D.BEDS[id - 1];
// a plot with every bed dug and a row of `crop` grown to `gdd`
function grown(seed, crop, b, y, gdd, n = 5) {
  const S = PL.newGame(seed);
  S.plants = []; S.couch = []; S.weeds = [];
  for (const c of S.cells) if (c.kind === 'bed') { c.state = 'dug'; c.club = 0; }
  const out = [];
  for (let i = 0; i < n; i++) out.push(PL.addPlant(S, crop, b.x0 + 0.3 + i * 1.1, y, { gdd }));
  return { S, ps: out };
}
const wetWeek = (t = 15) => Array.from({ length: 7 }, (_, i) => ({ t, min: t - 4, rain: i % 2 ? 0 : 6, sym: 'rain' }));
const dryWeek = (t = 15) => Array.from({ length: 7 }, () => ({ t, min: t - 4, rain: 0, sym: 'sun' }));

test('a phase 2 save migrates on: pests, kit, compost and the history of bed 9', () => {
  const S = PL.newGame(5);
  const v2 = JSON.parse(JSON.stringify(S));
  v2.v = 2;
  for (const k of ['slugs', 'slugsOut', 'kit', 'covers', 'traps', 'wild', 'hist', 'heap', 'manure']) delete v2[k];
  for (const c of v2.cells) { delete c.club; delete c.lime; delete c.fresh; }
  v2.mulchT = 3; v2.inv = { bean: 10, carrot: 300 };
  const back = SV.validate(SV.migrate(v2));
  assert.equal(back.v, SV.SAVE_VERSION);
  assert.equal(back.slugs.length, 13);
  assert.equal(back.kit.net, D.KIT.net.start); assert.deepEqual(back.covers, []);
  assert.equal(back.inv.carrot, 300); assert.equal(back.inv.sarpo, 0); assert.equal(back.inv.greenman, 0);
  assert.ok(back.heap && back.manure, 'compost bays and manure heap');
  assert.equal(back.mulchT, undefined);
  const b9 = bed(9);
  assert.ok(back.cells[b9.y0 * 50 + b9.x0].club > 0, 'clubroot waits in bed 9');
  assert.equal(back.hist[9].Brassicas, back.year - 1);
  // and a version 3 save keeps its covers, traps and plant damage
  S.kit.traps = 1;
  PE.putCover(S, bed(3), 3, 'net'); PE.setTrap(S, bed(4).x0 + 1, 2);
  PL.addPlant(S, 'kale', bed(3).x0 + 1, 3, { gdd: 500, cats: 3, hit: 0.3, collar: 1 });
  const v3 = SV.validate(SV.migrate(JSON.parse(JSON.stringify(S))));
  assert.equal(v3.covers.length, 1); assert.equal(v3.traps.length, 1);
  const k = v3.plants.find((p) => p.crop === 'kale');
  assert.equal(k.cats, 3); assert.equal(k.hit, 0.3); assert.equal(k.collar, 1);
});

test('covers come from the shed and go back; a net keeps pigeons and cabbage whites off', () => {
  const b = bed(3);
  const { S, ps } = grown(11, 'kale', b, 2, 520);
  for (let i = 0; i < 5; i++) PL.addPlant(S, 'kale', b.x0 + 0.3 + i * 1.1, 4, { gdd: 520 });
  const had = S.kit.net;
  assert.ok(PE.putCover(S, b, 2, 'net').ok);
  assert.equal(S.kit.net, had - 1);
  assert.equal(PE.putCover(S, b, 2, 'net').why, 'already');
  assert.equal(PE.coverOf(S, ps[0]), 'net');
  for (let w = 24; w <= 34; w++) { S.week = w; PE.pestsWeek(S, wetWeek(16), w); }
  const netted = S.plants.filter((p) => p.y === 2), open = S.plants.filter((p) => p.y === 4);
  assert.ok(netted.every((p) => !p.cats), 'no caterpillars under the net');
  assert.ok(open.some((p) => p.cats || p.hit > 0.1), 'the open row is found');
  assert.ok(PE.takeCover(S, PE.coverAt(S, b.id, 2)).ok);
  assert.equal(S.kit.net, had);
  // no kit left: refused
  S.kit.fleece = 0;
  assert.equal(PE.putCover(S, b, 4, 'fleece').why, 'none');
});

test('fleece keeps carrot fly out; a resistant variety is hit less', () => {
  const b = bed(4);
  let under = 0, open = 0, flyaway = 0;
  for (let seed = 1; seed <= 12; seed++) {
    const { S } = grown(seed, 'carrot', b, 2, 300, 6);
    for (let i = 0; i < 6; i++) { PL.addPlant(S, 'carrot', b.x0 + 0.3 + i * 0.9, 4, { gdd: 300 }); PL.addPlant(S, 'carrot', b.x0 + 0.3 + i * 0.9, 6, { gdd: 300, var: 'flyaway' }); }
    PE.putCover(S, b, 2, 'fleece');
    for (let w = 19; w <= 25; w++) PE.pestsWeek(S, dryWeek(14), w);
    under += S.plants.filter((p) => p.y === 2 && p.fly).length;
    open += S.plants.filter((p) => p.y === 4 && p.fly).length;
    flyaway += S.plants.filter((p) => p.y === 6 && p.fly).length;
  }
  assert.equal(under, 0);
  assert.ok(open > 10, `open row hit ${open}`);
  assert.ok(flyaway < open * 0.6, `resistant ${flyaway} vs ${open}`);
  assert.equal(D.seedCrop('flyaway'), 'carrot'); assert.equal(D.seedCrop('sarpo'), 'potato');
});

test('slugs: wet weeks raise a bed\'s slugs, dry ones and frogs bring them down; picking and collars help', () => {
  const b = bed(5);
  const { S } = grown(3, 'lettuce', b, 2, 120, 6);
  const i = 4;
  S.slugs[i] = 0.2;
  for (let w = 20; w < 24; w++) PE.pestsWeek(S, wetWeek(), w);
  const wet = S.slugs[i];
  assert.ok(wet > 0.4, `wet weeks: ${wet}`);
  for (let w = 24; w < 27; w++) PE.pestsWeek(S, dryWeek(), w);
  assert.ok(S.slugs[i] < wet * 0.6, `dry weeks: ${S.slugs[i]}`);
  // frogs in the pond eat them on wet weeks
  const a = grown(3, 'lettuce', b, 2, 120, 0).S, f = grown(3, 'lettuce', b, 2, 120, 0).S;
  f.wild.pond = { week: 1, year: 1 }; f.wild.frogs = 3;
  for (let w = 20; w < 26; w++) { PE.pestsWeek(a, wetWeek(), w); PE.pestsWeek(f, wetWeek(), w); }
  assert.ok(f.slugs[i] < a.slugs[i] * 0.8, `frogs ${f.slugs[i]} vs ${a.slugs[i]}`);
  // picking one off lowers the bed's population and costs a moment
  S.slugsOut = [{ id: 1, x: b.x0 + 1, y: 2, snail: 0 }];
  const before = S.slugs[i], day = S.visit.day;
  assert.ok(PE.pickSlug(S, S.slugsOut[0]).ok);
  assert.ok(S.slugs[i] < before && S.visit.day < day && !S.slugsOut.length);
  // collared seedlings survive more often than bare ones
  let bare = 0, coll = 0;
  for (let seed = 1; seed <= 30; seed++) {
    const g = grown(seed, 'lettuce', b, 2, 120, 5).S;
    g.plants.forEach((p, j) => { if (j % 2) p.collar = 1; });
    g.slugs[i] = 0.9;
    PE.pestsWeek(g, wetWeek(), 22);
    bare += g.plants.filter((p, j) => !(j % 2) && p.dead).length; coll += g.plants.filter((p, j) => j % 2 && p.dead).length;
  }
  assert.ok(coll < bare, `collared lost ${coll}, bare ${bare}`);
});

test('a beer trap catches slugs while it has beer, then needs topping up', () => {
  const b = bed(5);
  const { S } = grown(4, 'lettuce', b, 2, 300, 3);
  S.kit.traps = 1;
  assert.ok(PE.setTrap(S, b.x0 + 2, 2).ok);
  assert.equal(PE.setTrap(S, b.x0 + 5, 4).why, 'none');
  S.slugs[4] = 0.6;
  const r1 = PE.pestsWeek(S, wetWeek(), 22);
  assert.ok(r1.caught > 0);
  PE.pestsWeek(S, wetWeek(), 23);
  assert.equal(S.traps[0].beer, 0);
  assert.equal(PE.pestsWeek(S, wetWeek(), 24).caught, 0, 'a dry trap catches nothing');
  assert.ok(PE.setTrap(S, b.x0 + 2.2, 2).refilled);
});

test('blight: cut the haulm and the tubers stay sound; earthing up guards them', () => {
  const b = bed(2);
  let cutRot = 0, leftRot = 0;
  for (let seed = 1; seed <= 20; seed++) {
    const { S, ps } = grown(seed, 'potato', b, 2, 400, 4);
    ps.forEach((p) => { p.blight = 0.3; });
    PE.cutHaulmRow(S, b, 2);
    const o = grown(seed, 'potato', b, 4, 400, 4);
    o.ps.forEach((p) => { p.blight = 0.3; });
    for (let w = 28; w < 34; w++) { PE.pestsWeek(S, wetWeek(17), w); PE.pestsWeek(o.S, wetWeek(17), w); }
    cutRot += S.plants.filter((p) => p.tuberRot).length; leftRot += o.S.plants.filter((p) => p.tuberRot).length;
    assert.ok(o.S.plants.every((p) => p.haulmDead), 'left alone, blight kills the tops');
  }
  assert.equal(cutRot, 0);
  assert.ok(leftRot > 30, `left alone: ${leftRot} of 80 rot`);
  const { S, ps } = grown(1, 'potato', b, 2, 200, 2);
  assert.ok(PE.earthUp(S, ps[0]).ok); assert.ok(PE.earthUp(S, ps[0]).ok);
  assert.equal(PE.earthUp(S, ps[0]).why, 'already');
});

test('blackfly: pinching a bean in flower takes the colony with it', () => {
  const { S, ps } = grown(2, 'bean', bed(1), 3, 450, 2);
  ps[0].aph = 0.5;
  assert.equal(PE.pinch(S, grown(2, 'bean', bed(1), 3, 100, 1).ps[0]).why, 'early');
  const r = PE.pinch(S, ps[0]);
  assert.ok(r.ok && r.had && ps[0].aph < 0.2 && ps[0].pinched);
  assert.equal(PE.pinch(S, ps[0]).why, 'already');
  assert.equal(PE.pickCats(S, ps[1]).why, 'none');
});

test('compost: greens and browns in bay 1, forked into bay 2 to rot, ready in bay 3', () => {
  const S = PL.newGame(6);
  S.heap = { g: 0, b: 0, vol: 0, p: 0, r: 0.5, turned: 9 };
  assert.equal(SO.turnHeap(S).why, 'small');
  SO.addGreens(S, 1.4); S.kit.straw = 2; SO.addBrowns(S);
  const r = SO.turnHeap(S);
  assert.ok(r.ok && r.moved > 2 && S.heap.g === 0 && S.heap.vol > 2);
  assert.equal(SO.turnHeap(S).why, 'fresh');
  const mulch = S.mulch;
  let weeks = 0;
  while (S.mulch === mulch && weeks < 60) { SO.compostWeek(S, 14); weeks++; if (weeks % 4 === 0) SO.turnHeap(S); }
  assert.ok(S.mulch > mulch, 'compost came ready');
  assert.ok(weeks >= 8 && weeks <= 20, `ready in ${weeks} weeks`);
  // all greens rots slower than a good mix
  const mixed = { vol: 3, p: 0, r: 0.5, turned: 9 }, slimy = { vol: 3, p: 0, r: 0.95, turned: 9 };
  assert.ok(SO.heapSpeed(slimy, 14) < SO.heapSpeed(mixed, 14));
  // weeds pulled before they seed go on the heap
  const T = PL.newGame(8), g = T.heap.g, w = K.addWeed(T, 'groundsel', 12.4, 3, { gdd: 40 });
  K.pullWeed(T, w, 1);
  assert.ok(T.heap.g > g);
});

test('manure must rot first; lime holds clubroot back; rotation remembers last year', () => {
  const S = PL.newGame(9), b = bed(4), y = 3;
  for (let x = b.x0; x <= b.x1; x++) S.cells[y * 50 + x].state = 'dug';
  assert.ok(PE.buyKit(S, 'manure').ok);
  assert.equal(S.manure.n, D.KIT.manure.pack); assert.equal(SO.manureRotted(S), false);
  const r = SO.manureRow(S, b, y);
  assert.ok(r.ok && r.fresh && S.cells[y * 50 + b.x0].fresh > 0);
  for (let i = 0; i < D.COMPOST.manureAge; i++) SO.soilWeek(S, 0);
  assert.ok(SO.manureRotted(S));
  assert.equal(S.cells[y * 50 + b.x0].fresh, 0, 'the fresh manure has rotted in');
  S.kit.lime = 1;
  assert.ok(SO.limeRow(S, b, y).ok && S.cells[y * 50 + b.x0].lime > 0);
  // clubroot strikes brassicas in bed 9, less often in limed soil
  let bare = 0, limed = 0;
  for (let seed = 1; seed <= 30; seed++) {
    const T = PL.newGame(seed), b9 = bed(9);
    for (let x = b9.x0; x <= b9.x1; x++) { T.cells[13 * 50 + x].state = 'dug'; T.cells[15 * 50 + x].state = 'dug'; T.cells[15 * 50 + x].lime = 100; }
    for (let i = 0; i < 5; i++) { PL.addPlant(T, 'cabbage', b9.x0 + 0.3 + i * 1.1, 13, { gdd: 200 }); PL.addPlant(T, 'cabbage', b9.x0 + 0.3 + i * 1.1, 15, { gdd: 200 }); }
    for (let w = 20; w < 26; w++) PE.pestsWeek(T, dryWeek(), w);
    bare += T.plants.filter((p) => p.y === 13 && p.club).length; limed += T.plants.filter((p) => p.y === 15 && p.club).length;
  }
  assert.ok(bare > 20 && limed < bare * 0.6, `clubroot ${bare} bare, ${limed} limed`);
  // rotation: a bed of brassicas this year is tired for brassicas next year
  const T = PL.newGame(10);
  PL.addPlant(T, 'kale', bed(6).x0 + 1, 13, { gdd: 500 });
  SO.recordRotation(T);
  assert.equal(SO.tired(T, 6, 'Brassicas'), false);
  T.year++;
  assert.equal(SO.tired(T, 6, 'Brassicas'), true);
  const p = PL.addPlant(T, 'kale', bed(6).x0 + 2, 13, { gdd: 500 }), q = PL.addPlant(T, 'kale', bed(7).x0 + 2, 13, { gdd: 500 });
  const c = { struct: 0.5, fresh: 0 };
  assert.ok(SO.soilFactor(T, p, c) < SO.soilFactor(T, q, c));
  assert.equal(SO.bedHistory(T, 6)[0].family, 'Brassicas');
});

test('green manure covers bare soil, keeps weeds down, and digs back in as food', () => {
  const S = PL.newGame(12), b = bed(5), y = 3;
  for (let x = b.x0; x <= b.x1; x++) S.cells[y * 50 + x].state = 'dug';
  S.inv.greenman = 50;
  assert.ok(PL.drawDrill(S, y, b.x0 + 0.05, b.x1 + 0.95).ok);
  assert.ok(PL.sowSeed(S, 'greenman', b.x0 + 0.5, y).ok);
  const p = S.plants.find((q) => q.crop === 'greenman');
  p.gdd = 450; p.stage = 'growing';
  assert.ok(SO.covered(S, b.x0, y));
  const c = S.cells[y * 50 + b.x0], f = c.fert;
  const r = PL.forkCell(S, b.x0, y, 1);
  assert.ok(r.ok && r.green > 0.9 && c.fert > f, 'dug in');
  assert.ok(!S.plants.includes(p));
});

test('wild corners: a pond brings frogs in spring, a log pile a hedgehog; they cost money and time', () => {
  const S = PL.newGame(13);
  S.coins = 5;
  assert.equal(PE.buildWild(S, 'pond').why, 'coins');
  assert.ok(PE.buildWild(S, 'logs').ok);
  assert.equal(PE.buildWild(S, 'logs').why, 'already');
  S.coins = 30; S.visit.day = 400; S.visit.energy = 100;
  assert.ok(PE.buildWild(S, 'pond').ok);
  let frogs = 0, hog = 0;
  for (let w = 9; w <= 30; w++) { const r = PE.pestsWeek(S, wetWeek(12), w); if (r.frogs) frogs = w; if (r.hog) hog = w; }
  assert.ok(S.wild.frogs > 0 && frogs >= D.WILDLIFE.frogsFrom, `frogs by week ${frogs}`);
  assert.ok(S.wild.hog > 0 && hog >= D.WILDLIFE.hogFrom, `hedgehog by week ${hog}`);
  // wildflowers are sown in spring only
  S.week = 40; S.coins = 30;
  assert.equal(PE.buildWild(S, 'flowers').why, 'season');
});

test('supports: runners take a pole from the shed; without one they sprawl and crop less', () => {
  const S = PL.newGame(14), b = bed(7), y = 13;
  for (let x = b.x0; x <= b.x1; x++) S.cells[y * 50 + x].state = 'dug';
  S.inv.runner = 10; S.kit.poles = 1;
  PL.drawDrill(S, y, b.x0 + 0.05, b.x1 + 0.95);
  const a = PL.sowSeed(S, 'runner', b.x0 + 0.5, y).plant, c = PL.sowSeed(S, 'runner', b.x0 + 1.5, y).plant;
  assert.equal(a.sup, 1); assert.equal(c.sup, 0);
  a.gdd = c.gdd = 300;
  assert.ok(PE.troubleFactor(c) < PE.troubleFactor(a));
  S.kit.poles = 3;
  assert.equal(PL.supportRow(S, b, y), 1);
  assert.equal(c.sup, 1);
});

test('the sandbox: a midsummer plot with pests and protection, saved apart from the real plot', () => {
  const { S, report } = SB.newSandbox(3);
  assert.equal(S.sandbox, 1);
  assert.ok(S.week >= 26 && S.week <= 28);
  assert.ok(S.covers.length >= 2 && S.traps.length >= 1 && S.wild.pond && S.wild.frogs);
  assert.ok(S.plants.length > 200 && S.plants.some((p) => p.cats) && S.plants.some((p) => p.crop === 'greenman'));
  assert.ok(report.lines.length > 0);
  const mem = new Map(), st = { getItem: (k) => mem.get(k) ?? null, setItem: (k, v) => mem.set(k, v) };
  const own = PL.newGame(1);
  SV.store(st, own);
  SV.store(st, S, {}, SV.SANDBOX_KEY);
  assert.ok(!SV.load(st).sandbox, 'the real plot is untouched');
  const back = SV.load(st, SV.SANDBOX_KEY);
  assert.equal(back.sandbox, 1); assert.equal(back.covers.length, S.covers.length);
});

test('the gardener bot: protection pays; the careful gardener loses far fewer plants to pests', () => {
  const good = BOT.playYear(7919, 'good', 34), bad = BOT.playYear(7919, 'careless', 34);
  const lost = (r) => Object.values(r.pest).reduce((a, n) => a + n, 0);
  assert.ok(lost(good) < lost(bad) * 0.6, `pests: good ${JSON.stringify(good.pest)}, careless ${JSON.stringify(bad.pest)}`);
  assert.ok(good.S.covers.length + (good.S.kit.net || 0) >= 2 && good.S.wild.logs, 'the careful gardener nets and builds (the nets come off once the crop is cut)');
});

// ---------- phase 4: the harvest, the kitchen, the store, the swap ----------
const ripe = (crop, more = 20) => C.stageAt(crop, 'ready') + more;
const fresh = (S) => { S.visit.day = 999; S.visit.energy = 100; };

test('picking: pods go in the basket, picking keeps the plant cropping, once a visit', () => {
  const b = bed(1);
  const { S, ps } = grown(31, 'bean', b, 2, ripe('bean'));
  const p = ps[0];
  assert.equal(HV.harvestable(S, p).how, 'pick');
  const gdd = p.gdd, r = HV.harvestPlant(S, p);
  assert.ok(r.ok && r.prod === 'bean' && r.n > 0);
  assert.equal(KI.basketTotal(S), r.n);
  assert.ok(p.gdd < gdd, 'picking holds it back so it keeps flowering');
  assert.equal(HV.harvestable(S, p).why, 'picked');
  assert.ok(S.plants.includes(p), 'a picked plant stays in');
  // young pods: less, but there
  const { S: S2, ps: y } = grown(31, 'bean', b, 2, C.stageAt('bean', 'pods') + 5);
  const h = HV.harvestable(S2, y[0]);
  assert.ok(h.ok && h.young);
  assert.ok(HV.harvestPlant(S2, y[0]).n < r.n);
  // a whole row from the row card picks what is ready, not the roots
  const { S: S3 } = grown(32, 'bean', b, 2, ripe('bean'));
  PL.addPlant(S3, 'carrot', b.x0 + 4.4, 2, { gdd: ripe('carrot') });
  const row = HV.pickRow(S3, b, 2);
  assert.equal(row.plants, 5); assert.ok(S3.plants.some((q) => q.crop === 'carrot'));
});

test('left unpicked, a courgette becomes a marrow and beans stop', () => {
  const b = bed(5);
  const { S, ps } = grown(33, 'courgette', b, 3, ripe('courgette'), 1);
  const { ps: beans } = (() => { const o = []; for (let i = 0; i < 2; i++) o.push(PL.addPlant(S, 'bean', b.x0 + 2 + i, 5, { gdd: ripe('bean') })); return { ps: o }; })();
  for (let i = 0; i < 3; i++) { HV.harvestWeek(S, S.week + 1); S.week++; }
  assert.equal(ps[0].marrow, 1);
  const r = HV.harvestPlant(S, ps[0]);
  assert.ok(r.marrow); assert.ok(S.basket.some((l) => l.p === 'marrow'));
  for (let i = 0; i < 8; i++) { HV.harvestWeek(S, S.week); S.week++; }
  assert.ok(beans.some((q) => q.stage === 'over'), 'unpicked beans set seed and stop');
});

test('pulling roots: too fast from firm soil snaps them, and snapped roots do not keep', () => {
  const b = bed(4);
  const { S, ps } = grown(34, 'parsnip', b, 2, ripe('parsnip'), 3);
  const firm = HV.harvestPlant(S, ps[0], { q: 0.6 });
  assert.ok(firm.snapped && firm.store === false);
  const steady = HV.harvestPlant(S, ps[1], { q: 1 });
  assert.ok(!steady.snapped && steady.n > firm.n);
  // forked loose first, even a hurried pull comes out whole
  KI.kitchenFields(S); S.cells[2 * D.GRID.W + Math.floor(ps[2].x)].loose = 2;
  assert.ok(!HV.harvestPlant(S, ps[2], { q: 0.6 }).snapped);
  // the snapped lot cannot go into store
  const { S: S2, ps: c } = grown(35, 'parsnip', b, 2, ripe('parsnip'), 1);
  HV.harvestPlant(S2, c[0], { q: 0.5 });
  assert.equal(KI.toStore(S2, 'parsnip').ok, false);
});

test('lifting potatoes: the fork too close spears them, too far leaves some for next spring', () => {
  const b = bed(2), at = C.stageAt('potato', 'over') + 30;
  const lift = (dx, seed) => { const { S, ps } = grown(seed, 'potato', b, 3, at, 1); return { S, p: ps[0], r: HV.harvestPlant(S, ps[0], { dx }) }; };
  const good = lift(0.35, 36), close = lift(0.05, 36), far = lift(0.85, 36);
  assert.equal(good.r.prod, 'potato'); assert.ok(good.r.speared === 0 && good.r.missed === 0);
  assert.ok(close.r.speared > 0 && close.r.n < good.r.n);
  assert.ok(far.r.missed > 0 && far.r.n < good.r.n);
  assert.equal(lift(1.2, 36).r.why, 'far');
  // the missed tubers come up as volunteers in week 17
  const S = far.S, c = S.cells[3 * D.GRID.W + Math.floor(far.p.x)];
  assert.ok(c.vol > 0);
  const v = HV.harvestWeek(S, 17);
  assert.equal(v.volunteers, 1); assert.ok(S.plants.some((q) => q.vol));
  // dug before they are mature: new potatoes, which do not keep
  const { S: S2, ps } = grown(37, 'potato', b, 3, C.stageAt('potato', 'flowering') + 10, 1);
  assert.equal(HV.harvestPlant(S2, ps[0], { dx: 0.35 }).prod, 'newpot');
});

test('the kitchen: the household eats what spoils first, no more than two of a kind, and the rest goes over', () => {
  const S = bare(40);
  KI.addToBasket(S, 'bean', 4); KI.addToBasket(S, 'lettuce', 1); KI.addToBasket(S, 'onion', 3);
  const w = KI.kitchenWeek(S);
  assert.equal(w.meals, 5);
  for (const n of Object.values(w.eaten)) assert.ok(n <= D.HOUSE.same);
  assert.equal(w.eaten.bean, 2); assert.equal(w.eaten.lettuce, 1);
  assert.equal(S.basket.length, 0);
  // beans keep a week: the leftovers go on the compost
  const g = S.heap.g, w2 = KI.kitchenWeek(S);
  assert.ok(!S.larder.some((l) => l.p === 'bean'));
  assert.ok(w2.spoiled.bean > 0 || w2.eaten.bean > 0);
  assert.ok(S.heap.g >= g);
  assert.ok(S.yr.meals >= 5);
});

test('the swap table: coins in the honesty box, a glut fetches less, the unsold come home', () => {
  const S = bare(41), coins = S.coins;
  KI.addToBasket(S, 'courgette', 20);
  assert.equal(KI.putOut(S, 'courgette').n, 20);
  const w = KI.kitchenWeek(S);
  const sold = w.sold.courgette, K = D.PRODUCE.courgette;
  assert.ok(sold >= D.SWAP.demand[0] && sold <= D.SWAP.demand[1]);
  assert.ok(w.glut.includes('courgette'));
  const want = D.SWAP.glut * K.price + (sold - D.SWAP.glut) * K.price * D.SWAP.glutF;
  assert.ok(Math.abs(w.coins - want) < 0.01);
  assert.ok(Math.abs(S.coins - (coins + want)) < 0.01);
  assert.equal(S.table.length, 0); assert.ok(w.unsold > 0);
  // take back: off the table, into the kitchen
  KI.addToBasket(S, 'bean', 2); KI.putOut(S, 'bean'); assert.ok(KI.takeBack(S, 'bean').ok); assert.equal(KI.tableTotal(S), 0);
});

test('the store: onions cure then keep for months, rot spreads unless sorted, and room is limited', () => {
  const S = bare(42); fresh(S);
  KI.addToBasket(S, 'onion', 10); KI.addToBasket(S, 'potato', 10, 0.5);
  assert.ok(KI.toStore(S, 'onion').ok); assert.ok(KI.toStore(S, 'potato').ok);
  assert.equal(KI.storeUsed(S), 16); assert.equal(KI.toStore(S, 'potato').ok, false);
  assert.equal(S.store.find((l) => l.p === 'onion').cure, D.PRODUCE.onion.cure);
  assert.equal(KI.toStore(S, 'bean').why, 'keep');
  const before = S.store.find((l) => l.p === 'potato').rot;
  KI.kitchenWeek(S);
  assert.ok(S.store.find((l) => l.p === 'potato').rot > before, 'rot spreads through a sack');
  assert.ok(KI.sortStore(S).ok);
  assert.ok(!S.store.some((l) => l.rot > 0));
  // a lean-to gives room
  S.coins = 100; fresh(S); assert.ok(BU.build(S, 'leanto').ok);
  assert.equal(KI.storeCap(S), D.STORE.shed + D.STORE.leanto);
});

test('seed saving: a plant left to go over gives seed of your own, which cannot be bought', () => {
  const b = bed(1);
  const { S, ps } = grown(43, 'bean', b, 2, C.stageAt('bean', 'over') + 10, 1);
  ps[0].stage = C.stageOf ? C.stageOf(ps[0]) : 'over';
  assert.equal(HV.harvestable(S, ps[0]).why, 'seedling');
  ps[0].overWk = 2;
  const h = HV.harvestable(S, ps[0]);
  assert.equal(h.how, 'seed');
  const r = HV.harvestPlant(S, ps[0]);
  assert.ok(r.ok && r.id === 'bean14' && r.n > 0);
  assert.equal(S.inv.bean14, r.n);
  assert.equal(S.yr.seed.bean14, r.n);
  assert.equal(PL.buySeed(S, 'bean14').ok, false);
  // it sows like the shop's, a little stronger
  assert.equal(D.seedCrop('bean14'), 'bean');
  assert.ok(D.VARIETIES.bean14.vigour > 1);
});

test('structures: a second butt keeps its water, a cold frame gives a tray, raised beds drain and warm', () => {
  const S = bare(44); fresh(S); S.coins = 200; S.butt = 0.8;
  const litres = S.butt * BU.buttCap(S);
  assert.ok(BU.build(S, 'butt2').ok);
  assert.equal(BU.buttCap(S), 2 * D.WATER.butt);
  assert.ok(Math.abs(S.butt * BU.buttCap(S) - litres) < 1);
  assert.equal(BU.build(S, 'butt2').why, 'already');
  fresh(S); assert.ok(BU.build(S, 'frame').ok); assert.equal(BU.trayMax(S), D.TRAY.max + 1);
  fresh(S); assert.ok(BU.build(S, 'raised', 3).ok);
  const b = bed(3), c = cell(S, b.x0, b.y0);
  assert.equal(c.raised, 1); assert.ok(BU.isRaised(S, 3));
  const poor = bare(44); poor.coins = 1; fresh(poor);
  assert.equal(BU.build(poor, 'leanto').why, 'coins');
  // a raised cell dries faster after rain than the bed beside it
  const o = cell(S, bed(4).x0, bed(4).y0);
  for (const q of [c, o]) { q.state = 'dug'; q.moist = 0.95; }
  WK.passWeek(S);
  assert.ok(c.moist <= o.moist);
});

test('the year turns with a page in the harvest diary', () => {
  const S = bare(45);
  KI.addToBasket(S, 'potato', 6); S.yr.picked.potato = 6; S.yr.firsts.potato = 30;
  S.week = 52;
  const r = WK.passWeek(S);
  assert.ok(r.page && r.page.year === 1);
  assert.equal(r.page.best, 'potato'); assert.ok(r.page.worth > 0);
  assert.equal(S.pages.length, 1); assert.equal(S.year, 2);
  assert.deepEqual(S.yr.picked, {});
});

test('a phase 3 save migrates on and the kitchen survives a round trip', () => {
  const S = PL.newGame(46);
  const v3 = JSON.parse(JSON.stringify(S));
  v3.v = 3;
  for (const k of ['basket', 'larder', 'table', 'store', 'pages', 'yr', 'built', 'raised']) delete v3[k];
  for (const k of ['bean14', 'pea14', 'runner14', 'lettuce14']) delete v3.inv[k];
  const back = SV.validate(SV.migrate(v3));
  assert.equal(back.v, SV.SAVE_VERSION);
  assert.deepEqual(back.basket, []); assert.deepEqual(back.built, {}); assert.deepEqual(back.raised, []);
  assert.equal(back.inv.bean14, 0); assert.equal(back.yr.meals, 0);
  // a v4 save keeps its lots, pages, structures and the harvest marks on plants
  fresh(S); S.coins = 100;
  BU.build(S, 'leanto'); fresh(S); BU.build(S, 'raised', 2);
  KI.addToBasket(S, 'onion', 3); KI.toStore(S, 'onion'); KI.addToBasket(S, 'bean', 2.5);
  const p = PL.addPlant(S, 'bean', bed(1).x0 + 1, 2, { gdd: ripe('bean') }); HV.harvestPlant(S, p);
  S.pages = [{ year: 1, picked: { bean: 3 }, best: 'bean', kinds: 1, meals: 10, coins: 4, sold: 3, spoiled: 1, firsts: [{ crop: 'bean', week: 25 }], seed: { bean14: 8 }, worth: 4.5 }];
  const v4 = SV.validate(SV.migrate(JSON.parse(JSON.stringify(S))));
  assert.equal(v4.store[0].p, 'onion'); assert.equal(v4.store[0].cure, 2);
  assert.ok(v4.basket.length >= 1);
  assert.ok(v4.built.leanto); assert.deepEqual(v4.raised, [2]);
  assert.equal(v4.cells[bed(2).y0 * 50 + bed(2).x0].raised, 1);
  const q = v4.plants.find((o) => o.id === p.id);
  assert.equal(q.picks, 1); assert.ok(q.lastPick > 0);
  assert.equal(v4.pages[0].firsts[0].crop, 'bean'); assert.equal(v4.pages[0].seed.bean14, 8);
  // garbage lots are dropped
  const bad = JSON.parse(JSON.stringify(S)); bad.store = [{ p: 'gold', n: 9 }, null, { p: 'onion', n: -2 }];
  assert.deepEqual(SV.validate(SV.migrate(bad)).store, []);
});

test('the gardener bot: the careful gardener feeds the house and earns at the gate; the careless one does not', () => {
  const good = BOT.playYear(7919, 'good'), bad = BOT.playYear(7919, 'careless');
  assert.ok(good.kitchen.meals >= 40, `good meals ${good.kitchen.meals}`);
  assert.ok(good.kitchen.coins >= 30 && good.kitchen.coins <= 150, `good coins ${good.kitchen.coins}`);
  assert.ok(bad.kitchen.meals < good.kitchen.meals / 3 && bad.kitchen.coins < 5, `careless ${JSON.stringify(bad.kitchen)}`);
  assert.ok(good.kitchen.built.includes('butt2'), 'the careful gardener builds a second butt');
});

// ---------- phase 5: the committee, the neighbours and the years ----------
const SI = await import(base + 'site.js');
const PR = await import(base + 'perennials.js');
const GH = await import(base + 'greenhouse.js');
const FO = await import(base + 'folk.js');
const TU = await import(base + 'tutorial.js');
// work a bed: dug all over and free of weeds
function workBed(S, id) {
  const b = D.ALL_BEDS[id - 1];
  for (let y = b.y0; y <= b.y1; y++) for (let x = b.x0; x <= b.x1; x++) cell(S, x, y).state = 'dug';
  S.couch = S.couch.filter((k) => !(k.y >= b.y0 && k.y <= b.y1 && k.x1 > b.x0 && k.x0 < b.x1 + 1));
  S.weeds = S.weeds.filter((w) => !(w.y >= b.y0 && w.y <= b.y1 && w.x >= b.x0 && w.x < b.x1 + 1));
}

test('the walk-round: a nod, a note, a warning, a notice, and a fair way back', () => {
  const S = PL.newGame(51);
  // the first walk-round of all is gentle: a fifth of the plot will do
  for (const id of [1, 2]) workBed(S, id);
  S.week = 13;
  assert.equal(SI.walkDue(S), 'walk');
  let l = SI.walkRound(S); assert.equal(l.kind, 'nod'); assert.equal(S.com.step, 0);
  // the next asks a third: two beds is a friendly note
  S.week = 26; l = SI.walkRound(S); assert.equal(l.kind, 'note'); assert.equal(S.com.step, 1);
  assert.match(l.text, /friendly note/);
  // still short at the next: a warning, with a re-inspection in six weeks
  S.week = 39; l = SI.walkRound(S); assert.equal(l.kind, 'warning'); assert.equal(S.com.due, SI.absOf(S) + D.COMMITTEE.recheck);
  S.week = 40; assert.equal(SI.walkDue(S), null);
  S.week = 45; assert.equal(SI.walkDue(S), 'recheck');
  // short again: a notice to quit; put right in time, it is withdrawn
  l = SI.walkRound(S, 'recheck'); assert.equal(l.kind, 'notice'); assert.equal(S.com.step, 3);
  for (const id of [3, 4]) workBed(S, id);
  S.week = 51; l = SI.walkRound(S, 'recheck'); assert.equal(l.kind, 'withdrawn'); assert.equal(S.com.step, 1); assert.equal(S.com.due, 0);
  // a good walk-round clears the note off the file
  S.week = 52; l = SI.walkRound(S); assert.equal(l.kind, 'cleared'); assert.equal(S.com.step, 0);
  // and a notice not put right loses the plot
  const T = PL.newGame(52); T.com.walks = 1; T.week = 26; SI.walkRound(T); T.week = 39; SI.walkRound(T); T.week = 45; SI.walkRound(T, 'recheck'); T.week = 51;
  assert.equal(SI.walkRound(T, 'recheck').kind, 'lost'); assert.equal(T.com.step, 4); assert.equal(SI.walkDue(T), null);
  // the bar rises with the years
  T.year = 2; assert.equal(SI.barFor(T), 0.45); assert.ok(SI.recheckBar(T) < SI.barFor(T)); T.year = 5; assert.equal(SI.barFor(T), D.COMMITTEE.bar[2]);
});

test('the score: worked beds count, weeds halve them, and weeded perennials add a little', () => {
  const S = PL.newGame(53);
  const before = SI.siteScore(S).score;
  workBed(S, 3);
  const after = SI.siteScore(S).score;
  assert.ok(Math.abs(after - before - 0.1) < 0.02, `one bed is a tenth: ${before} -> ${after}`);
  // weeds over a third of the bed halve it
  const b = bed(3);
  for (let y = b.y0; y <= b.y0 + 2; y++) for (let x = b.x0; x <= b.x1; x++) K.addWeed(S, 'dandelion', x + 0.5, y, { gdd: 200, root: 14 });
  assert.ok(SI.siteScore(S).beds.find((q) => q.id === 3).good <= 0.5);
  S.per = [{ slot: 'r1', kind: 'rhubarb', weeds: 0.1 }, { slot: 'r2', kind: 'rhubarb', weeds: 0.9 }];
  assert.ok(SI.siteScore(S).score > SI.siteScore({ ...S, per: [] }).score);
});

test('rent: paid at the year end, waived once in hardship, then owed from the honesty box', () => {
  const S = PL.newGame(54);
  S.coins = 40; let l = SI.payRent(S); assert.equal(S.coins, 10); assert.match(l.text, /paid/);
  S.coins = 5; l = SI.payRent(S); assert.equal(S.coins, 5); assert.equal(S.com.waived, S.year); assert.match(l.text, /waives/);
  S.year++; l = SI.payRent(S); assert.equal(S.coins, 0); assert.equal(S.com.owed, 25);
  // what is owed comes out half of what is in hand at a time, leaving some for seed
  S.coins = 12; assert.equal(SI.settleOwed(S), 6); assert.equal(S.com.owed, 19); assert.equal(S.coins, 6);
  // the half plot adds its share
  S.half = { year: 2, week: 13 }; assert.equal(SI.rentDue(S), D.COMMITTEE.rent + D.HALF.rent);
});

test('goals: each year has its own, ticked off as they are met, with a briefing as it starts', () => {
  const S = PL.newGame(55);
  const br = SI.briefing(S);
  assert.equal(br.year, 1); assert.equal(br.goals.length, 4); assert.equal(br.title, D.GOALS[1].title);
  assert.deepEqual(SI.checkGoals(S), []);
  S.yr.picked.bean = 2; S.yr.meals = 31; S.yr.coins = 12;
  const met = SI.checkGoals(S).map((g) => g.id);
  assert.deepEqual(met.sort(), ['firstPick', 'meals30', 'swap10']);
  assert.deepEqual(SI.checkGoals(S), [], 'a goal is met once');
  S.com.best = 0.4; assert.deepEqual(SI.checkGoals(S).map((g) => g.id), ['third']);
  S.year = 2; S.yr.meals = 0;
  const b2 = SI.briefing(S); assert.equal(b2.last.done, 4); assert.equal(b2.title, D.GOALS[2].title);
  assert.equal(SI.goalsFor(9), D.GOALS[4]);
});

test('perennials: planted while dormant, cropping once settled, and weeds creep in', () => {
  const S = PL.newGame(56); fresh(S); S.coins = 100;
  S.week = 20; assert.equal(PR.plantPerennial(S, 'r1').why, 'season');
  S.week = 46; assert.ok(PR.plantPerennial(S, 'r1').ok); assert.equal(S.coins, 92);
  assert.equal(PR.plantPerennial(S, 'r1').why, 'taken');
  fresh(S); assert.ok(PR.plantPerennial(S, 'as').ok);
  const rh = PR.perIn(S, 'r1'), as = PR.perIn(S, 'as');
  // planted in autumn of year 1: rhubarb is left alone in year 2, pulled in year 3
  S.year = 2; S.week = 20; fresh(S);
  assert.equal(PR.perPickable(S, rh).why, 'young');
  S.year = 3; assert.ok(PR.perPickable(S, rh).ok);
  const r = PR.pickPerennial(S, rh); assert.ok(r.ok && r.prod === 'rhubarb' && r.n > 0);
  assert.equal(PR.perPickable(S, rh).why, 'picked', 'once a visit');
  // asparagus: no cutting for two years
  assert.equal(PR.perPickable(S, as).why, 'young'); S.year = 4; assert.ok(PR.perPickable(S, as).ok);
  // never after midsummer
  S.week = 33; assert.equal(PR.perPickable(S, rh).why, 'season');
  // weeds creep in through the growing season and pull its health down; weeding clears them
  rh.weeds = 0; for (let i = 0; i < 12; i++) PR.perennialsWeek(S, 12);
  assert.ok(rh.weeds > 0.6 && rh.health < 1, `weeds ${rh.weeds}, health ${rh.health}`);
  fresh(S); assert.ok(PR.weedPerennial(S, rh).ok); assert.equal(rh.weeds, 0);
  // a mulch slows them
  S.mulch = 2; assert.ok(PR.mulchPerennial(S, rh).ok); for (let i = 0; i < 6; i++) PR.perennialsWeek(S, 12);
  assert.ok(rh.weeds < 0.2);
});

test('the greenhouse: tomatoes go in after mid-April, need water every visit, ripen and give seed', () => {
  const S = PL.newGame(57); fresh(S); S.coins = 200;
  S.week = 18; assert.equal(GH.plantTomatoes(S).why, 'greenhouse');
  assert.ok(BU.build(S, 'greenhouse').ok); assert.equal(BU.trayMax(S), D.TRAY.max + 1);
  fresh(S); assert.ok(GH.plantTomatoes(S).ok); assert.equal(S.gh.plants.length, 4);
  // a warm summer: they flower, set, then ripen; dry weeks slow them
  const days = Array.from({ length: 7 }, () => ({ t: 17, min: 11, rain: 0, sym: 'sun' }));
  const T = JSON.parse(JSON.stringify(S));
  for (let i = 0; i < 6; i++) { GH.greenhouseWeek(S, days); S.gh.water = 1; GH.greenhouseWeek(T, days); }
  assert.ok(S.gh.plants[0].gdd > T.gh.plants[0].gdd, 'the dry ones fell behind');
  assert.ok(T.gh.plants[0].dry > 0);
  for (let i = 0; i < 4; i++) { GH.greenhouseWeek(S, days); S.gh.water = 1; }
  assert.equal(GH.tomatoStage(S.gh.plants[0]).id, 'ripe');
  fresh(S); S.week = 32; const r = GH.pickTomatoes(S); assert.ok(r.ok && r.n > 2);
  assert.equal(GH.pickTomatoes(S).why, 'none', 'once a visit');
  assert.equal(GH.saveTomatoSeed(S).why, 'ripe', 'seed from a truss left to ripen fully');
  S.week = 33; GH.pickTomatoes(S); assert.ok(GH.saveTomatoSeed(S).ok); assert.equal(S.gh.seed, D.TOMATO.seed);
  // unheated: a hard autumn frost finishes them
  S.week = 46; GH.greenhouseWeek(S, days.map((d) => ({ ...d, t: 3, min: -4 })));
  assert.ok(S.gh.plants.every((t) => t.dead));
  GH.greenhouseNewYear(S); S.week = 18; fresh(S);
  assert.ok(GH.plantTomatoes(S, true).ok, 'next year from your own seed'); assert.equal(S.gh.seed, D.TOMATO.seed - 4);
});

test('the half plot next door: wild until taken on, then three more beds of couch to clear', () => {
  const S = PL.newGame(58); fresh(S);
  const b = D.HALF.beds[0];
  assert.equal(cell(S, b.x0, b.y0).kind, 'wild');
  assert.equal(PL.forkCell(S, b.x0, b.y0).ok, false);
  assert.equal(PL.cultivation(S).of, 10);
  const couch = S.couch.length;
  assert.ok(PL.takeHalf(S).ok); assert.equal(PL.takeHalf(S).why, 'already');
  assert.equal(cell(S, b.x0, b.y0).kind, 'bed'); assert.equal(cell(S, b.x0, b.y0).state, 'turf');
  assert.ok(S.couch.length > couch, 'it came with couch');
  assert.equal(PL.cultivation(S).of, 13); assert.equal(PL.rowsOf(S), D.GRID.H);
  fresh(S); assert.ok(PL.forkCell(S, b.x0, b.y0).ok);
  // Gwen offers it in year two after a good walk-round
  const T = PL.newGame(59); T.year = 2; T.week = 14;
  FO.folkWeek(T, { walk: { kind: 'nod' } });
  assert.ok(T.folk.chat.some((c) => c.id === 'gwen_half'));
  assert.ok(FO.answer(T, 'gwen_half', 'yes').ok); assert.ok(T.half);
  // and the save keeps it
  const back = SV.validate(SV.migrate(JSON.parse(JSON.stringify(T))));
  assert.equal(back.cells[b.y0 * 50 + b.x0].kind, 'bed'); assert.ok(back.half);
});

test('the neighbours: tips, gifts, a swap and a favour, answered at the next visit', () => {
  const S = PL.newGame(60);
  assert.equal(S.folk.chat[0].who, 'ada', 'Ada says hello first');
  FO.answer(S, 'ada_hi'); assert.equal(S.folk.chat.length, 0);
  S.week = 10; FO.folkWeek(S);
  const ids = S.folk.chat.map((c) => c.id);
  assert.ok(ids.includes('tomasz_hi') && ids.includes('ada_sets'));
  const on = S.inv.onion; FO.answer(S, 'ada_sets', 'yes'); assert.equal(S.inv.onion, on + 25);
  // a favour: water Tomasz's plot on two visits and he pays you back
  S.week = 31; S.folk.chat = []; FO.folkWeek(S);
  assert.ok(S.folk.chat.some((c) => c.id === 'tomasz_holiday'));
  FO.answer(S, 'tomasz_holiday', 'yes');
  const coins = S.coins;
  for (let i = 0; i < 2; i++) { S.week++; FO.folkWeek(S); fresh(S); assert.ok(FO.answer(S, 'tomasz_water', 'water').ok); }
  S.week++; FO.folkWeek(S);
  assert.equal(S.coins, coins + FO.FAVOUR.coins); assert.equal(S.folk.owe.tomasz, 1);
  // Ada's autumn swap: two of your plenty for a packet of her seed
  S.week = 36; S.inv.parsnip = 0; KI.addToBasket(S, 'carrot', 4); FO.folkWeek(S);
  const sw = S.folk.chat.find((c) => c.id === 'ada_swap'); assert.ok(sw);
  assert.ok(FO.answer(S, 'ada_swap', 'yes').ok); assert.ok(S.inv.parsnip > 0);
  // Ravi's bees, once there is a flower strip
  S.week = 25; S.wild.flowers = { week: 10, year: 1 }; FO.folkWeek(S); assert.equal(S.folk.bees, S.year);
});

test('the tutorial: Ada teaches one thing at a time, when it matters', () => {
  const S = PL.newGame(61);
  assert.equal(TU.tutStep(S).id, 'plan');
  TU.tutEvent(S, 'goSide'); assert.equal(TU.tutStep(S).id, 'fork');
  TU.tutEvent(S, 'fork');
  // the couch step waits for loosened couch; until then, sowing comes next
  assert.ok(['couch', 'sow'].includes(TU.tutStep(S).id));
  TU.tutEvent(S, 'couch'); TU.tutEvent(S, 'sow'); assert.equal(TU.tutStep(S).id, 'home');
  TU.tutEvent(S, 'home');
  assert.equal(TU.tutStep(S), null, 'the seed tin waits for week 10');
  S.week = 10; assert.equal(TU.tutStep(S).id, 'seeds');
  assert.equal(TU.tutEvent(S, 'buy'), true); assert.equal(TU.tutEvent(S, 'buy'), false);
});

test('a phase 4 save migrates to version 5: the half plot rows, the committee and a tutorial already done', () => {
  const S = PL.newGame(62);
  for (let i = 0; i < 4; i++) WK.passWeek(S);
  const v4 = JSON.parse(JSON.stringify(S));
  v4.v = 4; v4.cells = v4.cells.slice(0, 50 * D.MAIN_H);
  for (const k of ['com', 'goals', 'folk', 'tut', 'per', 'gh', 'half', 'brief']) delete v4[k];
  const back = SV.validate(SV.migrate(v4));
  assert.equal(back.v, 5); assert.equal(back.cells.length, 50 * D.GRID.H);
  assert.equal(back.cells[22 * 50 + 20].kind, 'wild');
  assert.equal(back.com.step, 0); assert.deepEqual(back.per, []); assert.equal(back.half, 0);
  assert.ok(back.tut.done.fork, 'a plot under way skips the tutorial');
  // a v5 save keeps its letters, goals, perennials and greenhouse
  S.coins = 200; fresh(S); BU.build(S, 'greenhouse'); S.week = 18; fresh(S); GH.plantTomatoes(S);
  S.week = 46; fresh(S); PR.plantPerennial(S, 'c1');
  S.week = 26; SI.walkRound(S); S.goals['1:firstPick'] = 20;
  S.folk.chat.push({ id: 'x', who: 'nobody', text: 'hi' });
  const v5 = SV.validate(SV.migrate(JSON.parse(JSON.stringify(S))));
  assert.equal(v5.gh.plants.length, 4); assert.equal(v5.per[0].kind, 'currant');
  assert.equal(v5.com.letters.length, 1); assert.equal(v5.goals['1:firstPick'], 20);
  assert.ok(!v5.folk.chat.some((c) => c.who === 'nobody'), 'unknown people are dropped');
});

test('the years: a careful gardener keeps the plot; a careless one is warned, then loses it', () => {
  const good = BOT.playYear(7919, 'good', 96), bad = BOT.playYear(7919, 'careless', 96);
  assert.ok(!good.letters.includes('lost') && good.step < 3, `good: ${good.letters.join(' ')}`);
  assert.ok(good.goals.includes('1:third') && good.goals.includes('1:firstPick'));
  assert.deepEqual(bad.letters.slice(-4), ['note', 'warning', 'notice', 'lost']);
  assert.equal(bad.step, 4);
});

test('every module of the game parses as an ES module', async () => {
  const { readdirSync, readFileSync } = await import('node:fs');
  const { execFileSync } = await import('node:child_process');
  const dir = new URL('../games/losing-the-plot/js/', import.meta.url);
  for (const f of readdirSync(dir).filter((n) => n.endsWith('.js'))) {
    // throws with the file's syntax error if it does not parse
    execFileSync(process.execPath, ['--input-type=module', '--check'], { input: readFileSync(new URL(f, dir)), stdio: ['pipe', 'pipe', 'pipe'] });
  }
});
