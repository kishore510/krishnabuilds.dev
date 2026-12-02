// Jungle Runner's rules (games/jungle-runner/js/course.js): course fairness,
// physics, pickups, stars, and bots that play every trail.
import test from 'node:test';
import assert from 'node:assert/strict';
import { newRun, step, press, release, makeCourse, speedAt, reactAt, starsFor, metres, vineLanding, flowLevel, dailySeed, STEP, VINE } from '../games/jungle-runner/js/course.js';
import { TRAILS, PHYS, HAZ, G, PX_PER_M } from '../games/jungle-runner/js/data.js';

// A bot that reads the course ahead. `skill` 1 is a careful player; lower
// values add timing noise, short taps and late reactions.
export function makeBot(skill = 1, seed = 1) {
  let s = seed;
  const rand = () => { s = (s * 16807) % 2147483647; return s / 2147483647; };
  const plan = new Map();
  let holdUntil = 0, slideUntil = 0;
  return function act(run) {
    const sp = run.speed;
    if (run.jumpHeld && run.t >= holdUntil) release(run, 'jump');
    if (run.slideHeld && run.t >= slideUntil) release(run, 'slide');
    if (run.vine) return;
    for (const e of run.course.ents) {
      if (e.x > run.x + 1200) break;
      if (e.hit || e.cleared || e.t === 'power' || e.t === 'heart' || e.t === 'vine') continue;
      if (e.t !== 'gap' && !HAZ[e.t]) continue;
      const w = e.w || 0;
      if (e.x + w < run.x - PHYS.halfW) continue;
      if (!plan.has(e)) {
        // careless players see movers late and mistime things
        const noise = (1 - skill) * (rand() * 0.34 - 0.12);
        const short = rand() > skill + 0.15;
        plan.set(e, { noise, short });
      }
      const p = plan.get(e);
      const close = sp + (e.active ? e.vx : 0);
      if (e.vx && !e.active) return;            // nobody answers what they can't see yet
      if (e.vx && skill < 0.8 && e.x - run.x > 520) return; // sloppy players ignore the warning
      if (HAZ[e.t] && HAZ[e.t].low) {
        const lead = (e.x - (run.x + PHYS.slideHalfW)) / close;
        if (lead < 0.12 + p.noise && !run.sliding && run.ground) { press(run, 'slide'); slideUntil = run.t + (e.x + w - run.x + 40) / close; }
        else if (lead < 0.12 + p.noise && !run.ground && !run.slideWant) press(run, 'slide');
        return;
      }
      let lead;
      if (e.t === 'gap' && e.vine) lead = (e.x - 20 - run.x) / close;
      else lead = ((e.x + w / 2) - run.x) / close - PHYS.air / 2;
      lead -= p.noise;
      if (lead <= 0 && run.ground && !run.sliding) {
        press(run, 'jump'); holdUntil = run.t + (p.short ? 0.07 : 0.4);
      }
      return;
    }
  };
}
export function playRun(spec, skill = 1, opts = {}, maxSec = 400) {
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

test('the course is fair by construction: room to land and react before every hazard', () => {
  for (const trail of TRAILS) for (const wild of [false, true]) {
    const c = makeCourse({ mode: 'trail', trail, wild });
    const haz = c.ents.filter((e) => e.t === 'gap' || (HAZ[e.t] && e.t !== 'vine')).map((e) => ({ a: e.meet != null ? e.meet : e.x, b: (e.meet != null ? e.meet : e.x) + (e.w || 0), e }));
    haz.sort((p, q) => p.a - q.a);
    for (let i = 1; i < haz.length; i++) {
      const prev = haz[i - 1], cur = haz[i];
      const s = speedAt(c.spec, prev.b);
      const need = s * PHYS.air * 0.98;
      assert.ok(cur.a - prev.b >= need, `${trail.id}${wild ? ' wild' : ''}: ${cur.e.t} at ${Math.round(cur.a)} only ${Math.round(cur.a - prev.b)} px after ${prev.e.t} (need ${Math.round(need)})`);
    }
    assert.ok(c.ents.every((e) => e.x < c.lenPx), 'nothing past the flag');
  }
});

test('every plain gap is clearable with one full jump and every vine gap by the swing', () => {
  for (const trail of TRAILS) {
    const c = makeCourse({ mode: 'trail', trail, wild: true });
    for (const e of c.ents.filter((g) => g.t === 'gap')) {
      const s = speedAt(c.spec, e.x);
      if (e.vine) {
        const v = c.ents.find((q) => q.t === 'vine' && q.x > e.x && q.x < e.x + e.w);
        assert.ok(v, 'vine gap has a vine');
        assert.ok(vineLanding(v.x, s) >= e.x + e.w + 30, `${trail.id}: swing lands past the gap`);
      } else {
        assert.ok(e.w <= s * PHYS.air * 0.65, `${trail.id}: gap ${e.w} px at ${Math.round(s)} px/s`);
      }
    }
  }
});

test('speed ramps but is capped, and reaction time never drops below the floor', () => {
  const spec = { mode: 'endless', seed: 3 };
  let last = 0;
  for (let x = 0; x < 4e6; x += 20000) { const s = speedAt(spec, x); assert.ok(s >= last); last = s; }
  assert.ok(last <= 620);
  assert.ok(reactAt(spec, 1e9) >= 0.3 - 1e-9);
});

test('jump physics: held jump rises higher than a tap, double jump only once', () => {
  const spec = { mode: 'trail', trail: TRAILS[0] };
  const peak = (holdSteps) => {
    const run = newRun(spec); press(run, 'jump');
    let top = G;
    for (let i = 0; i < 200; i++) { if (i === holdSteps) release(run, 'jump'); step(run); run.events.length = 0; top = Math.min(top, run.y); }
    return G - top;
  };
  const full = peak(999), tap = peak(6);
  assert.ok(full > 145 && full < 165, 'full jump ~156 px, got ' + full);
  assert.ok(tap > 55 && tap < 110, 'a quick tap is a hop, got ' + tap);
  const run = newRun(spec); press(run, 'jump');
  for (let i = 0; i < 20; i++) step(run);
  press(run, 'jump'); step(run);
  assert.ok(run.events.some((e) => e.e === 'double'));
  run.events.length = 0; press(run, 'jump'); step(run);
  assert.ok(!run.events.some((e) => e.e === 'double'), 'no third jump');
});

test('a jump pressed just before landing still happens (buffer)', () => {
  const run = newRun({ mode: 'trail', trail: TRAILS[0] });
  press(run, 'jump'); release(run, 'jump');
  let landedJump = false;
  for (let i = 0; i < 200; i++) {
    if (run.vy > 0 && G - run.y < 25 && !run.pressJ && i > 10 && run.airJumps === 0) press(run, 'jump');
    if (run.vy > 0 && G - run.y < 25 && run.airJumps === 1 && i > 10) { run.airJumps = 0; press(run, 'jump'); }
    step(run);
    if (run.events.some((e) => e.e === 'land') && run.events.some((e) => e.e === 'jump')) landedJump = true;
    run.events.length = 0;
  }
  assert.ok(landedJump);
});

test('sliding ducks under a branch, standing hits it', () => {
  const trail = TRAILS[2];
  const mk = () => { const run = newRun({ mode: 'trail', trail }); run.course.ents = [{ t: 'branch', x: 300, w: HAZ.branch.w, h: HAZ.branch.h, y1: G - HAZ.branch.bottom, y0: G - HAZ.branch.bottom - HAZ.branch.h }]; run.course.fruit = []; run.hintsSeen.branch = true; return run; };
  const a = mk();
  for (let i = 0; i < 240; i++) { step(a); a.events.length = 0; }
  assert.equal(a.hits, 1);
  const b = mk(); let seen = [];
  for (let i = 0; i < 240; i++) { if (b.x > 250 && !b.slideHeld) press(b, 'slide'); step(b); seen = seen.concat(b.events); b.events.length = 0; }
  assert.equal(b.hits, 0);
  assert.ok(seen.some((e) => e.e === 'clear' && e.kind === 'branch'));
});

test('falling into a gap costs a heart and respawns past it', () => {
  const run = newRun({ mode: 'trail', trail: TRAILS[0] });
  run.course.ents = [{ t: 'gap', x: 300, w: 150 }]; run.course.fruit = [];
  const evs = [];
  for (let i = 0; i < 300; i++) { step(run); evs.push(...run.events); run.events.length = 0; }
  assert.equal(run.hearts, 2);
  assert.ok(evs.some((e) => e.e === 'respawn'));
  assert.ok(run.x > 450);
});

test('dash smashes hazards without losing hearts; magnet pulls fruit', () => {
  const run = newRun({ mode: 'trail', trail: TRAILS[0] });
  run.course.ents = [{ t: 'log', x: 300, w: 46, h: 30, y0: G - 30, y1: G }, { t: 'gap', x: 600, w: 150 }];
  run.course.fruit = [{ x: 900, y: G - 150, v: 1, got: false }];
  run.power.dash = 3; run.power.magnet = 3;
  for (let i = 0; i < 240; i++) { step(run); run.events.length = 0; }
  assert.equal(run.hearts, 3);
  assert.ok(run.fruit >= 2, 'smash pays a fruit and the magnet grabbed the high one');
});

test('a careful bot clears every trail, normal and wild, and earns all three stars on most', () => {
  let threeStars = 0;
  for (const trail of TRAILS) for (const wild of [false, true]) {
    const run = playRun({ mode: 'trail', trail, wild }, 1);
    assert.ok(run.done, `${trail.id}${wild ? ' wild' : ''} not finished (hearts ${run.hearts}, at ${metres(run)} m)`);
    assert.ok(run.hits <= 1, `${trail.id}${wild ? ' wild' : ''}: ${run.hits} hits`);
    const st = starsFor(run);
    if (st.every(Boolean)) threeStars++;
  }
  assert.ok(threeStars >= 14, 'three stars on ' + threeStars + ' of 20');
});

test('an average player gets through the early trails; a careless one loses the hard ones', () => {
  for (const trail of TRAILS.slice(0, 4)) for (const seed of [3, 5]) {
    const r = playRun({ mode: 'trail', trail }, 0.75, { botSeed: seed });
    assert.ok(r.done, `${trail.id} should be forgiving (seed ${seed})`);
  }
  let lost = 0;
  for (const trail of TRAILS.slice(6)) for (const seed of [3, 5]) { const r = playRun({ mode: 'trail', trail }, 0.55, { botSeed: seed }); if (!r.done) lost++; }
  assert.ok(lost >= 6, 'careless bot lost only ' + lost + ' of 8 late runs');
});

test('endless: a careful bot runs a long way; the daily course is the same for everyone that day', () => {
  const run = playRun({ mode: 'endless', seed: 99 }, 1, { stopAt: 2500 * PX_PER_M }, 900);
  assert.ok(!run.over, 'careful bot died at ' + metres(run) + ' m');
  const a = makeCourse({ mode: 'daily', seed: dailySeed('2026-12-02') }), b = makeCourse({ mode: 'daily', seed: dailySeed('2026-12-02') });
  assert.deepEqual(a.ents.slice(0, 20), b.ents.slice(0, 20));
  const c = makeCourse({ mode: 'daily', seed: dailySeed('2026-12-03') });
  assert.notDeepEqual(a.ents.slice(0, 20), c.ents.slice(0, 20));
});

test('flow levels', () => {
  assert.equal(flowLevel(0), 0); assert.equal(flowLevel(10), 1); assert.equal(flowLevel(30), 2); assert.equal(flowLevel(60), 3);
  assert.ok(VINE.release > 0);
});
