// Lane Racer's rules (games/lane-racer/js/trip.js): the atlas and data
// tables, steering, slicks, the slipstream, near misses and the style chain,
// dents, fuel and cans, towns, fairness (a way through always exists and
// the brake answers anything that moves), and bots that drive whole trips
// (a careful one reaches the sea on most routes, a sloppy one on under half).
import test from 'node:test';
import assert from 'node:assert/strict';
import * as T from '../games/lane-racer/js/trip.js';
import { STEP, TOWNS, ROADS, REGIONS, CARS, HINTS, KINDS, FUEL, DRAFT, SLICK, CAR, TIERS, roadsFrom, townById, tierOf, SPAWN_D } from '../games/lane-racer/js/data.js';
import { drive, allRoutes, makeBot } from './lane-racer-bot.mjs';

const run = (trip, sec, fn) => { for (let i = 0; i < sec / STEP; i++) { if (fn && fn(trip)) break; T.step(trip); } };
// a leg with nothing on the road, so a test can place what it needs
function quiet(roadId = 'r1', car = 'pip') {
  const trip = T.newTrip({ car, seed: 3 });
  const road = ROADS.find((r) => r.id === roadId);
  trip.town = road.from;
  T.startLeg(trip, roadId);
  const leg = trip.leg;
  leg.items = []; leg.nextRow = leg.nextCan = leg.nextWorks = 1e12; leg.speed = leg.vMax;
  trip.events.length = 0;
  return trip;
}
function put(trip, it) { const leg = trip.leg; it.id = ++leg.uid; it.half ??= KINDS[it.k].half; it.w ??= KINDS[it.k].w; it.x ??= T.laneX(leg, it.lane); it.v ??= 0; leg.items.push(it); return it; }
const events = (trip, type) => trip.events.filter((e) => e.type === type);

test('the same seed and driver play the same', () => {
  const a = drive('decent', 7), b = drive('decent', 7);
  assert.equal(a.score, b.score); assert.deepEqual(a.route, b.route); assert.equal(a.stats.near, b.stats.near); assert.equal(a.reason, b.reason);
});

test('the atlas: every town has two roads on, the last towns one to the sea, and every route is five legs to the sea', () => {
  assert.equal(TOWNS.length, 10); assert.equal(ROADS.length, 16);
  for (const list of [TOWNS, ROADS, CARS]) assert.equal(new Set(list.map((x) => x.id)).size, list.length, 'ids unique');
  for (const t of TOWNS) assert.equal(roadsFrom(t.id).length, t.end ? 0 : t.layer === 4 ? 1 : 2, t.id);
  for (const r of ROADS) { assert.ok(REGIONS[r.region], r.id); assert.equal(townById[r.to].layer, townById[r.from].layer + 1, r.id); }
  const routes = allRoutes();
  assert.equal(routes.length, 16);
  for (const r of routes) assert.equal(r.length, 5);
  // every region is on at least two roads, and the later the road, the higher the tier
  for (const id of Object.keys(REGIONS)) assert.ok(ROADS.filter((r) => r.region === id).length >= 2, id);
  for (const r of ROADS) assert.equal(tierOf(r), townById[r.from].layer);
  for (let i = 1; i < CARS.length; i++) assert.ok(CARS[i].need > CARS[i - 1].need, 'cars open in order');
  assert.equal(CARS[CARS.length - 1].need, TOWNS.filter((t) => !t.home).length, 'the last car takes every postcard');
  for (const k of ['steer', 'fuel', 'fuelLow', 'slick', 'skid', 'draft', 'sling', 'near', 'merge', 'works', 'bump', 'night', 'town']) assert.ok(HINTS[k], k);
  for (let i = 1; i < TIERS.length; i++) assert.ok(TIERS[i].vMax > TIERS[i - 1].vMax);
});

test('a leg can only start on a road out of the town you are in', () => {
  const trip = T.newTrip({ seed: 1 });
  assert.equal(T.startLeg(trip, 'r3'), false);
  assert.equal(T.startLeg(trip, 'r1'), true);
  assert.equal(trip.leg.n, 3); assert.equal(trip.leg.lane, 1);
  assert.deepEqual(T.choices(trip).map((r) => r.id), ['r1', 'r2']);
});

test('tapping changes lane one at a time, stops at the edges, and is locked in a skid', () => {
  const trip = quiet(), leg = trip.leg;
  assert.ok(T.steer(trip, -1)); assert.equal(leg.lane, 0);
  assert.equal(T.steer(trip, -1), false); assert.equal(leg.lane, 0);
  run(trip, 0.3); assert.equal(leg.x, T.laneX(leg, 0));
  leg.skid = 0.5; assert.equal(T.steer(trip, 1), false);
  const motor = quiet('r5'); assert.equal(motor.leg.n, 4); assert.equal(motor.leg.lane, 2);
});

test('a slick skids you above the safe speed and is harmless below it', () => {
  const fast = quiet();
  put(fast, { k: 'slick', lane: 1, d: 80, skin: 'oil' });
  run(fast, 1, (t) => events(t, 'skid').length);
  assert.equal(events(fast, 'skid').length, 1); assert.ok(fast.leg.skid > 0);
  const slow = quiet();
  put(slow, { k: 'slick', lane: 1, d: 260, skin: 'ice' });
  T.setBrake(slow, true);
  run(slow, 2, (t) => events(t, 'slickSafe').length);
  assert.ok(slow.leg.speed <= T.safeSpeed(slow.leg));
  assert.equal(events(slow, 'slickSafe').length, 1); assert.equal(events(slow, 'skid').length, 0);
});

test('the slipstream fills behind a car, and pulling out once it is full slingshots you', () => {
  const trip = quiet(), leg = trip.leg;
  const car = put(trip, { k: 'car', lane: 1, d: CAR.half + KINDS.car.half + 60, v: leg.vMax });
  run(trip, 0.2); assert.ok(leg.drafting); assert.ok(leg.draft > 0 && leg.draft < 1);
  // pulling out too early does nothing
  const early = quiet(); put(early, { k: 'car', lane: 1, d: CAR.half + KINDS.car.half + 60, v: early.leg.vMax });
  run(early, 0.2); T.steer(early, 1); run(early, 0.6);
  assert.equal(events(early, 'sling').length, 0);
  run(trip, DRAFT.fill + 0.1);
  assert.equal(leg.draft, 1); assert.equal(events(trip, 'draftFull').length, 1);
  T.steer(trip, -1); run(trip, 0.3);
  const s = events(trip, 'sling');
  assert.equal(s.length, 1); assert.ok(leg.boost > 0); assert.ok(leg.speed > leg.vMax);
  assert.equal(trip.stats.sling, 1); assert.equal(leg.chain, 1); void car;
  // drafting halves the burn
  const a = quiet(), b = quiet();
  put(b, { k: 'car', lane: 1, d: CAR.half + KINDS.car.half + 60, v: b.leg.vMax });
  run(a, 0.5); run(b, 0.5);
  assert.ok(b.tank - b.fuel < (a.tank - a.fuel) * 0.75);
});

test('a late swerve past a car is a near miss, and three in a row double the points', () => {
  const trip = quiet(), leg = trip.leg;
  for (let i = 0; i < 3; i++) {
    const lane = leg.lane;
    leg.draft = 0; put(trip, { k: 'car', lane, d: 160, v: 0 }); // a parked car: closing fast, so no slipstream builds
    run(trip, 3, (t) => { const it = leg.items.find((x) => x.k === 'car' && !x.passed); return it && it.d - it.half - CAR.half < 30; });
    T.steer(trip, lane === 1 ? 1 : -1);
    run(trip, 1.5, (t) => events(t, 'near').length > i);
  }
  const near = events(trip, 'near');
  assert.equal(near.length, 3); assert.equal(trip.stats.crashes, 0);
  assert.deepEqual(near.map((e) => e.mult), [1, 1, 2]);
  assert.equal(near[2].pts, 60);
  // a calm pass in the next lane is not one
  const calm = quiet(); put(calm, { k: 'car', lane: 0, d: 300, v: 150 });
  run(calm, 3); assert.equal(events(calm, 'near').length, 0);
});

test('a crash costs a dent, a moment of grace, and the chain; no dents left is a wreck', () => {
  const trip = quiet(), leg = trip.leg;
  leg.chain = 4; leg.chainT = leg.t;
  put(trip, { k: 'works', lane: 1, d: 100 });
  put(trip, { k: 'works', lane: 1, d: 160 });
  run(trip, 1.2);
  assert.equal(events(trip, 'crash').length, 1, 'the second barrier lands in the grace period');
  assert.equal(trip.dents, 2); assert.equal(leg.chain, 0); assert.equal(leg.clean, false);
  trip.dents = 1; leg.invuln = 0;
  put(trip, { k: 'car', lane: 1, d: 90, v: 100 });
  run(trip, 1.5, (t) => t.over);
  assert.ok(trip.over); assert.equal(trip.reason, 'wreck');
});

test('fuel burns by the second, a can tops it up, and an empty tank coasts to a stop', () => {
  const trip = quiet(), leg = trip.leg;
  run(trip, 10);
  const burnt = trip.tank - trip.fuel;
  assert.ok(burnt > 10 * FUEL.base && burnt < 10 * (FUEL.base + FUEL.speed) + 1, String(burnt));
  trip.fuel = 50; const f = trip.fuel;
  put(trip, { k: 'can', lane: 1, d: 60 });
  run(trip, 0.5);
  assert.ok(trip.fuel > f + FUEL.can - 2); assert.equal(trip.stats.cans, 1);
  trip.fuel = 0.05;
  run(trip, 0.2); assert.ok(leg.coast); assert.equal(trip.over, false, 'still rolling');
  run(trip, 10, (t) => t.over);
  assert.equal(trip.reason, 'fuel');
});

test('a town fills the tank and mends every dent; Lighthouse Point ends the trip', () => {
  const trip = quiet('r1'), leg = trip.leg;
  trip.fuel = 30; trip.dents = 1;
  leg.dist = leg.len - 1;
  run(trip, 0.1);
  const e = events(trip, 'arrive')[0];
  assert.equal(e.town, 'haybridge'); assert.equal(trip.town, 'haybridge');
  assert.equal(trip.fuel, trip.tank); assert.equal(trip.dents, 3); assert.equal(e.fixed, 2); assert.equal(trip.lastStop.fixed, 2); assert.ok(trip.lastStop.fuelAdd > 69);
  assert.ok(e.clean > 0, 'a leg without a crash pays');
  assert.equal(trip.over, false);
  const end = quiet('r15'); end.leg.dist = end.leg.len - 1; run(end, 0.1);
  assert.ok(end.over && end.won); assert.equal(end.reason, 'arrived'); assert.ok(events(end, 'arrive')[0].fuelBonus > 0);
});

test('cars traits: the buggy shrugs off bumps, the estate has four dents, the camper a bigger tank', () => {
  const pip = quiet('r2', 'pip'), buggy = quiet('r2', 'buggy');
  for (const t of [pip, buggy]) put(t, { k: 'bump', lane: 1, d: 50, skin: 'weed' });
  run(pip, 0.5); run(buggy, 0.5);
  assert.ok(pip.leg.speed < buggy.leg.speed);
  assert.equal(T.newTrip({ car: 'estate' }).dents, 4);
  assert.equal(T.newTrip({ car: 'camper' }).tank, 130);
});

// every step: no lane may hold something the brake can't answer (roadworks,
// a stopped car) closing within the tier's reaction time in every lane at once
function checkFair(trip) {
  const leg = trip.leg, horizon = leg.tier.react * 1.15, near = new Array(leg.n).fill(false);
  for (const it of leg.items) {
    if (it.gone || it.hit || !T.unbrakeable(leg, it) || it.d - it.half - CAR.half <= 0) continue;
    if (T.arrival(leg, it) <= horizon) { near[T.laneAt(leg, it.x)] = true; near[it.lane] = true; }
  }
  return near.some((x) => !x);
}
test('a way through always exists, and slow vehicles are always faster than your brakes', () => {
  let steps = 0, unfair = 0;
  for (const route of allRoutes().slice(0, 16)) {
    const trip = T.newTrip({ seed: route.length * 31 + steps }), bot = makeBot('decent', 5);
    for (const id of route) {
      if (trip.over) break;
      T.startLeg(trip, id);
      while (!trip.over && !trip.leg.done) {
        bot(trip); T.step(trip); trip.events.length = 0; steps++;
        if (!checkFair(trip)) unfair++;
        for (const it of trip.leg.items) if (it.k === 'slow' && !it.queued && !it.spin && it.d > 0) assert.ok(it.v > trip.leg.vMin, 'slow but brakeable');
      }
    }
  }
  assert.ok(steps > 50000, String(steps));
  assert.equal(unfair, 0);
});

test('spawning keeps a lane open at arrival and things appear beyond the top of any screen', () => {
  const trip = T.newTrip({ seed: 9 }); trip.town = ROADS.find((r) => r.id === 'r5').from; T.startLeg(trip, 'r5');
  const seen = new Set(); let popped = null, count = 0;
  const bot = makeBot('careful', 4);
  for (let i = 0; i < 30 / STEP && !trip.over && !trip.leg.done; i++) {
    bot(trip); T.step(trip); trip.events.length = 0;
    for (const it of trip.leg.items) if (!seen.has(it.id)) { seen.add(it.id); count++; if (it.d < 600 && trip.leg.t > 4) popped ??= it; }
  }
  assert.ok(count > 20, String(count)); assert.equal(popped, null, 'nothing pops in on screen');
});

test('bots: a careful driver reaches the sea on most routes; a sloppy one rarely', () => {
  const routes = allRoutes();
  let careful = 0, sloppy = 0, decent = 0;
  for (let i = 0; i < routes.length; i++) {
    if (drive('careful', 100 + i, routes[i]).won) careful++;
    if (drive('decent', 200 + i, routes[i]).won) decent++;
    if (drive('sloppy', 300 + i, routes[i]).won) sloppy++;
  }
  // 16 routes each
  assert.ok(careful >= 12, `careful ${careful}/16`);
  assert.ok(decent >= 8 && decent <= careful, `decent ${decent}/16`);
  assert.ok(sloppy <= 8 && sloppy < decent, `sloppy ${sloppy}/16`);
  // a person who reacts slowly and skips the slipstream still gets well past the first towns
  let legs = 0; for (let i = 0; i < routes.length; i++) legs += drive('slow', 400 + i, routes[i]).route.length;
  assert.ok(legs / routes.length >= 3.5, `slow driver averages ${(legs / routes.length).toFixed(1)} legs`);
});

test('a careful trip earns style: near misses, slingshots and clean legs', () => {
  let near = 0, sling = 0, clean = 0;
  for (let s = 1; s <= 6; s++) { const t = drive('careful', s * 11); near += t.stats.near; sling += t.stats.sling; clean += t.stats.cleanLegs; }
  assert.ok(near > 6 && sling > 3 && clean > 8, `${near} ${sling} ${clean}`);
  void SPAWN_D; void SLICK;
});
