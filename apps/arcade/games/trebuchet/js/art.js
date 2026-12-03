// Everything drawn on the board: ground, the castle's pieces, the trebuchet,
// your squads and the host. All art is drawn for a 48 px tile; the board
// scales the context to the real tile size.
import { V, OUT, ell, line, poly, roundRect, label, hash, mix, hexA } from './gfx.js';

export const TS = 48; // the tile size the art is drawn at
const US = { cloth: '#2f9fd8', cloth2: '#1d6fa8', trim: '#ffd166', skin: '#f2c89b', steel: '#cfd8e3' };
const HOST = { cloth: '#d62839', cloth2: '#8c1c2b', dark: '#3d2b3d', skin: '#c98d6a', steel: '#9aa3ad', horn: '#f4e3c1' };

// ---------- ground ----------
export function drawGround(t, i, x, y, R, time) {
  const c = V.ctx, k = t.k, h = hash(i);
  const base = (k === 'court' || (k === 'rubble' && t.inside)) ? R.court : (i + Math.floor(i / 7)) % 2 ? R.grass : R.grass2;
  if (k === 'water' || k === 'bridge') {
    c.fillStyle = R.water; c.fillRect(x, y, TS, TS);
    c.strokeStyle = 'rgba(255,255,255,0.35)'; c.lineWidth = 2;
    for (let n = 0; n < 2; n++) { const yy = y + 14 + n * 18 + Math.sin(time * 1.6 + i + n) * 2; c.beginPath(); c.moveTo(x + 6 + n * 10, yy); c.quadraticCurveTo(x + 14 + n * 10, yy - 4, x + 22 + n * 10, yy); c.stroke(); }
    if (k === 'bridge') {
      c.fillStyle = '#a8713f'; c.fillRect(x + 4, y, TS - 8, TS);
      c.strokeStyle = '#6e4423'; c.lineWidth = 1.5;
      for (let n = 1; n < 6; n++) { c.beginPath(); c.moveTo(x + 4, y + n * 8); c.lineTo(x + TS - 4, y + n * 8); c.stroke(); }
      c.fillStyle = '#6e4423'; c.fillRect(x + 2, y, 4, TS); c.fillRect(x + TS - 6, y, 4, TS);
    }
    return;
  }
  c.fillStyle = base; c.fillRect(x, y, TS, TS);
  if (k === 'road') {
    c.fillStyle = R.dirt; roundRect(x + 8, y - 1, TS - 16, TS + 2, 6); c.fill();
    c.fillStyle = 'rgba(0,0,0,0.08)'; c.fillRect(x + 15, y, 3, TS); c.fillRect(x + 30, y, 3, TS);
  } else if (k === 'court' || (k === 'rubble' && t.inside)) {
    c.strokeStyle = 'rgba(0,0,0,0.08)'; c.lineWidth = 1;
    c.strokeRect(x + 0.5, y + 0.5, 24, 24); c.strokeRect(x + 24.5, y + 0.5, 23, 24); c.strokeRect(x + 12.5, y + 24.5, 24, 23);
  } else {
    // tufts and flowers
    for (let n = 0; n < 3; n++) {
      const tx = x + 6 + hash(i * 3 + n) * 36, ty = y + 8 + hash(i * 7 + n) * 34;
      c.strokeStyle = 'rgba(0,0,0,0.12)'; c.lineWidth = 1.5; c.beginPath(); c.moveTo(tx - 3, ty + 2); c.lineTo(tx - 1, ty - 3); c.moveTo(tx, ty + 2); c.lineTo(tx + 1, ty - 4); c.moveTo(tx + 3, ty + 2); c.lineTo(tx + 3, ty - 2); c.stroke();
    }
    if (h > 0.7 && R.weather !== 'snow' && R.weather !== 'embers') ell(x + 10 + h * 20, y + 30, 2, 2, h > 0.85 ? '#fff3b0' : '#ffb3c7');
  }
  if (t.fire) { c.fillStyle = 'rgba(255,107,61,0.28)'; c.fillRect(x, y, TS, TS); }
}

// ---------- things that stand up off the ground (drawn row by row) ----------
export function drawStanding(t, i, x, y, R, time, look) {
  const k = t.k, h = hash(i + 11);
  switch (k) {
    case 'forest': tree(x + 14, y + 26, 12, R, h, time); tree(x + 33, y + 34, 11, R, h + 0.3, time); tree(x + 30, y + 16, 9, R, h + 0.6, time); break;
    case 'rock': rock(x + 24, y + 28, R); break;
    case 'rubble': rubblePile(x, y, R); break;
    case 'wall': wall(t, x, y, R, look); break;
    case 'tower': tower(t, x, y, R, time, look); break;
    case 'gate': gate(t, x, y, R, look); break;
    case 'keep': keep(t, x, y, R, time, look); break;
    case 'house': house(t, x, y, '#d9534f'); break;
    case 'granary': granary(t, x, y); break;
    case 'treb': trebuchet(x, y, look.arm == null ? 0 : look.arm, t); break;
    case 'stakes': stakes(x, y); break;
  }
}

function tree(x, y, r, R, h, time) {
  const c = V.ctx, sway = Math.sin(time * 1.3 + h * 9) * 1.2;
  ell(x, y + r * 0.9, r * 0.8, r * 0.3, 'rgba(0,0,0,0.18)');
  c.fillStyle = '#6e4423'; c.fillRect(x - 2, y, 4, r * 0.8);
  if (R.weather === 'snow') { poly([[x + sway, y - r * 1.6], [x + r, y + 2], [x - r, y + 2]], R.forest, 2); poly([[x + sway, y - r * 1.6], [x + r * 0.45, y - r * 0.7], [x - r * 0.45, y - r * 0.7]], '#ffffff'); return; }
  ell(x + sway, y - r * 0.5, r, r * 0.95, R.forest, 2.2);
  ell(x + sway - r * 0.3, y - r * 0.8, r * 0.35, r * 0.28, 'rgba(255,255,255,0.22)');
}
function rock(x, y, R) {
  ell(x, y + 10, 16, 5, 'rgba(0,0,0,0.2)');
  poly([[x - 16, y + 10], [x - 12, y - 8], [x - 2, y - 14], [x + 10, y - 10], [x + 16, y + 8]], R.rock, 2.2);
  poly([[x - 9, y - 6], [x - 2, y - 11], [x + 4, y - 8], [x - 4, y - 2]], 'rgba(255,255,255,0.25)');
}
function rubblePile(x, y, R) {
  const c = V.ctx;
  for (let n = 0; n < 6; n++) { const px = x + 8 + hash(x + n) * 30, py = y + 16 + hash(y + n * 3) * 22, s = 5 + hash(n + x * 2) * 5; c.fillStyle = mix(R.stone, '#7a6f66', hash(n * 5 + y) * 0.5); c.strokeStyle = OUT; c.lineWidth = 1.5; c.beginPath(); c.rect(px - s / 2, py - s / 2, s, s * 0.8); c.fill(); c.stroke(); }
}
function cracks(x, y, w, hTop, frac) {
  if (frac >= 0.99) return;
  const c = V.ctx; c.strokeStyle = 'rgba(42,15,44,0.75)'; c.lineWidth = 1.6;
  const n = frac > 0.6 ? 1 : frac > 0.3 ? 2 : 3;
  for (let k = 0; k < n; k++) { const sx = x + w * (0.25 + k * 0.25); c.beginPath(); c.moveTo(sx, y + hTop); c.lineTo(sx + 4, y + hTop + 7); c.lineTo(sx - 2, y + hTop + 13); c.lineTo(sx + 3, y + hTop + 20); c.stroke(); }
}
// a raised block: top face from y-lift, front face down to the tile's bottom
function block(x, y, lift, R, top, front) {
  ell(x + 24, y + 46, 24, 4, 'rgba(0,0,0,0.18)');
  const c = V.ctx;
  c.fillStyle = front || mix(R.stone, '#5a4a4f', 0.35); c.fillRect(x + 1, y + 48 - lift, 46, lift);
  c.fillStyle = top || R.stone; c.fillRect(x + 1, y + 16 - lift, 46, 32);
  c.strokeStyle = OUT; c.lineWidth = 2.2; c.strokeRect(x + 1, y + 16 - lift, 46, 32 + lift);
  c.beginPath(); c.moveTo(x + 1, y + 48 - lift); c.lineTo(x + 47, y + 48 - lift); c.stroke();
}
function bricks(x, y0, y1, color) {
  const c = V.ctx; c.strokeStyle = color; c.lineWidth = 1;
  for (let yy = y0 + 6, r = 0; yy < y1; yy += 7, r++) { c.beginPath(); c.moveTo(x + 2, yy); c.lineTo(x + 46, yy); c.stroke(); for (let xx = x + 6 + (r % 2) * 7; xx < x + 46; xx += 14) { c.beginPath(); c.moveTo(xx, yy - 7); c.lineTo(xx, yy); c.stroke(); } }
}
function merlons(x, y, color) { for (let n = 0; n < 4; n++) { V.ctx.fillStyle = color; V.ctx.fillRect(x + 3 + n * 12, y - 6, 7, 7); V.ctx.strokeStyle = OUT; V.ctx.lineWidth = 1.8; V.ctx.strokeRect(x + 3 + n * 12, y - 6, 7, 7); } }
function wall(t, x, y, R, look) {
  const lift = 10;
  block(x, y, lift, R);
  bricks(x, y + 48 - lift, y + 48, 'rgba(42,15,44,0.25)');
  merlons(x, y + 16 - lift, R.stone);
  cracks(x, y, 48, 16 - lift, t.hp / t.max);
}
function tower(t, x, y, R, time, look) {
  const lift = 18;
  block(x, y, lift, R, mix(R.stone, '#ffffff', 0.12));
  bricks(x, y + 48 - lift, y + 48, 'rgba(42,15,44,0.25)');
  merlons(x, y + 16 - lift, mix(R.stone, '#ffffff', 0.12));
  // our banner
  const c = V.ctx, fx = x + 40, fy = y + 6 - lift;
  line(fx, fy + 14, fx, fy - 14, 2.2, OUT);
  const w = Math.sin(time * 3 + x) * 2;
  poly([[fx, fy - 14], [fx - 16, fy - 11 + w], [fx - 14, fy - 7 + w * 0.5], [fx - 16, fy - 3 + w], [fx, fy - 4]], US.cloth, 1.8);
  cracks(x, y, 48, 16 - lift, t.hp / t.max);
}
function gate(t, x, y, R, look) {
  const lift = 12;
  block(x, y, lift, R);
  merlons(x, y + 16 - lift, R.stone);
  // a wooden door on the front face, darker as it takes blows
  const frac = t.hp / t.max, wood = mix('#b07a45', '#4a2c18', 1 - frac);
  const c = V.ctx;
  c.fillStyle = wood; c.beginPath(); c.moveTo(x + 12, y + 48); c.lineTo(x + 12, y + 32); c.quadraticCurveTo(x + 24, y + 18, x + 36, y + 32); c.lineTo(x + 36, y + 48); c.closePath(); c.fill(); c.strokeStyle = OUT; c.lineWidth = 2; c.stroke();
  c.strokeStyle = 'rgba(42,15,44,0.5)'; c.lineWidth = 1.2; for (const xx of [20, 28]) { c.beginPath(); c.moveTo(x + xx, y + 26); c.lineTo(x + xx, y + 48); c.stroke(); }
  c.fillStyle = '#6b6b78'; c.fillRect(x + 12, y + 36, 24, 3);
  // the gate's own hp in pips on the door
  cracks(x, y, 48, 16 - lift, frac);
}
function keep(t, x, y, R, time, look) {
  const c = V.ctx, lift = 26;
  ell(x + 24, y + 46, 26, 5, 'rgba(0,0,0,0.22)');
  c.fillStyle = mix(R.stone, '#5a4a4f', 0.3); c.fillRect(x - 2, y + 22, 52, 26);
  c.fillStyle = mix(R.stone, '#ffffff', 0.18); c.fillRect(x - 2, y - 10 - lift + 14, 52, 32 + 14);
  c.strokeStyle = OUT; c.lineWidth = 2.4; c.strokeRect(x - 2, y - lift + 4, 52, 44 + lift - 4);
  c.beginPath(); c.moveTo(x - 2, y + 22); c.lineTo(x + 50, y + 22); c.stroke();
  bricks(x, y + 22, y + 48, 'rgba(42,15,44,0.25)');
  for (let n = 0; n < 5; n++) { c.fillStyle = mix(R.stone, '#ffffff', 0.18); c.fillRect(x - 1 + n * 11, y - lift - 3, 7, 8); c.strokeStyle = OUT; c.lineWidth = 1.8; c.strokeRect(x - 1 + n * 11, y - lift - 3, 7, 8); }
  // door and windows
  c.fillStyle = '#4a2c18'; roundRect(x + 18, y + 32, 12, 16, 5); c.fill(); c.stroke();
  for (const wx of [8, 36]) { c.fillStyle = look.night ? '#ffd166' : OUT; c.fillRect(x + wx, y + 28, 4, 7); }
  // the big banner
  const fx = x + 24, fy = y - lift - 4, w = Math.sin(time * 2.6) * 3;
  line(fx, fy, fx, fy - 26, 2.6, OUT);
  poly([[fx, fy - 26], [fx + 22, fy - 22 + w], [fx + 18, fy - 16 + w * 0.6], [fx + 22, fy - 10 + w], [fx, fy - 12]], US.cloth, 2);
  ell(fx + 9, fy - 18 + w * 0.5, 3, 3, US.trim);
  cracks(x - 2, y + 2, 52, -lift + 4, t.hp / t.max);
  if (look.hit > 0) { c.fillStyle = hexA('#ff4d6d', Math.min(0.5, look.hit)); c.fillRect(x - 2, y - lift + 4, 52, 44 + lift - 4); }
}
function house(t, x, y, roof) {
  const c = V.ctx;
  ell(x + 24, y + 44, 18, 4, 'rgba(0,0,0,0.18)');
  c.fillStyle = '#f4e3c1'; c.fillRect(x + 9, y + 24, 30, 20); c.strokeStyle = OUT; c.lineWidth = 2; c.strokeRect(x + 9, y + 24, 30, 20);
  poly([[x + 5, y + 26], [x + 24, y + 8], [x + 43, y + 26]], roof, 2);
  c.fillStyle = '#6e4423'; c.fillRect(x + 20, y + 32, 8, 12);
  c.fillStyle = '#7cc4ff'; c.fillRect(x + 12, y + 29, 5, 5); c.fillRect(x + 31, y + 29, 5, 5);
  cracks(x + 6, y + 10, 36, 14, t.hp / t.max);
}
function granary(t, x, y) {
  const c = V.ctx;
  ell(x + 24, y + 44, 20, 4, 'rgba(0,0,0,0.18)');
  c.fillStyle = '#c0573e'; c.fillRect(x + 7, y + 22, 34, 22); c.strokeStyle = OUT; c.lineWidth = 2; c.strokeRect(x + 7, y + 22, 34, 22);
  c.beginPath(); c.moveTo(x + 4, y + 24); c.quadraticCurveTo(x + 24, y + 2, x + 44, y + 24); c.closePath(); c.fillStyle = '#8a3a2a'; c.fill(); c.stroke();
  c.strokeStyle = '#f4e3c1'; c.lineWidth = 2; c.strokeRect(x + 18, y + 30, 12, 14); c.beginPath(); c.moveTo(x + 18, y + 30); c.lineTo(x + 30, y + 44); c.moveTo(x + 30, y + 30); c.lineTo(x + 18, y + 44); c.stroke();
  // a wheat sheaf
  for (let n = -2; n <= 2; n++) line(x + 40, y + 44, x + 40 + n * 2, y + 30, 1.6, '#e9c46a');
  cracks(x + 6, y + 10, 36, 14, t.hp / t.max);
}
function stakes(x, y) {
  for (let n = 0; n < 4; n++) {
    const sx = x + 8 + n * 10, sy = y + 36 - (n % 2) * 6;
    poly([[sx - 3, sy + 6], [sx - 3, sy - 8], [sx, sy - 14], [sx + 3, sy - 8], [sx + 3, sy + 6]], '#b07a45', 1.6);
  }
  line(x + 4, y + 34, x + 44, y + 30, 2, '#6e4423');
}
// Your trebuchet. `arm` 0 = cocked (arm down at the back), 1 = thrown.
export function trebuchet(x, y, arm, t) {
  const c = V.ctx, bx = x + 24, by = y + 40;
  ell(bx, by + 4, 22, 5, 'rgba(0,0,0,0.2)');
  if (t && t.k !== 'treb') return;
  // frame
  c.fillStyle = '#8a5a2b'; c.strokeStyle = OUT; c.lineWidth = 2;
  c.fillRect(bx - 20, by - 4, 40, 6); c.strokeRect(bx - 20, by - 4, 40, 6);
  poly([[bx - 12, by - 2], [bx - 2, by - 30], [bx + 2, by - 30], [bx + 12, by - 2], [bx + 8, by - 2], [bx, by - 24], [bx - 8, by - 2]], '#a8713f', 1.8);
  ell(bx - 14, by + 3, 4, 4, '#5a3a1e', 1.6); ell(bx + 14, by + 3, 4, 4, '#5a3a1e', 1.6);
  // the throwing arm swings about the pivot
  const a = -2.3 + arm * 2.9, px = bx, py = by - 28;
  const long = 26, short = 9;
  const ex = px + Math.cos(a) * long, ey = py + Math.sin(a) * long;
  const cx = px - Math.cos(a) * short, cy = py - Math.sin(a) * short;
  line(cx, cy, ex, ey, 4, OUT); line(cx, cy, ex, ey, 2.2, '#c08a52');
  // counterweight box
  c.fillStyle = '#6b6b78'; c.fillRect(cx - 6, cy, 12, 10); c.strokeStyle = OUT; c.lineWidth = 1.8; c.strokeRect(cx - 6, cy, 12, 10);
  // sling and stone
  if (arm < 0.5) { line(ex, ey, ex + 4, ey + 8, 1.2, OUT); ell(ex + 4, ey + 10, 3.5, 3.5, '#8d8a9c', 1.4); }
  ell(px, py, 2.6, 2.6, US.trim, 1.4);
  if (t) cracks(x + 6, y + 6, 36, 10, t.hp / t.max);
}

// ---------- people ----------
// A little figure: body, head and one prop. `pose`: bob (0-1), lunge (px
// toward the target), face (+1 right / -1 left), hurt (0-1 flash).
function figure(x, y, P, pal, gear, pose) {
  const c = V.ctx, b = pose.bob || 0, fx = pose.face || 1;
  const yy = y - b * 2;
  ell(x, y + 9, 7, 2.6, 'rgba(0,0,0,0.22)');
  // legs
  line(x - 2.5, yy + 4, x - 3, y + 9, 2.6, OUT); line(x + 2.5, yy + 4, x + 3, y + 9, 2.6, OUT);
  // body
  c.fillStyle = pose.hurt > 0 ? '#ffffff' : pal.cloth; roundRect(x - 6, yy - 6, 12, 12, 4); c.fill(); c.strokeStyle = OUT; c.lineWidth = 2; c.stroke();
  c.fillStyle = pal.cloth2; c.fillRect(x - 5, yy + 2, 10, 3);
  // head
  ell(x, yy - 11, 5.2, 5.2, pose.hurt > 0 ? '#ffffff' : pal.skin, 2);
  // eyes
  ell(x + fx * 1.8, yy - 11.5, 0.9, pose.blink ? 0.2 : 1.2, OUT);
  ell(x + fx * 1.8 + (fx > 0 ? -3 : 3), yy - 11.5, 0.9, pose.blink ? 0.2 : 1.2, OUT);
  gear(x, yy, fx, P);
}
const hood = (col) => (x, y, fx) => { const c = V.ctx; c.fillStyle = col; c.beginPath(); c.arc(x, y - 12, 6, Math.PI, 0); c.lineTo(x + 6 * -fx, y - 9); c.closePath(); c.fill(); c.strokeStyle = OUT; c.lineWidth = 1.8; c.stroke(); };
const helm = (col, horns) => (x, y) => {
  const c = V.ctx; c.fillStyle = col; c.beginPath(); c.arc(x, y - 12, 5.8, Math.PI, 0); c.closePath(); c.fill(); c.strokeStyle = OUT; c.lineWidth = 1.8; c.stroke();
  if (horns) { poly([[x - 5, y - 14], [x - 10, y - 20], [x - 4, y - 17]], HOST.horn, 1.4); poly([[x + 5, y - 14], [x + 10, y - 20], [x + 4, y - 17]], HOST.horn, 1.4); }
};
const GEAR = {
  archer: (x, y, fx, P) => { hood(US.cloth2)(x, y, fx); const c = V.ctx; c.strokeStyle = '#8a5a2b'; c.lineWidth = 2; c.beginPath(); c.arc(x + fx * 7, y - 2, 8, -1.2, 1.2, false); if (fx < 0) { c.beginPath(); c.arc(x - 7, y - 2, 8, Math.PI - 1.2, Math.PI + 1.2); } c.stroke(); line(x + fx * 7 + (fx > 0 ? 2.8 : -2.8), y - 9.5, x + fx * 7 + (fx > 0 ? 2.8 : -2.8), y + 5.5, 0.8, '#f4e3c1'); },
  pike: (x, y, fx, P) => { helm(US.steel)(x, y); line(x + fx * 6, y + 6, x + fx * 9 + (P.lunge || 0) * fx, y - 24, 2.2, '#8a5a2b'); poly([[x + fx * 9 + (P.lunge || 0) * fx - 2, y - 24], [x + fx * 9 + (P.lunge || 0) * fx, y - 31], [x + fx * 9 + (P.lunge || 0) * fx + 2, y - 24]], US.steel, 1.2); },
  mason: (x, y, fx) => { const c = V.ctx; c.fillStyle = US.trim; c.beginPath(); c.ellipse(x, y - 15, 6.5, 2.6, 0, 0, Math.PI * 2); c.fill(); c.strokeStyle = OUT; c.lineWidth = 1.6; c.stroke(); line(x + fx * 6, y + 2, x + fx * 11, y - 7, 2, '#8a5a2b'); V.ctx.fillStyle = '#6b6b78'; V.ctx.fillRect(x + fx * 11 - 3, y - 10, 6, 4); },
  raider: (x, y, fx, P) => { helm(HOST.dark, true)(x, y); line(x + fx * 6, y + 4, x + fx * 11, y - 8, 2.2, '#6e4423'); poly([[x + fx * 10, y - 9], [x + fx * 16, y - 12], [x + fx * 15, y - 4]], HOST.steel, 1.4); },
  bowman: (x, y, fx) => { hood(HOST.cloth2)(x, y, fx); const c = V.ctx; c.strokeStyle = '#6e4423'; c.lineWidth = 2; c.beginPath(); if (fx > 0) c.arc(x + 7, y - 2, 8, -1.2, 1.2); else c.arc(x - 7, y - 2, 8, Math.PI - 1.2, Math.PI + 1.2); c.stroke(); },
  outrider: (x, y, fx) => { helm(HOST.dark, true)(x, y); line(x - fx * 4, y + 2, x + fx * 16, y - 4, 2, '#6e4423'); },
  scaler: (x, y, fx) => { helm(HOST.dark, false)(x, y); const c = V.ctx; c.strokeStyle = '#b07a45'; c.lineWidth = 2; c.beginPath(); c.moveTo(x - 10, y + 8); c.lineTo(x + 10, y - 22); c.moveTo(x - 4, y + 10); c.lineTo(x + 16, y - 20); for (let n = 0; n < 5; n++) { const t = n / 4; c.moveTo(x - 10 + t * 20, y + 8 - t * 30); c.lineTo(x - 4 + t * 20, y + 10 - t * 30); } c.stroke(); },
  pavise: (x, y, fx) => { helm(HOST.dark, true)(x, y); const c = V.ctx; c.fillStyle = HOST.cloth; roundRect(x + fx * 4 - 8, y - 18, 16, 28, 3); c.fill(); c.strokeStyle = OUT; c.lineWidth = 2; c.stroke(); c.fillStyle = HOST.horn; c.fillRect(x + fx * 4 - 2, y - 14, 4, 20); },
};

export function drawSquad(k, x, y, pose) {
  const c = V.ctx;
  c.save();
  if (pose.alpha != null) c.globalAlpha = pose.alpha;
  const g = GEAR[k];
  const bob = pose.bob || 0;
  figure(x - 9 + (pose.lunge || 0) * (pose.face || 1) * 0.5, y + 2, pose, US, g, { ...pose, bob });
  figure(x + 8 + (pose.lunge || 0) * (pose.face || 1), y + 6, pose, US, g, { ...pose, bob: 1 - bob });
  c.restore();
}

export function drawFoe(k, x, y, pose, time) {
  const c = V.ctx;
  c.save();
  if (pose.alpha != null) c.globalAlpha = pose.alpha;
  const L = (pose.lunge || 0) * (pose.face || 1);
  if (k === 'ram') ram(x + L, y, pose, time);
  else if (k === 'mangonel') mangonel(x + L, y, pose);
  else if (k === 'belfry') belfry(x + L, y, pose);
  else if (k === 'thunder') thunder(x, y, pose, time);
  else if (k === 'outrider') { horse(x + L, y + 4, pose); figure(x + L - 2, y - 4, pose, HOST, GEAR.outrider, pose); }
  else if (k === 'raider' || k === 'pavise') { figure(x - 8 + L * 0.6, y + 2, pose, HOST, GEAR[k], pose); figure(x + 8 + L, y + 6, pose, HOST, GEAR[k], { ...pose, bob: 1 - (pose.bob || 0) }); }
  else figure(x + L, y + 4, pose, HOST, GEAR[k] || GEAR.raider, pose);
  c.restore();
}
function horse(x, y, pose) {
  const c = V.ctx, b = (pose.bob || 0) * 2;
  ell(x, y + 9, 13, 3, 'rgba(0,0,0,0.22)');
  for (const lx of [-8, -3, 4, 9]) line(x + lx, y + 1 - b, x + lx + Math.sin((pose.bob || 0) * 6 + lx) * 2, y + 9, 2.2, OUT);
  ell(x, y - b, 12, 6, '#7a5236', 2);
  ell(x + (pose.face || 1) * 12, y - 5 - b, 5, 4, '#7a5236', 2);
  line(x - (pose.face || 1) * 12, y - 2 - b, x - (pose.face || 1) * 16, y + 4 - b, 2.5, OUT);
}
function ram(x, y, pose, time) {
  const c = V.ctx, sw = pose.lunge ? pose.lunge * 0.6 : Math.sin(time * 2) * 1.5;
  ell(x, y + 12, 20, 4, 'rgba(0,0,0,0.22)');
  for (const wx of [-13, 13]) { ell(x + wx, y + 9, 5, 5, '#5a3a1e', 2); }
  // the log
  c.fillStyle = '#8a5a2b'; roundRect(x - 18, y - 4 + sw * 0.1, 36, 9, 4); c.fill(); c.strokeStyle = OUT; c.lineWidth = 2; c.stroke();
  ell(x, y - 0.5 - 6, 6, 4.5, '#5d6470', 2);
  // the roof
  poly([[x - 17, y - 6], [x, y - 22], [x + 17, y - 6]], HOST.cloth2, 2);
  line(x - 11, y - 12, x + 11, y - 12, 1.2, 'rgba(0,0,0,0.3)');
}
function mangonel(x, y, pose) {
  const c = V.ctx, arm = pose.arm || 0;
  ell(x, y + 12, 18, 4, 'rgba(0,0,0,0.22)');
  c.fillStyle = '#8a5a2b'; c.fillRect(x - 16, y + 2, 32, 6); c.strokeStyle = OUT; c.lineWidth = 2; c.strokeRect(x - 16, y + 2, 32, 6);
  for (const wx of [-12, 12]) ell(x + wx, y + 10, 4, 4, '#5a3a1e', 1.8);
  poly([[x - 6, y + 2], [x - 2, y - 10], [x + 2, y - 10], [x + 6, y + 2]], '#a8713f', 1.6);
  const a = -0.5 - arm * 1.4, px = x, py = y - 8;
  line(px - 16 * Math.cos(a) * -1, py, px + Math.cos(a - 2.2) * 20, py + Math.sin(a - 2.2) * 20, 3, '#6e4423');
  ell(px + Math.cos(a - 2.2) * 20, py + Math.sin(a - 2.2) * 20, 4, 3, '#8d8a9c', 1.4);
  c.fillStyle = HOST.cloth; c.fillRect(x - 3, y - 2, 6, 4);
}
function belfry(x, y, pose) {
  const c = V.ctx, b = (pose.bob || 0) * 1.2;
  ell(x, y + 14, 20, 4, 'rgba(0,0,0,0.25)');
  for (const wx of [-14, 14]) ell(x + wx, y + 11, 5, 5, '#5a3a1e', 2);
  c.fillStyle = '#9a6a3a'; c.beginPath(); c.moveTo(x - 17, y + 8); c.lineTo(x - 13, y - 44 - b); c.lineTo(x + 13, y - 44 - b); c.lineTo(x + 17, y + 8); c.closePath(); c.fill(); c.strokeStyle = OUT; c.lineWidth = 2.2; c.stroke();
  c.strokeStyle = 'rgba(42,15,44,0.45)'; c.lineWidth = 1.2;
  for (let n = 0; n < 5; n++) { c.beginPath(); c.moveTo(x - 16 + n * 0.6, y - 2 - n * 9 - b * (n / 5)); c.lineTo(x + 16 - n * 0.6, y - 2 - n * 9 - b * (n / 5)); c.stroke(); }
  // hide covering and the drop-bridge at the top
  c.fillStyle = HOST.cloth2; c.fillRect(x - 13, y - 44 - b, 26, 10); c.strokeStyle = OUT; c.lineWidth = 1.8; c.strokeRect(x - 13, y - 44 - b, 26, 10);
  poly([[x - 6, y - 50 - b], [x, y - 58 - b], [x + 6, y - 50 - b]], HOST.cloth, 1.6);
}
function thunder(x, y, pose, time) {
  const c = V.ctx, glow = pose.loaded ? 0.5 + 0.5 * Math.sin(time * 10) : 0;
  ell(x, y + 14, 24, 5, 'rgba(0,0,0,0.3)');
  // cradle
  c.fillStyle = '#6e4423'; c.fillRect(x - 20, y + 4, 40, 8); c.strokeStyle = OUT; c.lineWidth = 2; c.strokeRect(x - 20, y + 4, 40, 8);
  for (const wx of [-15, 15]) ell(x + wx, y + 12, 6, 6, '#3d2b3d', 2);
  // the barrel, pointing down at your walls, with a scowling face
  c.fillStyle = '#3a3440'; roundRect(x - 13, y - 26, 26, 34, 10); c.fill(); c.strokeStyle = OUT; c.lineWidth = 2.4; c.stroke();
  c.strokeStyle = '#c9a227'; c.lineWidth = 2.2; for (const yy of [-18, -6, 4]) { c.beginPath(); c.moveTo(x - 13, y + yy); c.lineTo(x + 13, y + yy); c.stroke(); }
  ell(x, y + 8, 10, 5, '#1a1420', 2);
  if (glow) ell(x, y + 8, 8 * glow, 4 * glow, '#ff6b3d');
  // eyes
  poly([[x - 9, y - 14], [x - 3, y - 11], [x - 9, y - 9]], '#ffd166', 1.2); poly([[x + 9, y - 14], [x + 3, y - 11], [x + 9, y - 9]], '#ffd166', 1.2);
  // fuse
  line(x + 6, y - 26, x + 10, y - 34, 1.6, OUT);
  if (pose.loaded) ell(x + 10, y - 35, 2.5 + Math.random() * 1.5, 2.5 + Math.random() * 1.5, '#ffd166');
}

// small icons used by the panel and overlays
export function swordsIcon(x, y, s, col) {
  line(x - s, y - s, x + s, y + s, 3.4, OUT); line(x + s, y - s, x - s, y + s, 3.4, OUT);
  line(x - s, y - s, x + s, y + s, 1.8, col || '#ffffff'); line(x + s, y - s, x - s, y + s, 1.8, col || '#ffffff');
}
export function hpPips(x, y, hp, max, side) {
  const c = V.ctx, w = Math.min(7, 30 / max), gap = 1.5, total = max * w + (max - 1) * gap;
  for (let n = 0; n < max; n++) {
    c.fillStyle = n < hp ? (side === 'us' ? '#3ddc97' : '#ff4d6d') : 'rgba(42,15,44,0.45)';
    c.fillRect(x - total / 2 + n * (w + gap), y, w, 4);
    c.strokeStyle = OUT; c.lineWidth = 1; c.strokeRect(x - total / 2 + n * (w + gap), y, w, 4);
  }
}
export { US, HOST, label };
