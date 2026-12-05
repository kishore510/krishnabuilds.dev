// Everything with a face, and everything that grows: the crops, the pests and
// the helpers. Each draw function draws round (0,0) at its natural size, so
// callers translate and scale. Pests face right; flip with scale(-1, 1).
import { V, OUT, ell, line, poly, roundRect, label, hexA, mix, clamp } from './gfx.js';
import { CROPS } from './data.js';

const TAU = Math.PI * 2;
const C = () => V.ctx;
function eye(x, y, r, look, blink) {
  const c = C();
  if (blink) { line(x - r, y, x + r, y, 1.6); return; }
  ell(x, y, r, r, '#fff', 1.3);
  ell(x + (look || 0) * r * 0.35, y + r * 0.1, r * 0.55, r * 0.6, OUT);
  ell(x + (look || 0) * r * 0.35 - r * 0.2, y - r * 0.2, r * 0.18, r * 0.18, '#fff');
  c.lineWidth = 1;
}
const blinkAt = (t, seed) => ((t * 0.7 + seed) % 3.3) < 0.12;

// ---------- crops ----------
const CROP_BY_ID = Object.fromEntries(Object.values(CROPS).map((c) => [c.id, c]));
// one plant in a bed; sway is -1..1
export function drawPlant(crop, sway, scale) {
  const c = C(), k = CROP_BY_ID[crop] || CROP_BY_ID.carrot;
  c.save(); c.scale(scale || 1, scale || 1);
  const sw = (sway || 0) * 2;
  if (crop === 'carrot' || crop === 'beetroot') {
    // feathery tops above a shoulder of root
    for (let i = -1; i <= 1; i++) { c.save(); c.rotate(i * 0.35 + sw * 0.05); poly([[-1.5, 0], [0, -13 - Math.abs(i) * -2], [1.5, 0]], k.leaf, 1.2); ell(0, -11, 2.6, 3.4, k.leaf); c.restore(); }
    if (crop === 'carrot') ell(0, 2, 4.2, 3.4, k.color, 1.5); else ell(0, 2, 4.6, 4.2, k.color, 1.5);
  } else if (crop === 'lettuce' || crop === 'cabbage') {
    const rr = crop === 'cabbage' ? 7.5 : 8;
    for (let i = 0; i < 6; i++) { const a = (i / 6) * TAU + sw * 0.05; ell(Math.cos(a) * 3.8, Math.sin(a) * 2.6 - 2, 4.6, 3.8, mix(k.color, k.leaf, 0.35), 1.2, a); }
    ell(0, -2, rr * 0.62, rr * 0.55, k.color, 1.4);
    ell(-1.5, -3.5, rr * 0.25, rr * 0.18, hexA('#ffffff', 0.45));
    if (crop === 'cabbage') { c.strokeStyle = hexA(OUT, 0.35); c.lineWidth = 1; c.beginPath(); c.moveTo(0, -6); c.quadraticCurveTo(2, -2, 0, 2); c.stroke(); }
  } else if (crop === 'peas' || crop === 'beans') {
    // a cane with a climbing vine and pods
    line(0, 4, sw * 0.4, -18, 2.2, '#b98a4a');
    c.strokeStyle = k.leaf; c.lineWidth = 1.6; c.beginPath(); c.moveTo(0, 3);
    for (let y = 2; y > -16; y -= 3) c.lineTo(Math.sin(y * 0.6) * 3 + sw * 0.3, y); c.stroke();
    for (const [y, s] of [[-12, 1], [-5, -1], [1, 1]]) { c.save(); c.translate(s * 3 + sw * 0.2, y); c.rotate(s * 0.5); ell(0, 0, crop === 'peas' ? 2.6 : 1.8, crop === 'peas' ? 4.2 : 6, k.color, 1.2); c.restore(); }
    ell(-3, -15, 2.6, 1.6, k.leaf); ell(3, -8, 2.6, 1.6, k.leaf);
  } else if (crop === 'strawberry') {
    for (let i = 0; i < 4; i++) { const a = (i / 4) * TAU + 0.4; ell(Math.cos(a) * 4.5, Math.sin(a) * 2.8 - 2, 4, 2.6, k.leaf, 1, a); }
    for (const [x, y] of [[-3, 1], [3.5, 0]]) {
      c.save(); c.translate(x + sw * 0.2, y);
      poly([[-3, -2], [3, -2], [0, 4.5]], k.color, 1.3); ell(0, -2, 3, 1.6, k.color);
      ell(-1, -0.5, 0.5, 0.5, '#ffe28a'); ell(1, 1, 0.5, 0.5, '#ffe28a'); ell(0, -3, 2, 0.9, '#3f9a3a');
      c.restore();
    }
  } else if (crop === 'pumpkin') {
    line(-4, -6, -10, -10, 1.5, k.leaf); ell(-10, -10, 3.5, 2.5, k.leaf, 1);
    for (const dx of [-3.5, 3.5, 0]) ell(dx, 0, dx ? 4.5 : 5, 6, dx ? mix(k.color, '#c05a10', 0.25) : k.color, 1.4);
    line(0, -6, 1 + sw * 0.3, -9, 2.2, '#6a7a2a');
  } else if (crop === 'marrow') {
    ell(0, 0, 10, 5, '#9ccf4a', 1.5, -0.2); for (let i = -2; i <= 2; i++) line(i * 3.2 - 1, -3.5 + Math.abs(i) * 0.4, i * 3.2 + 1, 3.5 - Math.abs(i) * 0.4, 1.2, '#5f9a2a');
    ell(-3, -2, 3, 1, hexA('#ffffff', 0.5), 0, -0.2); line(9, -1, 12, -3, 2, '#6a7a2a');
  }
  c.restore();
}
// a picked vegetable, for carrying and for the HUD
export function drawVeg(crop, size) {
  const c = C(), s = (size || 10) / 10, k = CROP_BY_ID[crop];
  c.save(); c.scale(s, s);
  if (!k || crop === 'barrow') {
    // a little basket of mixed veg
    ell(0, 2, 8, 5, '#c98a3e', 1.5); ell(-3, -2, 3, 3, '#ff8a1f', 1.2); ell(2, -3, 3, 2.6, '#8fd65a', 1.2); ell(4, 0, 2.4, 2.4, '#ff3d55', 1.2);
  } else if (crop === 'carrot') { poly([[-3, -4], [3, -4], [0, 9]], k.color, 1.4); ell(-1.2, -6, 1.2, 3.2, k.leaf); ell(1.2, -6, 1.2, 3.2, k.leaf); }
  else if (crop === 'beetroot') { ell(0, 1, 5, 5, k.color, 1.4); line(0, 6, 0, 9, 1.4); ell(-1.5, -6, 1.4, 3, k.leaf); ell(1.5, -6, 1.4, 3, k.leaf); }
  else if (crop === 'lettuce' || crop === 'cabbage') { ell(0, 0, 7, 6, k.color, 1.4); ell(-2, -1.5, 2.5, 2, hexA('#ffffff', 0.4)); }
  else if (crop === 'peas') { ell(0, 0, 3.6, 8, k.color, 1.4, 0.5); for (let i = -1; i <= 1; i++) ell(Math.sin(0.5) * i * 3.6, -Math.cos(0.5) * -i * 3.6, 1.6, 1.6, '#b8f08a'); }
  else if (crop === 'beans') { ell(0, 0, 2.6, 9, k.color, 1.4, 0.4); }
  else if (crop === 'strawberry') { poly([[-4.5, -3], [4.5, -3], [0, 7]], k.color, 1.4); ell(0, -3, 4.5, 2.2, k.color); ell(0, -4.5, 3, 1.3, '#3f9a3a'); ell(-1.5, 0, 0.6, 0.6, '#ffe28a'); ell(1.5, 1.5, 0.6, 0.6, '#ffe28a'); }
  else if (crop === 'pumpkin') { for (const dx of [-3, 3, 0]) ell(dx, 0, dx ? 4 : 4.5, 5.5, dx ? mix(k.color, '#c05a10', 0.25) : k.color, 1.4); line(0, -5, 1, -8, 2, '#6a7a2a'); }
  c.restore();
}

// ---------- pests ----------
// st: { t (time), state, hit (0..1 flash), carry (crop or null), slow, eat (0..1), pe (seed) }
function hitTint(color, st) { return st.hit > 0 ? mix(color, '#ffffff', 0.7 * st.hit) : st.slow ? mix(color, '#7fd0ff', 0.25) : color; }
function carried(st, x, y, s) { if (st.carry) { C().save(); C().translate(x, y); drawVeg(st.carry, s || 9); C().restore(); } }

export function drawRabbit(st) {
  const c = C(), t = st.t, run = st.state === 'walk' || st.state === 'flee';
  const hop = run ? Math.abs(Math.sin(t * (st.state === 'flee' ? 11 : 9) + st.pe)) : 0;
  const chew = st.state === 'eat' ? Math.sin(t * 22) : 0;
  const body = hitTint('#b98a5e', st), belly = hitTint('#f2dcc0', st);
  ell(0, 8, 10, 3, hexA(OUT, 0.22));
  c.save(); c.translate(0, -hop * 7);
  const sq = 1 + (run ? (hop - 0.5) * 0.18 : chew * 0.02);
  c.scale(1 / sq, sq);
  ell(-8, 1, 3.6, 3.6, '#fff', 1.4);                 // tail
  ell(0, 1, 10, 7.5, body, 1.6);                     // body
  ell(1, 3, 6, 4, belly);
  ell(-3, 7, 4, 2.2, body, 1.3); ell(5, 7.2, 2.6, 1.8, body, 1.2);
  c.save(); c.translate(8, -4 + chew * 0.6);
  // ears with a little spring
  const ew = Math.sin(t * 7 + st.pe) * 0.12 + (run ? -hop * 0.25 : 0);
  for (const [dx, a] of [[-2, -0.35], [1.5, -0.1]]) { c.save(); c.translate(dx, -4); c.rotate(a + ew); ell(0, -8, 2.6, 7.5, body, 1.4); ell(0, -8, 1.2, 5, '#ffb8c8'); c.restore(); }
  ell(0, 0, 6.5, 5.5, body, 1.6);
  eye(2, -1.5, 1.9, 1, blinkAt(t, st.pe));
  ell(6, 1.2, 1.4, 1.1, '#ff8fab', 1);
  if (st.state === 'eat') { line(3.5, 3.5, 6, 3.5 + chew, 1.2); }
  c.restore();
  carried(st, 2, -12, 9);
  c.restore();
}
export function drawPigeon(st) {
  const c = C(), t = st.t, air = st.state === 'fly' || st.state === 'flyoff';
  const flap = air ? Math.sin(t * 16 + st.pe) : 0, peck = st.state === 'eat' ? Math.max(0, Math.sin(t * 9)) : 0;
  const body = hitTint('#8a9cb8', st), wing = hitTint('#6f7f9a', st);
  if (air) ell(0, 22, 9, 3, hexA(OUT, 0.15)); else ell(0, 8, 10, 3, hexA(OUT, 0.22));
  c.save(); if (air) c.translate(0, -4 + flap * 1.2);
  ell(-10, 2, 6, 3, mix(body, OUT, 0.25), 1.3, 0.2);  // tail
  ell(0, 2, 10, 7, body, 1.6);
  ell(3, 3, 6, 4, '#d9c3d8');
  // wing
  c.save(); c.translate(-1, 0);
  if (air) { c.rotate(-0.2); poly([[-6, 0], [6, 0], [2, -14 * flap - 2], [-8, -10 * flap - 2]], wing, 1.4); }
  else { ell(-2, 1, 7, 4.5, wing, 1.3); line(-7, 2, 2, 2, 1, hexA(OUT, 0.4)); }
  c.restore();
  c.save(); c.translate(8 + peck * 3, -4 + peck * 7); c.rotate(peck * 0.7);
  ell(0, 0, 5, 4.6, body, 1.5); ell(-1, 3, 3.5, 2, '#5fb89a');  // neck shimmer
  ell(-1.5, 2.6, 1.2, 0.8, '#ffffff');                          // the white neck patch
  eye(1.5, -1, 1.6, 1, blinkAt(t, st.pe));
  poly([[4, -0.5], [8, 0.5], [4, 1.5]], '#e8a060', 1);
  c.restore();
  if (!air) { line(-1, 8, -1, 10, 1.3, '#e06a6a'); line(3, 8, 3, 10, 1.3, '#e06a6a'); }
  carried(st, 0, -10, 9);
  c.restore();
}
export function drawSlug(st) {
  const c = C(), t = st.t, move = st.state === 'walk' || st.state === 'flee';
  const w = move ? Math.sin(t * 5 + st.pe) : st.state === 'eat' ? Math.sin(t * 12) * 0.3 : 0;
  const body = hitTint('#c9764a', st);
  // a silvery trail behind
  ell(-10, 5, 9, 2.6, hexA('#e8f4ff', 0.45));
  ell(0, 6, 13, 3, hexA(OUT, 0.2));
  c.save(); c.scale(1 + w * 0.12, 1 - w * 0.06);
  c.beginPath(); c.moveTo(-14, 5); c.quadraticCurveTo(-4, -8, 8, -3); c.quadraticCurveTo(14, 0, 12, 5); c.closePath();
  c.fillStyle = body; c.fill(); c.lineWidth = 1.6; c.strokeStyle = OUT; c.stroke();
  ell(-2, -1, 6, 3.4, mix(body, '#7a3a1a', 0.3), 1.1);  // mantle
  for (let i = 0; i < 4; i++) ell(-8 + i * 4, 3, 0.9, 0.9, hexA('#ffffff', 0.35));
  // eye stalks
  for (const [dx, a] of [[8, -0.5], [10.5, -0.15]]) { c.save(); c.translate(dx, -2); c.rotate(a + Math.sin(t * 3 + dx) * 0.15); line(0, 0, 0, -8, 1.6, body); ell(0, -8.5, 1.8, 1.8, '#fff', 1.1); ell(0.4, -8.4, 0.9, 0.9, OUT); c.restore(); }
  c.restore();
  carried(st, -2, -10, 8); if (st.carry) { c.save(); c.translate(-9, -8); drawVeg(st.carry, 7); c.restore(); }
}
export function drawMouse(st) {
  const c = C(), t = st.t, move = st.state === 'walk' || st.state === 'flee';
  const sc = move ? Math.sin(t * 24 + st.pe) : 0, nib = st.state === 'eat' ? Math.sin(t * 30) : 0;
  const body = hitTint('#a88a70', st);
  ell(0, 5, 7, 2, hexA(OUT, 0.2));
  c.strokeStyle = '#d8a8a0'; c.lineWidth = 1.2; c.beginPath(); c.moveTo(-6, 2); c.quadraticCurveTo(-12, -2 + sc * 2, -15, 2); c.stroke();
  ell(0, 1, 6.5, 4.6, body, 1.4);
  ell(-1, 4.8, 1.8, 1.1, body, 1); ell(3, 4.8, 1.8, 1.1, body, 1);
  c.save(); c.translate(5.5, -1 + nib * 0.4);
  ell(-1, -3.5, 2.6, 2.6, body, 1.2); ell(-1, -3.5, 1.4, 1.4, '#ffb8c8');
  ell(0, 0, 4, 3.2, body, 1.3); eye(1, -0.6, 1.2, 1, blinkAt(t, st.pe)); ell(4, 0.6, 0.9, 0.8, '#ff8fab');
  line(4, 1, 7, 0, 0.6, hexA(OUT, 0.6)); line(4, 1.4, 7, 2, 0.6, hexA(OUT, 0.6));
  c.restore();
  if (st.carry) { c.save(); c.translate(1, -6); drawVeg(st.carry, 6); c.restore(); }
}
// a mole: a mound that moves when digging; a head and paws out of a hole when eating
export function drawMole(st) {
  const c = C(), t = st.t;
  if (st.state === 'dig') {
    const j = Math.sin(t * 14 + st.pe);
    ell(0, 4, 9, 3, hexA(OUT, 0.18));
    ell(0, 1 + j * 0.6, 8.5, 5.5 + j * 0.5, '#7a4a2a', 1.5);
    for (let i = 0; i < 4; i++) ell(-5 + i * 3.2, -2 + ((i * 7) % 3), 1.6, 1.2, '#9a6a40');
    return;
  }
  const up = st.state === 'eat' ? clamp(st.eat * 4, 0, 1) : 1;
  ell(0, 6, 11, 4, '#4a2a16', 1.4);                  // the hole
  ell(0, 6, 8, 2.4, '#2a160c');
  c.save(); c.beginPath(); c.rect(-14, -20, 28, 26); c.clip();
  c.translate(0, (1 - up) * 14);
  const body = hitTint('#3a3346', st);
  ell(0, 0, 8.5, 9, body, 1.6);
  ell(0, -4, 3.4, 2.2, '#ff9ab0', 1.2);              // pink nose
  for (const s of [-1, 1]) { ell(s * 7.5, 3, 3.8, 2.4, '#ffc0c8', 1.2, s * 0.4); for (let k = -1; k <= 1; k++) line(s * (9.5 + 0.3 * k), 3 + k * 1.5, s * 11.5, 3 + k * 1.8, 0.9); }
  ell(-3, -1, 0.9, 0.9, OUT); ell(3, -1, 0.9, 0.9, OUT);
  if (st.state === 'eat') { const ch = Math.sin(t * 20); line(-1.5, -1.5, 1.5, -1.5 + ch * 0.6, 1); }
  c.restore();
}
export function drawBadger(st) {
  const c = C(), t = st.t, move = st.state === 'walk' || st.state === 'flee';
  const wd = move ? Math.sin(t * 6 + st.pe) : 0, chew = st.state === 'eat' ? Math.sin(t * 14) : 0;
  const fur = hitTint('#8a8a92', st);
  ell(0, 12, 22, 5, hexA(OUT, 0.25));
  c.save(); c.rotate(wd * 0.04);
  ell(-18, 0, 5, 3.5, mix(fur, OUT, 0.2), 1.4);       // tail
  ell(-2, 0, 18, 12, fur, 1.8);
  ell(-6, -5, 10, 5, mix(fur, '#ffffff', 0.25));
  // legs
  for (const [x, ph] of [[-12, 0], [-4, Math.PI], [6, 0], [12, Math.PI]]) ell(x, 10 + Math.sin(t * 6 + ph) * (move ? 1.4 : 0), 3.6, 3.2, '#2e2a32', 1.3);
  // the striped head
  c.save(); c.translate(17, -3 + chew * 0.5);
  ell(0, 0, 10, 8, '#f4f0ea', 1.7);
  c.save(); c.beginPath(); c.ellipse(0, 0, 10, 8, 0, 0, TAU); c.clip();
  c.fillStyle = '#2e2a32'; c.fillRect(-12, -6, 24, 3.2); c.fillRect(-12, 2.2, 24, 3.2); c.restore();
  ell(0, 0, 10, 8, null, 1.7);
  ell(-6, -8, 2.6, 2.2, '#2e2a32', 1.2);
  ell(9.5, 1, 2.4, 2, OUT);
  eye(4, -4.2, 1.6, 1, blinkAt(t, st.pe));
  c.restore();
  // a sack slung over the back for the loot
  if (st.carry) { ell(-6, -12, 8, 6, '#c9a46a', 1.5); c.save(); c.translate(-6, -17); drawVeg(st.carry, 9); c.restore(); }
  c.restore();
}
export const PEST_ART = { rabbit: drawRabbit, pigeon: drawPigeon, slug: drawSlug, mouse: drawMouse, mole: drawMole, badger: drawBadger };

// ---------- helpers ----------
// st: { t, lv, anim (0..1 of its action), busy, face, pulse (music 0..1) }
function pips(lv, y) { for (let i = 0; i < lv; i++) { C().save(); C().translate((i - (lv - 1) / 2) * 6, y); poly([[0, -3.2], [1, -1], [3.2, -1], [1.5, 0.6], [2, 3], [0, 1.6], [-2, 3], [-1.5, 0.6], [-3.2, -1], [-1, -1]], '#ffd23f', 0.9); C().restore(); } }
export function drawSprinkler(st) {
  const c = C(), t = st.t, a = st.anim;
  ell(0, 9, 11, 3.5, hexA(OUT, 0.22));
  ell(0, 7, 9, 3.6, '#5a6a7a', 1.4);
  line(0, 6, 0, -6, 3.4, '#8a9aaa'); line(0, 6, 0, -6, 1.4, '#c8d8e8');
  // a rotating head
  c.save(); c.translate(0, -7); c.rotate(t * (a > 0 ? 9 : 1.5));
  ell(0, 0, 4.4, 2.6, '#3fa0e0', 1.4); line(-6, 0, 6, 0, 2.4, '#3fa0e0'); ell(6, 0, 1.6, 1.6, '#c8e8ff', 1);
  c.restore();
  if (st.lv >= 2) { ell(-7, 3, 3, 2.4, '#ffcf5a', 1.2); }
  if (st.lv >= 3) { ell(7, 3, 3, 2.4, '#ff8fab', 1.2); }
  pips(st.lv, 15);
}
export function drawHedgehog(st) {
  const c = C(), t = st.t, move = st.busy === 1, bite = st.anim > 0 ? Math.sin(st.anim * 30) : 0;
  const tr = move ? Math.sin(t * 20) : 0;
  ell(0, 7, 11, 3, hexA(OUT, 0.22));
  c.save(); c.scale(st.face || 1, 1); c.translate(0, -Math.abs(tr) * 1.2);
  // spines
  c.fillStyle = '#6a4a32'; c.strokeStyle = OUT; c.lineWidth = 1.4; c.beginPath();
  for (let i = 0; i <= 12; i++) { const a = Math.PI + (i / 12) * Math.PI, r = i % 2 ? 9 : 13; c.lineTo(-2 + Math.cos(a) * r * 1.1, 2 + Math.sin(a) * r); }
  c.closePath(); c.fill(); c.stroke();
  for (let i = 0; i < 6; i++) ell(-8 + i * 3, -4 + (i % 2) * 3, 0.8, 0.8, '#e8d4b8');
  ell(1, 3, 10, 5, '#d8b890', 1.5);
  c.save(); c.translate(9 + bite * 1.5, 2);
  ell(0, 0, 5.5, 4, '#e8cca0', 1.4); ell(5, 0.5, 1.6, 1.4, OUT);
  eye(0.5, -1.5, 1.3, 1, blinkAt(t, 1.3));
  c.restore();
  ell(-3, 7.5 + tr, 2, 1.4, '#5a3a26', 1); ell(5, 7.5 - tr, 2, 1.4, '#5a3a26', 1);
  c.restore();
}
export function drawHedgeHouse(st) {
  // its little log home at the spot
  const c = C();
  ell(0, 7, 13, 4, hexA(OUT, 0.22));
  ell(0, 0, 12, 9, '#9a6a3a', 1.5); ell(0, 1, 7, 6, '#4a2c16');
  for (let i = -1; i <= 1; i++) line(-11, i * 4, -7, i * 4 + 1, 1, hexA(OUT, 0.4));
  ell(-7, -8, 4, 2.5, '#5fbf3a', 1.1); ell(6, -8, 3.5, 2, '#5fbf3a', 1.1);
  pips(st.lv, 15);
}
export function drawScarecrow(st) {
  const c = C(), t = st.t, a = st.anim > 0 ? Math.sin(st.anim * 22) : 0, sway = Math.sin(t * 2.2) * 0.04;
  ell(0, 12, 10, 3, hexA(OUT, 0.22));
  line(0, 12, 0, -10, 2.6, '#8a5a2a');
  c.save(); c.rotate(sway);
  // arms on a cross-bar, flapping when it scares
  for (const s of [-1, 1]) { c.save(); c.translate(0, -5); c.rotate(s * (0.1 + a * 0.6)); line(0, 0, s * 13, 0, 2.4, '#8a5a2a'); ell(s * 12, 1, 3, 4, '#ffd23f', 1.2); for (let k = 0; k < 3; k++) line(s * 13, 3, s * (12 + k), 7, 1, '#d8b040'); c.restore(); }
  // patched coat
  poly([[-7, -7], [7, -7], [9, 6], [-9, 6]], ['#3f8cff', '#e0533a', '#7a4ab8'][st.lv - 1] || '#3f8cff', 1.5);
  roundRect(1, -2, 4, 4, 1); c.fillStyle = '#ffd23f'; c.fill(); c.lineWidth = 1; c.strokeStyle = OUT; c.stroke();
  // sack face and hat
  ell(0, -12, 6, 6, '#f2d8a8', 1.5);
  line(-3, -13.5, -1.5, -12, 1.1); line(-1.5, -13.5, -3, -12, 1.1); line(1.5, -13.5, 3, -12, 1.1); line(3, -13.5, 1.5, -12, 1.1);
  c.strokeStyle = OUT; c.lineWidth = 1.1; c.beginPath(); c.arc(0, -10, 2.5, 0.2, Math.PI - 0.2); c.stroke();
  ell(0, -17, 9, 2.2, '#c99a4a', 1.3); poly([[-5, -17], [5, -17], [3, -24], [-3, -24]], '#c99a4a', 1.3);
  c.restore();
  pips(st.lv, 16);
}
export function drawTomcat(st) {
  const c = C(), t = st.t, a = st.anim, leap = a > 0 ? Math.sin((1 - a / 0.45) * Math.PI) : 0;
  const tail = Math.sin(t * 3) * 0.4;
  // a fence post to sit on
  ell(0, 12, 9, 3, hexA(OUT, 0.22));
  roundRect(-5, -2, 10, 15, 2); c.fillStyle = '#a8763e'; c.fill(); c.lineWidth = 1.4; c.strokeStyle = OUT; c.stroke();
  if (leap > 0.05) return; // the cat is mid-pounce, drawn at its target by the world
  drawCat(t, st.face || 1, tail, st.lv);
}
export function drawCat(t, face, tail, lv, crouch) {
  const c = C();
  c.save(); c.scale(face, 1); c.translate(0, -6);
  const fur = ['#ff9a3c', '#6a6a7a', '#2e2a32'][(lv || 1) - 1];
  c.strokeStyle = OUT; c.lineWidth = 3.4; c.lineCap = 'round'; c.beginPath(); c.moveTo(-5, 2); c.quadraticCurveTo(-12, -4 + tail * 6, -9, -12 + tail * 3); c.stroke();
  c.strokeStyle = fur; c.lineWidth = 2; c.stroke();
  ell(0, 0, 7, 6 - (crouch || 0) * 2, fur, 1.5);
  ell(1, 2, 4, 3.5, '#fff1dc');
  c.save(); c.translate(4, -6 + (crouch || 0) * 2);
  poly([[-5, -3], [-4, -9], [-1, -4]], fur, 1.2); poly([[5, -3], [4, -9], [1, -4]], fur, 1.2);
  ell(0, 0, 6, 5, fur, 1.5);
  eye(-2, -0.5, 1.5, 1, blinkAt(t, 2.1)); eye(2.4, -0.5, 1.5, 1, blinkAt(t, 2.1));
  ell(0.2, 2, 1, 0.7, '#ff8fab');
  for (const s of [-1, 1]) line(s * 2, 2.5, s * 8, 2 + s * 0.2, 0.6, hexA(OUT, 0.6));
  c.restore();
  c.restore();
}
export function drawBees(st) {
  const c = C(), t = st.t;
  ell(0, 11, 11, 3, hexA(OUT, 0.22));
  roundRect(-3, 6, 6, 6, 1); c.fillStyle = '#8a5a2a'; c.fill();
  // a woven straw skep
  c.beginPath(); c.moveTo(-11, 8); c.quadraticCurveTo(-12, -12, 0, -14); c.quadraticCurveTo(12, -12, 11, 8); c.closePath();
  c.fillStyle = '#e8b85a'; c.fill(); c.lineWidth = 1.6; c.strokeStyle = OUT; c.stroke();
  for (let i = 0; i < 4; i++) { c.strokeStyle = hexA('#9a6a2a', 0.8); c.lineWidth = 1.2; c.beginPath(); c.moveTo(-11 + i * 0.5, 4 - i * 5); c.lineTo(11 - i * 0.5, 4 - i * 5); c.stroke(); }
  ell(0, 4, 3, 2.2, '#3a2010', 1);
  // bees buzzing round
  const n = 2 + st.lv;
  for (let i = 0; i < n; i++) { const a = t * (2 + i * 0.4) + i * 2.1; drawBee(Math.cos(a) * (12 + i * 2), -4 + Math.sin(a * 1.3) * 8, t + i); }
  pips(st.lv, 16);
}
export function drawBee(x, y, t) {
  const c = C(); c.save(); c.translate(x, y);
  const f = Math.sin(t * 60) * 0.5 + 0.5;
  ell(-0.5, -2.2, 1.8, 1.2 * f + 0.4, hexA('#ffffff', 0.85));
  ell(0, 0, 2.6, 1.9, '#ffd23f', 0.9); line(-0.6, -1.6, -0.6, 1.6, 1, OUT); line(1, -1.5, 1, 1.5, 1, OUT);
  c.restore();
}
export const HELPER_ART = { sprinkler: drawSprinkler, hedgehog: drawHedgeHouse, scarecrow: drawScarecrow, tomcat: drawTomcat, bees: drawBees };

// a portrait of a helper or a pest on a little round tile (UI)
export function portrait(kind, isPest, t) {
  const c = C();
  if (isPest) { c.save(); c.scale(kind === 'badger' ? 0.9 : kind === 'mouse' ? 1.8 : 1.4, kind === 'badger' ? 0.9 : kind === 'mouse' ? 1.8 : 1.4); PEST_ART[kind]({ t: t || 0.5, state: kind === 'mole' ? 'eat' : 'walk', hit: 0, carry: null, eat: 1, pe: 0.3 }); c.restore(); return; }
  c.save(); c.scale(1.4, 1.4);
  if (kind === 'hedgehog') { c.translate(0, 2); drawHedgehog({ t: t || 0, face: 1, busy: 0, anim: 0 }); }
  else HELPER_ART[kind]({ t: t || 0, lv: 1, anim: 0, face: 1 });
  c.restore();
}
// a show rosette
export function drawRosette(color, size, text) {
  const c = C(), s = (size || 30) / 30;
  c.save(); c.scale(s, s);
  poly([[-7, 6], [-12, 30], [-6, 26], [-2, 32], [0, 8]], color, 1.6);
  poly([[7, 6], [12, 30], [6, 26], [2, 32], [0, 8]], mix(color, OUT, 0.15), 1.6);
  c.beginPath(); for (let i = 0; i < 24; i++) { const a = (i / 24) * TAU, r = i % 2 ? 13 : 15.5; c.lineTo(Math.cos(a) * r, Math.sin(a) * r); }
  c.closePath(); c.fillStyle = mix(color, '#ffffff', 0.25); c.fill(); c.lineWidth = 1.6; c.strokeStyle = OUT; c.stroke();
  ell(0, 0, 9.5, 9.5, color, 1.6); ell(0, 0, 6.5, 6.5, '#fff7e8', 1.2);
  if (text) { c.font = "900 7px system-ui, -apple-system, 'Segoe UI', Roboto, Arial, sans-serif"; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillStyle = OUT; c.fillText(text, 0, 0.5); }
  c.restore();
}
export { CROP_BY_ID };
