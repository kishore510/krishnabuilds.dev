// Losing the Plot (the allotment rebuild, preview at games/losing-the-plot/next/):
// the calendar and weather, the plot grid, the hand jobs, the broad bean's
// growth, couch grass, the week passing and the save.
import test from 'node:test';
import assert from 'node:assert/strict';

const base = '../games/losing-the-plot/next/js/';
const D = await import(base + 'data.js');
const W = await import(base + 'weather.js');
const PL = await import(base + 'plot.js');
const C = await import(base + 'crops.js');
const K = await import(base + 'weeds.js');
const WK = await import(base + 'week.js');
const SV = await import(base + 'save.js');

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
    C.growWeek(p, days, soilTs, cl, o.couch || 0, () => 0.99);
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
  for (let i = 0; i < 6 && !ev.rot; i++) ev = C.growWeek(q, days, days.map(() => 3), { moist: 0.95, fert: 0.5 }, 0, () => 0.1);
  assert.ok(ev.rot && q.dead === 'rot');
  const r = { crop: 'bean', gdd: 400, v: 5 };
  const hard = Array.from({ length: 7 }, (_, i) => ({ t: 6, min: i === 3 ? -5 : 2, rain: 0 }));
  ev = C.growWeek(r, hard, hard.map(() => 6), { moist: 0.6, fert: 0.5 }, 0, () => 0.9);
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
