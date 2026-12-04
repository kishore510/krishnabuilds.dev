// Safari Rescue (the sanctuary sim in games/safari-rescue/): the park grid
// and placement rules, habitats, undo, the animals' needs and behaviour, the
// sky, the camera, the save, the care bot's runs, visitors, staff and money,
// and rescues: calls, the three missions (played by the autopilot), the vet
// hut, release and the story book.
import test from 'node:test';
import assert from 'node:assert/strict';
import * as G from '../games/safari-rescue/js/grid.js';
import * as Z from '../games/safari-rescue/js/animals.js';
import { skyAt, clock } from '../games/safari-rescue/js/sky.js';
import { run as botRun } from './safari-rescue-bot.mjs';
import * as C from '../games/safari-rescue/js/camera.js';
import * as S from '../games/safari-rescue/js/save.js';
import { TILE, T, B, SC, TOOLS, START_MONEY, SPECIES, SPECIES_ORDER, NEEDS, DAY_SECONDS, MAX_ANIMALS } from '../games/safari-rescue/js/data.js';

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
  park.scen[G.idx(park, x + 1, y + 1)] = park.scen[G.idx(park, x + 2, y + 1)] = 0; // room for the trough later (the woods add bushes)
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
import * as V from '../games/safari-rescue/js/visitors.js';
import * as St from '../games/safari-rescue/js/staff.js';
import * as E from '../games/safari-rescue/js/economy.js';
import { trailNet } from '../games/safari-rescue/js/trails.js';
import { makeSandbox, besideTrail } from '../games/safari-rescue/js/sandbox.js';
import { runPark } from './safari-rescue-bot.mjs';
import { WEAR, ECON, STAFF, HOURS, FEEDER } from '../games/safari-rescue/js/data.js';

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

test('the save round-trips the books and staff; a v2 save migrates', () => {
  const b = makeSandbox(2);
  simWorld(b, DAY_SECONDS * 0.5);
  const mem = new Map(), storage = { getItem: (k) => mem.get(k) ?? null, setItem: (k, v) => mem.set(k, v) };
  S.store(storage, { park: G.parkToSave(b.park), animals: Z.zooToSave(b.zoo), time: 75, econ: E.econToSave(b.econ), staff: St.crewToSave(b.crew), mode: 'sandbox' });
  const s = S.load(storage);
  assert.equal(s.v, S.SAVE_VERSION); assert.equal(s.mode, 'sandbox');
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
  assert.equal(old.v, S.SAVE_VERSION); assert.equal(old.rescue, null); assert.equal(old.econ, null); assert.deepEqual(old.staff, []); assert.equal(old.mode, 'park');
  const op = G.parkFromSave(old.park);
  assert.equal(op.money, 1234);
  assert.ok(G.lodgeOf(op), 'an old park gets its lodge');
});

// ---------- rescues (phase 4) ----------
import * as RS from '../games/safari-rescue/js/rescues.js';
import * as M from '../games/safari-rescue/js/mission.js';
import { autopilot, idle } from './safari-rescue-pilot.mjs';
import { RESCUE, MISSIONS, STORY_CALLS } from '../games/safari-rescue/js/data.js';

// run the park's rescue clock until a call comes in (or give up)
function waitCall(R, park, zoo, crew, econ, from = 0, days = 4) {
  for (let t = from; t < from + days * DAY_SECONDS; t += 1) { RS.stepRescue(R, park, zoo, crew, econ, 1, t); if (R.call) return t; }
  return -1;
}
function playMission(call, pilot, max = 200) {
  const m = M.makeMission(call);
  for (let k = 0; k < max * 60 && !m.done; k++) M.stepMission(m, pilot(m), 1 / 60);
  return m;
}
const anyCall = (type, seed, extra = {}) => ({ id: 1, type, species: MISSIONS[type].species[0], place: 'Test Flats', far: false, text: '', cost: 200, seed, ...extra });

test('rescue buildings must touch a trail; the sandbox has both', () => {
  const park = G.makePark(3);
  const far = freeTile(park);
  assert.equal(G.canPlace(park, 'vet', far.x, far.y + 3).ok, false);
  const b = makeSandbox(3);
  assert.ok(RS.vetHut(b.park), 'a vet hut'); assert.ok(RS.rangerPost(b.park), 'a ranger post');
  const net = trailNet(b.park);
  assert.ok(net.access.get(RS.vetHut(b.park).id), 'the vet hut is reached from the trail');
});

test('the first calls come on day 1 in open hours, in story order, and wait', () => {
  const b = makeSandbox(4), R = RS.makeRescue(5, 0);
  const t = waitCall(R, b.park, b.zoo, b.crew, b.econ);
  assert.ok(t >= 0, 'a call came');
  const sky = skyAt(t, 1);
  assert.equal(sky.day, 1);
  assert.ok(sky.tod >= RESCUE.hours[0] && sky.tod <= RESCUE.hours[1]);
  assert.equal(R.call.type, STORY_CALLS[0].type); assert.equal(R.call.species, STORY_CALLS[0].species);
  assert.equal(R.events[0].kind, 'call');
  // a story call does not expire
  RS.stepRescue(R, b.park, b.zoo, b.crew, b.econ, 1, t + DAY_SECONDS * 3);
  assert.ok(R.call, 'the story call is still waiting');
});

test('a call needs a vet hut, a far one a ranger post; accepting pays for it; random calls expire', () => {
  const { park, zoo } = startPark(6), econ = E.makeEcon(), R = RS.makeRescue(6, 0);
  waitCall(R, park, zoo, null, econ);
  assert.equal(RS.blocked(R, park, zoo, R.call), 'vet');
  assert.equal(RS.accept(R, park, zoo, econ), null);
  const b = makeSandbox(6), R2 = RS.makeRescue(6, 0);
  waitCall(R2, b.park, b.zoo, b.crew, b.econ);
  assert.equal(RS.blocked(R2, b.park, b.zoo, { ...R2.call, far: true }), '');
  b.park.objects.delete(RS.rangerPost(b.park).id);
  assert.equal(RS.blocked(R2, b.park, b.zoo, { ...R2.call, far: true }), 'ranger');
  const before = b.park.money, cost = R2.call.cost;
  const c = RS.accept(R2, b.park, b.zoo, b.econ);
  assert.ok(c && R2.active === c && !R2.call);
  assert.equal(b.park.money, before - cost);
  // past the story calls, a call left waiting goes to another team
  R2.active = null; R2.calls = STORY_CALLS.length; R2.next = 0;
  const t = waitCall(R2, b.park, b.zoo, b.crew, b.econ, DAY_SECONDS * 2);
  assert.ok(t > 0 && !R2.call.story);
  RS.stepRescue(R2, b.park, b.zoo, b.crew, b.econ, 1, t + RESCUE.expires * DAY_SECONDS + 1);
  assert.equal(R2.call, null);
  assert.ok(R2.events.some((e) => e.kind === 'expired'));
});

for (const type of ['fire', 'mud', 'track']) {
  test(`${type} mission: the autopilot wins it, doing nothing loses it`, () => {
    for (const seed of [11, 12, 13]) {
      const won = playMission(anyCall(type, seed), autopilot);
      assert.ok(won.done && won.out.ok, `autopilot ${type} seed ${seed}`);
      assert.ok(won.out.home.length >= 1 && won.out.line);
      assert.ok(won.t <= MISSIONS[type].limit);
      const lost = playMission(anyCall(type, seed), idle);
      assert.ok(lost.done && !lost.out.ok, `idle ${type} seed ${seed}`);
      assert.equal(lost.out.home.length, 0);
    }
  });
}

test('the jeep burns fuel, crawls on fumes, and stays out of the river and solids', () => {
  const m = M.makeMission(anyCall('fire', 3));
  const full = () => ({ x: 1, y: 0, act: false, press: false });
  for (let k = 0; k < 60 * 30; k++) M.stepMission(m, full(), 1 / 60);
  assert.ok(m.jeep.fuel < M.JEEP.fuel, 'fuel was used');
  assert.ok(m.jeep.x < M.riverX(m, m.jeep.y), 'not in the river');
  for (const s of m.solids) assert.ok(Math.hypot(m.jeep.x - s.x, m.jeep.y - s.y) >= s.r + M.JEEP.r - 1, 'not inside a solid');
  m.jeep.fuel = 0; m.done = false;
  const t = M.makeMission(anyCall('track', 3)); t.jeep.fuel = 0;
  for (let k = 0; k < 60 * 3; k++) M.stepMission(t, full(), 1 / 60);
  assert.ok(t.jeep.speed > 0 && t.jeep.speed <= M.JEEP.max * M.JEEP.fumes + 1, 'on fumes it still crawls');
  // giving up ends it with nothing
  const g = M.makeMission(anyCall('mud', 3)); M.abandon(g);
  assert.ok(g.done && !g.out.ok && g.out.abandoned);
});

test('a rescue brings patients to the vet hut, writes a page, books donations and fame', () => {
  const b = makeSandbox(7), R = RS.makeRescue(7, 0);
  waitCall(R, b.park, b.zoo, b.crew, b.econ);
  const call = RS.accept(R, b.park, b.zoo, b.econ);
  const m = playMission(call, autopilot);
  const money = b.park.money, st = E.stars(b.econ);
  const res = RS.finish(R, b.zoo, b.econ, b.park, m.out, 100);
  assert.ok(res.patients.length >= 1 && res.patients.length <= RS.homeSize(call));
  assert.equal(R.ward.length, res.patients.length);
  assert.ok(res.patients.every((a) => a.origin === 'rescue' && a.ward && a.ward.heal === 0));
  assert.equal(R.book.length, 1); assert.equal(R.book[0].status, 'ward'); assert.deepEqual(R.book[0].ids, res.patients.map((a) => a.id));
  assert.ok(res.donation >= RESCUE.donation[0] && b.park.money === money + res.donation);
  assert.ok(E.stars(b.econ) > st, 'the rescue lifts the rating');
  assert.equal(new Set([...b.zoo.animals, ...R.ward].map((a) => a.id)).size, b.zoo.animals.length + R.ward.length, 'ids are unique');
  // a failed mission brings nothing home
  const R2 = RS.makeRescue(8, 0); waitCall(R2, b.park, b.zoo, b.crew, b.econ); const c2 = RS.accept(R2, b.park, b.zoo, b.econ);
  const r2 = RS.finish(R2, b.zoo, b.econ, b.park, playMission(c2, idle).out, 100);
  assert.equal(r2.patients.length, 0); assert.equal(R2.book.length, 0);
});

test('patients recover, twice as fast with a vet on staff; then they move in or go free', () => {
  const b = makeSandbox(9), R = RS.makeRescue(9, 0);
  const out = { ok: true, call: anyCall('track', 1, { species: 'zebra' }), home: [{ species: 'zebra', calf: false }], line: 'x', quality: 1 };
  R.active = out.call;
  const [a] = RS.finish(R, b.zoo, b.econ, b.park, out, 0).patients;
  const noVet = { list: [] };
  for (let t = 0; t < DAY_SECONDS; t++) RS.stepRescue(R, b.park, b.zoo, noVet, b.econ, 1, 1e9);
  const slow = a.ward.heal;
  a.ward.heal = 0;
  for (let t = 0; t < DAY_SECONDS; t++) RS.stepRescue(R, b.park, b.zoo, b.crew, b.econ, 1, 1e9);
  assert.ok(Math.abs(a.ward.heal - slow * 2) < 0.02, 'a vet doubles the pace');
  assert.ok(RS.cannotRelease(a, R), 'still recovering');
  for (let t = 0; t < DAY_SECONDS * 4; t++) RS.stepRescue(R, b.park, b.zoo, b.crew, b.econ, 1, 1e9);
  assert.equal(a.ward.heal, 1);
  assert.ok(R.events.some((e) => e.kind === 'ready' && e.a === a));
  assert.equal(RS.cannotRelease(a, R), '');
  // into a habitat...
  const reg = habitatRegion(b.park), n = b.zoo.animals.length;
  RS.placePatient(R, b.zoo, b.park, a, reg, 10);
  assert.equal(b.zoo.animals.length, n + 1); assert.equal(a.region, reg); assert.equal(a.ward, undefined);
  assert.equal(RS.pageOf(R, a).status, 'home');
  // ...and from there back to the wild
  const fame = b.econ.fame;
  assert.ok(RS.release(R, b.zoo, b.econ, a, 3));
  assert.ok(!b.zoo.animals.includes(a)); assert.equal(RS.pageOf(R, a).status, 'released'); assert.equal(R.released, 1);
  assert.ok(b.econ.fame > fame);
});

test('orphan calves and rhinos cannot be released; a very sick animal is taken in', () => {
  const b = makeSandbox(10), R = RS.makeRescue(10, 0);
  const out = (type, species, calf) => ({ ok: true, call: anyCall(type, 1, { species }), home: [{ species, calf }], line: 'x', quality: 1 });
  R.active = out('mud', 'elephant', true).call;
  const [calf] = RS.finish(R, b.zoo, b.econ, b.park, out('mud', 'elephant', true), 0).patients;
  R.active = out('track', 'rhino', false).call;
  const [rhino] = RS.finish(R, b.zoo, b.econ, b.park, out('track', 'rhino', false), 0).patients;
  calf.ward.heal = 1; rhino.ward.heal = 1;
  assert.ok(calf.orphan);
  assert.match(RS.cannotRelease(calf, R), /orphan/);
  assert.match(RS.cannotRelease(rhino, R), /Rhinos/);
  assert.equal(RS.release(R, b.zoo, b.econ, rhino, 2), null);
  // a park animal at the end of its strength goes to the vet hut
  const sick = b.zoo.animals.find((x) => !x.calf);
  sick.health = 0.02;
  RS.stepRescue(R, b.park, b.zoo, b.crew, b.econ, 1, 1e9);
  assert.ok(R.ward.includes(sick) && !b.zoo.animals.includes(sick));
  assert.ok(R.events.some((e) => e.kind === 'admit'));
});

test('save v4 round-trips the rescue state; a waiting call survives a reload', () => {
  const b = makeSandbox(12), R = RS.makeRescue(12, 0);
  waitCall(R, b.park, b.zoo, b.crew, b.econ);
  const out = { ok: true, call: R.call, home: [{ species: 'warthog', calf: false }, { species: 'warthog', calf: true }], line: 'Herded', quality: 0.8 };
  R.active = R.call; R.call = null;
  RS.finish(R, b.zoo, b.econ, b.park, out, 50);
  R.call = { ...R.active || out.call, id: 9, story: false, expires: 900 };
  const saved = JSON.parse(JSON.stringify(RS.rescueToSave(R)));
  const zoo2 = Z.zooFromSave(Z.zooToSave(b.zoo), 1);
  const R2 = RS.rescueFromSave(saved, zoo2, 60);
  assert.deepEqual(R2.ward.map((a) => [a.id, a.name, a.calf, a.mum]), R.ward.map((a) => [a.id, a.name, a.calf, a.mum]));
  assert.deepEqual(R2.book, R.book);
  assert.equal(R2.call.place, R.call.place); assert.equal(R2.call.expires, 900);
  assert.equal(R2.saved, R.saved);
  assert.ok(zoo2.nextId > Math.max(...R2.ward.map((a) => a.id)), 'new animals will not reuse a patient id');
  // junk is dropped
  const R3 = RS.rescueFromSave({ seed: 'x', ward: [{ species: 'dragon' }, 5], book: [{ type: 'flood' }], call: { type: 'fire', species: 'zebra' } }, Z.makeZoo(1), 0);
  assert.equal(R3.ward.length, 0); assert.equal(R3.book.length, 0); assert.equal(R3.call, null);
  // a v3 save loads with no rescue state
  const mem = new Map(), storage = { getItem: (k) => mem.get(k) ?? null, setItem: (k, v) => mem.set(k, v) };
  mem.set(S.SAVE_KEY, JSON.stringify({ v: 3, park: G.parkToSave(b.park), animals: [], time: 30, econ: null, staff: [], mode: 'park' }));
  const s = S.load(storage);
  assert.equal(s.v, S.SAVE_VERSION); assert.equal(s.rescue, null);
});

// ---------- phase 5: land, seasons, the story, the daily call, hints ----------
import * as SE from '../games/safari-rescue/js/seasons.js';
import * as ST from '../games/safari-rescue/js/story.js';
import { nextHint, HINTS } from '../games/safari-rescue/js/tutor.js';
import { PLOTS, DAILY } from '../games/safari-rescue/js/data.js';

test('land: a new park owns only Kopje Springs; plots are bought; old parks own it all', () => {
  const park = G.makePark(2);
  assert.equal(park.land.size, Object.keys(PLOTS).length, 'a park from before land owns every plot');
  const across = freeTile(park, 46);
  G.startLand(park);
  assert.deepEqual([...park.land], ['home']);
  // across the river is someone else's
  assert.equal(G.plotId(park, across.x, across.y) === 'home', false);
  assert.equal(G.canPlace(park, 'fence', across.x, across.y, 1e9).why, 'Not your land yet');
  park.money = 100;
  assert.deepEqual(G.buyPlot(park, 'woods'), { ok: false, why: 'Not enough money' });
  park.money = 10000;
  assert.deepEqual(G.buyPlot(park, 'woods'), { ok: true, cost: PLOTS.woods.cost });
  assert.equal(park.money, 10000 - PLOTS.woods.cost);
  assert.equal(G.buyPlot(park, 'woods').ok, false, 'not twice');
  // the plot under each tile: west of the river is home, the woods north of the split, the hill south
  assert.equal(G.plotId(park, 5, 5), 'home');
  assert.equal(G.plotId(park, 55, 3), 'woods'); assert.equal(G.plotId(park, 55, park.h - 3), 'hill');
  // it saves
  const back = G.parkFromSave(JSON.parse(JSON.stringify(G.parkToSave(park))));
  assert.deepEqual([...back.land].sort(), ['home', 'woods']);
  const old = G.parkToSave(park); delete old.land;
  assert.equal(G.parkFromSave(JSON.parse(JSON.stringify(old))).land.size, Object.keys(PLOTS).length);
});

test('the drought dries the waterhole from its rim, and the rains fill it again', () => {
  const { park, zoo } = startPark(3);
  const reg = habitatRegion(park), drink = () => G.habitatInfo(park, reg).drink.length;
  const full = drink();
  assert.ok(full > 0);
  SE.applyDrought(park, zoo, 0.6);
  const low = drink();
  assert.ok(low < full && low > 0, `${low} of ${full} drinking spots left`);
  assert.ok(zoo.dirty);
  SE.applyDrought(park, zoo, 1);
  assert.equal(park.dried.reduce((a, b) => a + b, 0) > 0, true);
  SE.applyDrought(park, zoo, 0);
  assert.equal(drink(), full);
  // the sky: the first dry season's drought peaks at 1, the wet has none
  let peak = 0, wet = 0;
  for (let t = 0; t < DAY_SECONDS * 24; t += DAY_SECONDS / 4) { const s = skyAt(t, 1); if (s.season === 0) peak = Math.max(peak, s.drought); if (s.wet) wet = Math.max(wet, s.drought); }
  assert.ok(peak > 0.95, `peak ${peak}`); assert.equal(wet, 0);
});

test('the migration walks open ground from the north edge to the south, then is gone', () => {
  const park = G.makePark(4);
  const route = SE.migrationRoute(park);
  assert.ok(route, 'a way through');
  assert.ok(route[0].y < 0 && route[route.length - 1].y > park.h * TILE);
  for (const p of route.slice(1, -1)) {
    const t = G.tileOf(p.x, p.y), i = G.idx(park, t.x, t.y);
    assert.ok(!G.barrier(park, i) && park.regions.open[park.regions.id[i]], 'never through water, fences or a habitat');
  }
  // it keeps east of the river, away from the lodge
  assert.ok(route.slice(1, -1).every((p) => p.x / TILE > G.riverX(park, p.y / TILE)));
  const st = SE.makeSeasons(5), zoo = Z.makeZoo(1);
  const sky = { drought: 0, wet: true, rain: 0, season: 1, migration: true, tod: 0.4, day: 6 };
  let left = false;
  for (let k = 0; k < 60 * 400 && !left; k++) { SE.stepSeasons(st, park, zoo, sky, 1 / 30); left = st.events.some((e) => e.kind === 'herdGone'); }
  assert.ok(st.events.some((e) => e.kind === 'migration'));
  assert.ok(left, 'the herd passed through');
  assert.equal(st.wild.length, 0);
  // one wave a day
  SE.stepSeasons(st, park, zoo, sky, 1 / 30);
  assert.equal(st.wave, null);
  // the first rain is announced once a season
  const rain = { ...sky, migration: false, rain: 0.6, season: 3 };
  SE.stepSeasons(st, park, zoo, rain, 1 / 30); SE.stepSeasons(st, park, zoo, rain, 1 / 30);
  assert.equal(st.events.filter((e) => e.kind === 'rains').length, 1);
  assert.deepEqual(SE.seasonsFromSave(JSON.parse(JSON.stringify(SE.seasonsToSave(st))), 5).rainSeason, 3);
});

// a story park: the starting herd on home land, with the vet hut where the story needs it
function storyPark(seed = 21) {
  const park = G.makePark(seed), zoo = Z.makeZoo(seed + 1);
  G.startLand(park); park.money = 50000;
  Z.startHerd(park, zoo, habitatRegion(park), 6);
  return { park, zoo, crew: St.makeCrew(seed + 2), econ: E.makeEcon(), R: RS.makeRescue(seed + 3, 0), st: ST.makeStory() };
}
// step the story one sim second at a time until `until` holds
function storyFor(b, from, secs, until = () => false, sky) {
  for (let t = from; t < from + secs; t++) {
    ST.stepStory(b.st, { ...b, sky: sky || skyAt(t, b.park.seed) }, 1, t);
    if (until()) return t;
  }
  return -1;
}

test('chapter 1: goals tick off with their grants; the story calls come in order once the vet hut is up', () => {
  const b = storyPark();
  storyFor(b, 0, 3);
  assert.equal(b.st.events[0].kind, 'brief');
  assert.equal(b.R.storyMode, true); assert.equal(b.R.random, false, 'no random calls yet');
  assert.deepEqual(b.R.allow, ['zebra', 'warthog']);
  // no vet hut, no call
  assert.equal(storyFor(b, 3, DAY_SECONDS * 1.5, () => !!b.R.call), -1);
  const L = G.START.lodge;
  assert.ok(besideTrail(b.park, 'vet', L.x + 13, L.y));
  const money = b.park.money;
  const order = [];
  let t = DAY_SECONDS * 1.5;
  for (const id of ['redridge', 'thorn', 'kito']) {
    t = storyFor(b, t, DAY_SECONDS * 2, () => !!b.R.call);
    assert.ok(t >= 0, `the ${id} call came`);
    assert.equal(b.R.call.storyId, id); assert.equal(b.R.call.expires, Infinity);
    order.push(id);
    const call = RS.accept(b.R, b.park, b.zoo, b.econ);
    const m = playMission(call, autopilot);
    assert.ok(m.out.ok, `${id} won`);
    const res = RS.finish(b.R, b.zoo, b.econ, b.park, m.out, t);
    if (id === 'kito') assert.equal(res.patients[0].name, 'Tembo');
    t = storyFor(b, t + 1, 5, () => b.st.done[id]);
    assert.ok(t >= 0, `${id} ticked off`);
    if (id === 'redridge') { storyFor(b, t + 1, 1); assert.equal(b.R.random, true, 'random calls open up after the first story rescue'); }
  }
  storyFor(b, t + 1, 1); t += 1;
  assert.ok(b.R.allow.includes('elephant'));
  assert.ok(b.st.done.vet && !b.st.done.trough && !b.st.done.visitors && !b.st.done.rains);
  assert.ok(b.park.money > money - 5000);
  // the rest
  b.econ.visitorsTotal = 25;
  for (const [x, y] of [[8, 16], [12, 16]]) G.place(b.park, 'trough', [{ x, y }]);
  storyFor(b, t + 1, 3);
  assert.ok(b.st.done.trough && b.st.done.visitors);
  const wet = { ...skyAt(t, 1), wet: true };
  storyFor(b, t + 5, 3, () => false, wet);
  assert.ok(b.st.done.rains);
  const goals = b.st.events.filter((e) => e.kind === 'goal');
  assert.equal(goals.length, ST.CHAPTERS[0].goals.length);
  assert.equal(goals.reduce((s, e) => s + e.grant, 0), 400 + 300 + 500 + 500);
  assert.equal(b.econ.season.grants, 1700, 'grants are booked in the accounts');
  assert.ok(b.st.events.some((e) => e.kind === 'end' && e.ch === 0));
  // the end waits to be read; then chapter 2
  assert.equal(b.st.ended, 0);
  ST.nextChapter(b.st, null);
  assert.equal(b.st.ch, 1);
  storyFor(b, t + 10, 2, () => false, wet);
  assert.ok(b.st.events.some((e) => e.kind === 'brief' && e.ch === 1));
});

test('a story call that fails is offered again later; declining keeps it', () => {
  const b = storyPark(22);
  const L = G.START.lodge;
  besideTrail(b.park, 'vet', L.x + 13, L.y);
  let t = storyFor(b, 0, DAY_SECONDS * 2, () => !!b.R.call);
  assert.equal(b.R.call.storyId, 'redridge');
  RS.decline(b.R, t);
  assert.ok(b.R.call, 'declining a story call keeps it on the radio');
  const call = RS.accept(b.R, b.park, b.zoo, b.econ);
  RS.finish(b.R, b.zoo, b.econ, b.park, playMission(call, idle).out, t);
  t = storyFor(b, t + 1, 5, () => b.st.events.some((e) => e.kind === 'retry'));
  assert.ok(t >= 0, 'a retry is announced');
  assert.equal(b.R.call, null);
  const back = storyFor(b, t + 1, DAY_SECONDS * 2, () => !!b.R.call);
  assert.ok(back - t >= DAY_SECONDS * 0.4 - 2, 'not straight away');
  assert.equal(b.R.call.storyId, 'redridge');
});

test('chapter 2: the ranger finds snares; clearing them all is a goal; the story saves', () => {
  const b = storyPark(23);
  b.st.ch = 1; b.st.briefed = 1;
  const L = G.START.lodge;
  besideTrail(b.park, 'ranger', L.x + 18, L.y - 3);
  storyFor(b, 0, 3);
  assert.ok(!b.st.done.ranger, 'a post alone is not enough');
  St.hire(b.crew, b.park, 'ranger');
  storyFor(b, 3, 3);
  assert.ok(b.st.done.ranger);
  assert.equal(b.st.snares.length, 3);
  assert.ok(b.st.events.some((e) => e.kind === 'snares'));
  for (const s of b.st.snares) { const i = G.idx(b.park, s.x, s.y); assert.ok(b.park.regions.open[b.park.regions.id[i]] && !G.barrier(b.park, i)); }
  ST.clearSnare(b.st, 0); ST.clearSnare(b.st, 1);
  assert.equal(ST.clearSnare(b.st, 0), false, 'once');
  storyFor(b, 6, 3);
  assert.ok(!b.st.done.snares);
  ST.clearSnare(b.st, 2);
  storyFor(b, 9, 3);
  assert.ok(b.st.done.snares);
  // the woods
  assert.ok(!b.R.allow.includes('giraffe'));
  G.buyPlot(b.park, 'woods');
  storyFor(b, 12, 3);
  assert.ok(b.st.done.woods && b.R.allow.includes('giraffe'));
  // save and back
  b.st.choice = 'no';
  const back = ST.storyFromSave(JSON.parse(JSON.stringify(ST.storyToSave(b.st))));
  assert.equal(back.ch, 1); assert.deepEqual(Object.keys(back.done).sort(), Object.keys(b.st.done).sort());
  assert.deepEqual(back.snares.map((s) => s.cleared), [true, true, true]); assert.equal(back.choice, 'no');
  // junk is dropped
  const junk = ST.storyFromSave({ ch: 99, done: ['nope', 'vet'], snares: [[1, 2, 1], 'x'], choice: 'maybe' });
  assert.equal(junk.ch, ST.CHAPTERS.length); assert.deepEqual(Object.keys(junk.done), ['vet']); assert.equal(junk.snares.length, 1); assert.equal(junk.choice, null);
});

test('an older park catches up: what it has already done is ticked off quietly', () => {
  const b = makeSandbox(24), R = RS.makeRescue(24, 0);
  b.econ.visitorsTotal = 40;
  const st = ST.catchUp(ST.makeStory(), { ...b, R, sky: skyAt(0, 1) });
  assert.ok(st.done.vet && st.done.trough && st.done.visitors);
  assert.equal(st.ch, 0, 'the story rescues are still to come');
  assert.equal(st.events.length, 0, 'quietly');
});

test('the daily call: the same for everyone on a date, its kind from the weekday; a streak', () => {
  const a = RS.dailyCall('2026-12-04', null), b = RS.dailyCall('2026-12-04', null);
  assert.deepEqual(a, b);
  assert.equal(a.daily, '2026-12-04');
  assert.equal(a.type, DAILY.types[5]); // a Friday
  // only species the story has opened up
  for (const day of ['2026-12-01', '2026-12-02', '2026-12-03', '2026-12-04']) assert.ok(['zebra', 'warthog'].includes(RS.dailyCall(day, ['zebra', 'warthog']).species));
  assert.notDeepEqual(RS.dailyCall('2026-12-05', null), a);
  const d = { last: '', streak: 0, best: 0 };
  RS.dailyDone(d, '2026-12-04'); assert.equal(d.streak, 1);
  RS.dailyDone(d, '2026-12-04'); assert.equal(d.streak, 1, 'once a day');
  RS.dailyDone(d, '2026-12-05'); assert.equal(d.streak, 2);
  RS.dailyDone(d, '2026-12-08'); assert.equal(d.streak, 1); assert.equal(d.best, 2);
  // a daily call waits all day, through a decline
  const R = RS.makeRescue(1, 0);
  RS.offerCall(R, a, 0); RS.decline(R, 0);
  assert.ok(R.call && R.call.daily && R.call.expires === Infinity);
});

test('hints come one at a time, each when it is wanted, and go once done', () => {
  const b = storyPark(25), did = {}, seen = {};
  const ctx = () => ({ ...b, sky: skyAt(0, 1), story: b.st, ui: { did } });
  assert.equal(nextHint(seen, ctx()).id, 'look');
  did.animal = true;
  assert.equal(nextHint(seen, ctx()).id, 'trough');
  assert.ok(seen.look);
  for (const [x, y] of [[8, 16], [12, 16]]) G.place(b.park, 'trough', [{ x, y }]);
  assert.equal(nextHint(seen, ctx()).id, 'speed');
  seen.speed = 1; // put away
  assert.equal(nextHint(seen, ctx()).id, 'vet', 'the ticket hint waits for visitors');
  b.econ.visitorsTotal = 5;
  assert.equal(nextHint(seen, ctx()).id, 'ticket');
  assert.ok(HINTS.every((h) => h.text && h.who));
});

test('save v5: a v4 save loads with no story, seasons or daily, and owns all its land', () => {
  const b = makeSandbox(26);
  const mem = new Map(), storage = { getItem: (k) => mem.get(k) ?? null, setItem: (k, v) => mem.set(k, v) };
  const park = G.parkToSave(b.park); delete park.land;
  mem.set(S.SAVE_KEY, JSON.stringify({ v: 4, park, animals: [], time: 30, econ: null, staff: [], mode: 'park', rescue: null }));
  const s = S.load(storage);
  assert.equal(s.v, 5); assert.equal(s.story, null); assert.equal(s.seasons, null); assert.equal(s.daily, null);
  assert.equal(G.parkFromSave(s.park).land.size, Object.keys(PLOTS).length);
});

test('Clear land: bushes, trees and boulders come off over a dragged area, at a price, and stay off', () => {
  const park = G.makePark(7); park.money = 5000;
  // a patch of the home plot with some scenery on it
  let at = null;
  for (let y = 2; y < park.h - 12 && !at; y++) for (let x = 2; x < 30 && !at; x++) {
    const cells = G.areaCells({ x, y }, { x: x + 5, y: y + 5 });
    if (cells.filter((c) => park.scen[G.idx(park, c.x, c.y)] && !park.build[G.idx(park, c.x, c.y)]).length >= 3) at = { x, y };
  }
  assert.ok(at, 'scenery to clear');
  const cells = G.areaCells(at, { x: at.x + 5, y: at.y + 5 });
  assert.equal(cells.length, 36);
  assert.equal(G.areaCells({ x: 0, y: 0 }, { x: 40, y: 40 }).length, 12 * 12, 'an area is capped');
  const wild = cells.filter((c) => park.scen[G.idx(park, c.x, c.y)] && !park.build[G.idx(park, c.x, c.y)]);
  const cost = wild.reduce((s, c) => s + G.clearCost(park, c.x, c.y), 0);
  const p = G.plan(park, 'clear', cells);
  assert.equal(p.count, wild.length); assert.equal(p.cost, cost);
  const before = park.scen.slice();
  const r = G.place(park, 'clear', cells);
  assert.equal(r.placed.length, wild.length); assert.equal(park.money, 5000 - cost);
  for (const c of wild) assert.equal(park.scen[G.idx(park, c.x, c.y)], SC.NONE);
  // now a fence goes where a bush was
  assert.ok(G.canPlace(park, 'fence', wild[0].x, wild[0].y).ok);
  // it stays cleared through a save
  const back = G.parkFromSave(JSON.parse(JSON.stringify(G.parkToSave(park))));
  for (const c of wild) assert.equal(back.scen[G.idx(back, c.x, c.y)], SC.NONE);
  // and undo puts it all back, with the money
  G.undo(park);
  assert.deepEqual(park.scen, before); assert.equal(park.money, 5000); assert.equal(park.cleared.size, 0);
  // not on land you don't own, and not with nothing there
  G.startLand(park);
  const east = [];
  for (let y = 2; y < park.h - 2 && !east.length; y++) for (let x = 50; x < park.w - 2; x++) if (park.scen[G.idx(park, x, y)] && !park.build[G.idx(park, x, y)]) { east.push({ x, y }); break; }
  assert.equal(G.canPlace(park, 'clear', east[0].x, east[0].y).why, 'Not your land yet');
  assert.equal(G.canPlace(park, 'clear', G.START.lodge.x + 20, G.START.lodge.y + 20).ok && G.clearCost(park, G.START.lodge.x + 20, G.START.lodge.y + 20) === 0, false);
});

// ---------- phase 6: the season bot ----------
import { runSeasons } from './safari-rescue-seasons.mjs';
const lastNet = (r, n = 5) => r.log.slice(-n).reduce((s, d) => s + d.net, 0) / n;

test('a whole story park, well run, thrives: chapter 1 by the rains, 4 stars, money in hand, story calls spaced out', () => {
  const r = runSeasons({ days: 24, seed: 1, style: 'good' });
  assert.ok(r.ch >= 1, `chapter 1 done (at ${r.ch})`);
  assert.ok(r.goals.kito <= 12, 'Tembo before the rains');
  assert.ok(r.stars >= 3.8, `stars ${r.stars}`);
  assert.ok(r.minMoney > 0 && r.log.every((d) => d.loans === 0), 'never broke, no loans');
  assert.ok(r.money > 8000, `money ${r.money}`);
  assert.ok(lastNet(r) > 300, `day net ${lastNet(r)}`);
  assert.ok(r.log.every((d) => d.sick === 0), 'no sick animals');
  // story calls come at least a day apart
  const story = r.missions.filter((m) => m.story).map((m) => m.day);
  for (let k = 1; k < story.length; k++) assert.ok(story[k] > story[k - 1], `story calls on days ${story}`);
});

test('a careless park struggles (low stars, losing money, the story stalls) and recovers once it is run well', () => {
  const bad = runSeasons({ days: 24, seed: 2, style: 'careless' });
  assert.ok(bad.stars < 3, `stars ${bad.stars}`);
  assert.ok(lastNet(bad) < 0, `day net ${lastNet(bad)}`);
  assert.equal(bad.ch, 0, 'stuck in chapter 1');
  const back = runSeasons({ days: 24, seed: 2, style: 'careless', switchAt: 13 });
  assert.ok(back.stars >= 3.8, `stars after turning it round ${back.stars}`);
  assert.ok(back.ch >= 1, 'the story moves on');
  assert.ok(back.log.slice(-6).filter((d) => d.net > 0).length >= 4, 'making money again');
});
