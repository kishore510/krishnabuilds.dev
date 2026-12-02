// Backdrops: sky, sun or moon, cached parallax layers per region, the ground
// strip, foreground grass, and weather. Layers are pre-rendered once per theme
// into wide offscreen canvases that tile, so the frame only blits them.
import { V, OUT, ell, hash, hexA, mix, line } from './gfx.js';
import { THEMES } from './data.js';

const G = 362, PERIOD = 1600;
const cache = new Map();

function layer(themeKey, kind) {
  const key = themeKey + ':' + kind;
  if (cache.has(key)) return cache.get(key);
  const th = THEMES[themeKey];
  const cv = document.createElement('canvas'); cv.width = PERIOD; cv.height = 450;
  const c = cv.getContext('2d');
  const prev = V.ctx; V.ctx = c;
  if (kind === 'far') {
    // distant hills or peaks, fading into the haze
    const col = th.far;
    for (let pass = 0; pass < 2; pass++) {
      c.fillStyle = pass ? col : mix(col, th.sky[2], 0.45);
      c.beginPath(); c.moveTo(0, 450);
      for (let x = 0; x <= PERIOD; x += 8) {
        const k = (x / PERIOD) * Math.PI * 2;
        const peaks = th.trees === 'spire' || th.trees === 'thorn' ? Math.abs(Math.sin(k * 5 + pass)) * 60 : 0;
        const y = G - 120 + pass * 26 - (34 * Math.sin(k * 2 + pass * 1.7) + 18 * Math.sin(k * 5 + pass) + peaks);
        c.lineTo(x, y);
      }
      c.lineTo(PERIOD, 450); c.closePath(); c.fill();
    }
  } else if (kind === 'mid') {
    const col = th.mid;
    for (let i = 0; i < 9; i++) {
      const x = (i / 9) * PERIOD + hash(i + 3) * 90, h = 100 + hash(i + 50) * 70;
      tree(th.trees, x, G - 40, h, col, hash(i + 7));
      if (x < 160) tree(th.trees, x + PERIOD, G - 40, h, col, hash(i + 7)); // wrap seam
      if (x > PERIOD - 160) tree(th.trees, x - PERIOD, G - 40, h, col, hash(i + 7));
    }
    c.fillStyle = col; c.beginPath(); c.moveTo(0, 450);
    for (let x = 0; x <= PERIOD; x += 8) { const k = (x / PERIOD) * Math.PI * 2; c.lineTo(x, G - 46 - 12 * Math.sin(k * 3) - 8 * Math.sin(k * 7)); }
    c.lineTo(PERIOD, 450); c.closePath(); c.fill();
  } else if (kind === 'near') {
    const col = th.near;
    c.fillStyle = col; c.beginPath(); c.moveTo(0, 450);
    for (let x = 0; x <= PERIOD; x += 8) { const k = (x / PERIOD) * Math.PI * 2; c.lineTo(x, G - 14 - 8 * Math.sin(k * 4) - 5 * Math.sin(k * 11)); }
    c.lineTo(PERIOD, 450); c.closePath(); c.fill();
    for (let i = 0; i < 14; i++) {
      const x = (i / 14) * PERIOD + hash(i + 20) * 60;
      bush(th, x, G - 8, 18 + hash(i + 30) * 22, col);
    }
  }
  V.ctx = prev;
  cache.set(key, cv);
  return cv;
}
function tree(style, x, base, h, col, r) {
  const c = V.ctx;
  c.strokeStyle = col; c.fillStyle = col; c.lineCap = 'round';
  if (style === 'acacia') {
    c.lineWidth = 9; c.beginPath(); c.moveTo(x, base); c.quadraticCurveTo(x + 10 + r * 10, base - h * 0.5, x - 6, base - h); c.stroke();
    c.lineWidth = 5; c.beginPath(); c.moveTo(x + 4, base - h * 0.55); c.quadraticCurveTo(x + 30, base - h * 0.75, x + 34, base - h + 4); c.stroke();
    for (const [dx, dy, rx, ry] of [[0, -4, 62, 16], [26, 4, 40, 12], [-22, -14, 34, 11]]) { c.beginPath(); c.ellipse(x + dx, base - h + dy, rx, ry, 0, 0, Math.PI * 2); c.fill(); }
  } else if (style === 'baobab') {
    c.beginPath(); c.moveTo(x - 16, base); c.quadraticCurveTo(x - 24, base - h * 0.5, x - 8, base - h * 0.85); c.lineTo(x + 8, base - h * 0.85); c.quadraticCurveTo(x + 24, base - h * 0.5, x + 16, base); c.fill();
    c.lineWidth = 5; for (let i = -2; i <= 2; i++) { c.beginPath(); c.moveTo(x + i * 3, base - h * 0.84); c.quadraticCurveTo(x + i * 14, base - h * 0.95, x + i * 22, base - h * 1.02 + Math.abs(i) * 6); c.stroke(); }
    for (let i = -2; i <= 2; i++) { c.beginPath(); c.ellipse(x + i * 22, base - h * 1.04 + Math.abs(i) * 6, 14, 8, 0, 0, Math.PI * 2); c.fill(); }
  } else if (style === 'shroom') {
    c.lineWidth = 10; c.beginPath(); c.moveTo(x, base); c.quadraticCurveTo(x - 12 + r * 24, base - h * 0.5, x, base - h); c.stroke();
    c.beginPath(); c.ellipse(x, base - h, 46 + r * 20, 22 + r * 8, 0, Math.PI, 0); c.fill();
    c.fillStyle = hexA('#ffffff', 0.18); for (let i = 0; i < 4; i++) { c.beginPath(); c.arc(x - 28 + i * 18, base - h - 10 - (i % 2) * 6, 4, 0, 7); c.fill(); }
  } else if (style === 'thorn') {
    c.lineWidth = 7; c.beginPath(); c.moveTo(x, base); c.quadraticCurveTo(x + 18, base - h * 0.5, x - 8, base - h); c.stroke();
    c.lineWidth = 4;
    for (let i = 0; i < 5; i++) { const y = base - h * (0.4 + i * 0.12), s = i % 2 ? 1 : -1; c.beginPath(); c.moveTo(x + 2, y); c.quadraticCurveTo(x + s * 26, y - 10, x + s * 36, y - 26); c.stroke(); }
  } else if (style === 'spire') {
    c.beginPath(); c.moveTo(x - 24, base); c.lineTo(x - 12, base - h * 1.1); c.lineTo(x + 2, base - h * 1.25); c.lineTo(x + 14, base - h * 1.05); c.lineTo(x + 26, base); c.fill();
    c.beginPath(); c.ellipse(x + 2, base - h * 1.25, 22, 8, 0, 0, Math.PI * 2); c.fill();
    c.lineWidth = 3; c.beginPath(); c.moveTo(x + 2, base - h * 1.25); c.lineTo(x + 6, base - h * 1.25 - 22); c.stroke();
    c.beginPath(); c.ellipse(x + 6, base - h * 1.25 - 26, 12, 6, 0, 0, Math.PI * 2); c.fill();
  }
}
function bush(th, x, base, h, col) {
  const c = V.ctx;
  c.fillStyle = mix(col, th.ground, 0.25);
  for (let i = 0; i < 3; i++) { c.beginPath(); c.ellipse(x - 14 + i * 14, base - h * (0.5 + (i % 2) * 0.3), h * 0.7, h * 0.5, 0, 0, Math.PI * 2); c.fill(); }
}

function tiled(cv, off) {
  const c = V.ctx, o = ((off % PERIOD) + PERIOD) % PERIOD;
  for (let x = -o; x < V.W; x += PERIOD) c.drawImage(cv, x, 0);
}

// ---------- per frame ----------
export function drawSky(themeKey, t, pulse, cam, frenzy) {
  const c = V.ctx, th = THEMES[themeKey], W = V.W;
  const g = c.createLinearGradient(0, 0, 0, G);
  g.addColorStop(0, th.sky[0]); g.addColorStop(0.55, th.sky[1]); g.addColorStop(1, th.sky[2]);
  c.fillStyle = g; c.fillRect(0, 0, W, 450);
  if (th.night) for (let i = 0; i < 40; i++) { const x = hash(i) * W, y = hash(i + 40) * 220, tw = 0.5 + 0.5 * Math.sin(t * 3 + i); ell(x, y, 1.2 + tw, 1.2 + tw, hexA('#ffffff', 0.4 + tw * 0.4)); }
  const sx = W * 0.7 - cam * 0.02, sy = th.night ? 90 : 150;
  if (frenzy) {
    c.save(); c.translate(sx, sy); c.rotate(t * 0.4); c.fillStyle = 'rgba(255,255,255,0.2)';
    for (let i = 0; i < 12; i++) { c.rotate(Math.PI / 6); c.beginPath(); c.moveTo(0, 0); c.lineTo(W, -70); c.lineTo(W, 70); c.closePath(); c.fill(); }
    c.restore();
  }
  for (let i = 3; i >= 1; i--) { const r = (70 + i * 28) * (1 + pulse * 0.035 * i); ell(sx, sy, r, r, hexA(th.sun, th.night ? 0.06 : 0.13)); }
  if (th.night) { ell(sx, sy, 44, 44, th.sun); ell(sx + 14, sy - 8, 38, 38, th.sky[0]); }
  else ell(sx, sy, 70 + pulse * 4, 70 + pulse * 4, th.sun);
  // clouds
  for (let i = 0; i < 5; i++) {
    const px = ((hash(i + 60) * 1800 - cam * 0.05 - t * (6 + i * 2)) % 1800 + 1800) % 1800 - 300, py = 50 + hash(i + 70) * 120;
    const col = hexA(th.night ? '#9aa5ff' : '#ffffff', th.night ? 0.15 : 0.28);
    for (let k = 0; k < 4; k++) ell(px + k * 26, py + (k % 2) * 6, 30 - Math.abs(k - 1.5) * 6, 16, col);
  }
  for (let i = 0; i < 8; i++) { // drifting bubbles of light
    const px = ((hash(i) * 1400 - cam * 0.06) % 1400 + 1400) % 1400 - 200, py = 40 + hash(i + 9) * 180 + Math.sin(t * 0.6 + i) * 6, r = 8 + hash(i + 3) * 26;
    ell(px, py, r, r, hexA(th.sun, th.night ? 0.06 : 0.18));
  }
}
export function drawLayers(themeKey, cam, pulse) {
  tiled(layer(themeKey, 'far'), cam * 0.15);
  tiled(layer(themeKey, 'mid'), cam * 0.38);
  tiled(layer(themeKey, 'near'), cam * 0.65);
}
function groundY(wx) { return G + 3 * Math.sin(wx * 0.03) + 2 * Math.sin(wx * 0.071); }
export function drawGround(themeKey, cam, pulse) {
  const c = V.ctx, th = THEMES[themeKey], W = V.W;
  c.fillStyle = th.ground; c.beginPath(); c.moveTo(0, 450);
  for (let x = 0; x <= W + 8; x += 8) c.lineTo(x, groundY(x + cam));
  c.lineTo(W, 450); c.closePath(); c.fill();
  // a worn path along the top of the strip
  c.fillStyle = th.path; c.beginPath(); c.moveTo(0, G + 10);
  for (let x = 0; x <= W + 8; x += 8) c.lineTo(x, G + 7 + 2 * Math.sin((x + cam) * 0.02));
  for (let x = W + 8; x >= 0; x -= 8) c.lineTo(x, G + 22 + 3 * Math.sin((x + cam) * 0.013));
  c.closePath(); c.fill();
  for (let i = Math.floor(cam / 70) - 1; i < (cam + W) / 70 + 1; i++) { const x = i * 70 + hash(i + 300) * 40 - cam; ell(x, G + 14 + hash(i + 310) * 6, 3 + hash(i) * 3, 2, hexA(th.rim, 0.35)); }
  c.strokeStyle = th.rim; c.lineWidth = 3; c.globalAlpha = 0.55;
  c.beginPath(); for (let x = 0; x <= W + 8; x += 8) { const y = groundY(x + cam) + 1.5; x ? c.lineTo(x, y) : c.moveTo(x, y); } c.stroke();
  c.globalAlpha = 1;
  c.strokeStyle = th.ground; c.lineWidth = 3; c.lineCap = 'round';
  const P = 46, lean = pulse * 4 + (th.weather === 'wind' ? 5 + Math.sin(performance.now() / 300) * 2 : 0);
  for (let i = Math.floor(cam / P) - 1; i < (cam + W) / P + 1; i++) {
    const x = i * P + hash(i + 70) * 30 - cam, hh = 8 + hash(i + 80) * 10;
    c.beginPath();
    for (const dx of [-4, 0, 4]) { c.moveTo(x + dx, G + 2); c.quadraticCurveTo(x + dx, G - hh * 0.6, x + dx * 1.8 + lean, G - hh - (dx ? 0 : 4)); }
    c.stroke();
    if (hash(i + 90) > 0.8) { ell(x + 2 + lean, G - hh - 6, 3.5, 3.5, hexA(th.rim, 0.9)); }
  }
}
export function drawForeground(themeKey, cam, pulse) {
  const c = V.ctx, th = THEMES[themeKey], W = V.W;
  const P = 560, off = cam * 1.3;
  c.fillStyle = mix(th.ground, '#000000', 0.15);
  for (let i = Math.floor(off / P) - 1; i < (off + W) / P + 1; i++) {
    const x = i * P + hash(i + 90) * 200 - off;
    c.save(); c.translate(x, 460); c.rotate(pulse * 0.04 + (th.weather === 'wind' ? 0.08 : 0));
    for (const [a, l] of [[-0.6, 60], [-0.2, 78], [0.25, 56]]) { c.save(); c.rotate(a); c.beginPath(); c.moveTo(-10, 0); c.quadraticCurveTo(-24, -l * 0.6, 4, -l); c.quadraticCurveTo(14, -l * 0.5, 10, 0); c.fill(); c.restore(); }
    c.restore();
  }
}

// ---------- weather ----------
const motes = [];
export function weather(themeKey, t, dt, cam, intensity) {
  const c = V.ctx, th = THEMES[themeKey], W = V.W, kind = th.weather;
  if (V.reduced && kind !== 'rain') return;
  const want = kind === 'rain' ? 90 : kind === 'wind' ? 26 : 30;
  while (motes.length < want) motes.push({ x: Math.random() * W, y: Math.random() * 450, s: Math.random(), p: Math.random() * 6 });
  motes.length = want;
  for (const m of motes) {
    if (kind === 'rain') {
      m.y += dt * (700 + m.s * 300); m.x -= dt * 120;
      if (m.y > 450) { m.y = -20; m.x = Math.random() * (W + 100); }
      line(m.x, m.y, m.x - 4, m.y + 14, 1.5, hexA('#bcd4ff', 0.45));
    } else if (kind === 'wind') {
      m.x += dt * (260 + m.s * 160); m.y += Math.sin(t * 3 + m.p) * dt * 30;
      if (m.x > W + 20) { m.x = -20; m.y = 40 + Math.random() * 300; }
      c.save(); c.translate(m.x, m.y); c.rotate(t * 6 + m.p); ell(0, 0, 5, 2.2, hexA(th.rim, 0.75)); c.restore();
    } else if (kind === 'embers') {
      m.y -= dt * (30 + m.s * 40); m.x += Math.sin(t + m.p) * dt * 20;
      if (m.y < -10) { m.y = 460; m.x = Math.random() * W; }
      ell(m.x, m.y, 1.8 + m.s * 1.5, 1.8 + m.s * 1.5, hexA('#ffb703', 0.5 + 0.4 * Math.sin(t * 6 + m.p)));
    } else if (kind === 'fireflies') {
      m.x += Math.sin(t * 0.7 + m.p) * dt * 20; m.y += Math.cos(t * 0.9 + m.p) * dt * 14;
      if (m.x < -10) m.x = W; if (m.x > W + 10) m.x = 0;
      const a = 0.3 + 0.7 * Math.max(0, Math.sin(t * 2 + m.p * 3));
      ell(m.x, 120 + (m.y % 230), 5, 5, hexA('#fffbb0', a * 0.25)); ell(m.x, 120 + (m.y % 230), 1.8, 1.8, hexA('#fffbb0', a));
    } else if (kind === 'petals') {
      m.y += dt * (40 + m.s * 30); m.x += dt * (60 + Math.sin(t + m.p) * 40);
      if (m.y > 460) { m.y = -10; m.x = Math.random() * W - 100; }
      c.save(); c.translate(m.x, m.y); c.rotate(t * 2 + m.p); ell(0, 0, 4, 2.2, hexA('#ffffff', 0.7)); c.restore();
    } else { // motes / pollen
      m.y -= dt * (8 + m.s * 10); m.x += Math.sin(t * 0.5 + m.p) * dt * 10 - dt * 6;
      if (m.y < 0) { m.y = 440; m.x = Math.random() * W; } if (m.x < 0) m.x = W;
      ell(m.x, m.y, 1.5 + m.s * 1.5, 1.5 + m.s * 1.5, hexA(kind === 'pollen' ? '#fff3b0' : '#ffffff', 0.35 + 0.3 * m.s));
    }
  }
}
export function vignette() {
  const c = V.ctx, W = V.W;
  const g = c.createRadialGradient(W / 2, 220, Math.min(W, 450) * 0.45, W / 2, 220, W * 0.75);
  g.addColorStop(0, 'rgba(0,0,0,0)'); g.addColorStop(1, 'rgba(20,0,30,0.28)');
  c.fillStyle = g; c.fillRect(0, 0, W, 450);
}

// ---------- the world map ----------
export function drawMap(t, nodes, open, pulse) {
  const c = V.ctx, W = V.W, H = 450;
  const g = c.createLinearGradient(0, 0, 0, H); g.addColorStop(0, '#4cc9f0'); g.addColorStop(1, '#3a86ff');
  c.fillStyle = g; c.fillRect(0, 0, W, H);
  for (let i = 0; i < 30; i++) { const y = 20 + i * 15, x = ((hash(i) * W + t * 12) % (W + 60)) - 30; line(x, y, x + 18, y, 2, hexA('#ffffff', 0.18)); }
  // landmass with region bands
  c.save();
  c.beginPath();
  c.moveTo(W * 0.03, H * 0.55);
  const pts = [[0.05, 0.2], [0.25, 0.1], [0.45, 0.16], [0.62, 0.08], [0.85, 0.14], [0.97, 0.4], [0.95, 0.8], [0.75, 0.92], [0.5, 0.86], [0.3, 0.94], [0.08, 0.86]];
  for (const [px, py] of pts) c.lineTo(W * px, H * py);
  c.closePath(); c.fillStyle = '#ffe8a3'; c.fill(); c.lineWidth = 5; c.strokeStyle = OUT; c.stroke();
  c.clip();
  const bands = ['#ffa53d', '#ffd166', '#ccf24f', '#c9184a', '#56d9cf', '#ffc2d1', '#fcbf49', '#ff7a5a', '#3a0ca3'];
  nodes.forEach((n, i) => { ell(W * n.map[0], H * n.map[1], W * 0.09, H * 0.32, hexA(bands[i] || '#ffd166', 0.55)); });
  c.restore();
  // dotted path
  c.setLineDash([2, 10]); c.lineCap = 'round'; c.lineWidth = 6; c.strokeStyle = OUT; c.beginPath();
  nodes.forEach((n, i) => { const x = W * n.map[0], y = H * n.map[1]; i ? c.lineTo(x, y) : c.moveTo(x, y); });
  c.stroke(); c.setLineDash([]);
  // little landmarks
  for (let i = 0; i < 14; i++) { const x = W * (0.1 + hash(i + 5) * 0.8), y = H * (0.25 + hash(i + 9) * 0.55); line(x, y, x, y - 12, 3, '#7f5539'); ell(x, y - 16, 10, 6, '#3a9136', 2); }
}
