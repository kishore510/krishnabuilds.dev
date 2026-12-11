// The pieces: mallets (seen from above, squashing when they strike), the
// puck with its spinning stripe, and the rivals, leaning on the far end of
// their table: a small rig (bob, blink, eyes on the puck, a mouth and brows
// per mood, arms that go up for a goal and hands that grip the rail).
import { V, OUT, ell, line, roundRect, mix } from './gfx.js';
import { MALLET, PUCK } from './data.js';

export function mallet(x, y, col, sq, glowA) {
  const c = V.ctx, r = MALLET.r * (1 + (sq || 0) * 0.12);
  ell(x + 2, y + 4, r, r, 'rgba(0,0,0,0.28)');
  if (glowA) { c.globalAlpha = glowA; ell(x, y, r + 7, r + 7, col); c.globalAlpha = 1; }
  ell(x, y, r, r, mix(col, '#000000', 0.25), 3);
  ell(x, y - 1.5, r * 0.86, r * 0.86, col);
  // the rim's shine
  c.beginPath(); c.arc(x, y - 1.5, r * 0.7, Math.PI * 1.1, Math.PI * 1.65); c.lineWidth = 3; c.strokeStyle = 'rgba(255,255,255,0.55)'; c.lineCap = 'round'; c.stroke();
  // the handle
  ell(x, y - 3, r * 0.46, r * 0.46, mix(col, '#000000', 0.35), 2.5);
  ell(x - 2, y - 6, r * 0.34, r * 0.34, mix(col, '#ffffff', 0.35));
  ell(x - 5, y - 9, r * 0.11, r * 0.09, 'rgba(255,255,255,0.85)');
}

export function puck(p, ang, hot, curl) {
  const c = V.ctx, r = PUCK.r;
  ell(p.x + 2, p.y + 3, r, r, 'rgba(0,0,0,0.3)');
  ell(p.x, p.y, r, r, '#1f1b2e', 2.5);
  c.save(); c.translate(p.x, p.y); c.rotate(ang);
  // a stripe across, so you can see it spin
  c.beginPath(); c.arc(0, 0, r - 3.5, 0, Math.PI * 2); c.clip();
  c.fillStyle = curl ? '#c77dff' : hot ? '#ff9f1c' : '#ffd166';
  c.fillRect(-r, -2.6, r * 2, 5.2);
  c.fillStyle = 'rgba(255,255,255,0.8)'; c.fillRect(-r, -0.8, r * 2, 1.6);
  c.restore();
  c.beginPath(); c.arc(p.x, p.y, r - 2, Math.PI * 1.15, Math.PI * 1.6); c.lineWidth = 2; c.strokeStyle = 'rgba(255,255,255,0.45)'; c.lineCap = 'round'; c.stroke();
}

// ---------- the rivals ----------
// `s` scale, (x, y) the middle of the rail they lean on. `m` mood: idle,
// focus, worry, cheer, sad. `lx` -1..1 where they look. `t` the clock.
export function rival(look, x, y, s, mood, lx, blink, t, bob) {
  const c = V.ctx;
  c.save(); c.translate(x, y); c.scale(s, s);
  const up = mood === 'cheer', sad = mood === 'sad';
  const by = (bob || 0) * 2 + (sad ? 6 : 0) + (up ? -6 : 0) + (mood === 'focus' ? 3 : 0);
  const sh = look.shirt, sh2 = look.shirt2, sk = look.skin;
  // body
  c.beginPath(); c.moveTo(-52, 6); c.quadraticCurveTo(-50, -44 + by, -20, -50 + by); c.lineTo(20, -50 + by); c.quadraticCurveTo(50, -44 + by, 52, 6); c.closePath();
  c.fillStyle = sh; c.fill(); c.lineWidth = 3.5; c.strokeStyle = OUT; c.stroke();
  c.beginPath(); c.moveTo(-14, -50 + by); c.lineTo(0, -34 + by); c.lineTo(14, -50 + by); c.fillStyle = sh2; c.fill(); c.lineWidth = 2.5; c.stroke();
  if (look.stars) for (let i = 0; i < 3; i++) { c.fillStyle = '#ff5d8f'; c.fillRect(-40 + i * 32, -22 + by + (i % 2) * 8, 9, 9); }
  // arms: up for a goal, else hands on the rail
  if (up) {
    const w = Math.sin(t * 14) * 6;
    line(-40, -36 + by, -58 + w, -98 + by, 13, OUT); line(-40, -36 + by, -58 + w, -98 + by, 8, sh);
    line(40, -36 + by, 58 - w, -98 + by, 13, OUT); line(40, -36 + by, 58 - w, -98 + by, 8, sh);
    ell(-58 + w, -102 + by, 8, 8, sk, 2.5); ell(58 - w, -102 + by, 8, 8, sk, 2.5);
  } else {
    const spread = mood === 'focus' ? 6 : 0;
    line(-42, -34 + by, -46 - spread, 0, 13, OUT); line(-42, -34 + by, -46 - spread, 0, 8, sh);
    line(42, -34 + by, 46 + spread, 0, 13, OUT); line(42, -34 + by, 46 + spread, 0, 8, sh);
  }
  // head
  const hy = -78 + by, tilt = sad ? 0.12 : 0;
  c.save(); c.translate(0, hy); c.rotate(tilt);
  ell(0, 26, 10, 9, sk, 3); // neck
  if (look.hairStyle === 'pony') { c.save(); c.rotate(Math.sin(t * 3) * 0.15); ell(24, 4, 9, 22, look.hair, 3); c.restore(); }
  if (look.hairStyle === 'curls') for (let i = 0; i < 9; i++) { const a = Math.PI * (0.95 + i * 0.14); ell(Math.cos(a) * 27, Math.sin(a) * 25 + 2, 11, 11, look.hair, 2.5); }
  if (look.hairStyle === 'bob') { c.beginPath(); c.ellipse(0, 0, 31, 31, 0, Math.PI * 0.95, Math.PI * 2.05); c.lineTo(31, 16); c.lineTo(-31, 16); c.closePath(); c.fillStyle = look.hair; c.fill(); c.lineWidth = 3; c.strokeStyle = OUT; c.stroke(); }
  ell(0, 2, 26, 28, sk, 3);
  // ears
  ell(-26, 4, 5, 7, sk, 2.5); ell(26, 4, 5, 7, sk, 2.5);
  // hair on top
  if (look.hairStyle === 'bob') { c.beginPath(); c.ellipse(0, -6, 27, 22, 0, Math.PI, Math.PI * 2); c.quadraticCurveTo(10, -6, -27, -4); c.fillStyle = look.hair; c.fill(); }
  if (look.hairStyle === 'pony') { c.beginPath(); c.ellipse(0, -8, 26, 20, 0, Math.PI, Math.PI * 2); c.lineTo(-26, -4); c.fillStyle = look.hair; c.fill(); c.lineWidth = 2.5; c.strokeStyle = OUT; c.stroke(); }
  if (look.hairStyle === 'curls') for (let i = 0; i < 6; i++) ell(-20 + i * 8, -22 + Math.abs(i - 2.5) * 2.5, 8, 8, look.hair, 2);
  if (look.hairStyle === 'quiff') { c.beginPath(); c.moveTo(-24, -10); c.quadraticCurveTo(-22, -40, 6, -38); c.quadraticCurveTo(30, -36, 22, -16); c.quadraticCurveTo(4, -24, -24, -10); c.fillStyle = look.hair; c.fill(); c.lineWidth = 3; c.strokeStyle = OUT; c.stroke(); }
  if (look.band) { roundRect(-27, -14, 54, 8, 4); c.fillStyle = look.band; c.fill(); c.lineWidth = 2.5; c.strokeStyle = OUT; c.stroke(); }
  if (look.visor) { c.beginPath(); c.ellipse(0, -12, 30, 7, 0, Math.PI, Math.PI * 2); c.fillStyle = look.visor; c.fill(); c.lineWidth = 2.5; c.strokeStyle = OUT; c.stroke(); roundRect(-26, -15, 52, 6, 3); c.fill(); c.stroke(); }
  // face: brows, eyes on the puck, a blink
  const ex = (lx || 0) * 3.5, ey = mood === 'worry' ? -1 : 1;
  const browA = mood === 'focus' ? 0.35 : mood === 'worry' ? -0.35 : sad ? -0.25 : 0;
  for (const sd of [-1, 1]) {
    const x0 = sd * 10;
    c.save(); c.translate(x0, -6 - (up ? 3 : 0)); c.rotate(browA * sd); line(-6, 0, 6, 0, 3, OUT); c.restore();
    if (blink) line(x0 - 5, 4, x0 + 5, 4, 2.5, OUT);
    else { ell(x0, 4, 6, mood === 'worry' ? 7.5 : 6.5, '#ffffff', 2); ell(x0 + ex, 4 + ey, 3, 3.4, OUT); ell(x0 + ex + 1, 3 + ey, 1, 1, '#ffffff'); }
  }
  if (look.glasses) { c.lineWidth = 2.5; c.strokeStyle = OUT; c.beginPath(); c.arc(-10, 4, 8.5, 0, Math.PI * 2); c.moveTo(18.5, 4); c.arc(10, 4, 8.5, 0, Math.PI * 2); c.moveTo(-1.5, 3); c.lineTo(1.5, 3); c.stroke(); }
  if (look.stars) { c.fillStyle = '#ff5d8f'; c.save(); c.translate(-17, 14); c.rotate(0.4); c.fillRect(-3, -3, 6, 6); c.restore(); }
  // mouth
  c.lineWidth = 3; c.strokeStyle = OUT; c.lineCap = 'round';
  if (look.tache) { c.beginPath(); c.ellipse(-6, 14, 7, 3.5, -0.2, 0, Math.PI * 2); c.ellipse(6, 14, 7, 3.5, 0.2, 0, Math.PI * 2); c.fillStyle = look.hair; c.fill(); c.lineWidth = 2; c.stroke(); }
  const my = look.tache ? 19 : 16;
  if (up) { c.beginPath(); c.ellipse(0, my, 9, 7, 0, 0, Math.PI); c.fillStyle = '#7a1f2b'; c.fill(); c.stroke(); }
  else if (mood === 'worry') ell(0, my + 1, 4, 5, '#7a1f2b', 2.5);
  else if (sad) { c.beginPath(); c.arc(0, my + 6, 7, Math.PI * 1.15, Math.PI * 1.85); c.stroke(); }
  else if (mood === 'focus') line(-6, my, 6, my, 3, OUT);
  else { c.beginPath(); c.arc(0, my - 4, 8, Math.PI * 0.2, Math.PI * 0.8); c.stroke(); }
  // cheeks
  c.globalAlpha = 0.3; ell(-16, 12, 5, 3, '#ff6b8b'); ell(16, 12, 5, 3, '#ff6b8b'); c.globalAlpha = 1;
  c.restore();
  // hands grip the rail
  if (!up) { const spread = mood === 'focus' ? 6 : 0; ell(-46 - spread, 2, 9, 7, sk, 2.5); ell(46 + spread, 2, 9, 7, sk, 2.5); }
  c.restore();
}

// a round portrait for the DOM screens, cached as a data URL
const portraits = {};
export function portrait(R, mood) {
  const key = R.id + (mood || '');
  if (portraits[key]) return portraits[key];
  if (typeof document === 'undefined') return '';
  const cv = document.createElement('canvas'), k = 2, sz = 64;
  cv.width = cv.height = sz * k;
  const prev = V.ctx; V.ctx = cv.getContext('2d'); V.ctx.scale(k, k);
  V.ctx.save(); V.ctx.beginPath(); V.ctx.arc(32, 32, 31, 0, Math.PI * 2); V.ctx.fillStyle = mix(R.look.shirt, '#ffffff', 0.55); V.ctx.fill(); V.ctx.clip();
  rival(R.look, 32, 104, 0.9, mood || 'idle', 0, false, 0, 0);
  V.ctx.restore();
  V.ctx.beginPath(); V.ctx.arc(32, 32, 30, 0, Math.PI * 2); V.ctx.lineWidth = 3; V.ctx.strokeStyle = OUT; V.ctx.stroke();
  V.ctx = prev;
  return (portraits[key] = cv.toDataURL());
}
