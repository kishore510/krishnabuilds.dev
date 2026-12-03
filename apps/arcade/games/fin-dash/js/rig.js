// The fish's pose rig: a swimming base loop (tail wag, fin flutter, a body
// that tilts with its speed) blended with one-shot actions (swim kick, hurt,
// cheer), springs on the tail, dorsal fin and body squash, blinking, and eye
// and mouth expressions. drawFish paints any of the fish in data.js.
import { V, OUT, ell, line, hexA, mix, clamp } from './gfx.js';

export function makeRig() {
  return { t: 0, rot: 0, rotV: 0, sq: 0, sqV: 0, tail: 0, tailV: 0, dorsal: 0, dorsalV: 0, wag: 0, kick: 0, blink: 0, nextBlink: 2, act: null, actT: 0, look: 0 };
}
// spring toward a target
function spring(rig, k, v, target, stiff, damp, dt) { const a = (target - rig[k]) * stiff - rig[v] * damp; rig[v] += a * dt; rig[k] += rig[v] * dt; }
export function rigAct(rig, name, power) {
  if (name === 'swim') { rig.sqV += 7 * (power || 1); rig.tailV += 26; rig.kick = 1; }
  else { rig.act = name; rig.actT = 0; if (name === 'hurt') { rig.sqV -= 9; rig.rotV += 14; } if (name === 'cheer') rig.sqV += 6; }
}
export function rigUpdate(rig, dt, o) {
  rig.t += dt;
  if (rig.act) { rig.actT += dt; if (rig.actT > ({ hurt: 0.7, cheer: 99, sad: 99 }[rig.act] || 0.6)) rig.act = null; }
  const mode = o.mode || 'swim';
  let target = mode === 'idle' ? Math.sin(rig.t * 1.4) * 0.08 : clamp((o.vy || 0) / 620, -0.5, 0.62);
  if (rig.act === 'cheer') target = -0.25 + Math.sin(rig.actT * 5) * 0.15;
  if (mode === 'sad') target = 2.8; // belly up
  spring(rig, 'rot', 'rotV', target, 90, 12, dt);
  spring(rig, 'sq', 'sqV', 0, 260, 11, dt);
  // the tail swings on its own spring, driven by a steady wag that speeds up after a kick
  rig.kick = Math.max(0, rig.kick - dt * 2.2);
  rig.wag += dt * (7 + rig.kick * 14 + (o.speed ? o.speed / 120 : 0));
  spring(rig, 'tail', 'tailV', Math.sin(rig.wag) * (0.32 + rig.kick * 0.25), 160, 9, dt);
  spring(rig, 'dorsal', 'dorsalV', -rig.rotV * 0.02 - rig.sq * 0.6, 120, 8, dt);
  rig.nextBlink -= dt;
  if (rig.nextBlink <= 0) { rig.blink = 0.13; rig.nextBlink = 1.8 + Math.random() * 2.6; }
  rig.blink = Math.max(0, rig.blink - dt);
  rig.look += ((o.look || 0) - rig.look) * Math.min(1, dt * 8);
}

// opts: { mode, nervous (0..1), flow (0..3), dark, scale }
export function drawFish(rig, x, y, opts, f, alpha) {
  const c = V.ctx, s = (opts.scale || 1);
  const L = 24 * f.len, Hh = 16.5 * f.ht;
  const sx = 1 + rig.sq * 0.18, sy = 1 - rig.sq * 0.14;
  c.save(); c.globalAlpha = alpha == null ? 1 : alpha;
  c.translate(x, y); c.rotate(rig.rot); c.scale(s * sx, s * sy);
  const hurt = rig.act === 'hurt', cheer = rig.act === 'cheer' || opts.mode === 'cheer';
  const glow = f.pat === 'glow' && opts.dark;
  if (glow) ell(0, 0, L * 2, Hh * 2.2, hexA(f.patCol, 0.12));
  // tail
  c.save(); c.translate(-L * 0.86, 0); c.rotate(rig.tail);
  c.beginPath();
  if (f.fins === 'spike') { c.moveTo(4, 0); c.lineTo(-18, -16); c.lineTo(-11, 0); c.lineTo(-18, 16); c.closePath(); }
  else if (f.fins === 'flow') {
    const w = Math.sin(rig.wag - 1.2) * 5;
    c.moveTo(4, -3); c.bezierCurveTo(-12, -18 + w, -30, -22 + w * 1.6, -36, -10 + w * 2); c.quadraticCurveTo(-24, 0 + w, -36, 12 + w * 2);
    c.bezierCurveTo(-30, 22 + w * 1.6, -12, 18 + w, 4, 3); c.closePath();
  } else { c.moveTo(4, -2); c.quadraticCurveTo(-10, -20, -20, -15); c.quadraticCurveTo(-14, 0, -20, 15); c.quadraticCurveTo(-10, 20, 4, 2); c.closePath(); }
  c.fillStyle = f.fin; c.fill(); c.lineWidth = 2.6; c.lineJoin = 'round'; c.strokeStyle = OUT; c.stroke();
  c.strokeStyle = hexA('#ffffff', 0.35); c.lineWidth = 1.4;
  for (const a of [-0.5, 0, 0.5]) { c.beginPath(); c.moveTo(0, 0); c.lineTo(-14, a * 22); c.stroke(); }
  c.restore();
  // dorsal fin (springs back when the fish kicks)
  c.save(); c.translate(-L * 0.1, -Hh * 0.82); c.rotate(rig.dorsal - 0.1);
  c.beginPath();
  if (f.fins === 'spike') { c.moveTo(-L * 0.5, 4); c.lineTo(-L * 0.25, -13); c.lineTo(-L * 0.05, 0); c.lineTo(L * 0.1, -10); c.lineTo(L * 0.4, 5); }
  else { c.moveTo(-L * 0.55, 5); c.quadraticCurveTo(-L * 0.35, -16 - (f.fins === 'flow' ? 6 : 0), L * 0.05, -11); c.quadraticCurveTo(L * 0.3, -6, L * 0.42, 5); }
  c.closePath(); c.fillStyle = f.crown ? '#ffd23f' : f.fin; c.fill(); c.lineWidth = 2.6; c.strokeStyle = OUT; c.stroke();
  if (f.crown) for (let i = 0; i < 3; i++) ell(-L * 0.3 + i * L * 0.22, -9 + Math.abs(i - 1) * 3, 2.3, 2.3, ['#ff4d6d', '#4cc9f0', '#3ddc97'][i], 1.2);
  c.restore();
  // belly fin
  c.beginPath(); c.moveTo(-L * 0.3, Hh * 0.7); c.quadraticCurveTo(-L * 0.18, Hh * 1.35 + rig.tail * 6, L * 0.06, Hh * 0.8); c.closePath();
  c.fillStyle = f.fin; c.fill(); c.lineWidth = 2.2; c.strokeStyle = OUT; c.stroke();
  // body
  c.beginPath(); c.ellipse(0, 0, L, Hh, 0, 0, Math.PI * 2);
  c.fillStyle = f.body; c.fill();
  c.save(); c.clip();
  ell(L * 0.08, Hh * 0.72, L * 0.95, Hh * 0.62, f.belly);
  if (f.pat === 'stripes') { c.fillStyle = f.patCol; for (const px of [-L * 0.35, L * 0.12]) { c.beginPath(); c.ellipse(px, 0, L * 0.11, Hh * 1.2, 0.15, 0, Math.PI * 2); c.fill(); } }
  else if (f.pat === 'spots' || f.pat === 'glow') { const C = f.pat === 'glow' ? f.patCol : f.patCol; for (const [px, py, r] of [[-L * 0.45, -Hh * 0.3, 3.4], [-L * 0.1, -Hh * 0.45, 2.6], [-L * 0.25, Hh * 0.1, 2.2], [L * 0.12, -Hh * 0.05, 1.8], [-L * 0.62, Hh * 0.05, 2]]) { if (glow) ell(px, py, r * 2.4, r * 2.4, hexA(C, 0.35)); ell(px, py, r, r, C); } }
  else if (f.pat === 'scales') { c.strokeStyle = hexA(f.patCol, 0.8); c.lineWidth = 1.5; for (let row = -1; row <= 1; row++) for (let k = 0; k < 4; k++) { c.beginPath(); c.arc(-L * 0.6 + k * L * 0.28 + (row & 1) * L * 0.14, row * Hh * 0.42, 4.5, -Math.PI * 0.1, Math.PI * 1.1, true); c.stroke(); } }
  ell(-L * 0.15, -Hh * 0.5, L * 0.5, Hh * 0.22, hexA('#ffffff', 0.32)); // sheen
  c.restore();
  c.beginPath(); c.ellipse(0, 0, L, Hh, 0, 0, Math.PI * 2); c.lineWidth = 2.8; c.strokeStyle = OUT; c.stroke();
  // gill
  c.beginPath(); c.arc(L * 0.42, 0, Hh * 0.62, Math.PI * 0.62, Math.PI * 1.38); c.lineWidth = 2; c.strokeStyle = hexA(OUT, 0.55); c.stroke();
  // side fin, fluttering
  const fl = Math.sin(rig.wag * 1.6) * 0.5 + 0.2;
  c.save(); c.translate(L * 0.05, Hh * 0.2); c.rotate(0.6 + fl);
  c.beginPath(); c.moveTo(0, 0); c.quadraticCurveTo(-6, 10, -15, 8); c.quadraticCurveTo(-9, 2, 0, 0); c.closePath();
  c.fillStyle = mix(f.fin, '#ffffff', 0.25); c.fill(); c.lineWidth = 2; c.strokeStyle = OUT; c.stroke();
  c.restore();
  // lure
  if (f.lure) {
    const lx = L * 0.95 + Math.sin(rig.t * 3) * 3, ly = -Hh * 1.7;
    c.beginPath(); c.moveTo(L * 0.4, -Hh * 0.85); c.quadraticCurveTo(L * 0.8, -Hh * 2.1, lx, ly); c.lineWidth = 2; c.strokeStyle = OUT; c.stroke();
    ell(lx, ly, 9, 9, hexA(f.patCol, 0.3 + 0.2 * Math.sin(rig.t * 5))); ell(lx, ly, 4, 4, '#e8ffff', 1.6);
  }
  // eye
  const ex = L * 0.5, ey = -Hh * 0.18, er = 7.2 * Math.min(1.15, f.ht);
  const wide = opts.nervous > 0.5 && !hurt;
  if (hurt) { line(ex - 4, ey - 4, ex + 4, ey + 4, 2.6); line(ex - 4, ey + 4, ex + 4, ey - 4, 2.6); }
  else if (cheer) { c.beginPath(); c.arc(ex, ey + 2, er * 0.7, Math.PI * 1.15, Math.PI * 1.85); c.lineWidth = 2.8; c.strokeStyle = OUT; c.stroke(); }
  else if (rig.blink > 0) line(ex - er * 0.8, ey, ex + er * 0.8, ey, 2.6);
  else {
    ell(ex, ey, er * (wide ? 1.12 : 1), er * (wide ? 1.12 : 1), '#ffffff', 2.2);
    const pr = wide ? er * 0.36 : er * 0.55, px = ex + 1.8 + Math.cos(rig.look) * 1.2, py = ey + Math.sin(rig.look) * 2.2;
    ell(px, py, pr, pr, OUT); ell(px - pr * 0.4, py - pr * 0.45, pr * 0.38, pr * 0.38, '#ffffff');
    if ((opts.flow || 0) >= 3) line(ex - er, ey - er - 2, ex + er * 0.8, ey - er + 1, 2.6); // a determined brow
  }
  // mouth
  const mx = L * 0.92, my = Hh * 0.22;
  c.lineWidth = 2.2; c.strokeStyle = OUT; c.beginPath();
  if (hurt) { c.moveTo(mx - 6, my + 2); c.quadraticCurveTo(mx - 3, my - 2, mx, my + 2); }
  else if (wide || rig.kick > 0.7) ell(mx - 2, my, 2.6, 3.2, '#7a1f3d', 1.8);
  else { c.moveTo(mx - 7, my - 1); c.quadraticCurveTo(mx - 3, my + (cheer ? 5 : 3), mx, my - 1); }
  c.stroke();
  c.restore();
}

// a small portrait for the shop
export function drawFishPreview(cv, f) {
  const prev = V.ctx; V.ctx = cv.getContext('2d');
  V.ctx.clearRect(0, 0, cv.width, cv.height);
  V.ctx.setTransform(cv.width / 100, 0, 0, cv.width / 100, 0, 0);
  const rig = makeRig(); rig.wag = 1; rig.tail = 0.15;
  drawFish(rig, 52, 50, { mode: 'idle', dark: f.pat === 'glow' }, f, 1);
  V.ctx = prev;
}
