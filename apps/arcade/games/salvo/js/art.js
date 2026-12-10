// Drawings: the five ships seen from above, the five admirals' faces with
// their moods, the order badges, flags and the marks left on the water.
import { V, OUT, ell, line, poly, roundRect, label, text, hexA, mix } from './gfx.js';

// ---------- ships ----------
// Paint sets: your fleet, and one per admiral (their colour on the hull).
export const PAINT = {
  you: { hull: '#f4f1e8', trim: '#e63946', deck: '#d9a066', house: '#ffffff', funnel: '#e63946', sail: '#fffdf5' },
};
export function admiralPaint(a) { return { hull: mix(a.color, '#2a2030', 0.25), trim: '#ffd166', deck: '#c98f5a', house: mix(a.color, '#ffffff', 0.55), funnel: '#2a2030', sail: mix(a.color, '#ffffff', 0.8) }; }

function hullPath(L, w) {
  const c = V.ctx, h = w / 2;
  c.beginPath();
  c.moveTo(h * 0.9, -h);
  c.lineTo(L - w * 1.25, -h);
  c.quadraticCurveTo(L - w * 0.35, -h * 0.95, L - 1, 0);
  c.quadraticCurveTo(L - w * 0.35, h * 0.95, L - w * 1.25, h);
  c.lineTo(h * 0.9, h);
  c.quadraticCurveTo(0, h, 0, 0);
  c.quadraticCurveTo(0, -h, h * 0.9, -h);
  c.closePath();
}
// Draw a ship whose first cell's top-left is (x, y) on a grid of `cell` px.
// dir 0 runs right (bow on the right), dir 1 runs down (bow at the bottom).
// o: { t, bob, wreck (0-1 sinking), alpha, ghost, bad }
export function drawShip(kind, len, x, y, dir, cell, paint, o) {
  o = o || {};
  const c = V.ctx, L = len * cell, w = cell * (kind === 'skiff' ? 0.56 : 0.66), lw = Math.max(1.4, cell * 0.075);
  c.save();
  if (dir) { c.translate(x + cell, y); c.rotate(Math.PI / 2); } else c.translate(x, y);
  c.translate(cell * 0.1, cell / 2);
  const Lh = L - cell * 0.2;
  const wr = o.wreck || 0;
  if (wr) { c.translate(Lh / 2, 0); c.rotate(wr * 0.06); c.translate(-Lh / 2, 0); }
  if (o.bob) c.translate(0, Math.sin(o.t * 2.2 + x * 0.05 + y * 0.03) * cell * 0.03);
  c.globalAlpha = (o.alpha == null ? 1 : o.alpha) * (1 - wr * 0.35);
  if (o.ghost) {
    hullPath(Lh, w); c.fillStyle = o.bad ? 'rgba(255,80,80,.45)' : 'rgba(140,255,170,.4)'; c.fill();
    c.lineWidth = lw * 1.2; c.strokeStyle = o.bad ? '#ff4d4d' : '#7ae582'; c.setLineDash([4, 3]); c.stroke(); c.setLineDash([]); c.restore(); return;
  }
  // wake
  if (!wr && cell > 14) { c.globalAlpha *= 0.5; ell(-cell * 0.05, 0, cell * 0.18, w * 0.55, 'rgba(255,255,255,.55)'); c.globalAlpha = (o.alpha == null ? 1 : o.alpha); }
  const P = wr ? { hull: mix(paint.hull, '#1a1420', 0.55), trim: mix(paint.trim, '#1a1420', 0.5), deck: mix(paint.deck, '#1a1420', 0.55), house: mix(paint.house, '#1a1420', 0.5), funnel: '#1a1420', sail: mix(paint.sail, '#1a1420', 0.5) } : paint;
  // hull and deck
  hullPath(Lh, w); c.fillStyle = P.hull; c.fill(); c.lineWidth = lw; c.strokeStyle = OUT; c.stroke();
  c.save(); hullPath(Lh, w * 0.66); c.clip(); c.fillStyle = P.deck; c.fillRect(0, -w, Lh, w * 2);
  c.strokeStyle = 'rgba(80,40,20,.25)'; c.lineWidth = 0.8;
  for (let i = cell * 0.35; i < Lh; i += cell * 0.32) { c.beginPath(); c.moveTo(i, -w); c.lineTo(i, w); c.stroke(); }
  c.restore();
  // trim stripe along the gunwale
  c.save(); hullPath(Lh, w); c.clip(); c.lineWidth = cell * 0.08; c.strokeStyle = P.trim; hullPath(Lh, w * 0.86); c.stroke(); c.restore();
  const cx = (f) => Lh * f;
  if (kind === 'flag') {
    roundRect(cx(0.3), -w * 0.26, cx(0.3), w * 0.52, 3); c.fillStyle = P.house; c.fill(); c.lineWidth = lw * 0.8; c.strokeStyle = OUT; c.stroke();
    for (const f of [0.38, 0.52]) { ell(cx(f), 0, cell * 0.14, cell * 0.14, P.funnel, lw * 0.8); ell(cx(f), 0, cell * 0.07, cell * 0.07, '#1a1420'); }
    roundRect(cx(0.64), -w * 0.18, cell * 0.38, w * 0.36, 2); c.fillStyle = P.trim; c.fill(); c.stroke();
    // a little flag at the stern
    line(cx(0.1), 0, cx(0.1), -w * 0.1, lw * 0.6);
    poly([[cx(0.1), -w * 0.1], [cx(0.1) - cell * 0.26, -w * 0.28 + Math.sin((o.t || 0) * 6) * 2], [cx(0.1), -w * 0.42]], P.trim, lw * 0.6);
    ell(cx(0.82), 0, cell * 0.1, cell * 0.1, '#555', lw * 0.6);
  } else if (kind === 'frigate') {
    for (const f of [0.3, 0.55, 0.78]) {
      const bil = Math.sin((o.t || 0) * 1.8 + f * 9) * 1;
      roundRect(cx(f) - cell * 0.09 + bil, -w * 0.78, cell * 0.2, w * 1.56, cell * 0.08); c.fillStyle = P.sail; c.fill(); c.lineWidth = lw * 0.8; c.strokeStyle = OUT; c.stroke();
      ell(cx(f), 0, cell * 0.06, cell * 0.06, '#6b3a20');
    }
    roundRect(cx(0.06), -w * 0.2, cell * 0.3, w * 0.4, 2); c.fillStyle = P.house; c.fill(); c.stroke();
  } else if (kind === 'ketch') {
    for (const f of [0.28, 0.62]) {
      const sw = Math.sin((o.t || 0) * 1.5 + f * 7) * 0.08;
      c.save(); c.translate(cx(f), 0); c.rotate(-0.25 + sw);
      poly([[0, 0], [-cell * 0.85, -w * 0.15], [-cell * 0.75, w * 0.32]], P.sail, lw * 0.8);
      c.restore(); ell(cx(f), 0, cell * 0.07, cell * 0.07, '#6b3a20', lw * 0.5);
    }
  } else if (kind === 'gunboat') {
    roundRect(cx(0.12), -w * 0.22, cx(0.28), w * 0.44, 3); c.fillStyle = P.house; c.fill(); c.lineWidth = lw * 0.8; c.strokeStyle = OUT; c.stroke();
    line(cx(0.62), 0, cx(0.62) + cell * 0.55, 0, cell * 0.12, OUT); line(cx(0.62), 0, cx(0.62) + cell * 0.52, 0, cell * 0.06, '#777');
    ell(cx(0.62), 0, cell * 0.24, cell * 0.24, P.trim, lw * 0.8); ell(cx(0.62) - cell * 0.05, -cell * 0.06, cell * 0.08, cell * 0.06, 'rgba(255,255,255,.5)');
  } else if (kind === 'skiff') {
    roundRect(-cell * 0.08, -w * 0.18, cell * 0.16, w * 0.36, 2); c.fillStyle = '#444'; c.fill();
    ell(cx(0.45), 0, cell * 0.13, cell * 0.13, P.trim, lw * 0.7); ell(cx(0.45), 0, cell * 0.06, cell * 0.06, '#2a2030');
    line(cx(0.75), -w * 0.4, cx(0.75), w * 0.4, lw, '#8a5a30');
  }
  c.restore();
}

// ---------- order badges ----------
export function drawOrderIcon(id, x, y, s, col, dir) {
  const c = V.ctx; col = col || OUT;
  c.save(); c.translate(x, y);
  const shell = (sx, sy, r) => { c.save(); c.translate(sx, sy); c.rotate(-0.6); roundRect(-r * 0.45, -r, r * 0.9, r * 2, r * 0.45); c.fillStyle = col; c.fill(); c.restore(); };
  if (id === 'shell') shell(0, 0, s * 0.45);
  else if (id === 'twin') { shell(-s * 0.25, s * 0.08, s * 0.36); shell(s * 0.25, -s * 0.08, s * 0.36); }
  else if (id === 'broadside') { c.rotate(dir ? Math.PI / 2 : 0); for (const i of [-1, 0, 1]) ell(i * s * 0.36, 0, s * 0.15, s * 0.15, col); line(-s * 0.55, s * 0.32, s * 0.55, s * 0.32, s * 0.07, col); }
  else if (id === 'mortar') { for (const [i, j] of [[0, 0], [-1, 0], [1, 0], [0, -1], [0, 1]]) ell(i * s * 0.32, j * s * 0.32, s * 0.13, s * 0.13, col); }
  else if (id === 'sonar') {
    ell(0, s * 0.15, s * 0.1, s * 0.1, col);
    c.strokeStyle = col; c.lineWidth = s * 0.09; c.lineCap = 'round';
    for (const r of [0.28, 0.48, 0.68]) { c.beginPath(); c.arc(0, s * 0.15, s * r, -Math.PI * 0.82, -Math.PI * 0.18); c.stroke(); }
  } else if (id === 'torpedo') {
    c.rotate(dir ? -Math.PI / 2 : 0);
    roundRect(-s * 0.55, -s * 0.14, s * 1.0, s * 0.28, s * 0.14); c.fillStyle = col; c.fill();
    poly([[-s * 0.55, 0], [-s * 0.72, -s * 0.2], [-s * 0.72, s * 0.2]], col);
    line(-s * 0.2, s * 0.32, s * 0.4, s * 0.32, s * 0.06, col);
    poly([[s * 0.55, s * 0.32], [s * 0.38, s * 0.22], [s * 0.38, s * 0.42]], col);
  }
  c.restore();
}

// ---------- marks on the water ----------
export function drawMiss(x, y, cell, t, age) {
  const s = Math.min(1, age * 4), r = cell * (0.17 + 0.05 * Math.sin(t * 2 + x));
  V.ctx.globalAlpha = 0.9 * s;
  V.ctx.lineWidth = Math.max(1.2, cell * 0.07); V.ctx.strokeStyle = 'rgba(255,255,255,.9)';
  V.ctx.beginPath(); V.ctx.arc(x, y, r, 0, Math.PI * 2); V.ctx.stroke();
  ell(x, y, cell * 0.07, cell * 0.07, 'rgba(255,255,255,.95)');
  V.ctx.globalAlpha = 1;
}
export function drawClear(x, y, cell) { ell(x, y, cell * 0.06, cell * 0.06, 'rgba(255,255,255,.45)'); }
// a hit that's still afloat: a scorch and flames that flicker
export function drawFire(x, y, cell, t, seed, calm) {
  const c = V.ctx;
  ell(x, y, cell * 0.3, cell * 0.26, 'rgba(40,20,10,.55)');
  const f = calm ? 0 : Math.sin(t * 17 + seed * 3) * 0.12 + Math.sin(t * 9.3 + seed) * 0.08;
  for (const [col, k] of [['#ff6b35', 1], ['#ffd166', 0.62], ['#fff6d0', 0.3]]) {
    const h = cell * 0.42 * k * (1 + f), w = cell * 0.24 * k;
    c.beginPath(); c.moveTo(x - w, y + w * 0.4); c.quadraticCurveTo(x - w * 0.9, y - h * 0.5, x + f * cell * 0.2, y - h); c.quadraticCurveTo(x + w * 0.9, y - h * 0.5, x + w, y + w * 0.4); c.quadraticCurveTo(x, y + w * 0.9, x - w, y + w * 0.4);
    c.fillStyle = col; c.fill();
  }
}
export function drawSonarBadge(x, y, cell, n, fresh) {
  const r = cell * 0.36 * (1 + Math.max(0, fresh) * 0.4);
  ell(x, y, r, r, n ? '#ffd166' : 'rgba(189,224,254,.85)', 2);
  text(String(n), x, y + 1, cell * 0.44, OUT, 'center', 900);
}

// ---------- admirals ----------
// mood: 'calm' | 'smug' | 'cross' | 'worried' | 'shock'; talk 0-1 opens the mouth
function eyes(x, y, gap, r, mood, blink, look, white) {
  for (const s of [-1, 1]) {
    const ex = x + s * gap;
    if (blink) { line(ex - r, y, ex + r, y, Math.max(1.5, r * 0.35)); continue; }
    ell(ex, y, r, r * (mood === 'shock' ? 1.25 : 1.05), white || '#fff', Math.max(1.2, r * 0.28));
    ell(ex + look * r * 0.35, y + r * 0.1, r * 0.5, r * 0.55, OUT);
    ell(ex + look * r * 0.35 - r * 0.15, y - r * 0.1, r * 0.16, r * 0.16, '#fff');
    // brows
    const b = mood === 'cross' ? 0.45 : mood === 'worried' ? -0.4 : mood === 'smug' ? 0.2 : mood === 'shock' ? -0.1 : 0;
    const by = y - r * (mood === 'shock' ? 1.75 : 1.45);
    // cross: inner ends down; worried: inner ends up
    const inner = by + b * r, outer = by - b * r;
    if (s < 0) line(ex - r * 0.9, outer, ex + r * 0.9, inner, Math.max(1.6, r * 0.38));
    else line(ex - r * 0.9, inner, ex + r * 0.9, outer, Math.max(1.6, r * 0.38));
  }
}
function mouth(x, y, w, mood, talk, col) {
  const c = V.ctx;
  if (talk > 0.15 || mood === 'shock') { const h = w * (mood === 'shock' ? 0.7 : 0.25 + talk * 0.45); ell(x, y + h * 0.3, w * 0.45, h, '#5a1a2a', 1.6); return; }
  c.beginPath();
  const curve = mood === 'smug' ? 0.45 : mood === 'calm' ? 0.25 : mood === 'cross' ? -0.3 : -0.2;
  c.moveTo(x - w / 2, y); c.quadraticCurveTo(x, y + curve * w, x + w / 2, y - (mood === 'smug' ? w * 0.15 : 0));
  c.lineWidth = Math.max(1.6, w * 0.14); c.strokeStyle = col || OUT; c.lineCap = 'round'; c.stroke();
}
function hat(x, y, r, col, tilt) {
  const c = V.ctx; c.save(); c.translate(x, y); c.rotate(tilt || 0);
  c.beginPath(); c.moveTo(-r * 1.05, 0); c.quadraticCurveTo(0, -r * 1.05, r * 1.05, 0); c.quadraticCurveTo(0, r * 0.22, -r * 1.05, 0); c.closePath();
  c.fillStyle = col; c.fill(); c.lineWidth = Math.max(1.5, r * 0.1); c.strokeStyle = OUT; c.stroke();
  c.beginPath(); c.moveTo(-r * 0.9, -r * 0.05); c.quadraticCurveTo(0, -r * 0.2, r * 0.9, -r * 0.05); c.lineWidth = r * 0.09; c.strokeStyle = '#ffd166'; c.stroke();
  ell(0, -r * 0.42, r * 0.17, r * 0.17, '#ffd166', Math.max(1, r * 0.06));
  c.restore();
}
// (x, y) is the face's centre, r its radius.
export function drawAdmiral(a, x, y, r, o) {
  o = o || {};
  const t = o.t || 0, mood = o.mood || 'calm', talk = o.talk || 0, look = o.look || 0;
  const blink = !o.still && (t % 3.7) < 0.12, c = V.ctx, lw = Math.max(1.6, r * 0.08);
  const bob = o.still ? 0 : Math.sin(t * 2) * r * 0.03 + (o.pulse || 0) * r * 0.04;
  c.save(); c.translate(x, y + bob);
  const shake = mood === 'cross' && !o.still ? Math.sin(t * 40) * r * 0.02 : 0;
  c.translate(shake, 0);
  if (a.animal === 'penguin') {
    ell(0, 0, r, r * 0.98, '#1d2333', lw);
    c.beginPath(); c.moveTo(0, -r * 0.25); c.bezierCurveTo(-r * 0.95, -r * 0.6, -r * 0.95, r * 0.95, 0, r * 0.88); c.bezierCurveTo(r * 0.95, r * 0.95, r * 0.95, -r * 0.6, 0, -r * 0.25); c.fillStyle = '#fff'; c.fill();
    eyes(0, -r * 0.02, r * 0.32, r * 0.17, mood, blink, look);
    poly([[-r * 0.2, r * 0.25], [r * 0.2, r * 0.25], [0, r * 0.25 + r * (0.35 + talk * 0.1)]], '#ff9f1c', lw * 0.8);
    if (talk > 0.15) poly([[-r * 0.15, r * 0.34], [r * 0.15, r * 0.34], [0, r * 0.55]], '#c4561a');
    ell(-r * 0.55, r * 0.28, r * 0.12, r * 0.08, 'rgba(255,120,140,.45)'); ell(r * 0.55, r * 0.28, r * 0.12, r * 0.08, 'rgba(255,120,140,.45)');
    hat(0, -r * 0.72, r * 0.95, a.color, -0.08);
  } else if (a.animal === 'crab') {
    for (const s of [-1, 1]) {
      const up = mood === 'cross' || mood === 'smug' ? -0.5 : 0, wave = o.still ? 0 : Math.sin(t * 3 + s) * 0.15;
      c.save(); c.translate(s * r * 0.95, r * 0.2); c.rotate(s * (0.4 + up + wave));
      ell(0, -r * 0.35, r * 0.32, r * 0.4, '#ff5d3a', lw);
      poly([[-r * 0.05, -r * 0.7], [r * 0.25 * s, -r * 0.95], [r * 0.12 * s, -r * 0.55]], '#ffd6c8', lw * 0.7);
      c.restore();
    }
    ell(0, r * 0.2, r * 0.95, r * 0.72, '#ff5d3a', lw);
    ell(-r * 0.3, r * 0.05, r * 0.35, r * 0.18, 'rgba(255,255,255,.25)');
    for (const s of [-1, 1]) line(s * r * 0.3, -r * 0.1, s * r * 0.36, -r * 0.5, lw * 1.2, '#c43e22');
    eyes(0, -r * 0.55, r * 0.36, r * 0.2, mood, blink, look);
    mouth(0, r * 0.42, r * 0.5, mood, talk);
    hat(0, -r * 0.92, r * 0.62, a.color, 0.18);
  } else if (a.animal === 'octopus') {
    for (let i = 0; i < 6; i++) {
      const ang = Math.PI * (0.15 + (i / 5) * 0.7), w = o.still ? 0 : Math.sin(t * 2.2 + i) * 0.25;
      const bx = Math.cos(ang) * r * 0.6, by = r * 0.45;
      c.beginPath(); c.moveTo(bx - r * 0.12, by); c.quadraticCurveTo(bx + Math.cos(ang) * r * 0.5 + w * r, by + r * 0.45, bx + Math.cos(ang) * r * 0.75, by + r * 0.35 + w * r * 0.3);
      c.lineWidth = r * 0.2; c.strokeStyle = OUT; c.lineCap = 'round'; c.stroke(); c.lineWidth = r * 0.12; c.strokeStyle = '#b07ee8'; c.stroke();
    }
    c.beginPath(); c.moveTo(-r * 0.85, r * 0.5); c.bezierCurveTo(-r * 1.05, -r * 1.2, r * 1.05, -r * 1.2, r * 0.85, r * 0.5); c.quadraticCurveTo(0, r * 0.75, -r * 0.85, r * 0.5);
    c.fillStyle = '#9b5de5'; c.fill(); c.lineWidth = lw; c.strokeStyle = OUT; c.stroke();
    for (const [sx, sy] of [[-0.45, -0.45], [0.5, -0.3], [0.1, -0.7]]) ell(sx * r, sy * r, r * 0.08, r * 0.08, 'rgba(255,255,255,.25)');
    eyes(0, r * 0.02, r * 0.34, r * 0.21, mood, blink, look, '#fff6d8');
    mouth(0, r * 0.38, r * 0.4, mood, talk);
    hat(r * 0.1, -r * 0.62, r * 0.7, '#2a2030', 0.12);
  } else if (a.animal === 'pelican') {
    ell(0, 0, r * 0.82, r * 0.9, '#fbfbf2', lw);
    ell(-r * 0.15, -r * 0.6, r * 0.35, r * 0.18, '#ffe9a8');
    // the beak and pouch
    const open = Math.max(talk, mood === 'shock' ? 0.8 : 0) * r * 0.25;
    poly([[-r * 0.25, r * 0.05], [r * 1.25, r * 0.22], [-r * 0.1, r * 0.3]], '#ff9f1c', lw * 0.8);
    c.beginPath(); c.moveTo(-r * 0.15, r * 0.3 + open * 0.2); c.quadraticCurveTo(r * 0.5, r * 0.95 + open, r * 1.15, r * 0.3 + open * 0.3); c.lineTo(-r * 0.1, r * 0.3); c.closePath(); c.fillStyle = '#ffb35a'; c.fill(); c.lineWidth = lw * 0.8; c.strokeStyle = OUT; c.stroke();
    eyes(-r * 0.15, -r * 0.2, r * 0.3, r * 0.17, mood, blink, look);
    hat(-r * 0.05, -r * 0.75, r * 0.8, a.color, -0.15);
  } else if (a.animal === 'walrus') {
    ell(0, 0, r, r * 0.95, '#a0704e', lw);
    ell(-r * 0.4, -r * 0.45, r * 0.3, r * 0.14, 'rgba(255,255,255,.18)');
    // tusks
    for (const s of [-1, 1]) poly([[s * r * 0.2, r * 0.3], [s * r * 0.36, r * 0.3], [s * r * 0.3, r * 1.12]], '#fffbe8', lw * 0.8);
    // muzzle and whiskers
    for (const s of [-1, 1]) { ell(s * r * 0.24, r * 0.25, r * 0.3, r * 0.24, '#c9946c', lw * 0.8); for (let i = 0; i < 3; i++) ell(s * r * (0.14 + i * 0.1), r * 0.22 + (i % 2) * r * 0.08, r * 0.025, r * 0.025, OUT); }
    ell(0, r * 0.06, r * 0.13, r * 0.09, '#3a2a20');
    if (talk > 0.15 || mood === 'shock') ell(0, r * 0.52, r * 0.15, r * 0.08 + talk * r * 0.08, '#5a1a2a', 1.4);
    eyes(0, -r * 0.25, r * 0.32, r * 0.14, mood, blink, look);
    hat(0, -r * 0.78, r * 1.05, '#2b2d42', 0);
    ell(0, -r * 1.08, r * 0.1, r * 0.1, '#e63946', 1.2);
  }
  c.restore();
}

// A captured flag: the admiral's colours on a pole, with their animal's mark.
export function drawFlag(a, x, y, s, t, faded) {
  const c = V.ctx; c.save(); c.translate(x, y); c.globalAlpha = faded ? 0.3 : 1;
  line(0, s * 0.6, 0, -s * 0.6, Math.max(1.5, s * 0.08), '#6b3a20');
  const wv = (k) => Math.sin((t || 0) * 4 + k) * s * 0.05;
  c.beginPath(); c.moveTo(0, -s * 0.55);
  c.quadraticCurveTo(s * 0.35, -s * 0.6 + wv(0), s * 0.75, -s * 0.52 + wv(1)); c.lineTo(s * 0.75, s * 0.02 + wv(2)); c.quadraticCurveTo(s * 0.35, -s * 0.06 + wv(3), 0, 0); c.closePath();
  c.fillStyle = a.color; c.fill(); c.lineWidth = Math.max(1.2, s * 0.06); c.strokeStyle = OUT; c.stroke();
  ell(s * 0.37, -s * 0.27, s * 0.13, s * 0.13, '#fff', Math.max(1, s * 0.04));
  ell(s * 0.37, -s * 0.27, s * 0.05, s * 0.05, OUT);
  c.restore();
}
// a dare medal
export function drawMedal(x, y, s, won) {
  const c = V.ctx; c.save(); c.translate(x, y); c.globalAlpha = won ? 1 : 0.28;
  poly([[-s * 0.3, -s * 0.9], [-s * 0.05, -s * 0.2], [s * 0.05, -s * 0.2], [s * 0.3, -s * 0.9]], '#e63946', 1.2);
  ell(0, s * 0.15, s * 0.45, s * 0.45, '#ffd166', 1.8);
  ell(0, s * 0.15, s * 0.28, s * 0.28, '#ffbe0b');
  c.restore();
}
export { hexA };
