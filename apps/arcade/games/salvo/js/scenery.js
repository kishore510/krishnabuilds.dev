// The sea, the board's frame, the deck of your ship and each admiral's
// weather. Wave tiles and the deck are drawn once into offscreen canvases
// and blitted every frame.
import { V, OUT, ell, line, roundRect, hexA, mix } from './gfx.js';
import { SEAS } from './data.js';
import * as F from './fx.js';

const cache = {};
const TILE = 96;
function offscreen(w, h, res) { const c = document.createElement('canvas'); c.width = Math.ceil(w * res); c.height = Math.ceil(h * res); const x = c.getContext('2d'); x.scale(res, res); return { c, x }; }
function waveTile(id, res) {
  const key = `w:${id}:${res}`; if (cache[key]) return cache[key];
  const s = SEAS[id], { c, x } = offscreen(TILE, TILE, res);
  x.fillStyle = s.deep; x.fillRect(0, 0, TILE, TILE);
  // soft lighter patches
  for (let i = 0; i < 7; i++) {
    const px = (i * 37) % TILE, py = (i * 53) % TILE, r = 18 + (i % 3) * 8;
    for (const ox of [-TILE, 0, TILE]) for (const oy of [-TILE, 0, TILE]) {
      const g = x.createRadialGradient(px + ox, py + oy, 0, px + ox, py + oy, r);
      g.addColorStop(0, hexA(s.light, 0.35)); g.addColorStop(1, hexA(s.light, 0));
      x.fillStyle = g; x.fillRect(px + ox - r, py + oy - r, r * 2, r * 2);
    }
  }
  // little wave crests
  x.strokeStyle = hexA(s.foam, 0.35); x.lineWidth = 1.6; x.lineCap = 'round';
  for (let i = 0; i < 11; i++) {
    const px = (i * 41 + 7) % TILE, py = (i * 29 + 11) % TILE, w = 7 + (i % 3) * 3;
    for (const ox of [-TILE, 0, TILE]) for (const oy of [-TILE, 0, TILE]) {
      x.beginPath(); x.moveTo(px + ox - w, py + oy); x.quadraticCurveTo(px + ox - w / 2, py + oy - 3, px + ox, py + oy); x.quadraticCurveTo(px + ox + w / 2, py + oy - 3, px + ox + w, py + oy); x.stroke();
    }
  }
  return (cache[key] = c);
}
// Fill a rect with moving water. `k` scales the drift (0 still).
export function drawSea(x, y, w, h, id, t, k) {
  const c = V.ctx, tile = waveTile(id, S_RES()), drift = V.reduced ? 0 : t * (k == null ? 1 : k);
  c.save(); c.beginPath(); c.rect(x, y, w, h); c.clip();
  for (const [sp, al, off] of [[6, 1, 0], [-9, 0.45, 40]]) {
    c.globalAlpha = al;
    const ox = ((drift * sp + off) % TILE + TILE) % TILE, oy = ((drift * sp * 0.4 + off) % TILE + TILE) % TILE;
    for (let yy = y - TILE + oy; yy < y + h; yy += TILE) for (let xx = x - TILE + ox; xx < x + w; xx += TILE) c.drawImage(tile, xx, yy, TILE, TILE);
  }
  c.globalAlpha = 1; c.restore();
}
let res = 2;
export function setRes(r) { res = r; }
const S_RES = () => res;

// The board: water, a faint grid of buoy lines, and a rope-and-timber rim.
export function drawBoard(bx, by, cell, id, t, opts) {
  const c = V.ctx, s = SEAS[id], size = cell * 10, rim = Math.max(4, cell * 0.22);
  // rim
  roundRect(bx - rim - 2, by - rim - 2, size + rim * 2 + 4, size + rim * 2 + 4, rim + 3);
  c.fillStyle = s.rimDark; c.fill(); c.lineWidth = 3; c.strokeStyle = OUT; c.stroke();
  roundRect(bx - rim, by - rim, size + rim * 2, size + rim * 2 - 2, rim + 1); c.fillStyle = s.rim; c.fill();
  drawSea(bx, by, size, size, id, t, opts && opts.drift);
  // the grid
  c.save(); c.beginPath(); c.rect(bx, by, size, size); c.clip();
  c.strokeStyle = hexA(s.foam, 0.22); c.lineWidth = 1;
  c.beginPath();
  for (let i = 1; i < 10; i++) { c.moveTo(bx + i * cell + 0.5, by); c.lineTo(bx + i * cell + 0.5, by + size); c.moveTo(bx, by + i * cell + 0.5); c.lineTo(bx + size, by + i * cell + 0.5); }
  c.stroke();
  // corner floats where the lines cross, bobbing
  if (cell >= 24) for (let j = 1; j < 10; j++) for (let i = 1; i < 10; i++) {
    const b = V.reduced ? 0 : Math.sin(t * 2 + i * 0.7 + j * 1.1) * 0.6;
    ell(bx + i * cell + 0.5, by + j * cell + 0.5 + b, 1.6, 1.6, hexA(s.foam, 0.55));
  }
  // an inner shadow under the rim
  const g = c.createLinearGradient(0, by, 0, by + 14); g.addColorStop(0, 'rgba(0,0,0,.28)'); g.addColorStop(1, 'rgba(0,0,0,0)');
  c.fillStyle = g; c.fillRect(bx, by, size, 14);
  c.restore();
  c.lineWidth = 2.5; c.strokeStyle = OUT; c.strokeRect(bx - 0.5, by - 0.5, size + 1, size + 1);
}

// The deck of your ship: warm planks from `y` to the bottom of the stage.
export function drawDeck(y, W, H) {
  const key = `d:${y}:${H}:${res}`;
  if (!cache[key]) {
    for (const k of Object.keys(cache)) if (k.startsWith('d:')) delete cache[k];
    const h = H - y, { c, x } = offscreen(W, h, res);
    x.fillStyle = '#b5773f'; x.fillRect(0, 0, W, h);
    for (let i = 0, yy = 0; yy < h; i++, yy += 18) {
      x.fillStyle = i % 2 ? '#bf8048' : '#ad6f38'; x.fillRect(0, yy, W, 18);
      x.fillStyle = 'rgba(70,35,10,.35)'; x.fillRect(0, yy + 17, W, 1.5);
      for (let j = 0; j < 3; j++) { const bx = ((i * 97 + j * 131) % W); x.fillRect(bx, yy, 1.5, 17); ell2(x, bx + 30, yy + 8, 2.5, 1.5, 'rgba(70,35,10,.3)'); }
    }
    // the rail at the top: a thick painted gunwale
    x.fillStyle = '#e63946'; x.fillRect(0, 0, W, 7); x.fillStyle = '#f4f1e8'; x.fillRect(0, 7, W, 4);
    x.fillStyle = OUT; x.fillRect(0, 11, W, 2);
    cache[key] = c;
  }
  V.ctx.drawImage(cache[key], 0, y, W, H - y);
}
function ell2(x, cx, cy, rx, ry, col) { x.beginPath(); x.ellipse(cx, cy, rx, ry, 0, 0, Math.PI * 2); x.fillStyle = col; x.fill(); }

// A brass plate on the deck (the order buttons and labels sit on these).
export function plate(x, y, w, h, on, dim) {
  const c = V.ctx;
  roundRect(x, y + 3, w, h, 9); c.fillStyle = OUT; c.fill();
  roundRect(x, y, w, h, 9); c.fillStyle = dim ? '#c9b48a' : on ? '#ffd166' : '#fff7e8'; c.fill(); c.lineWidth = 2.5; c.strokeStyle = OUT; c.stroke();
}

// ---------- weather ----------
const gulls = [];
let flash = 0;
export function weatherStep(id, dt, t, W, H) {
  const w = SEAS[id].weather;
  if (w === 'snow' && Math.random() < dt * 12) F.snow(W, H);
  if (w === 'rain') { for (let i = 0; i < 3; i++) if (Math.random() < dt * 30) F.rain(W, H, -60); if (!V.reduced && Math.random() < dt * 0.08) flash = 1; }
  if (w === 'wind' && Math.random() < dt * 0.25) F.windStreak(W, H, false);
  if (w === 'gulls' && gulls.length < 2 && Math.random() < dt * 0.15) gulls.push({ x: -20, y: 70 + Math.random() * 200, v: 22 + Math.random() * 14, p: Math.random() * 6 });
  for (let i = gulls.length - 1; i >= 0; i--) { gulls[i].x += gulls[i].v * dt; if (gulls[i].x > W + 30) gulls.splice(i, 1); }
  flash = Math.max(0, flash - dt * 2.5);
}
export function weatherClear() { gulls.length = 0; flash = 0; }
export function drawWeatherBack(id, t, W, H) {
  const c = V.ctx;
  for (const g of gulls) {
    const f = Math.sin(t * 7 + g.p) * 4;
    ell(g.x + 4, g.y + 30, 6, 2, 'rgba(0,0,0,.15)');
    c.beginPath(); c.moveTo(g.x - 9, g.y - f); c.quadraticCurveTo(g.x - 4, g.y - 5, g.x, g.y); c.quadraticCurveTo(g.x + 4, g.y - 5, g.x + 9, g.y - f);
    c.lineWidth = 2.2; c.strokeStyle = '#fff'; c.stroke();
  }
}
export function drawWeatherFront(id, t, W, H, by, size) {
  const c = V.ctx, w = SEAS[id].weather;
  if (w === 'fog' && !V.reduced) {
    for (let i = 0; i < 4; i++) {
      const x = ((t * (6 + i * 2) + i * 110) % (W + 160)) - 80, y = by + 30 + i * (size / 4);
      const g = c.createRadialGradient(x, y, 0, x, y, 70); g.addColorStop(0, 'rgba(210,220,255,.16)'); g.addColorStop(1, 'rgba(210,220,255,0)');
      c.fillStyle = g; c.fillRect(x - 70, y - 70, 140, 140);
    }
  }
  if (flash > 0) { c.fillStyle = `rgba(230,240,255,${flash * 0.35})`; c.fillRect(0, 0, W, H); }
}
export function drawSky(id, W, h) {
  const s = SEAS[id], c = V.ctx, g = c.createLinearGradient(0, 0, 0, h);
  g.addColorStop(0, s.sky[0]); g.addColorStop(1, s.sky[1]);
  c.fillStyle = g; c.fillRect(0, 0, W, h);
}
export { mix, line };
