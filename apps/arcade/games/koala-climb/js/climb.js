// Koala Climb's rules: one climb up one old gum tree. Pure (no DOM), seeded,
// stepped at a fixed 1/120 s, tested by scripts/koala-climb.test.mjs.
//
// The koala clings to the left (side 0) or right (side 1) of the trunk and
// climbs on its own, faster the higher it gets (capped). Heights are world
// px from the ground (PX_PER_M px to the metre); an object at height `at` is
// level with the koala when run.h reaches it.
//
// newRun(opts), then tap(run, side) / leap(run), step(run); read run.events.
import {
  DIFF, STEP, PX_PER_M, SWITCH, LEAP, SLIP, STREAK, NUT, POSSUM, MAGPIE, GUST,
  BANDS, bandAt, CRITTERS,
} from './data.js';

export function rng(seed) {
  let a = seed >>> 0;
  return () => { a = (a + 0x6d2b79f5) >>> 0; let t = a; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
}
export const speedAt = (d, h) => Math.min(d.vMax, d.v0 + d.ramp * (h / PX_PER_M));
// The climb a hazard pattern is spaced by: enough for one swap at that speed.
export const reactAt = (d, h) => Math.max(110, speedAt(d, h + 300) * d.react);
export const possumOut = (t, phase) => ((t + phase) % POSSUM.cyc) >= POSSUM.inT;
// seconds until the possum next pops out (0 while it's out)
export const possumIn = (t, phase) => { const k = (t + phase) % POSSUM.cyc; return k >= POSSUM.inT ? 0 : POSSUM.inT - k; };
export const metres = (run) => Math.floor(run.h / PX_PER_M);
// the side the rules count you on: the new one once half the swap has passed
export const effSide = (run) => (run.switchT >= SWITCH.t / 2 ? run.side : run.prevSide);

export function newRun(o = {}) {
  const diff = DIFF[o.diff] ? o.diff : 'easy', d = DIFF[diff], up = o.upgrades || {};
  const seed = (o.seed == null ? 1 : o.seed) >>> 0;
  const lives = d.lives + (up.paw ? 1 : 0);
  const run = {
    diff, d, seed, rand: rng(seed), H: o.H || 680, t: 0, h: 0, v: d.v0,
    lives, maxLives: lives, side: 0, prevSide: 0, switchT: 1, air: 0,
    springs: up.spring ? 2 : 1, meter: 0, need: up.appetite ? 6 : LEAP.leavesPerSpring,
    invuln: 0, slowT: 0, objs: [], genH: 360, lastSide: 1, band: 0, nextMile: 100,
    met: Object.assign({}, o.met || {}), critterPlan: {}, metNow: [],
    leaves: 0, bank: 0, streak: 0, streakT: 0, mult: 1,
    events: [], over: false, uid: 0,
    stats: { switches: 0, leaps: 0, slips: 0, leaves: 0, near: 0, sneaks: 0, hops: 0, dodged: 0, maxStreak: 0, causes: {} },
  };
  gen(run);
  return run;
}

// ---------- input ----------
// A tap on the other side swaps to it; a tap on the side you're on leaps.
export function tap(run, side) {
  if (run.over) return;
  if (side !== run.side) switchTo(run, side); else leap(run);
}
export function switchTo(run, side) {
  if (run.over || side === run.side) return;
  run.prevSide = effSide(run); run.side = side; run.switchT = 0;
  run.stats.switches++; run.events.push({ type: 'switch', side });
}
export function leap(run) {
  if (run.over || run.air > 0) return false;
  if (run.springs <= 0) { run.events.push({ type: 'noSpring' }); return false; }
  run.springs--; run.air = LEAP.t; run.stats.leaps++;
  run.events.push({ type: 'leap', side: run.side });
  return true;
}

// ---------- the step ----------
export function step(run, dt = STEP) {
  if (run.over) return;
  const ev = run.events, base = speedAt(run.d, run.h);
  run.t += dt;
  let v = base;
  if (run.slowT > 0) { run.slowT = Math.max(0, run.slowT - dt); v *= SLIP.slowTo + (1 - SLIP.slowTo) * (1 - run.slowT / SLIP.slowT); }
  if (run.air > 0) { run.air -= dt; v *= LEAP.boost; if (run.air <= 0) { run.air = 0; ev.push({ type: 'land', side: run.side }); } }
  run.v = v; run.h += v * dt;
  run.switchT += dt;
  if (run.invuln > 0) run.invuln = Math.max(0, run.invuln - dt);
  if (run.streakT > 0) { run.streakT -= dt; if (run.streakT <= 0) { if (run.streak >= 5) ev.push({ type: 'streakEnd', n: run.streak }); run.streak = 0; run.mult = 1; } }

  const m = metres(run), b = bandAt(m);
  if (b > run.band) { run.band = b; ev.push({ type: 'band', band: b }); }
  if (m >= run.nextMile) { ev.push({ type: 'mile', m: run.nextMile }); run.nextMile += 100; }

  for (const o of run.objs) {
    if (o.done) continue;
    if (o.kind === 'nut') {
      if (o.state === 'hang' && o.at - run.h <= NUT.trig) { o.state = 'shake'; o.st = 0; ev.push({ type: 'nutShake', o }); }
      else if (o.state === 'shake') { o.st += dt; if (o.st >= NUT.shake) { o.state = 'fall'; ev.push({ type: 'nutFall', o }); } }
      else if (o.state === 'fall') o.at -= NUT.fall * dt;
    } else if ((o.kind === 'magpie' || o.kind === 'gust') && !o.state) {
      const warn = o.kind === 'magpie' ? MAGPIE.warn : GUST.warn;
      if (o.at - run.h <= base * warn) {
        o.state = 'warn'; o.wt = 0;
        if (o.kind === 'magpie') o.target = effSide(run);
        ev.push({ type: o.kind + 'Warn', o });
      }
    }
    if (o.state === 'warn') o.wt += dt;
    if (o.at <= run.h) { o.done = true; resolve(run, o); if (run.over) return; }
  }
  // forget what's well below the screen
  if (run.objs.length > 40) run.objs = run.objs.filter((o) => !o.done || o.at > run.h - 700);
  gen(run);
}
export function advance(run, sec) { const n = Math.round(sec / STEP); for (let i = 0; i < n && !run.over; i++) step(run); }

function resolve(run, o) {
  const ev = run.events, side = effSide(run), same = o.side === side, st = run.stats;
  switch (o.kind) {
    case 'branch':
    case 'hollow': {
      const out = o.kind === 'branch' || possumOut(run.t, o.phase);
      if (!same) { st.dodged++; if (run.switchT < 0.32) { st.near++; ev.push({ type: 'near', o }); } else ev.push({ type: 'pass', o }); }
      else if (!out) { st.sneaks++; ev.push({ type: 'sneak', o }); }
      else if (run.air > 0) { st.hops++; ev.push({ type: 'hop', o }); }
      else if (run.invuln > 0) ev.push({ type: 'ghost', o });
      else slip(run, o);
      break;
    }
    case 'nut':
      if (same && run.invuln <= 0) slip(run, o);
      else { st.dodged++; ev.push({ type: 'nutMiss', o }); }
      break;
    case 'magpie':
      if (side === o.target && run.air <= 0 && run.invuln <= 0) slip(run, o);
      else { st.dodged++; ev.push({ type: 'magpieMiss', o, hop: run.air > 0 && side === o.target }); }
      break;
    case 'gust': {
      const down = 1 - o.from;
      if (run.air > 0) ev.push({ type: 'gust', o, held: true });
      else if (run.side !== down) { run.prevSide = down; run.side = down; run.switchT = 1; ev.push({ type: 'gust', o, pushed: true }); }
      else ev.push({ type: 'gust', o });
      break;
    }
    case 'leaf': if (same) eat(run, o, 1); break;
    case 'blossom':
      if (same) {
        if (run.springs < LEAP.maxSprings) { run.springs++; ev.push({ type: 'spring', o, blossom: true }); }
        else { run.bank += 5; ev.push({ type: 'bonus', o, n: 5 }); }
        ev.push({ type: 'blossom', o });
      }
      break;
    case 'critter':
      if (same) { const first = !run.met[o.cid]; run.met[o.cid] = true; run.metNow.push(o.cid); ev.push({ type: 'critter', o, first }); }
      else ev.push({ type: 'critterMiss', o });
      break;
  }
}
function eat(run, o) {
  const st = run.stats;
  run.streak = run.streakT > 0 ? run.streak + 1 : 1; run.streakT = STREAK.window;
  let mult = 1; for (const [n, x] of STREAK.steps) if (run.streak >= n) mult = x;
  const up = mult > run.mult; run.mult = mult;
  run.leaves++; st.leaves++; run.bank += mult; st.maxStreak = Math.max(st.maxStreak, run.streak);
  run.events.push({ type: 'leaf', o, mult, streak: run.streak, up });
  run.meter++;
  if (run.meter >= run.need) {
    run.meter = 0;
    if (run.springs < LEAP.maxSprings) { run.springs++; run.events.push({ type: 'spring', o }); }
    else { run.bank += 2; run.events.push({ type: 'bonus', o, n: 2 }); }
  }
}
function slip(run, o) {
  const st = run.stats;
  run.lives--; st.slips++; st.causes[o.kind] = (st.causes[o.kind] || 0) + 1;
  run.invuln = SLIP.invuln; run.slowT = SLIP.slowT; run.air = 0;
  if (run.streak >= 5) run.events.push({ type: 'streakEnd', n: run.streak });
  run.streak = 0; run.streakT = 0; run.mult = 1;
  run.events.push({ type: 'slip', o, cause: o.kind, lives: run.lives });
  if (run.lives <= 0) { run.over = true; run.events.push({ type: 'fall', m: metres(run) }); }
}

// ---------- the tree ahead ----------
// Hazards come in patterns. Every pattern keeps one side clear at every
// height, and patterns are spaced by reactAt(): one swap's worth of climb.
function gen(run) {
  const ahead = run.h + run.H + 700;
  while (run.genH < ahead) {
    const y0 = run.genH, d = run.d, R = reactAt(d, y0), r = run.rand;
    const band = bandAt(y0 / PX_PER_M);
    const end = pattern(run, y0, R, band);
    let gap = R * (1 + r() * 0.4) * (band === 0 ? 1.2 : 1);
    // a few loose leaves in the gap
    if (r() < 0.55) { const n = 1 + Math.floor(r() * 3), s = r() < 0.5 ? 0 : 1, gy = end + 45; for (let i = 0; i < n && gy + i * 34 < end + gap - 40; i++) add(run, 'leaf', s, gy + i * 34); }
    run.genH = end + gap;
  }
}
function add(run, kind, side, at, extra) { const o = Object.assign({ id: ++run.uid, kind, side, at }, extra || {}); run.objs.push(o); return o; }
function pick(r, mix) { const e = Object.entries(mix); let t = r() * e.reduce((a, [, w]) => a + w, 0); for (const [k, w] of e) { t -= w; if (t <= 0) return k; } return e[0][0]; }
function nextSide(run) { const s = run.rand() < 0.68 ? 1 - run.lastSide : run.lastSide; run.lastSide = s; return s; }

// Which friend of the tree (if any) this climb meets in a band, and where.
function planCritter(run, band) {
  if (run.critterPlan[band] !== undefined) return run.critterPlan[band];
  const r = run.rand, pool = CRITTERS.filter((c) => c.band === band), unmet = pool.filter((c) => !run.met[c.id]);
  let plan = null;
  if (pool.length && r() < (unmet.length ? 0.75 : 0.45)) {
    const from = BANDS[band].from * PX_PER_M, to = (BANDS[band + 1] ? BANDS[band + 1].from : BANDS[band].from + 250) * PX_PER_M;
    const list = unmet.length && r() < 0.8 ? unmet : pool;
    plan = { id: list[Math.floor(r() * list.length)].id, at: from + (to - from) * (0.25 + r() * 0.45) };
  }
  run.critterPlan[band] = plan;
  return plan;
}

function pattern(run, y0, R, band) {
  const r = run.rand, plan = planCritter(run, band);
  if (plan && !plan.done && y0 >= plan.at) {
    plan.done = true;
    const s = nextSide(run);
    add(run, 'leaf', s, y0); add(run, 'critter', s, y0 + 46, { cid: plan.id });
    return y0 + 46;
  }
  const kind = pick(r, BANDS[band].mix);
  switch (kind) {
    case 'branch': { const s = nextSide(run); add(run, 'branch', s, y0, { leafy: r() < 0.5 }); return y0; }
    case 'zig': {
      const n = 3 + Math.floor(r() * 2); let s = nextSide(run), y = y0;
      for (let i = 0; i < n; i++) { add(run, 'branch', s, y, { leafy: r() < 0.3 }); if (i < n - 1) { y += reactAt(run.d, y) * (1 + r() * 0.15); s = 1 - s; } }
      run.lastSide = s; return y;
    }
    case 'leafrun': {
      const s = r() < 0.5 ? 0 : 1, n = 4 + Math.floor(r() * 3);
      for (let i = 0; i < n; i++) add(run, 'leaf', s, y0 + i * 36);
      const last = y0 + (n - 1) * 36;
      if (r() < 0.55) { const y = last + reactAt(run.d, last); add(run, 'branch', s, y); run.lastSide = s; return y; }
      return last;
    }
    case 'bait': {
      const s = nextSide(run);
      add(run, 'branch', s, y0, { leafy: true });
      add(run, 'leaf', s, y0 + R * 0.55); add(run, 'leaf', s, y0 + R * 0.55 + 34);
      return y0 + R * 0.55 + 34;
    }
    case 'blossom': {
      const s = r() < 0.5 ? 0 : 1;
      add(run, 'blossom', s, y0 + 40);
      const y = y0 + 40 + reactAt(run.d, y0 + 40); add(run, 'branch', s, y); run.lastSide = s; return y;
    }
    case 'nut': {
      const s = r() < 0.5 ? 0 : 1;
      // a leaf under the nut tempts you to stay
      if (r() < 0.5) add(run, 'leaf', s, y0 + 20);
      add(run, 'nut', s, y0 + NUT.trig, { state: 'hang', st: 0 });
      return y0 + NUT.trig;
    }
    case 'hollow': {
      const s = nextSide(run);
      add(run, 'hollow', s, y0, { phase: r() * POSSUM.cyc });
      if (r() < 0.6) add(run, 'leaf', s, y0 + 40);
      return y0;
    }
    case 'magpie': {
      const at = y0 + speedAt(run.d, y0) * MAGPIE.warn;
      add(run, 'magpie', -1, at);
      if (r() < 0.6) { add(run, 'leaf', 0, at + 40); add(run, 'leaf', 1, at + 40); }
      return at;
    }
    case 'gust': {
      const from = r() < 0.5 ? 0 : 1, down = 1 - from;
      const at = y0 + speedAt(run.d, y0) * GUST.warn;
      add(run, 'gust', -1, at, { from });
      add(run, 'leaf', down, at + 40);
      const y = at + reactAt(run.d, at); add(run, 'branch', down, y); run.lastSide = down;
      return y;
    }
  }
  return y0;
}
