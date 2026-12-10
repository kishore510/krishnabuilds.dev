// Each stop's backdrop, painted once per stop and screen height into an
// offscreen canvas (sky, sun or moon, far and near land), and the ambient
// weather drawn over it every frame: petals, gulls, rising lanterns, motes,
// sand, bubbles, snow, stars.
import { V, OUT, hexA, mix, ell, poly, hash } from './gfx.js';
import { W } from './data.js';

const cache = new Map();
export function backdrop(place, H) {
  const k = place.id + ':' + H;
  if (cache.has(k)) return cache.get(k);
  const cv = document.createElement('canvas'), R = 2;
  cv.width = W * R; cv.height = H * R;
  const c = cv.getContext('2d'), save = V.ctx; V.ctx = c; c.scale(R, R);
  paint(place, H);
  V.ctx = save;
  if (cache.size > 12) cache.clear();
  cache.set(k, cv);
  return cv;
}
const night = (p) => p.kind === 'aurora';

function paint(p, H) {
  const c = V.ctx, hz = H - 300; // the horizon, just above the circle
  const g = c.createLinearGradient(0, 0, 0, hz + 40);
  g.addColorStop(0, p.sky[2]); g.addColorStop(0.55, p.sky[1]); g.addColorStop(1, p.sky[0]);
  c.fillStyle = g; c.fillRect(0, 0, W, H);
  // sun or moon
  const sx = 262, sy = hz - 120;
  const glow = c.createRadialGradient(sx, sy, 0, sx, sy, 150);
  glow.addColorStop(0, hexA(night(p) ? '#cfe8ff' : '#fff3c4', 0.55)); glow.addColorStop(1, hexA('#fff3c4', 0));
  c.fillStyle = glow; c.fillRect(0, 0, W, H);
  ell(sx, sy, 34, 34, night(p) ? '#eef4ff' : '#fff1b8');
  if (night(p)) ell(sx + 12, sy - 6, 30, 30, p.sky[1]);
  // stars by night
  if (night(p)) for (let i = 0; i < 70; i++) ell(hash(i) * W, hash(i + 99) * hz, 0.6 + hash(i + 7) * 1.3, 0.6 + hash(i + 7) * 1.3, hexA('#ffffff', 0.4 + hash(i + 3) * 0.5));
  const far = p.far, near = p.ground;
  ({ hills, sea, town, pines, dunes, palms, peaks, aurora })[p.kind](p, hz, H, far, near);
}

function wave(y0, amp, len, seed, fill, H, lw) {
  const pts = [[0, H]];
  for (let x = 0; x <= W + 10; x += 10) pts.push([x, y0 + Math.sin(x / len + seed) * amp + Math.sin(x / (len * 0.37) + seed * 2) * amp * 0.3]);
  pts.push([W, H]);
  poly(pts, fill, lw);
}
function hills(p, hz, H, far, near) {
  wave(hz - 30, 18, 60, 1, far, H, 3);
  wave(hz + 10, 14, 45, 4, near, H, 3);
  // flowers
  for (let i = 0; i < 26; i++) { const x = hash(i) * W, y = hz + 30 + hash(i + 40) * (H - hz - 40); ell(x, y, 3, 3, ['#ffd166', '#ff8fab', '#ffffff'][i % 3]); }
  // a little tree
  ell(48, hz - 4, 20, 18, mix(near, '#1f5f2f', 0.4), 3); poly([[44, hz + 14], [52, hz + 14], [50, hz - 2], [46, hz - 2]], '#7a4a2a', 2);
}
function sea(p, hz, H, far, near) {
  wave(hz - 26, 10, 80, 2, mix(far, '#ffffff', 0.15), H, 3); // far shore
  poly([[0, hz], [W, hz], [W, H], [0, H]], near, 0);
  for (let i = 0; i < 18; i++) { const y = hz + 12 + i * 22, x = (hash(i) * W) | 0; V.ctx.strokeStyle = hexA('#ffffff', 0.35); V.ctx.lineWidth = 2; V.ctx.beginPath(); V.ctx.arc(x, y, 9, Math.PI * 1.1, Math.PI * 1.9); V.ctx.stroke(); }
  // lighthouse
  poly([[28, hz + 2], [48, hz + 2], [44, hz - 62], [32, hz - 62]], '#fff7e8', 3);
  poly([[30, hz - 40], [46, hz - 40], [45, hz - 30], [31, hz - 30]], '#ff6b6b', 0);
  poly([[29, hz - 62], [47, hz - 62], [38, hz - 76]], '#ff6b6b', 3);
  ell(38, hz - 56, 4, 4, '#ffd166');
  // a sail
  poly([[300, hz + 4], [326, hz + 4], [320, hz + 12], [306, hz + 12]], '#7a4a2a', 2);
  poly([[312, hz + 2], [312, hz - 30], [326, hz]], '#fff7e8', 2);
}
function town(p, hz, H, far, near) {
  const c = V.ctx;
  let x = -6;
  for (let i = 0; x < W; i++) {
    const w = 34 + hash(i) * 30, h = 40 + hash(i + 9) * 60, top = hz - h + 30;
    poly([[x, H], [x, top], [x + w / 2, top - 18], [x + w, top], [x + w, H]], mix(far, '#2a0f2c', 0.25), 3);
    for (let j = 0; j < 3; j++) if (hash(i * 7 + j) > 0.35) { c.fillStyle = '#ffd98a'; c.fillRect(x + 8 + j * 9, top + 12 + (j % 2) * 14, 6, 8); }
    x += w + 2;
  }
  poly([[0, hz + 50], [W, hz + 40], [W, H], [0, H]], near, 3);
  // a string of lanterns
  c.strokeStyle = OUT; c.lineWidth = 1.5; c.beginPath(); c.moveTo(0, hz - 70); c.quadraticCurveTo(W / 2, hz - 30, W, hz - 76); c.stroke();
  for (let i = 1; i < 9; i++) { const t = i / 9, lx = t * W, ly = (1 - t) * (1 - t) * (hz - 70) + 2 * (1 - t) * t * (hz - 30) + t * t * (hz - 76); ell(lx, ly + 8, 6, 8, ['#ff6b6b', '#ffd166', '#ff9f1c'][i % 3], 2); }
}
function pine(x, y, h, col) { poly([[x, y - h], [x + h * 0.32, y - h * 0.45], [x + h * 0.2, y - h * 0.45], [x + h * 0.4, y], [x - h * 0.4, y], [x - h * 0.2, y - h * 0.45], [x - h * 0.32, y - h * 0.45]], col, 2.5); }
function pines(p, hz, H, far, near) {
  for (let i = 0; i < 14; i++) pine(hash(i) * W, hz - 10 + hash(i + 5) * 10, 50 + hash(i + 3) * 40, far);
  wave(hz + 6, 6, 50, 3, near, H, 3);
  for (let i = 0; i < 9; i++) pine(hash(i + 50) * W, hz + 40 + hash(i + 60) * 30, 70 + hash(i + 70) * 40, mix(near, '#0f3a2a', 0.35));
}
function dunes(p, hz, H, far, near) {
  wave(hz - 20, 22, 70, 0.5, far, H, 3);
  wave(hz + 20, 18, 55, 2.5, near, H, 3);
  // a cactus
  const x = 300, y = hz + 8;
  poly([[x - 6, y], [x - 6, y - 50], [x + 6, y - 50], [x + 6, y]], '#3f9a5a', 2.5);
  poly([[x - 6, y - 26], [x - 18, y - 26], [x - 18, y - 40], [x - 12, y - 40], [x - 12, y - 32], [x - 6, y - 32]], '#3f9a5a', 2.5);
}
function palms(p, hz, H, far, near) {
  poly([[0, hz], [W, hz], [W, H], [0, H]], near, 0);
  wave(hz - 8, 6, 40, 1, mix(far, '#f2e2a0', 0.5), hz + 14, 3); // the sandbar
  const c = V.ctx;
  for (const [x, h, lean] of [[60, 90, -0.2], [92, 70, 0.25]]) {
    c.strokeStyle = OUT; c.lineWidth = 9; c.beginPath(); c.moveTo(x, hz + 4); c.quadraticCurveTo(x + lean * 60, hz - h * 0.6, x + lean * 40, hz - h); c.stroke();
    c.strokeStyle = '#a8743a'; c.lineWidth = 5; c.stroke();
    for (let i = 0; i < 5; i++) { const a = -Math.PI / 2 + (i - 2) * 0.7, tx = x + lean * 40, ty = hz - h; poly([[tx, ty], [tx + Math.cos(a - 0.2) * 34, ty + Math.sin(a - 0.2) * 20 + 8], [tx + Math.cos(a) * 42, ty + Math.sin(a) * 26 + 14]], '#2f9a5a', 2); }
  }
  for (let i = 0; i < 14; i++) { const y = hz + 20 + i * 24, x = (hash(i + 4) * W) | 0; c.strokeStyle = hexA('#ffffff', 0.35); c.lineWidth = 2; c.beginPath(); c.moveTo(x, y); c.lineTo(x + 18, y); c.stroke(); }
}
function peaks(p, hz, H, far, near) {
  const tops = [[-20, hz + 10], [60, hz - 90], [130, hz - 10], [210, hz - 120], [290, hz - 30], [380, hz - 80]];
  poly([[-20, H], ...tops, [380, H]], mix(far, '#4a5f9a', 0.35), 3);
  for (const [x, y] of tops) if (y < hz - 40) poly([[x, y], [x + 22, y + 26], [x + 8, y + 20], [x - 4, y + 30], [x - 22, y + 26]], '#ffffff', 2);
  wave(hz + 30, 8, 60, 2, near, H, 3);
  for (let i = 0; i < 6; i++) pine(30 + i * 62 + hash(i) * 20, hz + 60, 44, '#2f6a6a');
}
function aurora(p, hz, H, far, near) {
  const c = V.ctx;
  for (let b = 0; b < 3; b++) {
    const col = ['#7ae582', '#5ec8e8', '#c38bff'][b];
    for (let x = 0; x < W; x += 3) {
      const y = 80 + b * 40 + Math.sin(x / 50 + b) * 22, h = 70 + Math.sin(x / 23 + b * 2) * 20;
      const g = c.createLinearGradient(0, y, 0, y + h); g.addColorStop(0, hexA(col, 0)); g.addColorStop(0.6, hexA(col, 0.22)); g.addColorStop(1, hexA(col, 0));
      c.fillStyle = g; c.fillRect(x, y, 3, h);
    }
  }
  poly([[-10, H], [-10, hz], [50, hz - 60], [110, hz - 20], [190, hz - 90], [260, hz - 30], [370, hz - 70], [370, H]], far, 3);
  wave(hz + 30, 6, 60, 1, near, H, 3);
}

// ---------- weather ----------
const motes = [];
export function weather(place, H, dt, pulse) {
  const c = V.ctx, n = V.reduced ? 8 : 26, kind = place.weather;
  while (motes.length < n) motes.push({ x: Math.random() * W, y: Math.random() * H, s: Math.random(), t: Math.random() * 10 });
  if (motes.length > n) motes.length = n;
  for (const m of motes) {
    m.t += dt;
    const sp = 0.5 + m.s;
    if (kind === 'petals') { m.x += (14 + 10 * sp) * dt; m.y += (12 + 8 * sp) * dt; }
    else if (kind === 'gulls') { m.x += (18 + 14 * sp) * dt; m.y += Math.sin(m.t) * 4 * dt; }
    else if (kind === 'lanterns') { m.y -= (10 + 10 * sp) * dt; m.x += Math.sin(m.t * 0.7) * 6 * dt; }
    else if (kind === 'motes') { m.y -= 4 * dt; m.x += Math.sin(m.t * 0.5 + m.s * 9) * 8 * dt; }
    else if (kind === 'sand') { m.x += (60 + 60 * sp) * dt; m.y += 6 * dt; }
    else if (kind === 'bubbles') { m.y -= (16 + 14 * sp) * dt; m.x += Math.sin(m.t * 2) * 6 * dt; }
    else if (kind === 'snow') { m.y += (18 + 18 * sp) * dt; m.x += Math.sin(m.t + m.s * 6) * 10 * dt; }
    if (m.x > W + 20) m.x = -20; if (m.x < -20) m.x = W + 20;
    if (m.y > H + 20) m.y = -20; if (m.y < -20) m.y = H + 20;
    const a = 0.5 + 0.3 * pulse;
    if (kind === 'petals') { c.save(); c.translate(m.x, m.y); c.rotate(m.t * 2); ell(0, 0, 4, 2.2, hexA(['#ffb3c8', '#ffffff', '#ffd166'][(m.s * 3) | 0], 0.85)); c.restore(); }
    else if (kind === 'gulls') { if (m.s > 0.75) { c.strokeStyle = hexA(OUT, 0.7); c.lineWidth = 1.8; const f = Math.sin(m.t * 6) * 3; c.beginPath(); c.moveTo(m.x - 7, m.y - f); c.quadraticCurveTo(m.x - 3, m.y - 4, m.x, m.y); c.quadraticCurveTo(m.x + 3, m.y - 4, m.x + 7, m.y - f); c.stroke(); } }
    else if (kind === 'lanterns') { if (m.s > 0.6) { ell(m.x, m.y, 9, 9, hexA('#ffcf5a', 0.2 * a)); ell(m.x, m.y, 3.5, 4.5, hexA('#ffb703', 0.9)); } }
    else if (kind === 'motes') ell(m.x, m.y, 1.6 + m.s, 1.6 + m.s, hexA('#fff3b0', 0.35 + 0.4 * a * m.s));
    else if (kind === 'sand') { c.strokeStyle = hexA('#fff1c8', 0.35); c.lineWidth = 1.2; c.beginPath(); c.moveTo(m.x, m.y); c.lineTo(m.x - 10, m.y); c.stroke(); }
    else if (kind === 'bubbles') { c.strokeStyle = hexA('#ffffff', 0.55); c.lineWidth = 1.2; c.beginPath(); c.arc(m.x, m.y, 2 + m.s * 3, 0, Math.PI * 2); c.stroke(); }
    else if (kind === 'snow') ell(m.x, m.y, 1.5 + m.s * 1.6, 1.5 + m.s * 1.6, hexA('#ffffff', 0.85));
    else if (kind === 'stars') { const tw = 0.3 + 0.7 * Math.abs(Math.sin(m.t * (0.6 + m.s))); if (m.y < H * 0.45) ell(m.x, m.y, 1.2, 1.2, hexA('#ffffff', tw)); }
  }
}
