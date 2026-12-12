// The market behind the stall, cached once per size and market: sky, moon,
// rooftops, a lane of lit stalls, wet cobbles and crates; your own awning at
// the top and your counter (board, knife, bowls, wok) at the bottom. Live on
// top of it: string lights and paper lanterns that sway to the music's beat,
// and steam off the wok. Each night is at one of four markets, in turn.
import { V, OUT, hexA } from './gfx.js';
import { W, COUNTER } from './data.js';

export const MARKETS = [
  { name: 'Lantern Lane', sky: ['#22185a', '#5a2a78', '#c4507a', '#ff9a6a'], roof: '#3a1f5e', lane: ['#5a2a5e', '#a24a68'], awning: '#ff5a4a', moon: true },
  { name: 'Harbour Steps', sky: ['#0f2350', '#214a7a', '#3a8aa0', '#f0b070'], roof: '#1d3358', lane: ['#24385a', '#3f6a7a'], awning: '#2f8fe0', moon: false },
  { name: 'Temple Row', sky: ['#2a0f3a', '#6a1f4a', '#c8443a', '#ffb050'], roof: '#401a3a', lane: ['#5a2438', '#a8483a'], awning: '#f0a020', moon: true },
  { name: 'Rooftop Bazaar', sky: ['#121a3a', '#2a2a6a', '#6a4aa0', '#ff8ab0'], roof: '#262350', lane: ['#3a2a60', '#7a4a8a'], awning: '#3fbf7a', moon: false },
];
export const marketFor = (night) => MARKETS[(Math.max(1, night) - 1) % MARKETS.length];
export const BULBS = ['#ffd24a', '#ff7a4a', '#7ae0ff', '#ff8ad6', '#b6ff6a'];
const TAU = Math.PI * 2;
let cache = null;

function seeded(seed) { let a = seed; return () => { a = (a * 16807) % 2147483647; return a / 2147483647; }; }
function ell(g, x, y, rx, ry) { g.beginPath(); g.ellipse(x, y, rx, ry, 0, 0, TAU); }

export function backdrop(H, market) {
  const key = H + market.name;
  if (cache && cache.key === key) return cache.cv;
  const k = 2, cv = document.createElement('canvas'); cv.width = W * k; cv.height = H * k;
  const g = cv.getContext('2d'); g.scale(k, k);
  const R = seeded(7 + market.name.length * 31), rnd = (a, b) => a + R() * (b - a), pick = (a) => a[Math.floor(R() * a.length)];
  const sky = g.createLinearGradient(0, 0, 0, H); market.sky.forEach((c, i) => sky.addColorStop([0, 0.4, 0.75, 1][i], c));
  g.fillStyle = sky; g.fillRect(0, 0, W, H);
  g.fillStyle = '#fff'; for (let i = 0; i < 50; i++) { g.globalAlpha = R() * 0.6 + 0.2; g.fillRect(R() * W, R() * H * 0.35, 1.3, 1.3); } g.globalAlpha = 1;
  if (market.moon) {
    const mg = g.createRadialGradient(W * 0.74, H * 0.2, 4, W * 0.74, H * 0.2, 70); mg.addColorStop(0, 'rgba(255,240,200,.5)'); mg.addColorStop(1, 'rgba(255,240,200,0)'); g.fillStyle = mg; g.fillRect(0, 0, W, H * 0.5);
    ell(g, W * 0.74, H * 0.2, 22, 22); g.fillStyle = '#fff1c8'; g.fill(); g.lineWidth = 2.5; g.strokeStyle = OUT; g.stroke();
    ell(g, W * 0.74 - 6, H * 0.2 - 5, 5, 4); g.fillStyle = '#f3dca0'; g.fill();
  } else {
    // a harbour or a rooftop: a few far lanterns floating up instead of a moon
    for (let i = 0; i < 9; i++) { const x = rnd(20, W - 20), y = rnd(H * 0.12, H * 0.38), s = rnd(2, 4); const lg = g.createRadialGradient(x, y, 0, x, y, s * 4); lg.addColorStop(0, 'rgba(255,190,90,.7)'); lg.addColorStop(1, 'rgba(255,150,60,0)'); g.fillStyle = lg; g.fillRect(x - s * 4, y - s * 4, s * 8, s * 8); g.fillStyle = '#ffc860'; g.fillRect(x - s / 2, y - s * 0.7, s, s * 1.3); }
  }
  // far rooftops
  let x = -10; const base = H * 0.52;
  while (x < W + 10) {
    const w = rnd(34, 60), h = rnd(70, 170); g.fillStyle = market.roof;
    g.fillRect(x, base - h, w, h + 60);
    g.beginPath(); g.moveTo(x - 6, base - h); g.quadraticCurveTo(x + w / 2, base - h - 16, x + w + 6, base - h); g.fill();
    for (let wy = base - h + 10; wy < base - 8; wy += 14) for (let wx = x + 6; wx < x + w - 8; wx += 11) if (R() < 0.35) { g.fillStyle = pick(['rgba(255,200,120,.7)', 'rgba(255,150,120,.6)', 'rgba(150,220,255,.5)']); g.fillRect(wx, wy, 5, 7); g.fillStyle = market.roof; }
    x += w + rnd(2, 8);
  }
  // a lane of stalls
  const awn = [['#ff6b4a', '#fff0d0'], ['#3aa8ff', '#fff0d0'], ['#ffc23a', '#7a2a5a'], ['#5fd07a', '#fff0d0']];
  x = -30; let n = 0;
  while (x < W + 20) {
    const w = rnd(84, 104), top = H * 0.5 + rnd(-6, 6), [a, b] = awn[n++ % 4];
    const gl = g.createRadialGradient(x + w / 2, top + 50, 5, x + w / 2, top + 50, w * 0.8); gl.addColorStop(0, 'rgba(255,200,110,.9)'); gl.addColorStop(1, 'rgba(255,140,60,0)');
    g.fillStyle = gl; g.fillRect(x - 30, top - 30, w + 60, 170);
    g.fillStyle = '#4a2448'; g.fillRect(x + 4, top + 6, 5, 110); g.fillRect(x + w - 9, top + 6, 5, 110);
    g.fillStyle = '#ffe2a0'; g.fillRect(x + 10, top + 14, w - 20, 40);
    for (let i = 0; i < 6; i++) { g.fillStyle = ['#d8282b', '#4fb33a', '#ffd13a', '#8a5532', '#ff8a1f', '#c75a93'][(i + n) % 6]; ell(g, x + 18 + (i * (w - 36)) / 5, top + 50, 6.5, 6); g.fill(); g.lineWidth = 1.2; g.strokeStyle = OUT; g.stroke(); }
    g.fillStyle = '#7a4a30'; g.fillRect(x + 6, top + 56, w - 12, 10); g.strokeStyle = OUT; g.lineWidth = 2; g.strokeRect(x + 6, top + 56, w - 12, 10);
    const sw = w / 6; for (let i = 0; i < 6; i++) { g.fillStyle = i % 2 ? b : a; g.beginPath(); g.moveTo(x + i * sw, top - 14); g.lineTo(x + (i + 1) * sw, top - 14); g.lineTo(x + (i + 1) * sw, top + 4); g.arc(x + (i + 0.5) * sw, top + 4, sw / 2, 0, Math.PI); g.closePath(); g.fill(); g.lineWidth = 1.5; g.strokeStyle = OUT; g.stroke(); }
    x += w + rnd(6, 14);
  }
  // the lane: wet cobbles catching the stall light
  const fy0 = H * 0.5 + 118, fy1 = H - COUNTER + 20;
  const lg = g.createLinearGradient(0, fy0, 0, fy1); lg.addColorStop(0, market.lane[0]); lg.addColorStop(1, market.lane[1]);
  g.fillStyle = lg; g.fillRect(0, fy0, W, fy1 - fy0); g.fillStyle = OUT; g.fillRect(0, fy0 - 1, W, 2);
  for (let r = 0; r < 9; r++) {
    const t0 = r / 9, t1 = (r + 1) / 9, ya = fy0 + (fy1 - fy0) * t0 * t0, yb = fy0 + (fy1 - fy0) * t1 * t1, m = 6 + r;
    for (let i = 0; i < m; i++) {
      const off = (r % 2) * 0.5, xa = ((i + off) / m) * W, xb = ((i + 1 + off) / m) * W;
      g.fillStyle = `rgba(${R() < 0.5 ? '255,190,150' : '40,10,40'},${0.05 + R() * 0.06})`;
      g.beginPath(); g.roundRect(xa + 1.5, ya + 1, xb - xa - 3, Math.max(1, yb - ya - 2), 3); g.fill();
    }
  }
  for (let i = 0; i < 4; i++) {
    const rx = 45 + i * 95, col = ['255,107,74', '58,168,255', '255,194,58', '95,208,122'][i];
    const rg = g.createLinearGradient(0, fy0, 0, fy0 + 120); rg.addColorStop(0, `rgba(${col},.32)`); rg.addColorStop(1, `rgba(${col},0)`);
    g.fillStyle = rg; ell(g, rx, fy0 + 40, 26, 60); g.fill();
    const wg = g.createLinearGradient(0, fy0, 0, fy0 + 90); wg.addColorStop(0, 'rgba(255,220,150,.4)'); wg.addColorStop(1, 'rgba(255,220,150,0)');
    g.fillStyle = wg; g.fillRect(rx - 18, fy0, 36, 90);
  }
  for (const [cx, cy, col] of [[-6, fy1 - 64, '#d8282b'], [W - 66, fy1 - 70, '#ffd13a'], [W - 40, fy1 - 40, '#4fb33a']]) {
    g.fillStyle = '#b8743c'; g.fillRect(cx, cy, 72, 40); g.lineWidth = 2.5; g.strokeStyle = OUT; g.strokeRect(cx, cy, 72, 40);
    g.strokeStyle = 'rgba(60,25,10,.6)'; g.lineWidth = 1.5; for (const yy of [13, 26]) { g.beginPath(); g.moveTo(cx, cy + yy); g.lineTo(cx + 72, cy + yy); g.stroke(); }
    for (let i = 0; i < 6; i++) { ell(g, cx + 8 + i * 11.5, cy - 2 - (i % 2) * 4, 7, 6.5); g.fillStyle = col; g.fill(); g.lineWidth = 1.8; g.strokeStyle = OUT; g.stroke(); }
  }
  // your counter
  const y = H - COUNTER;
  g.fillStyle = '#d99a5c'; g.beginPath(); g.moveTo(-10, y + 40); g.lineTo(8, y); g.lineTo(W - 8, y); g.lineTo(W + 10, y + 40); g.closePath(); g.fill(); g.lineWidth = 3; g.strokeStyle = OUT; g.stroke();
  g.strokeStyle = 'rgba(120,60,20,.3)'; g.lineWidth = 1.2; for (let i = 1; i < 4; i++) { g.beginPath(); g.moveTo(0, y + i * 10); g.lineTo(W, y + i * 10); g.stroke(); }
  g.fillStyle = OUT; g.beginPath(); g.roundRect(W * 0.27, y + 9, W * 0.46, 28, 8); g.fill();
  g.fillStyle = '#f2d29a'; g.beginPath(); g.roundRect(W * 0.27, y + 5, W * 0.46, 28, 8); g.fill(); g.lineWidth = 2.5; g.stroke();
  g.strokeStyle = 'rgba(160,100,40,.35)'; g.lineWidth = 1; for (let i = 0; i < 3; i++) { g.beginPath(); g.moveTo(W * 0.3, y + 13 + i * 7); g.lineTo(W * 0.7, y + 13 + i * 7); g.stroke(); }
  g.save(); g.translate(W * 0.5, y + 19); g.rotate(-0.06);
  g.fillStyle = '#e8eef5'; g.beginPath(); g.moveTo(-50, -5); g.lineTo(18, -7); g.lineTo(18, 5); g.quadraticCurveTo(-30, 6, -55, 2); g.closePath(); g.fill(); g.lineWidth = 2; g.strokeStyle = OUT; g.stroke();
  g.fillStyle = '#fff'; g.fillRect(-40, -4, 50, 2);
  g.fillStyle = '#7a3a2a'; g.beginPath(); g.roundRect(18, -5, 34, 10, 4); g.fill(); g.stroke(); g.fillStyle = '#e8c070'; ell(g, 28, 0, 1.6, 1.6); g.fill(); ell(g, 42, 0, 1.6, 1.6); g.fill();
  g.restore();
  for (const [bx, col] of [[30, '#d8282b'], [70, '#9be15d']]) {
    g.beginPath(); g.moveTo(bx - 17, y + 12); g.quadraticCurveTo(bx - 15, y + 34, bx, y + 34); g.quadraticCurveTo(bx + 15, y + 34, bx + 17, y + 12); g.closePath();
    g.fillStyle = '#5fb8e8'; g.fill(); g.lineWidth = 2.2; g.strokeStyle = OUT; g.stroke();
    for (let i = 0; i < 5; i++) { ell(g, bx - 10 + i * 5, y + 11 - (i % 2) * 3, 4, 3); g.fillStyle = col; g.fill(); g.lineWidth = 1; g.stroke(); }
    g.fillStyle = '#fff'; g.globalAlpha = 0.4; g.fillRect(bx - 12, y + 18, 3, 8); g.globalAlpha = 1;
  }
  const wx = W - 48;
  ell(g, wx, y + 14, 30, 9); g.fillStyle = '#3a3a48'; g.fill(); g.lineWidth = 2.5; g.strokeStyle = OUT; g.stroke();
  g.beginPath(); g.ellipse(wx, y + 14, 30, 9, 0, 0, Math.PI); g.quadraticCurveTo(wx, y + 44, wx - 30, y + 14); g.fillStyle = '#26262f'; g.fill(); g.stroke();
  g.fillStyle = '#ff9a2e'; for (let i = 0; i < 6; i++) { ell(g, wx - 15 + i * 6, y + 12 + (i % 2) * 2, 3.5, 2.5); g.fill(); }
  g.fillStyle = '#2a2a30'; g.fillRect(wx + 28, y + 9, 22, 6); g.strokeRect(wx + 28, y + 9, 22, 6);
  const fy = y + 40;
  const fg = g.createLinearGradient(0, fy, 0, H); fg.addColorStop(0, '#a8622e'); fg.addColorStop(1, '#6a3a1c'); g.fillStyle = fg; g.fillRect(0, fy, W, H - fy);
  g.strokeStyle = 'rgba(40,15,10,.4)'; g.lineWidth = 2; for (let px = 30; px < W; px += 50) { g.beginPath(); g.moveTo(px, fy); g.lineTo(px, H); g.stroke(); }
  g.fillStyle = OUT; g.fillRect(0, fy - 2, W, 4);
  // your awning
  const aw = W / 8; for (let i = 0; i < 8; i++) { g.fillStyle = i % 2 ? '#fff0d0' : market.awning; g.beginPath(); g.moveTo(i * aw, -2); g.lineTo((i + 1) * aw, -2); g.lineTo((i + 1) * aw, 16); g.arc((i + 0.5) * aw, 16, aw / 2, 0, Math.PI); g.closePath(); g.fill(); g.lineWidth = 2.5; g.strokeStyle = OUT; g.stroke(); }
  cache = { key, cv };
  return cv;
}

// the sky and the lane (everything but the counter)
export function drawBack(H, market) { V.ctx.drawImage(backdrop(H, market), 0, 0, W, H); }
// the counter again, in front of anything thrown up from behind it
export function drawCounter(H, market) { const y = H - COUNTER; V.ctx.drawImage(backdrop(H, market), 0, y * 2, W * 2, COUNTER * 2, 0, y, W, COUNTER); }

// lights, lanterns and the ticket rail; `beat` is 0-1 since the last beat
export function drawLive(H, t, beat) {
  const c = V.ctx, calm = V.reduced, pulse = calm ? 0 : Math.max(0, 1 - beat * 3);
  for (let row = 0; row < 2; row++) {
    const y0 = row ? H * 0.4 : 26, sag = row ? 30 : 10, n = 11, sw = calm ? 0 : Math.sin(t * 1.3 + row) * 3;
    c.beginPath(); for (let i = 0; i <= 40; i++) { const u = i / 40, xx = u * W, yy = y0 + Math.sin(u * Math.PI) * (sag + sw); i ? c.lineTo(xx, yy) : c.moveTo(xx, yy); }
    c.strokeStyle = 'rgba(20,8,24,.9)'; c.lineWidth = 1.5; c.stroke();
    for (let i = 1; i < n; i++) {
      const u = i / n, xx = u * W, yy = y0 + Math.sin(u * Math.PI) * (sag + sw) + 5, col = BULBS[(i + row * 2) % 5];
      const tw = 0.6 + 0.4 * Math.sin(t * 3 + i * 1.7 + row) + pulse * 0.3;
      const gl = c.createRadialGradient(xx, yy, 1, xx, yy, 16); gl.addColorStop(0, col); gl.addColorStop(1, hexA(col, 0));
      c.globalAlpha = Math.min(1, (row ? 0.35 : 0.5) * tw); c.fillStyle = gl; c.fillRect(xx - 16, yy - 16, 32, 32); c.globalAlpha = 1;
      ell(c, xx, yy, 3.2, 4.2); c.fillStyle = col; c.fill(); c.lineWidth = 1.2; c.strokeStyle = OUT; c.stroke();
    }
  }
  for (const [lx, ly, col] of [[30, H * 0.27, '#ff5a3a'], [W - 30, H * 0.29, '#ffb23a']]) {
    const a = calm ? 0 : Math.sin(t * 1.1 + lx) * 0.08;
    c.save(); c.translate(lx, ly - 40); c.rotate(a); c.translate(0, 40); c.scale(1 + pulse * 0.04, 1 + pulse * 0.04);
    c.strokeStyle = OUT; c.lineWidth = 1.5; c.beginPath(); c.moveTo(0, -60); c.lineTo(0, -18); c.stroke();
    const gl = c.createRadialGradient(0, 0, 2, 0, 0, 50); gl.addColorStop(0, `rgba(255,170,80,${0.4 + pulse * 0.2})`); gl.addColorStop(1, 'rgba(255,120,60,0)'); c.fillStyle = gl; c.fillRect(-50, -50, 100, 100);
    ell(c, 0, 0, 17, 20); c.fillStyle = col; c.fill(); c.lineWidth = 2.2; c.strokeStyle = OUT; c.stroke();
    c.strokeStyle = 'rgba(42,15,44,.45)'; c.lineWidth = 1.2; for (const k of [-0.55, 0, 0.55]) { c.beginPath(); c.ellipse(0, 0, 17 * Math.abs(k) + 0.5, 20, 0, 0, TAU); c.stroke(); }
    c.fillStyle = OUT; c.fillRect(-7, -22, 14, 4); c.fillRect(-7, 18, 14, 4);
    c.fillStyle = '#ffd24a'; c.fillRect(-1, 22, 2, 10);
    c.restore();
  }
  if (!calm) for (let i = 0; i < 4; i++) { const k = (t * 0.25 + i / 4) % 1; c.globalAlpha = 0.18 * (1 - k); ell(c, W - 48 + Math.sin(k * 6 + i) * 10, H - COUNTER + 4 - k * 130, 14 + k * 20, 10 + k * 14); c.fillStyle = '#fff'; c.fill(); }
  c.globalAlpha = 1;
  // the rail the tickets hang on
  c.fillStyle = '#c9a36a'; c.fillRect(0, 40, W, 6); c.fillStyle = OUT; c.fillRect(0, 45, W, 2); c.fillRect(0, 39, W, 1.5);
}
