// Fin Dash's rules: the seeded course generator and the fish's swimming,
// collisions and pickups. Pure (no DOM, no audio), so node tests and the
// headless bot can drive it. world.js turns its events into sound and pictures.
import { TOP, G, PX_PER_M, PHYS, HAZ, DIVES, RIPTIDE, ENDLESS, ZONE_ORDER, POWERS, PEARL_GOAL } from './data.js';

export const STEP = 1 / 120;  // fixed physics step
const PX = PX_PER_M;
const TAU = Math.PI * 2;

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
export function dailySeed(dateStr) { return hashStr('fin-daily:' + dateStr); }
function pick(r, weights) {
  const keys = Object.keys(weights), tot = keys.reduce((a, k) => a + weights[k], 0);
  let v = r() * tot;
  for (const k of keys) { v -= weights[k]; if (v < 0) return k; }
  return keys[keys.length - 1];
}
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));

// ---------- speed, lane width, spare time and zone along the course ----------
function along(spec, x) { return clamp(x / (spec.dive.len * PX), 0, 1); }
function endlessK(spec, x) { return (speedAt(spec, x) - ENDLESS.speed0) / (ENDLESS.speedMax - ENDLESS.speed0); }
export function speedAt(spec, x) {
  if (spec.mode === 'dive') { const d = spec.dive; return (d.speed[0] + (d.speed[1] - d.speed[0]) * along(spec, x)) * (spec.riptide ? RIPTIDE.speed : 1); }
  return ENDLESS.speedMax - (ENDLESS.speedMax - ENDLESS.speed0) * Math.exp(-ENDLESS.speedK * Math.max(0, x));
}
export function gapAt(spec, x) {
  if (spec.mode === 'dive') { const d = spec.dive; return (d.gap[0] + (d.gap[1] - d.gap[0]) * along(spec, x)) * (spec.riptide ? RIPTIDE.gap : 1); }
  return ENDLESS.gap0 + (ENDLESS.gap1 - ENDLESS.gap0) * endlessK(spec, x);
}
export function reactAt(spec, x) {
  if (spec.mode === 'dive') return spec.dive.react * (spec.riptide ? RIPTIDE.react : 1);
  return ENDLESS.react0 + (ENDLESS.react1 - ENDLESS.react0) * endlessK(spec, x);
}
export function squeezeAt(spec, x) {
  if (spec.mode === 'dive') return Math.min(1, spec.dive.squeeze + (spec.riptide ? 0.1 : 0));
  return ENDLESS.squeeze0 + (ENDLESS.squeeze1 - ENDLESS.squeeze0) * endlessK(spec, x);
}
export function zoneAt(spec, x) {
  if (spec.mode === 'dive') return spec.dive.zone;
  return ZONE_ORDER[Math.floor(Math.max(0, x) / (ENDLESS.zoneLen * PX)) % ZONE_ORDER.length];
}
function mixAt(spec, x) { return spec.mode === 'dive' ? spec.dive.mix : ENDLESS.mixes[zoneAt(spec, x)]; }
function powersAt(spec) { return spec.mode === 'dive' ? spec.dive.powers : ENDLESS.powers; }

// ---------- moving hazards: where they are at time t ----------
export function jellyY(e, t) { return e.y0 + e.amp * Math.sin((TAU * t) / e.period + e.ph); }
// an eel's reach, 0 (hidden) to 1 (fully out), and whether its eyes are glowing
export function eelState(e, t) {
  const H = HAZ.eel, P = e.period, lunge = 0.12, hide = P - H.warn - lunge - H.out - H.back;
  let k = (((t + e.ph) % P) + P) % P;
  if (k < hide) return { f: 0, warn: false };
  k -= hide; if (k < H.warn) return { f: 0.06 * (k / H.warn), warn: true };
  k -= H.warn; if (k < lunge) return { f: 0.06 + 0.94 * (k / lunge), warn: false, lunge: true };
  k -= lunge; if (k < H.out) return { f: 1, warn: false };
  k -= H.out; return { f: 1 - k / H.back, warn: false };
}
export function pufferR(e, t) {
  const P = HAZ.puffer;
  if (e.trigT == null) return P.r0;
  const k = t - e.trigT;
  if (k < P.wobble) return P.r0;
  if (k < P.wobble + P.swell) { const q = (k - P.wobble) / P.swell; return P.r0 + (P.r1 - P.r0) * (1 - (1 - q) * (1 - q)); }
  if (k < P.wobble + P.swell + P.hold) return P.r1;
  const q = Math.min(1, (k - P.wobble - P.swell - P.hold) / 0.6);
  return P.r1 + (P.r0 - P.r1) * q;
}

// ---------- the course ----------
// spec: { mode: 'dive' | 'endless' | 'daily', dive, riptide, seed }
export function makeCourse(spec) {
  const seed = spec.seed != null ? spec.seed : spec.mode === 'dive' ? spec.dive.seed * 7919 + (spec.riptide ? 5 : 0) : 1;
  const c = {
    spec, r: rng(seed), ents: [], pearls: [], lanes: [], cursor: 760, lastEnd: 420, laneY: (TOP + G) / 2,
    lenPx: spec.mode === 'dive' ? spec.dive.len * PX : Infinity, pearlTotal: 0, nextHeart: ENDLESS.heartEvery * PX, last: '',
  };
  if (spec.mode === 'dive') extend(c, c.lenPx);
  else extend(c, 4000);
  return c;
}

// How far the fish sinks in t seconds from a standstill (it speeds up toward
// gravity / drag), with a safety factor: the most the lane may drop in t.
export function sinkIn(t) { const k = PHYS.drag, vt = PHYS.gravity / k; return PHYS.sinkSafe * vt * (t - (1 - Math.exp(-k * t)) / k); }

// the lane's allowed centre range for a pattern
function laneRange(gap, kind) {
  const m = kind === 'gate' ? 26 : kind === 'eel' ? 72 : 8;
  return [TOP + gap / 2 + m, G - gap / 2 - m];
}

// Generate patterns until the cursor passes toX (dives stop 500 px short of the finish).
export function extend(c, toX) {
  const stop = Math.min(toX, c.lenPx - 500);
  while (c.cursor < stop) {
    const x = c.cursor, s = speedAt(c.spec, x), r = c.r, gap = gapAt(c.spec, x);
    let kind = pick(r, mixAt(c.spec, x));
    if (kind === 'current' && c.last === 'current') kind = 'gate';
    // pick the next lane centre within reach of the last one
    const dt = Math.max(0, x - 40 - c.lastEnd) / s; // patterns can start up to 40 px before x
    const [lo, hi] = laneRange(gap, kind);
    const minY = Math.max(lo, c.laneY - PHYS.climb * dt), maxY = Math.min(hi, c.laneY + sinkIn(dt));
    let y = minY + r() * (maxY - minY);
    if (minY > maxY) { // the lane can't move far enough for this pattern: a current to ride instead
      kind = 'current'; const [a, b] = laneRange(gap, 'gate'); y = clamp(c.laneY, a, b);
    }
    const fromY = c.laneY;
    const res = place(c, kind, x, y, gap, s);
    if (!res) { c.cursor += s * 0.3; continue; }
    pearlRun(c, c.lastEnd, fromY, res.start, res.y, s);
    c.lanes.push({ x0: res.start, x1: res.end, y: res.y, y1: res.outY != null ? res.outY : res.y, gap, kind });
    c.last = kind; c.laneY = res.outY != null ? res.outY : res.y; c.lastEnd = res.end;
    // the next pattern starts after the spare time, plus a little variety
    c.cursor = res.end + s * (reactAt(c.spec, x) + r() * 0.45) + 40; // + the most any pattern starts before its x
    // power-ups and hearts in the open water before the next pattern
    const midX = (res.end + c.cursor) / 2;
    const pw = powersAt(c.spec);
    if (c.spec.mode !== 'dive' && midX >= c.nextHeart) { c.nextHeart += ENDLESS.heartEvery * PX; c.ents.push({ t: 'heart', x: midX, x0: midX - 20, x1: midX + 20, y: c.laneY }); }
    else if (pw.length && r() < 0.12) c.ents.push({ t: 'power', p: pw[Math.floor(r() * pw.length)], x: midX, x0: midX - 20, x1: midX + 20, y: c.laneY });
  }
  if (c.lenPx < Infinity && c.cursor >= stop && !c.closed) {
    c.closed = true;
    pearlRun(c, c.lastEnd, c.laneY, c.lenPx - 60, (TOP + G) / 2, speedAt(c.spec, c.lastEnd));
  }
  c.ents.sort((a, b) => a.x0 - b.x0);
}

// a trail of pearls easing from one lane to the next through open water
function pearlRun(c, x0, y0, x1, y1, s) {
  const span = x1 - x0;
  if (span < 80 || c.r() < 0.25) return;
  const n = Math.floor((span - 40) / 36);
  for (let i = 0; i <= n; i++) {
    const k = n ? i / n : 0, e = k * k * (3 - 2 * k), x = x0 + 20 + k * (span - 40);
    addPearl(c, x, y0 + (y1 - y0) * e, 1, 'run');
  }
}
function addPearl(c, x, y, v, k) { c.pearls.push({ x, y, v, got: false, k }); c.pearlTotal += v; }

// Each place() builds a pattern around the safe lane centred on y and returns
// where it starts and ends, and the lane on the way out.
function place(c, kind, x, y, gap, s) {
  const r = c.r, E = c.ents, half = gap / 2, sq = squeezeAt(c.spec, x);
  const lanePearls = (x0, x1, yy) => { for (let px = x0; px <= x1; px += 36) addPearl(c, px, yy, 1, 'lane'); };
  // a big pearl at the risky edge of the lane: worth five for a near miss
  const bait = (px, side) => addPearl(c, px, y + side * (half - PHYS.r - 10), 5, 'bait');
  switch (kind) {
    case 'gate': {
      const w = HAZ.gate.w;
      E.push({ t: 'gate', x, x0: x, x1: x + w, gy: y, gap, w, v: r() });
      if (r() < 0.75) lanePearls(x + 10, x + w - 10, y);
      return { start: x, end: x + w, y };
    }
    case 'urchin': {
      const R = HAZ.urchin.r, up = y - half - R, dn = y + half + R;
      const okUp = up - R > TOP - 6, okDn = dn + R < G + 6;
      const pair = okUp && okDn && r() < 0.3 + sq * 0.6, stagger = pair ? Math.round(r() * 60) : 0;
      let any = false;
      if (okUp && (pair || !okDn || r() < 0.5)) { E.push({ t: 'urchin', x, x0: x - R, x1: x + R, y: up, r: R, v: r() }); any = true; }
      if (okDn && (pair || !any)) { E.push({ t: 'urchin', x: x + stagger, x0: x + stagger - R, x1: x + stagger + R, y: dn, r: R, v: r() }); any = true; }
      if (!any) return null;
      if (r() < 0.4) bait(x + stagger / 2, okUp && (!okDn || r() < 0.5) ? -1 : 1);
      else if (r() < 0.6) lanePearls(x - 18, x + stagger + 18, y);
      return { start: x - R, end: x + stagger + R, y };
    }
    case 'jelly': {
      const J = HAZ.jelly, period = 2.2 + r() * 1.4;
      const roomUp = (y - half) - (TOP + 4), roomDn = (G - 4) - (y + half);
      const span = (room) => Math.min(80, (room - J.r * 2 - J.tail) / 2); // amplitude that fits
      const sides = [];
      if (span(roomUp) >= 18) sides.push(-1);
      if (span(roomDn) >= 18) sides.push(1);
      if (!sides.length) return null;
      const both = sides.length === 2 && r() < sq;
      const use = both ? sides : [sides[Math.floor(r() * sides.length)]];
      let n = 0;
      for (const side of use) {
        const amp = span(side < 0 ? roomUp : roomDn) * (0.7 + r() * 0.3);
        const y0 = side < 0 ? y - half - J.tail - J.r - amp : y + half + J.r + amp;
        const jx = x + n * 70;
        E.push({ t: 'jelly', x: jx, x0: jx - J.r - 6, x1: jx + J.r + 6, y0, amp, period, ph: r() * TAU, v: r() });
        n++;
      }
      if (r() < 0.5) bait(x + (n - 1) * 35, use[0]); else lanePearls(x - 20, x + (n - 1) * 70 + 20, y);
      return { start: x - J.r, end: x + (n - 1) * 70 + J.r, y };
    }
    case 'puffer': {
      const P = HAZ.puffer;
      const up = y - half - P.r1, dn = y + half + P.r1;
      const okUp = up - P.r1 > TOP - 30, okDn = dn + P.r1 < G + 30;
      if (!okUp && !okDn) return null;
      const both = okUp && okDn && r() < sq;
      const list = both ? [up, dn] : [okUp && (!okDn || r() < 0.5) ? up : dn];
      list.forEach((py, i) => { const px = x + i * 50; E.push({ t: 'puffer', x: px, x0: px - P.r1, x1: px + P.r1, y: py, v: r() }); });
      if (r() < 0.5) bait(x + (list.length - 1) * 25, list[0] < y ? -1 : 1); else lanePearls(x - 24, x + (list.length - 1) * 50 + 24, y);
      return { start: x - P.r1, end: x + (list.length - 1) * 50 + P.r1, y };
    }
    case 'eel': {
      const L = HAZ.eel, rock = 30;
      const topReach = (y - half) - (TOP + rock) - L.r - 2, botReach = (G - rock) - (y + half) - L.r - 2;
      const sides = [];
      if (topReach >= 34) sides.push('top');
      if (botReach >= 34) sides.push('bottom');
      if (!sides.length) return null;
      const side = sides[Math.floor(r() * sides.length)];
      const reach = Math.min(190, side === 'top' ? topReach : botReach);
      // time the lunge so it's mid-cycle when the fish arrives, give or take
      const ph = r() * L.period;
      E.push({ t: 'eel', x, x0: x - 30, x1: x + 30, side, reach, period: L.period, ph, v: r() });
      // deeper down, an urchin guards the other side of the lane
      const U = HAZ.urchin.r, uy = side === 'top' ? y + half + U : y - half - U;
      if (r() < sq && uy - U > TOP - 6 && uy + U < G + 6) E.push({ t: 'urchin', x: x + 10, x0: x + 10 - U, x1: x + 10 + U, y: uy, r: U, v: r() });
      if (r() < 0.45) bait(x, side === 'top' ? -1 : 1); else lanePearls(x - 30, x + 30, y);
      return { start: x - 30, end: x + 30, y };
    }
    case 'current': {
      const W = HAZ.current.w, w = W[0] + r() * (W[1] - W[0]);
      // push toward the side with more room, and trail pearls the way it pushes
      const dir = y < (TOP + G) / 2 ? (r() < 0.75 ? 1 : -1) : (r() < 0.75 ? -1 : 1);
      const [lo, hi] = laneRange(gap, 'gate');
      const outY = clamp(y + dir * (50 + r() * 40), lo, hi);
      E.push({ t: 'current', x, x0: x, x1: x + w, w, dir, v: r() });
      for (let px = x + 16; px <= x + w - 16; px += 34) { const k = (px - x) / w; addPearl(c, px, y + (outY - y) * k, 1, 'current'); }
      return { start: x, end: x + w, y, outY };
    }
  }
  return null;
}

// ---------- the run ----------
export function newRun(spec, opts) {
  opts = opts || {};
  const course = makeCourse(spec);
  const maxHearts = opts.maxHearts || 3;
  return {
    spec, course, x: 0, y: (TOP + G) / 2, vy: 0, speed: speedAt(spec, 0), t: 0, tap: false, swims: 0,
    hearts: maxHearts, maxHearts, inv: 0, hits: 0, pearls: 0, pearlValue: spec.mode === 'dive' && spec.riptide ? RIPTIDE.pearls : 1,
    power: { magnet: 0, shield: 0, surge: 0 }, powerLv: opts.powerLv || {}, flow: 0, nears: 0, cleared: 0,
    over: false, done: false, events: [], hintsSeen: Object.assign({}, opts.hintsSeen || {}), zone: zoneAt(spec, 0), lastM: 0, current: 0,
  };
}
export function press(run) { run.tap = true; }
export function flowLevel(f) { return f >= 24 ? 3 : f >= 12 ? 2 : f >= 5 ? 1 : 0; }
export function metres(run) { return Math.floor(run.x / PX); }
export function starsFor(run) {
  const total = run.course.pearlTotal * run.pearlValue;
  return [run.done, run.done && run.pearls >= Math.ceil(total * PEARL_GOAL), run.done && run.hits === 0];
}

// ---------- geometry ----------
function distRect(px, py, x0, y0, x1, y1) { const dx = Math.max(x0 - px, 0, px - x1), dy = Math.max(y0 - py, 0, py - y1); return Math.hypot(dx, dy); }
function distSeg(px, py, ax, ay, bx, by) {
  const vx = bx - ax, vy = by - ay, l2 = vx * vx + vy * vy;
  const k = l2 ? clamp(((px - ax) * vx + (py - ay) * vy) / l2, 0, 1) : 0;
  return Math.hypot(px - (ax + vx * k), py - (ay + vy * k));
}
// Clearance (px) between the fish's hit circle and a hazard at time t; <= 0 is a hit.
export function clearance(e, fx, fy, t) {
  const R = PHYS.r;
  switch (e.t) {
    case 'gate': {
      const a = distRect(fx, fy, e.x, TOP - 200, e.x + e.w, e.gy - e.gap / 2), b = distRect(fx, fy, e.x, e.gy + e.gap / 2, e.x + e.w, G + 200);
      return Math.min(a, b) - R;
    }
    case 'urchin': return Math.hypot(fx - e.x, fy - e.y) - e.r - R;
    case 'jelly': { const yb = jellyY(e, t), J = HAZ.jelly; return Math.min(Math.hypot(fx - e.x, fy - yb) - J.r, distSeg(fx, fy, e.x, yb, e.x, yb + J.tail) - 7) - R; }
    case 'puffer': return Math.hypot(fx - e.x, fy - e.y) - pufferR(e, t) - R;
    case 'eel': {
      const rockY0 = e.side === 'top' ? TOP - 60 : G - 30, rockY1 = e.side === 'top' ? TOP + 30 : G + 60;
      let d = distRect(fx, fy, e.x - 26, rockY0, e.x + 26, rockY1);
      const st = eelState(e, t);
      if (st.f > 0.02) {
        const base = e.side === 'top' ? TOP + 24 : G - 24, tip = e.side === 'top' ? TOP + 30 + e.reach * st.f : G - 30 - e.reach * st.f;
        d = Math.min(d, distSeg(fx, fy, e.x, base, e.x, tip) - HAZ.eel.r);
      }
      return d - R;
    }
  }
  return Infinity;
}
const HURTS = { gate: 1, urchin: 1, jelly: 1, puffer: 1, eel: 1 };

// ---------- one fixed step ----------
export function step(run, dt) {
  dt = dt || STEP;
  if (run.over || run.done) return;
  const c = run.course, spec = run.spec, ev = run.events;
  run.t += dt;
  if (c.lenPx === Infinity && run.x + 3200 > c.cursor) {
    extend(c, run.x + 4200);
    // drop what's long behind
    if (c.ents.length > 120) c.ents = c.ents.filter((e) => e.x1 > run.x - 600);
    if (c.pearls.length > 300) c.pearls = c.pearls.filter((p) => p.x > run.x - 600);
    if (c.lanes.length > 80) c.lanes = c.lanes.filter((l) => l.x1 > run.x - 600);
  }
  const surge = run.power.surge > 0;
  run.speed = speedAt(spec, run.x) * (surge ? POWERS.surge.speed : 1);
  // swim
  if (run.tap) { run.tap = false; run.vy = PHYS.swimV; run.swims++; ev.push({ e: 'swim', x: run.x, y: run.y }); }
  // currents
  run.current = 0;
  for (const e of c.ents) { if (e.x0 > run.x) break; if (e.t === 'current' && run.x < e.x1) run.current = e.dir; }
  const acc = PHYS.gravity + run.current * PHYS.currentAcc;
  run.vy += (acc - PHYS.drag * run.vy) * dt;
  run.y += run.vy * dt;
  if (run.y - PHYS.r < TOP) { run.y = TOP + PHYS.r; if (run.vy < -60) ev.push({ e: 'surface', x: run.x }); run.vy = Math.max(0, run.vy); }
  if (run.y + PHYS.r > G) { run.y = G - PHYS.r; if (run.vy > 40) ev.push({ e: 'bump', x: run.x, impact: run.vy }); run.vy = -PHYS.bounce; }
  run.x += run.speed * dt;
  // timers
  run.inv = Math.max(0, run.inv - dt);
  for (const p of Object.keys(run.power)) if (run.power[p] > 0) { run.power[p] -= dt; if (run.power[p] <= 0) { run.power[p] = 0; ev.push({ e: 'powerEnd', p }); if (p === 'surge') run.inv = Math.max(run.inv, 0.7); } }
  // hazards and pickups
  for (const e of c.ents) {
    if (e.x0 > run.x + 900) break;
    if (e.x1 < run.x - 200) continue;
    if ((HURTS[e.t] || e.t === 'current') && !run.hintsSeen[e.t] && e.x0 - run.x < 620) { run.hintsSeen[e.t] = true; ev.push({ e: 'hint', kind: e.t }); }
    if (e.t === 'puffer' && e.trigT == null && e.x - run.x < HAZ.puffer.trig) { e.trigT = run.t; ev.push({ e: 'puff', x: e.x, y: e.y }); }
    if (e.t === 'eel') { const st = eelState(e, run.t); if (st.lunge && !e.lunging && Math.abs(e.x - run.x) < 700) ev.push({ e: 'lunge', x: e.x }); e.lunging = !!st.lunge; }
    if (e.t === 'power' || e.t === 'heart') {
      if (!e.got && Math.abs(e.x - run.x) < 30 && Math.abs(e.y - run.y) < 34) {
        e.got = true;
        if (e.t === 'heart') { if (run.hearts < run.maxHearts) run.hearts++; ev.push({ e: 'heart' }); }
        else { run.power[e.p] = POWERS[e.p].dur[run.powerLv[e.p] || 0]; ev.push({ e: 'power', p: e.p }); if (!run.hintsSeen[e.p]) { run.hintsSeen[e.p] = true; ev.push({ e: 'hint', kind: e.p }); } }
      }
      continue;
    }
    if (!HURTS[e.t] || e.smashed) continue;
    if (run.x + PHYS.r + 40 < e.x0 || e.cleared) continue;
    const d = clearance(e, run.x, run.y, run.t);
    if (e.minD == null || d < e.minD) e.minD = d;
    if (d <= 0 && !e.hit) {
      const ex = clamp(run.x, e.x0, e.x1), ey = e.t === 'gate' ? (run.y < e.gy ? e.gy - e.gap / 2 : e.gy + e.gap / 2) : e.t === 'jelly' ? jellyY(e, run.t) : e.t === 'eel' ? run.y : e.y;
      if (surge) { e.smashed = true; e.smashT = run.t; ev.push({ e: 'smash', kind: e.t, ex, ey, dir: run.y < ey ? -1 : 1 }); run.pearls += run.pearlValue; continue; }
      if (run.inv > 0) continue;
      e.hit = true; e.hitT = run.t;
      run.vy = run.y < ey ? -PHYS.knock : PHYS.knock * 0.8;
      if (run.power.shield > 0) { run.power.shield = 0; run.inv = 0.9; ev.push({ e: 'pop', kind: e.t, ex, ey }); continue; }
      run.hearts--; run.hits++; run.inv = PHYS.invuln; run.flow = 0;
      ev.push({ e: 'hit', kind: e.t, ex, ey });
      if (run.hearts <= 0) { run.over = true; ev.push({ e: 'dead' }); return; }
    }
    if (run.x - PHYS.r > e.x1 && !e.cleared) {
      e.cleared = true;
      if (!e.hit) {
        const near = e.minD != null && e.minD < PHYS.near;
        const before = flowLevel(run.flow);
        run.flow += near ? 2 : 1; run.cleared++; if (near) run.nears++;
        ev.push({ e: 'clear', kind: e.t, near, x: e.x });
        const after = flowLevel(run.flow);
        if (after > before) ev.push({ e: 'flow', level: after });
      }
    }
  }
  // pearls: the magnet pulls them in
  const mag = run.power.magnet > 0 ? 170 : 0;
  for (const p of c.pearls) {
    if (p.got) continue;
    if (p.x > run.x + 260) break;
    if (p.x < run.x - 120) continue;
    const dx = run.x - p.x, dy = run.y - p.y, d = Math.hypot(dx, dy);
    if (mag && d < mag) { const k = Math.min(1, (700 * dt) / Math.max(1, d)); p.x += dx * k; p.y += dy * k; }
    // generous: a swimming fish bobs about 25 px either side of its line
    if (d < PHYS.r + (p.v > 1 ? 22 : 18)) { p.got = true; run.pearls += p.v * run.pearlValue; ev.push({ e: 'pearl', v: p.v, px: p.x, py: p.y }); }
  }
  // distance, zones, finish
  const m = metres(run);
  if (Math.floor(m / 100) > Math.floor(run.lastM / 100)) ev.push({ e: 'milestone', m: Math.floor(m / 100) * 100 });
  run.lastM = m;
  const z = zoneAt(spec, run.x);
  if (z !== run.zone) { run.zone = z; ev.push({ e: 'zone', zone: z }); }
  if (run.x >= c.lenPx) { run.done = true; ev.push({ e: 'finish' }); }
}
export { DIVES };
