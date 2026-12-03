// The rescue missions: a side region of savanna, the jeep you drive with a
// thumb stick, and three kinds of rescue. Pure: no DOM, so the bot can play
// them headless.
//
//   fire:  a grass fire moves across from the west. The herd flees from the
//          jeep (and the flames); drive behind it and push it through the
//          gap in the thorn line to safe ground by the river. HORN scares
//          everything near into a run. A calf may freeze in panic: sit still
//          close by until it calms.
//   mud:   a calf is stuck in drying mud. Park on the firm ring, then hold
//          WINCH: keep the line's tension in the green, and ease off when the
//          calf thrashes (it warns first) or the line slips.
//   track: an injured animal left prints, broken grass and fur that fade
//          from the oldest end. Follow them, find it, and DART it from the
//          green ring: too close and it bolts.
//
// stepMission(m, input, dt): input is { x, y } (the stick, -1..1), `act`
// (the action button held) and `press` (pressed this step). Events go to
// m.events for sound and sparkle; m.done and m.out say how it ended.
import { SPECIES, MISSIONS } from './data.js';
import { rng } from './grid.js';
import { ACT_LEN } from './animals.js';

export const JEEP = { max: 150, accel: 240, brake: 420, turn: 3.4, r: 15, fuel: 100, burn: 0.95, fumes: 0.42 };
export const FIRE = { flee: 200, fireFlee: 170, horn: 290, hornCd: 3.2, calm: 1.5, calmDist: 125, calmSpeed: 38, need: 0.6 };
export const WINCH = { pull: 0.62, ease: 1.0, surge: 1.2, green: [0.42, 0.82], red: 0.9, slipAfter: 0.45, rate: 0.078, warn: 0.75, slipLoss: 0.16 };
export const TRACK = { see: 230, look: 430, lookT: 2.4, lookCd: 6, spot: 300, bolt: 112, range: [112, 250], steady: 40, darts: 3, fade: [24, 18] };

const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const angDiff = (a, b) => { let d = a - b; while (d > Math.PI) d -= Math.PI * 2; while (d < -Math.PI) d += Math.PI * 2; return d; };

export function makeMission(call) {
  const r = rng(call.seed || 1);
  const m = {
    type: call.type, call, species: call.species, r, t: 0, limit: MISSIONS[call.type].limit, w: 1200, h: 700,
    jeep: { x: 0, y: 0, h: 0, speed: 0, face: 1, fuel: JEEP.fuel, bump: 0, bumpCd: 0, wheel: 0, anchored: false, thumpCd: 0 },
    solids: [], bumps: [], tall: [], beasts: [], events: [], done: false, out: null, actCd: 0, ids: 0, stage: 'go', river: null, mud: null,
  };
  if (call.type === 'fire') buildFire(m); else if (call.type === 'mud') buildMud(m); else buildTrack(m);
  return m;
}

// ---------- the ground ----------
// where the jeep is slowed: mud (a lot), tall grass (a little)
export function surface(m, x, y) {
  if (m.mud) { const ex = (x - m.mud.x) / m.mud.rx, ey = (y - m.mud.y) / m.mud.ry; if (ex * ex + ey * ey < 1) return 0.3; }
  for (const g of m.tall) { const ex = (x - g.x) / g.rx, ey = (y - g.y) / g.ry; if (ex * ex + ey * ey < 1) return 0.8; }
  return 1;
}
export const riverX = (m, y) => m.river.x0 + 18 * Math.sin(y * 0.01 + m.river.p) + 8 * Math.sin(y * 0.031 + m.river.p * 2);
// keep a body of radius r out of solids, the river and off the map's edges
function collide(m, x, y, r) {
  let hit = false;
  for (const s of m.solids) {
    const dx = x - s.x, dy = y - s.y;
    if (Math.abs(dx) > r + s.r || Math.abs(dy) > r + s.r) continue;
    const d = Math.hypot(dx, dy), min = r + s.r;
    if (d < min) { const k = d > 0.01 ? 1 / d : 0; x = s.x + (d > 0.01 ? dx * k : 1) * min; y = s.y + dy * k * min; hit = true; }
  }
  if (m.river) { const lim = riverX(m, y) - m.river.half - r * 0.4; if (x > lim) { x = lim; hit = true; } }
  const nx = clamp(x, r, m.w - r), ny = clamp(y, r + 8, m.h - r);
  if (nx !== x || ny !== y) hit = true;
  return { x: nx, y: ny, hit };
}
// scatter scenery, keeping clear of `keep(x, y)` (true where it must not go)
function scatter(m, kind, n, keep) {
  const r = m.r;
  for (let k = 0, tries = 0; k < n && tries < n * 30; tries++) {
    const x = 30 + r() * (m.w - 60), y = 30 + r() * (m.h - 60);
    if (keep(x, y)) continue;
    if (kind === 'tall') m.tall.push({ x, y, rx: 50 + r() * 60, ry: 26 + r() * 26, v: r() });
    else if (kind === 'bump') m.bumps.push({ x, y, r: 9, v: r() });
    else {
      const rad = kind === 'tree' ? 15 : kind === 'rock' ? 14 : 11 + r() * 4;
      if (m.solids.some((s) => Math.hypot(s.x - x, s.y - y) < s.r + rad + 26)) continue;
      m.solids.push({ x, y, r: rad, kind, v: r() });
    }
    k++;
  }
}

// ---------- the jeep ----------
function stepJeep(m, inp, dt) {
  const j = m.jeep;
  const ix = inp.x || 0, iy = inp.y || 0;
  const mag = j.anchored ? 0 : Math.min(1, Math.hypot(ix, iy));
  const top = JEEP.max * surface(m, j.x, j.y) * (j.fuel > 0 ? 1 : JEEP.fumes);
  let target = 0;
  if (mag > 0.12) {
    const d = angDiff(Math.atan2(iy, ix), j.h);
    const rate = JEEP.turn * (0.5 + 0.5 * Math.min(1, j.speed / 50));
    j.h += clamp(d, -rate * dt, rate * dt);
    target = top * mag * (Math.abs(d) > 1.6 ? 0.25 : 1); // a sharp about-turn slows you
    j.fuel = Math.max(0, j.fuel - JEEP.burn * mag * dt);
  }
  const a = target > j.speed ? JEEP.accel : JEEP.brake;
  j.speed += clamp(target - j.speed, -a * dt, a * dt);
  if (j.speed > top) j.speed = Math.max(top, j.speed - JEEP.brake * dt);
  const p = collide(m, j.x + Math.cos(j.h) * j.speed * dt, j.y + Math.sin(j.h) * j.speed * dt, JEEP.r);
  j.thumpCd -= dt;
  if (p.hit && j.speed > 55 && j.thumpCd <= 0) { m.events.push({ kind: 'thump', x: p.x, y: p.y }); j.thumpCd = 0.6; j.bump = 0.3; }
  if (p.hit) j.speed *= Math.pow(0.2, dt);
  j.x = p.x; j.y = p.y;
  // bumps: termite mounds and ruts throw the jeep about and slow it
  j.bumpCd -= dt; if (j.bump > 0) j.bump = Math.max(0, j.bump - dt);
  if (j.speed > 45 && j.bumpCd <= 0) for (const b of m.bumps) if (Math.abs(b.x - j.x) < b.r + 10 && Math.abs(b.y - j.y) < b.r + 8) { j.bump = 0.4; j.bumpCd = 0.5; j.speed *= 0.72; m.events.push({ kind: 'bump', x: j.x, y: j.y }); break; }
  if (Math.abs(Math.cos(j.h)) > 0.25) j.face = Math.cos(j.h) > 0 ? 1 : -1;
  j.wheel = (j.wheel + j.speed * dt / 9) % (Math.PI * 2);
}

// ---------- animals in a mission ----------
function beast(m, species, calf, x, y, extra) {
  const r = m.r;
  return {
    id: ++m.ids, species, calf, sex: r() < 0.5 ? 'f' : 'm', age: calf ? 0.5 : 6, x, y, vx: 0, vy: 0, face: r() < 0.5 ? -1 : 1, speed: 0, gait: r(),
    state: 'graze', st: 0, alert: 0, blink: r() * 3, act: null, actT: 0, nextAct: 1 + r() * 3, seed: (r() * 1e9) | 0,
    health: 1, stress: 0, lie: false, rig: null, mum: 0, ...extra,
  };
}
// gait, face, state and idle one-shots, from the velocity
function animate(m, a, dt, still = 'graze') {
  const sp = SPECIES[a.species];
  a.speed = Math.hypot(a.vx, a.vy);
  if (Math.abs(a.vx) > 3) a.face = a.vx > 0 ? 1 : -1;
  const stride = (a.speed > sp.walk * 1.6 ? sp.runStride : sp.stride) * (a.calf ? 0.72 : 1);
  a.gait = (a.gait + (a.speed * dt) / stride) % 1;
  a.state = a.speed > sp.walk * 1.6 ? 'run' : a.speed > 3 ? 'walk' : still;
  a.blink -= dt; if (a.blink < -0.14) a.blink = 1.2 + m.r() * 3.5;
  if (a.act) { a.actT += dt; if (a.actT > ACT_LEN[a.act]) a.act = null; }
  a.nextAct -= dt;
  if (!a.act && a.nextAct <= 0 && a.speed < 3) { const l = ['flick', 'twitch', 'look', 'flick']; a.act = l[(m.r() * l.length) | 0]; a.actT = 0; a.nextAct = 2 + m.r() * 4; }
}
function steer(m, a, fx, fy, want, dt, acc = 5) {
  const d = Math.hypot(fx, fy);
  const tx = d > 0.05 ? (fx / d) * want : 0, ty = d > 0.05 ? (fy / d) * want : 0;
  const k = Math.min(1, dt * acc);
  a.vx += (tx - a.vx) * k; a.vy += (ty - a.vy) * k;
  const p = collide(m, a.x + a.vx * dt, a.y + a.vy * dt, a.calf ? 7 : 11);
  a.x = p.x; a.y = p.y;
}

// =================== fire ===================
export const fireX = (m, y) => m.fire.x + 34 * Math.sin(y * 0.011 + m.fire.p[0]) + 16 * Math.sin(y * 0.027 + m.fire.p[1]);
function buildFire(m) {
  const r = m.r;
  m.w = 1500; m.h = 720;
  m.river = { x0: m.w - 120, half: 40, p: r() * 6 };
  const gy = 250 + r() * 220;
  m.thorn = { x: 1060, gap: [gy - 95, gy + 95] };
  for (let y = 14; y < m.h; y += 30) if (y < m.thorn.gap[0] || y > m.thorn.gap[1]) m.solids.push({ x: m.thorn.x + (r() - 0.5) * 12, y, r: 19, kind: 'thorn', v: r() });
  m.safe = { x: (m.thorn.x + m.river.x0 - 40) / 2 + 10, y: gy, rx: (m.river.x0 - 40 - m.thorn.x) / 2 - 6, ry: 200 };
  m.fire = { x: -70, v: (m.thorn.x + 40) / m.limit, p: [r() * 6, r() * 6] };
  const keep = (x, y) => (x > 380 && x < 760 && Math.abs(y - gy) < 190) || Math.abs(x - m.thorn.x) < 70 || x > m.river.x0 - 70 || (x < 420 && Math.abs(y - gy) < 80);
  scatter(m, 'tree', 9, keep); scatter(m, 'bush', 16, keep); scatter(m, 'rock', 5, keep);
  scatter(m, 'bump', 18, (x, y) => keep(x, y) && x < 1000); scatter(m, 'tall', 9, (x) => x > 1000);
  const sp = m.species, [na, nc] = sp === 'warthog' ? [3, 3] : [5, 2];
  const herd = [];
  for (let k = 0; k < na + nc; k++) {
    const calf = k >= na, a = beast(m, sp, calf, 560 + (r() - 0.5) * 150, gy + (r() - 0.5) * 200);
    if (k === 0) a.sex = 'f';
    herd.push(a);
  }
  for (const a of herd) if (a.calf) a.mum = herd[0].id;
  m.beasts = herd;
  m.total = herd.length;
  m.frozenAt = 5 + r() * 4;
  m.jeep.x = 300; m.jeep.y = gy; m.jeep.h = 0;
}
function stepFire(m, inp, dt) {
  const f = m.fire, j = m.jeep, herd = m.beasts;
  f.x += f.v * dt;
  m.actCd -= dt;
  if (inp.press && m.actCd <= 0) {
    m.actCd = FIRE.hornCd;
    m.events.push({ kind: 'horn', x: j.x, y: j.y });
    for (const a of herd) if (!a.safe && !a.lost && Math.hypot(a.x - j.x, a.y - j.y) < FIRE.horn) { if (a.frozen) a.calm = 0; else a.scare = 1.2; }
  }
  const live = herd.filter((a) => !a.safe && !a.lost);
  // one calf freezes in the smoke, a little way in
  if (!m.froze && m.t > m.frozenAt) {
    m.froze = true;
    const c = live.filter((a) => a.calf).sort((p, q) => p.x - q.x)[0];
    if (c) { c.frozen = true; c.calm = 0; m.events.push({ kind: 'freeze', a: c, x: c.x, y: c.y }); }
  }
  const moving = live.filter((a) => !a.frozen);
  const cx = moving.reduce((s, a) => s + a.x, 0) / Math.max(1, moving.length), cy = moving.reduce((s, a) => s + a.y, 0) / Math.max(1, moving.length);
  for (const a of herd) {
    const sp = SPECIES[a.species];
    if (a.lost) { // gone off through the smoke: it runs on, out of the region
      a.vx = 20; a.vy = a.escape * sp.run * 0.8; a.x += a.vx * dt; a.y += a.vy * dt; a.gone = a.y < -80 || a.y > m.h + 80;
      animate(m, a, dt); continue;
    }
    if (!a.safe && fireX(m, a.y) > a.x - 6) {
      a.lost = true; a.frozen = false; a.escape = a.y < m.h / 2 ? -1 : 1;
      m.events.push({ kind: 'lost', a, x: a.x, y: a.y }); continue;
    }
    if (a.safe) { // graze about on safe ground
      a.wT = (a.wT || 0) - dt;
      if (a.wT <= 0 || !a.goal) { a.wT = 2 + m.r() * 4; a.goal = { x: m.safe.x + (m.r() - 0.4) * m.safe.rx, y: m.safe.y + (m.r() - 0.5) * m.safe.ry * 1.4 }; }
      const dx = a.goal.x - a.x, dy = a.goal.y - a.y, d = Math.hypot(dx, dy);
      steer(m, a, dx, dy, d > 12 ? sp.walk * 0.8 : 0, dt, 3);
      if (a.x < m.thorn.x + 30) a.x = m.thorn.x + 30;
      animate(m, a, dt); continue;
    }
    if (a.frozen) {
      const jd = Math.hypot(j.x - a.x, j.y - a.y);
      if (jd < FIRE.calmDist && j.speed < FIRE.calmSpeed) a.calm += dt; else a.calm = Math.max(0, a.calm - dt * 0.6);
      if (a.calm >= FIRE.calm) { a.frozen = false; m.events.push({ kind: 'calm', a, x: a.x, y: a.y }); }
      a.stress = 1; a.alert = 0.5;
      steer(m, a, 0, 0, 0, dt);
      animate(m, a, dt, 'alert');
      if (a.frozen && Math.sin(m.t * 30 + a.seed) > 0.6) a.x += Math.sin(m.t * 70) * 0.4; // trembling
      continue;
    }
    let fx = 0, fy = 0, run = 0;
    const dx = a.x - j.x, dy = a.y - j.y, d = Math.hypot(dx, dy) || 1;
    if (d < FIRE.flee) { const k = 1 - d / FIRE.flee; fx += (dx / d) * k * 2.4; fy += (dy / d) * k * 2.4; run = Math.max(run, k * 1.4); }
    if (a.scare > 0) { a.scare -= dt; fx += (dx / d) * 1.6; fy += (dy / d) * 1.6; run = Math.max(run, 1); }
    const gap = a.x - fireX(m, a.y);
    // the smoke panics them: they bolt every which way, mostly along the flames
    if (gap < FIRE.fireFlee) { const k = 1 - Math.max(0, gap) / FIRE.fireFlee; fx += k * 0.55; fy += Math.sin(m.t * 0.9 + a.seed) * k * 1.6; run = Math.max(run, 0.5 + 0.6 * k); }
    // and they shy away from the thorns unless something drives them on
    const tg = m.thorn.x - a.x, inGap = a.y > m.thorn.gap[0] + 10 && a.y < m.thorn.gap[1] - 10;
    if (tg < 110 && tg > -10 && !(inGap && d < FIRE.flee)) fx -= (1 - Math.max(0, tg) / 110) * (d < FIRE.flee ? 0.5 : 1.3);
    // stay with the herd; calves with their mothers
    const mum = a.calf && herd.find((b) => b.id === a.mum && !b.lost && !b.safe && !b.frozen);
    const gx = mum ? mum.x : cx, gy2 = mum ? mum.y : cy, gd = Math.hypot(gx - a.x, gy2 - a.y);
    if (gd > (mum ? 26 : 60)) { const k = mum ? 1.1 : 0.6; fx += ((gx - a.x) / gd) * k; fy += ((gy2 - a.y) / gd) * k; }
    for (const b of herd) { if (b === a || b.lost) continue; const ex = a.x - b.x, ey = a.y - b.y, e = Math.hypot(ex, ey); if (e < 26 && e > 0.01) { fx += (ex / e) * (1 - e / 26) * 1.5; fy += (ey / e) * (1 - e / 26) * 1.5; } }
    if (run < 0.15) { // calm: drift and graze
      a.wT = (a.wT || 0) - dt;
      if (a.wT <= 0) { a.wT = 2 + m.r() * 3; a.wd = m.r() < 0.5 ? null : m.r() * Math.PI * 2; }
      if (a.wd != null) { fx += Math.cos(a.wd) * 0.3; fy += Math.sin(a.wd) * 0.3; }
    }
    const top = a.calf ? sp.calfRun : sp.run;
    const want = run > 0.15 ? top * (0.45 + 0.5 * Math.min(1, run)) : Math.hypot(fx, fy) > 0.25 ? sp.walk * 0.9 : 0;
    steer(m, a, fx, fy, want, dt);
    a.stress = Math.min(1, run);
    if (a.x > m.thorn.x + 34) { a.safe = true; a.scare = 0; m.events.push({ kind: 'safe', a, x: a.x, y: a.y }); }
    animate(m, a, dt);
  }
  m.saved = herd.filter((a) => a.safe).length;
  const left = herd.filter((a) => !a.safe && !a.lost).length;
  if (!left || m.t >= m.limit) {
    for (const a of herd) if (!a.safe && !a.lost) { a.lost = true; a.escape = a.y < m.h / 2 ? -1 : 1; }
    end(m, m.saved >= Math.ceil(m.total * FIRE.need));
  }
}
function fireOut(m) {
  const sp = SPECIES[m.species], herd = m.beasts, saved = herd.filter((a) => a.safe);
  // the frozen calf and its mother come home for a check-up; else a mother and her young
  let mum = saved.find((a) => !a.calf && herd.some((c) => c.calf && c.mum === a.id && c.safe)) || saved.find((a) => !a.calf);
  const calves = saved.filter((a) => a.calf && mum && a.mum === mum.id);
  const home = [];
  if (mum) home.push({ species: m.species, calf: false, sex: 'f' });
  for (const c of calves.slice(0, m.species === 'warthog' ? 2 : 1)) home.push({ species: m.species, calf: true });
  return { home, line: `Herded ${saved.length} of ${herd.length} ${sp.plural} through the thorn gap ahead of the fire at ${m.call.place}.`, quality: saved.length / herd.length };
}

// =================== mud ===================
function buildMud(m) {
  const r = m.r;
  m.w = 1100; m.h = 640;
  m.mud = { x: 650, y: 330, rx: 230, ry: 125 };
  const calf = beast(m, m.species, true, m.mud.x + 20, m.mud.y + 12, { face: -1, health: 0.45, sunk: 1 });
  m.calf = calf; m.beasts = [calf];
  m.ring = { x: m.mud.x - m.mud.rx - 82, y: m.mud.y + 6, r: 40 };
  m.winch = { T: 0, P: 0, strain: 0, surge: 0, warn: 0, next: 2.2, slips: 0, freeT: 0 };
  const keep = (x, y) => { const ex = (x - m.mud.x) / (m.mud.rx + 70), ey = (y - m.mud.y) / (m.mud.ry + 60); return ex * ex + ey * ey < 1 || Math.hypot(x - m.ring.x, y - m.ring.y) < 110 || (x < 330 && y > 380); };
  scatter(m, 'tree', 8, keep); scatter(m, 'bush', 14, keep); scatter(m, 'rock', 6, keep); scatter(m, 'bump', 12, keep); scatter(m, 'tall', 7, keep);
  m.jeep.x = 120; m.jeep.y = 520; m.jeep.h = -0.5;
  m.stage = 'drive';
}
export const inGreen = (T) => T >= WINCH.green[0] && T <= WINCH.green[1];
function stepMud(m, inp, dt) {
  const j = m.jeep, w = m.winch, a = m.calf;
  if (m.stage === 'drive') {
    if (Math.hypot(j.x - m.ring.x, j.y - m.ring.y) < m.ring.r && j.speed < 14) {
      m.stage = 'winch'; j.anchored = true; j.speed = 0; j.face = a.x > j.x ? 1 : -1;
      m.events.push({ kind: 'hook', x: j.x, y: j.y });
    }
  } else if (m.stage === 'winch') {
    w.next -= dt;
    if (w.warn > 0) { w.warn -= dt; if (w.warn <= 0) { w.surge = 0.4; m.events.push({ kind: 'surge', x: a.x, y: a.y }); } }
    else if (w.surge > 0) { w.surge -= dt; w.T += WINCH.surge * dt; }
    else if (w.next <= 0) { w.warn = WINCH.warn; w.next = WINCH.warn + 0.4 + 2.2 + m.r() * 1.6; m.events.push({ kind: 'warn', x: a.x, y: a.y }); }
    w.T = clamp(w.T + (inp.act ? WINCH.pull : -WINCH.ease) * dt, 0, 1.05);
    if (inp.act && inGreen(w.T)) w.P = Math.min(1, w.P + WINCH.rate * dt * (w.surge > 0 ? 0.5 : 1));
    if (w.T > WINCH.red) w.strain += dt; else w.strain = Math.max(0, w.strain - dt * 2);
    if (w.strain > WINCH.slipAfter) {
      w.P = Math.max(0, w.P - WINCH.slipLoss); w.T = 0.15; w.strain = 0; w.slips++;
      m.events.push({ kind: 'slip', x: a.x, y: a.y });
    }
    if (w.P >= 1) { m.stage = 'free'; m.events.push({ kind: 'free', x: a.x, y: a.y }); }
  } else if (m.stage === 'free') {
    w.freeT += dt; w.T = Math.max(0, w.T - dt * 2);
    if (w.freeT > 1.8) { end(m, true); return; }
  }
  // the calf: sunk to the shoulders, pulled out along the line as it comes
  const edge = { x: m.mud.x - m.mud.rx + 18, y: m.mud.y + 10 };
  const k = m.stage === 'free' ? Math.min(1, 0.5 + w.freeT * 0.5) : w.P * 0.5;
  a.x = m.mud.x + 20 + (edge.x - m.mud.x - 20) * k; a.y = m.mud.y + 12 + (edge.y - m.mud.y - 12) * k;
  a.sunk = m.stage === 'free' ? Math.max(0, 1 - w.freeT * 0.8) : 1 - w.P * 0.35;
  a.vx = 0; a.vy = 0;
  animate(m, a, dt, 'alert');
  if (w.warn > 0 || w.surge > 0) { a.act = 'shake'; a.actT = 0.3 + Math.sin(m.t * 12) * 0.2; }
  a.stress = m.stage === 'free' ? 0 : 0.7; a.alert = 1;
  if (m.stage === 'free' && w.freeT > 0.6) { a.state = 'walk'; a.vx = -12; a.speed = 12; a.gait = (a.gait + dt * 0.6) % 1; }
  if (m.t >= m.limit && m.stage !== 'free') end(m, false);
}
function mudOut(m) {
  const w = m.winch, s = w.slips;
  return { home: [{ species: m.species, calf: true }], line: `Winched out of the mud at ${m.call.place}${s ? ` after ${s} slip${s > 1 ? 's' : ''} of the line` : ' on one steady pull'}.`, quality: clamp(1 - s * 0.15 - (m.t / m.limit) * 0.3, 0.2, 1) };
}

// =================== track ===================
function buildTrack(m) {
  const r = m.r;
  m.w = 2200; m.h = 1300;
  const start = { x: 270, y: m.h - 270 }, goal = { x: 1650 + r() * 350, y: 200 + r() * 420 };
  const pts = [start];
  let p = start, ang = Math.atan2(goal.y - start.y, goal.x - start.x);
  for (let k = 0; k < 14; k++) {
    const toGoal = Math.atan2(goal.y - p.y, goal.x - p.x);
    ang += angDiff(toGoal, ang) * 0.45 + (r() - 0.5) * 1.5;
    const len = 170 + r() * 90;
    const q = { x: clamp(p.x + Math.cos(ang) * len, 140, m.w - 140), y: clamp(p.y + Math.sin(ang) * len, 140, m.h - 140) };
    pts.push(q); p = q;
    if (Math.hypot(goal.x - p.x, goal.y - p.y) < 220) break;
  }
  m.path = pts;
  // signs every so often along it: prints, broken grass, a tuft of fur
  const kinds = ['print', 'print', 'grass', 'print', 'tuft', 'print', 'grass'];
  m.signs = [];
  let s = 0, next = 40, n = 0;
  for (let i = 1; i < pts.length; i++) {
    const a = pts[i - 1], b = pts[i], len = Math.hypot(b.x - a.x, b.y - a.y), dir = Math.atan2(b.y - a.y, b.x - a.x);
    while (next <= s + len) {
      const t = (next - s) / len;
      m.signs.push({ x: a.x + (b.x - a.x) * t + (r() - 0.5) * 12, y: a.y + (b.y - a.y) * t + (r() - 0.5) * 12, dir, kind: kinds[n % kinds.length], s: next, side: n % 2 ? 1 : -1, seen: false });
      next += 54 + r() * 14; n++;
    }
    s += len;
  }
  m.pathLen = s;
  const end = pts[pts.length - 1];
  const animal = beast(m, m.species, false, end.x + 30, end.y - 10, { health: 0.26, hidden: true, face: r() < 0.5 ? -1 : 1 });
  m.animal = animal; m.beasts = [animal];
  const nearPath = (x, y, d) => pts.some((q, i) => { if (!i) return Math.hypot(q.x - x, q.y - y) < d; const o = pts[i - 1], vx = q.x - o.x, vy = q.y - o.y, l2 = vx * vx + vy * vy, t = clamp(((x - o.x) * vx + (y - o.y) * vy) / l2, 0, 1); return Math.hypot(o.x + vx * t - x, o.y + vy * t - y) < d; });
  const keep = (x, y) => nearPath(x, y, 46) || Math.hypot(x - start.x, y - start.y) < 160 || Math.hypot(x - animal.x, y - animal.y) < 120;
  scatter(m, 'tree', 26, keep); scatter(m, 'bush', 60, keep); scatter(m, 'rock', 14, keep);
  scatter(m, 'bump', 40, (x, y) => Math.hypot(x - start.x, y - start.y) < 120);
  scatter(m, 'tall', 26, () => false);
  // a thicket round where it lies up
  for (let k = 0; k < 7; k++) { const a = (k / 7) * Math.PI * 2 + r() * 0.4, d = 150 + r() * 60; const x = animal.x + Math.cos(a) * d, y = animal.y + Math.sin(a) * d * 0.8; if (x > 40 && y > 40 && x < m.w - 40 && y < m.h - 40 && !nearPath(x, y, 50)) m.solids.push({ x, y, r: 13, kind: 'bush', v: r() }); }
  m.darts = TRACK.darts; m.flying = []; m.look = 0;
  m.jeep.x = start.x - 90; m.jeep.y = start.y + 60; m.jeep.h = -0.6;
  m.stage = 'search';
}
// how fresh sign i still is: 1 fresh, 0 gone (the oldest, nearest the start, fade first)
export const freshness = (m, s) => clamp((TRACK.fade[0] + s.s / TRACK.fade[1] - m.t) / 6, 0, 1);
export const inRange = (m) => { const d = Math.hypot(m.jeep.x - m.animal.x, m.jeep.y - m.animal.y); return d >= TRACK.range[0] && d <= TRACK.range[1]; };
function stepTrack(m, inp, dt) {
  const j = m.jeep, a = m.animal, sp = SPECIES[a.species];
  m.actCd -= dt; m.look = Math.max(0, m.look - dt);
  const d = Math.hypot(j.x - a.x, j.y - a.y);
  const see = m.look > 0 ? TRACK.look : TRACK.see;
  for (const s of m.signs) if (!s.seen && Math.hypot(s.x - j.x, s.y - j.y) < see && freshness(m, s) > 0) { s.seen = true; m.found = (m.found || 0) + 1; }
  if (a.hidden && d < (m.look > 0 ? TRACK.look : TRACK.spot)) { a.hidden = false; m.stage = 'found'; m.events.push({ kind: 'spot', x: a.x, y: a.y }); }
  if (inp.press && m.actCd <= 0) {
    if (a.hidden) { m.look = TRACK.lookT; m.actCd = TRACK.lookCd; m.events.push({ kind: 'look', x: j.x, y: j.y }); }
    else if (!a.sedated && m.darts > 0) {
      if (d > TRACK.range[1] + 60) m.events.push({ kind: 'far', x: a.x, y: a.y });
      else {
        m.darts--; m.actCd = 1.1;
        const why = d < TRACK.range[0] ? 'close' : d > TRACK.range[1] ? 'far' : j.speed > TRACK.steady ? 'moving' : '';
        m.flying.push({ x: j.x, y: j.y - 14, tx: a.x, ty: a.y - 14, t: 0, dur: 0.12 + d / 900, hit: !why, why });
        m.events.push({ kind: 'dart', x: j.x, y: j.y });
      }
    }
  }
  for (const f of m.flying) {
    f.t += dt;
    if (f.t >= f.dur && !f.done) {
      f.done = true;
      if (f.hit && !a.sedated) { a.sedated = 0.001; m.events.push({ kind: 'hit', x: a.x, y: a.y }); }
      else { m.events.push({ kind: 'miss', why: f.why, x: f.tx, y: f.ty }); if (!a.sedated) bolt(m, a); }
    }
  }
  m.flying = m.flying.filter((f) => !f.done || f.t < f.dur + 0.3);
  if (a.sedated) {
    a.sedated += dt;
    steer(m, a, 0, 0, 0, dt);
    animate(m, a, dt, a.sedated > 1.2 ? 'rest' : 'idle');
    if (a.sedated > 1.2) a.lie = true;
    if (a.sedated > 2.6) end(m, true);
    return;
  }
  if (!a.hidden) {
    if (d < TRACK.bolt && !a.bolting) { bolt(m, a); m.events.push({ kind: 'bolt', x: a.x, y: a.y }); }
    if (a.bolting) {
      const dx = a.bolting.x - a.x, dy = a.bolting.y - a.y, e = Math.hypot(dx, dy);
      steer(m, a, dx, dy, e > 14 ? sp.run * 0.55 : 0, dt, 4);
      a.boltT -= dt;
      if (e < 16 || a.boltT <= 0) a.bolting = null;
    } else if (d < 230) steer(m, a, a.x - j.x, a.y - j.y, sp.walk * 0.7, dt, 2); // limps away from you
    else steer(m, a, 0, 0, 0, dt);
  }
  animate(m, a, dt, a.hidden ? 'rest' : 'idle');
  a.lie = a.hidden && a.state === 'rest';
  const flying = m.flying.some((f) => !f.done);
  if ((m.darts <= 0 && !flying && !a.sedated) || m.t >= m.limit) end(m, false);
}
function bolt(m, a) {
  const j = m.jeep, dx = a.x - j.x, dy = a.y - j.y, d = Math.hypot(dx, dy) || 1;
  a.bolting = { x: clamp(a.x + (dx / d) * 300 + (m.r() - 0.5) * 120, 60, m.w - 60), y: clamp(a.y + (dy / d) * 300 + (m.r() - 0.5) * 120, 60, m.h - 60) };
  a.boltT = 4;
  m.bolts = (m.bolts || 0) + 1;
}
function trackOut(m) {
  const used = TRACK.darts - m.darts, sp = SPECIES[m.species];
  return { home: [{ species: m.species, calf: false, sex: m.call.story ? 'f' : undefined }], line: `Tracked the injured ${sp.name.split(' ').pop().toLowerCase()} ${Math.round(m.pathLen / 100) * 10} m through the scrub at ${m.call.place} and darted it ${used === 1 ? 'with the first dart' : `with dart ${used}`}.`, quality: clamp(1 - (used - 1) * 0.25 - (m.bolts || 0) * 0.1, 0.2, 1) };
}

// =================== all of them ===================
function end(m, ok) {
  if (m.done) return;
  m.done = true;
  const extra = !ok ? { home: [], line: '', quality: 0 } : m.type === 'fire' ? fireOut(m) : m.type === 'mud' ? mudOut(m) : trackOut(m);
  m.out = { ok, call: m.call, type: m.type, saved: m.saved || 0, total: m.total || 1, time: m.t, ...extra };
  m.events.push({ kind: ok ? 'won' : 'lost-mission' });
}
export function stepMission(m, inp, dt) {
  if (m.done) return;
  m.t += dt;
  stepJeep(m, inp, dt);
  if (m.type === 'fire') stepFire(m, inp, dt);
  else if (m.type === 'mud') stepMud(m, inp, dt);
  else stepTrack(m, inp, dt);
}
// Give up: nothing comes home, and the cost is spent.
export function abandon(m) { end(m, false); m.out.abandoned = true; }
