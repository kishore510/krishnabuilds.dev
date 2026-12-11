// Globe Quiz: the country table, the map, the globe maths, the ramp,
// scoring, the Atlas and the save. Run: node --test scripts/globe-quiz.test.mjs
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { existsSync } from 'node:fs';
import { COUNTRIES, BY_CODE, CONTINENTS } from '../games/globe-quiz/js/countries.js';
import { TRANSFORM, ARCS, SHAPES } from '../games/globe-quiz/js/world.js';
import * as G from '../games/globe-quiz/js/geo.js';
import * as R from '../games/globe-quiz/js/rules.js';
import { sanitize, fresh, migrate } from '../games/globe-quiz/js/save.js';

const WORLD = G.decodeWorld(TRANSFORM, ARCS, SHAPES);
const SHAPE = Object.fromEntries(WORLD.map((s) => [s.id, s]));
const centres = {};
for (const c of COUNTRIES) if (!c.dot) { const i = G.shapeInfo(SHAPE[c.num]); centres[c.code] = [i.lon, i.lat]; }
R.setCentres(centres);

test('193 countries, each with a flag, a continent, a tier and a shape or a marker', () => {
  assert.equal(COUNTRIES.length, 193);
  assert.equal(new Set(COUNTRIES.map((c) => c.code)).size, 193);
  for (const c of COUNTRIES) {
    assert.ok(existsSync(new URL(`../games/globe-quiz/flags/${c.code}.svg`, import.meta.url)), c.code + ' flag');
    assert.ok(CONTINENTS[c.cont], c.name);
    assert.ok([1, 2, 3].includes(c.tier), c.name);
    assert.ok(c.dot ? Number.isFinite(c.lat) && Number.isFinite(c.lon) && !SHAPE[c.num] : !!SHAPE[c.num], c.name);
  }
  const caps = COUNTRIES.filter((c) => c.capital).map((c) => c.capital);
  assert.equal(new Set(caps).size, caps.length, 'capitals are unique');
  assert.equal(caps.length, 192);
});

test('country centres land inside their own shapes', () => {
  for (const code of ['fr', 'us', 'ru', 'br', 'au', 'in', 'cl', 'no', 'fj', 'nz']) {
    const c = BY_CODE[code], [lon, lat] = centres[code];
    assert.ok(G.contains(SHAPE[c.num], lon, lat), c.name + ' ' + lon.toFixed(1) + ',' + lat.toFixed(1));
  }
  // metropolitan France, not French Guiana; the US mainland, not Alaska
  assert.ok(centres.fr[1] > 40 && centres.fr[0] > -5 && centres.fr[0] < 8);
  assert.ok(centres.us[1] < 45 && centres.us[0] > -110);
  // Paris and Lima are not in Spain
  assert.ok(!G.contains(SHAPE[BY_CODE.es.num], 2.35, 48.85));
});

test('projection and its inverse agree, and the far side is hidden', () => {
  const v = G.makeView(20, 30);
  for (const [lon, lat] of [[20, 30], [0, 0], [60, 50], [-30, 10], [100, 70]]) {
    const p = G.project(v, lon, lat);
    if (p.z < 0) continue;
    const back = G.invert(v, p.x, p.y);
    assert.ok(Math.abs(G.lonDiff(back[0], lon)) < 1e-6 && Math.abs(back[1] - lat) < 1e-6, `${lon},${lat}`);
  }
  assert.ok(G.project(v, 200, -30).z < 0);
  assert.equal(G.invert(v, 0.9, 0.9), null);
  const north = G.project(v, 20, 60); assert.ok(north.y < 0, 'north is up');
});

test('distances and the great-circle path', () => {
  assert.ok(Math.abs(G.distanceKm([2.35, 48.85], [-0.13, 51.5]) - 344) < 10, 'Paris to London');
  const mid = G.slerp([0, 0], [90, 0], 0.5);
  assert.ok(Math.abs(mid[0] - 45) < 1e-6 && Math.abs(mid[1]) < 1e-6);
  assert.ok(R.legKm('fr', 'au') > 14000);
});

test('the ramp: famous countries first, then wider; the clock has a floor', () => {
  const run = R.newRun('capitals', 7);
  for (let i = 0; i < 5; i++) { const q = R.nextQuestion(run); assert.equal(BY_CODE[q.code].tier, 1); R.answer(run, q.answer, 1); }
  assert.equal(R.timeFor(0), 12);
  assert.equal(R.timeFor(100), 7);
  const seen = new Set(); const r2 = R.newRun('flags', 3);
  for (let i = 0; i < 60; i++) { const q = R.nextQuestion(r2); seen.add(BY_CODE[q.code].tier); R.answer(r2, q.answer, 0.5); }
  assert.deepEqual([...seen].sort(), [1, 2, 3]);
  assert.equal(new Set(r2.asked).size, 60, 'no country twice in a flight');
});

test('every question has four different options and the answer among them', () => {
  for (const deck of R.DECK_ORDER) {
    const run = R.newRun(deck, 11);
    for (let i = 0; i < 120; i++) {
      const q = R.nextQuestion(run);
      assert.equal(q.options.length, 4, deck + ' ' + q.code);
      assert.equal(new Set(q.options).size, 4);
      assert.ok(q.options.includes(q.answer));
      if (q.kind === 'capital') assert.ok(BY_CODE[q.code].capital);
      R.answer(run, q.answer, 0.5);
    }
  }
});

test('late in a flight, wrong answers come from the same continent', () => {
  const run = R.newRun('places', 5);
  let same = 0, total = 0;
  for (let i = 0; i < 40; i++) {
    const q = R.nextQuestion(run);
    if (q.near) { total++; const k = BY_CODE[q.code].cont; if (q.options.every((o) => COUNTRIES.find((c) => c.name === o).cont === k)) same++; }
    R.answer(run, q.answer, 0.5);
  }
  assert.ok(total > 20 && same === total);
});

test('scoring: speed bonus, streak multiplier, three misses land the flight', () => {
  const run = R.newRun('capitals', 1);
  let q = R.nextQuestion(run);
  let res = R.answer(run, q.answer, 1);
  assert.equal(res.points, 150); assert.equal(res.km, 0);
  q = R.nextQuestion(run); res = R.answer(run, q.answer, 0);
  assert.equal(res.points, 100); assert.ok(res.km > 0); assert.equal(run.km, res.km);
  q = R.nextQuestion(run); res = R.answer(run, q.answer, 0);
  assert.equal(res.mult, 2); assert.equal(res.points, 200);
  assert.equal(R.multFor(6), 3); assert.equal(R.multFor(10), 4); assert.equal(R.multFor(50), 4);
  for (let i = 0; i < 3; i++) { q = R.nextQuestion(run); R.answer(run, i === 2 ? null : 'nowhere', 0.3); }
  assert.ok(run.over); assert.equal(run.lives, 0); assert.equal(run.streak, 0); assert.equal(run.bestStreak, 3);
  assert.equal(R.answer(run, 'x', 1), null);
});

test('the Atlas: stamps paint countries and complete them', () => {
  const st = {};
  assert.deepEqual(R.stampFor(st, 'fr', 'flag'), { fresh: true, newStamp: true, complete: false });
  assert.deepEqual(R.stampFor(st, 'fr', 'flag'), { fresh: false, newStamp: false, complete: false });
  R.stampFor(st, 'fr', 'capital');
  assert.equal(R.stampFor(st, 'fr', 'place').complete, true);
  R.stampFor(st, 'il', 'flag');
  assert.equal(R.stampFor(st, 'il', 'place').complete, true, 'Israel completes with two stamps');
  const s = R.atlasStats(st);
  assert.equal(s.painted, 2); assert.equal(s.complete, 2); assert.equal(s.stamps, 5);
  assert.equal(s.maxStamps, 192 * 3 + 2);
  assert.equal(s.conts.EU.painted, 1);
  assert.ok(!R.deckOpen('tour', st)); assert.ok(R.deckOpen('flags', st));
  const many = {}; COUNTRIES.slice(0, 25).forEach((c) => (many[c.code] = 2));
  assert.ok(R.deckOpen('tour', many));
});

test('a careful bot flies far, a guessing one lands early', () => {
  let good = 0, poor = 0;
  for (let s = 0; s < 40; s++) {
    // knows tier 1 and 2 well, tier 3 half the time
    const a = R.newRun('tour', s + 100), ra = R.rng(s);
    while (!a.over && a.n < 200) { const q = R.nextQuestion(a); const t = BY_CODE[q.code].tier; const knows = t < 3 ? ra() < 0.95 : ra() < 0.5; R.answer(a, knows ? q.answer : q.options.find((o) => o !== q.answer), 0.6); }
    good += a.right;
    const b = R.newRun('tour', s + 100), rb = R.rng(s + 9);
    while (!b.over) { const q = R.nextQuestion(b); R.answer(b, q.options[Math.floor(rb() * 4)], 0.3); }
    poor += b.right;
  }
  assert.ok(good / 40 > 15, 'careful ' + good / 40);
  assert.ok(poor / 40 < 3, 'guessing ' + poor / 40);
});

test('the save: sanitize keeps good values and drops junk; the old mute carries over', () => {
  const s = sanitize({ stamps: { fr: 7, xx: 3, de: 99, it: 'a', es: 2 }, best: { capitals: { score: 1200, stops: 9, km: 20000, streak: 6 }, nope: { score: 5 } }, flights: 4, music: 3, muted: 1, hintsSeen: { a: 1 } });
  assert.deepEqual(s.stamps, { fr: 7, es: 2 });
  assert.equal(s.best.capitals.score, 1200); assert.equal(s.best.nope, undefined); assert.equal(s.best.flags.score, 0);
  assert.equal(s.flights, 4); assert.equal(s.music, 1); assert.equal(s.muted, true); assert.ok(s.hintsSeen.a);
  assert.deepEqual(sanitize(null), fresh());
  assert.equal(migrate('1').muted, true);
  assert.equal(migrate(null).muted, false);
});
