// Fin Dash's rules (games/fin-dash/js/reef.js): course fairness, swimming
// physics, hazards, pickups, stars, and bots that play every dive.
import test from 'node:test';
import assert from 'node:assert/strict';
import { newRun, step, press, makeCourse, speedAt, gapAt, reactAt, sinkIn, starsFor, metres, flowLevel, dailySeed, clearance, jellyY, eelState, pufferR, STEP } from '../games/fin-dash/js/reef.js';
import { DIVES, PHYS, HAZ, TOP, G, PX_PER_M, ENDLESS } from '../games/fin-dash/js/data.js';

// Where the safe lane is at world x: inside a pattern its own lane, between
// patterns an eased line from one lane to the next (the way the pearls run).
export function laneAt(c, x) {
  let prev = null;
  for (const l of c.lanes) {
    if (l.x0 <= x && x <= l.x1) { const k = (x - l.x0) / Math.max(1, l.x1 - l.x0); return l.y + (l.y1 - l.y) * k; }
    if (l.x0 > x) {
      if (!prev) return l.y;
      const k = (x - prev.x1) / Math.max(1, l.x0 - prev.x1), e = k * k * (3 - 2 * k);
      return prev.y1 + (l.y - prev.y1) * e;
    }
    prev = l;
  }
  return prev ? prev.y1 : (TOP + G) / 2;
}

// A bot that steers along the lane. `skill` 1 is a careful player; lower
// values aim off the middle, react late and miss the odd tap.
export function makeBot(skill = 1, seed = 1) {
  let s = seed;
  const rand = () => { s = (s * 16807) % 2147483647; return s / 2147483647; };
  let nextTap = 0, aimOff = 0, aimFor = -1, lagX = 0;
  return function act(run) {
    const c = run.course;
    // a sloppy player aims somewhere off the middle of each lane and looks less far ahead
    const lane = c.lanes.find((l) => l.x1 > run.x);
    if (lane && lane !== aimFor) { aimFor = lane; aimOff = (1 - skill) * (rand() * 2 - 1) * lane.gap * 0.42; lagX = (1 - skill) * rand() * 60; }
    const look = run.x + run.speed * 0.16 - lagX;
    let target = laneAt(c, look) + aimOff;
    // a careful player chases the next pearl, but keeps the aim well inside any lane it is passing through
    if (skill >= 0.9) {
      const p = c.pearls.find((q) => !q.got && q.x > run.x + 6 && q.x < run.x + run.speed * 0.5);
      if (p) {
        let lo = -Infinity, hi = Infinity;
        for (const l of c.lanes) {
          if (l.x0 > run.x + run.speed * 0.5) break;
          if (l.x1 < run.x - 20) continue;
          const room = Math.max(0, l.gap / 2 - PHYS.r - 38);
          lo = Math.max(lo, Math.min(l.y, l.y1) - room); hi = Math.min(hi, Math.max(l.y, l.y1) + room);
        }
        if (lo <= hi) target = Math.max(lo, Math.min(hi, p.y));
      }
    }
    // in open water, see the next lane coming and start sinking early (rising is quick)
    if (!c.lanes.some((l) => l.x0 - 20 <= run.x && run.x <= l.x1 + 20)) target = Math.max(target, laneAt(c, run.x + run.speed * (0.85 - lagX / 200)) + aimOff - 30);
    // a tap always rises ~55 px, so tap once the fish sinks a little below the middle
    let y = run.y, vy = run.vy;
    const acc = PHYS.gravity + run.current * PHYS.currentAcc;
    for (let i = 0; i < 4; i++) { vy += (acc - PHYS.drag * vy) * STEP; y += vy * STEP; }
    if (y > target + 24 && run.t >= nextTap) {
      if (rand() < (1 - skill) * 0.35) { nextTap = run.t + 0.12; return; } // missed it
      press(run); nextTap = run.t + (skill >= 1 ? 0.14 : 0.14 + (1 - skill) * 0.25 * rand());
    }
  };
}
export function playRun(spec, skill = 1, opts = {}, maxSec = 600) {
  const run = newRun(spec, opts), bot = makeBot(skill, opts.botSeed || 7);
  const steps = maxSec / STEP;
  for (let i = 0; i < steps && !run.over && !run.done; i++) {
    bot(run);
    step(run, STEP);
    run.events.length = 0;
    if (opts.stopAt && run.x > opts.stopAt) break;
  }
  return run;
}

const HAZARDS = new Set(['gate', 'urchin', 'jelly', 'puffer', 'eel']);
// the worst a hazard can be at any time: puffers fully swollen, jellies and eels sampled over their cycles
function worstClearance(e, fx, fy) {
  if (e.t === 'puffer') { const f = Object.assign({}, e, { trigT: 0 }); return clearance(f, fx, fy, HAZ.puffer.wobble + HAZ.puffer.swell + 0.1); }
  if (e.t === 'jelly' || e.t === 'eel') { let m = Infinity; for (let t = 0; t < e.period; t += 0.03) m = Math.min(m, clearance(e, fx, fy, t)); return m; }
  return clearance(e, fx, fy, 0);
}

test('every pattern leaves its whole lane open, whatever the hazards are doing', () => {
  for (const dive of DIVES) for (const riptide of [false, true]) {
    const c = makeCourse({ mode: 'dive', dive, riptide });
    for (const l of c.lanes) {
      const near = c.ents.filter((e) => HAZARDS.has(e.t) && e.x1 > l.x0 - 30 && e.x0 < l.x1 + 30);
      const half = l.gap / 2 - PHYS.r;
      for (let x = l.x0; x <= l.x1; x += 6) {
        const yc = l.y + (l.y1 - l.y) * ((x - l.x0) / Math.max(1, l.x1 - l.x0));
        for (const dy of [-half, -half / 2, 0, half / 2, half]) for (const e of near) {
          const d = worstClearance(e, x, yc + dy);
          assert.ok(d > -0.01, `${dive.id}${riptide ? ' riptide' : ''}: ${e.t} at ${Math.round(e.x)} reaches into the lane (${d.toFixed(1)} px)`);
        }
      }
      assert.ok(l.y - l.gap / 2 >= TOP - 1 && l.y + l.gap / 2 <= G + 1, 'lane inside the water');
    }
  }
});

test('the lane never moves faster than a player can follow, and patterns are spaced by the spare time', () => {
  for (const dive of DIVES) for (const riptide of [false, true]) {
    const c = makeCourse({ mode: 'dive', dive, riptide });
    for (let i = 1; i < c.lanes.length; i++) {
      const a = c.lanes[i - 1], b = c.lanes[i], s = speedAt(c.spec, a.x1), dt = (b.x0 - a.x1) / s;
      const dy = b.y - a.y1;
      const room = dy < 0 ? PHYS.climb * dt : sinkIn(dt);
      assert.ok(Math.abs(dy) <= room + 1, `${dive.id}: lane jumps ${Math.round(dy)} px in ${dt.toFixed(2)} s`);
      assert.ok(dt >= reactAt(c.spec, a.x1) * 0.95, `${dive.id}: only ${dt.toFixed(2)} s between patterns`);
    }
    assert.ok(c.ents.every((e) => e.x1 < c.lenPx), 'nothing past the finish');
    assert.ok(c.lanes.length > 8, dive.id + ' has patterns');
  }
});

test('open water ramps but is capped: speed, lane width and spare time all have floors', () => {
  const spec = { mode: 'endless', seed: 3 };
  let last = 0;
  for (let x = 0; x < 4e6; x += 20000) { const s = speedAt(spec, x); assert.ok(s >= last); last = s; }
  assert.ok(last <= ENDLESS.speedMax);
  assert.ok(gapAt(spec, 1e9) >= ENDLESS.gap1 - 1e-9);
  assert.ok(reactAt(spec, 1e9) >= ENDLESS.react1 - 1e-9);
});

test('swimming: a tap rises about 55 px, letting go sinks gently, the sand and surface stop you without harm', () => {
  const spec = { mode: 'dive', dive: DIVES[0] };
  const run = newRun(spec); run.course.ents = []; run.course.pearls = [];
  const y0 = run.y; press(run);
  let top = y0;
  for (let i = 0; i < 80; i++) { step(run); top = Math.min(top, run.y); run.events.length = 0; }
  assert.ok(y0 - top > 45 && y0 - top < 65, 'one tap rises ' + (y0 - top));
  for (let i = 0; i < 600; i++) { step(run); run.events.length = 0; }
  assert.ok(run.vy < 240, 'terminal sink is gentle');
  assert.equal(run.hearts, 3, 'the seabed bounces you, no damage');
  for (let i = 0; i < 600; i++) { if (i % 12 === 0) press(run); step(run); run.events.length = 0; }
  assert.ok(run.y >= TOP + PHYS.r - 0.01 && run.hearts === 3, 'the surface stops you, no damage');
});

test('a hit costs a heart and a moment of safety; the bubble soaks one up; surge smashes through', () => {
  const mk = () => { const run = newRun({ mode: 'dive', dive: DIVES[1] }); run.course.ents = [{ t: 'urchin', x: 200, x0: 183, x1: 217, y: run.y, r: HAZ.urchin.r }, { t: 'urchin', x: 260, x0: 243, x1: 277, y: run.y, r: HAZ.urchin.r }]; run.course.pearls = []; run.hintsSeen.urchin = true; return run; };
  const hold = (run) => { for (let i = 0; i < 160; i++) { run.vy = 0; run.y = (TOP + G) / 2; step(run); run.events.length = 0; } };
  const a = mk(); hold(a);
  assert.equal(a.hits, 1, 'the second urchin lands inside the safe moment');
  assert.equal(a.hearts, 2);
  const b = mk(); b.power.shield = 5; hold(b);
  assert.equal(b.hearts, 3); assert.equal(b.power.shield, 0);
  const s = mk(); s.power.surge = 3; hold(s);
  assert.equal(s.hearts, 3); assert.ok(s.course.ents.every((e) => e.smashed));
});

test('pearls: pick up, magnet pulls from a distance, big pearls are worth five', () => {
  const run = newRun({ mode: 'dive', dive: DIVES[0] });
  run.course.ents = [];
  run.course.pearls = [{ x: 100, y: run.y, v: 1, got: false }, { x: 300, y: run.y - 120, v: 1, got: false }, { x: 500, y: run.y, v: 5, got: false }];
  for (let i = 0; i < 400; i++) { run.vy = 0; step(run); run.events.length = 0; }
  assert.equal(run.pearls, 6, 'the high pearl is out of reach without the magnet');
  const m = newRun({ mode: 'dive', dive: DIVES[0] }); m.course.ents = [];
  m.course.pearls = [{ x: 300, y: m.y - 120, v: 1, got: false }]; m.power.magnet = 5;
  for (let i = 0; i < 300; i++) { m.vy = 0; step(m); m.events.length = 0; }
  assert.equal(m.pearls, 1);
});

test('puffers swell only when you come close; eels warn before they lunge', () => {
  const e = { t: 'puffer', x: 1000, y: 200 };
  assert.equal(pufferR(e, 5), HAZ.puffer.r0);
  e.trigT = 1;
  assert.equal(pufferR(e, 1 + HAZ.puffer.wobble * 0.5), HAZ.puffer.r0, 'wobbles first');
  assert.equal(pufferR(e, 1 + HAZ.puffer.wobble + HAZ.puffer.swell + 0.2), HAZ.puffer.r1);
  const eel = { t: 'eel', period: HAZ.eel.period, ph: 0, reach: 120 };
  let sawWarn = false, warnBeforeLunge = true, wasWarn = false;
  for (let t = 0; t < 6; t += 0.01) { const st = eelState(eel, t); if (st.warn) sawWarn = true; if (st.lunge && !wasWarn && st.f < 0.1) warnBeforeLunge = false; if (!st.lunge) wasWarn = st.warn; }
  assert.ok(sawWarn && warnBeforeLunge);
  assert.ok(Math.abs(jellyY({ y0: 200, amp: 50, period: 2, ph: 0 }, 0.5) - 250) < 1e-6);
});

test('a careful bot clears every dive, normal and riptide, and three-stars most', () => {
  let three = 0;
  for (const dive of DIVES) for (const riptide of [false, true]) {
    const run = playRun({ mode: 'dive', dive, riptide }, 1);
    assert.ok(run.done, `${dive.id}${riptide ? ' riptide' : ''} not finished (hearts ${run.hearts}, at ${metres(run)} m)`);
    assert.ok(run.hits <= 1, `${dive.id}${riptide ? ' riptide' : ''}: ${run.hits} hits`);
    if (starsFor(run).every(Boolean)) three++;
  }
  assert.ok(three >= 14, 'three stars on ' + three + ' of 20');
});

test('an average player gets through the early dives; a careless one loses the deep ones', () => {
  for (const dive of DIVES.slice(0, 4)) for (const seed of [3, 5]) {
    const r = playRun({ mode: 'dive', dive }, 0.75, { botSeed: seed });
    assert.ok(r.done, `${dive.id} should be forgiving (seed ${seed}, ${r.hits} hits at ${metres(r)} m)`);
  }
  let lost = 0;
  for (const dive of DIVES.slice(6)) for (const seed of [3, 5]) { const r = playRun({ mode: 'dive', dive }, 0.5, { botSeed: seed }); if (!r.done) lost++; }
  assert.ok(lost >= 6, 'careless bot lost only ' + lost + ' of 8 deep dives');
});

test('open water: a careful bot swims a long way; the daily course is the same for everyone that day', () => {
  const run = playRun({ mode: 'endless', seed: 99 }, 1, { stopAt: 2600 * PX_PER_M }, 1200);
  assert.ok(!run.over, 'careful bot lost at ' + metres(run) + ' m');
  assert.ok(metres(run) >= 2500, 'swam ' + metres(run) + ' m through every zone');
  const a = makeCourse({ mode: 'daily', seed: dailySeed('2026-12-03') }), b = makeCourse({ mode: 'daily', seed: dailySeed('2026-12-03') });
  assert.deepEqual(a.ents.slice(0, 20), b.ents.slice(0, 20));
  const c = makeCourse({ mode: 'daily', seed: dailySeed('2026-12-04') });
  assert.notDeepEqual(a.ents.slice(0, 20), c.ents.slice(0, 20));
});

test('flow levels', () => {
  assert.equal(flowLevel(0), 0); assert.equal(flowLevel(5), 1); assert.equal(flowLevel(12), 2); assert.equal(flowLevel(24), 3);
});
