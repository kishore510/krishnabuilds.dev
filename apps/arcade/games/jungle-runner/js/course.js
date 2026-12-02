// Jungle Runner's rules: the seeded course generator and the runner's physics,
// collisions and pickups. Pure (no DOM, no audio), so node tests and the
// headless bot can drive it. world.js turns its events into sound and pictures.
import { G, PX_PER_M, PHYS, HAZ, TRAILS, WILD, ENDLESS, BIOME_ORDER, POWERS, FRUIT_GOAL } from './data.js';

export const STEP = 1 / 120;  // fixed physics step
const PX = PX_PER_M;

// ---------- seeded random ----------
export function rng(seed) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
export function hashStr(s) { let h = 2166136261; for (const ch of String(s)) { h ^= ch.charCodeAt(0); h = Math.imul(h, 16777619); } return h >>> 0; }
export function dailySeed(dateStr) { return hashStr('jungle-daily:' + dateStr); }
function pick(r, weights) {
  const keys = Object.keys(weights), tot = keys.reduce((a, k) => a + weights[k], 0);
  let v = r() * tot;
  for (const k of keys) { v -= weights[k]; if (v < 0) return k; }
  return keys[keys.length - 1];
}

// ---------- speed, spare time and biome along the course ----------
export function speedAt(spec, x) {
  if (spec.mode === 'trail') {
    const tr = spec.trail, k = Math.max(0, Math.min(1, x / (tr.len * PX)));
    return (tr.speed[0] + (tr.speed[1] - tr.speed[0]) * k) * (spec.wild ? WILD.speed : 1);
  }
  return ENDLESS.speedMax - (ENDLESS.speedMax - ENDLESS.speed0) * Math.exp(-ENDLESS.speedK * x);
}
export function reactAt(spec, x) {
  if (spec.mode === 'trail') return spec.trail.react * (spec.wild ? WILD.react : 1);
  const k = (speedAt(spec, x) - ENDLESS.speed0) / (ENDLESS.speedMax - ENDLESS.speed0);
  return ENDLESS.react0 + (ENDLESS.react1 - ENDLESS.react0) * k;
}
export function biomeAt(spec, x) {
  if (spec.mode === 'trail') return spec.trail.biome;
  return BIOME_ORDER[Math.floor(Math.max(0, x) / (ENDLESS.biomeLen * PX)) % BIOME_ORDER.length];
}
function mixAt(spec, x) { return spec.mode === 'trail' ? spec.trail.mix : ENDLESS.mixes[biomeAt(spec, x)]; }
function powersAt(spec) { return spec.mode === 'trail' ? spec.trail.powers : ENDLESS.powers; }

// height of a full held jump t seconds after take-off
export function jumpArc(t) { return PHYS.jumpV * t - 0.5 * PHYS.gravity * t * t; }

// Where a vine swing lets go and lands, so vine gaps are always crossable.
export const VINE = { ay: 30, tipUp: 105, release: 0.62, grabX: 36 };
export function vineLanding(ax, s) {
  const L = G - VINE.tipUp - VINE.ay, th = VINE.release;
  const relX = ax + L * Math.sin(th), feet = VINE.ay + L * Math.cos(th) + PHYS.standH - 6;
  const vy = -(380 + 0.5 * s), h = G - feet;
  const t = (-vy + Math.sqrt(vy * vy + 2 * PHYS.gravity * h)) / PHYS.gravity;
  return relX + s * t;
}

// ---------- the course ----------
// spec: { mode: 'trail' | 'endless' | 'daily', trail, wild, seed }
export function makeCourse(spec) {
  const seed = spec.seed != null ? spec.seed : spec.mode === 'trail' ? spec.trail.seed * 7919 + (spec.wild ? 5 : 0) : 1;
  const c = { spec, r: rng(seed), ents: [], fruit: [], cursor: 700, lenPx: spec.mode === 'trail' ? spec.trail.len * PX : Infinity, fruitTotal: 0, nextHeart: ENDLESS.heartEvery * PX, sinceVine: 9 };
  if (spec.mode === 'trail') extend(c, c.lenPx);
  else extend(c, 4000);
  return c;
}

// Generate patterns until the cursor passes toX (trails stop 600 px short of the flag).
export function extend(c, toX) {
  const stop = Math.min(toX, c.lenPx - 600);
  while (c.cursor < stop) {
    const x = c.cursor, s = speedAt(c.spec, x), r = c.r;
    let kind = pick(r, mixAt(c.spec, x));
    if (kind === 'vine' && c.sinceVine < 2) kind = 'gap';
    c.sinceVine = kind === 'vine' ? 0 : c.sinceVine + 1;
    const end = place(c, kind, x, s);
    // spare room before the next hazard: one full jump plus reaction time, plus some variety
    const room = s * (PHYS.air + reactAt(c.spec, end)) * (1 + r() * 0.8);
    filler(c, end, end + room, s);
    c.cursor = end + room;
  }
}

function addFruit(c, x, y, v) { c.fruit.push({ x, y, v: v || 1, got: false }); if (c.spec.mode === 'trail') c.fruitTotal += v || 1; }
function arcFruit(c, cx, s, n) {
  n = n || 7;
  for (let i = 0; i < n; i++) {
    const t = 0.08 + (PHYS.air - 0.16) * (i / (n - 1));
    addFruit(c, cx - s * PHYS.air / 2 + s * t, G - 31 - jumpArc(t));
  }
}

function place(c, kind, x, s) {
  const r = c.r, H = HAZ[kind];
  if (kind === 'gap') {
    const w = Math.round(Math.max(90, Math.min(s * 0.42, s * (0.22 + r() * 0.2))));
    c.ents.push({ t: 'gap', x, w });
    if (r() < 0.7) arcFruit(c, x + w / 2, s);
    return x + w;
  }
  if (kind === 'vine') {
    const gs = x, ax = gs + 60;
    const ge = Math.round(Math.min(gs + Math.max(320, s * 0.85), vineLanding(ax, s) - 50));
    c.ents.push({ t: 'gap', x: gs, w: ge - gs, vine: true });
    c.ents.push({ t: 'vine', x: ax, ay: VINE.ay, L: G - VINE.tipUp - VINE.ay });
    // starfruit along the swing
    for (let i = 0; i < 5; i++) { const th = -0.1 + i * 0.17, L = G - VINE.tipUp - VINE.ay; addFruit(c, ax + L * Math.sin(th), VINE.ay + L * Math.cos(th) + 26); }
    return ge;
  }
  if (H.vx) {
    // movers: placed so they meet the runner at x, given how fast both close
    const x0 = x + H.trig * H.vx / (s + H.vx);
    const y1 = G - (H.bottom || 0);
    c.ents.push({ t: kind, x: x0, meet: x, w: H.w, h: H.h, y0: y1 - H.h, y1, vx: H.vx, trig: H.trig, active: false });
    if (kind === 'bird') for (let i = 0; i < 4; i++) addFruit(c, x - 50 + i * 40, G - 16);
    else if (r() < 0.6) arcFruit(c, x + H.w / 2, s);
    return x + H.w + 30;
  }
  const y1 = G - (H.bottom || 0);
  c.ents.push({ t: kind, x, w: H.w, h: H.h, y0: y1 - H.h, y1 });
  if (H.low) for (let i = 0; i < 4; i++) addFruit(c, x - 40 + i * (H.w + 80) / 3, G - 16);
  else if (r() < 0.65) arcFruit(c, x + H.w / 2, s);
  return x + H.w;
}

// starfruit lines, power-ups, golden fruit and hearts in the space between hazards
function filler(c, a, b, s) {
  const r = c.r, len = b - a;
  if (len > 260 && r() < 0.55) {
    const n = Math.min(6, Math.floor((len - 200) / 40)), x0 = a + (len - n * 40) / 2;
    const high = r() < 0.25;
    for (let i = 0; i < n; i++) addFruit(c, x0 + i * 40, high ? G - 120 : G - 26);
  }
  const pw = powersAt(c.spec);
  if (pw.length && len > 300 && r() < 0.13) c.ents.push({ t: 'power', x: a + len * 0.55, y: G - 112, p: pw[Math.floor(r() * pw.length)] });
  else if (len > 300 && r() < 0.08) addFruit(c, a + len * 0.5, G - 215, 5); // golden: needs a double jump
  if (c.spec.mode !== 'trail' && a > c.nextHeart) { c.ents.push({ t: 'heart', x: a + len * 0.5, y: G - 112 }); c.nextHeart += ENDLESS.heartEvery * PX; }
}

// ---------- the run ----------
export function newRun(spec, opts) {
  opts = opts || {};
  const course = makeCourse(spec);
  const maxHearts = opts.maxHearts || 3;
  return {
    spec, course, t: 0, x: 0, y: G, vy: 0, speed: speedAt(spec, 0),
    ground: true, coyote: 0, buffer: 0, airJumps: 1, cut: false, jumpHeld: false, pressJ: false,
    slideHeld: false, pressS: false, sliding: false, slideT: 0, slideWant: false,
    vine: null, usedVine: null, snap: 0,
    hearts: maxHearts, maxHearts, inv: 0, power: { magnet: 0, glider: 0, dash: 0 }, powerLv: opts.powerLv || { magnet: 0, glider: 0, dash: 0 },
    fruit: 0, fruitValue: spec.wild ? WILD.fruit : 1, hits: 0, clears: 0, nears: 0, falls: 0,
    flow: 0, bestFlow: 0, over: false, done: false, biome: biomeAt(spec, 0),
    hintsSeen: Object.assign({}, opts.hintsSeen || {}), events: [], lastMilestone: 0,
  };
}
export function press(run, what) { if (what === 'jump') { run.jumpHeld = true; run.pressJ = true; } else { run.slideHeld = true; run.pressS = true; } }
export function release(run, what) { if (what === 'jump') run.jumpHeld = false; else run.slideHeld = false; }
export function flowLevel(f) { return f >= 60 ? 3 : f >= 30 ? 2 : f >= 10 ? 1 : 0; }
export function metres(run) { return Math.floor(run.x / PX); }
function ev(run, e, data) { run.events.push(Object.assign({ e, x: run.x, y: run.y }, data)); }
function addFlow(run, n) {
  const before = flowLevel(run.flow);
  run.flow += n; run.bestFlow = Math.max(run.bestFlow, run.flow);
  const after = flowLevel(run.flow);
  if (after > before) ev(run, 'flow', { level: after });
}

export function box(run) {
  if (run.sliding) return { l: run.x - PHYS.slideHalfW, r: run.x + PHYS.slideHalfW, t: run.y - PHYS.slideH, b: run.y };
  return { l: run.x - PHYS.halfW, r: run.x + PHYS.halfW, t: run.y - PHYS.standH, b: run.y };
}
function gapUnder(run) {
  if (run.power.dash > 0) return null;
  for (const e of run.course.ents) if (e.t === 'gap' && e.x <= run.x - PHYS.footHalf && run.x + PHYS.footHalf <= e.x + e.w) return e;
  return null;
}
function gapAt(run) { for (const e of run.course.ents) if (e.t === 'gap' && e.x < run.x && run.x < e.x + e.w + PHYS.halfW) return e; return null; }

function doJump(run, v, kind) {
  run.vy = -v; run.ground = false; run.coyote = 0; run.buffer = 0; run.cut = kind === 'jump';
  if (run.sliding) { run.sliding = false; run.slideWant = false; }
  ev(run, kind);
}

// One fixed physics step. Returns nothing; read run.events (and clear it) for what happened.
export function step(run, dt) {
  dt = dt || STEP;
  if (run.over || run.done) return;
  run.t += dt;
  const c = run.course, P = PHYS;
  const dashing = run.power.dash > 0;
  run.speed = speedAt(run.spec, run.x) * (dashing ? 1.45 : 1);
  run.x += run.speed * dt;
  if (run.spec.mode !== 'trail') extend(c, run.x + 4000);
  for (const k in run.power) if (run.power[k] > 0) { run.power[k] = Math.max(0, run.power[k] - dt); if (!run.power[k]) { ev(run, 'powerEnd', { p: k }); if (k === 'dash') run.inv = Math.max(run.inv, 0.8); } }
  run.inv = Math.max(0, run.inv - dt);
  run.snap *= Math.pow(0.0005, dt);

  // input
  if (run.pressJ) {
    run.pressJ = false;
    if (run.vine) { letGo(run, true); }
    else if (run.ground || run.coyote > 0) doJump(run, P.jumpV, 'jump');
    else if (run.airJumps > 0) { run.airJumps--; doJump(run, P.doubleV, 'double'); }
    else run.buffer = P.buffer;
  }
  if (run.pressS) {
    run.pressS = false;
    if (!run.vine) {
      if (run.ground) { run.sliding = true; run.slideT = 0; ev(run, 'slide'); }
      else { run.slideWant = true; run.vy = Math.max(run.vy, P.fastFall); run.cut = false; ev(run, 'dive'); }
    }
  }

  if (run.vine) swing(run, dt);
  else {
    if (!run.jumpHeld && run.cut && run.vy < -P.cutV) { run.vy = -P.cutV; run.cut = false; }
    if (run.vy >= 0) run.cut = false;
    run.vy += P.gravity * dt;
    if (run.power.glider > 0 && run.jumpHeld && run.vy > P.glideFall && !run.ground) run.vy = P.glideFall;
    run.y += run.vy * dt;
    const gap = gapUnder(run);
    if (!gap && run.y >= G && run.vy >= 0 && run.y < G + 24) {
      if (!run.ground) {
        const impact = run.vy;
        run.ground = true; run.airJumps = 1; run.cut = false; ev(run, 'land', { impact });
        if (run.slideWant) { run.slideWant = false; run.sliding = true; run.slideT = 0; ev(run, 'slide'); }
        if (run.buffer > 0) doJump(run, P.jumpV, 'jump');
      }
      run.y = G; run.vy = 0;
    } else if (run.ground && gap) {
      run.ground = false; run.coyote = P.coyote;
    }
    if (!run.ground) {
      run.coyote = Math.max(0, run.coyote - dt); run.buffer = Math.max(0, run.buffer - dt);
      const g2 = gapAt(run);
      if (run.y > G + P.fallDepth || (run.y > G + 14 && g2 && run.x + P.halfW > g2.x + g2.w)) fall(run, g2 || gap);
    }
    if (run.sliding) {
      run.slideT += dt;
      if (run.slideT >= P.slideMin && (!run.slideHeld || run.slideT >= P.slideMax)) run.sliding = false;
      if (!run.ground) run.sliding = false;
    }
  }
  if (run.over) return;

  collide(run, dt);
  if (run.over) return;
  pickups(run, dt);

  // milestones, biome changes, finish
  const m = metres(run);
  if (m >= run.lastMilestone + 100) { run.lastMilestone = Math.floor(m / 100) * 100; ev(run, 'milestone', { m: run.lastMilestone }); }
  const b = biomeAt(run.spec, run.x);
  if (b !== run.biome) { run.biome = b; ev(run, 'biome', { biome: b }); }
  if (run.x >= c.lenPx) { run.done = true; ev(run, 'finish'); }
  // prune what is far behind (endless runs go on for a long time)
  if (run.spec.mode !== 'trail' && c.ents.length > 80) { c.ents = c.ents.filter((e) => (e.x + (e.w || 0)) > run.x - 1200); c.fruit = c.fruit.filter((f) => f.x > run.x - 1200); }
}

function swing(run, dt) {
  const v = run.vine, L = v.ent.L;
  const th = Math.asin(Math.max(-0.95, Math.min(0.95, (run.x - v.ent.x) / L)));
  v.th = th;
  run.y = v.ent.ay + L * Math.cos(th) + PHYS.standH - 6;
  run.vy = 0;
  if (th >= VINE.release) letGo(run, false);
}
function letGo(run, early) {
  run.vy = -(380 + 0.5 * run.speed) * (early ? 0.85 : 1);
  run.vine = null; run.ground = false; run.airJumps = 1; run.cut = false;
  ev(run, 'release', { early });
}
function fall(run, gap) {
  run.hearts--; run.falls++; run.hits++; run.flow = 0;
  ev(run, 'fall', { hearts: run.hearts });
  if (run.hearts <= 0) { run.over = true; ev(run, 'dead'); return; }
  run.x = (gap ? gap.x + gap.w : run.x) + 40;
  run.y = G - 150; run.vy = 0; run.ground = false; run.sliding = false; run.vine = null;
  run.inv = PHYS.invuln; run.airJumps = 1;
  ev(run, 'respawn');
}

function collide(run, dt) {
  const b = box(run), c = run.course, dashing = run.power.dash > 0;
  for (const e of c.ents) {
    if (e.x > run.x + 1400) break;
    // first sight of a new hazard: a one-line hint
    if (HAZ[e.t] && !run.hintsSeen[e.t] && e.x > run.x && e.x - run.x < run.speed * 1.5) { run.hintsSeen[e.t] = true; ev(run, 'hint', { kind: e.t }); }
    if (e.t === 'vine') {
      if (!run.vine && !run.ground && run.usedVine !== e && Math.abs(run.x - e.x) < VINE.grabX && b.t < e.ay + e.L + 20 && b.b > e.ay + 40) {
        run.vine = { ent: e, th: 0 }; run.usedVine = e; run.sliding = false;
        const ny = e.ay + e.L * Math.cos(Math.asin(Math.max(-0.95, Math.min(0.95, (run.x - e.x) / e.L)))) + PHYS.standH - 6;
        run.snap += run.y - ny; ev(run, 'grab'); addFlow(run, 2);
      }
      continue;
    }
    if (!HAZ[e.t] || e.t === 'gap' || e.hit || e.cleared) continue;
    // movers wake up when close and then close in
    if (e.vx) {
      if (!e.active && e.x - run.x <= e.trig) { e.active = true; ev(run, 'warn', { kind: e.t }); }
      if (e.active) e.x -= e.vx * dt;
    }
    const m = 4; // forgiving hit boxes
    const ox = b.r > e.x + m && b.l < e.x + e.w - m;
    if (ox) {
      const clear = HAZ[e.t].low ? b.t - e.y1 : e.y0 - b.b;
      e.minClear = e.minClear == null ? clear : Math.min(e.minClear, clear);
      if (b.b > e.y0 + m && b.t < e.y1 - m) {
        if (dashing) { e.hit = true; ev(run, 'smash', { kind: e.t, ex: e.x + e.w / 2 }); run.fruit += run.fruitValue; addFlow(run, 2); continue; }
        if (run.inv > 0) continue;
        e.hit = true; run.hearts--; run.hits++; run.flow = 0; run.inv = PHYS.invuln;
        ev(run, 'hit', { kind: e.t, hearts: run.hearts, ex: e.x + e.w / 2 });
        if (run.hearts <= 0) { run.over = true; ev(run, 'dead'); return; }
        continue;
      }
    }
    if (e.x + e.w < b.l) {
      e.cleared = true; run.clears++; addFlow(run, 2);
      const near = e.minClear != null && e.minClear < 14 && run.inv <= 0;
      if (near) { run.nears++; addFlow(run, 2); }
      ev(run, 'clear', { kind: e.t, near });
    }
  }
}

function pickups(run, dt) {
  const b = box(run), c = run.course, mag = run.power.magnet > 0;
  const cx = run.x, cy = (b.t + b.b) / 2;
  for (const f of c.fruit) {
    if (f.got || f.x > run.x + 400) continue;
    if (f.x < run.x - 300) continue;
    if (mag) {
      const dx = cx - f.x, dy = cy - f.y, d = Math.hypot(dx, dy);
      if (d < 190) { const k = Math.min(1, (900 * dt) / Math.max(1, d)); f.x += dx * k + run.speed * dt; f.y += dy * k; }
    }
    if (f.x + 11 > b.l - 6 && f.x - 11 < b.r + 6 && f.y + 11 > b.t - 4 && f.y - 11 < b.b + 2) {
      f.got = true; run.fruit += f.v * run.fruitValue; addFlow(run, 1);
      ev(run, 'fruit', { v: f.v, fx: f.x, fy: f.y });
    }
  }
  for (const e of c.ents) {
    if ((e.t !== 'power' && e.t !== 'heart') || e.got || e.x > run.x + 60) continue;
    if (Math.abs(e.x - run.x) < 16 + PHYS.halfW && e.y + 16 > b.t && e.y - 16 < b.b) {
      e.got = true;
      if (e.t === 'heart') { run.hearts = Math.min(run.maxHearts, run.hearts + 1); ev(run, 'heart'); }
      else {
        run.power[e.p] = POWERS[e.p].dur[run.powerLv[e.p] || 0]; ev(run, 'power', { p: e.p });
        if (!run.hintsSeen[e.p]) { run.hintsSeen[e.p] = true; ev(run, 'hint', { kind: e.p }); }
      }
    }
  }
}

// Stars for a finished trail: finish, fruit share, no hits.
export function starsFor(run) {
  if (!run.done || run.spec.mode !== 'trail') return [false, false, false];
  const total = run.course.fruitTotal * run.fruitValue;
  return [true, total > 0 && run.fruit >= Math.ceil(total * FRUIT_GOAL), run.hits === 0];
}
export { TRAILS };
