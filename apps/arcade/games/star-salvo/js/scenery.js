// Sector backdrops. Each sector's nebula and its planets are pre-rendered
// once into tall tiles that wrap vertically, then scrolled at two speeds;
// star streaks in front are live and pulse with the music.
import { V, OUT, ell, hexA, hash, mix, glow } from './gfx.js';
import { W } from './data.js';

export const THEMES = {
  cinder: { top: '#2b0f3a', bot: '#7a1f3d', neb: ['#ff7b54', '#ffb26b', '#ff4d6d'], planet: ['#ffb26b', '#e85d3a'], ring: '#ffd166', star: '#fff0d6' },
  glass: { top: '#061c3a', bot: '#0d5a73', neb: ['#4cc9f0', '#80ffdb', '#3a86ff'], planet: ['#80ffdb', '#2aa9c9'], ring: '#d0f4ff', star: '#e6fbff' },
  violet: { top: '#170936', bot: '#5a189a', neb: ['#c77dff', '#ff7ad9', '#7b2cbf'], planet: ['#ff7ad9', '#9d4edd'], ring: '#ffd6f5', star: '#fbe6ff' },
  corona: { top: '#2a0a12', bot: '#8a2a00', neb: ['#ffbe0b', '#ff9f1c', '#ff4d6d'], planet: ['#ffd166', '#ff7b54'], ring: '#fff3c4', star: '#fff6dd' },
};
const TILE_H = 960, RES = 2;
const cache = {};
function canvasOf(w, h) { const cv = document.createElement('canvas'); cv.width = w * RES; cv.height = h * RES; const g = cv.getContext('2d'); g.scale(RES, RES); return [cv, g]; }
function withCtx(g, fn) { const old = V.ctx; V.ctx = g; fn(); V.ctx = old; }

function buildFar(id) {
  const th = THEMES[id], [cv, g] = canvasOf(W, TILE_H);
  withCtx(g, () => {
    const gr = g.createLinearGradient(0, 0, 0, TILE_H);
    gr.addColorStop(0, th.top); gr.addColorStop(0.5, th.bot); gr.addColorStop(1, th.top);
    g.fillStyle = gr; g.fillRect(0, 0, W, TILE_H);
    // nebula: soft blobs, drawn three times so the tile wraps
    for (let i = 0; i < 26; i++) {
      const x = hash(i * 3 + id.length) * W, y = hash(i * 7 + 1) * TILE_H, r = 60 + hash(i * 11) * 140, col = th.neb[i % 3];
      for (const oy of [-TILE_H, 0, TILE_H]) glow(x, y + oy, r, col, 0.12 + hash(i * 5) * 0.12);
    }
    // dark dust lanes for depth
    for (let i = 0; i < 8; i++) { const x = hash(i * 13 + 5) * W, y = hash(i * 17 + 2) * TILE_H; for (const oy of [-TILE_H, 0, TILE_H]) glow(x, y + oy, 90 + hash(i) * 60, '#0b0420', 0.35); }
    // far stars
    for (let i = 0; i < 260; i++) {
      const x = hash(i * 1.7 + 9) * W, y = hash(i * 2.3 + 4) * TILE_H, s = hash(i * 3.1) < 0.1 ? 1.6 : 0.8;
      g.fillStyle = hexA(th.star, 0.35 + hash(i * 4.4) * 0.5); g.fillRect(x, y, s, s);
    }
  });
  return cv;
}
function buildMid(id) {
  const th = THEMES[id], [cv, g] = canvasOf(W, TILE_H);
  withCtx(g, () => {
    // one big planet with a ring, two moons, a scatter of rocks
    const px = id === 'glass' || id === 'corona' ? W * 0.82 : W * 0.15, py = TILE_H * 0.3, pr = 62;
    ell(px, py, pr, pr, th.planet[1], 4);
    g.save(); g.beginPath(); g.ellipse(px, py, pr, pr, 0, 0, Math.PI * 2); g.clip();
    for (let i = -3; i <= 3; i++) { g.fillStyle = i % 2 ? hexA(th.planet[0], 0.6) : hexA('#2a0f2c', 0.12); g.fillRect(px - pr, py + i * 18 - 5, pr * 2, 10); }
    ell(px + pr * 0.35, py + pr * 0.35, pr * 0.95, pr * 0.95, hexA('#2a0f2c', 0.25));
    g.restore(); ell(px, py, pr, pr, null, 4);
    g.save(); g.translate(px, py); g.rotate(-0.35); g.beginPath(); g.ellipse(0, 0, pr * 1.6, pr * 0.32, 0, 0, Math.PI * 2);
    g.lineWidth = 9; g.strokeStyle = OUT; g.stroke(); g.lineWidth = 5; g.strokeStyle = th.ring; g.stroke(); g.restore();
    for (const [mx, my, mr] of [[W * 0.7, TILE_H * 0.62, 18], [W * 0.25, TILE_H * 0.85, 11]]) {
      const x = id === 'glass' || id === 'corona' ? W - mx : mx;
      ell(x, my, mr, mr, th.planet[0], 3); ell(x + mr * 0.3, my + mr * 0.3, mr * 0.8, mr * 0.8, hexA('#2a0f2c', 0.25)); ell(x - mr * 0.3, my - mr * 0.2, mr * 0.25, mr * 0.2, hexA('#ffffff', 0.5));
    }
    for (let i = 0; i < 9; i++) {
      const x = hash(i * 5.3 + 2) * W, y = hash(i * 8.1 + 7) * TILE_H, r = 4 + hash(i * 2.2) * 7;
      g.save(); g.translate(x, y); g.rotate(hash(i) * 6); g.beginPath();
      for (let k = 0; k < 7; k++) { const a = (k / 7) * Math.PI * 2, rr = r * (0.75 + hash(i * 9 + k) * 0.4); g.lineTo(Math.cos(a) * rr, Math.sin(a) * rr); }
      g.closePath(); g.fillStyle = mix(th.planet[1], '#2a0f2c', 0.45); g.fill(); g.lineWidth = 2; g.strokeStyle = OUT; g.stroke(); g.restore();
    }
  });
  return cv;
}
function tiles(id) { if (!cache[id]) cache[id] = { far: buildFar(id), mid: buildMid(id) }; return cache[id]; }
export function warm(ids) { ids.forEach(tiles); }

const streaks = Array.from({ length: 46 }, (_, i) => ({ x: hash(i * 3.3) * W, y: hash(i * 5.7) * 900, v: 120 + hash(i * 1.9) * 220, l: hash(i * 7.1) }));
let scroll = 0;
// warp: 0 normal, 1 full warp (long streaks, fast)
export function drawSky(id, dt, pulse, warp, alpha) {
  const c = V.ctx, H = V.H, T = tiles(id), th = THEMES[id];
  const sp = 1 + (warp || 0) * 9;
  if (alpha == null || alpha >= 1) scroll += dt * sp;
  c.globalAlpha = alpha == null ? 1 : alpha;
  const yf = (scroll * 9) % TILE_H, ym = (scroll * 26) % TILE_H;
  for (const [cv, y] of [[T.far, yf], [T.mid, ym]]) {
    c.drawImage(cv, 0, y - TILE_H, W, TILE_H);
    c.drawImage(cv, 0, y, W, TILE_H);
    if (y + TILE_H < H) c.drawImage(cv, 0, y + TILE_H, W, TILE_H);
  }
  // star streaks
  if (alpha == null || alpha >= 1) {
    const n = V.reduced ? 18 : streaks.length;
    for (let i = 0; i < n; i++) {
      const s = streaks[i];
      s.y += s.v * sp * dt; if (s.y > H + 20) { s.y = -20; s.x = Math.random() * W; }
      const len = 2 + s.l * 6 + (warp || 0) * 60 * s.l;
      c.strokeStyle = hexA(th.star, 0.45 + s.l * 0.4 + (pulse || 0) * 0.25); c.lineWidth = 1 + s.l * 1.2;
      c.beginPath(); c.moveTo(s.x, s.y); c.lineTo(s.x, s.y - len); c.stroke();
    }
  }
  c.globalAlpha = 1;
}
