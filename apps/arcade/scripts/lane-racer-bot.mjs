// A driver for Lane Racer that plays through the rules (games/lane-racer/js/
// trip.js) the way a person would: it looks up the road every so often,
// picks the lane with the most room, brakes for slicks it is too fast for,
// steers for fuel when the tank is low and (if it is good) tucks in behind
// cars to slingshot. Used by the tests and the balance run:
//   node --no-warnings scripts/lane-racer-bot.mjs 12 careful,decent,sloppy
import * as T from '../games/lane-racer/js/trip.js';
import { STEP, CAR, KINDS, DRAFT, ROADS, roadsFrom } from '../games/lane-racer/js/data.js';

// think: seconds between looks; leave: how soon it leaves a lane that is about
// to be hit; slick/can: how often it bothers; draft: does it chase slipstreams
export const SKILLS = {
// (blunder: random swerves per second)
  careful: { think: 0.06, leave: 0.55, slick: 1, can: 1, draft: true, blunder: 0 },
  decent: { think: 0.14, leave: 0.45, slick: 0.85, can: 0.8, draft: true, blunder: 0.01 },
  // a person: slower to look up, misses some cans and slicks, never slipstreams
  casual: { think: 0.22, leave: 0.4, slick: 0.6, can: 0.5, draft: false, blunder: 0.02 },
  slow: { think: 0.4, leave: 0.6, slick: 0.6, can: 0.5, draft: false, blunder: 0 },
  sloppy: { think: 0.3, leave: 0.32, slick: 0.35, can: 0.35, draft: false, blunder: 0.04 },
};

function look(leg) {
  const n = leg.n, danger = new Array(n).fill(9), slick = new Array(n).fill(9), can = new Array(n).fill(9);
  for (const it of leg.items) {
    if (it.gone || it.hit) continue;
    if (it.d + it.half < -CAR.half) continue;
    const lanes = [T.laneAt(leg, it.x)]; if (it.lane !== lanes[0]) lanes.push(it.lane);
    if (it.blink > 0 && it.to != null) lanes.push(it.to);
    // judged at the speed we are about to have (a slingshot or the throttle), and a car we are glued to counts as close
    const gap = it.d - it.half - CAR.half, close = Math.min(leg.vMax * 1.2, leg.speed + 60) - (it.v || 0);
    const t = gap <= 0 ? (it.d + it.half >= -CAR.half ? 0 : 9) : close > 1 ? gap / close : gap < 40 ? 0.5 : 9;
    for (const l of lanes) {
      if (KINDS[it.k].dent) danger[l] = Math.min(danger[l], t);
      else if (it.k === 'slick') slick[l] = Math.min(slick[l], t);
      else if (it.k === 'can') can[l] = Math.min(can[l], t);
    }
  }
  return { danger, slick, can };
}

export function makeBot(skillName, seed) {
  const sk = SKILLS[skillName], rnd = T.mulberry(seed * 31 + 7);
  let wait = 0, ignoreSlick = false, ignoreCan = false, lastLeg = null;
  return (trip) => {
    const leg = trip.leg;
    if (!leg || leg.done || trip.over) return;
    if (leg !== lastLeg) { lastLeg = leg; wait = 0; }
    if ((wait -= STEP) > 0) return;
    wait = sk.think * (0.7 + rnd() * 0.6);
    ignoreSlick = rnd() > sk.slick; ignoreCan = rnd() > sk.can;
    const { danger, slick, can } = look(leg), cur = leg.lane;
    const tooFast = leg.speed > T.safeSpeed(leg);
    const wantFuel = !ignoreCan && trip.fuel < trip.tank * 0.75;
    // a lane's worth: room ahead, fuel, no slick we're too fast for, and not far away
    const worth = (l) => Math.min(danger[l], 3) * 10 + (wantFuel && can[l] < 2.5 ? 8 : 0) - (tooFast && !ignoreSlick && slick[l] < 1.4 ? 6 : 0) - Math.abs(l - cur) * 1.5;
    // a lane we can reach: nothing about to hit in the lanes we cross
    const reach = (l) => { for (let i = Math.min(l, cur); i <= Math.max(l, cur); i++) if (i !== cur && danger[i] < 0.3 * Math.abs(i - cur) + 0.15) return false; return true; };
    let best = cur;
    for (let l = 0; l < leg.n; l++) if (reach(l) && worth(l) > worth(best) + 0.5) best = l;
    // a good driver lets the slipstream fill before pulling out
    const lead = leg.draftCar && leg.drafting;
    const leaveAt = sk.draft && lead && leg.draft < 1 && best !== cur && danger[best] > 1.5 ? 0.24 : sk.leave;
    const mustGo = danger[cur] < leaveAt;
    const fullDraft = sk.draft && leg.draft >= 1 && best !== cur && danger[best] > 1;
    if (rnd() < sk.blunder * sk.think) T.steer(trip, rnd() < 0.5 ? -1 : 1);
    else if (best !== cur && (mustGo || fullDraft || (worth(best) > worth(cur) + 6 && !(sk.draft && lead && leg.draft < 1)))) T.steer(trip, best > cur ? 1 : -1);
    // brakes: for a slick in our lane we can't dodge, or when boxed in
    const slickNear = slick[leg.lane] < (leg.speed - T.safeSpeed(leg)) / 340 + 0.35;
    const boxed = danger[leg.lane] < 0.6 && (best === leg.lane);
    T.setBrake(trip, (!ignoreSlick && tooFast && slickNear) || boxed || (leg.brake && leg.speed > T.safeSpeed(leg) * 0.98 && slick[leg.lane] < 0.6 && !ignoreSlick));
  };
}

// pick: 'left', 'right', a list of road ids, or a function(trip, options)
export function drive(skill, seed, pick = 'random', car = 'pip') {
  const trip = T.newTrip({ car, seed }), bot = makeBot(skill, seed), rnd = T.mulberry(seed + 99);
  let legs = 0;
  while (!trip.over && legs < 6) {
    const opts = T.choices(trip);
    const road = Array.isArray(pick) ? opts.find((r) => r.id === pick[legs]) || opts[0]
      : pick === 'left' ? opts[0] : pick === 'right' ? opts[opts.length - 1] : typeof pick === 'function' ? pick(trip, opts) : opts[Math.floor(rnd() * opts.length)];
    T.startLeg(trip, road.id); legs++;
    while (!trip.over && !trip.leg.done && trip.leg.t < 300) { bot(trip); T.step(trip); trip.events.length = 0; }
  }
  return trip;
}
// every route from Millbrook to the sea (32 of them)
export function allRoutes() {
  const out = [];
  const walk = (town, path) => { const rs = roadsFrom(town); if (!rs.length) { out.push(path); return; } for (const r of rs) walk(r.to, [...path, r.id]); };
  walk('millbrook', []);
  return out;
}

if (import.meta.url === `file://${process.argv[1]}`) {
  const n = +(process.argv[2] || 8), skills = (process.argv[3] || 'careful,decent,sloppy').split(',');
  void ROADS; void DRAFT;
  for (const skill of skills) {
    let won = 0, legsDone = 0, score = 0; const why = {}; const where = {};
    const fuelEnd = [];
    for (let s = 1; s <= n; s++) {
      const t = drive(skill, s * 17);
      if (t.won) won++; legsDone += t.route.length; score += t.score;
      why[t.reason] = (why[t.reason] || 0) + 1;
      if (!t.won) where[t.route.length] = (where[t.route.length] || 0) + 1;
      fuelEnd.push(Math.round(t.fuel));
      if (process.env.V) console.log(skill, s, t.reason, t.route.join('>'), 'score', t.score, 'fuel', Math.round(t.fuel), 'dents', t.dents, JSON.stringify(t.stats, (k, v) => (typeof v === 'number' ? Math.round(v) : v)));
    }
    console.log(skill.padEnd(8), `won ${won}/${n}`, 'avg legs', (legsDone / n).toFixed(1), 'avg score', Math.round(score / n), 'ends', JSON.stringify(why), 'lost after leg', JSON.stringify(where), 'fuel', fuelEnd.join(' '));
  }
}
