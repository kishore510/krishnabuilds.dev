// The harbour and the sky the tower climbs into. The sky blends through the
// four bands (day, golden roofs, sunset clouds, night); the far town (cached
// once per scale, a day and a night copy), the harbour water and a moored
// steamer move slower than the tower (parallax); clouds and stars come in
// as it climbs.
import { V, OUT, ell, line, poly, roundRect, glow, hexA, mix, hash, clamp } from './gfx.js';
import { BANDS } from './data.js';
import { gull } from './art.js';

// a band position as a float (0 = The Quay … 3 = Star Freight), from crates stacked
export function bandF(n) {
  for (let i = BANDS.length - 1; i >= 0; i--) {
    if (n >= BANDS[i].at) { const nx = BANDS[i + 1]; return nx ? i + clamp((n - BANDS[i].at - (nx.at - BANDS[i].at) + 6) / 6, 0, 1) : i; }
  }
  return 0;
}
const skyAt = (f, j) => { const i = Math.floor(f), t = f - i, a = BANDS[Math.min(i, 3)].sky[j], b = BANDS[Math.min(i + 1, 3)].sky[j]; return mix(a, b, t); };

let town = { k: 0, day: null, night: null };
function buildTown() {
  const k = V.k || 1;
  if (town.k === k) return;
  const mk = (night) => {
    const cv = document.createElement('canvas'); cv.width = Math.ceil(V.W * k); cv.height = Math.ceil(130 * k);
    const c = cv.getContext('2d'), save = V.ctx; V.ctx = c; c.scale(k, k);
    const base = 128, COL = night ? ['#3b3570', '#4a3f80', '#2f2b5e', '#55408a'] : ['#ff8fab', '#ffd166', '#8ecae6', '#7ae582', '#f4a261', '#c77dff'];
    let x = 40, i = 0;
    while (x < V.W + 20) {
      const w = 22 + hash(i) * 22, h = 34 + hash(i + 9) * 52, col = COL[i % COL.length];
      roundRect(x, base - h, w, h, 2); c.fillStyle = col; c.fill(); c.lineWidth = 2; c.strokeStyle = OUT; c.stroke();
      if (hash(i + 3) > 0.45) poly([[x - 2, base - h], [x + w / 2, base - h - 12 - hash(i + 5) * 10], [x + w + 2, base - h]], night ? '#2a2550' : '#d1495b', 2);
      for (let wy = base - h + 8; wy < base - 10; wy += 12) for (let wx = x + 5; wx < x + w - 6; wx += 9) {
        const lit = night ? hash(wx * 3 + wy) > 0.45 : false;
        c.fillStyle = lit ? '#ffe27a' : hexA(OUT, 0.35); c.fillRect(wx, wy, 4, 6);
      }
      x += w + 1; i++;
    }
    // a lighthouse on the point
    poly([[12, base], [17, base - 92], [29, base - 92], [34, base]], night ? '#e8e4ff' : '#ffffff', 2);
    for (let s = 0; s < 3; s++) poly([[13.5 + s * 1.6, base - 14 - s * 28], [32.5 - s * 1.6, base - 14 - s * 28], [32 - s * 1.6, base - 26 - s * 28], [14 + s * 1.6, base - 26 - s * 28]], '#e63946');
    roundRect(14, base - 104, 18, 13, 3); c.fillStyle = night ? '#fff3a0' : '#bfe9ff'; c.fill(); c.lineWidth = 2; c.strokeStyle = OUT; c.stroke();
    poly([[12, base - 104], [23, base - 114], [34, base - 104]], '#2a2550', 2);
    V.ctx = save; return cv;
  };
  town = { k, day: mk(false), night: mk(true) };
}

// sky, sun or moon, stars, far town and harbour, clouds and gulls; `groundY`
// is the quay's top on screen, `camY` how far the camera has climbed
export function drawBackdrop(camY, f, groundY, beat) {
  const c = V.ctx, H = V.H, W = V.W;
  buildTown();
  const g = c.createLinearGradient(0, 0, 0, H);
  g.addColorStop(0, skyAt(f, 0)); g.addColorStop(1, skyAt(f, 1));
  c.fillStyle = g; c.fillRect(0, 0, W, H);
  // stars at night, twinkling
  const night = clamp(f - 2.2, 0, 1);
  if (night > 0) for (let i = 0; i < 70; i++) {
    const sx = hash(i) * W, sy = (hash(i + 50) * H * 1.3 + camY * 0.04) % (H * 0.9), tw = 0.5 + 0.5 * Math.sin(V.clock * (1 + hash(i + 7) * 3) + i);
    c.globalAlpha = night * (0.4 + tw * 0.6); ell(sx, sy, 1 + hash(i + 3) * 1.3, 1 + hash(i + 3) * 1.3, '#ffffff');
  }
  c.globalAlpha = 1;
  // the sun sets as the tower climbs; the moon rises over the stars
  const sunY = 150 + f * 120 + camY * 0.02;
  if (f < 2.9) { glow(270, sunY, 80 + beat * 6, '#fff1a8', 0.6 * (1 - night)); ell(270, sunY, 26 + beat * 1.5, 26 + beat * 1.5, mix('#ffe066', '#ff5d2e', clamp(f / 2.4, 0, 1)), 2.5); ell(262, sunY - 8, 8, 6, 'rgba(255,255,255,0.55)'); }
  if (night > 0) { c.globalAlpha = night; glow(90, 150, 70, '#dfe4ff', 0.4); ell(90, 150, 20, 20, '#f4f1ff', 2.5); ell(97, 144, 16, 16, skyAt(f, 0)); c.globalAlpha = 1; }
  // far town, harbour water and the steamer (parallax)
  const townY = groundY - 40 - camY * (1 - 0.35);
  if (townY - 130 < H) {
    const k = town.k;
    c.globalAlpha = 1 - night; c.drawImage(town.day, 0, townY - 128, town.day.width / k, town.day.height / k);
    if (night > 0) { c.globalAlpha = night; c.drawImage(town.night, 0, townY - 128, town.night.width / k, town.night.height / k); }
    c.globalAlpha = 1;
    // a soft haze over the town in the sky's colour
    c.fillStyle = hexA(skyAt(f, 1), 0.25); c.fillRect(0, townY - 128, W, 128);
    const wg = c.createLinearGradient(0, townY, 0, townY + 120);
    wg.addColorStop(0, mix('#2c7fb8', '#1b1f4a', night)); wg.addColorStop(1, mix('#1d5f91', '#12153a', night));
    c.fillStyle = wg; c.fillRect(0, townY, W, Math.max(0, H - townY));
    c.strokeStyle = hexA('#ffffff', 0.35); c.lineWidth = 1.5;
    for (let i = 0; i < 6; i++) { const wy = townY + 8 + i * 12, off = (V.clock * (10 + i * 4) + i * 40) % 60; c.beginPath(); for (let x = -60 + off; x < W; x += 60) { c.moveTo(x, wy); c.lineTo(x + 18, wy); } c.stroke(); }
    steamer(70, townY + 26 + (groundY - townY) * 0.25, night, beat);
  }
  // clouds from the roofs up
  const cl = clamp(f - 0.6, 0, 1.6);
  if (cl > 0) for (let i = 0; i < 26; i++) {
    // parallax 0.55: an object at height hv sits at groundY - hv - camY * (1 - p)
    const hv = 260 + i * 150, x = ((hash(i) * (W + 160) + V.clock * (6 + hash(i + 2) * 10)) % (W + 160)) - 80;
    const y = groundY - hv - camY * 0.45;
    if (y < -60 || y > H + 60) continue;
    cloud(x, y, 0.7 + hash(i + 4) * 0.8, Math.min(1, cl) * (night ? 0.55 : 0.9), night);
  }
  // gulls by day
  if (f < 1.8) for (let i = 0; i < 3; i++) {
    const t = V.clock * (0.25 + i * 0.07) + i * 3, x = ((t * 60) % (W + 120)) - 60, y = 110 + i * 70 + Math.sin(t * 1.7) * 14;
    c.globalAlpha = clamp(1.8 - f, 0, 1); gull(x, y, 0.8 + i * 0.15, V.clock * 7 + i * 2); c.globalAlpha = 1;
  }
}
function cloud(x, y, s, a, night) {
  const c = V.ctx; c.globalAlpha = a;
  const col = night ? '#5b56a0' : '#ffffff', sh = night ? '#3b3a78' : '#ffd9c2';
  ell(x, y + 6 * s, 40 * s, 12 * s, sh);
  ell(x - 20 * s, y, 18 * s, 13 * s, col); ell(x + 2 * s, y - 8 * s, 22 * s, 17 * s, col); ell(x + 24 * s, y, 17 * s, 12 * s, col); ell(x, y + 3 * s, 38 * s, 10 * s, col);
  c.globalAlpha = 1;
}
function steamer(x, y, night, beat) {
  const c = V.ctx;
  poly([[x - 60, y - 14], [x + 66, y - 14], [x + 54, y + 6], [x - 50, y + 6]], '#30343f', 2.5);
  c.fillStyle = '#e63946'; c.fillRect(x - 56, y - 2, 110, 4);
  roundRect(x - 34, y - 30, 58, 16, 3); c.fillStyle = '#fff1d0'; c.fill(); c.lineWidth = 2; c.strokeStyle = OUT; c.stroke();
  for (let i = 0; i < 5; i++) ell(x - 26 + i * 11, y - 22, 2.5, 2.5, night ? '#ffe27a' : '#8ecae6', 1);
  roundRect(x + 2, y - 48, 12, 18, 2); c.fillStyle = '#ffb703'; c.fill(); c.lineWidth = 2; c.stroke();
  c.fillStyle = OUT; c.fillRect(x + 2, y - 48, 12, 4);
  if (!V.reduced) for (let i = 0; i < 4; i++) { const t = (V.clock * 0.6 + i / 4) % 1; c.globalAlpha = (1 - t) * 0.5; ell(x + 8 - t * 40, y - 54 - t * 40, 5 + t * 12, 4 + t * 9, night ? '#8a86c0' : '#ffffff'); }
  c.globalAlpha = 1;
}

// the quay the plinth stands on, and the harbour in front of it
export function drawQuay(groundY, f, beat) {
  const c = V.ctx, W = V.W, H = V.H, night = clamp(f - 2.2, 0, 1);
  if (groundY > H + 10) return;
  // stone face
  c.fillStyle = mix('#b9a48a', '#4c4768', night); c.fillRect(0, groundY, W, 40);
  c.fillStyle = mix('#d6c3a5', '#625c85', night); c.fillRect(0, groundY, W, 7);
  c.strokeStyle = hexA(OUT, 0.35); c.lineWidth = 1.2;
  for (let r = 0; r < 2; r++) for (let x = (r % 2) * 18; x < W; x += 36) { c.strokeRect(x, groundY + 7 + r * 16, 36, 16); }
  line(0, groundY, W, groundY, 3);
  // bollards and a rope
  for (const bx of [36, 300]) { roundRect(bx - 7, groundY - 14, 14, 14, 4); c.fillStyle = '#3b3f4c'; c.fill(); c.lineWidth = 2; c.strokeStyle = OUT; c.stroke(); ell(bx, groundY - 14, 9, 3.5, '#525866', 2); }
  c.strokeStyle = '#c9a26b'; c.lineWidth = 3; c.beginPath(); c.moveTo(36, groundY - 8); c.quadraticCurveTo(60, groundY + 30, 10, groundY + 60); c.stroke();
  // water in front, bobbing with the beat
  const wy = groundY + 40, wg = c.createLinearGradient(0, wy, 0, H);
  wg.addColorStop(0, mix('#2a8fd0', '#1f2560', night)); wg.addColorStop(1, mix('#145a8c', '#0f1236', night));
  c.fillStyle = wg; c.fillRect(0, wy, W, Math.max(0, H - wy + 20));
  c.fillStyle = hexA('#ffffff', 0.18); c.fillRect(0, wy, W, 3);
  c.strokeStyle = hexA('#ffffff', 0.45); c.lineWidth = 2;
  for (let i = 0; i < 5; i++) {
    const yy = wy + 12 + i * 16 + beat * 1.5, off = (V.clock * (16 + i * 5) + i * 23) % 48;
    c.beginPath(); for (let x = -48 + off; x < W; x += 48) { c.moveTo(x, yy); c.quadraticCurveTo(x + 6, yy - 4, x + 12, yy); } c.stroke();
  }
}
