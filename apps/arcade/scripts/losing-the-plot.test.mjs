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
  for (const k of D.CROP_ORDER) {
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

test('a phase 1 save migrates to version 2 and keeps the plot', () => {
  const S = PL.newGame(4);
  PL.forkCell(S, 18, 3);
  const v1 = JSON.parse(JSON.stringify(S));
  v1.v = 1; delete v1.weeds; delete v1.trays; delete v1.can; delete v1.mulch; delete v1.spell;
  v1.inv = { bean: 20 };
  const back = SV.validate(SV.migrate(v1));
  assert.equal(back.v, 2);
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
