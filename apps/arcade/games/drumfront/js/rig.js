// The tribe: a small pose rig. Each warrior's pose (body lift, tilt, squash,
// arm and leg angles, mouth, eyes, weapon state) is built from a looping base
// (idle, march, chant, brace...) blended with a one-shot action (throw, swing,
// shoot, cheer, cast, hurt), then drawn from parts. Arm angles: 0 = hanging
// down, positive = swung forward (towards the enemy), PI = straight up.
import { V, OUT, ell, limb, line, label, lerp, clamp, ease, hexA } from './gfx.js';
import { CLASSES, GEAR_TINT, BEAT, DRUMS } from './data.js';

const NUM = ['y', 'tilt', 'sx', 'sy', 'armF', 'armB', 'legF', 'legB', 'mouth', 'crouch', 'shieldUp', 'draw', 'glow'];
function base() { return { y: 0, tilt: 0, sx: 1, sy: 1, armF: 0.5, armB: -0.3, legF: 0, legB: 0, mouth: 0, eyes: 'open', crouch: 0, shieldUp: 0, draw: 0, glow: 0, hasWep: true }; }
function blend(a, b, w) {
  if (w <= 0) return a;
  for (const k of NUM) a[k] = lerp(a[k], b[k], w);
  if (w > 0.5) { a.eyes = b.eyes; a.hasWep = b.hasWep; }
  return a;
}
export const ACT_LEN = { throw: 0.75, swing: 0.6, shoot: 0.55, cheer: 0.5, cast: 0.7, hurt: 0.3, dance: 0.45 };

// s: { t, pulse, beatPhase (0..1 since the beat), move: null|'march'|'retreat', moveP, chant: -1..3, braced, frenzy }
export function poseFor(u, s) {
  const p = base();
  const ph = u.phase;
  // --- base loop ---
  if (s.move === 'march') {
    const w = (s.t / BEAT) * Math.PI + ph * 0.3;
    p.legF = Math.sin(w) * 0.65; p.legB = -p.legF;
    p.y = -Math.abs(Math.sin(w)) * 6; p.tilt = 0.07;
    p.armF = 0.5 - Math.sin(w) * 0.45; p.armB = -0.3 + Math.sin(w) * 0.45;
  } else if (s.move === 'retreat') {
    const k = s.moveP;
    p.y = -Math.sin(k * Math.PI) * 26; p.tilt = -0.28; p.legF = -0.7; p.legB = 0.6; p.armF = -1.9; p.armB = -2.4; p.eyes = 'squint';
  } else {
    p.y = -s.pulse * 3; p.sy = 1 - s.pulse * 0.08; p.sx = 1 + s.pulse * 0.06;
    p.armF = 0.5 + Math.sin(s.t * 2 + ph) * 0.06;
  }
  if (s.chant >= 0 && !s.move) {
    p.mouth = Math.max(0, 1 - s.beatPhase * 2.2);
    if (s.chant === 3) { p.armF = -2.5; p.armB = -2.7; p.y -= 4 * (1 - s.beatPhase); }
  }
  if (s.braced && !s.move) { p.crouch = 5; p.shieldUp = 1; p.tilt = 0.08; p.armF = 1.2; }
  if (s.victory) { const w = (s.t / BEAT) * Math.PI * 2 + ph; p.y = -Math.abs(Math.sin(w)) * 10; p.armF = -2.6 + Math.sin(w) * 0.3; p.armB = -2.4 - Math.sin(w) * 0.3; p.mouth = 0.8; p.eyes = 'happy'; }
  if (u.huh > 0) { p.eyes = 'wide'; p.tilt = Math.sin(s.t * 9) * 0.1; }
  // --- action ---
  if (u.act && u.actT < (ACT_LEN[u.act] || 0.5)) {
    const L = ACT_LEN[u.act], t = u.actT;
    const w = Math.min(1, t / 0.05, (L - t) / 0.12);
    const a = base(); a.y = p.y; a.legF = p.legF; a.legB = p.legB;
    if (u.act === 'throw') {
      if (t < 0.22) { const k = ease(t / 0.22); a.armF = lerp(0.5, -2.6, k); a.tilt = -0.18 * k; a.sx = 1 - 0.06 * k; }
      else if (t < 0.32) { const k = (t - 0.22) / 0.1; a.armF = lerp(-2.6, 1.5, k); a.tilt = lerp(-0.18, 0.18, k); a.hasWep = k < 0.5; }
      else { a.armF = 1.5 - (t - 0.32) * 2; a.tilt = 0.18 * (1 - (t - 0.32) / 0.43); a.hasWep = false; }
      a.mouth = t > 0.22 && t < 0.4 ? 0.8 : 0;
    } else if (u.act === 'swing') {
      if (t < 0.2) { const k = ease(t / 0.2); a.armF = lerp(0.5, -2.2, k); a.tilt = -0.2 * k; a.sy = 1 + 0.08 * k; }
      else if (t < 0.29) { const k = (t - 0.2) / 0.09; a.armF = lerp(-2.2, 1.7, k); a.tilt = lerp(-0.2, 0.25, k); a.sx = 1.1; a.sy = 0.92; }
      else { const k = (t - 0.29) / 0.31; a.armF = lerp(1.7, 0.5, k); a.tilt = 0.25 * (1 - k); }
      a.mouth = t > 0.2 && t < 0.35 ? 1 : 0; a.eyes = t > 0.15 && t < 0.4 ? 'squint' : 'open';
    } else if (u.act === 'shoot') {
      a.armF = 1.45; a.armB = 1.2; a.draw = t < 0.25 ? ease(t / 0.25) : Math.max(0, 1 - (t - 0.25) * 12); a.eyes = t < 0.28 ? 'squint' : 'open'; a.tilt = -0.05;
    } else if (u.act === 'cheer') {
      const k = Math.sin((t / L) * Math.PI); a.y = p.y - k * 10; a.armF = -2.6; a.armB = -2.4; a.mouth = 1; a.eyes = 'happy';
    } else if (u.act === 'cast') {
      a.armF = -2.4 + Math.sin(t * 20) * 0.1; a.glow = Math.sin((t / L) * Math.PI); a.eyes = 'happy'; a.y = p.y - 3;
    } else if (u.act === 'hurt') {
      a.tilt = -0.35; a.eyes = 'x'; a.y = p.y - 3; a.armF = -0.6; a.armB = -1; a.mouth = 0.6;
    } else if (u.act === 'dance') {
      a.y = p.y - Math.sin((t / L) * Math.PI) * 8; a.armF = -2.4; a.armB = 0.8; a.eyes = 'happy';
    }
    blend(p, a, w);
  }
  return p;
}

// Feather / horn / hood lag: a damped spring driven by vertical motion.
export function springStep(u, y, dt) {
  const sp = u.spr || (u.spr = { a: 0, v: 0, y });
  const vy = dt > 0 ? (y - sp.y) / dt : 0; sp.y = y;
  const target = clamp(vy * 0.004, -0.6, 0.6);
  sp.v += ((target - sp.a) * 120 - sp.v * 10) * dt; sp.a += sp.v * dt;
}

// ---------- drawing ----------
export function drawWarrior(u, x, s, p) {
  const c = V.ctx, C = CLASSES[u.cls], G = 362;
  const scale = u.cls === 'brute' ? 1.22 : 1;
  if (!u.alive) { drawFallen(u, x, G); return; }
  const white = u.flash > 0.5;
  ell(x + (u.lunge || 0), G + 2, 13 * scale, 3.5, 'rgba(0,0,0,.25)');
  c.save();
  c.translate(x + (u.lunge || 0), G + p.y + p.crouch);
  c.scale(scale, scale);
  c.rotate(p.tilt);
  // legs
  const hipY = -6;
  for (const [hx, a] of [[-4, p.legB], [4, p.legF]]) limb(hx, hipY, hx + Math.sin(a) * 10, hipY + Math.cos(a) * 10 - p.crouch * 0.6 + (p.y ? 0 : 0), 3, '#3a1838');
  const bw = 13 * p.sx, bh = 16 * p.sy, by = -19 * p.sy;
  // back arm (behind the body)
  const shB = { x: -5, y: by - 2 }, handB = { x: shB.x + Math.sin(p.armB) * 11, y: shB.y + Math.cos(p.armB) * 11 };
  limb(shB.x, shB.y, handB.x, handB.y, 3, C.dark);
  if (u.cls === 'spear') drawSpearHeld(u, p, by);
  // body
  ell(0, by, bw, bh, white ? '#fff' : C.color, 3);
  ell(2, by + 5, bw * 0.55, bh * 0.5, white ? '#fff' : C.belly);
  c.save(); c.beginPath(); c.ellipse(0, by, bw - 1.5, bh - 1.5, 0, 0, Math.PI * 2); c.clip();
  c.fillStyle = C.dark; c.fillRect(-bw, by - 11, bw * 2, 9);
  if (u.cls === 'mender') { c.fillStyle = '#fff'; c.globalAlpha = 0.5; c.fillRect(-bw, by + 6, bw * 2, 3); c.globalAlpha = 1; }
  c.restore();
  if (u.tier === 3) { c.strokeStyle = hexA('#ff7b00', 0.8); c.lineWidth = 2; c.beginPath(); c.ellipse(0, by, bw + 2, bh + 2, 0, 3.6, 5.8); c.stroke(); }
  drawFace(u, p, by, s);
  drawHeadgear(u, p, by, bh, s);
  // front arm and weapon
  const shF = { x: 6, y: by - 1 }, hand = { x: shF.x + Math.sin(p.armF) * 11, y: shF.y + Math.cos(p.armF) * 11 };
  if (u.cls === 'shield') drawShieldArm(u, p, by, shF, hand);
  else {
    if (u.cls === 'archer') drawBow(u, p, by, hand, handB);
    if (u.cls === 'brute') drawClub(u, p, hand);
    if (u.cls === 'mender') drawStaff(u, p, hand, s);
    limb(shF.x, shF.y, hand.x, hand.y, 3, C.color);
    ell(hand.x, hand.y, 2.6, 2.6, C.belly, 1.5);
  }
  c.restore();
  if (u.huh > 0) label('?', x + 2, G - 54, 16, '#fff7e8');
  if (u.hp < u.max) {
    const w = 26; c.fillStyle = OUT; c.fillRect(x - w / 2 - 1, G - 64 * scale, w + 2, 6);
    c.fillStyle = u.hp / u.max > 0.4 ? '#7ae582' : '#ff4d6d'; c.fillRect(x - w / 2, G - 64 * scale + 1, w * Math.max(0, u.hp / u.max), 4);
  }
}
function drawFace(u, p, by, s) {
  const c = V.ctx;
  const ey = by - 6;
  for (const ex of [1, 8]) {
    if (p.eyes === 'open' || p.eyes === 'wide') {
      const r = p.eyes === 'wide' ? 5.2 : 4.3;
      if (u.blink < 0.12 && p.eyes === 'open') line(ex - 3, ey, ex + 3, ey, 2);
      else { ell(ex, ey, r, r + 0.6, '#fff', 1.8); ell(ex + 1.5, ey + 0.5, 2, 2.3, OUT); ell(ex + 0.6, ey - 1, 0.8, 0.8, '#fff'); }
    } else if (p.eyes === 'happy') { c.strokeStyle = OUT; c.lineWidth = 2.2; c.beginPath(); c.arc(ex + 0.5, ey + 1.5, 3, Math.PI * 1.1, Math.PI * 1.9); c.stroke(); }
    else if (p.eyes === 'squint') line(ex - 3, ey - 1 + (ex === 1 ? 1 : -1), ex + 3, ey, 2.2);
    else if (p.eyes === 'x') { line(ex - 2.5, ey - 2.5, ex + 2.5, ey + 2.5, 2); line(ex - 2.5, ey + 2.5, ex + 2.5, ey - 2.5, 2); }
  }
  if (s.frenzy) { ell(1, ey - 7, 3, 1.2, '#ffbe0b'); ell(8, ey - 7, 3, 1.2, '#ffbe0b'); }
  if (p.mouth > 0.05) ell(5, by + 3, 3.5, 1.5 + p.mouth * 3.5, OUT);
  else { c.strokeStyle = OUT; c.lineWidth = 2; c.beginPath(); c.arc(5, by + 1, 3, 0.2, Math.PI - 0.2); c.stroke(); }
}
function drawHeadgear(u, p, by, bh, s) {
  const c = V.ctx, sp = (u.spr ? u.spr.a : 0) + s.pulse * 0.12;
  c.lineWidth = 2.5; c.strokeStyle = OUT;
  const top = by - bh;
  if (u.cls === 'shield') {
    for (const k of [-1, 1]) { c.beginPath(); c.moveTo(k * 6, top + 4); c.quadraticCurveTo(k * 16, top - 2 + sp * 4, k * 13, top - 12 + sp * 6); c.quadraticCurveTo(k * 9, top - 2, k * 2, top + 2); c.fillStyle = '#fff7e8'; c.fill(); c.stroke(); }
  } else if (u.cls === 'spear') {
    ['#ff4d6d', '#4cc9f0', '#ff8c42'].forEach((col, i) => { c.save(); c.translate(-2, top + 2); c.rotate(-0.6 + i * 0.5 + sp); ell(0, -11, 3.5, 11, col, 2); c.restore(); });
  } else if (u.cls === 'archer') {
    c.beginPath(); c.moveTo(-13, by - 6); c.quadraticCurveTo(-2, top - 16 + sp * 6, 15, by - 9); c.quadraticCurveTo(0, top + 2, -13, by - 6); c.fillStyle = '#16a06a'; c.fill(); c.stroke();
    c.save(); c.translate(-12, by - 8); c.rotate(-0.3 - sp); ell(-3, 0, 6, 3, '#c9ffe6', 2); c.restore();
  } else if (u.cls === 'brute') {
    // bone mask with tusks
    ell(3, by - 6, 11, 6, '#f1e3c6', 2);
    for (const k of [-1, 1]) { c.beginPath(); c.moveTo(3 + k * 6, by - 1); c.quadraticCurveTo(3 + k * 9, by + 4, 3 + k * 6, by + 8); c.lineTo(3 + k * 4, by - 1); c.fillStyle = '#fff7e8'; c.fill(); c.stroke(); }
    ell(0, by - 6, 2.4, 2.4, OUT); ell(7, by - 6, 2.4, 2.4, OUT);
    for (let i = 0; i < 3; i++) { c.save(); c.translate(-6 + i * 5, top + 3); c.rotate(-0.4 + i * 0.35 + sp * 0.6); c.beginPath(); c.moveTo(-2.5, 0); c.lineTo(0, -9); c.lineTo(2.5, 0); c.fillStyle = '#e85d75'; c.fill(); c.stroke(); c.restore(); }
  } else if (u.cls === 'mender') {
    c.save(); c.translate(0, top + 3); c.rotate(sp * 0.5);
    c.beginPath(); c.moveTo(-10, 4); c.quadraticCurveTo(0, -18, 10, 4); c.closePath(); c.fillStyle = '#5f4bd1'; c.fill(); c.stroke();
    ell(0, -10, 3.5, 3.5, '#fff1a8', 1.8); c.restore();
  }
}
function drawShieldArm(u, p, by, shF, hand) {
  const C = CLASSES.shield;
  const swing = u.act === 'swing' && u.actT < 0.5;
  const up = p.shieldUp;
  const sx = lerp(hand.x + 6, 14, up), sy = lerp(hand.y - 4, by + 1, up);
  if (swing) { // short sword thrust
    const k = clamp((u.actT - 0.18) / 0.15, 0, 1) * (u.actT < 0.4 ? 1 : 0);
    line(6, by - 4, 22 + k * 12, by - 10 + k * 2, 3, OUT); line(10, by - 5, 22 + k * 12, by - 10 + k * 2, 2, GEAR_TINT[u.tier] === '#8a5a2b' ? '#e9ecef' : GEAR_TINT[u.tier]);
  }
  limb(shF.x, shF.y, sx - 3, sy, 3, C.color);
  const rx = 7 + up * 2.5, ry = 12 + up * 3.5;
  ell(sx, sy, rx, ry, ['#c8553d', '#9c6644', '#e9dcc6', '#ff7b00'][u.tier], 3);
  ell(sx, sy, rx * 0.55, ry * 0.58, '#ffe066', 2);
  ell(sx, sy, 1.8, 1.8, OUT);
  if (up > 0.5 && u.braceT < 0.3) { V.ctx.strokeStyle = 'rgba(76,201,240,.85)'; V.ctx.lineWidth = 3; V.ctx.beginPath(); V.ctx.arc(sx, sy, 18 + u.braceT * 40, -1, 1); V.ctx.stroke(); }
}
function spearAngle(a) { return a < 0.5 ? lerp(-1.25, -0.2, clamp((0.5 - a) / 3.1, 0, 1)) : lerp(-1.25, -0.35, clamp((a - 0.5) / 1, 0, 1)); }
function drawSpearHeld(u, p, by) {
  if (!p.hasWep || (u.act === 'throw' && u.actT >= 0.3 && u.actT < 1.4)) return;
  const c = V.ctx, sh = { x: 6, y: by - 1 }, hand = { x: sh.x + Math.sin(p.armF) * 11, y: sh.y + Math.cos(p.armF) * 11 };
  c.save(); c.translate(hand.x, hand.y); c.rotate(spearAngle(p.armF));
  spearShape(u.tier, u.fire);
  c.restore();
}
export function spearShape(tier, fire) {
  const c = V.ctx;
  if (fire) { ell(34, 0, 9, 5, 'rgba(255,159,28,.75)'); }
  line(-16, 0, 30, 0, 3, '#8a5a2b');
  c.fillStyle = tier ? GEAR_TINT[tier] : '#e9ecef'; c.strokeStyle = OUT; c.lineWidth = 1.5;
  c.beginPath(); c.moveTo(30, -4); c.lineTo(42, 0); c.lineTo(30, 4); c.closePath(); c.fill(); c.stroke();
}
function drawBow(u, p, by, hand, handB) {
  const c = V.ctx, bx = hand.x + 2, byy = hand.y;
  c.strokeStyle = OUT; c.lineWidth = 4.5; c.beginPath(); c.arc(bx - 9, byy, 15, -0.95, 0.95); c.stroke();
  c.strokeStyle = u.tier ? GEAR_TINT[u.tier] : '#8a5a2b'; c.lineWidth = 2.6; c.stroke();
  const ex = bx - 9 + Math.cos(0.95) * 15, pull = p.draw * 10;
  c.strokeStyle = '#fff7e8'; c.lineWidth = 1.2; c.beginPath(); c.moveTo(ex, byy - 11.5); c.lineTo(ex - 4 - pull, byy); c.lineTo(ex, byy + 11.5); c.stroke();
  if (p.draw > 0.1) { line(ex - 4 - pull, byy, ex + 14, byy, 1.8, '#8a5a2b'); }
}
function drawClub(u, p, hand) {
  const c = V.ctx;
  const off = 1.57 - Math.max(0, p.armF - 0.5) * 2.3, a = p.armF + off; // down-convention
  const dx = Math.sin(a), dy = Math.cos(a);
  const ex = hand.x + dx * 24, ey = hand.y + dy * 24;
  limb(hand.x, hand.y, ex, ey, 4, '#8a5a2b');
  ell(ex, ey, 7, 7, u.tier ? GEAR_TINT[u.tier] : '#a8662f', 2.5);
  if (u.tier >= 2) for (const k of [-1, 1]) { line(ex + dy * 6 * k, ey - dx * 6 * k, ex + dy * 10 * k, ey - dx * 10 * k, 2, OUT); }
  if (u.fire) ell(ex, ey, 10, 10, 'rgba(255,159,28,.5)');
}
function drawStaff(u, p, hand, s) {
  const a = p.armF + Math.PI * 0.85, dx = Math.sin(a), dy = Math.cos(a);
  const tx = hand.x + dx * 22, ty = hand.y + dy * 22, bx = hand.x - dx * 8, byy = hand.y - dy * 8;
  limb(bx, byy, tx, ty, 2.5, '#8a5a2b');
  const g = 0.3 + p.glow * 0.7 + s.pulse * 0.2;
  ell(tx, ty, 8 + p.glow * 6, 8 + p.glow * 6, hexA('#fff1a8', 0.25 * g));
  ell(tx, ty, 4, 4, u.tier ? GEAR_TINT[u.tier] : '#9b8cff', 2);
}
function drawFallen(u, x, G) {
  if (u.deadT > 1.2) return;
  const c = V.ctx, k = u.deadT;
  c.save(); c.globalAlpha = 1 - k / 1.2; c.translate(x - k * 60, G - 30 - k * 120 + k * k * 160); c.rotate(-k * 8);
  ell(0, 0, 9, 7, '#fff7e8', 2.5); ell(-2.5, -1, 2, 2, OUT); ell(3, -1, 2, 2, OUT);
  c.restore();
}

// ---------- the drum chief ----------
export function drawChief(dr, x, s) {
  const c = V.ctx, G = 362, by = G - 30 + (s.victory ? -Math.abs(Math.sin(s.t * 6)) * 10 : -s.pulse * 2);
  ell(x, G + 3, 20, 4, 'rgba(0,0,0,.25)');
  limb(x - 6, G - 10, x - 7, G + 2, 4, '#3a1838'); limb(x + 6, G - 10, x + 7, G + 2, 4, '#3a1838');
  const sq = 1 + s.pulse * 0.07;
  // cape
  c.fillStyle = '#7b2cbf'; c.strokeStyle = OUT; c.lineWidth = 2.5;
  c.beginPath(); c.moveTo(x - 8, by - 14); c.quadraticCurveTo(x - 30 - Math.sin(s.t * 3) * 4, by + 4, x - 20, by + 22); c.lineTo(x - 4, by + 16); c.closePath(); c.fill(); c.stroke();
  ell(x, by, 18 / sq, 22 * sq, '#ff4d6d', 3.5);
  ell(x + 3, by + 7, 10, 11, '#ffc2cc');
  c.save(); c.beginPath(); c.ellipse(x, by, 16, 20, 0, 0, Math.PI * 2); c.clip(); c.fillStyle = '#c9184a'; c.fillRect(x - 18, by - 15, 36, 10); c.restore();
  if (s.frenzy) { ell(x + 2, by - 9, 6, 6.5, hexA('#ffbe0b', 0.6)); ell(x + 11, by - 9, 6, 6.5, hexA('#ffbe0b', 0.6)); }
  ell(x + 2, by - 9, 5, 5.5, '#fff', 2); ell(x + 11, by - 9, 5, 5.5, '#fff', 2); ell(x + 4, by - 8.5, 2.4, 2.6, OUT); ell(x + 13, by - 8.5, 2.4, 2.6, OUT);
  ell(x + 8, by + 3, 4.5, 3 + (dr.hitT < 0.15 ? 3 : 0) + (s.victory ? 2 : 0), OUT);
  const sp = (dr.spr ? dr.spr.a : 0);
  ['#ffbe0b', '#3ddc97', '#4cc9f0', '#ff8c42', '#ffbe0b'].forEach((col, i) => { c.save(); c.translate(x, by - 20); c.rotate(-0.9 + i * 0.45 + Math.sin(s.t * 4 + i) * 0.05 + s.pulse * 0.1 + sp); ell(0, -13, 4, 13, col, 2); c.restore(); });
  const dx = x + 22, dy = G - 22, hit = dr.hitT < 0.12 ? 1 - dr.hitT / 0.12 : 0;
  c.fillStyle = '#9c4a1a'; c.strokeStyle = OUT; c.lineWidth = 3; c.beginPath(); c.moveTo(dx - 12, dy - 14); c.lineTo(dx + 12, dy - 14); c.lineTo(dx + 9, dy + 16); c.lineTo(dx - 9, dy + 16); c.closePath(); c.fill(); c.stroke();
  c.strokeStyle = '#ffe066'; c.lineWidth = 2; c.beginPath(); c.moveTo(dx - 11, dy - 4); c.lineTo(dx + 6, dy + 14); c.moveTo(dx + 11, dy - 4); c.lineTo(dx - 6, dy + 14); c.stroke();
  ell(dx, dy - 14, 12 + hit * 2, 4 + hit, hit ? DRUMS[dr.hitDrum].color : '#fff1d6', 2.5);
  const a1 = dr.arm ? hit : 0, a2 = dr.arm ? 0 : hit;
  limb(x + 10, by + 4, dx - 4, dy - 24 + a1 * 10, 2.5, '#ff4d6d'); limb(x + 12, by + 8, dx + 6, dy - 26 + a2 * 12, 2.5, '#ff4d6d');
  if (hit) { c.strokeStyle = DRUMS[dr.hitDrum].color; c.lineWidth = 3; c.globalAlpha = hit; c.beginPath(); c.arc(dx, dy - 14, 18 + (1 - hit) * 14, Math.PI * 1.1, Math.PI * 1.9); c.stroke(); c.globalAlpha = 1; }
}
