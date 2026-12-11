// Pictures: the firework crates, the fuse cords between them, Wick (the
// lantern-headed porter who carries the board over his head), the board, the
// ember and its trail, gifts and candle sparks.
import { V, OUT, ell, line, poly, roundRect, label, glow, hexA, mix, star4, clamp } from './gfx.js';
import { CRATES, GIFTS, BOARD, EMBER } from './data.js';

// ---------- crates ----------
export function crate(b, wrap, t) {
  const c = V.ctx, { x, y, w, h } = b, k = b.k;
  c.save();
  if (k === 'p' || k === 'd') {
    roundRect(x, y, w, h, 3); c.fillStyle = wrap; c.fill();
    c.fillStyle = mix(wrap, '#2a0f2c', 0.3); c.fillRect(x + w / 2 - 3, y, 6, h);           // the paper's seam band
    c.fillStyle = 'rgba(255,255,255,0.32)'; c.fillRect(x + 3, y + 2, w - 6, 3);          // shine
    if (k === 'p') star4(x + w * 0.24, y + h * 0.58, 3.4, 'rgba(255,255,255,0.8)', 0.4);
    if (k === 'd') { // twine tied round it; one strand snapped once hit
      c.strokeStyle = '#fff1d0'; c.lineWidth = 2; c.beginPath();
      c.moveTo(x + 2, y + 2); c.lineTo(x + w - 2, y + h - 2);
      if (b.hp > 1) { c.moveTo(x + w - 2, y + 2); c.lineTo(x + 2, y + h - 2); }
      c.stroke(); ell(x + w / 2, y + h / 2, 2.6, 2.6, '#fff1d0');
      if (b.hp === 1) { c.fillStyle = 'rgba(42,15,44,0.35)'; poly([[x + w * 0.62, y], [x + w * 0.8, y + h * 0.5], [x + w * 0.7, y + h]], null); c.beginPath(); c.moveTo(x + w * 0.62, y); c.lineTo(x + w * 0.8, y + h * 0.45); c.lineTo(x + w * 0.68, y + h); c.lineWidth = 1.4; c.strokeStyle = 'rgba(42,15,44,0.55)'; c.stroke(); }
    }
    roundRect(x, y, w, h, 3); c.lineWidth = 2; c.strokeStyle = OUT; c.stroke();
  } else if (k === 'k') {
    roundRect(x + 1, y, w - 2, h, 6); c.fillStyle = '#c8643b'; c.fill();
    c.fillStyle = '#e88a56'; c.fillRect(x + 4, y + 3, w - 8, 3);
    c.fillStyle = '#7d3418'; c.fillRect(x + 1, y + h - 5, w - 2, 3);
    c.fillStyle = '#ffd166'; for (let i = 0; i < 3; i++) ell(x + w * (0.3 + i * 0.2), y + h * 0.6, 1.6, 1.6, '#ffd166');
    roundRect(x + 1, y, w - 2, h, 6); c.lineWidth = 2; c.strokeStyle = OUT; c.stroke();
    if (b.hp < 3) { c.lineWidth = 1.5; c.strokeStyle = OUT; c.beginPath(); c.moveTo(x + w * 0.35, y); c.lineTo(x + w * 0.45, y + h * 0.4); c.lineTo(x + w * 0.38, y + h * 0.7); c.stroke(); }
    if (b.hp < 2) { c.beginPath(); c.moveTo(x + w * 0.75, y + h); c.lineTo(x + w * 0.66, y + h * 0.55); c.lineTo(x + w * 0.8, y + h * 0.3); c.stroke(); }
  } else if (k === '#') {
    roundRect(x, y, w, h, 2); c.fillStyle = '#5c6677'; c.fill();
    c.fillStyle = '#7b8699'; c.fillRect(x + 2, y + 2, w - 4, 4);
    c.fillStyle = '#3c4452'; c.fillRect(x + 2, y + h - 4, w - 4, 2);
    for (const [px, py] of [[4, 4], [w - 4, 4], [4, h - 4], [w - 4, h - 4]]) ell(x + px, y + py, 1.6, 1.6, '#c7cfdb');
    roundRect(x, y, w, h, 2); c.lineWidth = 2; c.strokeStyle = OUT; c.stroke();
  } else if (k === 'f') {
    // a bundle of three rockets with a wick on top
    for (let i = 0; i < 3; i++) {
      const tx = x + 3 + i * ((w - 6) / 3), tw = (w - 6) / 3;
      roundRect(tx, y + 1, tw, h - 2, 3); c.fillStyle = i === 1 ? '#ff3d5a' : '#e0283f'; c.fill();
      c.fillStyle = '#fff1d0'; c.fillRect(tx, y + h * 0.4, tw, 2.5);
      roundRect(tx, y + 1, tw, h - 2, 3); c.lineWidth = 1.6; c.strokeStyle = OUT; c.stroke();
    }
    c.strokeStyle = '#3a2416'; c.lineWidth = 1.6; c.beginPath(); c.moveTo(x + w / 2, y + 1); c.quadraticCurveTo(x + w / 2 + 4, y - 4, x + w / 2 + 1, y - 6); c.stroke();
    star4(x + w / 2 + 1, y - 6, 2.5 + Math.sin(t * 20 + x) * 0.8, '#ffd166', t * 6);
  } else if (k === 'g') {
    const bob = Math.sin(t * 4 + x * 0.1) * 1;
    roundRect(x, y + bob, w, h, 3); c.fillStyle = '#ffe066'; c.fill();
    c.fillStyle = '#ff4d9d'; c.fillRect(x + w / 2 - 3, y + bob, 6, h); c.fillRect(x, y + bob + h / 2 - 2.5, w, 5);
    roundRect(x, y + bob, w, h, 3); c.lineWidth = 2; c.strokeStyle = OUT; c.stroke();
    ell(x + w / 2 - 5, y + bob - 1, 5, 3, '#ff4d9d', 1.5, -0.4); ell(x + w / 2 + 5, y + bob - 1, 5, 3, '#ff4d9d', 1.5, 0.4);
  }
  if (b.hitT > 0) { c.globalAlpha = Math.min(1, b.hitT / 0.15) * 0.7; roundRect(x, y, w, h, 3); c.fillStyle = '#ffffff'; c.fill(); }
  c.restore();
}
// cords between neighbouring fuse crates, drawn under them
export function fuseCords(grid) {
  const c = V.ctx; c.save(); c.strokeStyle = '#3a2416'; c.lineWidth = 2.2; c.setLineDash([3, 2]);
  for (const row of grid) for (const b of row) {
    if (!b || b.k !== 'f') continue;
    const r1 = grid[b.row] && grid[b.row][b.c + 1], d1 = grid[b.row + 1] && grid[b.row + 1][b.c];
    if (r1 && r1.k === 'f') { c.beginPath(); c.moveTo(b.x + b.w / 2, b.y + b.h / 2); c.lineTo(r1.x + r1.w / 2, r1.y + r1.h / 2); c.stroke(); }
    if (d1 && d1.k === 'f') { c.beginPath(); c.moveTo(b.x + b.w / 2, b.y + b.h / 2); c.lineTo(d1.x + d1.w / 2, d1.y + d1.h / 2); c.stroke(); }
  }
  c.restore();
}

// ---------- the board and Wick ----------
// `pose`: { vx (board speed), sq (squash 0-1), look (x to look at), mood ('idle'|'worry'|'joy'|'sad'), blink, run (leg phase), flame (spring) }
export function board(x, y, w, opts) {
  const c = V.ctx, h = BOARD.h, o = opts || {};
  // Wick underneath, arms up holding the plank
  wick(x, y + h, o);
  const sq = o.sq || 0;
  c.save(); c.translate(x, y + h / 2); c.scale(1 + sq * 0.06, 1 - sq * 0.25); c.translate(-x, -(y + h / 2));
  roundRect(x - w / 2, y, w, h, 5); c.fillStyle = '#b8763e'; c.fill();
  c.strokeStyle = 'rgba(90,44,18,0.5)'; c.lineWidth = 1; c.beginPath(); c.moveTo(x - w / 2 + 8, y + 4); c.lineTo(x + w / 2 - 14, y + 4); c.moveTo(x - w / 2 + 16, y + 8); c.lineTo(x + w / 2 - 8, y + 8); c.stroke();
  c.fillStyle = 'rgba(255,255,255,0.3)'; c.fillRect(x - w / 2 + 5, y + 1.5, w - 10, 2);
  for (const s of [-1, 1]) { roundRect(x + s * (w / 2) - (s > 0 ? 9 : 0), y - 1, 9, h + 2, 3); c.fillStyle = o.candle ? '#c77dff' : '#ffcf5a'; c.fill(); c.lineWidth = 2; c.strokeStyle = OUT; c.stroke(); }
  if (o.sticky) { c.fillStyle = '#7ae582'; roundRect(x - w / 2 + 10, y - 2, w - 20, 4, 2); c.fill(); for (let i = 0; i < 3; i++) ell(x - w / 3 + i * (w / 3), y + h + 2 + Math.sin(V.clock * 3 + i) * 1.5, 2, 3, '#7ae582'); }
  roundRect(x - w / 2, y, w, h, 5); c.lineWidth = 2.2; c.strokeStyle = OUT; c.stroke();
  c.restore();
}
function wick(x, top, o) {
  const c = V.ctx, run = o.run || 0, lean = clamp((o.vx || 0) / 900, -0.35, 0.35);
  const bx = x, by = top + 22;
  // legs
  const sw = Math.sin(run) * 6 * Math.min(1, Math.abs(o.vx || 0) / 200);
  line(bx - 4, by + 6, bx - 5 + sw, by + 17, 3.5, OUT); line(bx + 4, by + 6, bx + 5 - sw, by + 17, 3.5, OUT);
  ell(bx - 6 + sw, by + 18, 4, 2.2, '#4a2a5e'); ell(bx + 6 - sw, by + 18, 4, 2.2, '#4a2a5e');
  // arms up to the plank
  line(bx - 9, by - 2, bx - 13 - lean * 10, top + 1, 3.2, OUT); line(bx + 9, by - 2, bx + 13 - lean * 10, top + 1, 3.2, OUT);
  // body: a round paper lantern
  c.save(); c.translate(bx, by); c.rotate(lean * 0.5);
  const sq = o.sq || 0; c.scale(1 + sq * 0.12, 1 - sq * 0.12);
  glow(0, 0, 26, '#ffb347', 0.35);
  ell(0, 0, 12, 11, '#ff9f1c', 2.4);
  c.strokeStyle = 'rgba(122,48,0,0.5)'; c.lineWidth = 1.2; for (const dx of [-6, 0, 6]) { c.beginPath(); c.ellipse(0, 0, Math.abs(dx) + 1, 10.5, 0, 0, Math.PI * 2); c.stroke(); }
  c.fillStyle = '#7a3000'; c.fillRect(-6, -13, 12, 3); c.fillRect(-6, 10, 12, 3);
  // face
  const lx = clamp(((o.look || bx) - bx) / 60, -1, 1) * 2.2;
  const mood = o.mood || 'idle';
  if (o.blink) { line(-5, -2, -2, -2, 1.8, OUT); line(2, -2, 5, -2, 1.8, OUT); }
  else { ell(-3.5 + lx, -2, 2.3, mood === 'worry' ? 3.2 : 2.6, '#fff'); ell(3.5 + lx, -2, 2.3, mood === 'worry' ? 3.2 : 2.6, '#fff'); ell(-3.5 + lx * 1.3, -1.5, 1.2, 1.4, OUT); ell(3.5 + lx * 1.3, -1.5, 1.2, 1.4, OUT); }
  c.strokeStyle = OUT; c.lineWidth = 1.6; c.beginPath();
  if (mood === 'joy') { c.arc(0, 3, 3.5, 0.1, Math.PI - 0.1); c.fillStyle = '#7a1a1a'; c.fill(); }
  else if (mood === 'worry') { ell(0, 5, 1.8, 2.2, '#7a1a1a'); }
  else if (mood === 'sad') { c.arc(0, 7, 3, Math.PI + 0.3, -0.3); }
  else { c.moveTo(-2, 4.5); c.quadraticCurveTo(0, 5.8, 2, 4.5); }
  c.stroke();
  c.restore();
}

// ---------- the ember ----------
const EMBER_COL = [['#fff6d8', '#ffb347'], ['#fff1c4', '#ff6b1a'], ['#f2fbff', '#6ec8ff']];
export function ember(x, y, lvl, trail, t) {
  const c = V.ctx, [core, halo] = EMBER_COL[lvl] || EMBER_COL[0], R = EMBER.r;
  if (trail && trail.length > 1) {
    for (let i = 0; i < trail.length; i++) {
      const p = trail[i], k = i / trail.length;
      c.globalAlpha = k * (lvl ? 0.7 : 0.4);
      ell(p[0], p[1], R * (0.35 + k * (lvl === 2 ? 0.9 : 0.6)), R * (0.35 + k * (lvl === 2 ? 0.9 : 0.6)), halo);
    }
    c.globalAlpha = 1;
  }
  glow(x, y, lvl === 2 ? 30 : lvl ? 24 : 18, halo, 0.55);
  ell(x, y, R, R, halo, 2);
  ell(x - 0.5, y - 0.5, R * 0.62, R * 0.62, core);
  if (lvl) for (let i = 0; i < 3; i++) { const a = t * 9 + i * 2.1; star4(x + Math.cos(a) * (R + 3), y + Math.sin(a) * (R + 3), 2.2, core, a); }
}

// ---------- gifts ----------
const GLYPH = { wide: '↔', twin: '✦', catch: '●', candle: '!', slow: '~', life: '♥' };
export function gift(g, t) {
  const c = V.ctx, G = GIFTS[g.kind], wob = Math.sin(t * 6 + g.x) * 0.15;
  c.save(); c.translate(g.x, g.y); c.rotate(wob);
  glow(0, 0, 22, G.col, 0.35);
  roundRect(-13, -8, 26, 16, 4); c.fillStyle = G.col; c.fill();
  c.fillStyle = 'rgba(255,255,255,0.55)'; c.fillRect(-2, -8, 4, 16);
  roundRect(-13, -8, 26, 16, 4); c.lineWidth = 2; c.strokeStyle = OUT; c.stroke();
  label(GLYPH[g.kind] || '?', 0, 0.5, 11, '#ffffff');
  c.restore();
}
export function spark(s) { const c = V.ctx; line(s.x, s.y, s.x, s.y + 10, 3, '#e0b3ff'); ell(s.x, s.y, 2.6, 2.6, '#ffffff'); }
