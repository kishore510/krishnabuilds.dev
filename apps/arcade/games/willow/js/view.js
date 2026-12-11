// The picture: a camera behind the striker, the ground cached once per sky
// and screen height, the people (fielders, the bowler, the umpire, the
// non-striker and our batter from behind), the ball and its shadow, the
// pitching mark, the stumps, the tell bubble and the field map.
import { V, OUT, ell, line, poly, roundRect, label, hexA, mix, clamp, lerp, hash } from './gfx.js';
import { W, CAM, PITCH, BOUNDARY } from './data.js';

// ---------- the camera ----------
export function proj(x, y, z) {
  const d = z - CAM.z;
  if (d < 0.35) return null;
  const s = CAM.f / d;
  return { x: W / 2 + x * s, y: V.oy + CAM.hy + (CAM.y - y) * s, s };
}
const horizon = () => V.oy + CAM.hy;

// ---------- skies ----------
export const SKIES = {
  noon: { top: '#7cc6f0', low: '#c9ecff', hill: '#7fb05c', hill2: '#5f9a48', grass: '#5fae4a', grass2: '#69b954', pitch: '#e0cf91', wear: '#c9b06e', tree: '#2f7a3e', tree2: '#3e8e47', light: 0, sun: '#fff6c8', sunY: 0.18 },
  afternoon: { top: '#86b9e8', low: '#f3e3b8', hill: '#86ad5a', hill2: '#679a47', grass: '#5aa847', grass2: '#64b350', pitch: '#dcc788', wear: '#c3a865', tree: '#2c7039', tree2: '#3b8545', light: 0.05, sun: '#fff0b0', sunY: 0.34 },
  golden: { top: '#e98f6a', low: '#ffd48a', hill: '#9aa35a', hill2: '#7a8f48', grass: '#5f9e42', grass2: '#6aa84b', pitch: '#e6c27e', wear: '#cfa45e', tree: '#3b6436', tree2: '#4d7a3f', light: 0.12, sun: '#ffe7a0', sunY: 0.62 },
  dusk: { top: '#3b2f5e', low: '#e98a6a', hill: '#5c6e4a', hill2: '#4a5d40', grass: '#4d8a3e', grass2: '#559446', pitch: '#cdb07a', wear: '#b39360', tree: '#26402c', tree2: '#2f4f33', light: 0.25, sun: '#ffc28a', sunY: 0.86, lamps: true },
};

// ---------- the ground, cached ----------
let cache = null, cacheKey = '';
export function ground(skyId) {
  const key = skyId + '|' + V.H;
  if (cache && cacheKey === key) return cache;
  const R = 2, cv = document.createElement('canvas');
  cv.width = W * R; cv.height = V.H * R;
  const c = cv.getContext('2d'); c.scale(R, R);
  const save = V.ctx; V.ctx = c;
  paintGround(SKIES[skyId]);
  V.ctx = save;
  cache = cv; cacheKey = key;
  return cv;
}
function paintGround(K) {
  const c = V.ctx, hy = horizon();
  // sky in flat bands
  const bands = 6;
  for (let i = 0; i < bands; i++) { c.fillStyle = mix(K.top, K.low, i / (bands - 1)); c.fillRect(0, (hy * i) / bands - 1, W, hy / bands + 2); }
  // sun
  const sy = hy * K.sunY + 10;
  c.globalAlpha = 0.35; ell(W * 0.76, sy, 46, 46, K.sun); c.globalAlpha = 1;
  ell(W * 0.76, sy, 28, 28, K.sun);
  // clouds
  for (let i = 0; i < 4; i++) {
    const x = (hash(i + 3) * W * 1.2) - 20, y = hy * (0.12 + hash(i + 9) * 0.4);
    c.globalAlpha = 0.75; ell(x, y, 34, 9, '#ffffff'); ell(x + 18, y - 6, 20, 9, '#ffffff'); ell(x - 16, y - 3, 16, 7, '#ffffff'); c.globalAlpha = 1;
  }
  // far hills
  c.fillStyle = K.hill; c.beginPath(); c.moveTo(0, hy);
  for (let x = 0; x <= W; x += 12) c.lineTo(x, hy - 22 - Math.sin(x / 47) * 9 - Math.sin(x / 19 + 1) * 4);
  c.lineTo(W, hy); c.closePath(); c.fill();
  c.fillStyle = K.hill2; c.beginPath(); c.moveTo(0, hy);
  for (let x = 0; x <= W; x += 12) c.lineTo(x, hy - 10 - Math.sin(x / 31 + 2) * 6);
  c.lineTo(W, hy); c.closePath(); c.fill();
  // the outfield, stripes running down the ground towards the horizon
  c.fillStyle = K.grass; c.fillRect(0, hy, W, V.H - hy);
  for (let i = -14; i <= 14; i += 2) {
    const x0 = i * 4.2, x1 = x0 + 4.2;
    const a = proj(x0, 0, -2.4), b = proj(x1, 0, -2.4), cc = proj(x1, 0, 140), d = proj(x0, 0, 140);
    poly([[a.x, a.y + 200], [b.x, b.y + 200], [b.x, b.y], [cc.x, cc.y], [d.x, d.y], [a.x, a.y]], K.grass2);
  }
  // trees and the pavilion beyond the rope
  for (let i = 0; i < 14; i++) {
    const x = -70 + i * 11 + hash(i) * 6, z = 86 + hash(i + 40) * 12;
    if (Math.abs(x) < 16) continue;
    const p = proj(x, 0, z), s = p.s;
    const h = (7 + hash(i + 7) * 5) * s;
    line(p.x, p.y, p.x, p.y - h * 0.45, Math.max(2, s * 0.9), '#5a3a2a');
    ell(p.x, p.y - h * 0.62, h * 0.36, h * 0.3, i % 2 ? K.tree : K.tree2, 2);
    ell(p.x - h * 0.16, p.y - h * 0.78, h * 0.24, h * 0.22, i % 2 ? K.tree2 : K.tree, 2);
  }
  pavilion(-34, 80, K);
  // the crowd: deckchairs and people along the rope
  for (let i = 0; i < 26; i++) {
    const a = -1.25 + i * 0.1 + hash(i + 70) * 0.05;
    if (Math.abs(a) < 0.12) continue;
    const r = BOUNDARY + 5, p = proj(Math.sin(a) * r, 0, Math.cos(a) * r);
    if (!p) continue;
    const s = p.s, col = ['#e8483a', '#2e5fa8', '#ffd166', '#ffffff', '#7ae582', '#e98bd8'][i % 6];
    roundRect(p.x - 0.35 * s, p.y - 1.1 * s, 0.7 * s, 0.75 * s, 0.2 * s); c.fillStyle = col; c.fill();
    ell(p.x, p.y - 1.3 * s, 0.22 * s, 0.22 * s, ['#c98a5a', '#7a4a2e', '#e8b48c', '#a8714a'][i % 4]);
  }
  // sightscreen behind the bowler
  { const a = proj(-3.2, 0, 72), b = proj(3.2, 3.6, 72); c.fillStyle = '#ffffff'; c.fillRect(a.x, b.y, b.x - a.x, a.y - b.y); c.lineWidth = 2; c.strokeStyle = OUT; c.strokeRect(a.x, b.y, b.x - a.x, a.y - b.y); }
  // the boundary rope
  c.beginPath();
  for (let a = -1.5; a <= 1.5; a += 0.03) { const p = proj(Math.sin(a) * BOUNDARY, 0, Math.cos(a) * BOUNDARY); if (p) (a === -1.5 ? c.moveTo(p.x, p.y) : c.lineTo(p.x, p.y)); }
  c.lineWidth = 2; c.strokeStyle = '#fff4dc'; c.setLineDash([4, 4]); c.stroke(); c.setLineDash([]);
  // the square: a lighter patch round the pitch
  { const pts = []; for (let a = 0; a < Math.PI * 2; a += 0.2) { const p = proj(Math.sin(a) * 9, 0, PITCH / 2 + Math.cos(a) * 15); if (p) pts.push([p.x, p.y]); } poly(pts, hexA('#ffffff', 0.06)); }
  // the pitch
  const P = (x, z) => { const p = proj(x, 0, z); return [p.x, p.y]; };
  poly([P(-1.52, -1.5), P(1.52, -1.5), P(1.52, PITCH + 1.5), P(-1.52, PITCH + 1.5)], K.pitch, 2.5);
  // wear: worn lengths at both ends and the bowlers' footmarks
  c.globalAlpha = 0.55;
  poly([P(-0.6, 1.4), P(0.7, 1.4), P(0.8, 5), P(-0.5, 5)], K.wear);
  poly([P(-0.5, PITCH - 1.5), P(0.7, PITCH - 1.5), P(0.6, PITCH + 1.2), P(-0.4, PITCH + 1.2)], K.wear);
  c.globalAlpha = 1;
  // creases
  const cr = (x0, x1, z) => { const a = proj(x0, 0, z), b = proj(x1, 0, z); line(a.x, a.y, b.x, b.y, Math.max(1.5, a.s * 0.05), '#fffaf0'); };
  cr(-1.5, 1.5, 1.22); cr(-1.5, 1.5, PITCH - 1.22); cr(-1.3, 1.3, 0); cr(-1.3, 1.3, PITCH);
  for (const x of [-1.32, 1.32]) { const a = proj(x, 0, -0.6), b = proj(x, 0, 1.22); line(a.x, a.y, b.x, b.y, 2, '#fffaf0'); const d = proj(x, 0, PITCH - 1.22), e = proj(x, 0, PITCH + 0.6); line(d.x, d.y, e.x, e.y, 1.5, '#fffaf0'); }
  // evening light
  if (K.light) { c.fillStyle = `rgba(255,150,80,${K.light * 0.5})`; c.fillRect(0, 0, W, V.H); }
  if (K.lamps) for (const x of [-48, 48]) {
    const p = proj(x, 0, 90), s = p.s;
    line(p.x, p.y, p.x, p.y - 22 * s, Math.max(1.5, s * 0.6), '#3a3248');
    c.fillStyle = '#fff3c4'; c.fillRect(p.x - 2.2 * s, p.y - 24 * s, 4.4 * s, 2.4 * s);
    c.globalAlpha = 0.25; ell(p.x, p.y - 23 * s, 12 * s, 9 * s, '#fff3c4'); c.globalAlpha = 1;
  }
}
function pavilion(x, z, K) {
  const c = V.ctx, p = proj(x, 0, z), s = p.s, w = 16 * s, h = 6 * s;
  c.fillStyle = '#fff4dc'; c.fillRect(p.x - w / 2, p.y - h, w, h); c.lineWidth = 2; c.strokeStyle = OUT; c.strokeRect(p.x - w / 2, p.y - h, w, h);
  poly([[p.x - w / 2 - 1.2 * s, p.y - h], [p.x, p.y - h - 5 * s], [p.x + w / 2 + 1.2 * s, p.y - h]], '#b5452f', 2);
  for (let i = 0; i < 5; i++) { c.fillStyle = '#3f5a4c'; c.fillRect(p.x - w / 2 + (1.5 + i * 3) * s, p.y - h * 0.7, 1.6 * s, h * 0.42); }
  ell(p.x, p.y - h - 2.2 * s, 1.1 * s, 1.1 * s, '#fff4dc', 1.5);
  line(p.x, p.y - h - 2.2 * s, p.x, p.y - h - 2.9 * s, 1, OUT); line(p.x, p.y - h - 2.2 * s, p.x + 0.5 * s, p.y - h - 2.2 * s, 1, OUT);
  // the flag
  line(p.x + w / 2 - 1 * s, p.y - h, p.x + w / 2 - 1 * s, p.y - h - 8 * s, Math.max(1, s * 0.25), OUT);
  poly([[p.x + w / 2 - 1 * s, p.y - h - 8 * s], [p.x + w / 2 + 2.2 * s, p.y - h - 7.2 * s], [p.x + w / 2 - 1 * s, p.y - h - 6.4 * s]], '#3b7d43');
}

// ---------- people ----------
// A cricketer seen from the front or behind, drawn with bold outlines.
// at: screen point of the feet, s: px per metre. o: { kit, skin, hair,
// cap, back, pose ('stand','ready','run','dive','catch','cheer','throw','walk'),
// t (seconds, for cycles), arm (bowling arm angle), lean }
export function person(at, s, o) {
  const c = V.ctx, x = at.x, y = at.y, k = o.kit || '#ffffff', t = o.t || 0;
  const pose = o.pose || 'stand';
  const lw = Math.max(1.2, s * 0.045);
  c.save(); c.translate(x, y);
  if (o.lean) c.rotate(o.lean);
  ell(0, 0, 0.32 * s, 0.08 * s, 'rgba(0,0,0,0.22)');
  const run = pose === 'run' ? Math.sin(t * 13) : pose === 'walk' ? Math.sin(t * 7) * 0.5 : 0;
  const crouch = pose === 'ready' ? 0.12 : pose === 'catch' ? -0.04 : 0;
  const hip = (0.9 - crouch) * s;
  // legs (white trousers)
  const leg = (dx, ph) => { const fx = dx + ph * 0.18 * s; line(dx * 0.6, -hip, fx, -0.05 * s, 0.17 * s, OUT); line(dx * 0.6, -hip, fx, -0.05 * s, 0.17 * s - lw * 1.6, '#f6f2e6'); };
  leg(-0.1 * s, run); leg(0.1 * s, -run);
  // body
  const sh = hip + 0.58 * s;
  roundRect(-0.22 * s, -sh, 0.44 * s, sh - hip + 0.1 * s, 0.1 * s); c.fillStyle = k; c.fill(); c.lineWidth = lw; c.strokeStyle = OUT; c.stroke();
  // arms
  const arm = (side, ang, len) => { const ax = side * 0.2 * s, ay = -sh + 0.08 * s; const ex = ax + Math.sin(ang) * len * s, ey = ay + Math.cos(ang) * len * s; line(ax, ay, ex, ey, 0.13 * s, OUT); line(ax, ay, ex, ey, 0.13 * s - lw * 1.6, k); ell(ex, ey, 0.07 * s, 0.07 * s, o.skin || '#c98a5a', lw * 0.7); };
  if (pose === 'catch' || pose === 'cheer') { const w = pose === 'cheer' ? Math.sin(t * 9) * 0.25 : 0; arm(-1, Math.PI - 0.35 + w, 0.55); arm(1, -(Math.PI - 0.35) - w, 0.55); }
  else if (pose === 'ready') { arm(-1, 0.55, 0.45); arm(1, -0.55, 0.45); }
  else if (pose === 'bowl') { arm(-1, 2.3 + Math.sin(o.arm || 0) * 0.3, 0.55); arm(1, o.arm || 0, 0.6); }
  else if (pose === 'throw') { arm(-1, 0.8, 0.5); arm(1, -2.4, 0.6); }
  else { arm(-1, 0.25 + run * 0.6, 0.52); arm(1, -0.25 - run * 0.6, 0.52); }
  // head
  const hy = -sh - 0.16 * s;
  ell(0, hy, 0.15 * s, 0.16 * s, o.back ? (o.hair || '#3a2416') : (o.skin || '#c98a5a'), lw);
  if (!o.back && s > 7) { ell(-0.05 * s, hy, 0.018 * s + 0.4, 0.022 * s + 0.4, OUT); ell(0.05 * s, hy, 0.018 * s + 0.4, 0.022 * s + 0.4, OUT); }
  if (o.cap) { c.beginPath(); c.ellipse(0, hy - 0.04 * s, 0.16 * s, 0.11 * s, 0, Math.PI, 0); c.fillStyle = o.cap; c.fill(); c.lineWidth = lw; c.strokeStyle = OUT; c.stroke(); if (!o.back) { ell(0, hy - 0.03 * s, 0.17 * s, 0.035 * s, o.cap, lw * 0.6); } }
  if (o.hat) { ell(0, hy - 0.08 * s, 0.26 * s, 0.05 * s, o.hat, lw); c.fillStyle = o.hat; c.fillRect(-0.12 * s, hy - 0.22 * s, 0.24 * s, 0.14 * s); c.strokeRect(-0.12 * s, hy - 0.22 * s, 0.24 * s, 0.14 * s); }
  c.restore();
}

// ---------- our batter: side-on, as a batter stands ----------
// A right-hander from behind the stumps: chest to the off side (screen
// right), head turned down the pitch, hands in front of the body. pose:
// stance, lift (k 0-1, the backlift), swing (u 0-1, toward angle a),
// leave, out, cheer. Built in metres (y up) from the back foot; s px per
// metre. phi is the bat's angle from hanging straight down (+ swings it
// forward, toward the off side).
const BAT_POSE = {
  stance: { x: 0.27, y: 0.9, phi: -0.12 },
  back: { x: 0.14, y: 1.34, phi: -2.5 },
  leave: { x: 0.1, y: 1.72, phi: -2.95 },
  cheer: { x: 0.12, y: 2.02, phi: -3.1 },
  out: { x: 0.22, y: 0.8, phi: 0.5 },
  // where the swing meets the ball, and where it finishes
  drive: { hit: { x: 0.44, y: 0.92, phi: 0.25 }, end: { x: 0.2, y: 1.62, phi: 3.9 } },
  cut: { hit: { x: 0.46, y: 1.12, phi: 1.35 }, end: { x: 0.36, y: 1.36, phi: 2.3 } },
  pull: { hit: { x: 0.34, y: 1.16, phi: 1.7 }, end: { x: 0.02, y: 1.46, phi: 4.9 } },
};
const mixPose = (p, q, k) => ({ x: lerp(p.x, q.x, k), y: lerp(p.y, q.y, k), phi: lerp(p.phi, q.phi, k) });
const ease = (k) => k * k * (3 - 2 * k);
export function batter(at, s, o) {
  const c = V.ctx, lw = Math.max(2, s * 0.03), b = o.who;
  const kit = '#fbfaf4', helmet = '#2f6b3a', skin = (b && b.skin) || '#c98a5a';
  const pose = o.pose || 'stance', u = clamp(o.u || 0, 0, 1), t = o.t || 0, a = o.a || 0;
  const shot = BAT_POSE[a < -0.6 ? 'pull' : a > 0.9 ? 'cut' : 'drive'];
  let G, stride = 0, lean = 0.1;
  if (pose === 'lift') G = mixPose(BAT_POSE.stance, BAT_POSE.back, ease(clamp(o.k == null ? 1 : o.k, 0, 1)));
  else if (pose === 'swing') {
    G = u < 0.45 ? mixPose(BAT_POSE.back, shot.hit, ease(u / 0.45)) : mixPose(shot.hit, shot.end, ease((u - 0.45) / 0.55));
    stride = clamp(u * 2.2, 0, 1) * (a < -0.6 ? -0.04 : 0.14); lean = 0.1 + clamp(u * 2, 0, 1) * (a < -0.6 ? -0.02 : 0.06);
  } else if (BAT_POSE[pose] && pose !== 'drive') G = { ...BAT_POSE[pose] };
  else G = { ...BAT_POSE.stance };
  if (pose === 'stance') G.phi += Math.sin(t * 5) * 0.05;
  if (pose === 'cheer') G.phi += Math.sin(t * 8) * 0.15;
  if (pose === 'out') lean = 0.16;
  const X = (x) => x * s, Y = (y) => -y * s;
  const limb = (x1, y1, x2, y2, w, fill) => { line(X(x1), Y(y1), X(x2), Y(y2), w * s, OUT); line(X(x1), Y(y1), X(x2), Y(y2), w * s - lw * 1.6, fill); };
  c.save(); c.translate(at.x, at.y);
  ell(X(0.1), 0.02 * s, 0.55 * s, 0.1 * s, 'rgba(0,0,0,0.25)');
  // legs in pads: the front (far) leg first, then the back leg nearest us
  const hipY = 0.9, sag = pose === 'out' ? 0.06 : 0;
  const leg = (hx, fx, fy, shade) => {
    const kx = (hx + fx) / 2 + 0.07, ky = (hipY + fy) / 2 + 0.02;
    limb(hx, hipY - sag, kx, ky, 0.19, shade); limb(kx, ky, fx, fy + 0.06, 0.19, shade);
    line(X(kx - 0.03), Y(ky + 0.12), X(fx - 0.02), Y(fy + 0.14), lw * 0.7, '#d8d4c6');
    ell(X(fx + 0.07), Y(fy + 0.03), 0.13 * s, 0.05 * s, '#ece8dc', lw);
  };
  leg(0.06, 0.2 + stride, 0.05, '#efece2');
  leg(-0.02, -0.06, 0, '#ffffff');
  // the far (top-hand) arm, behind the body
  const sh = { x: 0.06 + lean, y: 1.43 - sag };
  const dir = { x: Math.sin(G.phi), y: -Math.cos(G.phi) }; // up is +y
  const top = { x: G.x, y: G.y }, bot = { x: G.x + dir.x * 0.11, y: G.y + dir.y * 0.11 };
  const arm = (hand, fill) => {
    const dx = hand.x - sh.x, dy = hand.y - sh.y, d = Math.hypot(dx, dy) || 1e-6, L = 0.31;
    const h = Math.sqrt(Math.max(0, L * L - (d / 2) * (d / 2)));
    let nx = -dy / d, ny = dx / d; if (ny > 0) { nx = -nx; ny = -ny; } // elbows drop
    const ex = sh.x + dx / 2 + nx * h, ey = sh.y + dy / 2 + ny * h;
    limb(sh.x, sh.y, ex, ey, 0.12, fill); limb(ex, ey, hand.x, hand.y, 0.11, fill);
  };
  arm(top, '#efece2');
  // body: trousers, then the shirt leaning toward the off side
  poly([[X(-0.15), Y(0.98 - sag)], [X(0.19), Y(0.98 - sag)], [X(0.2), Y(0.8 - sag)], [X(-0.14), Y(0.8 - sag)]], kit, lw);
  poly([[X(-0.15), Y(0.92 - sag)], [X(0.2), Y(0.92 - sag)], [X(sh.x + 0.15), Y(sh.y + 0.02)], [X(sh.x - 0.14), Y(sh.y + 0.04)]], kit, lw);
  line(X(-0.12), Y(1.0 - sag), X(sh.x - 0.11), Y(sh.y - 0.02), lw * 0.8, '#d8d4c6');
  // the name across the back of the shirt
  if (b && s > 40) { c.font = `800 ${0.075 * s}px system-ui, sans-serif`; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillStyle = helmet; c.fillText(b.name.toUpperCase(), X(sh.x - 0.02), Y(sh.y - 0.12)); }
  // helmet, peak and grille toward the off side, head turned down the pitch
  const hd = { x: sh.x + 0.07 + (pose === 'out' ? 0.04 : 0), y: sh.y + 0.24 - (pose === 'out' ? 0.08 : 0) };
  ell(X(hd.x - 0.02), Y(hd.y - 0.14), 0.07 * s, 0.06 * s, skin, lw);
  ell(X(hd.x), Y(hd.y), 0.16 * s, 0.16 * s, helmet, lw);
  c.beginPath(); c.moveTo(X(hd.x + 0.06), Y(hd.y + 0.04)); c.lineTo(X(hd.x + 0.24), Y(hd.y + 0.0)); c.lineTo(X(hd.x + 0.14), Y(hd.y - 0.04)); c.closePath();
  c.fillStyle = mix(helmet, '#000000', 0.2); c.fill(); c.lineWidth = lw * 0.8; c.strokeStyle = OUT; c.stroke();
  for (let i = 0; i < 3; i++) line(X(hd.x + 0.1 + i * 0.03), Y(hd.y - 0.02), X(hd.x + 0.12 + i * 0.03), Y(hd.y - 0.15), lw * 0.6, '#c9ccd2');
  ell(X(hd.x - 0.06), Y(hd.y + 0.08), 0.045 * s, 0.028 * s, hexA('#ffffff', 0.35));
  // the bat, from the hands
  const L = 0.86, bw = 0.11;
  c.save(); c.translate(X(top.x), Y(top.y)); c.rotate(-G.phi);
  roundRect(-0.025 * s, -0.05 * s, 0.05 * s, 0.3 * s, 0.02 * s); c.fillStyle = OUT; c.fill();
  roundRect(-bw * s / 2, 0.22 * s, bw * s, (L - 0.22) * s, 0.03 * s); c.fillStyle = '#ead1a0'; c.fill(); c.lineWidth = lw; c.strokeStyle = OUT; c.stroke();
  line(0, 0.3 * s, 0, (L - 0.05) * s, lw * 0.6, '#c9a870');
  c.restore();
  // the near (bottom-hand) arm and both gloves
  arm(bot, kit);
  for (const hnd of [top, bot]) { ell(X(hnd.x), Y(hnd.y), 0.075 * s, 0.07 * s, '#ffffff', lw); ell(X(hnd.x) + 0.02 * s, Y(hnd.y) + 0.025 * s, 0.04 * s, 0.025 * s, helmet); }
  c.restore();
  // where the bat's middle is, for effects
  return { mx: at.x + X(top.x + dir.x * L * 0.7), my: at.y + Y(top.y + dir.y * L * 0.7) };
}

// ---------- stumps ----------
export function stumps(z, bails, out) {
  const base = proj(0, 0, z); if (!base) return;
  const s = base.s;
  for (let i = -1; i <= 1; i++) {
    const x = i * 0.11, p = proj(x, 0, z), q = proj(x + (out ? out * (i + 1.5) * 0.12 : 0), 0.71, z - (out ? 0.15 : 0));
    line(p.x, p.y, q.x, q.y, Math.max(2, s * 0.045), OUT); line(p.x, p.y, q.x, q.y, Math.max(1, s * 0.045 - 1.6), '#f2e6c8');
  }
  if (!out) { const a = proj(-0.12, 0.72, z), b = proj(0.12, 0.72, z); line(a.x, a.y, b.x, b.y, Math.max(1.5, s * 0.025), '#c9a870'); }
  if (bails) for (const bl of bails) { const p = proj(bl.x, bl.y, z + bl.z); if (p) { V.ctx.save(); V.ctx.translate(p.x, p.y); V.ctx.rotate(bl.r); roundRect(-0.06 * p.s, -0.015 * p.s, 0.12 * p.s, 0.03 * p.s, 1); V.ctx.fillStyle = '#c9a870'; V.ctx.fill(); V.ctx.restore(); } }
}

// ---------- the ball ----------
export function ball(x, y, z, seamRot) {
  const p = proj(x, y, z), g = proj(x, 0, z);
  if (!p) return null;
  const r = Math.max(2.2, 0.036 * p.s);
  if (g && y > 0.02) { V.ctx.globalAlpha = 0.3; ell(g.x, g.y, r * 1.1, r * 0.4, '#1a0d1c'); V.ctx.globalAlpha = 1; }
  ell(p.x, p.y, r, r, '#c8312b', Math.max(1, r * 0.3));
  if (r > 3) { V.ctx.save(); V.ctx.translate(p.x, p.y); V.ctx.rotate(seamRot || 0); line(-r * 0.75, 0, r * 0.75, 0, Math.max(0.8, r * 0.18), '#fff4dc'); V.ctx.restore(); }
  ell(p.x - r * 0.35, p.y - r * 0.35, r * 0.25, r * 0.2, hexA('#ffffff', 0.5));
  return p;
}
// where the ball will pitch: a dashed ring that fades
export function pitchMark(x, z, a) {
  const p = proj(x, 0, z); if (!p) return;
  const c = V.ctx; c.save(); c.globalAlpha = a; c.beginPath(); c.ellipse(p.x, p.y, 0.32 * p.s, 0.1 * p.s, 0, 0, Math.PI * 2);
  c.setLineDash([4, 3]); c.lineWidth = 2.5; c.strokeStyle = '#fff4dc'; c.stroke(); c.setLineDash([]);
  ell(p.x, p.y, 0.06 * p.s, 0.02 * p.s, '#fff4dc'); c.restore();
}

// ---------- the bowler's hand: a bubble showing the grip ----------
export function tellBubble(x, y, tell, a) {
  const c = V.ctx, r = 22;
  c.save(); c.globalAlpha = a;
  poly([[x - 8, y + r - 4], [x - 16, y + r + 9], [x + 2, y + r - 1]], '#fff4dc', 2.5);
  ell(x, y, r, r, '#fff4dc', 2.5);
  // fingers behind the ball
  for (let i = -1; i <= 1; i += 2) { roundRect(x + i * 5 - 3, y - 17, 6, 14, 3); c.fillStyle = '#c98a5a'; c.fill(); c.lineWidth = 1.5; c.strokeStyle = OUT; c.stroke(); }
  ell(x, y + 2, 11, 11, '#c8312b', 2);
  // the seam
  const ang = tell === 'out' ? 0.42 : tell === 'in' ? -0.42 : tell === 'slower' ? Math.PI / 2 : 0;
  c.save(); c.translate(x, y + 2); c.rotate(ang);
  line(0, -11, 0, 11, 2.5, '#fff4dc');
  for (let k = -8; k <= 8; k += 4) { line(-2, k, 2, k, 1, '#fff4dc'); }
  c.restore();
  if (tell === 'off' || tell === 'leg') {
    // a spinning arrow: off-spin turns in to us (screen left), leg-spin away (right)
    const dir = tell === 'off' ? -1 : 1;
    c.beginPath(); c.arc(x, y + 2, 16, dir > 0 ? -2.4 : -0.7, dir > 0 ? -0.7 : -2.4, dir < 0); c.lineWidth = 2.5; c.strokeStyle = '#2e5fa8'; c.stroke();
    const ex = x + Math.cos(dir > 0 ? -0.7 : -2.4) * 16, ey = y + 2 + Math.sin(dir > 0 ? -0.7 : -2.4) * 16;
    poly([[ex, ey - 1], [ex + dir * 6, ey + 5], [ex - dir * 3, ey + 7]], '#2e5fa8');
  }
  if (tell === 'out' || tell === 'in') {
    const dir = tell === 'out' ? 1 : -1;
    line(x + dir * 12, y + 18, x + dir * 20, y + 12, 2.5, '#2e5fa8');
    poly([[x + dir * 22, y + 10], [x + dir * 15, y + 10], [x + dir * 20, y + 16]], '#2e5fa8');
  }
  c.restore();
}

// ---------- the field map ----------
export function fieldMap(cx, cy, R, field, kit, ballAt, trail, label2) {
  const c = V.ctx;
  ell(cx, cy, R + 3, R + 3, '#fff4dc', 2.5);
  ell(cx, cy, R, R, '#4f9e43');
  c.globalAlpha = 0.18; ell(cx, cy, R * 0.42, R * 0.42, '#ffffff'); c.globalAlpha = 1;
  const k = R / BOUNDARY;
  // the pitch: from our stumps up the map
  c.fillStyle = '#e0cf91'; c.fillRect(cx - 2, cy - PITCH * k, 4, PITCH * k);
  const at = (x, z) => [cx + x * k, cy - z * k];
  // the keeper
  { const [x, y] = at(0, -6); ell(x, y, 2.6, 2.6, kit, 1.2); }
  for (const f of field) { const [x, y] = at(f.x, f.z); ell(x, y, 3, 3, kit, 1.4); }
  ell(cx, cy, 2.6, 2.6, '#ffffff', 1.2);
  if (trail && trail.length > 1) { c.beginPath(); trail.forEach(([x, z], i) => { const [px, py] = at(x, z); i ? c.lineTo(px, py) : c.moveTo(px, py); }); c.lineWidth = 1.6; c.strokeStyle = '#fff4dc'; c.setLineDash([3, 2]); c.stroke(); c.setLineDash([]); }
  if (ballAt) { const [x, y] = at(ballAt.x, ballAt.z); ell(x, y, 3, 3, '#c8312b', 1.4); }
  if (label2) label(label2, cx, cy + R + 11, 9, '#fff4dc');
}
export { horizon };
