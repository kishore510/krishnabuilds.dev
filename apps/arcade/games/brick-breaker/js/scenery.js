// The festival behind the wall: each town's sky, stars and moon, a skyline
// cached once per town and scale, bunting that sways on the beat, a crowd
// along the bottom, and the fairground-light rails around the play area.
import { V, OUT, ell, line, poly, roundRect, glow, hexA, hash, mix } from './gfx.js';
import { W, HUD_H, FRAME, TOWNS } from './data.js';

const cache = {};
function offscreen(w, h) { const cv = document.createElement('canvas'); cv.width = w; cv.height = h; return cv; }
// the skyline for a town, as a picture `W` wide and `h` tall, drawn bottom-aligned
function skyline(T, h, k) {
  const key = T.id + h + ':' + k;
  if (cache[key]) return cache[key];
  const cv = offscreen(Math.ceil(W * k), Math.ceil(h * k)), c = cv.getContext('2d'), save = V.ctx;
  V.ctx = c; c.scale(k, k);
  const base = h;
  // far layer
  c.fillStyle = T.far;
  if (T.id === 'harbour') {
    c.beginPath(); c.moveTo(0, base);
    for (let x = 0; x <= W; x += 24) { const hh = 40 + hash(x) * 40; c.lineTo(x, base - hh); c.lineTo(x + 12, base - hh - 10); c.lineTo(x + 24, base - hh); }
    c.lineTo(W, base); c.fill();
    // a lighthouse on the point
    poly([[300, base - 60], [306, base - 150], [320, base - 150], [326, base - 60]], T.far);
    c.fillStyle = '#ffe9a8'; c.fillRect(305, base - 162, 16, 10);
  } else if (T.id === 'lane') {
    c.beginPath(); c.moveTo(0, base);
    for (let x = 0; x <= W; x += 40) { const hh = 50 + hash(x + 3) * 50; c.lineTo(x, base - hh); c.quadraticCurveTo(x + 20, base - hh - 26, x + 40, base - hh); }
    c.lineTo(W, base); c.fill();
    poly([[150, base - 90], [180, base - 170], [210, base - 90]], T.far);
  } else if (T.id === 'fort') {
    c.beginPath(); c.moveTo(0, base); c.quadraticCurveTo(90, base - 130, 200, base - 70); c.quadraticCurveTo(290, base - 20, W, base - 90); c.lineTo(W, base); c.fill();
    c.fillStyle = mix(T.far, '#000000', 0.25);
    c.fillRect(120, base - 150, 120, 50); for (let i = 0; i < 6; i++) c.fillRect(120 + i * 22, base - 160, 12, 12);
    c.fillRect(150, base - 190, 26, 50);
  } else {
    c.beginPath(); c.moveTo(0, base);
    for (let x = 0; x <= W; x += 18) { const hh = 30 + hash(x + 9) * 26; c.lineTo(x, base - hh); c.quadraticCurveTo(x + 9, base - hh - 16, x + 18, base - hh); }
    c.lineTo(W, base); c.fill();
    // a big wheel
    c.strokeStyle = T.far; c.lineWidth = 3; c.beginPath(); c.arc(90, base - 120, 60, 0, Math.PI * 2); c.stroke();
    for (let i = 0; i < 8; i++) { const a = (i / 8) * Math.PI * 2; c.beginPath(); c.moveTo(90, base - 120); c.lineTo(90 + Math.cos(a) * 60, base - 120 + Math.sin(a) * 60); c.stroke(); }
    c.fillStyle = T.far; poly([[60, base], [90, base - 120], [120, base]], null); c.beginPath(); c.moveTo(60, base); c.lineTo(90, base - 120); c.lineTo(120, base); c.stroke();
  }
  // near layer: rooftops with lit windows
  c.fillStyle = T.near;
  c.beginPath(); c.moveTo(0, base);
  let x = 0;
  while (x < W) { const bw = 30 + hash(x * 3 + 1) * 34, hh = 26 + hash(x * 5 + 2) * 34; c.lineTo(x, base - hh); c.lineTo(x + bw / 2, base - hh - 14); c.lineTo(x + bw, base - hh); x += bw; }
  c.lineTo(W, base); c.fill();
  x = 0;
  while (x < W) { const bw = 30 + hash(x * 3 + 1) * 34, hh = 26 + hash(x * 5 + 2) * 34; if (hash(x) > 0.35) { c.fillStyle = hash(x + 7) > 0.5 ? '#ffd27a' : '#ffb36b'; c.fillRect(x + bw / 2 - 3, base - hh + 8, 6, 7); } x += bw; }
  if (T.water) { c.fillStyle = T.water; c.fillRect(0, base - 14, W, 14); c.fillStyle = 'rgba(255,220,160,0.35)'; for (let i = 0; i < 12; i++) c.fillRect(hash(i) * W, base - 10 + hash(i + 4) * 8, 14, 1.5); }
  V.ctx = save;
  return (cache[key] = cv);
}
const STARS = Array.from({ length: 70 }, (_, i) => [hash(i * 2.1) * W, hash(i * 3.7) * 1, 0.6 + hash(i * 5.3) * 1.2, hash(i * 7.9) * 6]);
export function drawBackdrop(ti, H, k, pulse) {
  const c = V.ctx, T = TOWNS[ti];
  const g = c.createLinearGradient(0, 0, 0, H);
  g.addColorStop(0, T.sky[2]); g.addColorStop(0.55, T.sky[1]); g.addColorStop(1, T.sky[0]);
  c.fillStyle = g; c.fillRect(0, 0, W, H);
  for (const [sx, sy, r, ph] of STARS) { const y = HUD_H + sy * H * 0.55; c.globalAlpha = 0.35 + 0.35 * Math.sin(V.clock * 1.5 + ph); c.fillStyle = '#ffffff'; c.fillRect(sx, y, r, r); }
  c.globalAlpha = 1;
  // the moon
  glow(W - 70, HUD_H + 70, 60, '#fff3c4', 0.25 + pulse * 0.05);
  ell(W - 70, HUD_H + 70, 18, 18, '#fff3c4'); ell(W - 63, HUD_H + 65, 15, 15, mix(T.sky[2], '#fff3c4', 0.12));
  const sh = 220, img = skyline(T, sh, k);
  c.drawImage(img, 0, H - sh, W, sh);
}
// bunting across the lower sky, swinging a little on the beat
export function bunting(ti, y, pulse) {
  const c = V.ctx, cols = TOWNS[ti].wraps;
  c.save(); c.globalAlpha = 0.55;
  c.strokeStyle = '#2a0f2c'; c.lineWidth = 1.5; c.beginPath(); c.moveTo(0, y); c.quadraticCurveTo(W / 2, y + 22, W, y); c.stroke();
  for (let i = 0; i < 12; i++) {
    const t = (i + 0.5) / 12, x = t * W, yy = y + 4 * t * (1 - t) * 22 * 0.5 * 2, sw = Math.sin(V.clock * 2 + i) * 2 + pulse * 2;
    poly([[x - 7, yy], [x + 7, yy], [x + sw, yy + 14]], cols[i % cols.length], 1.2);
  }
  c.restore();
}
// the crowd along the bottom, bobbing on the beat
export function crowd(ti, H, pulse, cheer) {
  const c = V.ctx, T = TOWNS[ti];
  c.fillStyle = mix(T.near, '#000000', 0.35);
  for (let i = 0; i < 16; i++) {
    const x = (i + 0.5) * (W / 16) + (hash(i) - 0.5) * 8, hop = (i % 2 ? pulse : 1 - pulse) * 2 + cheer * Math.abs(Math.sin(V.clock * 10 + i)) * 6;
    const hh = 20 + hash(i + 2) * 10, y = H - hh - hop;
    ell(x, y, 8, 8, c.fillStyle); c.fillRect(x - 10, y + 6, 20, hh + 10);
    if (cheer > 0.3 && i % 3 === 0) { line(x - 6, y + 8, x - 12, y - 8 - hop, 3, c.fillStyle); }
  }
}
// rails with fairground bulbs: they chase round on the beat
export function rails(H, beat, hot) {
  const c = V.ctx;
  c.fillStyle = '#3a1f4a'; c.fillRect(0, HUD_H, FRAME, H - HUD_H); c.fillRect(W - FRAME, HUD_H, FRAME, H - HUD_H); c.fillRect(0, HUD_H, W, 4);
  c.fillStyle = '#5a3270'; c.fillRect(FRAME - 3, HUD_H, 3, H - HUD_H); c.fillRect(W - FRAME, HUD_H, 3, H - HUD_H);
  const n = Math.floor((H - HUD_H) / 22), on = hot === 2 ? '#8fd8ff' : hot ? '#ffb347' : '#ffe9a8';
  for (let i = 0; i < n; i++) {
    const lit = (i + beat) % 3 === 0, y = HUD_H + 14 + i * 22;
    for (const x of [FRAME / 2, W - FRAME / 2]) { if (lit) glow(x, y, 9, on, 0.6); ell(x, y, 2.4, 2.4, lit ? on : '#6a4a7a'); }
  }
}
