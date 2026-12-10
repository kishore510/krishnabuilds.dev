// Lane Racer's rules, pure and DOM-free: a trip is five legs from Millbrook
// to Lighthouse Point; a leg is one road of the atlas. A fixed 1/120 s step.
//
//   const trip = newTrip({ car, seed });
//   startLeg(trip, roadId);            // one of roadsFrom(trip.town)
//   steer(trip, -1 | 1); setBrake(trip, bool);
//   step(trip);                         // then read and clear trip.events
//
// Road space: `d` is how far ahead of your car an item is, in px (your car is
// at d = 0, positive is up the road). `x` is across the screen (360 wide).
// Items with a speed `v` move up the road too, so they close at speed - v.
import {
  W, STEP, PX_PER_M, SPAWN_D, CAR, LANE_SPEED, HIT_W, TIERS, BRAKE, START_V, FUEL, SLICK, BUMP, CRASH,
  DRAFT, NEAR, STYLE, POINTS, MERGE, FAIR, KINDS, SLOW_OVER, SLOW_HALF, REGIONS, townById, roadById, roadsFrom, tierOf, carById, CARS, DENTS,
} from './data.js';

export function mulberry(seed) {
  let a = seed | 0;
  return () => { a = (a + 0x6d2b79f5) | 0; let t = Math.imul(a ^ (a >>> 15), a | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
}
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const toward = (v, t, m) => (v < t ? Math.min(t, v + m) : Math.max(t, v - m));

export function newTrip({ car = 'pip', seed = 1 } = {}) {
  const cd = carById[car] || CARS[0], tank = cd.tank || FUEL.tank, dents = cd.dents || DENTS;
  return {
    car: cd, seed, rnd: mulberry(seed), score: 0, tank, fuel: tank, dents, maxDents: dents,
    town: 'millbrook', route: [], leg: null, over: false, won: false, reason: null, t: 0, events: [], seen: {},
    stats: { m: 0, near: 0, sling: 0, cans: 0, crashes: 0, skids: 0, bumps: 0, bestChain: 0, cleanLegs: 0, brakes: 0 },
  };
}

// a leg's points multiplier: the region's, plus 15% per tier
export const legMult = (road) => Math.round(REGIONS[road.region].mult * (1 + 0.15 * tierOf(road)) * 100) / 100;
export const laneX = (leg, i) => leg.left + leg.laneW * (i + 0.5);
export const laneAt = (leg, x) => clamp(Math.round((x - leg.left) / leg.laneW - 0.5), 0, leg.n - 1);
export const styleMult = (chain) => Math.min(STYLE.max, 1 + Math.floor(chain / STYLE.per));
export const safeSpeed = (leg) => leg.vMax * SLICK.safe;
export const choices = (trip) => (trip.over ? [] : roadsFrom(trip.town));

export function startLeg(trip, roadId) {
  const road = roadById[roadId];
  if (!road || road.from !== trip.town || trip.over) return false;
  const reg = REGIONS[road.region], ti = tierOf(road), tier = TIERS[ti], car = trip.car;
  const n = reg.lanes, laneW = n === 4 ? 66 : 76, left = (W - laneW * n) / 2;
  const vMax = tier.vMax * (car.vMul || 1), lane = n === 4 ? 2 : 1;
  const leg = {
    road, reg, ti, tier, n, laneW, left, vMax, vMin: tier.vMin, mult: legMult(road), len: road.m * PX_PER_M,
    dist: 0, speed: vMax * START_V, brake: false, lane, x: 0, skid: 0, invuln: 0, boost: 0, coast: false,
    draft: 0, draftCar: null, draftSeen: -9, drafting: false, chain: 0, chainT: 0,
    items: [], nextRow: 540, nextCan: 0, nextWorks: Infinity, lastLane: { from: -1, t: -9 }, t: 0, clean: true, done: false, doneT: 0, uid: 0,
  };
  leg.x = laneX(leg, lane);
  leg.nextCan = 420 + trip.rnd() * 300;
  if (reg.works) leg.nextWorks = 1700 + trip.rnd() * 900;
  trip.leg = leg;
  trip.events.push({ type: 'leg', road, region: road.region, night: reg.night });
  return true;
}

export function steer(trip, dir) {
  const leg = trip.leg;
  if (!leg || leg.done || trip.over || leg.skid > 0) return false;
  const to = clamp(leg.lane + dir, 0, leg.n - 1);
  if (to === leg.lane) return false;
  leg.lastLane = { from: leg.lane, t: leg.t };
  leg.lane = to;
  trip.events.push({ type: 'steer', dir });
  return true;
}
export function setBrake(trip, on) {
  const leg = trip.leg;
  if (!leg) return;
  if (on && !leg.brake && !leg.done) { trip.stats.brakes++; trip.events.push({ type: 'brake' }); }
  leg.brake = !!on;
}

// ---------- spawning ----------
const R = (trip, a, b) => a + trip.rnd() * (b - a);
function laneOfItem(leg, it) { return laneAt(leg, it.x); }
// seconds until an item reaches your bumper at today's speeds (Infinity if it never will)
export function arrival(leg, it) {
  const gap = it.d - it.half - CAR.half;
  if (gap <= 0) return it.d + it.half >= -CAR.half ? 0 : Infinity; // alongside now, or behind
  const close = leg.speed - (it.v || 0);
  return close <= 1 ? Infinity : gap / close;
}
const arrivalAt = (leg, d, v, half) => { const close = leg.speed - (v || 0); return close <= 1 ? Infinity : Math.max(0, (d - half - CAR.half) / close); };
// lanes an item takes up: its own, and the one it is moving into
function lanesOf(leg, it) { const a = laneOfItem(leg, it), b = it.lane; return a === b ? [a] : [a, b]; }
// is lane l taken (by something that dents) around arrival time tA?
function laneBusy(leg, l, tA, skip) {
  for (const it of leg.items) {
    if (it === skip || it.gone || it.hit || !KINDS[it.k].dent) continue;
    if (!lanesOf(leg, it).includes(l)) continue;
    if (Math.abs(arrival(leg, it) - tA) < FAIR.margin) return true;
  }
  return false;
}
// is there anything at all in lane l within `gap` px of d?
function laneCrowded(leg, l, d, gap) {
  for (const it of leg.items) if (!it.gone && lanesOf(leg, it).includes(l) && Math.abs(it.d - d) < gap + it.half) return true;
  return false;
}
// would putting a dent hazard in lane l at time tA leave every lane taken?
function wouldBlockAll(leg, l, tA, extra) {
  for (let o = 0; o < leg.n; o++) if (o !== l && !(extra && extra.includes(o)) && !laneBusy(leg, o, tA)) return false;
  return true;
}
function add(leg, it) { it.id = ++leg.uid; it.x = it.x ?? laneX(leg, it.lane); it.half = it.half ?? KINDS[it.k].half; it.w = it.w ?? KINDS[it.k].w; leg.items.push(it); return it; }
function pickKind(trip, mix) {
  let r = trip.rnd() * Object.values(mix).reduce((a, b) => a + b, 0);
  for (const [k, w] of Object.entries(mix)) { if ((r -= w) <= 0) return k; }
  return 'car';
}
function spawnRow(trip, leg, d) {
  const k = pickKind(trip, leg.reg.mix), tier = leg.tier;
  const order = [...Array(leg.n).keys()].sort(() => trip.rnd() - 0.5);
  if (k === 'car' || k === 'slow') {
    // slow vehicles still go a little faster than your braked speed: the brake answers anything that moves
    const v = k === 'car' ? R(trip, tier.traffic[0], tier.traffic[1]) : tier.vMin + SLOW_OVER;
    const half = k === 'slow' ? SLOW_HALF[leg.reg.slowSkin] : KINDS[k].half;
    const tA = arrivalAt(leg, d, v, half);
    const lane = order.find((l) => !laneCrowded(leg, l, d, 120) && !wouldBlockAll(leg, l, tA));
    if (lane === undefined) return;
    const it = add(leg, { k, lane, d, v, half, skin: k === 'slow' ? leg.reg.slowSkin : 'car', tint: Math.floor(trip.rnd() * 8) });
    // some cars move over partway down; they blink first
    if (k === 'car' && trip.rnd() < 0.22 + 0.05 * leg.ti) it.mergeAt = R(trip, MERGE.minD, MERGE.minD + 260);
    // later legs: sometimes a second car alongside, still leaving a lane open
    if (k === 'car' && trip.rnd() < 0.12 + 0.06 * leg.ti) {
      const v2 = R(trip, tier.traffic[0], tier.traffic[1]), t2 = arrivalAt(leg, d, v2, KINDS.car.half);
      const l2 = order.find((l) => l !== lane && !laneCrowded(leg, l, d, 120) && !wouldBlockAll(leg, l, t2, [lane]));
      if (l2 !== undefined) add(leg, { k: 'car', lane: l2, d: d + R(trip, -10, 30), v: v2, skin: 'car', tint: Math.floor(trip.rnd() * 8) });
    }
  } else if (k === 'slick') {
    const lane = order.find((l) => !laneCrowded(leg, l, d, 90));
    if (lane === undefined) return;
    const skin = leg.reg.slickSkin;
    add(leg, { k, lane, d, v: 0, skin, half: skin === 'ice' ? 40 : KINDS.slick.half });
  } else if (k === 'bump') {
    const lane = order.find((l) => !laneCrowded(leg, l, d, 70));
    if (lane === undefined) return;
    const skin = leg.reg.bumpSkin;
    add(leg, { k, lane, d, v: 0, skin, vx: skin === 'weed' ? (trip.rnd() < 0.5 ? -1 : 1) * R(trip, 26, 46) : 0 });
  }
}
function spawnCan(trip, leg, d) {
  const order = [...Array(leg.n).keys()].sort(() => trip.rnd() - 0.5);
  const lane = order.find((l) => !laneCrowded(leg, l, d, 80)) ?? order[0];
  add(leg, { k: 'can', lane, d, v: 0 });
}
// roadworks: barriers across all lanes but one (two of four on the motorway)
function spawnWorks(trip, leg, d) {
  const tA = arrivalAt(leg, d, 0, KINDS.works.half);
  const open = [...Array(leg.n).keys()].sort(() => trip.rnd() - 0.5).find((l) => !laneBusy(leg, l, tA) && !laneCrowded(leg, l, d, 110));
  if (open === undefined) return false;
  let shut = [...Array(leg.n).keys()].filter((l) => l !== open);
  if (leg.n === 4) { const pair = open <= 1 ? [2, 3] : [0, 1]; shut = pair; }
  // clear anything already in the shut lanes nearby, so the barrier stands alone
  for (const it of leg.items) if (!it.gone && shut.includes(laneOfItem(leg, it)) && Math.abs(it.d - d) < 90 && it.k !== 'can') it.gone = true;
  for (const l of shut) add(leg, { k: 'works', lane: l, d, v: 0, open });
  return true;
}

// ---------- the step ----------
export function step(trip) {
  const leg = trip.leg, dt = STEP;
  if (!leg || trip.over) return;
  if (leg.done) { leg.doneT += dt; leg.speed = Math.max(0, leg.speed - 260 * dt); return; }
  const car = trip.car, ev = trip.events;
  leg.t += dt; trip.t += dt;
  leg.skid = Math.max(0, leg.skid - dt); leg.invuln = Math.max(0, leg.invuln - dt); leg.boost = Math.max(0, leg.boost - dt);
  if (leg.chain && leg.t - leg.chainT > STYLE.keep) { ev.push({ type: 'chainEnd', chain: leg.chain }); leg.chain = 0; }

  // speed
  const cap = leg.boost > 0 ? leg.vMax * DRAFT.boostV : leg.vMax;
  if (leg.coast) leg.speed = Math.max(0, leg.speed - 150 * dt);
  else if (leg.brake) leg.speed = Math.max(leg.vMin, leg.speed - BRAKE * dt);
  else if (leg.speed < cap) leg.speed = Math.min(cap, leg.speed + leg.tier.accel * (leg.boost > 0 ? 3 : 1) * dt);
  else leg.speed = Math.max(cap, leg.speed - 120 * dt);
  // sideways
  leg.x = toward(leg.x, laneX(leg, leg.lane), LANE_SPEED * (car.laneMul || 1) * dt);
  // distance, points and fuel
  const ds = leg.speed * dt;
  leg.dist += ds; trip.stats.m += ds / PX_PER_M; trip.score += (ds / PX_PER_M) * leg.mult;
  if (!leg.coast) {
    const burn = (FUEL.base + FUEL.speed * (leg.speed / leg.vMax) + (leg.brake ? FUEL.brake : 0)) * (leg.drafting ? FUEL.draft : 1) * (car.burn || 1);
    trip.fuel -= burn * dt;
    if (trip.fuel <= 0) { trip.fuel = 0; leg.coast = true; ev.push({ type: 'dry' }); }
  }

  // the road moves
  for (const it of leg.items) {
    it.d -= (leg.speed - (it.v || 0)) * dt;
    if (it.mergeAt && !it.blink && it.d < it.mergeAt) {
      // pick a clear lane next door, then blink before moving
      const cur = it.lane, dirs = cur === 0 ? [1] : cur === leg.n - 1 ? [-1] : trip.rnd() < 0.5 ? [-1, 1] : [1, -1];
      const tA = arrival(leg, it);
      // while it moves it fills two lanes, so a third must stay open
      const roomLeft = (l) => [...Array(leg.n).keys()].some((o) => o !== l && o !== cur && !laneBusy(leg, o, tA, it));
      const to = dirs.map((s) => cur + s).find((l) => !laneBusy(leg, l, tA, it) && !laneCrowded(leg, l, it.d, 110) && roomLeft(l));
      it.mergeAt = 0;
      if (to !== undefined) { it.blink = MERGE.warn; it.to = to; ev.push({ type: 'blink', id: it.id }); }
    }
    if (it.blink > 0) {
      it.blink -= dt;
      if (it.blink <= 0) {
        // check again before moving: never into a lane that has filled up
        if (!laneBusy(leg, it.to, arrival(leg, it), it) && !laneCrowded(leg, it.to, it.d, 90)) it.lane = it.to;
        it.blink = 0;
      }
    }
    if (it.vx) {
      it.x += it.vx * dt;
      if (it.x < leg.left + 10 || it.x > leg.left + leg.laneW * leg.n - 10) it.vx = -it.vx;
      it.lane = laneAt(leg, it.x);
    } else it.x = toward(it.x, laneX(leg, it.lane), MERGE.speed * dt);
  }
  // queues: a vehicle never drives through the one in front, and stops with
  // its hazards on behind roadworks; anything you have passed never catches you up
  for (const it of leg.items) {
    if (!it.v || it.gone) continue;
    if (it.d < -(it.half + CAR.half)) { if (it.v > leg.speed - 25) it.v = Math.max(0, leg.speed - 25); continue; }
    for (const o of leg.items) {
      if (o === it || o.gone || o.d <= it.d || Math.abs(o.x - it.x) > 24) continue;
      const gap = o.d - o.half - (it.d + it.half);
      if (o.k === 'works' && gap < 40 + it.v * 0.45) { it.v = Math.max(0, it.v - 420 * dt); it.queued = true; }
      else if (o.v != null && (o.v || o.queued) && gap < 50 && o.v < it.v) { it.v = Math.max(o.v, it.v - 420 * dt); if (o.queued) it.queued = true; }
    }
  }

  // spawning, stopped near the town so you roll in on a clear road
  leg.nextRow -= ds; leg.nextCan -= ds; leg.nextWorks -= ds;
  const left = leg.len - leg.dist;
  while (leg.nextRow < SPAWN_D) { if (leg.nextRow < left - 260) spawnRow(trip, leg, leg.nextRow); leg.nextRow += R(trip, leg.tier.gap[0], leg.tier.gap[1]); }
  while (leg.nextCan < SPAWN_D) { if (leg.nextCan < left - 200) spawnCan(trip, leg, leg.nextCan); leg.nextCan += R(trip, leg.reg.cans[0], leg.reg.cans[1]) * PX_PER_M; }
  while (leg.nextWorks < SPAWN_D) {
    if (leg.nextWorks < left - 300 && !spawnWorks(trip, leg, leg.nextWorks)) { leg.nextWorks += 260; continue; }
    leg.nextWorks += R(trip, 1600, 2600) / leg.reg.works;
  }
  fairness(trip, leg);
  // first sightings, for the hints
  for (const it of leg.items) {
    if (it.gone || it.d > 560) continue;
    const key = it.k === 'car' && it.blink > 0 ? 'merge' : it.k;
    if (!trip.seen[key]) { trip.seen[key] = true; ev.push({ type: 'see', k: key, skin: it.skin, id: it.id }); }
  }

  touch(trip, leg);
  draft(trip, leg);
  leg.items = leg.items.filter((it) => !it.gone && it.d > -280 && it.d < SPAWN_D + 400);

  if (trip.dents <= 0) { end(trip, 'wreck'); return; }
  if (leg.coast && leg.speed <= 8) { end(trip, 'fuel'); return; }
  if (leg.dist >= leg.len) arrive(trip);
}

// The hard backstop. Traffic going faster than your braked speed can always
// be answered with the brake, so it never counts; roadworks and slow
// vehicles can't. If every lane has one of those closing in within the
// horizon, the one with the most lead time makes room (a vehicle speeds
// off, a barrier is cleared), so a way through always exists.
export const unbrakeable = (leg, it) => KINDS[it.k].dent && (it.v || 0) < leg.vMin + 8;
function fairness(trip, leg) {
  const near = new Array(leg.n).fill(null);
  for (const it of leg.items) {
    if (it.gone || it.hit || !unbrakeable(leg, it)) continue;
    // already alongside: you are passing it, not about to hit it
    if (it.d - it.half - CAR.half <= 0) continue;
    const t = arrival(leg, it);
    if (t > leg.tier.react * FAIR.horizon) continue;
    for (const l of lanesOf(leg, it)) if (!near[l] || t < near[l].t) near[l] = { it, t };
  }
  if (near.some((n) => !n)) return;
  let pick = near[0];
  for (const n of near) if (n.t > pick.t || (n.t === pick.t && n.it.v && !pick.it.v)) pick = n;
  // a moving one anywhere with near-max lead is the nicer fix
  const mover = near.filter((n) => n.it.v && n.t >= pick.t - 0.15).sort((a, b) => b.t - a.t)[0];
  const it = (mover || pick).it;
  if (it.v) { it.v = leg.speed + 60; it.blink = 0; it.to = it.lane; it.lane = laneOfItem(leg, it); it.fled = true; }
  else it.gone = true;
  trip.events.push({ type: 'fair', id: it.id });
}

function bumpChain(trip, leg) {
  leg.chain++; leg.chainT = leg.t;
  trip.stats.bestChain = Math.max(trip.stats.bestChain, leg.chain);
  return styleMult(leg.chain);
}
function breakChain(trip, leg) { if (leg.chain) trip.events.push({ type: 'chainEnd', chain: leg.chain, broke: true }); leg.chain = 0; }

function touch(trip, leg) {
  const ev = trip.events, car = trip.car;
  for (const it of leg.items) {
    if (it.gone) continue;
    const lon = Math.abs(it.d) < it.half + CAR.half;
    const lat = Math.abs(it.x - leg.x) < ((CAR.w + it.w) / 2) * HIT_W;
    const dent = KINDS[it.k].dent;
    if (lon && lat) {
      if (dent && !it.hit && leg.invuln > 0) it.ghost = true;
      if (it.k === 'can') {
        it.gone = true; trip.fuel = Math.min(trip.tank, trip.fuel + FUEL.can); trip.score += POINTS.can; trip.stats.cans++;
        if (leg.coast) leg.coast = false;
        ev.push({ type: 'can', x: it.x, d: it.d });
      } else if (it.k === 'bump' && !it.hit) {
        it.hit = true;
        if (!car.noBump) { leg.speed = Math.max(leg.vMin * 0.8, leg.speed * BUMP.slow); trip.fuel = Math.max(0.01, trip.fuel - BUMP.fuel); }
        trip.stats.bumps++;
        ev.push({ type: 'bump', skin: it.skin, x: it.x, d: it.d, shrug: !!car.noBump });
      } else if (it.k === 'slick' && !it.hit) {
        it.hit = true;
        if (leg.speed > safeSpeed(leg)) {
          leg.skid = SLICK.skid; leg.speed *= SLICK.slow; trip.stats.skids++; breakChain(trip, leg);
          ev.push({ type: 'skid', skin: it.skin, x: it.x, d: it.d });
        } else ev.push({ type: 'slickSafe', skin: it.skin, x: it.x, d: it.d });
      } else if (dent && !it.hit && leg.invuln <= 0) {
        it.hit = true; trip.dents--; trip.stats.crashes++; leg.clean = false;
        leg.invuln = CRASH.invuln; leg.speed = Math.max(leg.vMin, leg.speed * CRASH.slow); leg.draft = 0; leg.draftCar = null;
        breakChain(trip, leg);
        if (it.v) { it.v += 70; it.spin = (it.x < leg.x ? -1 : 1); } else it.gone = true;
        ev.push({ type: 'crash', k: it.k, skin: it.skin, x: (it.x + leg.x) / 2, d: it.d, dents: trip.dents });
      }
    }
    // near misses: something that dents passes you close, or just after you left its lane
    if (dent && !it.hit) {
      if (lon) {
        if (!it.ov) { it.ov = true; it.minDx = 999; it.late = leg.lastLane.from === laneOfItem(leg, it) && leg.t - leg.lastLane.t < NEAR.late; }
        it.minDx = Math.min(it.minDx, Math.abs(it.x - leg.x));
      } else if (it.ov && !it.passed && it.d < -(it.half + CAR.half)) {
        it.passed = true;
        if (!it.ghost && (it.late || it.minDx < leg.laneW * NEAR.dx)) {
          const m = bumpChain(trip, leg), pts = POINTS.near * m;
          trip.score += pts; trip.stats.near++;
          ev.push({ type: 'near', x: it.x, d: it.d, pts, chain: leg.chain, mult: m, k: it.k });
        }
      }
    }
  }
}

function draft(trip, leg) {
  const ev = trip.events, car = trip.car;
  let lead = null, gap = Infinity;
  for (const it of leg.items) {
    if (it.gone || it.hit || !(it.k === 'car' || it.k === 'slow') || it.d <= 0 || Math.abs(it.x - leg.x) > leg.laneW * 0.35) continue;
    const g = it.d - it.half - CAR.half;
    if (g >= 0 && g < DRAFT.zone && g < gap) { gap = g; lead = it; }
  }
  const was = leg.draft;
  leg.drafting = !!lead && leg.skid <= 0 && !leg.coast;
  if (leg.drafting) {
    leg.draft = Math.min(1, leg.draft + (STEP / DRAFT.fill) * (car.draftMul || 1));
    leg.draftCar = lead; leg.draftSeen = leg.t;
    if (was < 1 && leg.draft >= 1) ev.push({ type: 'draftFull' });
    return;
  }
  const dc = leg.draftCar;
  if (dc && leg.draft >= 1 && leg.t - leg.draftSeen <= DRAFT.grace && !dc.hit && !dc.gone && Math.abs(dc.x - leg.x) >= leg.laneW * 0.45) {
    leg.boost = DRAFT.boost * (car.boostMul || 1);
    leg.speed = Math.min(leg.vMax * DRAFT.boostV, leg.speed + DRAFT.kick);
    leg.draft = 0; leg.draftCar = null; trip.stats.sling++;
    const m = bumpChain(trip, leg), pts = POINTS.sling * m;
    trip.score += pts;
    ev.push({ type: 'sling', x: leg.x, pts, chain: leg.chain, mult: m });
    return;
  }
  if (leg.t - leg.draftSeen > DRAFT.grace) { leg.draft = Math.max(0, leg.draft - STEP / DRAFT.decay); leg.draftCar = null; }
}

function arrive(trip) {
  const leg = trip.leg, road = leg.road, town = townById[road.to];
  leg.done = true; leg.brake = false;
  const clean = leg.clean ? Math.round(POINTS.clean * leg.mult) : 0;
  trip.score += clean; if (leg.clean) trip.stats.cleanLegs++;
  trip.town = town.id; trip.route.push(road.id);
  let fuelAdd = 0, fixed = 0, fuelBonus = 0;
  if (town.end) {
    fuelBonus = Math.round(trip.fuel) * POINTS.fuelLeft; trip.score += fuelBonus;
    trip.over = true; trip.won = true; trip.reason = 'arrived';
  } else {
    // every town fills the tank and mends the car, so each leg is its own fair go
    fuelAdd = Math.min(trip.tank * FUEL.town / 100, trip.tank - trip.fuel); trip.fuel += fuelAdd;
    fixed = trip.maxDents - trip.dents; trip.dents = trip.maxDents;
  }
  trip.score = Math.round(trip.score); trip.lastStop = { fuelAdd, fixed };
  trip.events.push({ type: 'arrive', town: town.id, road: road.id, clean, fuelAdd, fixed, fuelBonus, end: !!town.end });
  if (town.end) trip.events.push({ type: 'over', reason: 'arrived', won: true });
}
function end(trip, reason) {
  if (trip.over) return;
  trip.over = true; trip.reason = reason; trip.score = Math.round(trip.score);
  trip.events.push({ type: 'over', reason, won: false });
}
// for the leave button and tests
export function abandon(trip) { end(trip, 'quit'); }
