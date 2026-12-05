// Characters and things on the tree: the koala's pose rig (climb loop,
// leap, slip, munch, cheer, springy ears, blinking), branches, possum
// hollows, gumnuts, magpies, leaves, blossoms and the friends of the tree.
// All drawn with bold outlines in the arcade's style.
import { V, OUT, ell, line, poly, hexA, glow, clamp, label } from './gfx.js';
import { FURS } from './data.js';

const TAU = Math.PI * 2;

// ---------- the koala rig ----------
export function makeRig() {
  return { x: 0, phase: 0, blink: 2, blinkT: 0, earV: 0, ear: 0, munch: 0, cheer: 0, slip: 0, leap: 0, leapDir: 1, land: 0, prevX: 0, look: 0 };
}
// x: where the koala is on screen, air: 0-1 leap progress (0 = on the bark)
export function rigUpdate(rig, dt, o) {
  rig.phase += dt * (o.speed || 100) * 0.055;
  rig.blinkT += dt; if (rig.blinkT > rig.blink) { rig.blinkT = -0.12; rig.blink = 1.5 + Math.random() * 3; }
  // ears lag behind sideways moves on a spring
  const vx = (o.x - rig.prevX) / Math.max(dt, 1e-3); rig.prevX = o.x;
  rig.earV += (-rig.ear * 120 - rig.earV * 9 - vx * 0.4) * dt; rig.ear = clamp(rig.ear + rig.earV * dt, -0.6, 0.6);
  rig.munch = Math.max(0, rig.munch - dt); rig.cheer = Math.max(0, rig.cheer - dt); rig.slip = Math.max(0, rig.slip - dt); rig.land = Math.max(0, rig.land - dt);
  rig.x = o.x;
}
export function rigKick(rig, what) {
  if (what === 'munch') rig.munch = 0.35;
  if (what === 'cheer') rig.cheer = 1.1;
  if (what === 'slip') rig.slip = 0.7;
  if (what === 'land') { rig.land = 0.18; rig.earV += 6; }
  if (what === 'swap') rig.earV += 3;
}

// Draw the koala at (x, y). side 0 = left of the trunk (trunk to its right).
// `air` 0-1 is a leap in progress; `flick` hides it on alternate frames
// after a slip; `fur`, `hat` from the wardrobe.
export function drawKoala(rig, x, y, side, o = {}) {
  const c = V.ctx, fur = FURS.find((f) => f.id === o.fur) || FURS[0], air = o.air || 0;
  const p = rig.phase, lift = air > 0 ? Math.sin(air * Math.PI) : 0;
  const climbing = air <= 0 && rig.slip <= 0;
  c.save();
  c.translate(x, y - lift * 26);
  if (side === 1) c.scale(-1, 1);
  // a leap pushes away from the bark and tips back; a slip swings from one paw
  if (air > 0) { c.translate(-lift * 12, 0); c.rotate(-lift * 0.35); }
  if (rig.slip > 0) { const k = rig.slip / 0.7; c.translate(-6 * k, 6 * k); c.rotate(Math.sin(k * 14) * 0.35 * k); }
  const sq = rig.land > 0 ? 1 - rig.land * 0.8 : 1;
  c.scale(1 + (1 - sq) * 0.6, sq);
  if (o.alpha != null) c.globalAlpha = o.alpha;
  const bob = climbing ? Math.abs(Math.sin(p)) * 2.2 : 0;
  c.translate(0, -bob);

  // limbs: diagonal gait, near arm with far leg
  const s1 = climbing ? Math.sin(p) : 0, s2 = climbing ? Math.sin(p + Math.PI) : 0;
  const reachUp = air > 0 ? -16 * lift : 0;
  const limb = (x1, y1, x2, y2, w, col) => { line(x1, y1, x2, y2, w + 4, OUT); line(x1, y1, x2, y2, w, col); };
  const paw = (px, py, r) => { ell(px, py, r, r, fur.dark, 2.2); line(px + r * 0.6, py - r * 0.4, px + r * 1.3, py - r * 0.7, 1.6, '#2a1d14'); line(px + r * 0.7, py + r * 0.3, px + r * 1.4, py + r * 0.3, 1.6, '#2a1d14'); };
  // far limbs, darker
  const farCol = shade(fur.body, -0.18);
  if (rig.slip > 0) {
    limb(4, -12, 22, -30, 7, farCol); paw(22, -30, 5);
    limb(2, 18, -10, 34 + Math.sin(p * 6) * 5, 7, farCol); paw(-10, 34 + Math.sin(p * 6) * 5, 5);
  } else {
    limb(4, -12, 21, -14 + s2 * 9 + reachUp, 7, farCol); paw(21, -14 + s2 * 9 + reachUp, 5);
    limb(2, 16, 19, 22 + s1 * 7 - reachUp * 0.3, 7, farCol); paw(19, 22 + s1 * 7 - reachUp * 0.3, 5);
  }
  // body
  ell(4, 4, 16, 22, fur.body, 3);
  ell(-5, 8, 9, 14, fur.belly);
  // near limbs
  if (rig.slip > 0) {
    limb(6, 18, -4, 36 + Math.cos(p * 6) * 5, 8, fur.body); paw(-4, 36 + Math.cos(p * 6) * 5, 6);
    limb(8, -6, -8, 4, 8, fur.body); paw(-8, 4, 6);
  } else {
    limb(8, -6, 26, -6 + s1 * 10 + reachUp, 8, fur.body); paw(26, -6 + s1 * 10 + reachUp, 6);
    limb(6, 20, 24, 28 + s2 * 8 - reachUp * 0.3, 8, fur.body); paw(24, 28 + s2 * 8 - reachUp * 0.3, 6);
  }
  // head, turned to us
  c.save();
  c.translate(-3, -25);
  c.rotate(rig.slip > 0 ? -0.2 : rig.cheer > 0 ? Math.sin(rig.cheer * 12) * 0.12 : 0);
  // ears on springs
  const ea = rig.ear;
  for (const [ex, ey, dir] of [[-15, -11, -1], [13, -13, 1]]) {
    c.save(); c.translate(ex, ey); c.rotate(ea * dir * 0.6 + ea * 0.4);
    ell(0, 0, 11, 10, fur.body, 3); ell(dir * 1, 1, 6, 5.5, fur.ear);
    for (let i = 0; i < 3; i++) line(dir * (4 + i * 2), -6 + i * 4, dir * (9 + i), -8 + i * 5, 1.6, fur.belly);
    c.restore();
  }
  ell(0, 0, 17, 15.5, fur.body, 3);
  ell(-1, 6, 11, 7, fur.belly);
  // eyes: blink, or squeeze shut in a slip, or happy arcs when cheering
  const shut = rig.blinkT < 0 || rig.slip > 0;
  if (rig.cheer > 0 && !shut) { for (const ex of [-8, 6]) { c.beginPath(); c.arc(ex, -2, 3, Math.PI, 0); c.lineWidth = 2.4; c.strokeStyle = OUT; c.stroke(); } }
  else if (shut) { line(-11, -2, -5, -2, 2.4); line(3, -2, 9, -2, 2.4); if (rig.slip > 0) { line(-11, -5, -6, -1, 2); line(4, -1, 9, -5, 2); } }
  else { ell(-8, -2, 2.6, 3.2, '#1a120d'); ell(6, -2, 2.6, 3.2, '#1a120d'); ell(-7.2, -3.2, 0.9, 0.9, '#fff'); ell(6.8, -3.2, 0.9, 0.9, '#fff'); }
  // the big nose
  ell(-1, 4, 6.5, 7.5, '#2b2320', 2); ell(-3, 1.5, 1.8, 2.2, 'rgba(255,255,255,0.35)');
  // mouth: chewing, an O when slipping, a grin mid-leap
  if (rig.munch > 0) { const k = Math.abs(Math.sin(rig.munch * 30)); ell(-1, 12.5, 3.5, 1 + k * 2.2, '#5a2a2a', 1.4); ell(-12, 7, 3.2, 2.6, hexA('#ff9a9a', 0.5)); ell(10, 7, 3.2, 2.6, hexA('#ff9a9a', 0.5)); }
  else if (rig.slip > 0) ell(-1, 13, 3, 3.5, '#5a2a2a', 1.4);
  else if (air > 0 || rig.cheer > 0) { c.beginPath(); c.arc(-1, 11, 4, 0.1, Math.PI - 0.1); c.lineWidth = 2; c.strokeStyle = OUT; c.fillStyle = '#5a2a2a'; c.fill(); c.stroke(); }
  else { c.beginPath(); c.arc(-1, 11.5, 2.6, 0.3, Math.PI - 0.3); c.lineWidth = 1.8; c.strokeStyle = OUT; c.stroke(); }
  drawHat(o.hat, rig);
  c.restore();
  c.restore();
}
function shade(hex, k) {
  const n = parseInt(hex.slice(1), 16); const f = (v) => clamp(Math.round(k < 0 ? v * (1 + k) : v + (255 - v) * k), 0, 255);
  return '#' + ((f(n >> 16) << 16) | (f((n >> 8) & 255) << 8) | f(n & 255)).toString(16).padStart(6, '0');
}
function drawHat(id, rig) {
  const c = V.ctx;
  if (!id || id === 'none') return;
  if (id === 'leaves') { for (const [x, r] of [[-12, -0.9], [-5, -0.35], [3, 0.2], [10, 0.7]]) { c.save(); c.translate(x, -13); c.rotate(r); ell(0, -6, 3.2, 7.5, '#5fae5a', 2); line(0, -1, 0, -11, 1.2, '#2f6b33'); c.restore(); } }
  if (id === 'beanie') { c.beginPath(); c.arc(-1, -8, 15, Math.PI * 1.05, Math.PI * 1.95); c.closePath(); c.fillStyle = '#e8505b'; c.fill(); c.lineWidth = 3; c.strokeStyle = OUT; c.stroke(); poly([[-16, -9], [14, -9], [14, -4], [-16, -4]], '#ffd166', 2.5); ell(-1, -24, 4.5, 4.5, '#fff7e8', 2.2); }
  if (id === 'flower') { const fx = 9, fy = -14; for (let i = 0; i < 12; i++) { const a = (i / 12) * TAU; line(fx, fy, fx + Math.cos(a) * 7, fy + Math.sin(a) * 7, 2, '#ff5c8a'); ell(fx + Math.cos(a) * 7.5, fy + Math.sin(a) * 7.5, 1.3, 1.3, '#ffe066'); } ell(fx, fy, 3, 3, '#c2185b', 1.5); }
  if (id === 'goggles') { line(-17, -6, 15, -6, 4, '#6b4a2b'); ell(-8, -6, 5.5, 5, '#8fd3e8', 2.5); ell(6, -6, 5.5, 5, '#8fd3e8', 2.5); ell(-9.5, -7.5, 1.6, 1.3, '#fff'); ell(4.5, -7.5, 1.6, 1.3, '#fff'); }
  if (id === 'party') { c.save(); c.translate(2, -13); c.rotate(0.2 + rig.ear * 0.3); poly([[-8, 0], [8, 0], [0, -24]], '#7a5cff', 2.5); line(-5, -6, 5, -8, 2.2, '#ffd166'); line(-3, -13, 3, -14, 2.2, '#ffd166'); ell(0, -25, 3.5, 3.5, '#ffd166', 2); c.restore(); }
}

// ---------- the trunk's things ----------
// Branches stick out of the trunk edge across the koala's lane: a thick
// tapered bough with a twig and drooping clusters of gum leaves.
export function drawBranch(x0, y, side, o = {}) {
  const c = V.ctx, dir = side === 0 ? -1 : 1, len = 108, sway = (o.sway || 0) * 2.5;
  const bark = o.bark || '#7a5232', tipX = x0 + dir * len, tipY = y - 12 + sway;
  // shadow on the trunk where it joins
  ell(x0 - dir * 8, y + 4, 12, 18, hexA('#000000', 0.18));
  poly([[x0 - dir * 6, y - 16], [x0 + dir * len * 0.5, y - 11 + sway * 0.4], [tipX, tipY - 4], [tipX + dir * 4, tipY + 1], [tipX, tipY + 5], [x0 + dir * len * 0.5, y + 7 + sway * 0.4], [x0 - dir * 6, y + 16]], bark, 3.5);
  line(x0 + dir * 6, y - 2, x0 + dir * len * 0.75, y - 7 + sway * 0.7, 2.5, hexA('#ffffff', 0.25));
  line(x0 + dir * 14, y + 7, x0 + dir * len * 0.6, y + 3, 2, hexA('#000000', 0.25));
  // a twig up
  const tx = x0 + dir * len * 0.55, ty = y - 10;
  line(tx, ty, tx + dir * 14, ty - 22 + sway, 6, OUT); line(tx, ty, tx + dir * 14, ty - 22 + sway, 3, bark);
  const col = o.leaf || '#5d9c6a', t = o.t || 0;
  cluster(tx + dir * 14, ty - 22 + sway, dir, col, t, o.leafy ? 5 : 3, 0);
  cluster(tipX, tipY, dir, col, t, o.leafy ? 6 : 4, 1);
  if (o.leafy) cluster(x0 + dir * len * 0.3, y + 6, dir, col, t, 3, 2);
}
// gum leaves hang in a fan from a point
function cluster(x, y, dir, col, t, n, seed) {
  const c = V.ctx;
  for (let i = 0; i < n; i++) {
    const a = dir * (-0.9 + (i / Math.max(1, n - 1)) * 1.8) * 0.8 + Math.sin(t * 2.2 + i + seed) * 0.08;
    c.save(); c.translate(x, y); c.rotate(a);
    c.beginPath(); c.moveTo(0, 0); c.quadraticCurveTo(dir * 7, 10, dir * 2, 24); c.quadraticCurveTo(-dir * 5, 10, 0, 0); c.closePath();
    c.fillStyle = i % 2 ? col : shade(col, 0.16); c.fill(); c.lineWidth = 2.2; c.strokeStyle = OUT; c.stroke();
    line(0, 3, dir * 2, 20, 1, hexA('#000000', 0.25));
    c.restore();
  }
}
// A hollow in the bark at the trunk edge; the possum leans out of it.
// out: 0 in, 1 fully out; peek: 0-1 eyes glowing before it pops
export function drawHollow(x0, y, side, out, peek, angry) {
  const c = V.ctx, dir = side === 0 ? -1 : 1;
  const hx = x0 - dir * 12;
  ell(hx, y, 13, 19, '#2b1a10', 3); ell(hx + dir * 2, y + 2, 9, 14, '#120a06');
  if (out <= 0) {
    if (peek <= 0) { const z = (performance.now() / 900) % 1; for (let i = 0; i < 2; i++) { const k = (z + i * 0.5) % 1; label('z', hx - dir * (6 + k * 14), y - 14 - k * 22, 9 + k * 4, hexA('#fff7e8', 1 - k)); } }
    if (peek > 0) { for (const ex of [-3.5, 3.5]) { glow(hx + ex, y - 3, 8, '#ffd23f', 0.6 * peek); ell(hx + ex, y - 3, 2.2, 1.6 + peek, '#ffe066'); } }
    return;
  }
  // the possum: grey, bushy, cross
  c.save(); c.translate(hx + dir * out * 40, y); if (dir < 0) c.scale(-1, 1);
  const bodyCol = '#7d7a86';
  line(-40 * out, 4, -4, 4, 16, OUT); line(-40 * out, 4, -4, 4, 12, bodyCol);
  ell(6, 0, 15, 13, bodyCol, 3);
  ell(16, -8, 6, 7, bodyCol, 2.5); ell(16, -8, 3, 3.5, '#f2a6b0');
  ell(-4, -9, 6, 7, bodyCol, 2.5); ell(-4, -9, 3, 3.5, '#f2a6b0');
  ell(9, 3, 9, 7, '#e9e4ec');
  ell(4, -2, 3.2, 3.6, '#1a120d'); ell(13, -2, 3.2, 3.6, '#1a120d'); ell(4.6, -3, 1, 1, '#fff'); ell(13.6, -3, 1, 1, '#fff');
  if (angry) { line(0, -7, 7, -4, 2.2); line(17, -7, 10, -4, 2.2); }
  ell(9, 5, 3, 2.4, '#f08a98', 1.5);
  // paws on the bark
  ell(22, 12, 4, 3.5, '#5a5762', 2); ell(-6, 12, 4, 3.5, '#5a5762', 2);
  c.restore();
}
// Gumnuts hang on a twig, shake, then one drops.
export function drawNutTwig(x, y, shake, t, edge) {
  const jig = shake > 0 ? Math.sin(t * 60) * 3 : 0;
  line(edge, y - 34, x + jig, y - 8, 6, OUT); line(edge, y - 34, x + jig, y - 8, 3, '#7a5232');
  for (const [dx, dy] of [[-9, -10], [8, -8], [0, 2]]) drawNut(x + dx + jig, y + dy, 0, 0.9);
}
export function drawNut(x, y, rot, s) {
  const c = V.ctx; s = s || 1;
  c.save(); c.translate(x, y); c.rotate(rot || 0); c.scale(s, s);
  poly([[-9, -6], [9, -6], [7, 6], [0, 11], [-7, 6]], '#8a5a2b', 2.5);
  ell(0, -6, 9, 3.5, '#5a3a1c', 2.2); ell(-3, 1, 2, 4, hexA('#ffffff', 0.25));
  line(0, -9, 0, -15, 2.5, '#5d8a4a');
  c.restore();
}
// A warning bubble: "!" in a cream circle with a pip ring for time left.
export function drawWarn(x, y, k, col) {
  const c = V.ctx, s = 1 + Math.sin(performance.now() / 70) * 0.06;
  c.save(); c.translate(x, y); c.scale(s, s);
  ell(0, 0, 13, 13, '#fff7e8', 3);
  c.beginPath(); c.arc(0, 0, 17, -Math.PI / 2, -Math.PI / 2 + TAU * clamp(k, 0, 1)); c.lineWidth = 4; c.strokeStyle = col || '#ff4d4d'; c.stroke();
  c.font = '900 18px system-ui, sans-serif'; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillStyle = col || '#ff4d4d'; c.fillText('!', 0, 1);
  c.restore();
}
// The magpie: black and white, beady eye, sharp beak. wing 0-1 flaps.
export function drawMagpie(x, y, facing, wing, s) {
  const c = V.ctx; s = s || 1;
  c.save(); c.translate(x, y); c.scale(facing * s, s);
  poly([[-16, 2], [-30, -2], [-30, 6]], '#1b1b22', 2.5);
  ell(0, 0, 16, 10, '#1b1b22', 3);
  ell(-2, 3, 10, 6, '#f4f4f4');
  const w = Math.sin(wing * TAU) * 14;
  poly([[-6, -2], [8, -2], [-2, -12 - w]], '#f4f4f4', 2.5); poly([[-6, -2], [2, -2], [-8, -9 - w * 0.8]], '#1b1b22', 2);
  ell(14, -6, 8, 7.5, '#1b1b22', 2.5);
  ell(11, -9, 5, 2.5, '#f4f4f4');
  poly([[20, -7], [31, -4], [20, -2]], '#c8c3b8', 2);
  ell(16, -7, 2.4, 2.4, '#e23b3b'); ell(16.5, -7.4, 0.8, 0.8, '#fff');
  c.restore();
}
// A gum leaf to eat: sickle-shaped, glossy, bobbing.
export function drawLeaf(x, y, t, col) {
  const c = V.ctx;
  glow(x, y, 24, '#c8ff8a', 0.35);
  c.save(); c.translate(x, y + Math.sin(t * 3 + x) * 2); c.rotate(0.5 + Math.sin(t * 2.4 + x) * 0.15); c.scale(1.2, 1.2);
  c.beginPath(); c.moveTo(0, -14); c.quadraticCurveTo(10, -2, 1, 14); c.quadraticCurveTo(-7, 0, 0, -14); c.closePath();
  c.fillStyle = col || '#7cc46a'; c.fill(); c.lineWidth = 2.5; c.strokeStyle = OUT; c.stroke();
  line(0, -11, 1, 11, 1.2, hexA('#1d4a1f', 0.6)); ell(2, -4, 1.5, 4, hexA('#ffffff', 0.45));
  c.restore();
}
export function drawBlossom(x, y, t) {
  const c = V.ctx;
  glow(x, y, 30, '#ff7aa8', 0.35);
  c.save(); c.translate(x, y); c.rotate(Math.sin(t * 2) * 0.2);
  for (let i = 0; i < 18; i++) { const a = (i / 18) * TAU; line(0, 0, Math.cos(a) * 12, Math.sin(a) * 12, 2.2, '#ff3d7f'); ell(Math.cos(a) * 12.5, Math.sin(a) * 12.5, 1.6, 1.6, '#ffe066'); }
  ell(0, 0, 5, 5, '#b3164f', 2);
  c.restore();
}

// ---------- friends of the tree ----------
// Drawn about 30 px tall around (x, y), facing `facing` (1 = right).
export function drawCritter(id, x, y, facing, t) {
  const c = V.ctx, b = Math.sin(t * 4) * 1.5;
  c.save(); c.translate(x, y + b); c.scale(facing || 1, 1);
  const eye = (ex, ey, r) => { ell(ex, ey, r, r, '#1a120d'); ell(ex + r * 0.3, ey - r * 0.3, r * 0.35, r * 0.35, '#fff'); };
  switch (id) {
    case 'wren':
      poly([[-6, 2], [-10, -16], [-5, -16], [0, 0]], '#2b4c9b', 2.5);
      ell(2, 4, 10, 8, '#8a7a6a', 2.5); ell(5, 6, 6, 4, '#efe6d8');
      ell(9, -4, 7, 6.5, '#2f7de1', 2.5); eye(11, -5, 1.8); poly([[15, -4], [20, -3], [15, -2]], '#1a120d', 1);
      break;
    case 'frog':
      ell(0, 4, 13, 9, '#5cc64c', 2.5); ell(-7, -4, 5, 5, '#5cc64c', 2.5); ell(7, -4, 5, 5, '#5cc64c', 2.5);
      ell(-7, -4, 3.5, 3.5, '#ffb703'); ell(7, -4, 3.5, 3.5, '#ffb703'); ell(-7, -4, 1.2, 2.6, '#1a120d'); ell(7, -4, 1.2, 2.6, '#1a120d');
      c.beginPath(); c.arc(0, 4, 6, 0.2, Math.PI - 0.2); c.lineWidth = 2; c.strokeStyle = OUT; c.stroke();
      for (const fx of [-12, 12]) ell(fx, 12, 3, 2.5, '#ff9f43', 1.5);
      break;
    case 'lorikeet':
      poly([[-6, 6], [-16, 16], [-10, 4]], '#2fae5a', 2.5);
      ell(0, 3, 10, 9, '#2fae5a', 2.5); ell(3, 6, 6, 5, '#ff8a00'); ell(1, 7, 5, 2.5, '#2b4c9b');
      ell(6, -6, 7, 6.5, '#3a5fd9', 2.5); eye(8, -7, 1.8); poly([[12, -7], [17, -4], [12, -2]], '#ff3b30', 1.5);
      break;
    case 'glider':
      poly([[-14, 0], [14, 0], [10, 10], [-10, 10]], '#9a9aa6', 2.5);
      ell(0, 2, 9, 10, '#a8a8b4', 2.5); line(0, -8, 0, 8, 2.5, '#4a4a55'); ell(0, 6, 5, 4, '#f0ece6');
      ell(-6, -10, 3.5, 4.5, '#a8a8b4', 2); ell(6, -10, 3.5, 4.5, '#a8a8b4', 2); eye(-3.5, -4, 2.6); eye(3.5, -4, 2.6); ell(0, 0, 1.5, 1.2, '#f08a98');
      break;
    case 'boobook':
      ell(0, 2, 11, 13, '#8a5a35', 2.5); for (const [sx, sy] of [[-4, 4], [3, 7], [-2, 10], [5, 1]]) ell(sx, sy, 1.6, 1.6, '#f3e2c4');
      ell(-4.5, -6, 4.5, 4.5, '#f3e2c4'); ell(4.5, -6, 4.5, 4.5, '#f3e2c4'); ell(-4.5, -6, 2.8, 2.8, '#ffcc33'); ell(4.5, -6, 2.8, 2.8, '#ffcc33'); ell(-4.5, -6, 1.3, 1.3, '#1a120d'); ell(4.5, -6, 1.3, 1.3, '#1a120d');
      poly([[-1.5, -2], [1.5, -2], [0, 1.5]], '#3a2a1a', 1);
      break;
    case 'flyfox':
      line(-3, -16, -3, -10, 2.5); line(3, -16, 3, -10, 2.5);
      poly([[-14, -10], [14, -10], [9, 8], [-9, 8]], '#4a3328', 2.5);
      ell(0, 0, 7, 10, '#7a4a2a', 2.5); ell(0, 12, 6, 5.5, '#c27a3a', 2.5); ell(-3, 16, 2, 3, '#c27a3a', 1.5); ell(3, 16, 2, 3, '#c27a3a', 1.5);
      eye(-2.2, 11, 1.4); eye(2.2, 11, 1.4);
      break;
    case 'kookaburra':
      ell(-2, 4, 11, 9, '#7a5638', 2.5); ell(2, 6, 7, 5, '#f4ede0');
      ell(4, -6, 8, 7.5, '#f4ede0', 2.5); line(-1, -7, 10, -5, 2.5, '#6b4a2b'); eye(6, -7, 1.6);
      poly([[11, -6], [22, -3], [11, -1]], '#3a3a3a', 2); poly([[-12, 4], [-18, 14], [-10, 9]], '#4f7bbd', 2);
      break;
    case 'cicada':
      ell(0, 2, 6, 12, '#3fa34d', 2.5); ell(-7, 4, 6, 12, 'rgba(210,240,255,0.55)', 1.5); ell(7, 4, 6, 12, 'rgba(210,240,255,0.55)', 1.5);
      ell(-4, -8, 2.5, 2.5, '#a8325a', 1.2); ell(4, -8, 2.5, 2.5, '#a8325a', 1.2);
      break;
    case 'firefly': {
      const g = 0.5 + 0.5 * Math.sin(t * 6);
      glow(0, 8, 24, '#fff06a', 0.5 + g * 0.4);
      ell(-7, -2, 6, 3.5, 'rgba(230,240,255,0.7)', 1.5); ell(7, -2, 6, 3.5, 'rgba(230,240,255,0.7)', 1.5);
      ell(0, 0, 4.5, 7, '#3b3348', 2); ell(0, 8, 4, 4.5, '#fff06a', 1.5); ell(0, -7, 3, 3, '#e0503c', 1.5);
      break;
    }
    case 'frogmouth':
      ell(0, 3, 10, 14, '#8d8a80', 2.5); for (let i = 0; i < 4; i++) line(-6 + i * 4, -2, -5 + i * 4, 12, 1.2, '#5d5a52');
      ell(0, -9, 9, 7, '#9c998e', 2.5); ell(-4, -10, 2.4, 2.4, '#f2b233'); ell(4, -10, 2.4, 2.4, '#f2b233'); ell(-4, -10, 1, 1, '#1a120d'); ell(4, -10, 1, 1, '#1a120d');
      line(-7, -5, 7, -5, 2.5, '#5d4a3a');
      break;
  }
  c.restore();
}
