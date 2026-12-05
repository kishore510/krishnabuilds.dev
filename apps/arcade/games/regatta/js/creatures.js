// The sea life: humpback whales, dolphins, sharks, shoals of fish, sea
// turtles and gulls. They never change a race; they live their own lives
// around the boats (fish scatter, turtles dive, gulls take off, dolphins
// sometimes come and ride your bow wave). Drawn for the same leaning
// top-down camera as the boats: under water they are dim shapes, at the
// surface they are crisp, and anything out of the water rises up the screen.
import { V, OUT, ell, line, mix, clamp } from './gfx.js';

const PI = Math.PI, TAU = PI * 2;
let R = Math.random;
const rr = (a, b) => a + R() * (b - a);
const wrap = (a) => { a %= TAU; if (a > PI) a -= TAU; if (a < -PI) a += TAU; return a; };

export const life = { list: [], drops: [] };

// ---------- making them ----------
export function spawnLife(venue, race, rand) {
  R = rand || Math.random;
  life.list = []; life.drops = [];
  const [bx0, by0, bx1, by1] = venue.bounds, L = venue.life || {};
  const free = (pad) => { // somewhere on open water, clear of land
    for (let k = 0; k < 40; k++) {
      const x = rr(bx0 + 80, bx1 - 80), y = rr(by0 + 80, by1 - 80);
      if (race.land.every((l) => Math.hypot(x - l.x, y - l.y) > l.r + pad)) return { x, y };
    }
    return { x: 0, y: -400 };
  };
  for (let i = 0; i < (L.whale || 0); i++) { const p = free(220); life.list.push({ kind: 'whale', ...p, home: { ...p }, h: rr(-PI, PI), v: 16, st: 'swim', t: rr(0, 8), blow: -1, flk: 0, phase: rr(0, 9) }); }
  for (let i = 0; i < (L.dolphin || 0); i++) {
    const p = free(120), n = 2 + Math.floor(R() * 3), h = rr(-PI, PI);
    const pod = { kind: 'pod', ...p, home: { ...p }, h, v: 70, ride: 0, cool: rr(4, 12), members: [] };
    for (let k = 0; k < n; k++) pod.members.push({ ox: -k * 22 - rr(0, 10), oy: (k % 2 ? 1 : -1) * rr(8, 20) * (k ? 1 : 0), leap: rr(0, 3), lt: -1, x: p.x, y: p.y, h });
    life.list.push(pod);
  }
  for (let i = 0; i < (L.shark || 0); i++) { const p = free(120); life.list.push({ kind: 'shark', ...p, home: { ...p }, h: rr(-PI, PI), v: 40, turn: rr(0.2, 0.35) * (R() < 0.5 ? -1 : 1), rad: rr(90, 170) }); }
  for (let i = 0; i < (L.fish || 0); i++) {
    const p = free(80), n = 14 + Math.floor(R() * 10), fish = [];
    for (let k = 0; k < n; k++) fish.push({ x: p.x + rr(-30, 30), y: p.y + rr(-30, 30), vx: 0, vy: 0, g: rr(0, 9), tint: R() });
    life.list.push({ kind: 'shoal', ...p, home: { ...p }, h: rr(-PI, PI), v: 26, fish, scare: 0 });
  }
  for (let i = 0; i < (L.turtle || 0); i++) { const p = free(60); life.list.push({ kind: 'turtle', ...p, home: { ...p }, h: rr(-PI, PI), v: 13, depth: 0, dive: 0, breath: rr(4, 10), stroke: rr(0, 6) }); }
  for (let i = 0; i < (L.gull || 0); i++) {
    // some gulls sit on rocks or the shore; the rest wheel overhead
    const rock = race.land.length && R() < 0.45 ? race.land[Math.floor(R() * race.land.length)] : null;
    if (rock) { const a = rr(-PI, PI), d = rock.rock ? rock.r * 0.4 : rock.r - 14; life.list.push({ kind: 'gull', x: rock.x + Math.cos(a) * d, y: rock.y + Math.sin(a) * d, h: rr(-PI, PI), z: 0, sit: true, perch: null, flap: rr(0, 6), home: { x: rock.x, y: rock.y }, turn: 0.5 }); }
    else { const p = free(0); life.list.push({ kind: 'gull', ...p, home: { ...p }, h: rr(-PI, PI), z: rr(45, 80), sit: false, flap: rr(0, 6), turn: rr(0.25, 0.5) * (R() < 0.5 ? -1 : 1), glide: 0 }); }
  }
}

// ---------- living ----------
function steerTo(o, tx, ty, rate, dt) { const want = Math.atan2(ty - o.y, tx - o.x); o.h += clamp(wrap(want - o.h), -rate * dt, rate * dt); }
function nearestBoat(boats, x, y) { let best = null, bd = Infinity; for (const b of boats) { const d = Math.hypot(b.x - x, b.y - y); if (d < bd) { bd = d; best = b; } } return [best, bd]; }

export function updateLife(dt, boats, you, land, t) {
  for (const o of life.list) {
    if (o.kind === 'whale') whaleLive(o, dt, boats);
    else if (o.kind === 'pod') podLive(o, dt, you, t);
    else if (o.kind === 'shark') { o.h += o.turn * dt; const dx = o.home.x - o.x, dy = o.home.y - o.y; if (Math.hypot(dx, dy) > o.rad) steerTo(o, o.home.x, o.home.y, 0.6, dt); o.x += Math.cos(o.h) * o.v * dt; o.y += Math.sin(o.h) * o.v * dt; }
    else if (o.kind === 'shoal') shoalLive(o, dt, boats);
    else if (o.kind === 'turtle') turtleLive(o, dt, boats);
    else if (o.kind === 'gull') gullLive(o, dt, boats);
    // keep everything off the land
    if (o.kind !== 'gull') for (const l of land) { const d = Math.hypot(o.x - l.x, o.y - l.y), m = l.r + 30; if (d < m) { o.x = l.x + (o.x - l.x) / d * m; o.y = l.y + (o.y - l.y) / d * m; o.h = Math.atan2(o.y - l.y, o.x - l.x); } }
  }
  for (let i = life.drops.length - 1; i >= 0; i--) { const d = life.drops[i]; d.t -= dt; d.x += d.vx * dt; d.z += d.vz * dt; d.vz -= 200 * dt; if (d.t <= 0 || d.z < 0) life.drops.splice(i, 1); }
}
function splash(x, y, z, n, s) { if (V.reduced) n = Math.ceil(n / 3); for (let i = 0; i < n; i++) life.drops.push({ x: x + rr(-6, 6), y, z: z + rr(0, 4), vx: rr(-s, s), vz: rr(s * 0.6, s * 1.6), t: 1 }); }

// whales: cruise below, rise, blow, roll along the surface, then lift their
// flukes and sound; they surface away from boats
function whaleLive(o, dt, boats) {
  o.t -= dt;
  const [, bd] = nearestBoat(boats, o.x, o.y);
  if (Math.hypot(o.x - o.home.x, o.y - o.home.y) > 260) steerTo(o, o.home.x, o.home.y, 0.25, dt);
  else o.h += Math.sin(o.phase + o.t * 0.3) * 0.08 * dt;
  o.x += Math.cos(o.h) * o.v * dt; o.y += Math.sin(o.h) * o.v * dt;
  if (o.blow >= 0) o.blow += dt;
  if (o.blow > 2.2) o.blow = -1;
  if (o.st === 'swim' && o.t <= 0) { if (bd > 220) { o.st = 'rise'; o.t = 1.2; } else o.t = 2; }
  else if (o.st === 'rise' && o.t <= 0) { o.st = 'surface'; o.t = rr(6, 9); o.blow = 0; splash(o.x + Math.cos(o.h) * 50, o.y + Math.sin(o.h) * 50, 0, 6, 30); }
  else if (o.st === 'surface') { if (o.t < 3.2 && o.t + dt >= 3.2) o.blow = 0; if (o.t <= 0) { o.st = 'dive'; o.t = 3; o.flk = 0; } }
  else if (o.st === 'dive') { o.flk = 1 - o.t / 3; if (o.t < 1.2 && o.t + dt >= 1.2) splash(o.x - Math.cos(o.h) * 70, o.y - Math.sin(o.h) * 70, 30, 14, 40); if (o.t <= 0) { o.st = 'deep'; o.t = rr(5, 8); } }
  else if (o.st === 'deep' && o.t <= 0) { o.st = 'swim'; o.t = rr(5, 9); }
}
// a pod of dolphins: the leader wanders and now and then comes to ride
// alongside your bow; each dolphin leaps on its own rhythm
function podLive(o, dt, you, t) {
  o.cool -= dt;
  if (you && o.ride <= 0 && o.cool <= 0 && Math.hypot(you.x - o.x, you.y - o.y) < 340 && you.v > 30) { o.ride = rr(8, 12); }
  if (o.ride > 0 && you) {
    o.ride -= dt; if (o.ride <= 0) o.cool = rr(16, 26);
    const tx = you.x + Math.cos(you.h) * 70, ty = you.y + Math.sin(you.h) * 70;
    steerTo(o, tx, ty, 3, dt);
    const d = Math.hypot(tx - o.x, ty - o.y);
    o.v = clamp(you.v + d * 0.6, 40, 150);
  } else {
    o.v += (70 - o.v) * dt;
    if (Math.hypot(o.x - o.home.x, o.y - o.home.y) > 380) steerTo(o, o.home.x, o.home.y, 0.5, dt);
    else o.h += Math.sin(t * 0.25 + o.home.x) * 0.25 * dt;
  }
  o.x += Math.cos(o.h) * o.v * dt; o.y += Math.sin(o.h) * o.v * dt;
  const ch = Math.cos(o.h), sh = Math.sin(o.h);
  for (const m of o.members) {
    const tx = o.x + ch * m.ox - sh * m.oy, ty = o.y + sh * m.ox + ch * m.oy;
    m.x += (tx - m.x) * Math.min(1, dt * 4); m.y += (ty - m.y) * Math.min(1, dt * 4); m.h = o.h;
    m.leap -= dt;
    if (m.lt >= 0) { m.lt += dt / 1.0; if (m.lt >= 1) { m.lt = -1; splash(m.x, m.y, 0, 5, 25); } }
    else if (m.leap <= 0) { m.lt = 0; m.leap = rr(2.2, 4.5); splash(m.x, m.y, 0, 4, 25); }
  }
}
function shoalLive(o, dt, boats) {
  const [b, bd] = nearestBoat(boats, o.x, o.y);
  if (bd < 120) { o.scare = 1; o.h = Math.atan2(o.y - b.y, o.x - b.x); }
  o.scare = Math.max(0, o.scare - dt * 0.6);
  if (Math.hypot(o.x - o.home.x, o.y - o.home.y) > 220) steerTo(o, o.home.x, o.home.y, 0.8, dt); else o.h += rr(-1, 1) * dt;
  const v = o.v * (1 + o.scare * 2.5);
  o.x += Math.cos(o.h) * v * dt; o.y += Math.sin(o.h) * v * dt;
  for (const f of o.fish) {
    let ax = (o.x - f.x) * 1.5, ay = (o.y - f.y) * 1.5;
    for (const bb of boats) { const dx = f.x - bb.x, dy = f.y - bb.y, d2 = dx * dx + dy * dy; if (d2 < 90 * 90) { ax += dx / Math.sqrt(d2 + 1) * 900; ay += dy / Math.sqrt(d2 + 1) * 900; } }
    ax += Math.cos(o.h) * 40 + Math.sin(f.g + o.x * 0.02) * 30; ay += Math.sin(o.h) * 40 + Math.cos(f.g + o.y * 0.02) * 30;
    f.vx = (f.vx + ax * dt) * 0.94; f.vy = (f.vy + ay * dt) * 0.94;
    const sp = Math.hypot(f.vx, f.vy), mx = 60 + o.scare * 120; if (sp > mx) { f.vx *= mx / sp; f.vy *= mx / sp; }
    f.x += f.vx * dt; f.y += f.vy * dt; f.g += dt * 9;
  }
}
function turtleLive(o, dt, boats) {
  const [b, bd] = nearestBoat(boats, o.x, o.y);
  if (bd < 90 && o.dive <= 0) { o.dive = 4; o.h = Math.atan2(o.y - b.y, o.x - b.x); splash(o.x, o.y, 0, 3, 15); }
  o.dive -= dt; o.breath -= dt;
  const wantDepth = o.dive > 0 ? 1 : o.breath < 0 ? 0 : 0.55;
  if (o.breath < -5) o.breath = rr(6, 11);
  o.depth += (wantDepth - o.depth) * Math.min(1, dt * 1.5);
  if (Math.hypot(o.x - o.home.x, o.y - o.home.y) > 160) steerTo(o, o.home.x, o.home.y, 0.5, dt); else o.h += Math.sin(o.stroke * 0.2) * 0.2 * dt;
  const v = o.v * (o.dive > 0 ? 2.2 : 1); o.stroke += dt * (o.dive > 0 ? 6 : 2.6);
  o.x += Math.cos(o.h) * v * dt; o.y += Math.sin(o.h) * v * dt;
}
function gullLive(o, dt, boats) {
  o.flap += dt;
  if (o.sit) {
    const [, bd] = nearestBoat(boats, o.x, o.y);
    if (bd < 90) { o.sit = false; o.z = 2; o.takeoff = 1; o.turn = 0.6; o.glide = 0; }
    return;
  }
  if (o.takeoff > 0) { o.takeoff -= dt; o.z = Math.min(70, o.z + 50 * dt); }
  o.h += o.turn * dt;
  if (Math.hypot(o.x - o.home.x, o.y - o.home.y) > 240) steerTo(o, o.home.x, o.home.y, 0.8, dt);
  o.glide -= dt; if (o.glide < -1.2) o.glide = rr(1.5, 4);
  o.x += Math.cos(o.h) * 55 * dt; o.y += Math.sin(o.h) * 55 * dt;
}

// ---------- drawing ----------
// under-water things first (so boats sail over them), then the rest
export function drawLifeUnder(t, view) {
  for (const o of life.list) {
    if (!inView(o, view, 160)) continue;
    if (o.kind === 'whale' && o.st !== 'surface' && o.st !== 'dive') whaleBody(o, t, o.st === 'rise' ? 0.45 + (1 - o.t / 1.2) * 0.3 : o.st === 'deep' ? 0.12 : 0.32, false);
    else if (o.kind === 'shark') sharkBody(o, t);
    else if (o.kind === 'shoal') shoal(o, t);
    else if (o.kind === 'turtle' && o.depth > 0.3) turtle(o, t, 1 - o.depth * 0.6);
    else if (o.kind === 'pod') for (const m of o.members) if (m.lt < 0) dolphinTop(m, t, 0.5);
  }
}
export function drawLifeSurface(t, view) {
  for (const o of life.list) {
    if (!inView(o, view, 200)) continue;
    if (o.kind === 'whale' && (o.st === 'surface' || o.st === 'dive')) { whaleBody(o, t, o.st === 'dive' ? 1 - o.flk * 0.8 : 1, true); if (o.st === 'dive') flukeUp(o, t); }
    else if (o.kind === 'shark') sharkFin(o, t);
    else if (o.kind === 'turtle' && o.depth <= 0.3) turtle(o, t, 1);
    else if (o.kind === 'pod') for (const m of o.members) if (m.lt >= 0) dolphinLeap(m, t); else dolphinFin(m, t);
    else if (o.kind === 'gull' && o.sit) gullSitting(o, t);
  }
  const c = V.ctx;
  for (const d of life.drops) { c.globalAlpha = clamp(d.t * 1.5, 0, 0.9); ell(d.x, d.y - d.z, 1.8, 1.8, '#ffffff'); }
  c.globalAlpha = 1;
}
// spouts and flying gulls go on top of everything
export function drawLifeAir(t, view) {
  for (const o of life.list) {
    if (!inView(o, view, 200)) continue;
    if (o.kind === 'whale' && o.blow >= 0) spout(o);
    else if (o.kind === 'gull' && !o.sit) gullFlying(o, t);
  }
}
function inView(o, v, pad) { return o.x > v.x0 - pad && o.x < v.x1 + pad && o.y > v.y0 - pad && o.y < v.y1 + pad * 1.5; }

// --- humpback whale: about three boat lengths long, long white-edged flippers
function whaleBody(o, t, alpha, surface) {
  const c = V.ctx, sw = Math.sin(t * 1.6 + o.phase) * 0.08;
  c.save(); c.translate(o.x, o.y); c.rotate(o.h); c.globalAlpha = alpha;
  const body = surface ? '#3d4f6b' : '#1c3f63', edge = surface ? OUT : null, belly = surface ? '#e9eff5' : '#2e5a80';
  if (surface) { c.save(); c.scale(1.12, 1.35); bodyPath(c); c.fillStyle = 'rgba(255,255,255,.35)'; c.fill(); c.restore(); }
  // flippers: long, curved back, pale on the edges
  for (const s of [-1, 1]) {
    c.save(); c.scale(1, s); c.rotate(sw * s);
    c.beginPath(); c.moveTo(36, 18); c.bezierCurveTo(22, 40, 2, 54, -24, 60); c.bezierCurveTo(-14, 50, 6, 34, 22, 17); c.closePath();
    c.fillStyle = belly; c.fill(); if (edge) { c.lineWidth = 2; c.strokeStyle = OUT; c.stroke(); }
    c.beginPath(); c.moveTo(33, 19); c.bezierCurveTo(20, 36, 4, 47, -18, 54); c.lineWidth = 4; c.strokeStyle = body; c.stroke();
    c.restore();
  }
  // tail flukes, beating
  c.save(); c.translate(-66, 0); c.rotate(Math.sin(t * 1.6 + o.phase) * 0.12);
  c.beginPath(); c.moveTo(4, 0);
  c.bezierCurveTo(-6, -10, -16, -26, -26, -36); c.quadraticCurveTo(-22, -22, -30, -14); c.quadraticCurveTo(-24, -6, -28, 0);
  c.quadraticCurveTo(-24, 6, -30, 14); c.quadraticCurveTo(-22, 22, -26, 36); c.bezierCurveTo(-16, 26, -6, 10, 4, 0); c.closePath();
  c.fillStyle = body; c.fill(); if (edge) { c.lineWidth = 2; c.strokeStyle = OUT; c.stroke(); }
  c.restore();
  bodyPath(c); c.fillStyle = body; c.fill(); if (edge) { c.lineWidth = 2.4; c.strokeStyle = OUT; c.stroke(); }
  if (surface) {
    // a sheen along the back, knobbly head and the blowhole
    c.save(); bodyPath(c); c.clip();
    ell(10, -8, 50, 7, 'rgba(255,255,255,.12)');
    for (const [x, y, r] of [[-10, 8, 6], [-28, -6, 5], [8, 12, 4], [-40, 4, 4]]) ell(x, y, r, r * 0.7, 'rgba(255,255,255,.1)');
    c.restore();
    for (const [x, y] of [[62, -6], [66, 0], [62, 6], [56, -9], [56, 9], [70, -3], [70, 3]]) ell(x, y, 1.6, 1.6, '#2a3a52');
    ell(48, -2, 2.6, 0.9, OUT); ell(48, 2, 2.6, 0.9, OUT);
    // water washing over the back
    c.strokeStyle = 'rgba(255,255,255,.75)'; c.lineWidth = 2; c.lineCap = 'round';
    const w = (t * 30) % 20;
    for (const s of [-1, 1]) { c.beginPath(); c.moveTo(60 - w, s * 20); c.quadraticCurveTo(30 - w, s * 28, 0 - w, s * 26); c.stroke(); }
  }
  c.restore();
  c.globalAlpha = 1;
}
function bodyPath(c) {
  c.beginPath(); c.moveTo(76, 0);
  c.bezierCurveTo(76, -15, 62, -24, 38, -25); c.bezierCurveTo(4, -26, -30, -20, -52, -9); c.quadraticCurveTo(-62, -4, -68, -3);
  c.lineTo(-68, 3); c.quadraticCurveTo(-62, 4, -52, 9); c.bezierCurveTo(-30, 20, 4, 26, 38, 25); c.bezierCurveTo(62, 24, 76, 15, 76, 0);
  c.closePath();
}
// the fluke lifts clear of the water as the whale dives: the classic sight
function flukeUp(o, t) {
  const c = V.ctx, k = Math.sin(clamp(o.flk, 0, 1) * PI), tx = o.x - Math.cos(o.h) * 68, ty = o.y - Math.sin(o.h) * 68;
  if (k < 0.05) return;
  const S = 46 * (0.7 + 0.3 * Math.abs(Math.sin(o.h))), Hh = 52 * k; // half-span, height of the stock
  c.save(); c.translate(tx, ty);
  ell(0, 0, S * 0.8, 6, 'rgba(255,255,255,.75)');
  // the tail stock rising out of the water, then the two lobes spread flat
  const path = () => {
    c.beginPath();
    c.moveTo(-6, 0); c.quadraticCurveTo(-5, -Hh * 0.5, -3, -Hh * 0.78);
    c.bezierCurveTo(-S * 0.45, -Hh * 0.82, -S * 0.9, -Hh * 0.92, -S, -Hh * 1.12);
    c.quadraticCurveTo(-S * 0.82, -Hh * 1.02, -S * 0.66, -Hh * 1.06); c.quadraticCurveTo(-S * 0.5, -Hh * 0.98, -S * 0.34, -Hh * 1.03);
    c.quadraticCurveTo(-S * 0.16, -Hh * 0.96, 0, -Hh * 0.94);
    c.quadraticCurveTo(S * 0.16, -Hh * 0.96, S * 0.34, -Hh * 1.03); c.quadraticCurveTo(S * 0.5, -Hh * 0.98, S * 0.66, -Hh * 1.06);
    c.quadraticCurveTo(S * 0.82, -Hh * 1.02, S, -Hh * 1.12);
    c.bezierCurveTo(S * 0.9, -Hh * 0.92, S * 0.45, -Hh * 0.82, 3, -Hh * 0.78);
    c.quadraticCurveTo(5, -Hh * 0.5, 6, 0); c.closePath();
  };
  path();
  c.fillStyle = '#3d4f6b'; c.fill();
  c.save(); c.clip();
  // the pale patches under a humpback's fluke
  c.fillStyle = '#dfe8f0';
  c.beginPath(); c.ellipse(-S * 0.5, -Hh * 0.98, S * 0.3, Hh * 0.07, 0.12, 0, TAU); c.fill();
  c.beginPath(); c.ellipse(S * 0.48, -Hh * 0.99, S * 0.26, Hh * 0.06, -0.12, 0, TAU); c.fill();
  c.restore();
  path(); c.lineWidth = 2.2; c.strokeStyle = OUT; c.lineJoin = 'round'; c.stroke();
  // water streaming off the trailing edge
  c.strokeStyle = 'rgba(255,255,255,.85)'; c.lineWidth = 1.4; c.lineCap = 'round';
  for (let i = -3; i <= 3; i++) { if (!i) continue; const x = i * S * 0.27, y0 = -Hh * 0.98, len = 5 + ((t * 45 + i * 13) % (Hh * 0.6)); c.beginPath(); c.moveTo(x, y0 + 2); c.lineTo(x, y0 + 2 + len); c.stroke(); }
  c.restore();
}
function spout(o) {
  const c = V.ctx, k = o.blow / 2.2, x = o.x + Math.cos(o.h) * 48, y = o.y + Math.sin(o.h) * 48;
  const hgt = 70 * Math.min(1, k * 3), a = k < 0.3 ? 0.9 : 0.9 * (1 - (k - 0.3) / 0.7);
  c.save(); c.globalAlpha = a;
  for (let i = 0; i < 9; i++) {
    const f = i / 8, r = 5 + f * 14 * (0.6 + k), yy = y - 6 - hgt * f, xx = x + Math.sin(i * 1.7) * 3 * f;
    ell(xx, yy, r, r * 0.8, i % 2 ? '#ffffff' : '#eaf6fb');
  }
  c.restore();
}

// --- dolphins: grey back, pale belly, curved dorsal fin and a short beak
function dolphinTop(m, t, alpha) {
  const c = V.ctx; c.save(); c.translate(m.x, m.y); c.rotate(m.h); c.globalAlpha = alpha;
  const kick = Math.sin(t * 8 + m.ox) * 0.25;
  c.beginPath(); c.moveTo(18, 0); c.quadraticCurveTo(14, -3, 9, -4.5); c.bezierCurveTo(2, -6, -8, -5, -14, -2); c.lineTo(-14, 2); c.bezierCurveTo(-8, 5, 2, 6, 9, 4.5); c.quadraticCurveTo(14, 3, 18, 0); c.closePath();
  c.fillStyle = '#35617f'; c.fill();
  c.save(); c.translate(-14, 0); c.rotate(kick); c.beginPath(); c.moveTo(1, 0); c.quadraticCurveTo(-4, -7, -8, -8); c.quadraticCurveTo(-5, 0, -8, 8); c.quadraticCurveTo(-4, 7, 1, 0); c.fill(); c.restore();
  for (const s of [-1, 1]) { c.beginPath(); c.moveTo(6, s * 4); c.quadraticCurveTo(1, s * 10, -2, s * 11); c.quadraticCurveTo(1, s * 6, 2, s * 4); c.fill(); }
  c.restore(); c.globalAlpha = 1;
}
// at the surface between leaps: the body just under, the fin cutting through
function dolphinFin(m, t) {
  dolphinTop(m, t, 0.75);
  const c = V.ctx, x = m.x - Math.cos(m.h) * 1, y = m.y - Math.sin(m.h) * 1, dx = Math.cos(m.h);
  const dir = dx >= 0 ? 1 : -1;
  c.save(); c.translate(x, y);
  c.strokeStyle = 'rgba(255,255,255,.7)'; c.lineWidth = 1.5;
  c.beginPath(); c.moveTo(4 * dir, 1); c.quadraticCurveTo(-4 * dir, 4, -12 * dir, 3); c.stroke();
  c.beginPath(); c.moveTo(4 * dir, 0); c.quadraticCurveTo(1 * dir, -5, -4 * dir, -9); c.quadraticCurveTo(-4 * dir, -4, -6 * dir, 0); c.closePath();
  c.fillStyle = '#5f7a92'; c.fill(); c.lineWidth = 1.6; c.strokeStyle = OUT; c.stroke();
  c.restore();
}
// a leap: seen from the side, arcing up out of the water and back in
function dolphinLeap(m, t) {
  const c = V.ctx, k = m.lt, z = Math.sin(k * PI) * 30, pitch = Math.cos(k * PI) * 0.9;
  const ahead = (k - 0.5) * 34, x = m.x + Math.cos(m.h) * ahead, y = m.y + Math.sin(m.h) * ahead;
  const dir = Math.cos(m.h) >= 0 ? 1 : -1, squash = 0.6 + 0.4 * Math.abs(Math.cos(m.h));
  ell(x, y + 2, 14 * squash, 3.5, 'rgba(0,35,70,.22)');
  c.save(); c.translate(x, y - z); c.scale(dir * squash, 1); c.rotate(-pitch);
  const path = () => {
    c.beginPath();
    c.moveTo(19, 1); c.quadraticCurveTo(15, -0.5, 12, -1.5); c.bezierCurveTo(9, -7, 0, -8.5, -6, -6.5);
    c.quadraticCurveTo(-2, -9, -7, -15); c.quadraticCurveTo(-8, -9, -11, -5.5);
    c.bezierCurveTo(-14, -4, -17, -2, -20, -1); c.lineTo(-25, -6); c.quadraticCurveTo(-24, -1, -27, 3); c.lineTo(-20, 1.5);
    c.bezierCurveTo(-10, 6, 4, 6.5, 12, 3); c.quadraticCurveTo(16, 2, 19, 1); c.closePath();
  };
  path(); c.fillStyle = '#5f7a92'; c.fill();
  c.save(); c.clip(); c.fillStyle = '#e9eef2'; c.beginPath(); c.ellipse(1, 6, 15, 4.6, 0.05, 0, TAU); c.fill(); c.restore();
  path();
  c.lineWidth = 1.8; c.strokeStyle = OUT; c.lineJoin = 'round'; c.stroke();
  c.beginPath(); c.moveTo(4, 3.5); c.quadraticCurveTo(0, 9, -3, 10); c.quadraticCurveTo(-1, 6, 0, 3.5); c.fillStyle = '#4f6a82'; c.fill(); c.stroke();
  ell(9.5, -2.2, 1.1, 1.1, OUT);
  c.restore();
}

// --- sharks: a grey shape below, the dorsal fin slicing the surface
function sharkBody(o, t) {
  const c = V.ctx, sw = Math.sin(t * 4 + o.home.x) * 0.18, k = 1.5;
  c.save(); c.translate(o.x, o.y); c.rotate(o.h); c.scale(k, k);
  c.globalAlpha = 0.6; c.fillStyle = '#123049';
  // torpedo body with a pointed snout
  c.beginPath(); c.moveTo(32, 0); c.bezierCurveTo(29, -5, 18, -9, 6, -9); c.bezierCurveTo(-8, -8, -18, -5, -26, -2); c.lineTo(-26, 2); c.bezierCurveTo(-18, 5, -8, 8, 6, 9); c.bezierCurveTo(18, 9, 29, 5, 32, 0); c.fill();
  // swept-back pectoral fins and small pelvic fins
  for (const s2 of [-1, 1]) {
    c.beginPath(); c.moveTo(10, s2 * 7); c.quadraticCurveTo(0, s2 * 18, -10, s2 * 26); c.quadraticCurveTo(-5, s2 * 14, -3, s2 * 7); c.fill();
    c.beginPath(); c.moveTo(-14, s2 * 4); c.lineTo(-20, s2 * 10); c.lineTo(-19, s2 * 3); c.fill();
  }
  // a sickle tail, swishing
  c.save(); c.translate(-26, 0); c.rotate(sw);
  c.beginPath(); c.moveTo(2, -2); c.lineTo(-4, -2); c.quadraticCurveTo(-12, -9, -19, -17); c.quadraticCurveTo(-13, -5, -13, 0); c.quadraticCurveTo(-12, 5, -16, 11); c.quadraticCurveTo(-8, 5, -4, 2); c.lineTo(2, 2); c.fill();
  c.restore();
  // a paler back ridge so it reads as a body, not a blot
  c.globalAlpha = 0.28; c.strokeStyle = '#9fc4dc'; c.lineWidth = 2; c.lineCap = 'round';
  c.beginPath(); c.moveTo(24, 0); c.lineTo(-22, 0); c.stroke();
  c.restore(); c.globalAlpha = 1;
}
function sharkFin(o, t) {
  const c = V.ctx, x = o.x + Math.cos(o.h) * 2, y = o.y + Math.sin(o.h) * 2, dir = Math.cos(o.h) >= 0 ? 1 : -1;
  const sq = 0.55 + 0.45 * Math.abs(Math.cos(o.h));
  c.save(); c.translate(x, y);
  // a V of ripples behind it
  c.strokeStyle = 'rgba(255,255,255,.65)'; c.lineWidth = 1.6; c.lineCap = 'round';
  const bx = -Math.cos(o.h), by = -Math.sin(o.h);
  for (const s of [-1, 1]) { c.beginPath(); c.moveTo(0, 1); c.quadraticCurveTo(bx * 14 - by * s * 4, by * 14 + bx * s * 4 + 1, bx * 26 - by * s * 10, by * 26 + bx * s * 10 + 1); c.stroke(); }
  c.scale(dir * sq, 1);
  c.scale(1.3, 1.3); c.beginPath(); c.moveTo(6, 1); c.quadraticCurveTo(2, -8, -5, -17); c.quadraticCurveTo(-6, -8, -9, 1); c.closePath();
  c.fillStyle = '#4a5866'; c.fill(); c.lineWidth = 1.8; c.strokeStyle = OUT; c.lineJoin = 'round'; c.stroke();
  c.beginPath(); c.moveTo(3, -3); c.quadraticCurveTo(0, -9, -4, -14); c.lineWidth = 1.2; c.strokeStyle = 'rgba(255,255,255,.35)'; c.stroke();
  c.restore();
}

// --- a shoal: silver fish with forked tails, catching the light as they turn
function shoal(o, t) {
  const c = V.ctx;
  for (const f of o.fish) {
    const a = Math.atan2(f.vy, f.vx), wig = Math.sin(f.g) * 0.35;
    c.save(); c.translate(f.x, f.y); c.rotate(a); c.scale(1.35, 1.35); c.globalAlpha = 0.95;
    c.fillStyle = f.tint > 0.5 ? '#1d4f6e' : '#245a66';
    c.beginPath(); c.moveTo(6, 0); c.quadraticCurveTo(2, -2.6, -3, -1.8); c.lineTo(-3, 1.8); c.quadraticCurveTo(2, 2.6, 6, 0); c.fill();
    c.save(); c.translate(-3, 0); c.rotate(wig); c.beginPath(); c.moveTo(0, 0); c.lineTo(-4, -2.8); c.lineTo(-3, 0); c.lineTo(-4, 2.8); c.closePath(); c.fill(); c.restore();
    c.fillStyle = 'rgba(220,240,250,.8)'; c.beginPath(); c.ellipse(1.5, 0.6, 3.2, 0.9, 0, 0, TAU); c.fill();
    if (Math.sin(f.g * 0.37 + f.tint * 9) > 0.93) { c.globalAlpha = 1; ell(1, 0, 2, 2, '#ffffff'); }
    c.restore();
  }
  c.globalAlpha = 1;
}

// --- sea turtles: a patterned shell, a head and four flippers
function turtle(o, t, alpha) {
  const c = V.ctx, s = Math.sin(o.stroke);
  c.save(); c.translate(o.x, o.y); c.rotate(o.h); c.globalAlpha = alpha;
  const edge = alpha > 0.9;
  const skin = '#9fb86a';
  for (const k of [-1, 1]) {
    c.save(); c.translate(5, k * 7); c.rotate(k * (0.5 + s * 0.45)); ell(-5, k * 6, 9, 3.4, skin, edge ? 1.6 : 0, k * -0.2); c.restore();
    c.save(); c.translate(-9, k * 6); c.rotate(k * (0.7 - s * 0.3)); ell(-3, k * 2, 4, 2.4, skin, edge ? 1.4 : 0); c.restore();
  }
  ell(15, 0, 5, 4, skin, edge ? 1.6 : 0);
  if (edge) { ell(17, -2, 1, 1, OUT); ell(17, 2, 1, 1, OUT); }
  ell(0, 0, 13, 10.5, '#a5b85a', edge ? 2 : 0);
  ell(0, 0, 10.5, 8.2, '#6d8a33');
  c.strokeStyle = '#4b6222'; c.lineWidth = 1.1;
  c.beginPath(); for (const x of [-5, 1, 7]) { c.moveTo(x - 3, -3); c.lineTo(x, -4.5); c.lineTo(x + 3, -3); c.lineTo(x + 3, 3); c.lineTo(x, 4.5); c.lineTo(x - 3, 3); c.closePath(); } c.stroke();
  c.beginPath(); c.moveTo(-8, -4); c.lineTo(-10, -7); c.moveTo(-2, -4.5); c.lineTo(-2, -8); c.moveTo(4, -4.5); c.lineTo(4, -8); c.moveTo(-8, 4); c.lineTo(-10, 7); c.moveTo(-2, 4.5); c.lineTo(-2, 8); c.moveTo(4, 4.5); c.lineTo(4, 8); c.stroke();
  ell(-2, -3, 6, 2, 'rgba(255,255,255,.18)');
  c.restore(); c.globalAlpha = 1;
}

// --- gulls: white with grey wings and black tips; flying ones cast a shadow
function gullFlying(o, t) {
  const c = V.ctx, flapping = o.glide <= 0 || o.takeoff > 0, f = flapping ? Math.sin(o.flap * 11) : 0.15;
  ell(o.x + 10, o.y + 6, 9, 3.5, 'rgba(0,35,70,.16)', 0, o.h);
  c.save(); c.translate(o.x, o.y - o.z); c.rotate(o.h);
  const span = 15 * (0.75 + 0.25 * f), bend = 4 * f;
  for (const s of [-1, 1]) {
    c.beginPath(); c.moveTo(3, 0); c.quadraticCurveTo(4, s * span * 0.45, 0 + bend, s * span * 0.55); c.quadraticCurveTo(-1 + bend, s * span * 0.85, -5 + bend, s * span); c.quadraticCurveTo(-4, s * span * 0.5, -4, 0); c.closePath();
    c.fillStyle = '#b8c2cc'; c.fill(); c.lineWidth = 1.4; c.strokeStyle = OUT; c.stroke();
    c.beginPath(); c.moveTo(-1 + bend, s * span * 0.8); c.quadraticCurveTo(-2 + bend, s * span * 0.92, -5 + bend, s * span); c.lineWidth = 2.4; c.stroke();
  }
  c.beginPath(); c.moveTo(-6, 0); c.lineTo(-10, -2.5); c.lineTo(-10, 2.5); c.closePath(); c.fillStyle = '#f4f6f8'; c.fill(); c.lineWidth = 1.2; c.strokeStyle = OUT; c.stroke();
  ell(0, 0, 7, 2.8, '#ffffff', 1.4);
  ell(6, 0, 2.6, 2.3, '#ffffff', 1.2);
  c.beginPath(); c.moveTo(8, -0.8); c.lineTo(11.5, 0); c.lineTo(8, 0.8); c.fillStyle = '#ffc233'; c.fill();
  c.restore();
}
function gullSitting(o, t) {
  const c = V.ctx, d = Math.cos(o.h) >= 0 ? 1 : -1, peck = Math.sin(o.flap * 0.7) > 0.95 ? 2 : 0;
  c.save(); c.translate(o.x, o.y); c.scale(d, 1);
  ell(0, 1, 6, 2, 'rgba(0,0,0,.2)');
  line(-1, 0, -1, -4, 1.3, '#e08a3a'); line(2, 0, 2, -4, 1.3, '#e08a3a');
  ell(0, -7, 7, 4, '#ffffff', 1.5);
  c.beginPath(); c.moveTo(-6, -8); c.quadraticCurveTo(0, -12, 5, -8); c.quadraticCurveTo(0, -6, -6, -6); c.closePath(); c.fillStyle = '#b8c2cc'; c.fill(); c.lineWidth = 1.2; c.strokeStyle = OUT; c.stroke();
  line(-6, -7, -9, -6, 2, OUT);
  ell(6, -11 + peck, 3, 3, '#ffffff', 1.3);
  c.beginPath(); c.moveTo(8.5, -11.5 + peck); c.lineTo(12, -10.5 + peck); c.lineTo(8.5, -9.8 + peck); c.fillStyle = '#ffc233'; c.fill();
  ell(7, -12 + peck, 0.8, 0.8, OUT);
  c.restore();
}
export { mix };
