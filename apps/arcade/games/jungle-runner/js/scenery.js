// Backdrops: sky, sun or moon, cached parallax layers per biome, the hanging
// canopy, the ground strip with its gap pits, foreground ferns, and weather.
// Layers are pre-rendered once per biome into wide tiles, so frames only blit.
import { V, OUT, ell, hash, hexA, mix, line } from './gfx.js';
import { BIOMES, G } from './data.js';

const PERIOD = 1600;
const cache = new Map();

function layer(bk, kind) {
  const key = bk + ':' + kind;
  if (cache.has(key)) return cache.get(key);
  const th = BIOMES[bk];
  const cv = document.createElement('canvas'); cv.width = PERIOD; cv.height = 450;
  const c = cv.getContext('2d');
  const prev = V.ctx; V.ctx = c;
  if (kind === 'far') {
    for (let pass = 0; pass < 2; pass++) {
      c.fillStyle = pass ? th.far : mix(th.far, th.sky[2], 0.5);
      c.beginPath(); c.moveTo(0, 450);
      for (let x = 0; x <= PERIOD; x += 8) {
        const k = (x / PERIOD) * Math.PI * 2;
        const bumps = th.trees === 'ruin' ? Math.round(Math.sin(k * 6 + pass) * 3) * 14 : 18 * Math.sin(k * 7 + pass);
        c.lineTo(x, G - 150 + pass * 34 - (40 * Math.sin(k * 2 + pass * 1.7) + bumps));
      }
      c.lineTo(PERIOD, 450); c.closePath(); c.fill();
    }
    if (th.trees === 'palm') for (let i = 0; i < 3; i++) { // distant waterfalls
      const x = 200 + i * 520 + hash(i + 9) * 80, top = G - 200 + hash(i) * 40;
      c.fillStyle = hexA('#e8fbff', 0.55); c.fillRect(x, top, 26 + hash(i + 3) * 14, G - top);
      c.fillStyle = hexA('#ffffff', 0.4); for (let k = 0; k < 4; k++) c.fillRect(x + 4 + k * 6, top, 2, G - top);
      ell(x + 16, G - 40, 50, 16, hexA('#ffffff', 0.35));
    }
    if (th.trees === 'ruin') for (let i = 0; i < 2; i++) { // distant stepped temple
      const x = 300 + i * 800, base = G - 110; c.fillStyle = mix(th.far, '#000000', 0.12);
      for (let s = 0; s < 5; s++) c.fillRect(x - 90 + s * 18, base - s * 22 - 22, 180 - s * 36, 24);
      c.fillRect(x - 14, base - 140, 28, 24);
    }
  } else if (kind === 'mid') {
    for (let i = 0; i < 8; i++) {
      const x = (i / 8) * PERIOD + hash(i + 3) * 120, h = 140 + hash(i + 50) * 80;
      for (const off of [0, PERIOD, -PERIOD]) if (x + off > -200 && x + off < PERIOD + 200) tree(th, x + off, G - 30, h, th.mid, hash(i + 7));
    }
    c.fillStyle = th.mid; c.beginPath(); c.moveTo(0, 450);
    for (let x = 0; x <= PERIOD; x += 8) { const k = (x / PERIOD) * Math.PI * 2; c.lineTo(x, G - 40 - 14 * Math.sin(k * 3) - 8 * Math.sin(k * 7)); }
    c.lineTo(PERIOD, 450); c.closePath(); c.fill();
  } else if (kind === 'near') {
    c.fillStyle = th.near; c.beginPath(); c.moveTo(0, 450);
    for (let x = 0; x <= PERIOD; x += 8) { const k = (x / PERIOD) * Math.PI * 2; c.lineTo(x, G - 16 - 10 * Math.sin(k * 4) - 6 * Math.sin(k * 11)); }
    c.lineTo(PERIOD, 450); c.closePath(); c.fill();
    for (let i = 0; i < 16; i++) {
      const x = (i / 16) * PERIOD + hash(i + 20) * 60, s = 20 + hash(i + 30) * 26;
      for (const off of [0, PERIOD, -PERIOD]) bush(th, x + off, G - 6, s);
    }
  } else if (kind === 'canopy') {
    // leaves and vines hanging from the top edge
    const col = mix(th.near, '#000000', 0.15);
    for (let i = 0; i < 26; i++) {
      const x = (i / 26) * PERIOD + hash(i + 70) * 50, ry = 20 + hash(i + 71) * 26;
      for (const off of [0, PERIOD, -PERIOD]) { ell(x + off, -4, 44 + hash(i) * 30, ry + 10, col); ell(x + off + 20, 6 + ry * 0.4, 26, ry * 0.7, mix(col, th.leaf, 0.25)); }
    }
    c.strokeStyle = col; c.lineWidth = 4; c.lineCap = 'round';
    for (let i = 0; i < 10; i++) {
      const x = (i / 10) * PERIOD + hash(i + 90) * 100, len = 50 + hash(i + 91) * 70;
      c.beginPath(); c.moveTo(x, 10); c.quadraticCurveTo(x + 10, len * 0.6, x - 4, len); c.stroke();
      for (let k = 1; k < 4; k++) ell(x + 6 + (k % 2) * -10, 10 + (len * k) / 4, 7, 4, mix(col, th.leaf, 0.4), 0, (k % 2 ? 0.6 : -0.6));
    }
  }
  V.ctx = prev;
  cache.set(key, cv);
  return cv;
}

function tree(th, x, base, h, col, r) {
  const c = V.ctx;
  c.fillStyle = col; c.strokeStyle = col; c.lineCap = 'round';
  const st = th.trees;
  if (st === 'fig') {
    c.beginPath(); c.moveTo(x - 30, base); c.quadraticCurveTo(x - 8, base - 30, x - 9, base - h); c.lineTo(x + 9, base - h); c.quadraticCurveTo(x + 8, base - 30, x + 30, base); c.fill();
    for (const [dx, dy, rr] of [[0, -h, 48], [-38, -h + 20, 34], [38, -h + 16, 36], [-14, -h - 26, 30], [20, -h - 22, 30]]) ell(x + dx, base + dy, rr * (1 + r * 0.3), rr * 0.8, col);
    c.lineWidth = 3; for (let i = 0; i < 3; i++) { c.beginPath(); c.moveTo(x - 30 + i * 28, base - h + 20); c.lineTo(x - 30 + i * 28 + 4, base - h + 70 + r * 40); c.stroke(); }
  } else if (st === 'mangrove') {
    c.lineWidth = 4; for (let i = -3; i <= 3; i++) { c.beginPath(); c.moveTo(x + i * 3, base - 40); c.quadraticCurveTo(x + i * 10, base - 30, x + i * 14, base + 6); c.stroke(); }
    c.lineWidth = 9; c.beginPath(); c.moveTo(x, base - 40); c.quadraticCurveTo(x + 14 * (r - 0.5), base - h * 0.6, x, base - h); c.stroke();
    for (const [dx, dy, rx, ry] of [[0, -h, 54, 26], [-34, -h + 14, 34, 18], [36, -h + 10, 36, 20], [4, -h - 20, 34, 18]]) ell(x + dx, base + dy, rx, ry, col);
  } else if (st === 'ruin') {
    const w = 34 + r * 20; c.fillRect(x - w / 2, base - h * 0.8, w, h * 0.8);
    c.fillRect(x - w / 2 - 8, base - h * 0.8 - 12, w + 16, 14);
    c.fillStyle = mix(col, '#000000', 0.18); for (let k = 0; k < 4; k++) c.fillRect(x - w / 2 + 4, base - h * 0.8 + 16 + k * 26, w - 8, 3);
    c.fillStyle = mix(col, th.leaf, 0.45); ell(x - w / 2, base - h * 0.8 - 6, 18, 10, c.fillStyle); ell(x + w / 2 + 4, base - h * 0.5, 12, 22, c.fillStyle);
  } else if (st === 'palm') {
    c.lineWidth = 9; c.beginPath(); c.moveTo(x, base); c.quadraticCurveTo(x + 30 * (r - 0.3), base - h * 0.6, x + 14, base - h); c.stroke();
    for (let k = 0; k < 6; k++) { const a = -Math.PI + (k / 5) * Math.PI; c.save(); c.translate(x + 14, base - h); c.rotate(a + 0.2); ell(30, 6, 34, 9, col, 0, 0.35); c.restore(); }
  } else if (st === 'ember') {
    c.lineWidth = 8; c.beginPath(); c.moveTo(x, base); c.bezierCurveTo(x + 30, base - h * 0.4, x - 30, base - h * 0.7, x + 6, base - h); c.stroke();
    c.lineWidth = 4; c.beginPath(); c.moveTo(x - 4, base - h * 0.55); c.quadraticCurveTo(x - 40, base - h * 0.75, x - 46, base - h * 0.95); c.stroke();
    for (const [dx, dy, rr] of [[6, -h, 34], [-46, -h * 0.95, 22], [28, -h + 18, 22]]) { ell(x + dx, base + dy, rr, rr * 0.75, col); ell(x + dx + 4, base + dy + 4, rr * 0.55, rr * 0.4, hexA(th.accent, 0.35)); }
  }
}
function bush(th, x, base, s) {
  const c = V.ctx;
  const col = mix(th.near, th.leaf, 0.35);
  for (let i = 0; i < 3; i++) ell(x - 14 + i * 14, base - s * (0.45 + (i % 2) * 0.3), s * 0.7, s * 0.5, col);
  if (th.trees === 'ember') ell(x, base - s * 0.9, 3, 3, hexA('#ffb86b', 0.8));
  else if (hash(x) > 0.6) for (let k = 0; k < 3; k++) ell(x - 10 + k * 10, base - s * 0.8 - (k % 2) * 6, 2.6, 2.6, hexA(th.accent, 0.9));
  c.fillStyle = col;
}

function tiled(cv, off, y) {
  const c = V.ctx, o = ((off % PERIOD) + PERIOD) % PERIOD;
  for (let x = -o; x < V.W; x += PERIOD) c.drawImage(cv, x, y || 0);
}

// Warm the layer cache for a biome (so the first frame in it doesn't stall).
export function preload(bk) { for (const k of ['far', 'mid', 'near', 'canopy']) layer(bk, k); }

// ---------- per frame ----------
export function drawBack(bk, cam, t, pulse, flow) {
  const c = V.ctx, th = BIOMES[bk], W = V.W;
  const g = c.createLinearGradient(0, 0, 0, G);
  g.addColorStop(0, th.sky[0]); g.addColorStop(0.55, th.sky[1]); g.addColorStop(1, th.sky[2]);
  c.fillStyle = g; c.fillRect(0, 0, W, 450);
  if (th.night) for (let i = 0; i < 40; i++) { const x = hash(i) * W, y = hash(i + 40) * 200, tw = 0.5 + 0.5 * Math.sin(t * 3 + i); ell(x, y, 1 + tw, 1 + tw, hexA('#ffffff', 0.3 + tw * 0.4)); }
  const sx = W * 0.72 - cam * 0.01, sy = th.night ? 90 : 120;
  if (flow >= 3 && !V.reduced) {
    c.save(); c.translate(sx, sy); c.rotate(t * 0.3); c.fillStyle = 'rgba(255,255,255,0.13)';
    for (let i = 0; i < 12; i++) { c.rotate(Math.PI / 6); c.beginPath(); c.moveTo(0, 0); c.lineTo(W, -60); c.lineTo(W, 60); c.closePath(); c.fill(); }
    c.restore();
  }
  for (let i = 3; i >= 1; i--) { const r = (50 + i * 24) * (1 + pulse * 0.03 * i); ell(sx, sy, r, r, hexA(th.sun, th.night ? 0.06 : 0.14)); }
  if (th.night) { ell(sx, sy, 38, 38, th.sun); ell(sx + 12, sy - 8, 32, 32, th.sky[0]); }
  else ell(sx, sy, 52 + pulse * 3, 52 + pulse * 3, th.sun);
  for (let i = 0; i < 5; i++) {
    const px = ((hash(i + 60) * 1800 - cam * 0.04 - t * (8 + i * 3)) % 1800 + 1800) % 1800 - 300, py = 40 + hash(i + 70) * 110;
    const col = hexA(th.night ? '#9aa5ff' : '#ffffff', th.night ? 0.12 : 0.32);
    for (let k = 0; k < 4; k++) ell(px + k * 26, py + (k % 2) * 6, 30 - Math.abs(k - 1.5) * 6, 15, col);
  }
  tiled(layer(bk, 'far'), cam * 0.12, Math.sin(t * 0.5) * 1);
  tiled(layer(bk, 'mid'), cam * 0.32, pulse * 1.5);
  tiled(layer(bk, 'near'), cam * 0.6, pulse * 2.5);
}

// ground strip with the pits of any gaps on screen
export function drawGround(bk, cam, gaps, pulse, t) {
  const c = V.ctx, th = BIOMES[bk], W = V.W;
  c.fillStyle = th.ground; c.fillRect(0, G, W, 450 - G);
  // path band and pebbles
  c.fillStyle = th.path; c.fillRect(0, G + 6, W, 14);
  if (bk === 'mangrove') { c.strokeStyle = mix(th.path, '#000000', 0.25); c.lineWidth = 2; for (let i = Math.floor(cam / 34); i < (cam + W) / 34 + 1; i++) { const x = i * 34 - cam; line(x, G + 6, x, G + 20, 2, c.strokeStyle); } }
  else if (bk === 'ruins') { for (let i = Math.floor(cam / 52); i < (cam + W) / 52 + 1; i++) { const x = i * 52 - cam; c.strokeStyle = mix(th.path, '#000000', 0.25); c.lineWidth = 2; c.strokeRect(x + 1, G + 6, 50, 14); } }
  for (let i = Math.floor(cam / 60) - 1; i < (cam + W) / 60 + 1; i++) { const x = i * 60 + hash(i + 300) * 40 - cam; ell(x, G + 34 + hash(i + 310) * 40, 3 + hash(i) * 4, 2 + hash(i) * 2, hexA('#000000', 0.18)); }
  // grass rim swaying on the beat
  c.strokeStyle = th.rim; c.globalAlpha = 0.8; c.lineWidth = 3; line(0, G + 1, W, G + 1, 3, th.rim); c.globalAlpha = 1;
  c.strokeStyle = mix(th.near, th.leaf, 0.5); c.lineWidth = 3; c.lineCap = 'round';
  const P = 38, lean = pulse * 4;
  c.beginPath();
  for (let i = Math.floor(cam / P) - 1; i < (cam + W) / P + 1; i++) {
    const x = i * P + hash(i + 70) * 26 - cam, hh = 7 + hash(i + 80) * 9;
    for (const dx of [-4, 0, 4]) { c.moveTo(x + dx, G + 2); c.quadraticCurveTo(x + dx, G - hh * 0.6, x + dx * 1.6 + lean, G - hh - (dx ? 0 : 4)); }
  }
  c.stroke();
  for (let i = Math.floor(cam / P) - 1; i < (cam + W) / P + 1; i++) if (hash(i + 90) > 0.82) { const x = i * P + hash(i + 70) * 26 - cam; ell(x + lean, G - 16, 3.5, 3.5, th.accent, 1.5); }
  // pits
  for (const gp of gaps) {
    const x = gp.x - cam, w = gp.w;
    if (x > W || x + w < 0) continue;
    const pg = c.createLinearGradient(0, G, 0, 450);
    pg.addColorStop(0, mix(th.ground, '#000000', 0.55)); pg.addColorStop(1, '#0a0410');
    c.fillStyle = pg; c.fillRect(x, G - 2, w, 452 - G);
    if (th.water) {
      const wy = G + 52 + Math.sin(t * 2) * 2; c.fillStyle = th.water; c.fillRect(x, wy, w, 450 - wy);
      c.strokeStyle = hexA('#ffffff', 0.6); c.lineWidth = 2; c.beginPath();
      for (let k = 0; k < w; k += 18) { c.moveTo(x + k, wy + 3); c.quadraticCurveTo(x + k + 5, wy + Math.sin(t * 4 + k) * 2, x + k + 10, wy + 3); } c.stroke();
    }
    // cliff faces with roots and a rim
    for (const [ex, dir] of [[x, 1], [x + w, -1]]) {
      c.fillStyle = mix(th.ground, '#000000', 0.25); c.fillRect(dir > 0 ? ex : ex - 8, G, 8, 450 - G);
      line(ex, G + 1, ex, 450, 4, OUT);
      c.strokeStyle = mix(th.near, '#000000', 0.2); c.lineWidth = 3;
      for (let k = 0; k < 3; k++) { c.beginPath(); c.moveTo(ex + dir * 2, G + 10 + k * 14); c.quadraticCurveTo(ex + dir * 14, G + 20 + k * 16, ex + dir * 6, G + 34 + k * 18); c.stroke(); }
      ell(ex + dir * 2, G + 1, 7, 4, th.rim);
    }
  }
}

export function drawCanopy(bk, cam, pulse) { tiled(layer(bk, 'canopy'), cam * 0.9, -6 + pulse * 3); }

export function drawFront(bk, cam, pulse) {
  const c = V.ctx, th = BIOMES[bk], W = V.W;
  const P = 640, off = cam * 1.35;
  c.fillStyle = mix(th.near, '#000000', 0.35);
  for (let i = Math.floor(off / P) - 1; i < (off + W) / P + 1; i++) {
    const x = i * P + hash(i + 90) * 260 - off;
    c.save(); c.translate(x, 470); c.rotate(pulse * 0.05);
    for (const [a, l] of [[-0.7, 70], [-0.25, 92], [0.2, 66], [0.6, 50]]) { c.save(); c.rotate(a); c.beginPath(); c.moveTo(-10, 0); c.quadraticCurveTo(-28, -l * 0.6, 4, -l); c.quadraticCurveTo(16, -l * 0.5, 10, 0); c.fill(); c.restore(); }
    c.restore();
  }
}

// ---------- weather ----------
const motes = [];
export function weather(bk, t, dt, speed) {
  const c = V.ctx, th = BIOMES[bk], W = V.W, kind = th.weather;
  if (V.reduced && kind !== 'rain') return;
  const want = kind === 'rain' ? (V.reduced ? 30 : 80) : 28;
  while (motes.length < want) motes.push({ x: Math.random() * W, y: Math.random() * 450, s: Math.random(), p: Math.random() * 6 });
  motes.length = want;
  const drift = (speed || 0) * 0.5;
  for (const m of motes) {
    if (kind === 'rain') {
      m.y += dt * (700 + m.s * 300); m.x -= dt * (120 + drift);
      if (m.y > 450) { m.y = -20; m.x = Math.random() * (W + 200); }
      line(m.x, m.y, m.x - 5, m.y + 14, 1.5, hexA('#d8f4ff', 0.5));
    } else if (kind === 'embers') {
      m.y -= dt * (30 + m.s * 40); m.x += Math.sin(t + m.p) * dt * 20 - dt * drift * 0.6;
      if (m.y < -10 || m.x < -10) { m.y = 460; m.x = Math.random() * W; }
      ell(m.x, m.y, 1.8 + m.s * 1.5, 1.8 + m.s * 1.5, hexA('#ffb703', 0.5 + 0.4 * Math.sin(t * 6 + m.p)));
    } else if (kind === 'fireflies') {
      m.x += Math.sin(t * 0.7 + m.p) * dt * 20 - dt * drift * 0.4; m.y += Math.cos(t * 0.9 + m.p) * dt * 14;
      if (m.x < -10) m.x = W + 10;
      const a = 0.3 + 0.7 * Math.max(0, Math.sin(t * 2 + m.p * 3)), yy = 80 + (((m.y % 260) + 260) % 260);
      ell(m.x, yy, 6, 6, hexA('#fffbb0', a * 0.25)); ell(m.x, yy, 1.8, 1.8, hexA('#fffbb0', a));
    } else if (kind === 'dust') {
      m.x -= dt * (40 + drift * 0.5 + m.s * 40); m.y += Math.sin(t + m.p) * dt * 8;
      if (m.x < -10) { m.x = W + 10; m.y = Math.random() * 400; }
      ell(m.x, m.y, 1.5 + m.s * 1.5, 1.5 + m.s * 1.5, hexA('#fff1d0', 0.35));
    } else { // pollen
      m.y -= dt * (8 + m.s * 10); m.x += Math.sin(t * 0.5 + m.p) * dt * 10 - dt * drift * 0.3;
      if (m.y < 0) { m.y = 440; m.x = Math.random() * W; } if (m.x < 0) m.x = W;
      ell(m.x, m.y, 1.5 + m.s * 1.5, 1.5 + m.s * 1.5, hexA('#fff3b0', 0.4 + 0.3 * m.s));
    }
  }
}
export function vignette(color, a) {
  const c = V.ctx, W = V.W;
  const g = c.createRadialGradient(W / 2, 225, Math.min(W, 450) * 0.5, W / 2, 225, W * 0.75);
  g.addColorStop(0, 'rgba(0,0,0,0)'); g.addColorStop(1, color ? hexA(color, a) : 'rgba(20,0,30,0.25)');
  c.fillStyle = g; c.fillRect(0, 0, W, 450);
}

// ---------- the trail map ----------
export function drawMap(t, trails, stars) {
  const c = V.ctx, W = V.W, H = 450;
  const g = c.createLinearGradient(0, 0, W, H); g.addColorStop(0, '#2f9e6a'); g.addColorStop(0.5, '#1f7a5a'); g.addColorStop(1, '#3a1f5f');
  c.fillStyle = g; c.fillRect(0, 0, W, H);
  // a river winding across
  c.strokeStyle = '#4cc9f0'; c.lineWidth = 26; c.lineCap = 'round'; c.beginPath(); c.moveTo(-20, H * 0.92);
  c.bezierCurveTo(W * 0.3, H * 0.6, W * 0.5, H * 1.05, W * 0.75, H * 0.75); c.bezierCurveTo(W * 0.9, H * 0.55, W * 0.95, H * 0.95, W + 20, H * 0.85); c.stroke();
  c.strokeStyle = hexA('#ffffff', 0.35); c.lineWidth = 3; c.setLineDash([10, 16]); c.lineDashOffset = -t * 20; c.stroke(); c.setLineDash([]);
  // biome tints
  const bands = ['canopy', 'canopy', 'mangrove', 'mangrove', 'ruins', 'ruins', 'falls', 'falls', 'ember', 'ember'];
  trails.forEach((tr, i) => { const b = BIOMES[bands[i]]; ell(W * tr.map[0], H * tr.map[1], W * 0.08, H * 0.2, hexA(b.sky[1], 0.35)); });
  // trees
  for (let i = 0; i < 40; i++) {
    const x = hash(i + 5) * W, y = H * (0.12 + hash(i + 9) * 0.85), s = 8 + hash(i + 2) * 8;
    const b = BIOMES[bands[Math.min(9, Math.floor((x / W) * 10))]];
    line(x, y, x, y - s, 3, OUT); ell(x, y - s - 4, s * 0.9, s * 0.65, b.near, 2);
  }
  // dotted trail between nodes
  c.setLineDash([2, 12]); c.lineCap = 'round'; c.lineWidth = 6; c.strokeStyle = '#fff7e8'; c.beginPath();
  trails.forEach((n, i) => { const x = W * n.map[0], y = H * n.map[1]; i ? c.lineTo(x, y) : c.moveTo(x, y); });
  c.stroke(); c.setLineDash([]);
}
