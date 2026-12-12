// Painting the scroll: a finished panel is washed in watercolour (each ink
// letter its colour, bare paper the stretch's sky, water or land), outlined
// in ink where ink meets paper, and alive (water shimmers, leaves sway,
// smoke drifts, boats bob, lamps glow, stars twinkle at night). Also the
// paper itself, and the bare or in-progress panels on the scroll.
import { V, hash, mix, hexA } from './gfx.js';
import { INK, LIGHTS, STRETCHES, isInk } from './scroll.js';

export const PAPER = '#f7eed8', PAPER_D = '#e9dcbc', INKC = '#2b2840';
let paperPat = null;
// a sheet of paper with fibres, made once and used as a pattern
export function paper() {
  if (paperPat || typeof document === 'undefined') return paperPat || PAPER;
  const cv = document.createElement('canvas'); cv.width = cv.height = 96;
  const c = cv.getContext('2d'); c.fillStyle = PAPER; c.fillRect(0, 0, 96, 96);
  for (let i = 0; i < 260; i++) {
    const x = hash(i * 3.1) * 96, y = hash(i * 7.7 + 1) * 96, a = hash(i * 1.3 + 9) * Math.PI;
    c.strokeStyle = hexA(hash(i + 4) > 0.5 ? '#c9b58a' : '#ffffff', 0.18 + hash(i * 5.3) * 0.2); c.lineWidth = 0.6;
    c.beginPath(); c.moveTo(x, y); c.lineTo(x + Math.cos(a) * 5, y + Math.sin(a) * 2); c.stroke();
  }
  paperPat = V.ctx.createPattern(cv, 'repeat');
  return paperPat;
}

// the washed colour of a cell
export function washOf(light, ch, r, H) {
  if (isInk(ch)) return INK[ch] || INKC;
  const L = LIGHTS[light];
  if (ch === '~') return L.water;
  if (ch === ',') return L.land;
  return mix(L.sky[0], L.sky[1], H > 1 ? r / (H - 1) : 0);
}

// Draw `rows` (a strip or a panel) washed at x, y with cell size cs.
// opts: from / to (columns to draw), t (time, for life), alive, alpha(r, c)
// (0-1 per cell, for the wash spreading), outline (ink edges, default on).
export function drawArt(c, rows, light, x, y, cs, opts) {
  opts = opts || {};
  const H = rows.length, W = rows[0].length, from = opts.from || 0, to = opts.to === undefined ? W - 1 : opts.to;
  const t = opts.t || 0, alive = opts.alive && !V.reduced, night = light === 4;
  const gap = 0.6; // a hair of overlap so cells don't show seams
  for (let r = 0; r < H; r++) {
    const row = rows[r];
    for (let col = from; col <= to; col++) {
      const a = opts.alpha ? opts.alpha(r, col) : 1; if (a <= 0) continue;
      const ch = row[col]; let colr = washOf(light, ch, r, H), dx = 0, dy = 0;
      // a watercolour's unevenness
      colr = mix(colr, '#ffffff', hash(r * 131 + col * 17) * 0.09);
      if (alive) {
        if (ch === '~') colr = mix(colr, '#ffffff', 0.16 * Math.max(0, Math.sin(t * 1.6 + col * 0.9 - r * 0.6)));
        else if (ch === 'c') dx = Math.sin(t * 1.2 + r) * cs * 0.18;
        else if (ch === 'g' || ch === 't' || ch === 'p') dx = Math.sin(t * 1.3 + r * 0.4) * cs * 0.06 * (1 - r / H);
        else if (ch === 'u' || ch === 'a') dy = Math.sin(t * 1.5 + col * 0.25) * cs * 0.07;
        else if (ch === 'k' && r === H - 1) dx = Math.sin(t * 1.1 + col) * cs * 0.12;
        else if (ch === 'h' || ch === 'f') dy = Math.sin(t * 2 + col * 0.5) * cs * 0.04;
      }
      c.globalAlpha = a;
      c.fillStyle = colr;
      c.fillRect(x + (col - from) * cs + dx - gap / 2, y + r * cs + dy - gap / 2, cs + gap, cs + gap);
    }
  }
  // ink outlines where ink meets bare paper
  if (opts.outline !== false) {
    c.strokeStyle = OUTL; c.lineWidth = Math.max(0.8, cs * 0.13); c.lineCap = 'round';
    for (let r = 0; r < H; r++) for (let col = from; col <= to; col++) {
      const ch = rows[r][col]; if (!isInk(ch)) continue;
      const a = opts.alpha ? opts.alpha(r, col) : 1; if (a <= 0) continue;
      c.globalAlpha = a * 0.85;
      const px = x + (col - from) * cs, py = y + r * cs, ink = (rr, cc) => rr >= 0 && rr < H && cc >= 0 && cc < W && isInk(rows[rr][cc]);
      let dx = 0, dy = 0;
      if (alive && (ch === 'u' || ch === 'a')) dy = Math.sin(t * 1.5 + col * 0.25) * cs * 0.07;
      if (alive && ch === 'c') continue; // smoke has no hard edge
      c.beginPath();
      if (!ink(r - 1, col)) { c.moveTo(px + dx, py + dy); c.lineTo(px + cs + dx, py + dy); }
      if (!ink(r + 1, col)) { c.moveTo(px + dx, py + cs + dy); c.lineTo(px + cs + dx, py + cs + dy); }
      if (!ink(r, col - 1)) { c.moveTo(px + dx, py + dy); c.lineTo(px + dx, py + cs + dy); }
      if (!ink(r, col + 1)) { c.moveTo(px + cs + dx, py + dy); c.lineTo(px + cs + dx, py + cs + dy); }
      c.stroke();
    }
  }
  c.globalAlpha = 1;
  // night stars and glowing lamps
  if (alive || opts.still) {
    for (let r = 0; r < H; r++) for (let col = from; col <= to; col++) {
      const ch = rows[r][col], a = opts.alpha ? opts.alpha(r, col) : 1; if (a <= 0) continue;
      const px = x + (col - from) * cs + cs / 2, py = y + r * cs + cs / 2;
      if (night && ch === '.' && hash(r * 53 + col * 29) > 0.88) {
        const tw = 0.5 + 0.5 * Math.sin(t * 2.4 + col * 1.7 + r);
        c.globalAlpha = a * (0.35 + tw * 0.65); c.fillStyle = '#fff6c8';
        const s = cs * (0.1 + tw * 0.08); c.fillRect(px - s, py - s, s * 2, s * 2);
      }
      if (ch === 'y' && light >= 3) {
        const g = c.createRadialGradient(px, py, 0, px, py, cs * 1.6), k = alive ? 0.3 + 0.12 * Math.sin(t * 2 + col) : 0.3;
        g.addColorStop(0, hexA('#ffe58a', k * a)); g.addColorStop(1, hexA('#ffe58a', 0));
        c.globalAlpha = 1; c.fillStyle = g; c.fillRect(px - cs * 1.6, py - cs * 1.6, cs * 3.2, cs * 3.2);
      }
    }
    c.globalAlpha = 1;
  }
}
const OUTL = '#2a0f2c';

// A bare panel on the scroll: paper with a faint pencil grid. `cells` (a
// panel in play) draws its ink; `edge` columns ([0 / H-1]) carried in.
export function drawBare(c, H, x, y, cs, cells) {
  c.fillStyle = paper(); c.fillRect(x, y, H * cs, H * cs);
  if (cs >= 3) {
    c.strokeStyle = 'rgba(150,130,90,.22)'; c.lineWidth = 0.5; c.beginPath();
    for (let k = 1; k < H; k++) { c.moveTo(x + k * cs, y); c.lineTo(x + k * cs, y + H * cs); c.moveTo(x, y + k * cs); c.lineTo(x + H * cs, y + k * cs); }
    c.stroke();
  }
  if (cells) {
    c.fillStyle = INKC;
    for (let i = 0; i < cells.length; i++) if (cells[i] === 1) c.fillRect(x + (i % H) * cs, y + Math.floor(i / H) * cs, cs + 0.4, cs + 0.4);
  }
}

// A whole stretch on the scroll. state(p): 'wash' | 'live' | 'bare' | 'lock';
// live is the panel in play (its cells drawn as ink).
export function drawStrip(c, s, x, y, cs, opts) {
  const st = STRETCHES[s], rows = st.rows, H = rows.length;
  for (let p = 0; p < 4; p++) {
    const k = opts.state(p), px = x + p * (H - 1) * cs;
    if (k === 'wash') continue;
    drawBare(c, H, px, y, cs, k === 'live' ? opts.cells : null);
    if (k === 'lock') { c.fillStyle = 'rgba(60,40,30,.18)'; c.fillRect(px, y, H * cs, H * cs); }
  }
  // washed panels over the top (a shared column belongs to a washed neighbour)
  for (let p = 0; p < 4; p++) {
    if (opts.state(p) !== 'wash') continue;
    const from = p * (H - 1);
    drawArt(c, rows, st.light, x + from * cs, y, cs, { from, to: from + H - 1, t: opts.t, alive: opts.alive, still: !opts.alive });
  }
}
