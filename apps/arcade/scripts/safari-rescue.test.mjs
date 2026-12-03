// Safari Rescue (the sanctuary rebuild in games/safari-rescue/next/): the
// park grid and placement rules, habitats, undo, the animals' needs and
// behaviour, the sky, the camera, the save, and the care bot's runs.
import test from 'node:test';
import assert from 'node:assert/strict';
import * as G from '../games/safari-rescue/next/js/grid.js';
import * as Z from '../games/safari-rescue/next/js/animals.js';
import { skyAt, clock } from '../games/safari-rescue/next/js/sky.js';
import { run as botRun } from './safari-rescue-bot.mjs';
import * as C from '../games/safari-rescue/next/js/camera.js';
import * as S from '../games/safari-rescue/next/js/save.js';
import { TILE, T, B, SC, TOOLS, START_MONEY, SPECIES, SPECIES_ORDER, NEEDS, DAY_SECONDS, MAX_ANIMALS } from '../games/safari-rescue/next/js/data.js';

const habitatRegion = (park) => park.regions.id[G.idx(park, G.START.habitat.x0 + 3, G.START.habitat.y1 - 3)];
const tilesOf = (park, zoo) => zoo.animals.map((a) => { const t = G.tileOf(a.x, a.y); return G.idx(park, t.x, t.y); });
// a zoo with the starting herd in the starting habitat
function startPark(seed = 1, count = 6) {
  const park = G.makePark(seed), zoo = Z.makeZoo(seed + 2);
  park.time = 0;
  Z.startHerd(park, zoo, habitatRegion(park), count);
  return { park, zoo };
}
// run the sim for `secs` sim seconds at 1/30 s a step
function simFor(park, zoo, secs, each) {
  for (let k = 0; k < secs * 30; k++) {
    park.time += 1 / 30;
    Z.stepZoo(park, zoo, 1 / 30, skyAt(park.time, park.seed));
    each?.();
  }
}
// a free grass tile outside the habitat, away from everything
function freeTile(park, from = 30) {
  for (let y = 2; y < park.h - 2; y++) for (let x = from; x < park.w - 2; x++) if (G.canPlace(park, 'fence', x, y).ok && G.canPlace(park, 'fence', x + 1, y).ok && G.canPlace(park, 'fence', x + 2, y).ok) return { x, y };
  throw new Error('no free tile');
}

test('the park is the same from the same seed, and differs between seeds', () => {
  const a = G.makePark(5), b = G.makePark(5), c = G.makePark(6);
  assert.deepEqual(a.terrain, b.terrain); assert.deepEqual(a.scen, b.scen); assert.deepEqual(a.build, b.build);
  assert.notDeepEqual(a.scen, c.scen);
});

test('the river runs top to bottom and the trail crosses it on a bridge', () => {
  const park = G.makePark(1);
  for (let y = 0; y < park.h; y++) {
    let water = 0;
    for (let x = 28; x < park.w; x++) if (park.terrain[G.idx(park, x, y)] === T.WATER) water++;
    assert.ok(water >= 2, `row ${y} has river`);
  }
  let bridges = 0;
  for (let i = 0; i < park.build.length; i++) if (park.build[i] === B.BRIDGE) { bridges++; assert.equal(park.terrain[i], T.WATER); }
  assert.ok(bridges >= 2);
  // the trail is one connected walk from the gate to the far edge
  const seen = new Set([G.idx(park, 0, G.START.gate.y)]), q = [...seen];
  while (q.length) {
    const i = q.pop(), x = i % park.w, y = (i / park.w) | 0;
    for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
      const j = G.idx(park, x + dx, y + dy);
      if (G.inMap(park, x + dx, y + dy) && !seen.has(j) && (park.build[j] === B.PATH || park.build[j] === B.BRIDGE)) { seen.add(j); q.push(j); }
    }
  }
  assert.ok([...seen].some((i) => i % park.w === park.w - 1), 'trail reaches the east edge');
});

test('the starting habitat is closed, holds water, a trough and shade', () => {
  const park = G.makePark(1), reg = habitatRegion(park);
  assert.equal(park.regions.open[reg], false);
  const info = G.habitatInfo(park, reg);
  assert.ok(info.tiles.length > 150);
  assert.ok(info.drink.some((d) => d.src === 'water'));
  assert.ok(info.drink.some((d) => d.src === 'trough'));
  assert.ok(info.shade.length > 0);
  // outside the fence is open
  assert.equal(park.regions.open[park.regions.id[G.idx(park, 30, 35)]], true);
});

test('placement rules: water, scenery, built tiles, money and the map edge', () => {
  const park = G.makePark(1);
  let water = -1, tree = -1;
  for (let i = 0; i < park.terrain.length; i++) { if (water < 0 && park.terrain[i] === T.WATER && !park.build[i]) water = i; if (tree < 0 && park.scen[i] === SC.TREE) tree = i; }
  assert.equal(G.canPlace(park, 'path', water % park.w, (water / park.w) | 0).why, 'Water');
  assert.equal(G.canPlace(park, 'fence', tree % park.w, (tree / park.w) | 0).why, 'A tree');
  assert.equal(G.canPlace(park, 'path', 0, G.START.gate.y).why, 'Already built');
  assert.equal(G.canPlace(park, 'trough', park.w - 1, 5).why, 'Off the map');
  const f = freeTile(park);
  assert.ok(G.canPlace(park, 'path', f.x, f.y).ok);
  assert.equal(G.canPlace(park, 'trough', f.x, f.y, 100).why, 'Not enough money');
});

test('a line paints a straight row, skips what is in the way, and undoes in one step', () => {
  const park = G.makePark(1), f = freeTile(park);
  const cells = G.lineCells({ x: f.x, y: f.y }, { x: f.x + 2, y: f.y + 1 });
  assert.deepEqual(cells.map((c) => [c.x, c.y]), [[f.x, f.y], [f.x + 1, f.y], [f.x + 2, f.y]]);
  const r = G.place(park, 'path', cells);
  assert.equal(r.placed.length, 3);
  assert.equal(park.money, START_MONEY - 3 * TOOLS.path.cost);
  const again = G.place(park, 'fence', G.lineCells({ x: f.x - 1, y: f.y }, { x: f.x + 3, y: f.y }));
  assert.ok(again.placed.length <= 2, 'built tiles are skipped');
  G.undo(park); G.undo(park);
  assert.equal(park.money, START_MONEY);
  for (const c of cells) assert.equal(park.build[G.idx(park, c.x, c.y)], B.NONE);
});

test('a trough takes two tiles and cannot overlap another', () => {
  const park = G.makePark(1), f = freeTile(park);
  const r = G.place(park, 'trough', [{ x: f.x, y: f.y }, { x: f.x + 1, y: f.y }]);
  assert.equal(r.placed.length, 1);
  assert.equal(park.build[G.idx(park, f.x + 1, f.y)], B.TROUGH);
  assert.equal(G.thingAt(park, f.x + 1, f.y).kind, 'trough');
  const rm = G.remove(park, f.x + 1, f.y);
  assert.ok(rm.ok); assert.equal(park.build[G.idx(park, f.x, f.y)], B.NONE);
  G.undo(park);
  assert.equal(park.build[G.idx(park, f.x, f.y)], B.TROUGH);
});

test('a ring of fence makes a closed habitat; a corner gap does not', () => {
  const park = G.makePark(1);
  // find an empty 5x5 block
  let at = null;
  for (let y = 2; y < park.h - 7 && !at; y++) for (let x = 28; x < park.w - 7 && !at; x++) {
    let ok = true;
    for (let yy = y; yy < y + 5 && ok; yy++) for (let xx = x; xx < x + 5 && ok; xx++) ok = G.canPlace(park, 'fence', xx, yy).ok;
    if (ok) at = { x, y };
  }
  assert.ok(at);
  const { x, y } = at;
  G.place(park, 'fence', G.lineCells({ x, y }, { x: x + 4, y }));
  G.place(park, 'fence', G.lineCells({ x: x + 4, y }, { x: x + 4, y: y + 4 }));
  G.place(park, 'fence', G.lineCells({ x, y: y + 4 }, { x: x + 3, y: y + 4 })); // leaves the corner (x+4,y+4)? no: that one is already placed
  G.place(park, 'fence', G.lineCells({ x, y }, { x, y: y + 3 }));
  // (x, y+4) placed by the third line; ring complete
  assert.equal(park.regions.open[park.regions.id[G.idx(park, x + 2, y + 2)]], false);
  // take out a side tile: open again
  G.remove(park, x + 2, y);
  assert.equal(park.regions.open[park.regions.id[G.idx(park, x + 2, y + 2)]], true);
  G.undo(park);
  assert.equal(park.regions.open[park.regions.id[G.idx(park, x + 2, y + 2)]], false);
  // a diagonal-only join leaks
  G.remove(park, x + 4, y + 4); // corner removed: the ring now meets only at corners there
  assert.equal(park.regions.open[park.regions.id[G.idx(park, x + 2, y + 2)]], true);
});

test('you cannot take down a fence (or undo one) if it would let the zebras out', () => {
  const { park, zoo: herd } = startPark(1, 4);
  const hb = G.START.habitat;
  const r = G.remove(park, hb.x0 + 5, hb.y1, tilesOf(park, herd));
  assert.equal(r.ok, false); assert.match(r.why, /get out/);
  assert.equal(park.build[G.idx(park, hb.x0 + 5, hb.y1)], B.FENCE);
  // an outer row closes a pocket round that fence post, so it can come out...
  G.place(park, 'fence', G.lineCells({ x: hb.x0 + 4, y: hb.y1 + 1 }, { x: hb.x0 + 6, y: hb.y1 + 1 }));
  assert.equal(G.remove(park, hb.x0 + 5, hb.y1, tilesOf(park, herd)).ok, true);
  // ...but then undoing the outer row is refused (history trimmed to reach it)
  park.undo.pop();
  const u = G.undo(park, tilesOf(park, herd));
  assert.equal(u.ok, false); assert.match(u.why, /get out/);
  park.build[G.idx(park, hb.x0 + 5, hb.y1)] = B.FENCE; park.regions = G.computeRegions(park);
  // with no animals, anything goes
  assert.equal(G.remove(park, hb.x0 + 5, hb.y1, []).ok, true);
});

test('the species table: five species, each with what the sim and the rig need', () => {
  assert.deepEqual(SPECIES_ORDER, ['zebra', 'elephant', 'giraffe', 'warthog', 'rhino']);
  for (const id of SPECIES_ORDER) {
    const sp = SPECIES[id];
    assert.equal(sp.id, id);
    for (const k of ['walk', 'run', 'calfRun', 'hunger', 'thirst', 'heat', 'eat', 'drink', 'space']) assert.ok(sp[k] > 0, `${id}.${k}`);
    assert.ok(sp.run > sp.walk * 2, `${id} runs faster than it walks`);
    assert.ok(['standard', 'strong', 'tall'].includes(sp.fence), `${id}.fence`);
    assert.ok(sp.food.length && sp.cool.length && sp.names.length >= 8, id);
    assert.ok(sp.arrive[0] >= 1 && sp.arrive[1] >= 1, `${id} arrives with a calf`);
    assert.ok(sp.company[0] <= sp.company[1]);
  }
});

test('zebras stay inside their habitat, drink when thirsty and graze when hungry', () => {
  const { park, zoo } = startPark(1, 6), reg = habitatRegion(park);
  assert.equal(zoo.animals.length, 6);
  assert.ok(zoo.animals.some((a) => a.calf && a.mum));
  let drank = 0, grazed = 0;
  simFor(park, zoo, DAY_SECONDS * 2, () => {
    for (const a of zoo.animals) {
      const t = G.tileOf(a.x, a.y);
      assert.equal(park.regions.id[G.idx(park, t.x, t.y)], reg, `${a.name} left the habitat`);
      if (a.state === 'drink') drank++;
      if (a.state === 'graze') grazed++;
    }
  });
  assert.ok(drank > 0 && grazed > 0);
  for (const a of zoo.animals) for (const k of ['thirst', 'hunger', 'health']) assert.ok(a[k] > 0.25, `${a.name} ${k} ${a[k]}`);
});

test('the herd bolts when startled, calls with its species, then settles', () => {
  const { park, zoo } = startPark(1, 6);
  simFor(park, zoo, 4);
  const c = zoo.animals.reduce((s, a) => ({ x: s.x + a.x / 6, y: s.y + a.y / 6 }), { x: 0, y: 0 });
  assert.equal(Z.startle(park, zoo, c.x, c.y), 'zebra');
  let maxRun = 0, top = 0;
  simFor(park, zoo, 3, () => { maxRun = Math.max(maxRun, zoo.animals.filter((a) => a.state === 'run').length); top = Math.max(top, ...zoo.animals.map((a) => a.speed)); });
  assert.ok(maxRun >= 4, `only ${maxRun} ran`);
  assert.ok(top > SPECIES.zebra.walk * 2);
  simFor(park, zoo, 25);
  // (a foal may still trot to catch up with its mother)
  assert.equal(zoo.animals.filter((a) => !a.calf && a.state === 'run').length, 0);
  // nothing to startle far away
  assert.equal(Z.startle(park, zoo, -9999, -9999), false);
});

test('fences: elephants and rhinos need strong, giraffes tall, zebras and warthogs any', () => {
  const f = (standard, strong, tall) => ({ fence: { standard, strong, tall } });
  assert.ok(Z.fenceOk(f(10, 0, 0), 'zebra') && Z.fenceOk(f(10, 0, 0), 'warthog'));
  assert.ok(!Z.fenceOk(f(1, 20, 0), 'elephant') && Z.fenceOk(f(0, 20, 0), 'elephant'));
  assert.ok(!Z.fenceOk(f(0, 0, 9), 'rhino') && Z.fenceOk(f(0, 9, 0), 'rhino'));
  assert.ok(!Z.fenceOk(f(3, 0, 9), 'giraffe') && Z.fenceOk(f(0, 2, 9), 'giraffe'));
});

test('a weak fence and no water raise problems; the advice names them', () => {
  const park = G.makePark(1), zoo = Z.makeZoo(4);
  const { x, y } = freeTile(park, 46); // east of the river
  // a bare 6x6 ring of plain fence, nothing in it
  const cells = [];
  for (let k = 0; k < 6; k++) cells.push({ x: x + k, y }, { x: x + k, y: y + 5 }, { x, y: y + k }, { x: x + 5, y: y + k });
  for (const c of cells) park.scen[G.idx(park, c.x, c.y)] = 0;
  G.place(park, 'fence', cells);
  const reg = park.regions.id[G.idx(park, x + 2, y + 2)];
  assert.equal(park.regions.open[reg], false);
  const [a] = Z.arrive(park, zoo, 'rhino', reg, { size: [1, 0] });
  park.time = DAY_SECONDS * 0.2;
  const sky = skyAt(park.time, park.seed);
  let pins = [];
  for (let k = 0; k < 12; k++) pins = Z.problems(park, zoo, 1, sky);
  // one pin per group, the worst first: no water outranks the weak fence
  assert.deepEqual(pins.map((p) => p.key), ['nowater']);
  assert.ok(zoo.lowT[`${reg}:rhino:fence`] > 0, 'the weak fence is noticed too');
  // give it a trough: now the fence is the worst
  assert.ok(G.place(park, 'trough', [{ x: x + 1, y: y + 1 }]).placed.length);
  const reg2 = park.regions.id[G.idx(park, x + 2, y + 3)];
  a.region = reg2;
  for (let k = 0; k < 12; k++) pins = Z.problems(park, zoo, 1, sky);
  assert.deepEqual(pins.map((p) => p.key), ['fence']);
  assert.match(pins[0].label, /^Strong fence/);
  assert.ok(Z.advice(park, zoo, a, sky));
});

test('feeders empty as animals eat, and refilling tops them up', () => {
  const { park, zoo } = startPark(3, 6), hb = G.START.habitat;
  // a hay feeder in the starting habitat, and the grass eaten down to nothing
  let at = null;
  for (let y = hb.y0 + 1; y < hb.y1 - 1 && !at; y++) for (let x = hb.x0 + 1; x < hb.x1 - 2 && !at; x++) if (G.canPlace(park, 'hay', x, y).ok) at = { x, y };
  assert.ok(at);
  G.place(park, 'hay', [at]);
  const o = G.thingAt(park, at.x, at.y).obj;
  assert.equal(o.kind, 'hay'); assert.equal(o.fill, 1);
  for (const a of zoo.animals) a.hunger = 0.2;
  let fed = 0;
  simFor(park, zoo, DAY_SECONDS, () => { fed += zoo.animals.filter((a) => a.state === 'feed').length; });
  assert.ok(fed > 0, 'someone ate from the feeder');
  assert.ok(o.fill < 1, `fill ${o.fill}`);
  // an empty feeder raises a pin
  o.fill = 0;
  const sky = skyAt(park.time, park.seed);
  let pins = [];
  for (let k = 0; k < 12; k++) pins = Z.problems(park, zoo, 1, sky);
  assert.ok(pins.some((p) => p.id === `feeder:${o.id}`), pins.map((p) => p.id).join());
});

test('a planted tree grows over two days and only then gives shade', () => {
  const park = G.makePark(1), f = freeTile(park);
  park.time = 1000;
  G.place(park, 'tree', [f]);
  const o = G.thingAt(park, f.x, f.y).obj;
  assert.equal(o.kind, 'tree');
  assert.equal(G.growth(o, 1000, DAY_SECONDS), 0);
  assert.ok(Math.abs(G.growth(o, 1000 + DAY_SECONDS, DAY_SECONDS) - 0.5) < 1e-9);
  assert.equal(G.growth(o, 1000 + DAY_SECONDS * 3, DAY_SECONDS), 1);
});

test('the sky is the same for the same time and seed; days turn and seasons change', () => {
  assert.deepEqual(skyAt(1234, 5), skyAt(1234, 5));
  const morning = skyAt(0, 1);
  assert.ok(morning.hour > 6 && morning.hour < 8);
  const noon = skyAt(DAY_SECONDS * 0.2, 1), midnight = skyAt(DAY_SECONDS * 0.7, 1);
  assert.ok(noon.night < 0.05 && midnight.night > 0.95);
  assert.equal(midnight.heat, 0);
  assert.equal(clock(DAY_SECONDS).day, 2);
  const kinds = new Set();
  for (let d = 0; d < 24; d++) kinds.add(skyAt(d * DAY_SECONDS + 10, 1).kind);
  assert.ok(kinds.size >= 3, [...kinds].join());
  assert.equal(skyAt(0, 1).wet, false);
  assert.equal(skyAt(DAY_SECONDS * 13, 1).wet, true);
});

test('arrivals respect the animal cap; moving an animal takes its calf along', () => {
  const { park, zoo } = startPark(1, 6), reg = habitatRegion(park);
  const mum = zoo.animals.find((a) => zoo.animals.some((b) => b.mum === a.id));
  const g = Z.moveTo(park, zoo, mum, reg);
  assert.ok(g.length >= 2 && g.every((a) => a.region === reg));
  for (let k = 0; k < 20; k++) Z.arrive(park, zoo, 'warthog', reg);
  assert.equal(zoo.animals.length, MAX_ANIMALS);
});

test('care bot: animals given what they need stay healthy for days', () => {
  for (const seed of [1, 7]) {
    const { out } = botRun({ cared: true, days: 5, seed });
    for (const [sp, r] of Object.entries(out)) {
      assert.ok(r.lowest > 0.85, `seed ${seed}: ${sp} health fell to ${r.lowest}`);
      assert.ok(r.everLow > 0.6, `seed ${seed}: ${sp} health dipped to ${r.everLow}`);
      assert.ok(r.mood > 0.45, `seed ${seed}: ${sp} mood ${r.mood}`);
    }
  }
});

test('care bot: neglected animals (cramped, no water, no shade) decline', () => {
  const { out } = botRun({ cared: false, days: 4, seed: 1 });
  for (const [sp, r] of Object.entries(out)) {
    assert.ok(r.health < 0.5, `${sp} health ${r.health}`);
    assert.ok(r.worst.space < 0.4, `${sp} space ${r.worst.space}`);
  }
});

test('the camera clamps to the park and zooms about the finger', () => {
  const mw = 64 * TILE, mh = 40 * TILE, cam = { x: 0, y: 0, z: 0.1 };
  C.clampCam(cam, 915, 412, mw, mh);
  assert.ok(cam.z >= 915 / mw);
  assert.ok(cam.x - 915 / cam.z / 2 >= -1e-9);
  const p = C.toWorld(cam, 915, 412, 700, 300);
  C.zoomAt(cam, 915, 412, mw, mh, 1.5, 700, 300);
  const q = C.toWorld(cam, 915, 412, 700, 300);
  assert.ok(Math.abs(p.x - q.x) < 1e-6 && Math.abs(p.y - q.y) < 1e-6);
  C.zoomAt(cam, 915, 412, mw, mh, 99, 0, 0);
  assert.equal(cam.z, C.ZOOM_MAX);
});

test('the save round-trips the park and herd, and rejects junk', () => {
  const park = G.makePark(7), f = freeTile(park);
  G.place(park, 'path', G.lineCells(f, { x: f.x + 2, y: f.y }));
  G.place(park, 'trough', [{ x: f.x, y: f.y + 2 }]);
  const zoo = Z.makeZoo(9);
  park.time = 0;
  Z.startHerd(park, zoo, habitatRegion(park), 6);
  const mem = new Map(), storage = { getItem: (k) => mem.get(k) ?? null, setItem: (k, v) => mem.set(k, v) };
  S.store(storage, { park: G.parkToSave(park), animals: Z.zooToSave(zoo), time: 12, cam: { x: 1, y: 2, z: 1 }, settings: { calm: true } });
  const s = S.load(storage);
  assert.equal(s.v, S.SAVE_VERSION);
  const p2 = G.parkFromSave(s.park);
  assert.deepEqual(p2.build, park.build);
  assert.equal(p2.money, park.money);
  const z2 = Z.zooFromSave(s.animals);
  assert.deepEqual(z2.animals.map((a) => [a.name, a.species, a.mum]), zoo.animals.map((a) => [a.name, a.species, a.mum]));
  assert.equal(s.settings.calm, true);
  // an old save with no version migrates; junk is refused
  mem.set(S.SAVE_KEY, JSON.stringify({ park: { seed: 7, money: 5, builds: [] } }));
  assert.equal(S.load(storage).park.money, 5);
  // a v1 (phase 1) save's zebra herd becomes animals with a species
  mem.set(S.SAVE_KEY, JSON.stringify({ v: 1, park: { seed: 7, money: 5, builds: [] }, herd: [{ id: 1, name: 'Doti', x: 10, y: 10, thirst: 0.5 }, { id: 2, name: 'Kito', x: 12, y: 10, foal: true }] }));
  const old = S.load(storage);
  assert.equal(old.v, S.SAVE_VERSION);
  assert.deepEqual(old.animals.map((a) => [a.species, a.calf, a.thirst, a.health]), [['zebra', false, 0.5, 1], ['zebra', true, 1, 1]]);
  assert.equal(Z.zooFromSave(old.animals).animals.length, 2);
  mem.set(S.SAVE_KEY, '{nope'); assert.equal(S.load(storage), null);
  mem.set(S.SAVE_KEY, JSON.stringify({ v: 99, park: { seed: 1, builds: [] } })); assert.equal(S.load(storage), null);
});

// ---------- phase 3: visitors, staff and money ----------
import * as V from '../games/safari-rescue/next/js/visitors.js';
import * as St from '../games/safari-rescue/next/js/staff.js';
import * as E from '../games/safari-rescue/next/js/economy.js';
import { trailNet } from '../games/safari-rescue/next/js/trails.js';
import { makeSandbox } from '../games/safari-rescue/next/js/sandbox.js';
import { runPark } from './safari-rescue-bot.mjs';
import { WEAR, ECON, STAFF, HOURS, FEEDER } from '../games/safari-rescue/next/js/data.js';

// a fresh park with everything a game has: starting herd, books, crew, crowd
function world(seed = 1) {
  const { park, zoo } = startPark(seed);
  return { park, zoo, crew: St.makeCrew(seed + 21), econ: E.makeEcon(), crowd: V.makeCrowd(seed + 31) };
}
// run every system for `secs`, starting from `from` sim seconds
function simWorld(w, secs, from = 0, dt = 0.2, each) {
  let t = from;
  for (let k = 0; k < secs / dt; k++) {
    w.park.time = t;
    const sky = skyAt(t, w.park.seed);
    Z.stepZoo(w.park, w.zoo, dt, sky);
    St.stepCrew(w.park, w.zoo, w.crew, w.econ, dt, sky);
    V.stepCrowd(w.park, w.zoo, w.crowd, w.crew, w.econ, dt, sky);
    t += dt;
    const out = E.stepEcon(w.park, w.zoo, w.crew, w.econ, skyAt(t, w.park.seed));
    each?.(out, sky);
  }
  return t;
}

test('a new park has a lodge at the gate that cannot be removed, and visitor buildings must touch a trail', () => {
  const park = G.makePark(3), lodge = G.lodgeOf(park);
  assert.ok(lodge, 'the lodge is placed');
  const net = trailNet(park);
  assert.ok(net.gate >= 0, 'the gate is on the trail');
  assert.ok(net.access.get(lodge.id), 'the lodge is reached from the trail');
  assert.equal(G.remove(park, lodge.x, lodge.y).ok, false);
  assert.equal(G.canPlace(park, 'lodge', 30, 10).ok, false);
  const f = freeTile(park);
  assert.match(G.canPlace(park, 'bench', f.x, f.y).why, /trail/);
  G.place(park, 'path', G.lineCells(f, { x: f.x + 2, y: f.y }));
  assert.ok(G.canPlace(park, 'bench', f.x, f.y + 1).ok);
  assert.match(G.canPlace(park, 'deck', f.x, f.y - 1).why, /fence/i);
  // a save keeps the lodge where it was
  const p2 = G.parkFromSave(G.parkToSave(park));
  assert.deepEqual([G.lodgeOf(p2).x, G.lodgeOf(p2).y], [lodge.x, lodge.y]);
});

test('visitors come in open hours, pay at the gate, and are all gone by closing', () => {
  const w = world(2);
  let paidIn = 0, maxIn = 0;
  simWorld(w, DAY_SECONDS, 0, 0.2, (out, sky) => {
    maxIn = Math.max(maxIn, V.inPark(w.crowd));
    if (sky.tod < HOURS.open - 0.01) assert.equal(w.econ.visitorsToday, 0);
    if (out.day) paidIn = out.day.lines.tickets;
  });
  assert.ok(w.econ.lastDay || w.econ.visitorsTotal > 0);
  assert.ok(w.econ.visitorsTotal >= 15, `visitors ${w.econ.visitorsTotal}`);
  assert.ok(paidIn > 0 && maxIn > 3);
  // at night nobody is in the park
  assert.equal(V.inPark(w.crowd), 0);
  // the evening's bills were paid: care for six zebras and the upkeep
  assert.ok(w.econ.season.care < 0 && w.econ.season.upkeep < 0);
});

test('a dear ticket turns visitors back at the gate', () => {
  const cheap = world(4), dear = world(4);
  dear.econ.ticket = 40;
  simWorld(cheap, DAY_SECONDS * 0.3); simWorld(dear, DAY_SECONDS * 0.3);
  assert.ok(dear.econ.turnedToday > dear.econ.visitorsToday, `turned ${dear.econ.turnedToday} vs in ${dear.econ.visitorsToday}`);
  assert.equal(cheap.econ.turnedToday, 0);
  assert.ok(E.fairTicket(cheap.econ) >= 18 && E.fairTicket(cheap.econ) <= 30);
});

test('the sandbox has every species, staff, and visitor buildings on the trail', () => {
  const b = makeSandbox(1);
  const kinds = new Set(b.zoo.animals.map((a) => a.species));
  for (const sp of SPECIES_ORDER) assert.ok(kinds.has(sp), sp);
  assert.equal(b.crew.list.length, 5);
  const net = trailNet(b.park);
  for (const k of ['kiosk', 'toilets', 'bench', 'deck', 'sign']) assert.ok((net.byKind[k] || []).length, k);
  for (const id of [...net.byKind.kiosk, ...net.byKind.toilets]) assert.ok(net.access.get(id), 'reachable');
  // every habitat is closed
  Z.sync(b.park, b.zoo);
  for (const a of b.zoo.animals) assert.ok(!b.park.regions.open[a.region], a.species);
});

test('a well-run sandbox earns money and stars; a careless one loses both', () => {
  const good = runPark({ days: 3, seed: 1 }), bad = runPark({ days: 3, seed: 1, careless: true });
  assert.ok(good.gain > 1000, `good park gains ${good.gain}`);
  assert.ok(good.stars >= 3.8, `good park ${good.stars} stars`);
  assert.ok(good.days.every((d) => d.kiosk > 0), 'the kiosk sells');
  assert.ok(good.health > 0.9);
  assert.ok(bad.stars < good.stars - 0.6, `careless ${bad.stars} vs ${good.stars}`);
  assert.ok(bad.gain < 0);
  assert.ok(bad.days[2].visitors < good.days[2].visitors / 3);
});

test('staff: a keeper fills an empty feeder, a vet treats a sick animal, a ranger mends a worn fence', () => {
  const b = makeSandbox(3);
  b.crew.list.length = 0;
  for (const k of ['keeper', 'vet', 'ranger']) St.hire(b.crew, b.park, k);
  const hay = [...b.park.objects.values()].find((o) => o.kind === 'hay');
  hay.fill = 0.05;
  const sick = b.zoo.animals.find((a) => a.species === 'giraffe');
  sick.health = 0.3;
  const fence = b.park.build.findIndex((c) => c === B.FENCE || c === 5 || c === 6);
  b.park.wear[fence] = 0.9;
  const money = b.park.money;
  let filled = false;
  simWorld(b, 200, 0, 0.2, () => { if (hay.fill > 0.9) filled = true; });
  assert.ok(filled, 'the hay was filled');
  assert.ok(sick.health > 0.5, `health ${sick.health}`);
  assert.ok(b.park.wear[fence] < WEAR.fix, `wear ${b.park.wear[fence]}`);
  assert.ok(b.econ.season.feed <= -FEEDER.refillCost.hay);
  assert.ok(b.park.money < money + 1e6);
  assert.ok(b.crew.list.every((p) => p.done >= 1), JSON.stringify(b.crew.list.map((p) => [p.kind, p.done])));
});

test('fences wear; a worn fence stresses the animals until it is mended', () => {
  const w = world(5), reg = habitatRegion(w.park);
  Z.sync(w.park, w.zoo);
  const h = w.zoo.hab.get(reg);
  assert.ok(Z.fenceOk(h, 'zebra'));
  w.park.wear[h.fenceTiles[0]] = WEAR.worn + 0.05;
  w.zoo.dirty = true; Z.sync(w.park, w.zoo);
  assert.equal(Z.fenceOk(w.zoo.hab.get(reg), 'zebra'), false);
  assert.match(Z.advice(w.park, w.zoo, w.zoo.animals[0], skyAt(10, 1)), /worn/);
  assert.ok(Z.mend(w.park, h.fenceTiles[0], 0) >= 1);
  w.zoo.dirty = true; Z.sync(w.park, w.zoo);
  assert.ok(Z.fenceOk(w.zoo.hab.get(reg), 'zebra'));
  // wear builds up on its own over days
  simWorld(w, DAY_SECONDS * 2, 0, 0.5);
  assert.ok(Math.max(...h.fenceTiles.map((i) => w.park.wear[i])) > 0);
});

test('the books: bills at closing, loans within limits, the season closes', () => {
  const park = G.makePark(1), zoo = Z.makeZoo(2), crew = St.makeCrew(3), econ = E.makeEcon();
  Z.startHerd(park, zoo, habitatRegion(park), 6);
  St.hire(crew, park, 'keeper'); St.hire(crew, park, 'vet');
  const m0 = park.money;
  const c = E.dailyCosts(park, zoo, crew, econ);
  assert.equal(c.wages, STAFF.keeper.wage + STAFF.vet.wage);
  assert.ok(c.care > 0 && c.upkeep > 0);
  E.stepEcon(park, zoo, crew, econ, skyAt(DAY_SECONDS * 0.4, 1)); // the day starts at 0.3
  assert.equal(park.money, m0);
  E.stepEcon(park, zoo, crew, econ, skyAt(DAY_SECONDS * 0.55, 1)); // after closing
  assert.equal(park.money, m0 - c.wages - c.care - c.upkeep);
  E.stepEcon(park, zoo, crew, econ, skyAt(DAY_SECONDS * 0.6, 1)); // paid once a day
  assert.equal(park.money, m0 - c.wages - c.care - c.upkeep);
  for (let k = 0; k < ECON.loan.max; k++) assert.ok(E.takeLoan(econ, park).ok);
  assert.equal(E.takeLoan(econ, park).ok, false);
  assert.ok(E.interestOf(econ) > 0);
  assert.ok(E.repayLoan(econ, park).ok);
  assert.equal(econ.loans, ECON.loan.max - 1);
  // a season of days later, the season's books close
  const out = E.stepEcon(park, zoo, crew, econ, skyAt(DAY_SECONDS * 12.4, 1));
  assert.ok(out.season, 'the season closed');
  assert.equal(econ.seasons.length, 1);
  assert.equal(econ.season.wages, 0);
});

test('reviews set the stars, and caring for the animals lifts them', () => {
  const e = E.makeEcon();
  for (let k = 0; k < ECON.reviews; k++) E.review(e, 5, k < 3 ? 'Lovely' : '', 'Sam');
  assert.equal(E.stars(e), 5);
  assert.equal(e.log.length, 3);
  for (let k = 0; k < ECON.reviews; k++) E.review(e, 2);
  assert.equal(E.stars(e), 2);
  e.rep = 0.5;
  assert.equal(E.stars(e), 2.5);
  assert.ok(E.fairTicket(e) > E.fairTicket({ ...e, rep: -0.5 }));
});

test('save v3 round-trips the books and staff; a v2 save migrates', () => {
  const b = makeSandbox(2);
  simWorld(b, DAY_SECONDS * 0.5);
  const mem = new Map(), storage = { getItem: (k) => mem.get(k) ?? null, setItem: (k, v) => mem.set(k, v) };
  S.store(storage, { park: G.parkToSave(b.park), animals: Z.zooToSave(b.zoo), time: 75, econ: E.econToSave(b.econ), staff: St.crewToSave(b.crew), mode: 'sandbox' });
  const s = S.load(storage);
  assert.equal(s.v, 3); assert.equal(s.mode, 'sandbox');
  const e2 = E.econFromSave(s.econ);
  assert.equal(e2.visitorsToday, b.econ.visitorsToday);
  assert.equal(e2.day.tickets, Math.round(b.econ.day.tickets));
  const p2 = G.parkFromSave(s.park);
  const c2 = St.crewFromSave(s.staff, p2);
  assert.deepEqual(c2.list.map((p) => [p.kind, p.name]), b.crew.list.map((p) => [p.kind, p.name]));
  assert.equal(p2.money, Math.round(b.park.money));
  // junk in the books is clamped
  const j = E.econFromSave({ ticket: 1e9, prices: { snack: -4 }, loans: 99, reviews: ['x', 9] });
  assert.equal(j.ticket, 40); assert.equal(j.prices.snack, 1); assert.equal(j.loans, ECON.loan.max); assert.ok(j.reviews.length);
  // a v2 (phase 2) save opens with fresh books and no staff
  mem.set(S.SAVE_KEY, JSON.stringify({ v: 2, park: { seed: 7, money: 1234, builds: [], objects: [] }, animals: [], time: 30 }));
  const old = S.load(storage);
  assert.equal(old.v, 3); assert.equal(old.econ, null); assert.deepEqual(old.staff, []); assert.equal(old.mode, 'park');
  const op = G.parkFromSave(old.park);
  assert.equal(op.money, 1234);
  assert.ok(G.lodgeOf(op), 'an old park gets its lodge');
});
