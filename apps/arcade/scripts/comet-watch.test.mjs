// Comet Watch: the moon and the calendar, making skies with no guess, the
// solver and its hints, a sky in play, the save, and the bots.
// `node --test scripts/comet-watch.test.mjs`
import test from 'node:test';
import assert from 'node:assert/strict';
import * as L from '../games/comet-watch/js/logic.js';
import * as SKY from '../games/comet-watch/js/sky.js';
import { sanitize, fresh, migrate, streak, longestStreak, recordNight, recordLoss, recordFree, addComet } from '../games/comet-watch/js/save.js';
import { play } from './comet-watch-bot.mjs';

const { FIELDS, FREE } = SKY;

test('nights count on the local calendar from 1 Jan 2024', () => {
  assert.equal(SKY.dayNumber(new Date(2024, 0, 1, 0, 5)), 1);
  assert.equal(SKY.dayNumber(new Date(2024, 0, 1, 23, 55)), 1);
  assert.equal(SKY.dayNumber(new Date(2024, 0, 2, 9)), 2);
  assert.equal(SKY.dayNumber(new Date(2026, 11, 18, 21)) - SKY.dayNumber(new Date(2026, 11, 17, 3)), 1);
  assert.equal(SKY.dayLabel(SKY.dayNumber(new Date(2026, 11, 18))), '18 Dec 2026');
});

test('the moon matches known phases', () => {
  // full moons: 25 Jan 2024, 17 Jul 2024; new moons: 11 Jan 2024, 1 Dec 2024
  const day = (y, m, d) => SKY.dayNumber(new Date(y, m - 1, d, 12));
  assert.ok(SKY.illumination(day(2024, 1, 25)) > 0.97);
  assert.ok(SKY.illumination(day(2024, 7, 21)) > 0.95);
  assert.ok(SKY.illumination(day(2024, 1, 11)) < 0.03);
  assert.ok(SKY.illumination(day(2024, 12, 1)) < 0.03);
  assert.equal(SKY.phaseName(day(2024, 1, 25)), 'Full moon');
  assert.equal(SKY.phaseName(day(2024, 1, 11)), 'New moon');
  assert.ok(SKY.waxing(day(2024, 1, 18)) && !SKY.waxing(day(2024, 2, 1)));
  assert.equal(SKY.fieldFor(day(2024, 1, 11)).id, 'dark');
  assert.equal(SKY.fieldFor(day(2024, 1, 25)).id, 'moon');
});

test('a moon cycle holds 29 or 30 nights, each in one cycle', () => {
  for (let d = 900; d < 1100; d += 7) {
    const ns = SKY.lunationNights(d);
    assert.ok(ns.length === 29 || ns.length === 30, `${ns.length}`);
    assert.ok(ns.includes(d));
    assert.ok(ns.every((n, k) => !k || n === ns[k - 1] + 1));
    assert.notEqual(SKY.lunation(ns[0] - 1), SKY.lunation(ns[0]));
  }
});

test('every field of the month comes round, darker skies have more comets', () => {
  const seen = new Set();
  for (let d = 1; d < 60; d++) seen.add(SKY.fieldFor(d).id);
  assert.deepEqual([...seen].sort(), ['dark', 'deep', 'half', 'moon']);
  const dens = (f) => f.comets / (f.cols * f.rows);
  assert.ok(dens(FIELDS.dark) > dens(FIELDS.deep) && dens(FIELDS.deep) > dens(FIELDS.half) && dens(FIELDS.half) > dens(FIELDS.moon));
  for (const f of Object.values(FIELDS)) assert.ok(f.cols <= 11 && f.rows * f.cols <= 200);
});

test('comet names are steady and varied', () => {
  assert.deepEqual(SKY.cometOf(1234), SKY.cometOf(1234));
  const names = new Set(); for (let s = 0; s < 300; s++) names.add(SKY.cometOf(SKY.nightSeed(s)).name);
  assert.ok(names.size > 200);
  const k = SKY.cometOf(99);
  assert.ok(k.hue >= 0 && k.hue < 360 && k.tail >= 0.6 && k.tail <= 1 && /^[A-Z]\d+$/.test(k.mark));
});

test('the solver rules are sound against the truth', () => {
  for (let s = 1; s <= 120; s++) {
    const f = FIELDS[FREE[s % 4]], sky = L.makeSky(f, s * 977);
    const K = L.knowledge(f.cols, f.rows, sky.comets); L.open(K, sky.start);
    let d;
    while ((d = L.step(K))) {
      for (const j of d.safe) assert.equal(sky.comets[j], 0, `${d.rule} says clear`);
      for (const j of d.comets) assert.equal(sky.comets[j], 1, `${d.rule} says comet`);
      assert.ok(d.safe.length + d.comets.length > 0);
      L.apply(K, d);
    }
    assert.ok(L.allClear(K));
  }
});

test('skies: seeded, the right count, an open start, no guess needed', () => {
  for (const id of FREE) {
    const f = FIELDS[id];
    for (let s = 0; s < 40; s++) {
      const a = L.makeSky(f, s * 7 + 1), b = L.makeSky(f, s * 7 + 1);
      assert.deepEqual(a.comets, b.comets); assert.equal(a.start, b.start); assert.equal(a.great, b.great);
      assert.equal(a.comets.reduce((x, y) => x + y, 0), f.comets);
      assert.equal(a.comets[a.start], 0);
      for (const j of L.neighbours(f.cols, f.rows)[a.start]) assert.equal(a.comets[j], 0);
      assert.equal(a.comets[a.great], 1);
      const K = L.knowledge(f.cols, f.rows, a.comets); L.open(K, a.start);
      assert.ok(L.solve(K), 'solvable from the start');
    }
  }
  // tonight's sky is the same for everyone
  const d = 1083, g1 = L.newGame(SKY.fieldFor(d), SKY.nightSeed(d)), g2 = L.newGame(SKY.fieldFor(d), SKY.nightSeed(d));
  assert.deepEqual(g1.comets, g2.comets);
});

test('a sky in play: sweep, flood, mark, chord, cracks, a win', () => {
  const f = FIELDS.half, G = L.newGame(f, 4242, { kind: 'free' });
  assert.equal(G.st[G.start], 1);
  assert.ok(L.swept(G) >= 9);
  assert.equal(L.cometsLeft(G), f.comets);
  // marking
  const hid = G.st.findIndex((v) => v === 0);
  assert.equal(L.toggleMark(G, hid), 2); assert.equal(L.cometsLeft(G), f.comets - 1);
  assert.equal(L.toggleMark(G, hid), 0);
  assert.equal(L.toggleMark(G, G.start), null);
  // a marked cloud can't be swept
  L.toggleMark(G, hid); assert.deepEqual(L.sweep(G, hid), { opened: [], cracked: -1 }); L.toggleMark(G, hid);
  // chord: a number whose comets are all marked sweeps the rest
  const num = G.st.findIndex((v, i) => v === 1 && G.counts[i] > 0 && G.nb[i].some((j) => G.st[j] === 0 && !G.comets[j]));
  assert.ok(num >= 0);
  assert.equal(L.chord(G, num), null, 'nothing marked yet');
  for (const j of G.nb[num]) if (G.comets[j] && G.st[j] === 0) L.toggleMark(G, j);
  const r = L.chord(G, num);
  assert.ok(r && r.opened.length && r.cracked === -1);
  // three cracks and it's over
  const H = L.newGame(f, 99, { kind: 'free' }), cs = H.comets.map((v, i) => (v ? i : -1)).filter((i) => i >= 0);
  assert.equal(L.sweep(H, cs[0]).cracked, cs[0]); assert.equal(H.cracks, 1); assert.equal(H.st[cs[0]], 3); assert.equal(H.over, null);
  L.sweep(H, cs[1]); L.sweep(H, cs[2]);
  assert.equal(H.over, 'lost');
  assert.deepEqual(L.sweep(H, cs[3]), { opened: [], cracked: -1 });
  // a win by sweeping every clear cloud
  const W = L.newGame(f, 7, { kind: 'free' });
  for (let i = 0; i < W.st.length; i++) if (!W.comets[i]) L.sweep(W, i);
  assert.equal(W.over, 'won'); assert.ok(L.isWon(W)); assert.equal(L.progress(W), 1);
});

test('a wrong mark makes chord crack', () => {
  const G = L.newGame(FIELDS.deep, 31337, { kind: 'free' });
  const num = G.st.findIndex((v, i) => v === 1 && G.counts[i] === 1 && G.nb[i].filter((j) => G.st[j] === 0).length >= 2);
  assert.ok(num >= 0);
  const wrong = G.nb[num].find((j) => G.st[j] === 0 && !G.comets[j]);
  L.toggleMark(G, wrong);
  const r = L.chord(G, num);
  assert.ok(r && r.cracks.length === 1 && G.cracks === 1);
});

test('hints: always one, always right, a wrong mark first', () => {
  for (let s = 1; s <= 30; s++) {
    const f = FIELDS[FREE[s % 4]], G = L.newGame(f, s * 53, { kind: 'free' });
    let n = 0;
    while (!G.over) {
      const h = L.hintFor(G); assert.ok(h, 'a hint exists'); assert.ok(h.why.length > 20);
      for (const j of h.cells) assert.equal(G.comets[j], h.act === 'mark' ? 1 : 0);
      if (h.act === 'mark') h.cells.forEach((j) => L.toggleMark(G, j)); else h.cells.forEach((j) => L.sweep(G, j));
      assert.ok(++n < 500);
    }
    assert.equal(G.over, 'won'); assert.equal(G.cracks, 0);
  }
  const G = L.newGame(FIELDS.moon, 5, { kind: 'free' });
  const bad = G.st.findIndex((v, i) => v === 0 && !G.comets[i]);
  L.toggleMark(G, bad);
  const h = L.hintFor(G);
  assert.equal(h.act, 'unmark'); assert.deepEqual(h.cells, [bad]);
});

test('a sky in play saves and comes back', () => {
  const f = FIELDS.deep, G = L.newGame(f, 777, { kind: 'night', day: 1083 });
  L.toggleMark(G, G.st.findIndex((v, i) => v === 0 && G.comets[i]));
  L.sweep(G, G.st.findIndex((v, i) => v === 0 && G.comets[i]));
  G.sec = 42.4; G.hints = 2;
  const g = L.toSave(G), H = L.fromSave(JSON.parse(JSON.stringify(g)), f);
  assert.deepEqual(Array.from(H.st), Array.from(G.st));
  assert.equal(H.cracks, 1); assert.equal(H.hints, 2); assert.equal(H.sec, 42.4);
  // a save that doesn't fit its sky is dropped
  assert.equal(L.fromSave({ ...g, st: g.st.slice(1) }, f), null);
  const lie = g.st.split(''); lie[G.comets.indexOf(1)] = '1';
  assert.equal(L.fromSave({ ...g, st: lie.join('') }, f), null);
});

test('the save: sanitize, migrate, streaks, records, the catalogue', () => {
  assert.deepEqual(sanitize(null), fresh());
  assert.equal(migrate('1').muted, true);
  const s = sanitize({ nights: { 10: { sec: 90, clean: true, field: 'dark' }, 11: { sec: 'x' }, '-3': { sec: 5 }, abc: {} }, free: { dark: { best: 100, clears: 2, clean: 1 }, nope: { clears: 1 } }, cat: [{ s: 5, d: 10, f: 'dark' }, { s: 'q', f: 'dark' }, { s: 1, f: 'zz' }], game: { kind: 'night', field: 'moon', seed: 3, st: '0'.repeat(80), day: 9 }, mode: 2, music: 7 });
  assert.deepEqual(Object.keys(s.nights), ['10', '11']);
  assert.equal(s.nights[11].sec, 1);
  assert.deepEqual(Object.keys(s.free), ['dark']);
  assert.equal(s.cat.length, 1);
  assert.equal(s.game.field, 'moon'); assert.equal(s.mode, 2); assert.equal(s.music, 1);
  assert.equal(s.bestStreak, 2);
  assert.equal(sanitize({ game: { kind: 'night', field: 'moon', seed: 3, st: '0'.repeat(20) } }).game, null);

  const t = fresh();
  assert.equal(streak(t, 100), 0);
  let r = recordNight(t, 98, 60, 0, 0, 'deep'); assert.ok(r.first && r.clean); assert.equal(r.streak, 1);
  r = recordNight(t, 99, 70, 1, 0, 'deep'); assert.ok(!r.clean); assert.equal(r.streak, 2);
  assert.equal(streak(t, 100), 2, 'tonight not watched yet keeps last night\'s streak');
  assert.equal(streak(t, 101), 0, 'a missed night breaks it');
  recordLoss(t, 100); r = recordNight(t, 100, 50, 0, 0, 'deep');
  assert.ok(!r.clean, 'a second try is not clean'); assert.equal(r.streak, 3); assert.equal(t.bestStreak, 3);
  assert.equal(recordNight(t, 100, 10, 0, 0, 'deep').first, false);
  assert.equal(t.nights[100].sec, 50);
  assert.equal(longestStreak(t), 3);
  let fr = recordFree(t, 'moon', 80, 0, 0); assert.ok(fr.first && fr.clean);
  fr = recordFree(t, 'moon', 60, 0, 1); assert.ok(fr.best && !fr.clean); assert.equal(t.free.moon.best, 60); assert.equal(t.free.moon.clean, 1);
  assert.equal(addComet(t, 5, 100, 'deep'), true); assert.equal(addComet(t, 5, 100, 'deep'), false); assert.equal(t.cat.length, 1);
  for (let k = 0; k < 600; k++) addComet(t, 1000 + k, 0, 'moon');
  assert.equal(t.cat.length, 500);
});

test('bots: a logician never cracks; carelessness costs the darker skies', () => {
  for (const id of FREE) for (let s = 1; s <= 10; s++) {
    const r = play(FIELDS[id], s * 31, 'logician'); assert.ok(r.won && r.cracks === 0);
  }
  let steady = 0, sloppy = 0;
  for (let s = 1; s <= 30; s++) { steady += play(FIELDS.deep, s * 17, 'steady').won; sloppy += play(FIELDS.dark, s * 17, 'sloppy').won; }
  assert.ok(steady >= 24, `steady won ${steady}/30`);
  assert.ok(sloppy <= 8, `sloppy won ${sloppy}/30 on a dark sky`);
});
