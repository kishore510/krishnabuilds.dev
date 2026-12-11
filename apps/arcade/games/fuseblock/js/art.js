// The cast and the props, drawn in code with bold outlines: Pip and the
// crew (one small rig: walk cycle, a scarf on a spring, blinks, cheers, a
// sooty tumble), the five critters with their tells, the four bosses,
// charges, boulders, rubble, ore, gear and the lift.
import { V, OUT, ell, line, poly, roundRect, label, glow, hexA, mix, star4, hash } from './gfx.js';

const TAU = Math.PI * 2;

// ---------- miners ----------
export const PIP_PAL = { suit: '#3a6fe0', suitDark: '#2a4fa8', hat: '#ffcf3a', hatDark: '#d9a21a', skin: '#ffd6b0', hair: '#7a3e1e', scarf: '#ff4d5e', boots: '#5a3520' };
export function crewPal(id) {
  const h = [...id].reduce((a, ch) => a * 31 + ch.charCodeAt(0), 7);
  const suits = ['#e07a3a', '#3aa76d', '#9b5de5', '#e05a8a', '#2bb3c0', '#c2a83a'];
  const hats = ['#f4f1e8', '#ffb347', '#8ecae6', '#ffd166', '#f7a1c4', '#bde0a0'];
  const skins = ['#ffd6b0', '#e8b48a', '#c98d5e', '#8d5a3b', '#f2c9a0'];
  const suit = suits[h % 6];
  return { suit, suitDark: mix(suit, '#2a0f2c', 0.3), hat: hats[(h >> 3) % 6], hatDark: mix(hats[(h >> 3) % 6], '#2a0f2c', 0.25), skin: skins[(h >> 5) % 5], hair: ['#2a1a12', '#7a3e1e', '#c9a35a', '#5a5a6a'][(h >> 7) % 4], scarf: null, boots: '#4a2c1a' };
}
// o: face [dx,dy], walk (distance), moving, blink, scarf [dx,dy] (spring), steel (hard hat gear),
//    cheer 0-1, squash, dizzy (0-1 sooty tumble), wave, scale
export function miner(x, y, pal, o) {
  const c = V.ctx, f = o.face || [0, 1], side = f[0] !== 0, back = f[1] < 0 && !side;
  const s = o.scale || 1;
  const ph = (o.walk || 0) * TAU * 1.15, mv = o.moving ? 1 : 0;
  const bob = mv * Math.abs(Math.sin(ph)) * 1.6, sq = o.squash || 0;
  c.save(); c.translate(x, y); c.scale(s, s);
  if (f[0] < 0) c.scale(-1, 1);
  ell(0, 13, 10, 3.6, 'rgba(20,8,24,0.32)');
  if (o.dizzy) { c.globalAlpha = 1; }
  c.translate(0, -bob); c.scale(1 + sq * 0.12, 1 - sq * 0.12);
  // scarf tail, behind
  if (pal.scarf) {
    const sx = (o.scarf ? o.scarf[0] : 0) * (f[0] < 0 ? -1 : 1), sy = o.scarf ? o.scarf[1] : 0;
    const bx = side ? -4 : 3, by = 0;
    c.beginPath(); c.moveTo(bx, by - 1); c.quadraticCurveTo(bx + sx * 0.5 + 2, by + sy * 0.5 + 3, bx + sx, by + sy + 4);
    c.lineTo(bx + sx + 3, by + sy + 7); c.quadraticCurveTo(bx + sx * 0.5 + 5, by + sy * 0.5 + 4, bx + 4, by + 2); c.closePath();
    c.fillStyle = pal.scarf; c.fill(); c.lineWidth = 1.6; c.strokeStyle = OUT; c.stroke();
  }
  // legs and boots
  const lg = mv * Math.sin(ph) * 2.6;
  if (side) { ell(-2 + lg, 11, 3.6, 2.6, pal.boots, 1.6); ell(2 - lg, 11, 3.6, 2.6, pal.boots, 1.6); }
  else { ell(-3.5, 11 - Math.max(0, lg) * 0.6, 3, 2.6, pal.boots, 1.6); ell(3.5, 11 - Math.max(0, -lg) * 0.6, 3, 2.6, pal.boots, 1.6); }
  // body (overalls)
  roundRect(-7, -1, 14, 12, 5); c.fillStyle = pal.suit; c.fill(); c.lineWidth = 2; c.strokeStyle = OUT; c.stroke();
  if (!back) { roundRect(-4, 1.5, 8, 5, 1.5); c.fillStyle = pal.suitDark; c.fill(); }
  else { roundRect(-5, 0, 10, 8, 2); c.fillStyle = mix(pal.suit, '#ffffff', 0.12); c.fill(); c.lineWidth = 1.4; c.stroke(); }
  // arms
  const cheer = o.cheer || 0, sw = mv * Math.sin(ph) * 3;
  const arm = (ax, swing) => {
    const ay = cheer ? -10 - cheer * 2 : 4 + swing * 0.3, ex = ax * (cheer ? 1.2 : 1) + (side ? swing : 0);
    line(ax * 0.75, 1, ex, ay, 4.2, OUT); line(ax * 0.75, 1, ex, ay, 2.4, pal.suit);
    ell(ex, ay, 2.4, 2.4, pal.skin, 1.4);
  };
  if (o.wave) { arm(-8, sw); const wy = -11 + Math.sin(o.wave * 12) * 1.5; line(6, 1, 9 + Math.sin(o.wave * 12) * 2, wy, 4.2, OUT); line(6, 1, 9 + Math.sin(o.wave * 12) * 2, wy, 2.4, pal.suit); ell(9 + Math.sin(o.wave * 12) * 2, wy, 2.4, 2.4, pal.skin, 1.4); }
  else if (side) arm(2, -sw); else { arm(-8, sw); arm(8, -sw); }
  // head
  const hy = -8;
  ell(0, hy, 8.2, 7.6, o.dizzy ? mix(pal.skin, '#3a2a30', 0.6) : pal.skin, 2);
  if (back) { ell(0, hy + 1, 7, 5.5, pal.hair); }
  else {
    const ex = side ? 2.5 : 0, look = side ? 1.5 : f[1] > 0 ? 0 : 0;
    if (o.dizzy) {
      for (const d of [-3.2, 3.2]) { line(ex + d - 1.4, hy - 1.4, ex + d + 1.4, hy + 1.4, 1.6); line(ex + d - 1.4, hy + 1.4, ex + d + 1.4, hy - 1.4, 1.6); }
    } else if (o.blink) { line(ex - 4.6, hy, ex - 1.8, hy, 1.6); line(ex + 1.8, hy, ex + 4.6, hy, 1.6); }
    else {
      const eyes = side ? [1.2, 5] : [-3.2, 3.2];
      for (const d of eyes) { ell(d, hy - 0.5, 2.2, 2.6, '#ffffff', 1.1); ell(d + look * 0.6, hy, 1.2, 1.5, OUT); }
    }
    if (!side) { ell(-5, hy + 3, 1.8, 1.1, 'rgba(255,110,120,0.55)'); ell(5, hy + 3, 1.8, 1.1, 'rgba(255,110,120,0.55)'); }
    else ell(5.5, hy + 3, 1.6, 1, 'rgba(255,110,120,0.55)');
    if (cheer || o.dizzy) { c.beginPath(); c.arc(ex, hy + 3, 2.2, 0, Math.PI); c.fillStyle = OUT; c.fill(); }
    else { c.beginPath(); c.arc(ex, hy + 2.6, 1.6, 0.2, Math.PI - 0.2); c.lineWidth = 1.3; c.strokeStyle = OUT; c.stroke(); }
  }
  // hard hat (steel when you have the hard hat gear)
  if (!o.hatOff) {
    const hat = o.steel ? '#cfd8e3' : pal.hat, hatD = o.steel ? '#8796a8' : pal.hatDark;
    c.beginPath(); c.ellipse(0, hy - 3.5, 9, 7, 0, Math.PI, TAU); c.closePath(); c.fillStyle = hat; c.fill(); c.lineWidth = 2; c.strokeStyle = OUT; c.stroke();
    roundRect(-10.5, hy - 4.5, 21, 3.4, 1.6); c.fillStyle = hatD; c.fill(); c.lineWidth = 1.8; c.stroke();
    line(0, hy - 10, 0, hy - 5, 1.3, hatD);
    if (o.steel) { ell(-4, hy - 6, 1, 1, '#ffffff'); ell(4, hy - 6, 1, 1, '#ffffff'); }
    if (!back) { // the lamp
      const lx = side ? 5.5 : 0;
      ell(lx, hy - 7, 2.8, 2.6, '#fff6c8', 1.4);
      if (!o.noGlow) glow(lx, hy - 7, 9, '#fff2a8', 0.5);
    }
  }
  c.restore();
}
// a dizzy tumble after a hit: sooty, spinning stars, hat off
export function pipDown(x, y, t, pal) {
  const c = V.ctx, k = Math.min(1, t / 0.35);
  if (t < 0.18) { glow(x, y, 26, '#ffffff', 0.8 * (1 - t / 0.18)); }
  const jump = Math.sin(Math.min(1, t / 0.5) * Math.PI) * 10;
  c.save(); c.globalAlpha = t > 1.05 ? Math.max(0, 1 - (t - 1.05) / 0.25) : 1;
  miner(x, y - jump, pal, { face: [0, 1], dizzy: 1, hatOff: true, squash: k * 0.3, noGlow: true });
  // the hat, flying off
  const hx = x + t * 28, hy = y - 22 - t * 30 + t * t * 60;
  c.save(); c.translate(hx, hy); c.rotate(t * 7);
  c.beginPath(); c.ellipse(0, 0, 8, 6, 0, Math.PI, TAU); c.closePath(); c.fillStyle = pal.hat; c.fill(); c.lineWidth = 1.8; c.strokeStyle = OUT; c.stroke();
  c.restore();
  for (let i = 0; i < 3; i++) { const a = t * 6 + (i * TAU) / 3; star4(x + Math.cos(a) * 10, y - 22 + Math.sin(a) * 3, 3.4, '#ffe066', a); }
  c.restore();
}

// ---------- critters ----------
// o: t (seconds alive), dir [dx,dy], st, die (0-1 death), hit flash
function deathFx(o) { if (!o.die) return 1; const c = V.ctx; const k = o.die; c.globalAlpha = Math.max(0, 1 - k * 1.3); return 1 + k * 0.6; }
export function grubble(x, y, o) {
  const c = V.ctx, t = o.t || 0, s = deathFx(o);
  c.save(); c.translate(x, y + 2); c.scale(s, s * (o.die ? 1 - o.die * 0.6 : 1));
  const fl = (o.dir && o.dir[0] < 0) ? -1 : 1; c.scale(fl, 1);
  ell(0, 10, 12, 3.5, 'rgba(20,8,24,0.3)');
  const segs = [[-8, 3, 5.2], [-3, 1.5, 6.4], [3, 0.5, 7.4]];
  segs.forEach(([sx, sy, r], i) => { const w = Math.sin(t * 9 + i * 1.3) * 1.1; ell(sx, sy + w, r, r * 0.9, i % 2 ? '#a6e05a' : '#8fcf45', 2); ell(sx - 1, sy + w - r * 0.4, r * 0.45, r * 0.25, 'rgba(255,255,255,0.35)'); });
  const hx = 7, hy = -1 + Math.sin(t * 9 + 4) * 1.1;
  ell(hx, hy, 7.6, 7, '#b8ec6a', 2);
  ell(hx + 1.5, hy - 2, 2.6, 3, '#ffffff', 1.1); ell(hx + 2.2, hy - 1.6, 1.3, 1.6, OUT);
  ell(hx + 5.5, hy - 1.5, 2, 2.4, '#ffffff', 1); ell(hx + 6, hy - 1.2, 1, 1.3, OUT);
  c.beginPath(); c.arc(hx + 4, hy + 3, 2, 0.1, Math.PI - 0.1); c.fillStyle = OUT; c.fill();
  ell(hx - 3, hy + 2.5, 1.6, 1, 'rgba(255,110,120,0.5)');
  c.restore();
}
export function skitter(x, y, o) {
  const c = V.ctx, t = o.t || 0, s = deathFx(o), d = o.dir || [1, 0];
  const ang = Math.atan2(d[1], d[0]);
  c.save(); c.translate(x, y + 1);
  ell(0, 9, 12, 3.5, 'rgba(20,8,24,0.3)');
  c.scale(s, s);
  const rear = o.st === 'rear' ? Math.min(1, (o.k || 0) / 0.3) : 0;
  c.rotate(ang);
  // legs
  const run = o.st === 'dash' ? 26 : o.moving ? 14 : 3;
  for (let i = -1; i <= 1; i++) for (const sd of [-1, 1]) { const w = Math.sin(t * run + i * 2 + (sd > 0 ? Math.PI : 0)) * 2.4; line(i * 4, sd * 3, i * 4 + w, sd * 10, 2.2, OUT); }
  // shell
  c.save(); c.scale(1 + rear * 0.15, 1 - rear * 0.05);
  ell(-1, 0, 10, 8, '#e85d3a', 2.2);
  line(-11, 0, 8, 0, 1.6, OUT);
  for (const [sx, sy] of [[-5, -3.5], [-5, 3.5], [1, -4], [1, 4]]) ell(sx, sy, 1.8, 1.6, '#ffd166');
  ell(-3, -4, 3, 1.4, 'rgba(255,255,255,0.35)');
  c.restore();
  // head and antennae
  ell(9 + rear * 2, 0, 5, 5.2, '#3a2230', 2);
  const aw = Math.sin(t * 6) * 1.5 + rear * 3;
  line(12, -2, 17 + rear * 2, -6 - aw, 1.4); line(12, 2, 17 + rear * 2, 6 + aw, 1.4);
  ell(11 + rear * 2, -2, 1.5, 1.5, o.st === 'rear' || o.st === 'dash' ? '#ff3b3b' : '#ffffff'); ell(11 + rear * 2, 2, 1.5, 1.5, o.st === 'rear' || o.st === 'dash' ? '#ff3b3b' : '#ffffff');
  c.restore();
  if (o.st === 'rear') { label('!', x, y - 20 - Math.sin(t * 20) * 1.5, 16, '#ff4d5e'); }
  if (o.st === 'daze') for (let i = 0; i < 3; i++) { const a = t * 5 + (i * TAU) / 3; star4(x + Math.cos(a) * 9, y - 12 + Math.sin(a) * 3, 3, '#ffe066', a); }
}
export function borer(x, y, o) {
  const c = V.ctx, t = o.t || 0, s = deathFx(o), d = o.dir || [1, 0];
  c.save(); c.translate(x, y + 2); c.scale(s, s);
  if (o.under) {
    // only the drill nose shows, poking out of the stones
    c.rotate(Math.atan2(d[1], d[0]));
    poly([[4, -5], [4, 5], [13, 0]], '#d7d4e3', 1.8);
    for (let i = 0; i < 3; i++) { const k = ((t * 3 + i / 3) % 1); line(5 + k * 7, -4 + k * 4, 5 + k * 7 + 1.5, 4 - k * 4, 1.2, '#8a86a0'); }
    c.restore(); return;
  }
  ell(0, 9, 12, 3.4, 'rgba(20,8,24,0.3)');
  const fl = d[0] < 0 ? -1 : 1; c.scale(fl, 1);
  for (let i = 2; i >= 0; i--) { const w = Math.sin(t * 7 - i) * 1.4; ell(-9 + i * 5, 2 + w, 5.5 - i * 0.3, 5, i % 2 ? '#a28fcf' : '#8e7bbd', 1.8); }
  ell(4, 0, 6.5, 6.5, '#b19fdc', 2);
  ell(3.5, -2, 2, 2.4, '#ffffff', 1); ell(4, -1.6, 1, 1.3, OUT);
  // the drill nose, turning
  poly([[8, -5], [8, 5], [18, 0]], '#d7d4e3', 1.8);
  for (let i = 0; i < 3; i++) { const k = ((t * 3 + i / 3) % 1); line(9 + k * 7, -4.5 + k * 4.5, 9 + k * 7 + 1.5, 4.5 - k * 4.5, 1.2, '#8a86a0'); }
  c.restore();
}
export function moth(x, y, o) {
  const c = V.ctx, t = o.t || 0, s = deathFx(o);
  const hover = Math.sin(t * 3) * 3;
  c.save(); c.translate(x, y - 6 + hover);
  ell(0, 18 - hover, 9, 2.8, 'rgba(20,8,24,0.22)');
  glow(0, 0, 26, '#7ff0ff', 0.35);
  c.scale(s, s);
  const flap = 0.55 + Math.abs(Math.sin(t * 16)) * 0.45;
  for (const sd of [-1, 1]) {
    c.save(); c.scale(sd * flap, 1);
    poly([[1, -2], [13, -11], [16, -2], [11, 4], [2, 3]], 'rgba(127,240,255,0.85)', 1.8);
    poly([[1, 2], [10, 5], [11, 11], [3, 7]], 'rgba(255,122,217,0.85)', 1.6);
    ell(10, -5, 2.2, 2.2, '#ffffff');
    c.restore();
  }
  ell(0, 1, 3.6, 7, '#fff1c9', 1.8);
  ell(0, -6, 3.6, 3.4, '#fff1c9', 1.6);
  line(-1, -9, -5, -15, 1.3); line(1, -9, 5, -15, 1.3);
  ell(-1.4, -6.5, 1, 1.2, OUT); ell(1.4, -6.5, 1, 1.2, OUT);
  c.restore();
}
export function fizzler(x, y, o) {
  const c = V.ctx, t = o.t || 0, s = deathFx(o);
  c.save(); c.translate(x, y + 2); c.scale(s, s);
  ell(0, 9, 10, 3.2, 'rgba(20,8,24,0.3)');
  const hop = o.moving ? Math.abs(Math.sin(t * 12)) * 2 : 0;
  c.translate(0, -hop);
  // feet
  ell(-4, 8, 3, 2, '#2a1a26', 1.4); ell(4, 8, 3, 2, '#2a1a26', 1.4);
  // a lumpy soot body
  c.beginPath();
  for (let i = 0; i < 14; i++) { const a = (i / 14) * TAU, r = 9 + Math.sin(i * 2.7 + t * 5) * 1.3; c.lineTo(Math.cos(a) * r, Math.sin(a) * r * 0.9); }
  c.closePath(); c.fillStyle = '#3d2c44'; c.fill(); c.lineWidth = 2; c.strokeStyle = OUT; c.stroke();
  // ember eyes and a grin
  ell(-3.5, -1, 2.4, 2, '#ffb347'); ell(3.5, -1, 2.4, 2, '#ffb347');
  ell(-3.5, -1, 1, 1, '#fff6c8'); ell(3.5, -1, 1, 1, '#fff6c8');
  c.beginPath(); c.moveTo(-4, 3.5); c.quadraticCurveTo(0, 6.5, 4, 3.5); c.lineWidth = 1.4; c.strokeStyle = '#ffb347'; c.stroke();
  // the flame on its head
  const fl = 1 + Math.sin(t * 20) * 0.15;
  poly([[-3, -7], [0, -14 * fl], [3, -7]], '#ff7a1a');
  poly([[-1.6, -7], [0, -11 * fl], [1.6, -7]], '#ffe066');
  c.restore();
}
export const CRITTER_ART = { g: grubble, s: skitter, b: borer, m: moth, f: fizzler };

// ---------- bosses (x, y: the middle of their 2 x 2 cells; u: a cell) ----------
export function mole(x, y, o, u) {
  const c = V.ctx, t = o.t || 0;
  if (o.st === 'under') {
    // a mound of earth that ploughs along
    const w = Math.sin(t * 14) * 1.5;
    ell(x, y + 10, u * 0.9, u * 0.35, 'rgba(20,8,24,0.3)');
    ell(x, y + 4 + w * 0.3, u * 0.8, u * 0.45, '#8a6a4e', 2.5);
    for (let i = 0; i < 5; i++) ell(x - u * 0.5 + i * u * 0.25, y + Math.sin(t * 9 + i) * 2, 4, 3.4, i % 2 ? '#6b4a3a' : '#a0805e', 1.5);
    return;
  }
  const rise = o.st === 'dig' ? 1 - o.k : o.st === 'up' && o.k < 0.25 ? o.k / 0.25 : 1;
  c.save(); c.beginPath(); c.rect(x - u * 1.4, y - u * 1.6, u * 2.8, u * 2.15); c.clip();
  c.translate(x, y + (1 - rise) * u * 1.3);
  if (o.hit) c.filter = 'brightness(2.2)';
  // the body
  ell(0, 8, u * 0.95, u * 0.82, '#6b4a3a', 3);
  ell(0, 14, u * 0.6, u * 0.45, '#8f6a52');
  // claws
  for (const sd of [-1, 1]) {
    c.save(); c.translate(sd * u * 0.75, 12 + Math.sin(t * 8 + sd) * 2); c.rotate(sd * 0.4);
    ell(0, 0, 10, 8, '#e9c9a8', 2.4);
    for (let i = -1; i <= 1; i++) poly([[i * 5 - 2, 4], [i * 5 + 2, 4], [i * 6, 13]], '#f6eedd', 1.6);
    c.restore();
  }
  // face
  ell(-9, -6, 3, 3.2, OUT); ell(9, -6, 3, 3.2, OUT); ell(-8.4, -7, 1, 1, '#ffffff'); ell(9.6, -7, 1, 1, '#ffffff');
  // the star nose
  c.save(); c.translate(0, 2);
  for (let i = 0; i < 10; i++) { const a = (i / 10) * TAU + Math.sin(t * 6) * 0.1; ell(Math.cos(a) * 7, Math.sin(a) * 6, 3, 2.4, '#ff8fab', 1.2); }
  ell(0, 0, 5, 4.4, '#ff6f91', 1.6);
  c.restore();
  c.beginPath(); c.arc(0, 12, 6, 0.15, Math.PI - 0.15); c.fillStyle = OUT; c.fill();
  poly([[-3, 12], [-1, 12], [-2, 16]], '#ffffff'); poly([[1, 12], [3, 12], [2, 16]], '#ffffff');
  c.restore();
  // dirt around the hole
  for (let i = 0; i < 7; i++) { const a = (i / 7) * TAU; ell(x + Math.cos(a) * u * 0.95, y + u * 0.55 + Math.sin(a) * u * 0.22, 6, 4, i % 2 ? '#8a6a4e' : '#a0805e', 1.6); }
}
export function drill(x, y, o, u) {
  const c = V.ctx, t = o.t || 0, d = o.dir || [1, 0], spin = o.st === 'charge' ? 30 : o.st === 'warn' ? 18 : o.st === 'stun' ? 0 : 5;
  c.save(); c.translate(x, y);
  ell(0, u * 0.85, u * 1.05, u * 0.28, 'rgba(20,8,24,0.32)');
  const shake = o.st === 'warn' ? Math.sin(t * 60) * 1.5 : o.st === 'charge' ? Math.sin(t * 80) * 1 : 0;
  c.translate(shake, 0);
  if (o.hit) c.filter = 'brightness(2.2)';
  const ang = Math.atan2(d[1], d[0]);
  // treads
  roundRect(-u * 0.95, u * 0.35, u * 1.9, u * 0.5, 8); c.fillStyle = '#3a2f36'; c.fill(); c.lineWidth = 2.5; c.strokeStyle = OUT; c.stroke();
  for (let i = 0; i < 7; i++) { const k = ((i / 7 + t * (o.st === 'charge' ? 3 : 0.5)) % 1); ell(-u * 0.85 + k * u * 1.7, u * 0.6, 3, 3, '#6b5a66'); }
  // boiler body
  roundRect(-u * 0.85, -u * 0.6, u * 1.7, u * 1.1, 12); c.fillStyle = '#c8763e'; c.fill(); c.lineWidth = 3; c.stroke();
  roundRect(-u * 0.85, -u * 0.6, u * 1.7, u * 0.3, 10); c.fillStyle = '#e09a5c'; c.fill();
  for (let i = 0; i < 6; i++) ell(-u * 0.7 + i * u * 0.28, -u * 0.15, 1.8, 1.8, '#7a4224');
  ell(u * 0.3, u * 0.1, 7, 3, '#3fb59b', 1.4);
  // gauge eyes
  for (const sd of [-1, 1]) {
    ell(sd * 10 - 6, -4, 7, 7, '#f6eedd', 2.2);
    const na = o.st === 'stun' ? t * 12 * sd : o.st === 'charge' ? -0.4 : 0.6 * sd;
    line(sd * 10 - 6, -4, sd * 10 - 6 + Math.cos(na - 1.5) * 5, -4 + Math.sin(na - 1.5) * 5, 1.8, '#e8434f');
  }
  // the smokestack
  roundRect(u * 0.45, -u * 1.05, 10, u * 0.5, 3); c.fillStyle = '#5a4a52'; c.fill(); c.lineWidth = 2.2; c.stroke();
  // the drill, facing where it will go
  c.save(); c.rotate(ang);
  c.translate(u * 0.85, 0);
  poly([[0, -u * 0.42], [0, u * 0.42], [u * 0.75, 0]], '#d7d4e3', 2.6);
  for (let i = 0; i < 4; i++) { const k = ((t * spin * 0.1 + i / 4) % 1); line(k * u * 0.7, -u * 0.42 * (1 - k), k * u * 0.7 + 4, u * 0.42 * (1 - k), 2, '#8a86a0'); }
  c.restore();
  c.restore();
  if (o.st === 'stun') for (let i = 0; i < 3; i++) { const a = t * 4 + (i * TAU) / 3; star4(x + Math.cos(a) * 18, y - u * 0.85 + Math.sin(a) * 4, 4, '#ffe066', a); }
}
export function queen(x, y, o, u) {
  const c = V.ctx, t = o.t || 0;
  const hover = Math.sin(t * 2.2) * 4;
  ell(x, y + u * 0.9, u * 0.7, u * 0.2, 'rgba(20,8,24,0.25)');
  c.save(); c.translate(x, y - 8 + hover);
  glow(0, 0, u * 1.6, o.st === 'lay' ? '#ff7ad9' : '#7ff0ff', o.st === 'lay' ? 0.55 : 0.32);
  if (o.hit) c.filter = 'brightness(2.2)';
  const flap = 0.6 + Math.abs(Math.sin(t * (o.st === 'lay' ? 14 : 7))) * 0.4;
  for (const sd of [-1, 1]) {
    c.save(); c.scale(sd * flap, 1);
    poly([[3, -6], [u * 0.9, -u * 0.85], [u * 1.15, -u * 0.2], [u * 0.8, u * 0.2], [4, 4]], 'rgba(127,240,255,0.88)', 2.6);
    poly([[3, 4], [u * 0.7, u * 0.3], [u * 0.75, u * 0.75], [6, u * 0.45]], 'rgba(255,122,217,0.9)', 2.2);
    ell(u * 0.75, -u * 0.35, 5, 5, '#ffffff', 1.6); ell(u * 0.75, -u * 0.35, 2.4, 2.4, '#ff7ad9');
    ell(u * 0.55, u * 0.5, 3, 3, '#ffffff');
    c.restore();
  }
  ell(0, 6, 7, 15, '#fff1c9', 2.4);
  for (let i = 0; i < 3; i++) line(-6, 2 + i * 6, 6, 2 + i * 6, 1.4, '#e8cf8f');
  ell(0, -12, 7.5, 7, '#fff1c9', 2.2);
  line(-2, -18, -9, -28 - Math.sin(t * 3) * 2, 1.8); line(2, -18, 9, -28 + Math.sin(t * 3) * 2, 1.8);
  ell(-9, -28, 2.4, 2.4, '#7ff0ff', 1.2); ell(9, -28, 2.4, 2.4, '#7ff0ff', 1.2);
  ell(-3, -12, 1.6, 2, OUT); ell(3, -12, 1.6, 2, OUT);
  // her crown
  poly([[-6, -18], [-6, -24], [-3, -21], [0, -26], [3, -21], [6, -24], [6, -18]], '#ffd166', 1.8);
  c.restore();
}
export function golem(x, y, o, u) {
  const c = V.ctx, t = o.t || 0;
  const stomp = o.st === 'stomp' ? Math.min(1, o.k / 0.6) : 0;
  const step = o.moving ? Math.sin(t * 6) * 2 : 0;
  ell(x, y + u * 0.85, u * 0.95, u * 0.28, 'rgba(20,8,24,0.35)');
  c.save(); c.translate(x, y + 4 - stomp * 6);
  glow(0, 0, u * 1.4, '#ff6a2a', 0.25 + Math.sin(t * 3) * 0.05);
  if (o.hit) c.filter = 'brightness(2.2)';
  // legs
  roundRect(-u * 0.6, u * 0.25 + step, u * 0.45, u * 0.55, 6); c.fillStyle = '#3a2a2e'; c.fill(); c.lineWidth = 2.6; c.strokeStyle = OUT; c.stroke();
  roundRect(u * 0.15, u * 0.25 - step, u * 0.45, u * 0.55, 6); c.fill(); c.stroke();
  // body: a heap of basalt with lava in the cracks
  c.beginPath();
  const pts = [[-u * 0.8, u * 0.35], [-u * 0.95, -u * 0.2], [-u * 0.55, -u * 0.75], [0, -u * 0.9], [u * 0.55, -u * 0.75], [u * 0.95, -u * 0.2], [u * 0.8, u * 0.35]];
  pts.forEach(([px, py], i) => (i ? c.lineTo(px, py) : c.moveTo(px, py))); c.closePath();
  c.fillStyle = '#4a3438'; c.fill(); c.lineWidth = 3; c.strokeStyle = OUT; c.stroke();
  const lava = '#ff7a1a';
  line(-u * 0.5, -u * 0.5, -u * 0.2, -u * 0.1, 2.4, lava); line(-u * 0.2, -u * 0.1, -u * 0.35, u * 0.25, 2.4, lava);
  line(u * 0.4, -u * 0.55, u * 0.25, -u * 0.05, 2.4, lava); line(u * 0.25, -u * 0.05, u * 0.55, u * 0.2, 2.4, lava);
  // arms, raised to stomp
  for (const sd of [-1, 1]) {
    c.save(); c.translate(sd * u * 0.9, -u * 0.25); c.rotate(sd * (0.3 + stomp * 1.9));
    roundRect(-7, 0, 14, u * 0.75, 6); c.fillStyle = '#3a2a2e'; c.fill(); c.lineWidth = 2.6; c.stroke();
    ell(0, u * 0.8, 9, 8, '#4a3438', 2.6);
    c.restore();
  }
  // face
  const eye = o.st === 'stomp' ? '#ffe066' : '#ffb347';
  poly([[-12, -u * 0.35], [-4, -u * 0.32], [-6, -u * 0.22], [-12, -u * 0.25]], eye, 1.6);
  poly([[12, -u * 0.35], [4, -u * 0.32], [6, -u * 0.22], [12, -u * 0.25]], eye, 1.6);
  roundRect(-8, -u * 0.08, 16, 5, 2); c.fillStyle = lava; c.fill();
  // a crown of embers
  for (let i = -2; i <= 2; i++) { const fl = 1 + Math.sin(t * 12 + i) * 0.2; poly([[i * 7 - 3, -u * 0.85], [i * 7, -u * 0.85 - 10 * fl], [i * 7 + 3, -u * 0.85]], i % 2 ? '#ffe066' : '#ff7a1a'); }
  c.restore();
}
export const BOSS_ART = { mole, drill, queen, golem };

// ---------- props ----------
// a fuse block: a little crate of powder with a cord and a spark
export function charge(x, y, o) {
  const c = V.ctx, t = o.t || 0, left = o.left ?? 1, held = o.held;
  const urgent = held ? 0 : Math.max(0, 1 - left / 1.2);
  const pulse = 1 + Math.sin(t * (6 + urgent * 26)) * (0.05 + urgent * 0.08);
  c.save(); c.translate(x, y + 2); c.scale(pulse, 2 - pulse);
  ell(0, 9, 10, 3, 'rgba(20,8,24,0.3)');
  const body = o.owner === 'fizz' ? '#3d2c44' : o.owner === 'boss' ? '#c77dff' : '#e8434f';
  const flash = !held && left < 0.5 && Math.sin(t * 40) > 0;
  roundRect(-9, -7, 18, 15, 3); c.fillStyle = flash ? '#fff6e8' : body; c.fill(); c.lineWidth = 2.2; c.strokeStyle = OUT; c.stroke();
  c.fillStyle = held ? '#4ab0ff' : o.owner === 'pip' ? '#ffd166' : '#ffb347'; c.fillRect(-9, -1.5, 18, 3.5);
  c.strokeRect(-9, -1.5, 18, 3.5);
  ell(-4.5, -4.2, 2.5, 1.2, 'rgba(255,255,255,0.45)');
  if (held) {
    line(4, -7, 6, -15, 1.6); const on = Math.sin(t * 8) > 0;
    ell(6, -15.5, 2.2, 2.2, on ? '#7ff0ff' : '#2a6f8a', 1.2); if (on) glow(6, -15.5, 8, '#7ff0ff', 0.6);
  } else {
    // the cord burns down
    const len = 3 + 8 * Math.max(0, Math.min(1, left / 2.4));
    c.beginPath(); c.moveTo(0, -7); c.quadraticCurveTo(4, -7 - len * 0.6, 2, -7 - len); c.lineWidth = 2; c.strokeStyle = '#7a5a3a'; c.stroke();
    const sx = 2, sy = -7 - len;
    glow(sx, sy, 9 + urgent * 5, '#ffcf5a', 0.8);
    star4(sx, sy, 4 + Math.sin(t * 30) * 1.2, '#fff6c8', t * 10);
  }
  c.restore();
}
export function boulder(x, y, spin, pal) {
  const c = V.ctx;
  ell(x, y + 11, 12, 3.4, 'rgba(20,8,24,0.32)');
  ell(x, y, 13.5, 13, pal.boulder, 2.4);
  c.save(); c.beginPath(); c.arc(x, y, 12.4, 0, TAU); c.clip();
  ell(x + 4, y + 5, 11, 9, pal.boulderDark);
  c.translate(x, y); c.rotate(spin);
  line(-6, -3, -1, 2, 1.4, pal.boulderDark); line(-1, 2, 2, 0, 1.4, pal.boulderDark); line(3, 6, 7, 4, 1.4, pal.boulderDark);
  c.restore();
  ell(x - 4.5, y - 5, 4, 2.6, 'rgba(255,255,255,0.45)');
}
// a heap of loose stones (drawn into a sprite per seam)
export function rubbleTile(x, y, u, pal, seed) {
  const c = V.ctx;
  ell(x + u / 2, y + u - 4, u * 0.46, 4, 'rgba(20,8,24,0.28)');
  const stones = [[0.28, 0.72, 0.2], [0.72, 0.72, 0.2], [0.5, 0.74, 0.22], [0.33, 0.45, 0.19], [0.67, 0.46, 0.19], [0.5, 0.26, 0.18]];
  stones.forEach(([sx, sy, r], i) => {
    const h = hash(seed * 7 + i), cx = x + sx * u + (h - 0.5) * 3, cy = y + sy * u + (hash(seed + i * 3) - 0.5) * 2, rr = r * u * (0.9 + h * 0.2);
    c.beginPath();
    for (let k = 0; k < 7; k++) { const a = (k / 7) * TAU + h, q = rr * (0.82 + hash(seed + i * 11 + k) * 0.3); c.lineTo(cx + Math.cos(a) * q, cy + Math.sin(a) * q * 0.85); }
    c.closePath(); c.fillStyle = i % 2 ? pal.rubble : pal.rubbleLight; c.fill(); c.lineWidth = 1.8; c.strokeStyle = OUT; c.stroke();
    ell(cx - rr * 0.3, cy - rr * 0.35, rr * 0.32, rr * 0.18, 'rgba(255,255,255,0.4)');
  });
}
export function ore(x, y, value, t) {
  const c = V.ctx, bob = Math.sin(t * 4 + x) * 1.5;
  const col = value >= 100 ? '#ffd166' : value >= 50 ? '#c77dff' : '#ffcf5a';
  ell(x, y + 9, 7, 2.4, 'rgba(20,8,24,0.28)');
  c.save(); c.translate(x, y - bob);
  if (value >= 100) { // a little sack of nuggets
    poly([[-8, 7], [-7, -2], [-3, -6], [3, -6], [7, -2], [8, 7]], '#c9915a', 2);
    line(-3, -6, 3, -6, 2.2, '#7a4a2a');
    for (const [nx, ny] of [[-3, -8], [2, -9], [0, -11]]) poly([[nx - 3, ny + 2], [nx, ny - 3], [nx + 3, ny + 1]], col, 1.4);
  } else {
    poly([[-6, 2], [-3, -5], [3, -6], [6, 0], [2, 5], [-3, 5]], col, 2);
    poly([[-3, -5], [3, -6], [1, -1], [-2, -1]], 'rgba(255,255,255,0.55)');
  }
  if (Math.sin(t * 3 + x * 0.3) > 0.7) star4(5, -6, 3, '#ffffff', t * 4);
  c.restore();
}
// gear tokens: a cream coin with the thing on it
export function gearIcon(x, y, kind, r, t) {
  const c = V.ctx;
  r = r || 11;
  ell(x, y, r, r, '#fff7e8', 2);
  c.save(); c.translate(x, y); c.scale(r / 11, r / 11);
  if (kind === 'charge') { roundRect(-5.5, -3.5, 11, 9, 2); c.fillStyle = '#e8434f'; c.fill(); c.lineWidth = 1.5; c.strokeStyle = OUT; c.stroke(); c.fillStyle = '#ffd166'; c.fillRect(-5.5, 0, 11, 2); line(0, -3.5, 2, -7, 1.4, '#7a5a3a'); star4(2, -7.5, 2.6, '#ff9f1c'); }
  else if (kind === 'range') { for (let i = -1; i <= 1; i++) ell(i * 4.5, 0, 2.2 + (1 - Math.abs(i)) * 1.2, 2.2 + (1 - Math.abs(i)) * 1.2, i ? '#ffb347' : '#ff7a1a', 1.2); line(-8, 0, 8, 0, 1.2, '#ffe066'); }
  else if (kind === 'boots') { poly([[-4, -6], [1, -6], [1, 2], [6, 2], [6, 6], [-4, 6]], '#8a5a3a', 1.5); poly([[-6, -4], [-10, -6], [-9, -1], [-5, -1]], '#ffffff', 1.2); }
  else if (kind === 'shove') { roundRect(-6, -4, 8, 9, 3); c.fillStyle = '#ffd6b0'; c.fill(); c.lineWidth = 1.5; c.strokeStyle = OUT; c.stroke(); line(3, 0, 8, 0, 1.5); line(5, -3, 8, 0, 1.5); line(5, 3, 8, 0, 1.5); }
  else if (kind === 'plunger') { roundRect(-5, -1, 10, 7, 1.5); c.fillStyle = '#4ab0ff'; c.fill(); c.lineWidth = 1.5; c.strokeStyle = OUT; c.stroke(); line(0, -1, 0, -6, 1.8); line(-4, -6.5, 4, -6.5, 2.4); }
  else if (kind === 'hat') { c.beginPath(); c.ellipse(0, 2, 7, 6, 0, Math.PI, TAU); c.closePath(); c.fillStyle = '#cfd8e3'; c.fill(); c.lineWidth = 1.5; c.strokeStyle = OUT; c.stroke(); roundRect(-8.5, 1, 17, 3, 1.4); c.fillStyle = '#8796a8'; c.fill(); c.stroke(); }
  c.restore();
}
// the lift: a timber frame, a cage and a wheel; green when it's open
export function lift(x, y, u, open, t, ride) {
  const c = V.ctx;
  const top = y - u * 0.5, left = x - u * 0.46, w = u * 0.92;
  // the shaft below
  roundRect(left + 2, top + 3, w - 4, u - 6, 4); c.fillStyle = '#140a18'; c.fill();
  // timber posts and the head frame
  for (const px of [left - 1, left + w - 4]) { roundRect(px, top - 6, 5, u + 4, 1.5); c.fillStyle = '#8a5a3a'; c.fill(); c.lineWidth = 1.6; c.strokeStyle = OUT; c.stroke(); }
  roundRect(left - 3, top - 9, w + 6, 5, 2); c.fillStyle = '#a0704a'; c.fill(); c.stroke();
  // the wheel
  const wa = ride ? t * 8 : 0;
  ell(x, top - 10, 6, 6, '#5a4a52', 1.8); line(x + Math.cos(wa) * 5, top - 10 + Math.sin(wa) * 5, x - Math.cos(wa) * 5, top - 10 - Math.sin(wa) * 5, 1.4, '#c9c9d6');
  // the cage floor and bars
  if (!ride) {
    roundRect(left + 3, y + u * 0.28, w - 6, 4, 1.5); c.fillStyle = '#c9a06a'; c.fill(); c.lineWidth = 1.4; c.strokeStyle = OUT; c.stroke();
    if (!open) for (let i = 1; i < 4; i++) line(left + (w * i) / 4, top + 2, left + (w * i) / 4, y + u * 0.28, 1.6, '#8796a8');
  }
  // the lamp
  const col = open ? '#7ae582' : '#ff4d5e';
  ell(x + w * 0.38, top - 12, 3.4, 3.4, col, 1.4);
  if (open) glow(x + w * 0.38, top - 12, 14 + Math.sin(t * 6) * 3, '#7ae582', 0.6);
}
// a miner trapped in rubble: just a lamp glinting through the stones and a waving hand
export function trapped(x, y, t) {
  const c = V.ctx;
  glow(x + 3, y - 4, 12 + Math.sin(t * 5) * 2, '#fff2a8', 0.55);
  ell(x + 3, y - 4, 2.6, 2.4, '#fff6c8', 1.2);
  const wv = Math.sin(t * 9) * 2;
  line(x - 6, y - 2, x - 8 + wv, y - 12, 3.4, OUT); line(x - 6, y - 2, x - 8 + wv, y - 12, 1.8, '#ffd6b0');
  if (Math.sin(t * 2) > 0) { roundRect(x - 2, y - 26, 20, 11, 4); c.fillStyle = '#fff7e8'; c.fill(); c.lineWidth = 1.6; c.strokeStyle = OUT; c.stroke(); label('help!', x + 8, y - 20.5, 6.5, '#e8434f'); }
}
