// The tree and the world around it: a sky per band, cached parallax layers
// of distant gums (pre-rendered once per band, then blitted), the trunk
// with its own bark per band, milestone signs, the best-height ribbon, and
// weather (motes, petals, mist, rain and lightning, stars and fireflies).
import { V, OUT, ell, line, poly, hexA, mix, hash, glow, roundRect, label, clamp } from './gfx.js';
import { W, TRUNK_W, PX_PER_M, BANDS } from './data.js';

export const PAL = {
  gully: { sky: ['#ffcf8f', '#a8e0c4'], far: '#6fae84', mid: '#3f7d5a', bark: '#d8ae82', patch: '#b4855c', leaf: '#5d9c6a', sun: '#fff1b8' },
  canopy: { sky: ['#4fbdf0', '#d2f4ff'], far: '#7cc39a', mid: '#4c9a6a', bark: '#efe3cc', patch: '#c4b398', leaf: '#6aac70', sun: '#fff6c8' },
  mist: { sky: ['#b993dc', '#ffd2e2'], far: '#c2aad6', mid: '#9d86b8', bark: '#d6c8dc', patch: '#a996bc', leaf: '#7fa98a', sun: '#ffe4f0' },
  storm: { sky: ['#33445f', '#75879f'], far: '#3d5d5d', mid: '#294343', bark: '#8b7b6c', patch: '#5d5147', leaf: '#4f7f5e', sun: null },
  stars: { sky: ['#0b1238', '#2e2f70'], far: '#1e2b58', mid: '#121c40', bark: '#8590b8', patch: '#5c6792', leaf: '#4b7c78', sun: '#fdf6d8' },
};
export const TX0 = (W - TRUNK_W) / 2, TX1 = TX0 + TRUNK_W;
const FADE_M = 25; // metres over which one band's look blends into the next

// The band look at a height in metres: { a, b, k } blend from band a to b.
export function lookAt(m) {
  let i = 0; for (let j = 0; j < BANDS.length; j++) if (m >= BANDS[j].from - FADE_M) i = j;
  const b = BANDS[i], k = i === 0 ? 1 : clamp((m - (b.from - FADE_M)) / FADE_M, 0, 1);
  return { a: BANDS[Math.max(0, i - 1)].id, b: b.id, k };
}
export function palAt(m) {
  const { a, b, k } = lookAt(m), A = PAL[a], B = PAL[b];
  const out = {};
  for (const key of Object.keys(B)) out[key] = Array.isArray(B[key]) ? B[key].map((c, i) => mix(A[key][i], c, k)) : (A[key] && B[key] ? mix(A[key], B[key], k) : k > 0.5 ? B[key] : A[key]);
  return out;
}

// ---------- cached layers ----------
const cache = {};
const TILE_H = 640;
function makeLayer(id, depth) {
  const P = PAL[id], R = 2, cv = document.createElement('canvas');
  cv.width = W * R; cv.height = TILE_H * R;
  const c = cv.getContext('2d'), save = V.ctx; c.scale(R, R); V.ctx = c;
  const col = depth ? P.mid : P.far, n = depth ? 7 : 11;
  for (let i = 0; i < n; i++) {
    const side = i % 2, x = side ? W - 20 - hash(i * 7 + depth) * 70 : 20 + hash(i * 7 + depth) * 70;
    const y = (i / n) * TILE_H + hash(i * 3 + depth * 9) * 40;
    for (const yy of [y, y - TILE_H, y + TILE_H]) clump(x, yy, (depth ? 34 : 24) + hash(i + depth) * 14, col, depth, id);
  }
  V.ctx = save;
  return cv;
}
// a gum crown: a thin trunk and a lumpy canopy, flat colour, soft edge
function clump(x, y, r, col, depth, id) {
  const c = V.ctx;
  line(x, y, x + (hash(x) - 0.5) * 10, y + r * 3, depth ? 6 : 4, mix(col, '#000000', 0.15));
  c.fillStyle = col;
  for (let k = 0; k < 6; k++) { const a = (k / 6) * Math.PI * 2; c.beginPath(); c.ellipse(x + Math.cos(a) * r * 0.6, y + Math.sin(a) * r * 0.35, r * 0.6, r * 0.42, 0, 0, Math.PI * 2); c.fill(); }
  c.fillStyle = hexA('#ffffff', id === 'stars' || id === 'storm' ? 0.04 : 0.1);
  c.beginPath(); c.ellipse(x - r * 0.2, y - r * 0.25, r * 0.5, r * 0.25, 0, 0, Math.PI * 2); c.fill();
}
function makeBark(id) {
  const P = PAL[id], R = 2, cv = document.createElement('canvas');
  cv.width = TRUNK_W * R; cv.height = TILE_H * R;
  const c = cv.getContext('2d'), save = V.ctx; c.scale(R, R); V.ctx = c;
  const g = c.createLinearGradient(0, 0, TRUNK_W, 0);
  g.addColorStop(0, mix(P.bark, '#000000', 0.25)); g.addColorStop(0.3, P.bark); g.addColorStop(0.55, mix(P.bark, '#ffffff', 0.12)); g.addColorStop(1, mix(P.bark, '#000000', 0.32));
  c.fillStyle = g; c.fillRect(0, 0, TRUNK_W, TILE_H);
  // peeling bark patches, gum-tree style
  for (let i = 0; i < 22; i++) {
    const x = 10 + hash(i * 13) * (TRUNK_W - 20), y = hash(i * 29) * TILE_H, w = 10 + hash(i * 5) * 26, h = 24 + hash(i * 3) * 60;
    for (const yy of [y, y - TILE_H, y + TILE_H]) {
      c.fillStyle = hexA(P.patch, 0.55); c.beginPath(); c.ellipse(x, yy, w / 2, h / 2, (hash(i) - 0.5) * 0.3, 0, Math.PI * 2); c.fill();
      c.strokeStyle = hexA('#000000', 0.12); c.lineWidth = 1.5; c.stroke();
    }
  }
  // long grain lines
  c.strokeStyle = hexA('#000000', 0.1); c.lineWidth = 1.5;
  for (let i = 0; i < 9; i++) { const x = 8 + i * (TRUNK_W - 16) / 8 + (hash(i) - 0.5) * 6; c.beginPath(); c.moveTo(x, 0); c.bezierCurveTo(x + 5, TILE_H * 0.33, x - 5, TILE_H * 0.66, x, TILE_H); c.stroke(); }
  V.ctx = save;
  return cv;
}
export function warm(ids) { for (const id of ids) if (!cache[id]) cache[id] = { far: makeLayer(id, 0), mid: makeLayer(id, 1), bark: makeBark(id) }; }

function tiled(img, w, x, scroll, H, alpha) {
  const c = V.ctx; if (alpha <= 0) return;
  c.globalAlpha = alpha;
  const off = ((scroll % TILE_H) + TILE_H) % TILE_H;
  for (let y = off - TILE_H; y < H; y += TILE_H) c.drawImage(img, x, y, w, TILE_H);
  c.globalAlpha = 1;
}

// ---------- weather ----------
const wx = [];
function seedWeather(H) { wx.length = 0; for (let i = 0; i < 60; i++) wx.push({ x: Math.random() * W, y: Math.random() * H, s: Math.random(), p: Math.random() * 6 }); }
let lightning = 0, nextBolt = 4;

// ---------- the whole background ----------
// h: world px climbed, H: stage height, t: seconds, dt for weather
export function drawSky(h, H, t, dt, pulse) {
  const c = V.ctx, m = h / PX_PER_M, P = palAt(m), look = lookAt(m);
  warm([look.a, look.b]);
  const g = c.createLinearGradient(0, 0, 0, H);
  g.addColorStop(0, P.sky[0]); g.addColorStop(1, P.sky[1]);
  c.fillStyle = g; c.fillRect(0, 0, W, H);
  // sun or moon, throbbing a little on the beat
  const starK = look.b === 'stars' ? look.k : 0, stormK = look.b === 'storm' ? look.k : look.a === 'storm' ? 1 - look.k : 0;
  if (starK > 0) for (let i = 0; i < 40; i++) { const tw = 0.5 + 0.5 * Math.sin(t * 2 + i * 1.7); ell(hash(i) * W, hash(i * 3.1) * H * 0.9, 0.8 + hash(i * 5) * 1.2, 0.8 + hash(i * 5) * 1.2, hexA('#ffffff', starK * (0.3 + tw * 0.6))); }
  if (P.sun) {
    const sx = W - 64, sy = 78, r = 26 + pulse * 2;
    glow(sx, sy, 90, P.sun, 0.45 * (1 - stormK));
    ell(sx, sy, r, r, hexA(P.sun, 1 - stormK), 0);
    if (starK > 0.5) for (const [cx, cy, cr] of [[-8, -6, 5], [6, 4, 7], [-4, 10, 3.5]]) ell(sx + cx, sy + cy, cr, cr, hexA('#c9c0a0', 0.5 * starK)); // the moon's seas
  }
  // distant gums, two depths, crossfaded between bands
  const A = cache[look.a], B = cache[look.b];
  tiled(A.far, W, 0, h * 0.12, H, 1); tiled(B.far, W, 0, h * 0.12, H, look.k);
  tiled(A.mid, W, 0, h * 0.3, H, 1); tiled(B.mid, W, 0, h * 0.3, H, look.k);
  // mist band: slow fog sheets
  const mistK = look.b === 'mist' ? look.k : look.a === 'mist' ? 1 - look.k : 0;
  if (mistK > 0) for (let i = 0; i < 4; i++) { const y = ((i * 190 + h * 0.2 + t * 8) % (H + 200)) - 100; c.fillStyle = hexA('#ffffff', 0.16 * mistK); c.beginPath(); c.ellipse(W / 2 + Math.sin(t * 0.3 + i) * 60, y, W * 0.8, 38, 0, 0, Math.PI * 2); c.fill(); }
  // the ground at the very bottom of the climb
  const groundY = H - 175 + h + 60;
  if (groundY < H + 40) {
    c.fillStyle = '#3d6b3f'; c.fillRect(0, groundY, W, H - groundY + 40);
    for (let i = 0; i < 14; i++) fern(i * 28 + 8, groundY + 6, 1 + hash(i) * 0.5);
  }
  return P;
}
function fern(x, y, s) {
  const c = V.ctx; c.save(); c.translate(x, y); c.scale(s, s);
  for (let i = -2; i <= 2; i++) { c.save(); c.rotate(i * 0.35); c.beginPath(); c.moveTo(0, 0); c.quadraticCurveTo(i * 4, -20, i * 8, -30); c.lineWidth = 4; c.strokeStyle = '#2f5a31'; c.stroke(); c.lineWidth = 2; c.strokeStyle = '#6fbf5f'; c.stroke(); c.restore(); }
  c.restore();
}

// The trunk, scrolled by h; milestone signs every 100 m and a ribbon at
// your best height. ky: the koala's screen y.
export function drawTrunk(h, H, ky, best, t) {
  const c = V.ctx, m = h / PX_PER_M, look = lookAt(m), A = cache[look.a], B = cache[look.b];
  const scroll = h; // trunk moves 1:1 with the climb
  tiled(A.bark, TRUNK_W, TX0, scroll, H, 1); tiled(B.bark, TRUNK_W, TX0, scroll, H, look.k);
  line(TX0, -10, TX0, H + 10, 3); line(TX1, -10, TX1, H + 10, 3);
  // signs: world height y -> screen ky - (y - h)
  const top = h + ky + 40, bottom = h - (H - ky) - 40;
  for (let mm = Math.ceil(bottom / PX_PER_M / 100) * 100; mm * PX_PER_M < top; mm += 100) {
    if (mm <= 0) continue;
    const sy = ky - (mm * PX_PER_M - h);
    c.save(); c.translate(W / 2, sy); c.rotate(-0.03);
    roundRect(-30, -13, 60, 26, 6); c.fillStyle = '#f3d9a4'; c.fill(); c.lineWidth = 3; c.strokeStyle = OUT; c.stroke();
    line(-24, 13, -24, 18, 3); line(24, 13, 24, 18, 3);
    label(mm + ' m', 0, 1, 13, '#7a4a1f', 'center', 900);
    c.restore();
  }
  if (best > 0) {
    const sy = ky - (best * PX_PER_M - h);
    if (sy > -30 && sy < H + 30) {
      c.fillStyle = '#ffcf5a'; c.fillRect(TX0, sy - 5, TRUNK_W, 10);
      c.strokeStyle = OUT; c.lineWidth = 2.5; c.strokeRect(TX0, sy - 5, TRUNK_W, 10);
      const fx = TX1 - 18, wave = Math.sin(t * 6) * 3;
      line(fx, sy, fx, sy - 34, 3);
      poly([[fx, sy - 34], [fx + 26, sy - 28 + wave], [fx, sy - 20]], '#ff5c5c', 2.5);
      label('BEST', TX0 + 30, sy, 10, '#fff7e8', 'center', 900);
    }
  }
}

// Weather in front of the scene: motes, petals, rain and lightning, fireflies.
export function drawWeather(h, H, t, dt, v) {
  const c = V.ctx, m = h / PX_PER_M, look = lookAt(m), id = look.b, k = look.k;
  if (!wx.length) seedWeather(H);
  const n = V.reduced ? 14 : wx.length;
  for (let i = 0; i < n; i++) {
    const p = wx[i];
    if (id === 'rain' || id === 'storm') {
      p.y += (520 + p.s * 200) * dt + v * dt * 0.3; p.x -= 120 * dt;
      if (p.y > H) { p.y = -20; p.x = Math.random() * (W + 80); } if (p.x < -20) p.x = W + 20;
      line(p.x, p.y, p.x + 4, p.y - 14, 1.6, hexA('#d8e6ff', 0.55 * k));
    } else {
      p.y += (id === 'stars' ? 6 : 18 + p.s * 20) * dt + v * dt * 0.5; p.x += Math.sin(t + p.p) * 12 * dt;
      if (p.y > H + 10) { p.y = -10; p.x = Math.random() * W; }
      if (id === 'gully') ell(p.x, p.y, 1.4 + p.s, 1.4 + p.s, hexA('#fff6c8', 0.5 * k));
      else if (id === 'canopy') { c.save(); c.translate(p.x, p.y); c.rotate(t * 2 + p.p); ell(0, 0, 3, 1.6, hexA(i % 3 ? '#ff8fb1' : '#ffe066', 0.8 * k)); c.restore(); }
      else if (id === 'mist') ell(p.x, p.y, 2 + p.s * 2, 2 + p.s * 2, hexA('#ffffff', 0.25 * k));
      else if (id === 'stars' && i < 24) { const g = 0.5 + 0.5 * Math.sin(t * 3 + p.p * 3); glow(p.x, p.y, 8, '#fff06a', 0.5 * g * k); ell(p.x, p.y, 1.4, 1.4, hexA('#fffbd0', g * k)); }
    }
  }
  // storm: the odd lightning flash
  if (id === 'storm' && k > 0.5) {
    nextBolt -= dt; if (nextBolt <= 0) { lightning = 1; nextBolt = 4 + Math.random() * 6; }
  }
  if (lightning > 0) {
    if (!V.reduced) { c.fillStyle = hexA('#ffffff', lightning * 0.35); c.fillRect(0, 0, W, H); }
    lightning = Math.max(0, lightning - dt * 3);
    return lightning > 0.95;
  }
  return false;
}
export function resetWeather(H) { seedWeather(H); lightning = 0; nextBolt = 4; }
