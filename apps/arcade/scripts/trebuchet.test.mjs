// Trebuchet's rules (games/trebuchet/js/rules.js): the data tables, determinism,
// the preview matching what really happens, telegraphed plans, shoves, the
// trebuchet's timing, oaths and seals, and bots that play whole sieges (the
// good bot holds them all; a careless one does not).
import test from 'node:test';
import assert from 'node:assert/strict';
import * as R from '../games/trebuchet/js/rules.js';
import { COLS, ROWS, TILES, CH, SIEGES, LAST_STAND, FOES, SQUADS, OATHS, WORKS, REGIONS, HINTS, TREB_MIN } from '../games/trebuchet/js/data.js';
import { playSiege, worksAt, makeBot } from './trebuchet-bot.mjs';

const strip = (s) => JSON.stringify(s, (k, v) => (k === 'events' ? undefined : v === Infinity ? 'inf' : v));

test('every siege map is well formed', () => {
  for (const d of [...SIEGES, LAST_STAND]) {
    assert.equal(d.map.length, ROWS, d.id);
    for (const row of d.map) { assert.equal(row.length, COLS, d.id); for (const ch of row) assert.ok(CH[ch], `${d.id}: ${ch}`); }
    assert.ok(REGIONS[d.region], d.id);
    const s = R.newSiege(d.id, { seed: 1 });
    assert.ok(s.keepAt >= 0, `${d.id} has a keep`);
    assert.ok(s.trebAt >= 0, `${d.id} has a trebuchet`);
    assert.ok(s.units.some((u) => u.side === 'us'), `${d.id} has squads`);
    for (const u of s.units.filter((u) => u.side === 'us')) assert.ok(SQUADS[u.k] && TILES[s.tiles[u.at].k].walk || TILES[s.tiles[u.at].k].perch, `${d.id} squad on a standable tile`);
    // the courtyard is closed: the flood from the keep never reaches row 0
    for (let x = 0; x < COLS; x++) assert.ok(!s.tiles[R.idx(x, 0)].inside, `${d.id} is walled`);
  }
  for (const d of SIEGES) {
    assert.equal(d.oaths.length, 2, d.id);
    for (const o of d.oaths) assert.ok(OATHS[o], `${d.id}: ${o}`);
    for (const w of Object.values(d.waves)) for (const [k] of w) assert.ok(FOES[k], `${d.id}: ${k}`);
  }
  assert.equal(new Set(SIEGES.map((d) => d.id)).size, SIEGES.length);
  for (const k of Object.keys(FOES)) if (k !== 'thunder') assert.ok(HINTS[k] || k === 'raider', `hint for ${k}`);
  for (let i = 1; i < WORKS.length; i++) assert.ok(WORKS[i].seals > WORKS[i - 1].seals, 'works open in order');
  assert.ok(WORKS[WORKS.length - 1].seals <= SIEGES.length * 3);
});

test('the same seed and orders play out the same', () => {
  for (const id of ['millbrook', 'twinfords', 'emberwall', LAST_STAND.id]) {
    const a = playSiege(id, 'mid', { seed: 7, works: worksAt(5), maxTurns: 12 });
    const b = playSiege(id, 'mid', { seed: 7, works: worksAt(5), maxTurns: 12 });
    assert.equal(strip(a), strip(b), id);
  }
});

test('the preview is exactly what ending the turn does', () => {
  for (const d of SIEGES) {
    const s = R.newSiege(d.id, { seed: 3, works: worksAt(9) });
    const bot = makeBot('mid', 3);
    for (let n = 0; n < 6 && !s.result; n++) {
      bot(s);
      const pv = R.preview(s).after;
      const before = strip(s);
      // the preview leaves the real siege alone
      assert.equal(strip(s), before);
      R.endTurn(s);
      // after the host's turn (before the next turn's arrivals and plans) the boards agree
      for (let i = 0; i < R.N; i++) assert.equal(pv.tiles[i].hp || 0, s.tiles[i].hp || 0, `${d.id} turn ${n + 1} tile ${i}`);
      const alive = new Set(s.units.map((u) => u.id));
      for (const u of pv.units) assert.ok(alive.has(u.id), `${d.id} turn ${n + 1}: unit ${u.id} survives as previewed`);
    }
  }
});

test('every foe shows its plan before it acts', () => {
  for (const d of SIEGES) {
    const s = R.newSiege(d.id, { seed: 2, works: worksAt(9) });
    const bot = makeBot('good', 2);
    for (let n = 0; n < d.hold && !s.result; n++) {
      for (const f of s.units.filter((u) => u.side === 'foe')) {
        assert.ok(f.intent, `${d.id} turn ${s.turn}: ${f.k} has a plan`);
        assert.ok(R.describeIntent(s, f).length > 5);
        // a walk never goes further than the foe's move
        assert.ok(f.intent.path.length <= Math.max(FOES[f.k].move, 1) + 1, `${d.id}: ${f.k} path ${f.intent.path.length}`);
      }
      bot(s); R.endTurn(s);
    }
  }
});

// a quiet Millbrook with only the units given (more raiders still arrive by the wave table)
function bare(foes = [], us = []) {
  const s = R.newSiege('millbrook', { seed: 1 });
  s.units = []; s.nextId = 1;
  const out = [];
  for (const [k, x, y] of us) out.push(R.addUnit(s, 'us', k, R.idx(x, y)));
  for (const [k, x, y] of foes) out.push(R.addUnit(s, 'foe', k, R.idx(x, y)));
  s.events = [];
  R.planAll(s);
  return [s, ...out];
}

test('a shove staggers a foe for a turn', () => {
  const [s, pike, raider] = bare([['raider', 3, 4]], [['pike', 3, 5]]);
  assert.ok(R.targets(s, pike).some((t) => t.at === raider.at));
  assert.ok(R.act(s, pike.id, raider.at));
  assert.equal(raider.at, R.idx(3, 3), 'shoved one tile back');
  assert.equal(raider.hp, FOES.raider.hp - SQUADS.pike.dmg);
  assert.ok(raider.stag, 'staggered');
  const pv = R.preview(s).after;
  const r2 = pv.units.find((u) => u.id === raider.id);
  assert.equal(r2.at, R.idx(3, 3), 'a staggered foe does not move');
  assert.equal(r2.hp, raider.hp, 'or strike');
  assert.equal(pv.units.find((u) => u.id === pike.id).hp, SQUADS.pike.hp);
});

test('a foe shoved into water drowns; a heavy one braces', () => {
  let tried = 0;
  for (const d of SIEGES) {
    const s0 = R.newSiege(d.id, { seed: 1 });
    for (let i = 0; i < R.N; i++) {
      const [x, y] = R.xy(i);
      if (s0.tiles[i].k !== 'water' || !R.inb(x, y + 2)) continue;
      const a = s0.tiles[R.idx(x, y + 1)], b = s0.tiles[R.idx(x, y + 2)];
      if (!TILES[a.k].walk || TILES[a.k].water || !TILES[b.k].walk || TILES[b.k].water) continue;
      const s = R.newSiege(d.id, { seed: 1 });
      s.units = [];
      const pike = R.addUnit(s, 'us', 'pike', R.idx(x, y + 2)), f = R.addUnit(s, 'foe', 'raider', R.idx(x, y + 1));
      R.planAll(s);
      assert.ok(R.act(s, pike.id, f.at), `${d.id} shove`);
      assert.ok(!R.unitById(s, f.id), `${d.id}: drowned`);
      assert.ok(s.events.some((e) => e.e === 'drown'));
      tried++;
      break;
    }
  }
  assert.ok(tried > 0, 'some siege has a river to shove into');
  const [s, pike, belfry] = bare([['belfry', 3, 4]], [['pike', 3, 5]]);
  assert.ok(R.act(s, pike.id, belfry.at));
  assert.equal(belfry.at, R.idx(3, 4), 'too heavy to shove');
  assert.ok(s.events.some((e) => e.e === 'brace'));
});

test('the stone lands after the host moves', () => {
  const [s, raider] = bare([['raider', 3, 0]]);
  const dest = raider.intent.path[raider.intent.path.length - 1];
  assert.ok(dest !== raider.at, 'the raider walks');
  assert.ok(R.canAim(s, dest));
  assert.ok(!R.canAim(s, s.trebAt), 'too close to aim');
  for (let i = 0; i < R.N; i++) if (R.canAim(s, i)) assert.ok(R.dist(s.trebAt, i) >= TREB_MIN);
  R.aim(s, raider.at, 'stone');
  let pv = R.preview(s).after;
  assert.equal(pv.units.find((u) => u.id === raider.id).hp, raider.hp, 'a stone on its old tile misses');
  R.aim(s, dest, 'stone');
  pv = R.preview(s).after;
  assert.equal(pv.units.find((u) => u.id === raider.id).hp, raider.hp - 2, 'a stone where it ends up hits');
  R.endTurn(s);
  assert.equal(raider.hp, FOES.raider.hp - 2);
  assert.equal(s.lob, null, 'the throw is used up');
  assert.equal(s.stats.lobs, 1);
});

test('a stone stuns: the foe loses its strike', () => {
  const [s, raider] = bare([['raider', 3, 5]]);
  const gate = R.idx(3, 6);
  assert.equal(raider.intent.strike, gate, 'it means to hit the gate');
  const hp = s.tiles[gate].hp;
  const before = R.preview(s).after.tiles[gate].hp;
  assert.ok(before < hp, 'unstopped, the gate takes damage');
  R.aim(s, raider.at, 'stone');
  R.endTurn(s);
  assert.equal(s.tiles[gate].hp, hp, 'stunned, it never struck');
  assert.equal(R.unitById(s, raider.id).hp, FOES.raider.hp - 2);
});

test('oaths and seals', () => {
  const s = playSiege('millbrook', 'good', { seed: 1 });
  assert.equal(s.result, 'win');
  const seals = R.sealsEarned(s);
  assert.equal(seals[0], true);
  const lost = R.newSiege('millbrook', { seed: 1 });
  while (!lost.result) R.endTurn(lost);
  assert.equal(lost.result, 'loss', 'doing nothing loses the keep');
  assert.deepEqual(R.sealsEarned(lost), [false, false, false]);
  assert.ok(R.oathsKept(lost).every((o) => !o.kept));
});

test('works change the siege', () => {
  const all = Object.fromEntries(WORKS.map((w) => [w.id, true]));
  const a = R.newSiege('crowsrest', { seed: 1 }), b = R.newSiege('crowsrest', { seed: 1, works: all });
  assert.equal(b.tiles[b.keepAt].max, a.tiles[a.keepAt].max + 1, 'cellars');
  assert.ok(b.ammo.scatter > 0 && b.ammo.fire > 0 && !a.ammo.scatter && !a.ammo.fire);
  const gate = a.tiles.findIndex((t) => t.k === 'gate');
  assert.equal(b.tiles[gate].max, a.tiles[gate].max + 1, 'dressed stone');
});

test('the good bot holds every siege; doing nothing holds none', () => {
  SIEGES.forEach((d, i) => {
    for (const seed of [1, 2]) {
      const s = playSiege(d.id, 'good', { seed, works: worksAt(i) });
      assert.equal(s.result, 'win', `good ${d.id} seed ${seed}`);
    }
    const idle = playSiege(d.id, 'idle', { seed: 1, works: worksAt(i) });
    assert.equal(idle.result, 'loss', `idle ${d.id}`);
  });
});

test('a random commander loses most late sieges', () => {
  let lost = 0, n = 0;
  SIEGES.slice(5).forEach((d, j) => {
    for (const seed of [1, 2, 3]) { n++; if (playSiege(d.id, 'random', { seed, works: worksAt(j + 5) }).result !== 'win') lost++; }
  });
  assert.ok(lost / n >= 0.6, `random lost ${lost}/${n}`);
});

test('the Last Stand never ends in a win and grows', () => {
  const s = playSiege(LAST_STAND.id, 'good', { seed: 1, maxTurns: 60, works: worksAt(10) });
  assert.notEqual(s.result, 'win');
  assert.ok(LAST_STAND.budget(20) > LAST_STAND.budget(1));
  assert.ok(s.units.filter((u) => u.side === 'foe').length <= LAST_STAND.maxFoes);
});
