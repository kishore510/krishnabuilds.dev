// Safari Rescue (the sanctuary rebuild in games/safari-rescue/next/): the
// park grid and placement rules, habitats, undo, the zebra herd's
// behaviour, the camera and the save.
import test from 'node:test';
import assert from 'node:assert/strict';
import * as G from '../games/safari-rescue/next/js/grid.js';
import * as H from '../games/safari-rescue/next/js/herd.js';
import * as C from '../games/safari-rescue/next/js/camera.js';
import * as S from '../games/safari-rescue/next/js/save.js';
import { TILE, T, B, SC, TOOLS, START_MONEY, ZEBRA } from '../games/safari-rescue/next/js/data.js';

const habitatRegion = (park) => park.regions.id[G.idx(park, G.START.habitat.x0 + 3, G.START.habitat.y1 - 3)];
const tilesOf = (park, herd) => herd.animals.map((a) => { const t = G.tileOf(a.x, a.y); return G.idx(park, t.x, t.y); });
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
  const park = G.makePark(1), herd = H.makeHerd(park, habitatRegion(park), 4);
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

test('zebras stay inside their habitat, drink when thirsty and graze when hungry', () => {
  const park = G.makePark(1), reg = habitatRegion(park), herd = H.makeHerd(park, reg, 9);
  assert.equal(herd.animals.length, 6);
  assert.ok(herd.animals.some((a) => a.foal));
  let drank = 0, grazed = 0;
  for (let k = 0; k < 60 * 600; k++) { // ten minutes at 60 steps a second
    H.stepHerd(park, herd, 1 / 60);
    for (const a of herd.animals) {
      const t = G.tileOf(a.x, a.y);
      assert.equal(park.regions.id[G.idx(park, t.x, t.y)], reg, `${a.name} left the habitat`);
      if (a.state === 'drink') drank++;
      if (a.state === 'graze') grazed++;
    }
  }
  assert.ok(drank > 0 && grazed > 0);
  for (const a of herd.animals) { assert.ok(a.thirst > 0.15, `${a.name} thirst ${a.thirst}`); assert.ok(a.hunger > 0.15, `${a.name} hunger ${a.hunger}`); }
});

test('the herd bolts together when startled, then settles', () => {
  const park = G.makePark(1), herd = H.makeHerd(park, habitatRegion(park), 2);
  for (let k = 0; k < 120; k++) H.stepHerd(park, herd, 1 / 60);
  const c = herd.animals.reduce((s, a) => ({ x: s.x + a.x / 6, y: s.y + a.y / 6 }), { x: 0, y: 0 });
  assert.ok(H.startle(park, herd, c.x, c.y));
  let maxRun = 0;
  for (let k = 0; k < 90; k++) { H.stepHerd(park, herd, 1 / 60); maxRun = Math.max(maxRun, herd.animals.filter((a) => a.state === 'run').length); }
  assert.ok(maxRun >= 4, `only ${maxRun} ran`);
  assert.ok(Math.max(...herd.animals.map((a) => a.speed)) > ZEBRA.walk * 2);
  for (let k = 0; k < 60 * 20; k++) H.stepHerd(park, herd, 1 / 60);
  assert.equal(herd.animals.filter((a) => a.state === 'run').length, 0);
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
  const herd = H.makeHerd(park, habitatRegion(park), 1);
  const mem = new Map(), storage = { getItem: (k) => mem.get(k) ?? null, setItem: (k, v) => mem.set(k, v) };
  S.store(storage, { park: G.parkToSave(park), herd: H.herdToSave(herd), time: 12, cam: { x: 1, y: 2, z: 1 }, settings: { calm: true } });
  const s = S.load(storage);
  assert.equal(s.v, S.SAVE_VERSION);
  const p2 = G.parkFromSave(s.park);
  assert.deepEqual(p2.build, park.build);
  assert.equal(p2.money, park.money);
  const h2 = H.herdFromSave(p2, s.herd);
  assert.deepEqual(h2.animals.map((a) => a.name), herd.animals.map((a) => a.name));
  assert.equal(s.settings.calm, true);
  // an old save with no version migrates; junk is refused
  mem.set(S.SAVE_KEY, JSON.stringify({ park: { seed: 7, money: 5, builds: [] } }));
  assert.equal(S.load(storage).park.money, 5);
  mem.set(S.SAVE_KEY, '{nope'); assert.equal(S.load(storage), null);
  mem.set(S.SAVE_KEY, JSON.stringify({ v: 99, park: { seed: 1, builds: [] } })); assert.equal(S.load(storage), null);
});
