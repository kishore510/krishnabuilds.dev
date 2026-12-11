import test from 'node:test';
import assert from 'node:assert/strict';
import * as R from '../games/fuseblock/js/rules.js';
import { COLS, ROWS, DT, CHARGE, GEAR, CHAMBERS, SEAMS, CREW, CREW_BY, CRITTERS, kitSlots, PIP } from '../games/fuseblock/js/data.js';
import { sanitize, record, toggleKit, stops, beatenSoFar } from '../games/fuseblock/js/save.js';
import { playRun } from './fuseblock-bot.mjs';

const { idx, ROCK, RUBBLE, FLOOR } = R;
const steps = (r, sec) => { const n = Math.round(sec / DT); for (let i = 0; i < n && !r.over; i++) R.step(r); };
const evs = (r, type) => r.events.filter((e) => e.type === type);
// an empty chamber: outer wall, the rest floor, Pip at (1,1), lift far away, one grubble far off so the lift stays shut
function blank(o) {
  const r = R.newRun({ seed: 5, ...o });
  r.grid.fill(FLOOR);
  for (let y = 0; y < ROWS; y++) for (let x = 0; x < COLS; x++) if (x === 0 || y === 0 || x === COLS - 1 || y === ROWS - 1) r.grid[idx(x, y)] = ROCK;
  r.critters = []; r.boulders = []; r.charges = []; r.pickups = []; r.boss = null; r.crew = null; r.hidden.clear(); r.stash.clear();
  r.lift = { c: 13, r: 9 }; r.liftOpen = false;
  r.pip.x = 1; r.pip.y = 1; r.pip.safe = 0; r.pip.ghosts.clear();
  r.critters.push({ id: 999, k: 'g', kind: 'grubble', c: 13, r: 1, tc: 13, tr: 1, p: 1, x: 13, y: 1, dir: [0, 1], speed: 0, st: 'walk', t: 0, cool: 9, dead: false, deathT: 0 });
  r.events.length = 0;
  return r;
}
function reachable(map, from, pass) {
  const seen = new Set([from.join()]), q = [from];
  while (q.length) {
    const [x, y] = q.shift();
    for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
      const nx = x + dx, ny = y + dy, k = nx + ',' + ny;
      if (seen.has(k) || nx < 0 || ny < 0 || nx >= COLS || ny >= ROWS || !pass(map[ny][nx])) continue;
      seen.add(k); q.push([nx, ny]);
    }
  }
  return seen;
}
const find = (map, ch) => { for (let y = 0; y < ROWS; y++) { const x = map[y].indexOf(ch); if (x >= 0) return [x, y]; } return null; };

test('every hand-made chamber is 15 x 11, walled, and has Pip, a lift and something to beat', () => {
  assert.equal(CHAMBERS.length, 16);
  for (const [i, c] of CHAMBERS.entries()) {
    assert.equal(c.map.length, ROWS, c.name);
    for (const row of c.map) { assert.equal(row.length, COLS, `${c.name}: ${row}`); for (const ch of row) assert.ok('#+ocPLB.'.includes(ch) || CRITTERS[ch], `${c.name}: ${ch}`); }
    assert.ok(c.map[0] === '#'.repeat(COLS) && c.map[ROWS - 1] === '#'.repeat(COLS), c.name);
    for (const row of c.map) assert.ok(row[0] === '#' && row[COLS - 1] === '#', c.name);
    assert.ok(find(c.map, 'P') && find(c.map, 'L'), c.name);
    assert.ok(c.boss ? find(c.map, 'B') : [...c.map.join('')].some((ch) => CRITTERS[ch]), c.name);
    assert.equal(!!c.crew, !c.boss, `${c.name}: a miner in every chamber but the boss's`);
    if (c.crew) assert.ok(find(c.map, 'c'), c.name);
    // with all the rubble blasted, Pip can walk to the lift and to the miner
    const open = reachable(c.map, find(c.map, 'P'), (ch) => ch !== '#' && ch !== 'o' && ch !== 'B');
    assert.ok(open.has(find(c.map, 'L').join()), `${c.name}: lift reachable`);
    if (c.crew) assert.ok(open.has(find(c.map, 'c').join()), `${c.name}: miner reachable`);
    // and Pip has floor to step onto at the start, so the first charge can be escaped
    const [px, py] = find(c.map, 'P');
    assert.ok([[1, 0], [-1, 0], [0, 1], [0, -1]].some(([dx, dy]) => c.map[py + dy][px + dx] === '.'), `${c.name}: room to move at the start`);
    void i;
  }
  assert.deepEqual(new Set(CHAMBERS.filter((c) => c.crew).map((c) => c.crew)), new Set(CREW.map((c) => c.id)));
  assert.equal(CHAMBERS.filter((c) => c.boss).length, SEAMS.length);
});

test('the Deep makes walled, connected chambers from any seed', () => {
  for (let seed = 1; seed < 40; seed++) for (let i = CHAMBERS.length; i < CHAMBERS.length + 12; i++) {
    const map = R.chamberMap(i, seed * 7919);
    assert.equal(map.length, ROWS);
    const P = find(map, 'P'), L = find(map, 'L');
    assert.ok(P && L, `seed ${seed} chamber ${i}`);
    const open = reachable(map, P, (ch) => ch !== '#' && ch !== 'o');
    assert.ok(open.has(L.join()), `seed ${seed} chamber ${i}: lift reachable`);
    assert.ok([...map.join('')].some((ch) => CRITTERS[ch]), `seed ${seed} chamber ${i}: critters`);
  }
  // the same seed gives the same chamber
  assert.deepEqual(R.chamberMap(20, 42), R.chamberMap(20, 42));
});

test('a charge goes off after its fuse, reaches its range, cracks rubble and stops there', () => {
  const r = blank();
  r.grid[idx(4, 1)] = RUBBLE; r.grid[idx(5, 1)] = RUBBLE;
  r.gear.range = 3;
  assert.ok(R.place(r));
  assert.equal(R.place(r), false, 'one charge per cell, and only one in the pocket');
  R.setInput(r, 0, 1); steps(r, 0.6); R.setInput(r, 0, 0);
  steps(r, CHARGE.fuse - 0.6 - 0.05);
  assert.equal(evs(r, 'blast').length, 0);
  steps(r, 0.1);
  assert.equal(evs(r, 'blast').length, 1);
  assert.equal(r.grid[idx(4, 1)], FLOOR, 'the first rubble breaks');
  assert.equal(r.grid[idx(5, 1)], RUBBLE, 'the blast stops at it');
  assert.ok(r.flame[idx(1, 4)] > 0, 'fire reaches three cells down');
  assert.equal(r.flame[idx(1, 5)], 0);
});

test('Pip standing in the blast loses a lamp; a hard hat takes the hit instead', () => {
  const r = blank();
  R.place(r); steps(r, CHARGE.fuse + 0.1);
  assert.equal(evs(r, 'hurt').length, 1); assert.equal(r.lives, 2);
  const h = blank(); h.gear.hat = 1;
  R.place(h); steps(h, CHARGE.fuse + 0.1);
  assert.equal(evs(h, 'hurt').length, 0); assert.equal(evs(h, 'hat').length, 1); assert.equal(h.lives, 3); assert.equal(h.gear.hat, 0);
});

test('Pip walks off a charge just dropped but cannot walk back onto it', () => {
  const r = blank();
  R.place(r);
  R.setInput(r, 1, 0); steps(r, 0.6);
  assert.ok(r.pip.x > 1.5);
  R.setInput(r, -1, 0); steps(r, 0.6);
  assert.ok(r.pip.x >= 1.9, `stopped at ${r.pip.x}`);
});

test('corner assist slides Pip round a block corner into a gap', () => {
  const r = blank();
  r.grid[idx(2, 2)] = ROCK; r.grid[idx(1, 2)] = ROCK;
  r.pip.x = 2.6; r.pip.y = 1; // most of the way to the gap at column 3
  R.setInput(r, 0, 1); steps(r, 0.8);
  assert.equal(Math.round(r.pip.x), 3); assert.ok(r.pip.y > 1.5);
});

test('charges set each other off down the line', () => {
  const r = blank(); r.gear.charge = 2; r.gear.range = 2;
  R.place(r); R.setInput(r, 1, 0); steps(r, 0.6); R.setInput(r, 0, 0);
  r.pip.x = 3; r.pip.y = 1; R.place(r);
  R.setInput(r, 0, 1); steps(r, 0.9); R.setInput(r, 0, 0);
  steps(r, CHARGE.fuse - 1.5 + 0.2);
  assert.equal(evs(r, 'blast').length, 2, 'the second went off with the first');
});

test('a blast rolls a boulder that flattens a critter for double points', () => {
  const r = blank(); r.gear.range = 1;
  r.boulders.push({ id: 50, c: 2, r: 1, x: 2, y: 1, roll: null, spin: 0 });
  r.critters.push({ id: 51, k: 'g', kind: 'grubble', c: 8, r: 1, tc: 8, tr: 1, p: 1, x: 8, y: 1, dir: [0, 1], speed: 0, st: 'walk', t: 0, cool: 9, dead: false, deathT: 0 });
  R.place(r); R.setInput(r, 0, 1); steps(r, 0.8); R.setInput(r, 0, 0);
  steps(r, CHARGE.fuse + 1.2);
  const kill = evs(r, 'kill').find((e) => e.cause === 'crush');
  assert.ok(kill, 'crushed');
  assert.equal(kill.pts, CRITTERS.g.pts * 2);
  const b = r.boulders.find((q) => q.id === 50);
  assert.equal(Math.round(b.x), 13, 'rolled to the far wall'); assert.equal(b.roll, null);
});

test('two critters in one blast score more for the second', () => {
  const r = blank(); r.gear.range = 4; r.critters = [];
  for (const [id, x] of [[1, 3], [2, 4]]) r.critters.push({ id, k: 'g', kind: 'grubble', c: x, r: 1, tc: x, tr: 1, p: 1, x, y: 1, dir: [0, 1], speed: 0, st: 'walk', t: 0, cool: 9, dead: false, deathT: 0 });
  R.place(r); R.setInput(r, 0, 1); steps(r, 0.8); R.setInput(r, 0, 0);
  steps(r, CHARGE.fuse);
  const kills = evs(r, 'kill');
  assert.equal(kills.length, 2);
  assert.deepEqual(kills.map((k) => k.mult).sort(), [1, 2]);
});

test('the lift opens once every critter is gone, and riding it loads the next chamber', () => {
  const r = blank(); r.critters = [];
  steps(r, DT * 2);
  assert.ok(r.liftOpen); assert.equal(evs(r, 'liftOpen').length, 1);
  r.pip.x = 13; r.pip.y = 9;
  const was = r.chamber, score = r.score;
  steps(r, 0.05);
  assert.equal(r.state, 'lift'); assert.ok(r.score >= score + 200);
  steps(r, 2);
  assert.equal(r.chamber, was + 1); assert.equal(r.state, 'play');
});

test('gear from rubble is picked up and capped; fire burns gear left lying', () => {
  const r = blank(); r.gear.range = 2;
  r.grid[idx(3, 1)] = RUBBLE; r.hidden.set(idx(3, 1), true);
  R.place(r); R.setInput(r, 0, 1); steps(r, 0.8); R.setInput(r, 0, 0);
  steps(r, CHARGE.fuse);
  assert.equal(r.pickups.length, 1); assert.equal(r.pickups[0].kind, 'gear');
  const g = r.pickups[0].gear, before = r.gear[g];
  r.pip.x = 3; r.pip.y = 1; steps(r, 0.05);
  assert.equal(r.gear[g], Math.min(GEAR[g].max, before + 1));
  for (const k of Object.keys(GEAR)) assert.ok(r.gear[k] <= GEAR[k].max);
  // gear lying in a later blast burns
  const b = blank(); b.pickups.push({ c: 2, r: 1, kind: 'gear', gear: 'range', age: 5 });
  R.place(b); R.setInput(b, 0, 1); steps(b, 0.8); R.setInput(b, 0, 0); steps(b, CHARGE.fuse);
  assert.equal(evs(b, 'burn').length, 1); assert.equal(b.pickups.length, 0);
});

test('a trapped miner is blasted free, then saved by reaching them', () => {
  const r = blank(); r.gear.range = 2;
  r.grid[idx(3, 1)] = RUBBLE; r.crew = { c: 3, r: 1, id: 'bea', state: 'hidden', t: 0 };
  R.place(r); R.setInput(r, 0, 1); steps(r, 0.8); R.setInput(r, 0, 0);
  steps(r, CHARGE.fuse);
  assert.equal(r.crew.state, 'free');
  r.pip.x = 1; r.pip.y = 1; R.setInput(r, 1, 0); steps(r, 0.8);
  assert.equal(r.crew.state, 'saved'); assert.deepEqual(r.newCrew, ['bea']);
});

test('the plunger holds charges until it is pressed', () => {
  const r = blank(); r.gear.plunger = 1;
  R.place(r); R.setInput(r, 0, 1); steps(r, 0.8); R.setInput(r, 0, 0);
  steps(r, CHARGE.fuse + 1);
  assert.equal(evs(r, 'blast').length, 0);
  assert.equal(R.heldCount(r), 1);
  assert.ok(R.detonate(r));
  steps(r, 0.1);
  assert.equal(evs(r, 'blast').length, 1);
  // and a forgotten one goes by itself
  const f = blank(); f.gear.plunger = 1;
  R.place(f); R.setInput(f, 0, 1); steps(f, 0.8); R.setInput(f, 0, 0);
  steps(f, CHARGE.heldMax + 0.1);
  assert.equal(evs(f, 'blast').length, 1);
});

test('danger() sees fire coming, through chains', () => {
  const r = blank(); r.gear.charge = 2; r.gear.range = 2;
  R.place(r); R.setInput(r, 1, 0); steps(r, 0.6); R.setInput(r, 0, 0);
  r.pip.x = 3; r.pip.y = 1; R.place(r);
  const D = R.danger(r);
  assert.ok(D[idx(5, 1)] < CHARGE.fuse, 'the second charge goes with the first');
  assert.equal(D[idx(8, 8)], Infinity);
});

test('a boulder with nowhere to roll cracks, then breaks; none ever rolls onto the lift', () => {
  const r = blank(); r.gear.range = 1; r.gear.charge = 1;
  r.boulders.push({ id: 60, c: 2, r: 1, x: 2, y: 1, roll: null, spin: 0 });
  r.grid[idx(3, 1)] = ROCK;
  const blastOnce = () => { r.pip.x = 1; r.pip.y = 1; R.place(r); R.setInput(r, 0, 1); steps(r, 0.8); R.setInput(r, 0, 0); steps(r, CHARGE.fuse); };
  blastOnce();
  assert.equal(r.boulders.length, 1); assert.ok(r.boulders[0].cracked);
  blastOnce();
  assert.equal(r.boulders.length, 0, 'the second blast breaks it');
  const l = blank(); l.gear.range = 1; l.lift = { c: 3, r: 1 };
  l.boulders.push({ id: 61, c: 2, r: 1, x: 2, y: 1, roll: null, spin: 0 });
  R.place(l); R.setInput(l, 0, 1); steps(l, 0.8); R.setInput(l, 0, 0); steps(l, CHARGE.fuse + 1);
  assert.ok(!l.boulders.some((b) => Math.round(b.x) === 3 && Math.round(b.y) === 1));
});

test('a borer in rubble and a moth over rock cannot touch Pip', () => {
  const r = blank(); r.critters = [];
  r.grid[idx(2, 1)] = RUBBLE;
  r.critters.push({ id: 70, k: 'b', kind: 'borer', c: 2, r: 1, tc: 2, tr: 1, p: 1, x: 1.6, y: 1, dir: [0, 1], speed: 0, st: 'walk', t: 0, cool: 9, dead: false, deathT: 0 });
  r.grid[idx(1, 2)] = ROCK;
  r.critters.push({ id: 71, k: 'm', kind: 'glowmoth', c: 1, r: 2, tc: 1, tr: 2, p: 1, x: 1, y: 1.6, dir: [0, 1], speed: 0, st: 'walk', t: 0, cool: 9, dead: false, deathT: 0 });
  steps(r, 0.2);
  assert.equal(evs(r, 'hurt').length, 0);
});

test('after a lost lamp Pip comes back where no critter is waiting', () => {
  const r = blank(); r.critters = [];
  r.critters.push({ id: 80, k: 'g', kind: 'grubble', c: 2, r: 1, tc: 2, tr: 1, p: 1, x: 2, y: 1, dir: [0, 1], speed: 0, st: 'walk', t: 0, cool: 9, dead: false, deathT: 0 });
  r.pip.x = 2; r.pip.y = 1; steps(r, 0.05);
  assert.equal(evs(r, 'hurt').length, 1);
  steps(r, PIP.dieT + 0.1);
  assert.equal(evs(r, 'respawn').length, 1);
  assert.ok(Math.abs(r.pip.x - 2) + Math.abs(r.pip.y - 1) >= 3, `respawned at ${r.pip.x},${r.pip.y}`);
});

test('kit from the crew changes the start of a descent', () => {
  const plain = R.newRun({ seed: 3 });
  const kitted = R.newRun({ seed: 3, kit: ['bea', 'tam', 'fen', 'cogs'], rescued: ['bea', 'tam', 'fen', 'cogs'] });
  assert.equal(kitted.gear.range, plain.gear.range + 1);
  assert.equal(kitted.gear.charge, plain.gear.charge + 1);
  assert.equal(kitted.lives, plain.lives + 1);
  assert.equal(kitted.gear.plunger, 1);
  // starting further down gives more gear
  const deep = R.newRun({ seed: 3, seam: 2 });
  assert.equal(deep.chamber, R.startChamber(2)); assert.ok(deep.gear.charge > plain.gear.charge && deep.gear.boots >= 1);
  // a miner already home is not trapped again
  const home = R.newRun({ seed: 3, rescued: [CHAMBERS[0].crew] });
  assert.equal(home.crew, null);
});

test('save: sanitize, kit slots, record', () => {
  const s = sanitize({ best: -5, crew: ['bea', 'nobody', 'bea', 'tam'], kit: ['tam', 'lu', 'bea'], bosses: 99, music: 7 });
  assert.equal(s.best, 0); assert.deepEqual(s.crew, ['bea', 'tam']); assert.deepEqual(s.kit, ['tam']);
  assert.equal(s.bosses, SEAMS.length); assert.equal(s.music, 1);
  assert.equal(sanitize(null, '1').muted, true);
  assert.equal(kitSlots(5), 1); assert.equal(kitSlots(6), 2);
  assert.ok(toggleKit(s, 'bea')); assert.deepEqual(s.kit, ['bea'], 'one slot: the new pick replaces the old');
  assert.equal(toggleKit(s, 'lu'), false, 'not home yet');
  const r = R.newRun({ seed: 1 }); r.score = 900; r.newCrew.push('lu'); r.chamber = 5; r.stats.kills = 4;
  const fresh = sanitize(null);
  const res = record(fresh, r);
  assert.ok(res.best); assert.deepEqual(res.crew, ['lu']); assert.equal(fresh.deepest, 5);
  assert.equal(beatenSoFar(r), 1, 'Rumblejaw is behind chamber 5');
  assert.ok(res.newStop); assert.equal(stops(fresh), 1);
  assert.ok(CREW_BY.lu);
});

test('bots: a sharp one gets through the first seam, a sloppy one does not', () => {
  let sharp = 0, sloppy = 0;
  for (let i = 0; i < 3; i++) {
    sharp = Math.max(sharp, playRun('sharp', { seed: 1000 + i * 77, stopAt: 5, minutes: 12 }).reached);
    sloppy = Math.max(sloppy, playRun('sloppy', { seed: 1000 + i * 77, stopAt: 5, minutes: 12 }).reached);
  }
  assert.ok(sharp >= 4, `sharp reached ${sharp}`);
  assert.ok(sloppy < 4, `sloppy reached ${sloppy}`);
});
