// Backdrops: the water, light shafts, the surface, cached parallax layers per
// zone, the seabed strip, foreground weed, and weather. Layers are
// pre-rendered once per zone into wide tiles, so frames only blit.
import { V, OUT, ell, hash, hexA, mix, line } from './gfx.js';
import { ZONES, TOP, G } from './data.js';

const PERIOD = 1600;
const cache = new Map();

function layer(zk, kind) {
  const key = zk + ':' + kind;
  if (cache.has(key)) return cache.get(key);
  const z = ZONES[zk];
  const cv = document.createElement('canvas'); cv.width = PERIOD; cv.height = 450;
  const c = cv.getContext('2d');
  const prev = V.ctx; V.ctx = c;
  const wrap = (x, fn) => { for (const off of [0, PERIOD, -PERIOD]) if (x + off > -260 && x + off < PERIOD + 260) fn(x + off); };
  if (kind === 'far') {
    const col = mix(z.far, z.water[1], 0.35);
    c.fillStyle = col; c.beginPath(); c.moveTo(0, 450);
    for (let x = 0; x <= PERIOD; x += 8) {
      const k = (x / PERIOD) * Math.PI * 2;
      const bump = z.gate === 'crystal' ? Math.abs(Math.sin(k * 9)) * 60 : z.gate === 'hull' ? Math.round(Math.sin(k * 5) * 2) * 18 : 26 * Math.sin(k * 6);
      c.lineTo(x, G - 90 - 40 * Math.sin(k * 2 + 1) - bump);
    }
    c.lineTo(PERIOD, 450); c.closePath(); c.fill();
    for (let i = 0; i < 7; i++) wrap((i / 7) * PERIOD + hash(i + 4) * 120, (x) => farThing(z, x, G - 80, 120 + hash(i + 11) * 120, col, hash(i + 3)));
  } else if (kind === 'mid') {
    for (let i = 0; i < 9; i++) wrap((i / 9) * PERIOD + hash(i + 23) * 100, (x) => midThing(z, x, G - 14, 90 + hash(i + 31) * 110, z.mid, hash(i + 37)));
    c.fillStyle = z.mid; c.beginPath(); c.moveTo(0, 450);
    for (let x = 0; x <= PERIOD; x += 8) { const k = (x / PERIOD) * Math.PI * 2; c.lineTo(x, G - 24 - 12 * Math.sin(k * 3) - 6 * Math.sin(k * 8)); }
    c.lineTo(PERIOD, 450); c.closePath(); c.fill();
  } else if (kind === 'near') {
    for (let i = 0; i < 18; i++) wrap((i / 18) * PERIOD + hash(i + 50) * 60, (x) => nearThing(z, x, G + 2, 14 + hash(i + 60) * 18, hash(i + 70)));
  }
  V.ctx = prev;
  cache.set(key, cv);
  return cv;
}

// distant silhouettes
function farThing(z, x, base, h, col, r) {
  const c = V.ctx; c.fillStyle = col; c.strokeStyle = col; c.lineCap = 'round';
  switch (z.gate) {
    case 'rock': ell(x, base, 60 + r * 40, h * 0.5, col); ell(x + 50, base - h * 0.2, 40, h * 0.4, col); break;
    case 'kelp': c.lineWidth = 7; for (let k = -1; k <= 1; k++) { c.beginPath(); c.moveTo(x + k * 22, base + 40); c.bezierCurveTo(x + k * 22 + 20, base - h * 0.5, x + k * 22 - 20, base - h, x + k * 22 + 8, base - h * 1.6); c.stroke(); } break;
    case 'coral': for (let k = 0; k < 4; k++) ell(x + (k - 1.5) * 30, base - k % 2 * 20, 34, 26 + r * 20, col); c.lineWidth = 9; for (let k = 0; k < 3; k++) { c.beginPath(); c.moveTo(x + k * 30 - 30, base); c.quadraticCurveTo(x + k * 30 - 40, base - h * 0.6, x + k * 30 - 20, base - h * 0.9); c.stroke(); } break;
    case 'hull': c.beginPath(); c.moveTo(x - 110, base); c.quadraticCurveTo(x - 90, base - h * 0.5, x - 40, base - h * 0.55); c.lineTo(x + 100, base - h * 0.45); c.lineTo(x + 120, base); c.closePath(); c.fill(); c.lineWidth = 6; line(x + 10, base - h * 0.5, x + 30 + r * 20, base - h * 1.3, 6, col); break;
    case 'crystal': for (let k = 0; k < 3; k++) { const kx = x + (k - 1) * 28, kh = h * (0.7 + hash(x + k) * 0.6); c.beginPath(); c.moveTo(kx - 12, base); c.lineTo(kx, base - kh); c.lineTo(kx + 12, base); c.closePath(); c.fill(); } break;
  }
}
// mid layer: the zone's signature shapes, still in silhouette but warmer
function midThing(z, x, base, h, col, r) {
  const c = V.ctx; c.fillStyle = col; c.strokeStyle = col; c.lineCap = 'round';
  switch (z.gate) {
    case 'rock': {
      c.beginPath(); c.moveTo(x - 50, base); c.quadraticCurveTo(x - 46, base - h, x, base - h * 1.05); c.quadraticCurveTo(x + 46, base - h, x + 50, base); c.closePath(); c.fill();
      c.fillStyle = mix(col, z.water[1], 0.5); ell(x, base - h * 0.35, 16, 22, c.fillStyle); // an arch window
      c.strokeStyle = mix(col, z.plant, 0.4); c.lineWidth = 4; for (let k = 0; k < 5; k++) { c.beginPath(); c.moveTo(x - 60 + k * 8, base); c.quadraticCurveTo(x - 64 + k * 8, base - 20, x - 56 + k * 8, base - 34 - k % 2 * 8); c.stroke(); }
      break;
    }
    case 'kelp': {
      c.lineWidth = 6; c.strokeStyle = mix(col, z.plant, 0.25);
      for (let k = 0; k < 2; k++) {
        const kx = x + k * 26; c.beginPath(); c.moveTo(kx, base + 20);
        c.bezierCurveTo(kx + 24, base - h * 0.6, kx - 24, base - h * 1.2, kx + 6, base - h * 2.2); c.stroke();
        for (let j = 1; j < 7; j++) { const t = j / 7, lx = kx + Math.sin(t * 6) * 10, ly = base + 20 - t * (h * 2.2 + 20); ell(lx + (j % 2 ? 10 : -10), ly, 12, 5, c.strokeStyle, 0, j % 2 ? -0.6 : 0.6); }
      }
      break;
    }
    case 'coral': {
      if (r < 0.5) { // branching coral
        c.lineWidth = 9; const br = (bx, by, a, l, d) => { if (d > 3) return; const ex = bx + Math.cos(a) * l, ey = by + Math.sin(a) * l; c.beginPath(); c.moveTo(bx, by); c.lineTo(ex, ey); c.lineWidth = 10 - d * 2; c.stroke(); br(ex, ey, a - 0.45, l * 0.72, d + 1); br(ex, ey, a + 0.4, l * 0.7, d + 1); };
        br(x, base, -Math.PI / 2, h * 0.4, 0);
      } else { // a sea fan and a brain coral
        c.beginPath(); c.moveTo(x, base); for (let k = 0; k <= 10; k++) { const a = Math.PI + (k / 10) * Math.PI; c.lineTo(x + Math.cos(a) * h * 0.55, base - 10 + Math.sin(a) * h * 0.7); } c.closePath(); c.fill();
        ell(x + 60, base - 16, 34, 24, mix(col, z.accent, 0.2));
      }
      break;
    }
    case 'hull': {
      c.save(); c.translate(x, base); c.rotate(-0.12 + r * 0.2);
      c.beginPath(); c.moveTo(-120, 0); c.quadraticCurveTo(-110, -70, -60, -80); c.lineTo(90, -70); c.quadraticCurveTo(120, -40, 110, 0); c.closePath(); c.fill();
      c.fillStyle = mix(col, z.water[2], 0.4); for (let k = 0; k < 4; k++) ell(-60 + k * 40, -45, 7, 7, c.fillStyle);
      c.fillStyle = col; c.fillRect(-10, -80 - h * 0.6, 8, h * 0.6); c.fillRect(-40, -60 - h * 0.5, 70, 5);
      c.restore();
      break;
    }
    case 'crystal': {
      for (let k = 0; k < 4; k++) { const kx = x + (k - 1.5) * 18, kh = h * (0.4 + hash(x * 3 + k) * 0.7), a = (k - 1.5) * 0.15; c.save(); c.translate(kx, base); c.rotate(a); c.beginPath(); c.moveTo(-9, 0); c.lineTo(-9, -kh * 0.8); c.lineTo(0, -kh); c.lineTo(9, -kh * 0.8); c.lineTo(9, 0); c.closePath(); c.fill(); c.fillStyle = hexA(z.accent, 0.25); c.fillRect(-3, -kh * 0.8, 3, kh * 0.7); c.fillStyle = col; c.restore(); }
      break;
    }
  }
}
// near the sand: small, bright, outlined things
function nearThing(z, x, base, s, r) {
  const c = V.ctx, k = Math.floor(r * 4);
  switch (z.gate) {
    case 'rock': if (k === 0) star(x, base - 6, 9, '#ff8fa3'); else if (k === 1) shell(x, base - 4, '#ffe0c2'); else grass(x, base, s, z.plant); break;
    case 'kelp': if (k < 2) grass(x, base, s * 1.4, z.plant); else rocky(x, base, s, mix(z.sandDark, '#000000', 0.15)); break;
    case 'coral': if (k === 0) anemone(x, base, s, '#ff6fa8'); else if (k === 1) anemone(x, base, s, '#ffb35a'); else if (k === 2) star(x, base - 6, 8, '#ffd23f'); else grass(x, base, s, z.plant); break;
    case 'hull': if (k === 0) { ell(x, base - 12, 12, 15, '#7a4a2a', 2.2); line(x - 12, base - 18, x + 12, base - 18, 2, OUT); line(x - 12, base - 6, x + 12, base - 6, 2, OUT); } else if (k === 1) shell(x, base - 4, '#d9c7a8'); else grass(x, base, s, z.plant); break;
    case 'crystal': if (k < 2) { for (let j = 0; j < 3; j++) { const mx = x + j * 8 - 8, mh = s * (0.6 + j % 2 * 0.5); line(mx, base, mx, base - mh, 3, '#3a2f6f'); ell(mx, base - mh, 4, 3, z.accent, 1.5); } } else rocky(x, base, s, '#2a2250'); break;
  }
}
function star(x, y, r, col) { const c = V.ctx; c.beginPath(); for (let i = 0; i < 10; i++) { const a = -Math.PI / 2 + (i * Math.PI) / 5, rr = i % 2 ? r * 0.45 : r; c.lineTo(x + Math.cos(a) * rr, y + Math.sin(a) * rr * 0.6); } c.closePath(); c.fillStyle = col; c.fill(); c.lineWidth = 2; c.strokeStyle = OUT; c.stroke(); }
function shell(x, y, col) { const c = V.ctx; c.beginPath(); c.moveTo(x - 8, y + 3); c.quadraticCurveTo(x, y - 12, x + 8, y + 3); c.closePath(); c.fillStyle = col; c.fill(); c.lineWidth = 2; c.strokeStyle = OUT; c.stroke(); for (const d of [-4, 0, 4]) line(x, y + 3, x + d, y - 5, 1.2, OUT); }
function grass(x, base, s, col) { const c = V.ctx; c.lineCap = 'round'; for (const d of [-5, 0, 5]) { c.beginPath(); c.moveTo(x + d, base); c.quadraticCurveTo(x + d - 4, base - s * 0.6, x + d * 1.6 + 2, base - s - (d ? 0 : 5)); c.lineWidth = 6; c.strokeStyle = OUT; c.stroke(); c.lineWidth = 3.4; c.strokeStyle = col; c.stroke(); } }
function rocky(x, base, s, col) { ell(x, base - s * 0.3, s, s * 0.5, col, 2.2); ell(x - s * 0.3, base - s * 0.5, s * 0.3, s * 0.15, hexA('#ffffff', 0.2)); }
function anemone(x, base, s, col) { const c = V.ctx; for (let i = 0; i < 7; i++) { const a = -Math.PI / 2 + (i - 3) * 0.32; c.beginPath(); c.moveTo(x, base - 4); c.lineTo(x + Math.cos(a) * s, base - 4 + Math.sin(a) * s); c.lineWidth = 6; c.strokeStyle = OUT; c.stroke(); c.lineWidth = 3.4; c.strokeStyle = col; c.stroke(); } ell(x, base - 3, 8, 5, mix(col, '#000000', 0.2), 2); }

function tiled(cv, off, y) {
  const c = V.ctx, o = ((off % PERIOD) + PERIOD) % PERIOD;
  for (let x = -o; x < V.W; x += PERIOD) c.drawImage(cv, x, y || 0);
}

// Warm the layer cache for a zone (so the first frame in it doesn't stall).
export function preload(zk) { for (const k of ['far', 'mid', 'near']) layer(zk, k); }

// ---------- per frame ----------
export function drawBack(zk, cam, t, pulse, flow) {
  const c = V.ctx, z = ZONES[zk], W = V.W;
  const g = c.createLinearGradient(0, 0, 0, 450);
  g.addColorStop(0, z.water[0]); g.addColorStop(0.45, z.water[1]); g.addColorStop(1, z.water[2]);
  c.fillStyle = g; c.fillRect(0, 0, W, 450);
  // light shafts from the surface, swaying, brighter in the flow
  const n = z.dark ? 3 : 6, shaftA = (z.dark ? 0.05 : 0.11) + flow * 0.015 + pulse * 0.015;
  for (let i = 0; i < n; i++) {
    const bx = ((hash(i + 3) * 1400 - cam * 0.05) % 1400 + 1400) % 1400 - 200 + Math.sin(t * 0.4 + i) * 30, w = 40 + hash(i + 9) * 70;
    const sg = c.createLinearGradient(0, 0, 0, 420); sg.addColorStop(0, hexA(z.light, shaftA * (1 + Math.sin(t * 0.8 + i * 2) * 0.4))); sg.addColorStop(1, hexA(z.light, 0));
    c.fillStyle = sg; c.beginPath(); c.moveTo(bx, 0); c.lineTo(bx + w, 0); c.lineTo(bx + w * 0.6 + 160, 420); c.lineTo(bx + 120, 420); c.closePath(); c.fill();
  }
  if (z.dark) for (let i = 0; i < 30; i++) { const x = ((hash(i) * W * 1.5 - cam * 0.03) % W + W) % W, y = 60 + hash(i + 40) * 300, tw = 0.5 + 0.5 * Math.sin(t * 2 + i); ell(x, y, 1 + tw, 1 + tw, hexA(z.accent, 0.15 + tw * 0.35)); }
  tiled(layer(zk, 'far'), cam * 0.1, Math.sin(t * 0.5) * 1.5);
  tiled(layer(zk, 'mid'), cam * 0.3, pulse * 1.5);
}
// the surface band at the top: bright, wavy, with a shimmer line
export function drawSurface(zk, cam, t, pulse) {
  const c = V.ctx, z = ZONES[zk], W = V.W;
  if (z.dark) { const g = c.createLinearGradient(0, 0, 0, TOP + 10); g.addColorStop(0, hexA('#000010', 0.55)); g.addColorStop(1, hexA('#000010', 0)); c.fillStyle = g; c.fillRect(0, 0, W, TOP + 10); return; }
  c.fillStyle = hexA(mix(z.water[0], '#ffffff', 0.5), 0.75); c.beginPath(); c.moveTo(0, 0);
  for (let x = 0; x <= W + 10; x += 10) c.lineTo(x, TOP - 10 + Math.sin((x + cam * 0.8) * 0.03 + t * 2) * 3 + Math.sin((x + cam) * 0.07 - t * 3) * 1.5);
  c.lineTo(W, 0); c.closePath(); c.fill();
  c.strokeStyle = hexA('#ffffff', 0.85); c.lineWidth = 2.5; c.beginPath();
  for (let x = 0; x <= W + 10; x += 10) { const y = TOP - 10 + Math.sin((x + cam * 0.8) * 0.03 + t * 2) * 3 + Math.sin((x + cam) * 0.07 - t * 3) * 1.5; x ? c.lineTo(x, y) : c.moveTo(x, y); }
  c.stroke();
  // caustic glints under the surface
  c.fillStyle = hexA('#ffffff', 0.25 + pulse * 0.1);
  for (let i = 0; i < 14; i++) { const x = ((hash(i + 5) * W - cam * 0.8 + Math.sin(t + i) * 10) % W + W) % W, y = TOP + 4 + hash(i + 8) * 16; ell(x, y, 10 + hash(i) * 12, 2, c.fillStyle); }
}
// seabed strip with ripples, plus the near layer standing on it
export function drawSeabed(zk, cam, pulse, t) {
  const c = V.ctx, z = ZONES[zk], W = V.W;
  tiled(layer(zk, 'near'), cam * 1, 0);
  c.fillStyle = z.sand; c.beginPath(); c.moveTo(0, 450);
  for (let x = 0; x <= W + 12; x += 12) c.lineTo(x, G + 2 + Math.sin((x + cam) * 0.02) * 3);
  c.lineTo(W, 450); c.closePath(); c.fill();
  c.lineWidth = 3; c.strokeStyle = OUT; c.stroke();
  c.fillStyle = z.sandDark;
  for (let i = Math.floor(cam / 46) - 1; i < (cam + W) / 46 + 1; i++) { const x = i * 46 + hash(i + 300) * 30 - cam, y = G + 18 + hash(i + 310) * 26; ell(x, y, 10 + hash(i) * 8, 2.2, c.fillStyle); }
  // little tufts swaying on the beat
  c.strokeStyle = mix(z.plant, OUT, 0.15); c.lineWidth = 3; c.lineCap = 'round';
  const P = 54, lean = pulse * 4 + Math.sin(t * 1.5) * 2; c.beginPath();
  for (let i = Math.floor(cam / P) - 1; i < (cam + W) / P + 1; i++) if (hash(i + 77) > 0.5) { const x = i * P + hash(i + 70) * 30 - cam, hh = 6 + hash(i + 80) * 8; for (const dx of [-3, 3]) { c.moveTo(x + dx, G + 3); c.quadraticCurveTo(x + dx, G - hh * 0.6, x + dx * 1.6 + lean, G - hh); } }
  c.stroke();
}
// dark weed passing in front of everything
export function drawFront(zk, cam, pulse, t) {
  const c = V.ctx, z = ZONES[zk], W = V.W;
  const P = 700, off = cam * 1.4;
  c.fillStyle = mix(z.water[2], '#000000', z.dark ? 0.5 : 0.35);
  for (let i = Math.floor(off / P) - 1; i < (off + W) / P + 1; i++) {
    const x = i * P + hash(i + 90) * 300 - off;
    c.save(); c.translate(x, 462); c.rotate(Math.sin(t * 1.2 + i) * 0.06 + pulse * 0.03);
    for (const [a, l] of [[-0.5, 80], [-0.15, 104], [0.2, 74], [0.5, 56]]) { c.save(); c.rotate(a); c.beginPath(); c.moveTo(-8, 0); c.bezierCurveTo(-26, -l * 0.4, 10, -l * 0.7, 2, -l); c.bezierCurveTo(18, -l * 0.6, -8, -l * 0.3, 10, 0); c.fill(); c.restore(); }
    c.restore();
  }
}

// ---------- weather ----------
const motes = [];
export function weather(zk, t, dt, speed) {
  const z = ZONES[zk], W = V.W, kind = z.weather;
  const want = V.reduced ? 10 : 34;
  while (motes.length < want) motes.push({ x: Math.random() * W, y: TOP + Math.random() * (G - TOP), s: Math.random(), p: Math.random() * 6 });
  motes.length = want;
  const drift = (speed || 0) * 0.35;
  for (const m of motes) {
    m.x -= dt * (drift * (0.5 + m.s * 0.6) + 6);
    if (kind === 'snow') m.y += dt * (12 + m.s * 14);
    else if (kind === 'spawn') m.y -= dt * (14 + m.s * 16);
    else m.y += Math.sin(t * 0.8 + m.p) * dt * 8;
    if (m.x < -10) { m.x = W + 10; m.y = TOP + Math.random() * (G - TOP); }
    if (m.y > G) m.y = TOP; if (m.y < TOP) m.y = G;
    const a = 0.25 + 0.35 * Math.max(0, Math.sin(t * 2 + m.p * 3));
    if (kind === 'snow') { ell(m.x, m.y, 1.4 + m.s, 1.4 + m.s, hexA('#e8eeff', 0.5)); if (m.s > 0.7) ell(m.x, m.y, 5, 5, hexA(z.accent, a * 0.4)); }
    else if (kind === 'spawn') ell(m.x, m.y, 1.6 + m.s * 1.6, 1.6 + m.s * 1.6, hexA('#ffc2dc', 0.4 + a * 0.5));
    else if (kind === 'drift') ell(m.x, m.y, 4 + m.s * 3, 1.6, hexA(z.plant, 0.45), 0, Math.sin(t + m.p));
    else if (kind === 'silt') ell(m.x, m.y, 1.5 + m.s * 1.5, 1.5 + m.s * 1.5, hexA('#e8d8b8', 0.35));
    else ell(m.x, m.y, 1.2 + m.s * 1.4, 1.2 + m.s * 1.4, hexA('#ffffff', a));
  }
}
export function vignette(color, a) {
  const c = V.ctx, W = V.W;
  const g = c.createRadialGradient(W / 2, 225, Math.min(W, 450) * 0.5, W / 2, 225, W * 0.75);
  g.addColorStop(0, 'rgba(0,0,0,0)'); g.addColorStop(1, color ? hexA(color, a) : 'rgba(5,10,40,0.3)');
  c.fillStyle = g; c.fillRect(0, 0, W, 450);
}

// ---------- the dive map: a slice of ocean getting deeper to the right ----------
export function drawMap(t, dives) {
  const c = V.ctx, W = V.W, H = 450;
  const g = c.createLinearGradient(0, 0, W, H * 0.6); g.addColorStop(0, '#6fe3d8'); g.addColorStop(0.35, '#2b8fc0'); g.addColorStop(0.7, '#2a3f9f'); g.addColorStop(1, '#120f3f');
  c.fillStyle = g; c.fillRect(0, 0, W, H);
  // light from the surface on the shallow side
  for (let i = 0; i < 4; i++) { const x = 40 + i * 90 + Math.sin(t * 0.5 + i) * 10; const sg = c.createLinearGradient(0, 0, 0, H); sg.addColorStop(0, 'rgba(255,255,240,.18)'); sg.addColorStop(1, 'rgba(255,255,240,0)'); c.fillStyle = sg; c.beginPath(); c.moveTo(x, 0); c.lineTo(x + 40, 0); c.lineTo(x + 160, H); c.lineTo(x + 90, H); c.closePath(); c.fill(); }
  // the seafloor shelving away into the trench
  c.fillStyle = '#f2d49b'; c.beginPath(); c.moveTo(0, H);
  for (let x = 0; x <= W; x += 10) { const k = x / W; c.lineTo(x, H * (0.72 + 0.2 * k * k) + Math.sin(x * 0.04) * 4); }
  c.lineTo(W, H); c.closePath();
  const sg = c.createLinearGradient(0, 0, W, 0); sg.addColorStop(0, '#f2d49b'); sg.addColorStop(0.5, '#b59a7a'); sg.addColorStop(1, '#2a2250'); c.fillStyle = sg; c.fill();
  c.lineWidth = 3; c.strokeStyle = OUT; c.stroke();
  // zone landmarks along the floor
  for (let i = 0; i < 26; i++) {
    const k = hash(i + 5), x = k * W, y = H * (0.72 + 0.2 * k * k) + 2, zk = ['shallows', 'kelp', 'coral', 'wreck', 'trench'][Math.min(4, Math.floor(k * 5))], z = ZONES[zk];
    if (zk === 'kelp') { c.lineWidth = 3; c.strokeStyle = z.near; c.beginPath(); c.moveTo(x, y); c.quadraticCurveTo(x + 8, y - 30, x - 2, y - 60 - hash(i) * 30); c.stroke(); }
    else if (zk === 'coral') ell(x, y - 6, 10, 9, hash(i) > 0.5 ? '#ff6fa8' : '#ffb35a', 2);
    else if (zk === 'trench') { ell(x, y - 8, 3, 3, z.accent); }
    else ell(x, y - 3, 7, 4, z.near, 1.5);
  }
  // bubbles rising
  for (let i = 0; i < 16; i++) { const x = hash(i) * W, y = ((H - t * (20 + hash(i + 3) * 20) - hash(i + 7) * H) % H + H) % H; ell(x, y, 3, 3, 'rgba(255,255,255,.35)'); }
  // dotted route between the dives
  c.setLineDash([2, 12]); c.lineCap = 'round'; c.lineWidth = 6; c.strokeStyle = '#fff7e8'; c.beginPath();
  dives.forEach((n, i) => { const x = W * n.map[0], y = H * n.map[1]; i ? c.lineTo(x, y) : c.moveTo(x, y); });
  c.stroke(); c.setLineDash([]);
  // the surface
  c.fillStyle = 'rgba(255,255,255,.5)'; c.beginPath(); c.moveTo(0, 0); for (let x = 0; x <= W; x += 10) c.lineTo(x, 6 + Math.sin(x * 0.03 + t * 2) * 3); c.lineTo(W, 0); c.closePath(); c.fill();
}
