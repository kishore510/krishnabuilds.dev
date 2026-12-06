// The side view's scenery: the sky and the far layers (neighbours' plots,
// sheds, the hedge and trees) painted once into offscreen strips per
// season and screen size, and the plot's own big things (shed, butt,
// compost bays, perennials) drawn side-on behind the slice.
import { P } from './data.js';
import { V, OUT, ell, stroke, rrect, canvas, hash, mix } from './gfx.js';

const SEASON_TINT = {
  winter: { sky: ['#c7d9de', '#efe6d2'], grass: '#8fa35a', tree: '#7d8a5a', bare: true },
  spring: { sky: ['#bfdbe0', '#f7e6c4'], grass: '#86ad4a', tree: '#6f9a3f', bare: false },
  summer: { sky: ['#a9d3e6', '#f6e8c0'], grass: '#7fa646', tree: '#5d8a3a', bare: false },
  autumn: { sky: ['#c6d3d2', '#f2dcb4'], grass: '#93a24e', tree: '#b9803a', bare: false },
};
export const tintOf = (season) => SEASON_TINT[season] || SEASON_TINT.spring;

let farCache = null, farKey = '';
// the far strip: sky, a field, hedgerow, trees and the neighbours' sheds
export function farLayer(season, w, h, gy) {
  const key = `${season}|${w}|${h}|${gy}|${V.dpr}`;
  if (farCache && farKey === key) return farCache;
  const T = tintOf(season), W = w + 900, k = canvas(W * V.dpr, gy * V.dpr), c = k.getContext('2d');
  c.scale(V.dpr, V.dpr);
  const sky = c.createLinearGradient(0, 0, 0, gy);
  sky.addColorStop(0, T.sky[0]); sky.addColorStop(1, T.sky[1]);
  c.fillStyle = sky; c.fillRect(0, 0, W, gy);
  // a few soft clouds
  for (let i = 0; i < 7; i++) {
    const x = hash(i * 3.1) * W, y = gy * (0.12 + hash(i * 5.7) * 0.3), r = 22 + hash(i) * 24;
    c.fillStyle = 'rgba(255,255,255,.78)';
    c.beginPath(); c.ellipse(x, y, r * 1.8, r * 0.55, 0, 0, Math.PI * 2); c.ellipse(x + r * 0.6, y - r * 0.35, r * 0.9, r * 0.6, 0, 0, Math.PI * 2); c.fill();
  }
  // far hills and the field
  c.fillStyle = mix(T.grass, '#c9d6c0', 0.45);
  c.beginPath(); c.moveTo(0, gy * 0.62);
  for (let x = 0; x <= W; x += 40) c.lineTo(x, gy * 0.6 - Math.sin(x * 0.006) * 14 - Math.sin(x * 0.017) * 6);
  c.lineTo(W, gy); c.lineTo(0, gy); c.fill();
  // trees along the far hedge
  for (let i = 0; i < W / 120; i++) {
    const x = i * 120 + hash(i * 9.3) * 70, y = gy * 0.66, s = 0.7 + hash(i * 1.7) * 0.6;
    tree(c, x, y, s, T);
  }
  c.fillStyle = mix(T.grass, '#d2dcc4', 0.2);
  c.fillRect(0, gy * 0.72, W, gy);
  // neighbours' sheds and a polytunnel, small and far
  for (let i = 0; i < W / 260; i++) {
    const x = i * 260 + 60 + hash(i * 4.4) * 120, y = gy * 0.78, kind = hash(i * 2.2);
    if (kind < 0.55) shedFar(c, x, y, 0.7 + hash(i) * 0.3, ['#b05a3a', '#4f7fa0', '#7a8a4a', '#a8743f'][i % 4]);
    else if (kind < 0.75) tunnel(c, x, y);
    else wigwam(c, x, y);
  }
  // the near fence between this plot and the next
  c.fillStyle = T.grass; c.fillRect(0, gy * 0.86, W, gy);
  for (let x = 8; x < W; x += 64) {
    c.beginPath(); c.rect(x, gy * 0.8, 5, gy * 0.2); c.fillStyle = P.woodDk; c.fill(); stroke(c, 1.5);
  }
  c.beginPath(); c.moveTo(0, gy * 0.83); c.lineTo(W, gy * 0.83); stroke(c, 4, OUT); stroke(c, 2, P.wood);
  c.beginPath(); c.moveTo(0, gy * 0.9); c.lineTo(W, gy * 0.9); stroke(c, 4, OUT); stroke(c, 2, P.wood);
  farCache = k; farKey = key;
  return k;
}
function tree(c, x, y, s, T) {
  c.save(); c.translate(x, y); c.scale(s, s);
  c.beginPath(); c.moveTo(-3, 0); c.lineTo(-2, -30); c.lineTo(2, -30); c.lineTo(3, 0); c.closePath(); c.fillStyle = P.woodDk; c.fill(); stroke(c, 1.5);
  if (T.bare) {
    c.beginPath(); for (const [a, l] of [[-0.7, 22], [0.5, 20], [-0.2, 26], [0.9, 14]]) { c.moveTo(0, -26); c.lineTo(Math.sin(a) * l, -26 - Math.cos(a) * l); } stroke(c, 2.2, P.woodDk);
  } else {
    for (const [dx, dy, r] of [[-10, -36, 13], [9, -40, 14], [0, -50, 13]]) ell(c, dx, dy, r, r, T.tree, 1.6);
    ell(c, -3, -46, 6, 6, mix(T.tree, '#ffffff', 0.2));
  }
  c.restore();
}
function shedFar(c, x, y, s, col) {
  c.save(); c.translate(x, y); c.scale(s, s);
  c.beginPath(); c.rect(0, -26, 36, 26); c.fillStyle = col; c.fill(); stroke(c, 1.6);
  c.beginPath(); c.moveTo(-4, -26); c.lineTo(18, -38); c.lineTo(40, -26); c.closePath(); c.fillStyle = '#5a4a44'; c.fill(); stroke(c, 1.6);
  c.fillStyle = '#3b2d22'; c.fillRect(6, -17, 9, 17);
  c.restore();
}
function tunnel(c, x, y) {
  c.beginPath(); c.moveTo(x, y); c.quadraticCurveTo(x + 40, y - 46, x + 80, y); c.closePath(); c.fillStyle = 'rgba(240,244,240,.85)'; c.fill(); stroke(c, 1.6);
  for (let i = 1; i < 4; i++) { c.beginPath(); c.moveTo(x + i * 20, y); c.lineTo(x + i * 20, y - 30 + Math.abs(i - 2) * 8); stroke(c, 1, '#b9c4bb'); }
}
function wigwam(c, x, y) {
  for (const dx of [-12, -4, 4, 12]) { c.beginPath(); c.moveTo(x + dx, y); c.lineTo(x, y - 44); stroke(c, 1.8, P.woodDk); }
  for (let i = 0; i < 9; i++) ell(c, x + (hash(i + x) - 0.5) * (20 - i * 2), y - 6 - i * 4, 3.2, 2, i % 3 ? '#5f8a34' : '#79a64e');
}

// ---------- the plot's own big things, side-on, in world units ----------
// (ground at y 0; CU world units a cell)
export function shed(c, x0, x1) {
  const w = x1 - x0, h = 230;
  c.save(); c.translate(x0, 0);
  // a leaning old shed: boards, a felt roof, a window and a door
  c.transform(1, 0, -0.03, 1, 0, 0);
  c.beginPath(); c.rect(0, -h, w, h); c.fillStyle = '#8a5e36'; c.fill(); stroke(c, 2.5);
  for (let x = 18; x < w; x += 18) { c.beginPath(); c.moveTo(x, -h); c.lineTo(x, 0); stroke(c, 1.2, '#6d4828'); }
  c.beginPath(); c.moveTo(-16, -h); c.lineTo(w * 0.5, -h - 70); c.lineTo(w + 16, -h); c.closePath(); c.fillStyle = '#4a4248'; c.fill(); stroke(c, 2.5);
  c.beginPath(); c.moveTo(w * 0.5 - 20, -h - 58); c.lineTo(w * 0.5 + 40, -h - 28); stroke(c, 1.2, '#6a6068');
  rrect(c, w * 0.62, -h * 0.72, w * 0.24, h * 0.72, 3); c.fillStyle = '#6f4a2a'; c.fill(); stroke(c, 2);
  ell(c, w * 0.66, -h * 0.36, 3, 3, '#d8b54a', 1.2);
  c.beginPath(); c.rect(w * 0.16, -h * 0.72, w * 0.3, h * 0.26); c.fillStyle = '#cfe6ea'; c.fill(); stroke(c, 2);
  c.beginPath(); c.moveTo(w * 0.31, -h * 0.72); c.lineTo(w * 0.31, -h * 0.46); c.moveTo(w * 0.16, -h * 0.59); c.lineTo(w * 0.46, -h * 0.59); stroke(c, 1.6);
  // a fork and spade leaning on it
  c.beginPath(); c.moveTo(w + 4, 0); c.lineTo(w + 30, -150); stroke(c, 5, OUT); stroke(c, 3, P.wood);
  c.restore();
}
export function butt(c, x, fill = 0.8) {
  c.save(); c.translate(x, 0);
  c.beginPath(); c.rect(-34, -36, 68, 36); c.fillStyle = '#7a6a50'; c.fill(); stroke(c, 2);
  rrect(c, -30, -150, 60, 114, 8); c.fillStyle = '#3f6b4a'; c.fill(); stroke(c, 2.5);
  for (const y of [-130, -90, -55]) { c.beginPath(); c.moveTo(-30, y); c.lineTo(30, y); stroke(c, 1.4, '#2f5038'); }
  // the level, drawn as a gauge
  rrect(c, 16, -142, 8, 98, 3); c.fillStyle = '#cfe6ea'; c.fill(); stroke(c, 1.4);
  const lh = 94 * fill; c.fillStyle = P.water; c.fillRect(17, -45 - lh, 6, lh);
  c.beginPath(); c.rect(-30, -30, 14, 7); c.fillStyle = '#d8b54a'; c.fill(); stroke(c, 1.4);
  c.restore();
}
export function compost(c, x0, x1, t) {
  const bays = 3, w = (x1 - x0) / bays;
  for (let i = 0; i < bays; i++) {
    const bx = x0 + i * w;
    const heap = [70, 52, 38][i];
    c.beginPath(); c.moveTo(bx + 10, 0); c.quadraticCurveTo(bx + w / 2, -heap * 2.2, bx + w - 10, 0); c.closePath();
    c.fillStyle = ['#7d8a42', '#6a4a2a', '#4a3020'][i]; c.fill(); stroke(c, 2);
    for (let j = 0; j < 7; j++) { const px = bx + 20 + hash(i * 9 + j) * (w - 40); c.beginPath(); c.moveTo(px, -10 - hash(j + i) * heap * 0.7); c.lineTo(px + 6, -14 - hash(j * 2 + i) * heap * 0.7); stroke(c, 2, i === 0 ? '#a8c060' : '#8a6a44'); }
    for (const y of [-26, -52, -78]) { c.beginPath(); c.rect(bx + 2, y, w - 4, 10); c.fillStyle = P.wood; c.fill(); stroke(c, 1.6); }
    c.beginPath(); c.rect(bx, -90, 8, 90); c.fillStyle = P.woodDk; c.fill(); stroke(c, 1.6);
  }
  c.beginPath(); c.rect(x1 - 8, -90, 8, 90); c.fillStyle = P.woodDk; c.fill(); stroke(c, 1.6);
  if (t != null && !V.calm) for (let i = 0; i < 2; i++) { const s = (t * 0.3 + i * 0.5) % 1; c.beginPath(); c.moveTo(x0 + w * 0.5 + Math.sin(t + i) * 4, -70 - s * 40); c.quadraticCurveTo(x0 + w * 0.5 + 8, -80 - s * 40, x0 + w * 0.5, -90 - s * 40); stroke(c, 2, `rgba(255,255,255,${0.5 * (1 - s)})`); }
}
// rhubarb (a big crown of leaves) or a currant bush, at the far end
export function perennial(c, x, kind, season) {
  const bare = season === 'winter';
  if (kind === 'rhubarb') {
    if (bare) { ell(c, x, -6, 26, 10, '#b0485a', 1.6); for (let i = 0; i < 3; i++) ell(c, x - 12 + i * 12, -14, 5, 7, '#d0606a', 1.2); return; }
    for (let i = 0; i < 5; i++) {
      const a = -1.2 + i * 0.6, l = 70 + hash(i + x) * 20;
      c.beginPath(); c.moveTo(x, 0); c.quadraticCurveTo(x + Math.sin(a) * l * 0.4, -l * 0.6, x + Math.sin(a) * l * 0.7, -l * 0.85); stroke(c, 6, OUT); stroke(c, 4, '#c0485a');
      ell(c, x + Math.sin(a) * l * 0.8, -l * 0.95, 30, 18, i % 2 ? '#5f8a34' : '#6f9a3f', 2, a * 0.5);
    }
    return;
  }
  c.beginPath(); for (let i = 0; i < 7; i++) { const a = -1 + i * 0.33; c.moveTo(x, 0); c.lineTo(x + Math.sin(a) * 70, -Math.cos(a) * 90); } stroke(c, 3.6, OUT); stroke(c, 2, '#7a5a3a');
  if (!bare) for (let i = 0; i < 14; i++) ell(c, x + (hash(i * 3 + x) - 0.5) * 110, -30 - hash(i * 7 + x) * 60, 11, 9, i % 2 ? '#5f8a34' : '#79a64e', 1.4);
  if (season === 'summer') for (let i = 0; i < 6; i++) ell(c, x + (hash(i * 5 + x) - 0.5) * 80, -26 - hash(i * 11) * 50, 3, 3, '#c0303a', 1);
}
