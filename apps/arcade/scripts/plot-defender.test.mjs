// Plot Defender's rules, maps and balance. Run: node --test scripts/plot-defender.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { PLOTS, OPEN_DAY, PESTS, HELPERS, HELPER_ORDER, CROPS, COLS, ROWS, RIBBONS, UPGRADE_MULT, SELL_BACK, DT } from '../games/plot-defender/js/data.js';
import * as R from '../games/plot-defender/js/rules.js';
import { play, unlockedFor } from './plot-defender-bot.mjs';

const ALL = [...PLOTS, OPEN_DAY];
const run = (G, s) => { for (let i = 0; i < s / DT && !G.over; i++) R.step(G); };
// a quiet game with one wave of the given pests
function sandbox(plot, groups, opts) {
  const p = JSON.parse(JSON.stringify(PLOTS.find((q) => q.id === plot)));
  p.waves = [groups]; Object.assign(p, opts || {});
  return R.newGame({ plot: p, seed: 3, unlocked: HELPER_ORDER });
}

test('every map is 9 x 13, its gates reach the barrow and every bed sits by the path', () => {
  for (const p of ALL) {
    assert.equal(p.map.length, ROWS, p.id); for (const row of p.map) assert.equal(row.length, COLS, p.id);
    const M = R.parseMap(p);
    assert.ok(M.routes.length >= 1, p.id);
    for (const rt of M.routes) { assert.ok(rt.len > 800, `${p.id} route is long enough`); const end = rt.wp[rt.wp.length - 1]; assert.equal(end.x, M.barrow.x); assert.equal(end.y, M.barrow.y); }
    for (const b of M.beds) assert.ok(b.stops.some((s) => s != null), `${p.id} bed ${b.r},${b.c} touches a path`);
    assert.ok(M.beds.length >= 6 && M.spots.length >= 7, `${p.id} has enough beds and spots`);
    // spots are never on the path
    for (const s of M.spots) for (const rt of M.routes) assert.ok(!rt.cells.some(([r, c]) => r === s.r && c === s.c));
  }
});

test('the tables hang together', () => {
  for (const p of PLOTS) {
    for (const k of p.unlock) assert.ok(HELPERS[k], `${p.id} unlocks ${k}`);
    for (const w of p.waves) for (const g of w) { assert.ok(PESTS[g.p], `${p.id} wave pest ${g.p}`); assert.ok(g.n > 0 && g.gap > 0); }
    if (p.newPest) assert.ok(p.waves.some((w) => w.some((g) => g.p === p.newPest)), `${p.id} brings its new pest`);
    assert.ok(p.compost >= 100);
  }
  // every helper is unlocked somewhere, and each pest likes at least one crop
  for (const k of HELPER_ORDER) assert.ok(PLOTS.some((p) => p.unlock.includes(k)), k);
  const crops = Object.values(CROPS).map((c) => c.id);
  for (const [k, d] of Object.entries(PESTS)) assert.ok(d.likes.some((c) => crops.includes(c)), k);
  // the first plot only brings pests its helpers can reach
  assert.deepEqual(unlockedFor('carrot'), ['sprinkler', 'hedgehog']);
});

test('planting, upgrading and digging up cost what the tables say', () => {
  const G = R.newGame({ plot: 'carrot', seed: 1, unlocked: ['sprinkler', 'hedgehog'] });
  const c0 = G.compost;
  assert.equal(R.place(G, 0, 'scarecrow'), false, 'locked helpers cannot be planted');
  assert.ok(R.place(G, 0, 'sprinkler'));
  assert.equal(G.compost, c0 - HELPERS.sprinkler.cost);
  assert.equal(R.place(G, 0, 'hedgehog'), false, 'one helper per spot');
  G.compost = 1000;
  assert.ok(R.upgrade(G, 0)); assert.ok(R.upgrade(G, 0)); assert.equal(R.upgrade(G, 0), false, 'three levels');
  const spent = HELPERS.sprinkler.cost * (1 + UPGRADE_MULT[0] + UPGRADE_MULT[1]);
  assert.ok(Math.abs(G.spots[0].h.spent - spent) <= 2);
  const before = G.compost, back = R.sellValue(G.spots[0].h); assert.ok(R.sell(G, 0));
  assert.equal(G.compost - before, back); assert.ok(Math.abs(back - spent * SELL_BACK) <= 2);
  assert.equal(G.spots[0].h, null);
});

test('a rabbit carries off a veg, and knocking it out puts the veg back', () => {
  const G = sandbox('carrot', [{ p: 'rabbit', n: 1, gap: 1, at: 0, g: 0 }]);
  const home0 = R.vegHome(G);
  R.callWave(G);
  let grabbed = null;
  for (let i = 0; i < 60 * 60 && !grabbed; i++) { R.step(G); grabbed = G.events.find((e) => e.e === 'grab'); G.events.length = 0; }
  assert.ok(grabbed, 'it reached a bed and grabbed');
  assert.equal(R.vegHome(G), home0 - 1);
  const p = G.pests[0]; assert.equal(p.state, 'flee'); assert.equal(p.carry, 1);
  R.damage(G, p, 999, 'test');
  assert.equal(R.vegHome(G), home0, 'the veg went back');
  assert.ok(G.events.some((e) => e.e === 'saved'));
  assert.equal(G.stats.saved, 1);
});

test('a thief that reaches the gate takes the veg with it', () => {
  const G = sandbox('carrot', [{ p: 'rabbit', n: 1, gap: 1, at: 0, g: 0 }]);
  const home0 = R.vegHome(G); R.callWave(G); run(G, 120);
  assert.equal(G.over, 'done'); assert.equal(R.vegHome(G), home0 - 1); assert.equal(G.stats.lost, 1);
});

test('moles cannot be hit while digging, and their veg is gone when they dive', () => {
  const G = sandbox('strawberry', [{ p: 'mole', n: 1, gap: 1, at: 0, g: 0 }]);
  R.callWave(G); for (let i = 0; i < 30; i++) R.step(G);
  const m = G.pests[0]; assert.equal(m.state, 'dig'); assert.ok(R.hidden(m));
  // a hedgehog right by it does nothing while it is underground
  G.compost = 999; const s = G.spots.reduce((a, b) => (Math.hypot(b.x - m.x, b.y - m.y) < Math.hypot(a.x - m.x, a.y - m.y) ? b : a));
  const hp0 = m.hp; R.place(G, s.i, 'hedgehog'); for (let i = 0; i < 20 && m.state === 'dig'; i++) R.step(G);
  if (m.state === 'dig') assert.equal(m.hp, hp0);
  const G2 = sandbox('strawberry', [{ p: 'mole', n: 1, gap: 1, at: 0, g: 0 }]);
  const h0 = R.vegHome(G2); R.callWave(G2); run(G2, 200);
  assert.equal(R.vegHome(G2), h0 - 1); assert.ok(G2.stats.lost >= 1);
});

test('pigeons in the air dodge ground helpers but not the scarecrow', () => {
  const G = sandbox('peas', [{ p: 'pigeon', n: 1, gap: 1, at: 0, g: 0 }]);
  R.callWave(G); for (let i = 0; i < 20; i++) R.step(G);
  const p = G.pests[0]; assert.ok(R.airborne(p));
  // put it right over a spot and try each helper
  for (const k of ['sprinkler', 'hedgehog', 'tomcat']) {
    const G2 = sandbox('peas', [{ p: 'pigeon', n: 1, gap: 1, at: 0, g: 0 }]); R.callWave(G2); for (let i = 0; i < 20; i++) R.step(G2);
    const q = G2.pests[0], s = G2.spots[0]; q.sx = s.x; q.sy = s.y - 400; q.tx = s.x; q.ty = s.y + 400; q.flen = 800; q.f = 400; G2.compost = 999; R.place(G2, 0, k);
    const hp0 = q.hp; for (let i = 0; i < 30; i++) R.step(G2); assert.equal(q.hp, hp0, k + ' cannot reach it');
  }
  const G3 = sandbox('peas', [{ p: 'pigeon', n: 1, gap: 1, at: 0, g: 0 }]); R.callWave(G3); for (let i = 0; i < 20; i++) R.step(G3);
  const q = G3.pests[0], s = G3.spots[0]; q.sx = s.x; q.sy = s.y - 400; q.tx = s.x; q.ty = s.y + 400; q.flen = 800; q.f = 400; G3.compost = 999; R.place(G3, 0, 'scarecrow');
  const hp0 = q.hp; for (let i = 0; i < 30; i++) R.step(G3); assert.ok(q.hp < hp0 || q.state === 'gone', 'the scarecrow flaps it');
});

test('ribbons follow the share of the harvest kept', () => {
  const G = R.newGame({ plot: 'carrot', seed: 1 });
  G.over = 'done';
  const set = (pct) => { const keep = Math.round(G.total * pct); let left = keep; for (const b of G.beds) { b.veg = Math.min(b.start, left); left -= b.veg; } G.barrow.veg = Math.max(0, left); };
  for (const [pct, rib] of [[1, 3], [0.86, 3], [0.7, 2], [0.4, 1], [0.2, 0]]) { set(pct); assert.equal(R.result(G).ribbon, rib, `${pct} -> ${RIBBONS[rib].name}`); }
  G.over = 'stripped'; set(0.5); assert.equal(R.result(G).ribbon, 0, 'a stripped plot wins nothing');
});

test('the same seed plays the same way', () => {
  const a = play('beans', 'good', 4).res, b = play('beans', 'good', 4).res;
  assert.deepEqual(a, b);
});

test('balance: a good gardener wins ribbons everywhere, an idle one loses everything', () => {
  for (const p of PLOTS) {
    let good = 0, sloppy = 0;
    for (let s = 1; s <= 3; s++) {
      good += play(p.id, 'good', s).res.ribbon; sloppy += play(p.id, 'sloppy', s).res.ribbon;
      const idle = play(p.id, 'idle', s).G; assert.equal(idle.over, 'stripped', `${p.id}: doing nothing loses the plot`);
    }
    assert.ok(good / 3 >= (p.id === 'carrot' ? 2.6 : 1.5), `${p.id}: good bot averages ${good / 3}`);
    assert.ok(good >= sloppy, `${p.id}: planting with care beats planting at random`);
  }
  // the first plot is gentle: even a careless start usually gets a ribbon
  let r = 0; for (let s = 1; s <= 4; s++) r += play('carrot', 'sloppy', s).res.ribbon > 0 ? 1 : 0;
  assert.ok(r >= 2, 'Carrot Corner is forgiving');
});

test('Open Day goes on until the plot is bare, and the good bot lasts', () => {
  const g = play('open', 'good', 2, { maxWaves: 25 });
  assert.ok(g.res.waves >= 15, `good bot reached wave ${g.res.waves}`);
  const idle = play('open', 'idle', 2).G; assert.equal(idle.over, 'stripped'); assert.ok(idle.stats.waves < 6);
  // endless waves always have pests in them and grow
  const G = R.newGame({ plot: 'open', seed: 1 });
  let last = 0; for (const i of [0, 5, 10, 20]) { const n = Object.values(R.wavePreview(G, i)).reduce((a, b) => a + b, 0); assert.ok(n > 0); if (i) assert.ok(n >= last * 0.7); last = n; }
});

test('saves are validated', async () => {
  const store = { plotDefenderSave: JSON.stringify({ ribbons: { carrot: 9, nope: 2, peas: 'x' }, bestOpen: -5, last: 'evil', music: 7, hintsSeen: { plant: 1, junk: 1 } }) };
  globalThis.window = { localStorage: { getItem: (k) => store[k] ?? null, setItem: (k, v) => { store[k] = v; } }, sessionStorage: { getItem: () => null } };
  const { load } = await import('../games/plot-defender/js/save.js?v=1');
  const s = load();
  assert.equal(s.ribbons.carrot, 3); assert.equal(s.ribbons.nope, undefined); assert.equal(s.ribbons.peas, undefined);
  assert.equal(s.bestOpen, 0); assert.equal(s.last, 'carrot'); assert.equal(s.music, 1);
  assert.deepEqual(s.hintsSeen, { plant: true });
  delete globalThis.window;
});
