// Each court's backdrop, drawn once into an offscreen canvas (per court and
// screen height) and blitted every frame: sky, the world behind the court,
// the floor with its lane and doodles. Frame y is offset by V.oy so taller
// phones get more sky, never a different shot.
import { V, OUT, hash, mix, hexA, roundRect, ell, line, poly } from './gfx.js';
import { W } from './data.js';

export const HORIZON = 400; // frame y where the floor meets the back

const cache = new Map();
export function backdrop(court) {
  const k = court.id + ':' + V.H;
  if (!cache.has(k)) {
    const R = 2, cv = document.createElement('canvas');
    cv.width = W * R; cv.height = V.H * R;
    const c = cv.getContext('2d'), save = V.ctx; V.ctx = c; c.scale(R, R);
    paint(court, V.oy + HORIZON);
    V.ctx = save; cache.set(k, cv);
  }
  return cache.get(k);
}

function sky(court, hz) {
  const c = V.ctx, g = c.createLinearGradient(0, 0, 0, hz);
  g.addColorStop(0, court.sky[1]); g.addColorStop(1, court.sky[0]);
  c.fillStyle = g; c.fillRect(0, 0, W, hz + 2);
}
function floor(court, hz, plank) {
  const c = V.ctx, H = V.H, g = c.createLinearGradient(0, hz, 0, H);
  g.addColorStop(0, mix(court.ground, '#000000', 0.18)); g.addColorStop(1, court.ground);
  c.fillStyle = g; c.fillRect(0, hz, W, H - hz);
  if (plank) {
    c.strokeStyle = hexA('#000000', 0.12); c.lineWidth = 1.2;
    for (let i = -14; i <= 14; i++) { c.beginPath(); c.moveTo(W / 2 + i * 26, hz); c.lineTo(W / 2 + i * 60, H); c.stroke(); }
    for (let y = hz + 12, s = 10; y < H; y += s, s *= 1.18) { c.globalAlpha = 0.5; line(0, y, W, y, 0.8, hexA('#000000', 0.12)); c.globalAlpha = 1; }
  }
  // the lane, painted, in perspective
  c.fillStyle = hexA(court.accent, 0.28);
  poly([[136, hz], [224, hz], [262, H], [98, H]], hexA(court.accent, 0.22));
  c.strokeStyle = court.line; c.lineWidth = 3; c.lineJoin = 'round';
  c.beginPath(); c.moveTo(98, H); c.lineTo(136, hz); c.lineTo(224, hz); c.lineTo(262, H); c.stroke();
  // the three-point arc
  c.beginPath(); c.ellipse(W / 2, hz, 166, (H - hz) * 0.72, 0, 0, Math.PI); c.stroke();
  // the back line
  line(0, hz + 1, W, hz + 1, 4, court.line);
}
function sun(x, y, r, col) { const c = V.ctx, g = c.createRadialGradient(x, y, 0, x, y, r * 2.6); g.addColorStop(0, hexA(col, 0.5)); g.addColorStop(1, hexA(col, 0)); c.fillStyle = g; c.fillRect(x - r * 3, y - r * 3, r * 6, r * 6); ell(x, y, r, r, col); }
function cloud(x, y, s, col) { ell(x, y, 22 * s, 10 * s, col); ell(x - 16 * s, y + 3 * s, 14 * s, 8 * s, col); ell(x + 18 * s, y + 2 * s, 16 * s, 9 * s, col); ell(x + 2 * s, y - 7 * s, 14 * s, 9 * s, col); }
function windows(x, y, w, h, cols, rows, lit, dark, seed) {
  const c = V.ctx, gw = w / cols, gh = h / rows;
  for (let i = 0; i < cols; i++) for (let j = 0; j < rows; j++) {
    c.fillStyle = hash(seed + i * 7 + j * 13) < 0.55 ? lit : dark;
    c.fillRect(x + i * gw + gw * 0.25, y + j * gh + gh * 0.25, gw * 0.5, gh * 0.5);
  }
}

function paint(court, hz) {
  const c = V.ctx, H = V.H;
  sky(court, hz);
  if (court.id === 'chalk') {
    sun(300, hz - 250, 26, '#fff1b8');
    cloud(70, hz - 260, 1.1, '#fff8ec'); cloud(220, hz - 300, 0.8, '#fff8ec');
    // the school, red brick with tall windows
    c.fillStyle = '#c4553f'; c.fillRect(0, hz - 150, W, 150);
    c.fillStyle = '#a8432f'; for (let y = hz - 146; y < hz; y += 8) for (let x = (y / 8) % 2 ? 0 : 10; x < W; x += 20) c.fillRect(x, y, 18, 1.2);
    line(0, hz - 150, W, hz - 150, 4, OUT);
    c.fillStyle = '#7a2e22'; c.fillRect(0, hz - 156, W, 8);
    for (let i = 0; i < 6; i++) { const x = 16 + i * 60; roundRect(x, hz - 132, 38, 58, 4); c.fillStyle = '#9fd3e6'; c.fill(); c.lineWidth = 3; c.strokeStyle = OUT; c.stroke(); line(x + 19, hz - 132, x + 19, hz - 74, 2, '#fff8ec'); line(x, hz - 103, x + 38, hz - 103, 2, '#fff8ec'); }
    // a chain-link fence
    c.strokeStyle = hexA('#5d6b73', 0.55); c.lineWidth = 1.1;
    for (let x = -60; x < W + 60; x += 9) { c.beginPath(); c.moveTo(x, hz - 64); c.lineTo(x + 64, hz); c.stroke(); c.beginPath(); c.moveTo(x + 64, hz - 64); c.lineTo(x, hz); c.stroke(); }
    for (let x = 0; x <= W; x += 72) line(x, hz - 70, x, hz, 4, '#5d6b73');
    line(0, hz - 68, W, hz - 68, 3, '#5d6b73');
    floor(court, hz, false);
    // chalk doodles on the court
    c.strokeStyle = hexA('#ffffff', 0.55); c.lineWidth = 2.5;
    const st = (x, y, r) => { c.beginPath(); for (let i = 0; i <= 10; i++) { const a = -Math.PI / 2 + (i * Math.PI) / 5, rr = i % 2 ? r * 0.45 : r; c.lineTo(x + Math.cos(a) * rr, y + Math.sin(a) * rr * 0.6); } c.stroke(); };
    st(40, hz + 40, 16); st(322, hz + 70, 12);
    for (let i = 0; i < 4; i++) { c.strokeRect(286 + (i % 2) * 22, H - 30 - i * 16, 22, 14); }
    c.beginPath(); c.arc(56, H - 40, 12, 0, Math.PI * 2); c.stroke();
    for (let i = 0; i < 8; i++) { const a = (i / 8) * Math.PI * 2; line(56 + Math.cos(a) * 16, H - 40 + Math.sin(a) * 16, 56 + Math.cos(a) * 22, H - 40 + Math.sin(a) * 22, 2.5, hexA('#ffffff', 0.5)); }
  } else if (court.id === 'roof') {
    sun(200, hz - 70, 46, '#ffd27a');
    // the skyline: two layers of towers with lit windows
    for (let L = 0; L < 2; L++) {
      const col = L ? '#3a2550' : '#5a3a6e';
      for (let i = 0, x = -10; x < W; i++) {
        const w = 30 + hash(i * 3 + L * 50) * 40, h = (L ? 70 : 120) + hash(i * 5 + L * 9) * (L ? 90 : 110);
        c.fillStyle = col; c.fillRect(x, hz - 40 - h, w, h + 40);
        windows(x + 3, hz - 40 - h + 6, w - 6, h - 10, Math.max(2, Math.floor(w / 10)), Math.floor(h / 14), L ? '#ffd166' : hexA('#ffd166', 0.5), hexA('#000000', 0.15), i * 31 + L);
        x += w + 3;
      }
    }
    // a water tank on stilts
    c.fillStyle = '#2a1a3a'; line(286, hz - 40, 290, hz - 100, 4, '#2a1a3a'); line(326, hz - 40, 322, hz - 100, 4, '#2a1a3a');
    roundRect(280, hz - 150, 48, 54, 6); c.fill(); poly([[276, hz - 150], [304, hz - 172], [332, hz - 150]], '#2a1a3a');
    // the parapet
    c.fillStyle = '#6b5a7a'; c.fillRect(0, hz - 40, W, 40); c.fillStyle = '#8a7894'; c.fillRect(0, hz - 44, W, 8); line(0, hz - 44, W, hz - 44, 3, OUT);
    for (let x = 6; x < W; x += 48) { c.fillStyle = '#5a4a68'; c.fillRect(x, hz - 34, 40, 28); }
    floor(court, hz, false);
    c.fillStyle = hexA('#000000', 0.15); for (let i = 0; i < 30; i++) ell(hash(i) * W, hz + 10 + hash(i + 40) * (H - hz - 10), 6 + hash(i + 9) * 10, 2 + hash(i + 3) * 3, hexA('#000000', 0.12));
  } else if (court.id === 'pier') {
    sun(60, hz - 280, 22, '#fffbe0');
    cloud(160, hz - 250, 1, '#ffffff'); cloud(300, hz - 210, 0.7, '#ffffff'); cloud(40, hz - 160, 0.6, '#ffffff');
    // the sea
    const g = c.createLinearGradient(0, hz - 110, 0, hz); g.addColorStop(0, '#2a8fc4'); g.addColorStop(1, '#1d6f9e');
    c.fillStyle = g; c.fillRect(0, hz - 110, W, 110);
    for (let i = 0; i < 40; i++) line(hash(i) * W, hz - 100 + hash(i + 7) * 90, hash(i) * W + 8 + hash(i + 2) * 10, hz - 100 + hash(i + 7) * 90, 1.6, hexA('#ffffff', 0.45));
    // an island with a lighthouse
    poly([[230, hz - 110], [262, hz - 128], [300, hz - 124], [330, hz - 110]], '#3f7d4f', 2.5);
    c.fillStyle = '#fff8ec'; c.fillRect(276, hz - 168, 10, 42); c.fillStyle = '#ff6b6b'; c.fillRect(276, hz - 156, 10, 8); c.fillRect(276, hz - 138, 10, 8);
    poly([[274, hz - 168], [281, hz - 178], [288, hz - 168]], '#ff6b6b', 2); c.lineWidth = 2; c.strokeStyle = OUT; c.strokeRect(276, hz - 168, 10, 42);
    // the pier rail
    for (let x = 0; x <= W; x += 40) { c.fillStyle = '#8a5a34'; c.fillRect(x - 4, hz - 52, 8, 52); c.lineWidth = 2; c.strokeStyle = OUT; c.strokeRect(x - 4, hz - 52, 8, 52); }
    c.fillStyle = '#b27a48'; c.fillRect(0, hz - 50, W, 7); c.fillRect(0, hz - 28, W, 6);
    line(0, hz - 50, W, hz - 50, 2, OUT);
    floor(court, hz, true);
  } else if (court.id === 'hall') {
    // panelled walls, high windows with light shafts, pennants
    const g = c.createLinearGradient(0, 0, 0, hz); g.addColorStop(0, '#5a3426'); g.addColorStop(1, '#8a5638');
    c.fillStyle = g; c.fillRect(0, 0, W, hz);
    for (let x = 0; x < W; x += 30) line(x, 0, x, hz, 1.5, hexA('#000000', 0.15));
    for (let i = 0; i < 4; i++) { const x = 20 + i * 90; roundRect(x, hz - 330, 50, 70, 25); c.fillStyle = '#ffe7b0'; c.fill(); c.lineWidth = 3; c.strokeStyle = OUT; c.stroke(); line(x + 25, hz - 330, x + 25, hz - 260, 2, '#c08a4a'); }
    c.globalAlpha = 0.12; for (let i = 0; i < 4; i++) { const x = 20 + i * 90; poly([[x, hz - 280], [x + 50, hz - 280], [x + 110, hz], [x + 40, hz]], '#fff1c8'); } c.globalAlpha = 1;
    const pen = ['#ff6b6b', '#ffd166', '#2ec4b6', '#ff9f1c', '#8ecae6', '#e98bd8'];
    for (let i = 0; i < 6; i++) { const x = 18 + i * 58; poly([[x, hz - 236], [x + 34, hz - 236], [x + 17, hz - 200]], pen[i], 2.5); }
    // bleachers
    for (let r = 0; r < 4; r++) { const y = hz - 120 + r * 30; c.fillStyle = r % 2 ? '#6a3f2a' : '#7a4a30'; c.fillRect(0, y, W, 30); line(0, y, W, y, 2.5, OUT); }
    floor(court, hz, true);
    c.globalAlpha = 0.15; for (let i = 0; i < 4; i++) ell(45 + i * 90, hz + 50, 40, 12, '#fff8e0'); c.globalAlpha = 1;
  } else if (court.id === 'neon') {
    for (let i = 0; i < 50; i++) ell(hash(i) * W, hash(i + 5) * (hz - 200), 1 + hash(i + 2), 1 + hash(i + 2), hexA('#ffffff', 0.4 + hash(i + 8) * 0.5));
    for (let L = 0; L < 2; L++) {
      for (let i = 0, x = -10; x < W; i++) {
        const w = 34 + hash(i * 4 + L * 70) * 40, h = (L ? 80 : 150) + hash(i * 6 + L * 13) * (L ? 70 : 100);
        c.fillStyle = L ? '#140a2e' : '#22124a'; c.fillRect(x, hz - 30 - h, w, h + 30);
        windows(x + 3, hz - 30 - h + 6, w - 6, h - 12, Math.max(2, Math.floor(w / 11)), Math.floor(h / 16), L ? hexA('#5ef2ff', 0.5) : hexA('#ff4fd8', 0.25), hexA('#000000', 0.2), i * 17 + L * 3);
        x += w + 4;
      }
    }
    // neon signs of our own
    const neon = (fn, col) => { c.save(); c.shadowColor = col; c.shadowBlur = 12; c.strokeStyle = col; c.lineWidth = 3; c.lineCap = 'round'; fn(); c.restore(); };
    neon(() => { roundRect(30, hz - 250, 80, 30, 10); c.stroke(); c.font = '900 17px system-ui, sans-serif'; c.fillStyle = '#ff4fd8'; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText('OPEN', 70, hz - 235); }, '#ff4fd8');
    neon(() => { c.beginPath(); c.arc(300, hz - 210, 18, 0, Math.PI * 2); c.stroke(); c.beginPath(); c.moveTo(282, hz - 210); c.lineTo(318, hz - 210); c.moveTo(300, hz - 228); c.lineTo(300, hz - 192); c.stroke(); }, '#ffd166');
    neon(() => { c.beginPath(); c.moveTo(190, hz - 280); c.lineTo(205, hz - 260); c.lineTo(190, hz - 240); c.lineTo(205, hz - 220); c.stroke(); }, '#5ef2ff');
    // a glowing fence
    c.strokeStyle = hexA('#5ef2ff', 0.25); c.lineWidth = 1;
    for (let x = -60; x < W + 60; x += 10) { c.beginPath(); c.moveTo(x, hz - 60); c.lineTo(x + 60, hz); c.stroke(); c.beginPath(); c.moveTo(x + 60, hz - 60); c.lineTo(x, hz); c.stroke(); }
    floor(court, hz, false);
    // wet floor: the signs reflect
    c.globalAlpha = 0.25; ell(70, hz + 40, 30, 8, '#ff4fd8'); ell(300, hz + 60, 20, 6, '#ffd166'); ell(200, hz + 30, 10, 20, '#5ef2ff'); c.globalAlpha = 1;
  }
  // a dark strip along the top for the scoreboard to sit on
  const tg = c.createLinearGradient(0, 0, 0, 70); tg.addColorStop(0, hexA('#120818', 0.55)); tg.addColorStop(1, hexA('#120818', 0));
  c.fillStyle = tg; c.fillRect(0, 0, W, 70);
}

// The wind flag: a pole on the left with a pennant that streams the way
// the wind blows, longer the stronger it is.
export function drawFlag(court, wind, t) {
  if (!court.wind) return;
  const c = V.ctx, x = 26, base = V.oy + HORIZON - 20, top = base - 150, s = Math.min(1, Math.abs(wind) / court.wind), dir = Math.sign(wind) || 1;
  line(x, base, x, top, 4, '#d8d8e0'); line(x, base, x, top, 1.4, OUT);
  ell(x, top, 4, 4, '#ffd166', 2);
  const len = 22 + s * 46, n = 8;
  c.beginPath(); c.moveTo(x, top + 3);
  for (let i = 1; i <= n; i++) { const u = i / n; c.lineTo(x + dir * len * u, top + 3 + u * 6 * (1 - s) + Math.sin(t * (6 + s * 8) - u * 5) * (3 + 4 * u) * (0.4 + s)); }
  for (let i = n; i >= 0; i--) { const u = i / n; c.lineTo(x + dir * len * u, top + 3 + 22 * (1 - u * 0.75) + u * 8 * (1 - s) + Math.sin(t * (6 + s * 8) - u * 5) * (3 + 4 * u) * (0.4 + s)); }
  c.closePath(); c.fillStyle = court.accent; c.fill(); c.lineWidth = 2.5; c.strokeStyle = OUT; c.lineJoin = 'round'; c.stroke();
}
