// The characters and things, drawn seen from above at a slant: Nib the
// raccoon, Biscuit the yard dog, Mr Pell the warden, Duchess the cat,
// Jinx the magpie, the pocket items, snacks and keepsakes. Each actor
// bobs with its steps, squashes when it turns, blinks, and has a spring
// on its loose parts (tails, ears).
import { V, OUT, ell, line, poly, roundRect, star4, hexA, label, glow } from './gfx.js';

const TAU = Math.PI * 2;
const DX = [0, 1, 0, -1], DY = [-1, 0, 1, 0];

// a spring that lags behind a target angle
export function spring(s, target, dt, k = 60, damp = 9) {
  let d = target - s.a; while (d > Math.PI) d -= TAU; while (d < -Math.PI) d += TAU;
  s.v += (d * k - s.v * damp) * dt; s.a += s.v * dt;
  return s.a;
}
const blink = (t, seed) => ((t + seed * 1.7) % 3.6) < 0.12;
function eyes(x, y, dx, dy, r, t, seed, look) {
  const shut = blink(t, seed);
  for (const s of [-1, 1]) {
    const ex = x + s * r * 1.15 * (dy !== 0 ? 1 : 0.7), ey = y + (dx !== 0 ? -r * 0.2 : 0) + s * (dx !== 0 ? r * 0.05 : 0);
    if (shut) { line(ex - r * 0.7, ey, ex + r * 0.7, ey, 1.6); continue; }
    ell(ex, ey, r, r * 1.1, '#fff', 1.4);
    ell(ex + (look ? look[0] : dx) * r * 0.42, ey + (look ? look[1] : dy) * r * 0.42, r * 0.5, r * 0.55, OUT);
  }
}

// ---------- Nib ----------
// a: { x, y, face (0..3), moving, step (s), t, squash, coat, hidden, pepper, brolly, scared, tail (spring) }
export function drawNib(a) {
  const c = V.ctx, coat = a.coat, f = a.face;
  const dx = DX[f], dy = DY[f];
  const bob = a.moving ? Math.abs(Math.sin(a.step * Math.PI)) * 2.2 : Math.sin(a.t * 2.4) * 0.6;
  const sq = 1 + (a.squash || 0);
  c.save(); c.translate(a.x, a.y);
  ell(0, 8, 10, 3.6, 'rgba(0,0,0,0.3)');
  // pepper flames at the heels
  if (a.pepper) for (let i = 0; i < 3; i++) { const j = Math.sin(a.t * 30 + i * 2) * 2; ell(-dx * (9 + i * 3) + j * dy, -dy * (9 + i * 3) + 4 + j * dx, 3.5 - i, 3.5 - i, ['#ffcf5a', '#ff9f1c', '#ff4d4d'][i]); }
  c.translate(0, -bob); c.scale(1 / sq, sq);
  // tail: ringed, trails behind on a spring
  const ta = a.tail ? a.tail.a : Math.atan2(-dy, -dx);
  const wag = Math.sin(a.t * (a.moving ? 14 : 3)) * (a.moving ? 0.18 : 0.08);
  c.save(); c.rotate(ta + wag);
  for (let i = 0; i < 5; i++) {
    const tx = 7 + i * 3.4, r = 4.4 - i * 0.35;
    ell(tx, 0, r, r * 0.95, i % 2 ? coat.dark : coat.fur, 1.6);
  }
  c.restore();
  // feet
  const ph = a.moving ? Math.sin(a.step * TAU) * 2.4 : 0;
  for (const s of [-1, 1]) {
    ell(s * 6 * (dy ? 1 : 0.4) + dx * ph * s, 5 + (dx ? s * 2 : 0) + dy * ph * s, 3, 2.4, coat.dark, 1.4);
  }
  // body
  ell(0, 2, 9, 8, coat.fur, 2.4);
  ell(0, 4, 5.5, 4.5, coat.belly);
  // head, leaning the way he faces
  const hx = dx * 5, hy = dy * 4 - 5;
  // ears
  for (const s of [-1, 1]) {
    const ex = hx + s * (dy ? 6 : 4) - dx * 3, ey = hy - 6 + (dx ? s * 1.5 : 0);
    poly([[ex - 3.5, ey + 3], [ex, ey - 4], [ex + 3.5, ey + 3]], coat.fur, 1.8);
    ell(ex, ey + 1.2, 1.4, 1.8, coat.dark);
  }
  ell(hx, hy, 9, 7.6, coat.fur, 2.4);
  ell(hx + dx * 3, hy + 2.5 + dy, 5.2, 3.6, coat.belly);
  // the mask
  c.fillStyle = OUT; c.beginPath();
  c.ellipse(hx - 3.6 + dx * 2, hy - 1 + dy, 4.2, 3, -0.2, 0, TAU); c.ellipse(hx + 3.6 + dx * 2, hy - 1 + dy, 4.2, 3, 0.2, 0, TAU); c.fill();
  // eyes inside the mask
  if (a.scared) { for (const s of [-1, 1]) { line(hx + s * 3.6 - 1.6, hy - 2.6, hx + s * 3.6 + 1.6, hy + 0.6, 1.6, '#fff'); line(hx + s * 3.6 + 1.6, hy - 2.6, hx + s * 3.6 - 1.6, hy + 0.6, 1.6, '#fff'); } }
  else {
    const shut = blink(a.t, 0.3);
    for (const s of [-1, 1]) {
      const ex = hx + s * 3.6 + dx * 2.2, ey = hy - 1 + dy;
      if (shut) line(ex - 1.6, ey, ex + 1.6, ey, 1.4, '#fff');
      else { ell(ex, ey, 2.2, 2.3, '#fff'); ell(ex + dx * 0.9, ey + dy * 0.9, 1.2, 1.3, OUT); ell(ex + dx * 0.9 - 0.5, ey + dy * 0.9 - 0.6, 0.45, 0.45, '#fff'); }
    }
  }
  // nose
  ell(hx + dx * 7, hy + 3 + dy * 3, 2, 1.6, OUT);
  // a crumb-dusted grin while munching
  if (a.munch > 0) { c.strokeStyle = OUT; c.lineWidth = 1.4; c.beginPath(); c.arc(hx + dx * 5, hy + 4 + dy * 2, 2.4, 0.2, Math.PI - 0.2); c.stroke(); }
  c.restore();
  if (a.brolly) drawBrollyOver(a.x, a.y - 14 - bob, a.t);
}
function drawBrollyOver(x, y, t) {
  const c = V.ctx; c.save(); c.translate(x, y); c.rotate(Math.sin(t * 3) * 0.08);
  line(0, 0, 0, 10, 1.8);
  c.beginPath(); c.moveTo(-13, 0); c.quadraticCurveTo(0, -14, 13, 0);
  for (let i = 0; i < 4; i++) c.quadraticCurveTo(13 - i * 6.5 - 3.25, -3, 13 - (i + 1) * 6.5, 0);
  c.closePath(); c.fillStyle = '#ff4d6d'; c.fill(); c.lineWidth = 2; c.strokeStyle = OUT; c.stroke();
  line(0, -9, 0, -12, 2);
  c.restore();
}
// Nib's eyes peeking out of a bin
export function drawPeek(x, y, t, hideT, max) {
  const c = V.ctx, lift = 2 + Math.sin(t * 5) * 1.2;
  const jig = hideT > max - 1.5 ? Math.sin(t * 40) * 1.5 : 0;
  c.save(); c.translate(x + jig, y);
  // the lid, raised a crack
  ell(0, -4 - lift, 9.5, 4, '#9aa6b8', 2);
  ell(0, -6 - lift, 2.4, 1.4, '#6c7890', 1.4);
  for (const s of [-1, 1]) { ell(s * 3.4, -1 - lift * 0.4, 2, 1.6, '#fff', 1); ell(s * 3.4 + Math.sin(t * 1.3) * 0.8, -1 - lift * 0.4, 1, 1, OUT); }
  c.restore();
  // the stink once it's bad
  if (hideT > max * 0.55) for (let i = 0; i < 3; i++) { const p = (t * 0.8 + i / 3) % 1; c.globalAlpha = (1 - p) * 0.7; c.strokeStyle = '#a8e06a'; c.lineWidth = 2; c.beginPath(); c.moveTo(x - 6 + i * 6, y - 8 - p * 16); c.quadraticCurveTo(x - 3 + i * 6, y - 12 - p * 16, x - 6 + i * 6, y - 16 - p * 16); c.stroke(); }
  c.globalAlpha = 1;
}

// ---------- the hunters ----------
// each hunter's own colour: its ground ring, its lookout portrait
export const HUNTER_COLOR = { dog: '#ff9f1c', warden: '#8fd8ff', cat: '#ff6bd6', magpie: '#3fb6c8' };
// wide, trembling eyes while Nib is bold
function frightEyes(x, y, dx, dy, r, t) {
  const j = Math.sin(t * 40) * 0.4;
  for (const s of [-1, 1]) {
    const ex = x + s * r * 1.3 * (dy !== 0 ? 1 : 0.75), ey = y;
    ell(ex, ey, r * 1.35, r * 1.5, '#fff', 1.4);
    ell(ex + j, ey + 0.3, r * 0.35, r * 0.4, OUT);
  }
}
const frightened = (h) => h.state === 'scared';
// h: the rules' hunter, plus draw state { x, y, step, t, tail, squash }
function stunStars(x, y, t) { for (let i = 0; i < 3; i++) { const a = t * 4 + (i * TAU) / 3; star4(x + Math.cos(a) * 9, y + Math.sin(a) * 3.5, 3.6, '#ffe66d', a); } }
function alertMark(x, y, kind, t) {
  const c = V.ctx, s = 1 + Math.sin(t * 18) * 0.06;
  c.save(); c.translate(x, y); c.scale(s, s);
  if (kind === '!') { roundRect(-5, -11, 10, 16, 4); c.fillStyle = '#ff4d4d'; c.fill(); c.lineWidth = 2; c.strokeStyle = OUT; c.stroke(); label('!', 0, -3, 12, '#fff'); }
  else { ell(0, -4, 7, 7, '#ffd166', 2); label('?', 0, -4, 10, OUT, 'center', 900); }
  c.restore();
}
export function drawHunterMarks(h, x, y, t) {
  if (h.state === 'scared') {
    for (let i = 0; i < 2; i++) { const p = (t * 1.8 + i / 2) % 1; V.ctx.globalAlpha = 1 - p; ell(x + (i ? 12 : -12), y - 18 + p * 10, 2.4, 3.4, '#9fe3ff', 1.2); }
    V.ctx.globalAlpha = 1;
    if (!h.hatless) star4(x, y - 30 + Math.sin(t * 6) * 2, 4 + Math.sin(t * 12), '#ffe66d', t * 3);
  } else if (h.state === 'stunned') stunStars(x, y - 16, t);
  else if (h.state === 'chase' || h.state === 'crouch') alertMark(x, y - 24, '!', t);
  else if (h.state === 'search' && !h.searching) alertMark(x, y - 22, '?', t);
  else if (h.state === 'search' && h.searching) alertMark(x + Math.sin(t * 3) * 3, y - 22, '?', t);
  else if (h.state === 'tired') { for (let i = 0; i < 2; i++) { const p = (t * 1.5 + i / 2) % 1; V.ctx.globalAlpha = 1 - p; ell(x + 8 + p * 6, y - 14 - p * 10, 2 + p * 2, 2 + p * 2, '#cfe8ff', 1); } V.ctx.globalAlpha = 1; }
}

export function drawDog(h, d) {
  const c = V.ctx, f = h.dir, dx = DX[f], dy = DY[f], t = d.t;
  const run = h.state === 'chase', bob = d.moving ? Math.abs(Math.sin(d.step * Math.PI)) * (run ? 3 : 1.8) : 0;
  c.save(); c.translate(d.x, d.y);
  ell(0, 9, 12, 4, 'rgba(0,0,0,0.3)');
  c.translate(0, -bob);
  if (h.state === 'stunned') c.rotate(Math.sin(t * 6) * 0.15);
  // tail
  const ta = d.tail ? d.tail.a : Math.atan2(-dy, -dx);
  c.save(); c.rotate(ta + Math.sin(t * (h.state === 'patrol' || h.state === 'sniff' ? 16 : 6)) * 0.35); ell(10, 0, 6, 2.6, '#c98a4a', 1.8); c.restore();
  // legs
  const ph = d.moving ? Math.sin(d.step * TAU) * 3 : 0;
  for (const s of [-1, 1]) for (const e of [-1, 1]) ell(s * 6 * (dy ? 1 : 0.6) + dx * (e * 5 + ph * s * e), 3 + dy * (e * 5 + ph * s * e) + (dx ? s * 3 : 0), 2.8, 2.6, '#8a5a2a', 1.4);
  ell(-dx * 2, 1 - dy * 2, 10, 8.5, '#c98a4a', 2.4);
  ell(-dx * 4, 0 - dy * 4, 4, 3, '#e8b87a');
  // head
  const sniff = h.state === 'sniff' ? Math.sin(t * 22) * 1 : 0;
  const hx = dx * 8, hy = dy * 7 - 5 + (h.state === 'sniff' ? 3 : 0);
  ell(hx, hy, 8, 7, '#d99a5a', 2.4);
  // floppy ears
  for (const s of [-1, 1]) {
    c.save(); c.translate(hx + s * 6, hy - 2); c.rotate(s * (0.4 + Math.sin(t * 8 + s) * (run ? 0.3 : 0.1)));
    ell(0, 3, 3, 5.5, '#8a5a2a', 1.8); c.restore();
  }
  // snout
  ell(hx + dx * 5, hy + 3 + dy * 3 + sniff, 4.5, 3.6, '#f0c890', 1.8);
  ell(hx + dx * 7, hy + 2 + dy * 4 + sniff, 2.2, 1.8, OUT);
  if (run || h.state === 'tired') { ell(hx + dx * 5 + 1, hy + 7 + dy * 3, 1.8, 3 + Math.sin(t * 20), '#ff6b8a', 1.2); }
  if (h.state === 'stunned') { for (const s of [-1, 1]) { line(hx + s * 3 - 1.4, hy - 2.4, hx + s * 3 + 1.4, hy + 0.4, 1.6); line(hx + s * 3 + 1.4, hy - 2.4, hx + s * 3 - 1.4, hy + 0.4, 1.6); } }
  else if (frightened(h)) frightEyes(hx + dx * 1.5, hy - 1 + dy, dx, dy, 1.9, t);
  else eyes(hx + dx * 1.5, hy - 1 + dy, dx, dy, 1.9, t, h.id, null);
  // a red collar with a tag
  c.strokeStyle = '#e63946'; c.lineWidth = 3; c.beginPath(); c.arc(hx - dx * 4, hy + 4 - dy * 3, 5, 0.3, Math.PI - 0.3); c.stroke();
  ell(hx - dx * 4, hy + 9 - dy * 3, 1.8, 1.8, '#ffd166', 1);
  // the hat to pinch: a knitted beanie
  if (!h.hatless) { ell(hx, hy - 6, 6, 3.6, '#4ea8de', 2); ell(hx, hy - 9.5, 2.4, 2.2, '#fff', 1.4); line(hx - 5, hy - 5, hx + 5, hy - 5, 1.2, '#2f6f9f'); }
  c.restore();
}

export function drawWarden(h, d) {
  const c = V.ctx, f = h.dir, dx = DX[f], dy = DY[f], t = d.t;
  const bob = d.moving ? Math.abs(Math.sin(d.step * Math.PI)) * 1.6 : 0;
  c.save(); c.translate(d.x, d.y);
  ell(0, 10, 11, 4, 'rgba(0,0,0,0.3)');
  c.translate(0, -bob);
  if (h.state === 'stunned') c.rotate(Math.sin(t * 5) * 0.12);
  // boots
  const ph = d.moving ? Math.sin(d.step * TAU) * 3 : 0;
  for (const s of [-1, 1]) ell(s * 4.5 * (dy ? 1 : 0.5) + dx * ph * s, 8 + dy * ph * s, 3.4, 2.8, '#2b2233', 1.4);
  // the long coat
  ell(0, 2, 11, 10, '#3a4a7a', 2.4);
  line(0, -6, 0, 11, 1.4, '#26335a');
  for (let i = 0; i < 3; i++) ell(dx ? 0 : 2.5, -3 + i * 4, 1, 1, '#ffd166');
  // the lantern arm, held out ahead
  const lx = dx * 12 + (dy ? 8 : 0), ly = dy * 9 + 1 + (dx ? 4 : 0);
  line(dx * 6 + (dy ? 7 : 0), 0, lx, ly - 3, 4, '#3a4a7a');
  const sw = Math.sin(t * 4) * 1.5;
  c.save(); c.translate(lx + sw * dy, ly + sw * dx);
  line(0, -6, 0, -3, 1.4); roundRect(-3.5, -3, 7, 8, 2); c.fillStyle = '#ffe49a'; c.fill(); c.lineWidth = 1.8; c.strokeStyle = OUT; c.stroke();
  glow(0, 1, 12, '#ffd27a', 0.5);
  c.restore();
  // head and moustache
  const hx = dx * 3, hy = dy * 3 - 9;
  ell(hx, hy, 6.5, 6, '#f2c9a0', 2.2);
  if (h.state === 'stunned') { for (const s of [-1, 1]) { line(hx + s * 2.5 - 1.2, hy - 1.6, hx + s * 2.5 + 1.2, hy + 0.6, 1.4); line(hx + s * 2.5 + 1.2, hy - 1.6, hx + s * 2.5 - 1.2, hy + 0.6, 1.4); } }
  else if (frightened(h)) frightEyes(hx + dx * 1.6, hy - 0.5 + dy, dx, dy, 1.5, t);
  else eyes(hx + dx * 1.6, hy - 0.5 + dy, dx, dy, 1.5, t, h.id + 2, null);
  c.strokeStyle = '#6b4a2a'; c.lineWidth = 2.4; c.beginPath(); c.moveTo(hx - 4 + dx * 2, hy + 3 + dy); c.quadraticCurveTo(hx + dx * 2, hy + 1 + dy, hx + 4 + dx * 2, hy + 3 + dy); c.stroke();
  // a whistle on a cord, and the peaked cap
  if (h.state === 'chase') { ell(hx + dx * 6, hy + 4 + dy * 3, 2.2, 1.6, '#c0c8d8', 1.2); }
  if (!h.hatless) { ell(hx, hy - 4, 7.5, 4, '#26335a', 2); ell(hx + dx * 4, hy - 2.4 + dy * 2, 5, 2, '#141a30'); ell(hx, hy - 5.4, 2, 1.4, '#ffd166', 1); }
  else { ell(hx, hy - 5, 5, 2.6, '#cfd6e0'); } // a bald patch
  c.restore();
}

const CAT_FUR = '#f3e6cf', CAT_STRIPE = '#d9b98a';
export function drawCat(h, d) {
  const c = V.ctx, f = h.dir, dx = DX[f], dy = DY[f], t = d.t;
  const crouch = h.state === 'crouch', pounce = h.state === 'pounce';
  const bob = d.moving && !pounce ? Math.abs(Math.sin(d.step * Math.PI)) * 1.6 : 0;
  c.save(); c.translate(d.x, d.y);
  ell(0, 8, 10, 3.6, 'rgba(0,0,0,0.3)');
  c.translate(0, -bob - (pounce ? 5 : 0));
  if (crouch) { c.translate(Math.sin(t * 40) * 0.8, 2); c.scale(1.15, 0.8); }
  if (pounce) c.scale(dx ? 1.35 : 0.85, dy ? 1.35 : 0.85);
  if (h.state === 'stunned') c.rotate(Math.sin(t * 6) * 0.15);
  // tail, high and curling
  const ta = d.tail ? d.tail.a : Math.atan2(-dy, -dx);
  c.save(); c.rotate(ta); c.strokeStyle = OUT; c.lineWidth = 6.5; c.lineCap = 'round';
  c.beginPath(); c.moveTo(5, 0); c.quadraticCurveTo(12, Math.sin(t * 3) * 6 + (crouch ? Math.sin(t * 30) * 4 : 0), 16, -4); c.stroke();
  c.strokeStyle = CAT_FUR; c.lineWidth = 3.6; c.stroke(); c.restore();
  ell(-dx * 2, 1 - dy * 2, 8.5, 7.5, CAT_FUR, 2.4);
  // tabby stripes
  for (let i = -1; i <= 1; i++) line(-dx * 2 + i * 3.5 * (dy ? 1 : 0) - 1.5 * (dx ? 1 : 0), -3 + i * 3.5 * (dx ? 1 : 0), -dx * 2 + i * 3.5 * (dy ? 1 : 0) + 1.5 * (dx ? 1 : 0), 1 + i * 3.5 * (dx ? 1 : 0), 1.6, CAT_STRIPE);
  ell(-dx * 1, 3 - dy, 4, 3, '#f4f0f8');
  const hx = dx * 7, hy = dy * 6 - 5;
  for (const s of [-1, 1]) poly([[hx + s * 7, hy - 1], [hx + s * 5, hy - 9 + (crouch ? 3 : 0)], [hx + s * 1.5, hy - 4]], CAT_FUR, 1.8);
  ell(hx, hy, 7.5, 6.5, CAT_FUR, 2.4);
  ell(hx + dx * 3, hy + 2.5 + dy * 2, 3.8, 2.6, '#f4f0f8');
  ell(hx + dx * 5, hy + 1.6 + dy * 3, 1.4, 1, '#ff8fb1');
  if (h.state === 'stunned') { for (const s of [-1, 1]) { line(hx + s * 3 - 1.3, hy - 2.4, hx + s * 3 + 1.3, hy + 0.4, 1.5); line(hx + s * 3 + 1.3, hy - 2.4, hx + s * 3 - 1.3, hy + 0.4, 1.5); } }
  else if (frightened(h)) frightEyes(hx + dx * 1.6, hy - 1 + dy, dx, dy, 1.7, t);
  else {
    // slit pupils, wide when hunting
    for (const s of [-1, 1]) {
      const ex = hx + s * 3 + dx * 1.6, ey = hy - 1 + dy;
      ell(ex, ey, 2.2, 2.2, '#d6f58a', 1.2);
      ell(ex + dx * 0.6, ey + dy * 0.6, crouch || h.state === 'chase' ? 1.3 : 0.5, 1.6, OUT);
    }
  }
  // whiskers
  for (const s of [-1, 1]) for (const w of [-1, 1]) line(hx + dx * 4 + s * 3, hy + 3, hx + dx * 4 + s * 9, hy + 2 + w * 1.6, 0.9, '#e8e4f0');
  // the tiara to pinch
  if (!h.hatless) { poly([[hx - 5, hy - 5], [hx - 3.5, hy - 9], [hx - 1.5, hy - 6], [hx, hy - 10], [hx + 1.5, hy - 6], [hx + 3.5, hy - 9], [hx + 5, hy - 5]], '#ffd166', 1.6); ell(hx, hy - 7, 1.1, 1.1, '#ff4d6d'); }
  c.restore();
}

// Jinx: (x, y) in pixels, alt = how high above her shadow
export function drawMagpie(x, y, alt, t, state, flap) {
  const c = V.ctx;
  if (alt > 2) { const k = Math.max(0.35, 1 - alt / 90); ell(x, y + 4, 10 * k, 4 * k, `rgba(0,0,0,${0.35 * k})`); }
  const by = y - alt;
  const w = Math.sin(t * (flap ? 26 : 3)) * (flap ? 1 : 0.2);
  c.save(); c.translate(x, by);
  // wings: black with a blue-green sheen, white patches
  for (const s of [-1, 1]) {
    c.save(); c.scale(s, 1); c.rotate(-0.3 - w * 0.6);
    poly([[3, -2], [20, -6 - w * 6], [22, 1], [6, 5]], '#1c1a2a', 2);
    poly([[8, -1], [16, -3 - w * 4], [16, 1], [9, 3]], '#f4f6ff');
    line(14, -4 - w * 5, 21, -5 - w * 6, 1.6, '#3fb6c8');
    c.restore();
  }
  // long tail
  poly([[-2.5, 6], [0, 21], [2.5, 6]], '#1c1a2a', 2); line(0, 9, 0, 19, 1.4, '#3f7fc8');
  ell(0, 2, 6.5, 8, '#1c1a2a', 2.2);
  ell(0, 4, 4, 4.5, '#f4f6ff');
  ell(0, -7, 5.5, 5, '#1c1a2a', 2.2);
  for (const s of [-1, 1]) { ell(s * 2.2, -8, 1.6, 1.7, '#fff'); ell(s * 2.2, -7.6, 0.9, 1, OUT); }
  poly([[-1.6, -4.5], [0, -1], [1.6, -4.5]], '#ffcf5a', 1.2);
  if (state === 'ground') { label('CAW!', 0, -20, 10, '#fff'); }
  c.restore();
}

// ---------- things ----------
export function drawItem(kind, x, y, s = 1, t = 0) {
  const c = V.ctx; c.save(); c.translate(x, y); c.scale(s, s);
  if (kind === 'banger') {
    c.rotate(-0.35);
    roundRect(-3.5, -8, 7, 15, 2); c.fillStyle = '#ff4d4d'; c.fill(); c.lineWidth = 2; c.strokeStyle = OUT; c.stroke();
    line(-3.5, -3, 3.5, -3, 1.4, '#ffd166'); line(-3.5, 2, 3.5, 2, 1.4, '#ffd166');
    c.strokeStyle = OUT; c.lineWidth = 1.6; c.beginPath(); c.moveTo(0, -8); c.quadraticCurveTo(3, -12, 1, -14); c.stroke();
    star4(1, -14.5, 3 + Math.sin(t * 20), '#ffe66d', t * 5);
  } else if (kind === 'pepper') {
    c.rotate(0.5);
    c.beginPath(); c.moveTo(-2, -8); c.quadraticCurveTo(7, -6, 4, 4); c.quadraticCurveTo(0, 11, -4, 9); c.quadraticCurveTo(1, 2, -2, -8); c.closePath();
    c.fillStyle = '#e63946'; c.fill(); c.lineWidth = 2; c.strokeStyle = OUT; c.stroke();
    line(-1, -8, 1, -11, 2.4, '#4caf50'); ell(1.5, -3, 1, 2.2, 'rgba(255,255,255,0.6)');
  } else if (kind === 'bait') {
    c.rotate(-0.4);
    roundRect(-9, -3.5, 18, 7, 3.5); c.fillStyle = '#c0583a'; c.fill(); c.lineWidth = 2; c.strokeStyle = OUT; c.stroke();
    line(-6, -1.5, 5, -1.5, 1.2, '#e8896a'); line(-9, 0, -11, -1.5, 1.6); line(9, 0, 11, 1.5, 1.6);
  } else if (kind === 'brolly') {
    line(0, -2, 0, 9, 2); c.strokeStyle = OUT; c.lineWidth = 2; c.beginPath(); c.arc(-2, 9, 2, 0, Math.PI); c.stroke();
    c.beginPath(); c.moveTo(-10, -1); c.quadraticCurveTo(0, -13, 10, -1); c.quadraticCurveTo(5, -3, 0, -1); c.quadraticCurveTo(-5, -3, -10, -1);
    c.fillStyle = '#ff4d6d'; c.fill(); c.stroke();
  }
  c.restore();
}

export function drawSnack(kind, x, y, t) {
  const c = V.ctx, b = Math.sin(t * 4) * 1.2, pu = 0.5 + 0.5 * Math.sin(t * 5);
  // a corner feast: a gold plate that pulses, with sparkles going round
  c.save(); c.translate(x, y);
  glow(0, 0, 20 + pu * 4, '#ffd166', 0.45 + pu * 0.2);
  ell(0, 5, 11, 4.5, '#fff4d6', 2); ell(0, 4.4, 8, 2.8, '#ffd166');
  for (let i = 0; i < 3; i++) { const a = t * 2.4 + (i * TAU) / 3; star4(Math.cos(a) * 13, Math.sin(a) * 6 - 2, 2.4 + pu, '#fff7c2', a * 2); }
  c.restore();
  c.save(); c.translate(x, y + b - 2); c.scale(1.2, 1.2);
  if (kind === 'fish') {
    poly([[6, 0], [10, -4], [10, 4]], '#7ec8e3', 1.6);
    ell(-1, 0, 7.5, 4.5, '#7ec8e3', 1.8); ell(-5, -1, 1, 1, OUT); line(-1, -3, 1, 3, 1, '#4a8fb0');
  } else if (kind === 'bun') {
    ell(0, 1, 7.5, 6, '#e8a650', 2); ell(0, -1, 5, 3, '#f6c77a'); for (const s of [-1, 0, 1]) ell(s * 2.6, -1.6, 0.8, 0.5, '#fff');
  } else if (kind === 'dumpling') {
    c.beginPath(); c.moveTo(-8, 3); c.quadraticCurveTo(0, -11, 8, 3); c.closePath(); c.fillStyle = '#fff4e0'; c.fill(); c.lineWidth = 2; c.strokeStyle = OUT; c.stroke();
    for (const s of [-3, 0, 3]) line(s, -4, s * 0.6, 1, 1, '#d8c8a8');
  } else if (kind === 'pie') {
    ell(0, 1, 8, 5.5, '#d08a3a', 2); ell(0, 0, 6, 3.6, '#a83a4a'); line(-5, 0, 5, 0, 1.2, '#f0b870'); line(0, -3, 0, 3, 1.2, '#f0b870');
  } else {
    line(0, 1, 0, 9, 1.8, '#f4f0e8'); ell(0, -3, 7, 6.5, '#ff9fd8', 2); ell(-2, -5, 2.5, 2, '#ffd0ee');
  }
  c.restore();
}

export function drawKeepsake(id, x, y, t, scale = 1) {
  const c = V.ctx; c.save(); c.translate(x, y); c.scale(scale, scale);
  if (id === 'hook') { c.strokeStyle = OUT; c.lineWidth = 5; c.lineCap = 'round'; c.beginPath(); c.moveTo(0, -8); c.lineTo(0, 3); c.arc(-4, 3, 4, 0, Math.PI * 0.9); c.stroke(); c.strokeStyle = '#e8b84a'; c.lineWidth = 2.6; c.stroke(); ell(0, -9, 2.4, 2.4, '#e8b84a', 1.4); }
  else if (id === 'spoon') { c.rotate(0.6); ell(0, -5, 4, 5.5, '#e8eef8', 1.8); roundRect(-1.4, -1, 2.8, 12, 1.4); c.fillStyle = '#e8eef8'; c.fill(); c.lineWidth = 1.6; c.strokeStyle = OUT; c.stroke(); ell(-1, -6.5, 1.2, 2, '#fff'); }
  else if (id === 'lantern') { line(0, -11, 0, -8, 1.6); ell(0, 0, 7, 8.5, '#ff4d4d', 2); for (const s of [-3.5, 0, 3.5]) line(s, -7.5, s, 7.5, 1, '#b82a3a'); roundRect(-4, -9.5, 8, 2.4, 1); c.fillStyle = '#ffd166'; c.fill(); c.stroke(); roundRect(-4, 7.5, 8, 2.4, 1); c.fill(); c.stroke(); }
  else if (id === 'vane') { line(0, -10, 0, 9, 2); line(-8, 0, 8, 0, 1.6); poly([[-9, -7], [7, -7], [9, -9], [9, -5], [7, -5]], '#e8b84a', 1.6); label('N', 0, -12, 6, '#fff'); }
  else { c.rotate(-0.2); roundRect(-9, -6, 18, 12, 2); c.fillStyle = '#ffd166'; c.fill(); c.lineWidth = 2; c.strokeStyle = OUT; c.stroke(); line(4, -6, 4, 6, 1, '#b88a2a'); star4(-2, 0, 4, '#ff6b3d', 0); }
  c.restore();
  if (t != null) star4(x + 8 * scale, y - 9 * scale, (2 + Math.abs(Math.sin(t * 3)) * 3) * scale, '#fff', t * 2);
}

// a small coat swatch: Nib's head
export function drawNibHead(x, y, r, coat) {
  const c = V.ctx; c.save(); c.translate(x, y); const k = r / 9;
  c.scale(k, k);
  for (const s of [-1, 1]) poly([[s * 6 - 3.5, -4], [s * 6, -11], [s * 6 + 3.5, -4]], coat.fur, 1.8);
  ell(0, 0, 9, 7.6, coat.fur, 2.2);
  ell(0, 2.5, 5.2, 3.6, coat.belly);
  c.fillStyle = OUT; c.beginPath(); c.ellipse(-3.6, -1, 4.2, 3, -0.2, 0, TAU); c.ellipse(3.6, -1, 4.2, 3, 0.2, 0, TAU); c.fill();
  for (const s of [-1, 1]) { ell(s * 3.6, -1, 2, 2.1, '#fff'); ell(s * 3.6, -0.6, 1.1, 1.2, OUT); }
  ell(0, 3, 2, 1.5, OUT);
  c.restore();
}
export { hexA };
