// Everything drawn on the road, seen from above: your car (a small rig that
// leans into lane changes, turns its front wheels, squashes over bumps,
// glows its brake lights and smokes when dented), the traffic and its
// blinkers, slow vehicles, roadworks, slicks, bumps, fuel cans, the town
// gate, and the postcards in the atlas.
import { V, OUT, ell, line, poly, roundRect, hexA, mix, label, glow, clamp } from './gfx.js';

// body sizes: L length, w width, and where the glass goes (fractions of L from the front)
const SHAPES = {
  hatch: { L: 54, w: 30, ws: 0.24, roof: [0.36, 0.78], rw: 0.84 },
  buggy: { L: 50, w: 30, open: true, wheel: 1.4 },
  camper: { L: 64, w: 32, ws: 0.14, roof: [0.24, 0.94], rw: 0.94, rack: true },
  roadster: { L: 58, w: 30, open: true, long: true },
  estate: { L: 62, w: 31, ws: 0.26, roof: [0.36, 0.92], rw: 0.94 },
  coupe: { L: 56, w: 30, ws: 0.3, roof: [0.42, 0.74], rw: 0.8, stripes: true },
  sedan: { L: 54, w: 30, ws: 0.28, roof: [0.4, 0.74], rw: 0.84 },
};
export const TINTS = ['#4a7fd6', '#ffd166', '#8e7dff', '#3fb37f', '#f28482', '#f7f7f2', '#43aa8b', '#ff9f1c'];

function wheels(L, w, r, steer, big) {
  const c = V.ctx, ww = 6 * (big || 1), wl = 11 * (big || 1);
  for (const [sx, sy, front] of [[-1, -1, true], [1, -1, true], [-1, 1, false], [1, 1, false]]) {
    c.save(); c.translate(sx * (w / 2 - ww / 2 + 2), sy * (L / 2 - wl / 2 - 5)); if (front) c.rotate(steer);
    roundRect(-ww / 2, -wl / 2, ww, wl, 2.5); c.fillStyle = '#1b1720'; c.fill(); c.restore();
  }
  void r;
}
// glass: a windscreen in front, a back window behind the roof
function glass(L, w, s, roll) {
  const c = V.ctx, f = -L / 2, ox = roll * 2.5;
  const y1 = f + L * s.ws, y2 = f + L * s.roof[0], y3 = f + L * s.roof[1];
  const rw = (w / 2) * s.rw;
  poly([[-w / 2 + 4 + ox, y2], [w / 2 - 4 + ox, y2], [w / 2 - 6 + ox * 0.5, y1], [-w / 2 + 6 + ox * 0.5, y1]], '#2b3a55');
  poly([[-w / 2 + 6 + ox * 0.6, y1 + 2], [-w / 2 + 11 + ox * 0.6, y1 + 2], [-w / 2 + 8 + ox, y2 - 2], [-w / 2 + 5 + ox, y2 - 2]], hexA('#ffffff', 0.35));
  roundRect(-rw + ox, y2, rw * 2, y3 - y2, 5); c.fillStyle = 'rgba(255,255,255,0.13)'; c.fill(); c.lineWidth = 1.6; c.strokeStyle = hexA(OUT, 0.55); c.stroke();
  poly([[-w / 2 + 5 + ox, y3], [w / 2 - 5 + ox, y3], [w / 2 - 7, y3 + 6], [-w / 2 + 7, y3 + 6]], '#2b3a55');
}

// o: { shape, body, trim, yaw, roll, steer, brake, blink (-1/1), blinkOn, hazards, squash, dents, lost, night, boost, t, scale, ghost }
export function drawCar(x, y, o) {
  const c = V.ctx, s = SHAPES[o.shape] || SHAPES.sedan, L = s.L, w = s.w, sc = o.scale || 1;
  c.save(); c.translate(x, y); c.scale(sc * (1 + (o.squash || 0) * 0.08), sc * (1 - (o.squash || 0) * 0.1)); c.rotate(o.yaw || 0);
  if (o.ghost) c.globalAlpha = 0.5;
  // shadow
  roundRect(-w / 2 + 3, -L / 2 + 5, w, L, 9); c.fillStyle = 'rgba(20,10,30,0.28)'; c.fill();
  wheels(L, w, 0, o.steer || 0, s.wheel);
  const body = o.body, dark = mix(body, '#2a0f2c', 0.28), light = mix(body, '#ffffff', 0.35);
  // the body, with a darker skirt so it reads as solid
  roundRect(-w / 2, -L / 2, w, L, 9); c.fillStyle = dark; c.fill(); c.lineWidth = 2.6; c.strokeStyle = OUT; c.stroke();
  roundRect(-w / 2 + 2 + (o.roll || 0) * 1.2, -L / 2 + 2, w - 4, L - 5, 8); c.fillStyle = body; c.fill();
  // a highlight down one side
  roundRect(-w / 2 + 4 + (o.roll || 0) * 1.5, -L / 2 + 8, 3, L - 18, 2); c.fillStyle = hexA(light, 0.8); c.fill();
  if (s.open) {
    // an open top: seats and a driver
    const ox = (o.roll || 0) * 2;
    roundRect(-w / 2 + 5 + ox, -L / 2 + L * (s.long ? 0.42 : 0.3), w - 10, L * 0.36, 5); c.fillStyle = '#3d2b3f'; c.fill();
    ell(-5 + ox, -L / 2 + L * (s.long ? 0.55 : 0.44), 4.5, 4.5, '#ffd6a5', 1.5);
    ell(-5 + ox, -L / 2 + L * (s.long ? 0.55 : 0.44) - 1, 4.6, 2.6, o.trim, 0);
    if (o.shape === 'buggy') { line(-w / 2 + 4, -L / 2 + L * 0.66, w / 2 - 4, -L / 2 + L * 0.66, 3.2, '#d9d9d9'); line(-w / 2 + 4, -L / 2 + L * 0.66, w / 2 - 4, -L / 2 + L * 0.66, 1.2, OUT); }
    poly([[-w / 2 + 6, -L / 2 + L * (s.long ? 0.4 : 0.28)], [w / 2 - 6, -L / 2 + L * (s.long ? 0.4 : 0.28)], [w / 2 - 8, -L / 2 + L * (s.long ? 0.36 : 0.24)], [-w / 2 + 8, -L / 2 + L * (s.long ? 0.36 : 0.24)]], '#9fd8ff');
  } else glass(L, w, s, o.roll || 0);
  if (s.stripes) { c.fillStyle = o.trim; c.fillRect(-4, -L / 2 + 2, 3, L * 0.3); c.fillRect(1, -L / 2 + 2, 3, L * 0.3); c.fillRect(-4, L / 2 - 9, 3, 6); c.fillRect(1, L / 2 - 9, 3, 6); }
  if (s.rack) { c.strokeStyle = o.trim; c.lineWidth = 2; for (let i = 0; i < 4; i++) { const yy = -L / 2 + L * 0.34 + i * 9; line(-w / 2 + 7, yy, w / 2 - 7, yy, 2, o.trim); } }
  if (o.shape === 'hatch' || o.shape === 'estate') { c.fillStyle = o.trim; c.fillRect(-w / 2 + 2, -L / 2 + L * 0.58, w - 4, 3); }
  // lights: headlights in front, tail lights behind (bright when braking), blinkers
  const hl = o.night ? '#fff6b0' : '#fff7d6';
  ell(-w / 2 + 6, -L / 2 + 3, 3.5, 2.2, hl, 1.2); ell(w / 2 - 6, -L / 2 + 3, 3.5, 2.2, hl, 1.2);
  const tail = o.brake ? '#ff3b3b' : '#a3162b';
  roundRect(-w / 2 + 3, L / 2 - 4, 7, 3, 1.5); c.fillStyle = tail; c.fill(); roundRect(w / 2 - 10, L / 2 - 4, 7, 3, 1.5); c.fill();
  const amber = '#ffb703';
  if (o.hazards ? o.blinkOn : o.blink && o.blinkOn) {
    for (const side of o.hazards ? [-1, 1] : [o.blink]) { ell(side * (w / 2 - 1), -L / 2 + 6, 3, 3, amber, 1); ell(side * (w / 2 - 1), L / 2 - 6, 3, 3, amber, 1); }
  }
  // dents: scuffs on the body
  if (o.lost) { c.strokeStyle = hexA(OUT, 0.7); c.lineWidth = 1.4; for (let i = 0; i < o.lost; i++) { const yy = -L / 2 + 10 + i * 13, sx = i % 2 ? 1 : -1; c.beginPath(); c.moveTo(sx * (w / 2 - 3), yy); c.lineTo(sx * (w / 2 - 8), yy + 3); c.lineTo(sx * (w / 2 - 4), yy + 6); c.stroke(); } }
  c.restore();
  // glows go on top, outside the rotation
  if (o.brake) { glow(x - w / 2 + 6, y + L / 2 - 2, 12, '#ff3b3b', 0.55); glow(x + w / 2 - 6, y + L / 2 - 2, 12, '#ff3b3b', 0.55); }
  if (o.boost) for (const sx of [-6, 6]) { const fl = 8 + Math.random() * 8; poly([[x + sx - 3, y + L / 2], [x + sx + 3, y + L / 2], [x + sx, y + L / 2 + fl]], '#ffb703'); poly([[x + sx - 1.5, y + L / 2], [x + sx + 1.5, y + L / 2], [x + sx, y + L / 2 + fl * 0.6]], '#fff3b0'); }
}

// ---------- slow vehicles ----------
export function drawSlow(x, y, skin, o) {
  const c = V.ctx;
  c.save(); c.translate(x, y); c.rotate(o.yaw || 0);
  if (skin === 'tractor') {
    roundRect(-15, -20, 34, 48, 8); c.fillStyle = 'rgba(20,10,30,0.28)'; c.fill();
    // big back wheels, small front ones
    for (const sx of [-1, 1]) { roundRect(sx * 16 - 6, 2, 12, 22, 4); c.fillStyle = '#1b1720'; c.fill(); for (let i = 0; i < 4; i++) line(sx * 16 - 5, 5 + i * 5, sx * 16 + 5, 5 + i * 5 + 2, 1.5, '#4a4050'); roundRect(sx * 12 - 3, -22, 6, 10, 2); c.fillStyle = '#1b1720'; c.fill(); }
    roundRect(-9, -26, 18, 26, 5); c.fillStyle = '#2a9d8f'; c.fill(); c.lineWidth = 2.5; c.strokeStyle = OUT; c.stroke();
    for (let i = 0; i < 4; i++) line(-6, -22 + i * 5, 6, -22 + i * 5, 1.4, '#1d6f65');
    roundRect(-13, -2, 26, 24, 5); c.fillStyle = '#2a9d8f'; c.fill(); c.stroke();
    roundRect(-10, 1, 20, 18, 4); c.fillStyle = '#ffe8c2'; c.fill(); c.lineWidth = 1.8; c.stroke();
    line(6, -24, 6, -32, 3, '#3d3d3d'); // the exhaust stack
  } else if (skin === 'lorry' || skin === 'logs') {
    const L = skin === 'logs' ? 88 : 72, w = 34;
    roundRect(-w / 2 + 3, -L / 2 + 5, w, L, 6); c.fillStyle = 'rgba(20,10,30,0.28)'; c.fill();
    for (const sy of [-L / 2 + 8, L / 2 - 22, L / 2 - 10]) for (const sx of [-1, 1]) { roundRect(sx * (w / 2 - 2) - 3, sy, 6, 10, 2); c.fillStyle = '#1b1720'; c.fill(); }
    // cab
    roundRect(-w / 2 + 2, -L / 2, w - 4, 20, 6); c.fillStyle = skin === 'logs' ? '#2a9d8f' : '#3a86ff'; c.fill(); c.lineWidth = 2.5; c.strokeStyle = OUT; c.stroke();
    poly([[-w / 2 + 6, -L / 2 + 8], [w / 2 - 6, -L / 2 + 8], [w / 2 - 8, -L / 2 + 3], [-w / 2 + 8, -L / 2 + 3]], '#2b3a55');
    if (skin === 'logs') {
      roundRect(-w / 2, -L / 2 + 22, w, L - 24, 3); c.fillStyle = '#5b4636'; c.fill(); c.stroke();
      for (let i = 0; i < 5; i++) { roundRect(-w / 2 + 2 + i * 6.2, -L / 2 + 22, 5.6, L - 24, 2.8); c.fillStyle = i % 2 ? '#a47148' : '#b5835a'; c.fill(); c.lineWidth = 1; c.stroke(); }
      for (const yy of [-L / 2 + 34, L / 2 - 14]) line(-w / 2, yy, w / 2, yy, 2.5, '#2d2d2d');
    } else {
      roundRect(-w / 2, -L / 2 + 22, w, L - 24, 4); c.fillStyle = '#f7f7f2'; c.fill(); c.stroke();
      c.fillStyle = '#ff9f1c'; c.fillRect(-w / 2 + 3, -L / 2 + 30, w - 6, 5); c.fillRect(-w / 2 + 3, L / 2 - 16, w - 6, 3);
    }
    roundRect(-w / 2 + 3, L / 2 - 4, 6, 3, 1); c.fillStyle = o.brake ? '#ff3b3b' : '#a3162b'; c.fill(); roundRect(w / 2 - 9, L / 2 - 4, 6, 3, 1); c.fill();
  } else if (skin === 'bus') {
    const L = 78, w = 34;
    roundRect(-w / 2 + 3, -L / 2 + 5, w, L, 7); c.fillStyle = 'rgba(0,0,0,0.35)'; c.fill();
    for (const sy of [-L / 2 + 8, L / 2 - 18]) for (const sx of [-1, 1]) { roundRect(sx * (w / 2 - 2) - 3, sy, 6, 11, 2); c.fillStyle = '#1b1720'; c.fill(); }
    roundRect(-w / 2, -L / 2, w, L, 7); c.fillStyle = '#ffd166'; c.fill(); c.lineWidth = 2.5; c.strokeStyle = OUT; c.stroke();
    roundRect(-w / 2 + 4, -L / 2 + 8, w - 8, L - 14, 5); c.fillStyle = '#f4b942'; c.fill();
    for (let i = 0; i < 5; i++) { roundRect(-w / 2 + 6, -L / 2 + 12 + i * 12, w - 12, 7, 2); c.fillStyle = hexA('#fff6b0', 0.9); c.fill(); }
    roundRect(-w / 2 + 3, L / 2 - 4, 6, 3, 1); c.fillStyle = o.brake ? '#ff3b3b' : '#a3162b'; c.fill(); roundRect(w / 2 - 9, L / 2 - 4, 6, 3, 1); c.fill();
  } else drawCar(0, 0, { shape: 'camper', body: '#f4a3c4', trim: '#fff7e8', brake: o.brake, night: o.night });
  if (o.hazards && o.blinkOn) for (const sx of [-1, 1]) { ell(sx * 15, -20, 3, 3, '#ffb703', 1); }
  c.restore();
}

// ---------- things on the road ----------
export function drawWorks(x, y, laneW, t, pulse) {
  const c = V.ctx, w = laneW * 0.78;
  // cones in front of the board
  for (const sx of [-0.36, 0, 0.36]) { const cx = x + sx * laneW, cy = y + 16; ell(cx + 1, cy + 3, 6, 3, 'rgba(20,10,30,0.3)'); poly([[cx - 5, cy + 3], [cx + 5, cy + 3], [cx, cy - 9]], '#ff7b00', 1.8); line(cx - 2.6, cy - 2, cx + 2.6, cy - 2, 2, '#ffffff'); }
  roundRect(x - w / 2 + 3, y - 6 + 4, w, 12, 3); c.fillStyle = 'rgba(20,10,30,0.3)'; c.fill();
  roundRect(x - w / 2, y - 7, w, 13, 3); c.fillStyle = '#ffffff'; c.fill(); c.lineWidth = 2.4; c.strokeStyle = OUT; c.stroke();
  c.save(); roundRect(x - w / 2, y - 7, w, 13, 3); c.clip(); c.fillStyle = '#e63946';
  for (let i = -2; i < 10; i++) { const sx = x - w / 2 + i * 12; poly([[sx, y + 6], [sx + 6, y + 6], [sx + 13, y - 7], [sx + 7, y - 7]], '#e63946'); }
  c.restore();
  roundRect(x - w / 2, y - 7, w, 13, 3); c.lineWidth = 2.4; c.strokeStyle = OUT; c.stroke();
  // a lamp on top that flashes
  const on = Math.floor(t * 3) % 2 === 0;
  ell(x, y - 10, 4, 4, on ? '#ffd166' : '#a86b00', 1.6);
  if (on) glow(x, y - 10, 18 + pulse * 6, '#ffb703', 0.5);
}
export function drawSlick(x, y, skin, half, t, pulse) {
  const c = V.ctx;
  if (skin === 'ice') {
    ell(x, y, 30, half, hexA('#e8f6ff', 0.9), 2);
    ell(x - 6, y - half * 0.3, 14, half * 0.4, hexA('#ffffff', 0.9));
    line(x - 12, y + 4, x + 6, y - 10, 1.3, '#8fc4e8'); line(x + 6, y - 10, x + 16, y + 8, 1.3, '#8fc4e8');
  } else if (skin === 'puddle') {
    ell(x, y, 30, half * 0.72, '#4cc9f0', 2);
    const r = (t * 1.3) % 1;
    c.globalAlpha = 1 - r; ell(x + 4, y, 6 + r * 18, (6 + r * 18) * 0.6, null); c.lineWidth = 1.6; c.strokeStyle = '#ffffff'; c.stroke(); c.globalAlpha = 1;
    ell(x - 9, y - 6, 8, 3, hexA('#ffffff', 0.7));
  } else {
    ell(x, y, 28, half * 0.7, '#17121c', 2);
    ell(x - 9, y + 6, 12, 6, '#17121c');
    // a rainbow sheen, so the dark pool reads on dark tarmac
    const g = c.createLinearGradient(x - 18, y, x + 18, y);
    ['#ff4d6d', '#ffd166', '#7ae582', '#4cc9f0', '#b46bff'].forEach((col, i) => g.addColorStop(i / 4, col));
    c.globalAlpha = 0.55 + 0.2 * Math.sin(t * 3); c.lineWidth = 2.5; c.strokeStyle = g; c.beginPath(); c.ellipse(x + 3, y - 3, 14, 5, 0.3, 0, Math.PI * 2); c.stroke(); c.globalAlpha = 1;
  }
  // a dashed amber ring that throbs with the music, the hazard's warning
  c.save(); c.setLineDash([6, 5]); c.lineDashOffset = -t * 20; c.lineWidth = 2.2; c.strokeStyle = hexA('#ffb703', 0.75 + pulse * 0.25);
  c.beginPath(); c.ellipse(x, y, 34 + pulse * 2, half + 6 + pulse * 2, 0, 0, Math.PI * 2); c.stroke(); c.restore();
}
export function drawBump(x, y, skin, t) {
  const c = V.ctx;
  if (skin === 'weed') {
    ell(x + 3, y + 8, 13, 4, 'rgba(20,10,30,0.25)');
    c.save(); c.translate(x, y - 2); c.rotate(t * 5);
    ell(0, 0, 12, 12, '#c9a26b', 2);
    c.strokeStyle = '#8a6a3d'; c.lineWidth = 1.6;
    for (let i = 0; i < 6; i++) { c.beginPath(); c.arc(Math.cos(i) * 3, Math.sin(i * 1.7) * 3, 6 + (i % 3), i, i + 2.4); c.stroke(); }
    c.restore();
  } else {
    poly([...Array(10).keys()].map((i) => { const a = (i / 10) * Math.PI * 2, r = 15 + (i % 2 ? -3 : 2); return [x + Math.cos(a) * r, y + Math.sin(a) * r * 0.7]; }), '#7a6f66', 2);
    ell(x, y + 1, 10, 6, '#231c22');
    line(x + 12, y - 4, x + 20, y - 8, 1.3, '#2a0f2c'); line(x - 13, y + 5, x - 20, y + 9, 1.3, '#2a0f2c');
  }
}
export function drawCan(x, y, t, pulse) {
  const c = V.ctx, bob = Math.sin(t * 5) * 2;
  glow(x, y, 26 + pulse * 5, '#ffd166', 0.45);
  ell(x + 2, y + 12, 10, 3.5, 'rgba(20,10,30,0.3)');
  c.save(); c.translate(x, y + bob); c.rotate(-0.12);
  roundRect(-9, -11, 18, 23, 4); c.fillStyle = '#e63946'; c.fill(); c.lineWidth = 2.4; c.strokeStyle = OUT; c.stroke();
  roundRect(-6, -8, 12, 17, 2); c.fillStyle = '#ff6b6b'; c.fill();
  line(-6, -8, 6, 9, 2, '#b5172b'); line(6, -8, -6, 9, 2, '#b5172b');
  roundRect(-4, -16, 8, 6, 2); c.fillStyle = '#ffd166'; c.fill(); c.lineWidth = 1.8; c.stroke();
  c.restore();
}

// ---------- the town gate, rolled over at the end of a leg ----------
export function drawGate(y, name, accent, W, left, right, t) {
  const c = V.ctx;
  // chequered line across the road
  const sq = 10;
  for (let i = 0; left + i * sq < right; i++) for (let j = 0; j < 2; j++) { c.fillStyle = (i + j) % 2 ? '#ffffff' : '#2a0f2c'; c.fillRect(left + i * sq, y + j * sq, sq, sq); }
  // two posts and a banner
  for (const px of [left - 12, right + 12]) { ell(px + 2, y + 4, 7, 4, 'rgba(20,10,30,0.3)'); ell(px, y, 6, 6, '#6d4c41', 2); }
  const bw = right - left + 30;
  roundRect(W / 2 - bw / 2, y - 34, bw, 26, 8); c.fillStyle = accent; c.fill(); c.lineWidth = 3; c.strokeStyle = OUT; c.stroke();
  label(name.toUpperCase(), W / 2, y - 21, 13, '#ffffff');
  // bunting
  for (let i = 0; i < 9; i++) { const bx = W / 2 - bw / 2 + 8 + i * ((bw - 16) / 8), by = y - 6 + Math.sin(t * 4 + i) * 1.5; poly([[bx - 5, by], [bx + 5, by], [bx, by + 9]], ['#ff6b6b', '#ffd166', '#7ae582', '#4cc9f0'][i % 4], 1.2); }
}

// ---------- postcards (the atlas) ----------
// each town's picture: a sky, a ground and its landmark
const CARDS = {
  millbrook: { sky: ['#bfe8ff', '#fff3d6'], ground: '#7cc95a', draw: (w, h) => { house(w * 0.5, h * 0.62, '#ff8c42'); tree(w * 0.2, h * 0.66); tree(w * 0.82, h * 0.68); } },
  haybridge: { sky: ['#bfe8ff', '#fff3d6'], ground: '#7cc95a', draw: (w, h) => { ell(w * 0.5, h * 0.78, w * 0.3, h * 0.1, '#4cc9f0', 1.6); duck(w * 0.45, h * 0.75); duck(w * 0.6, h * 0.79); tree(w * 0.15, h * 0.62); haybale(w * 0.85, h * 0.7); } },
  dustwell: { sky: ['#ffd9a0', '#fff1d6'], ground: '#f2d29b', draw: (w, h) => { windmill(w * 0.66, h * 0.66, h); cactus(w * 0.22, h * 0.74); } },
  kettlecombe: { sky: ['#c4e4ff', '#fff7e8'], ground: '#7fbf5f', draw: (w, h) => { ell(w * 0.5, h * 0.76, w * 0.26, h * 0.12, '#585260', 1.6); ell(w * 0.5, h * 0.76, w * 0.1, h * 0.05, '#7ae582', 1.4); pie(w * 0.5, h * 0.44); } },
  brightwater: { sky: ['#a6e3ff', '#e9fbff'], ground: '#2a9fd6', draw: (w, h) => { const c = V.ctx; c.fillStyle = '#c08552'; c.fillRect(w * 0.15, h * 0.6, w * 0.7, 5); for (let i = 0; i < 6; i++) c.fillRect(w * 0.18 + i * w * 0.12, h * 0.6, 3, h * 0.25); roundRect(w * 0.62, h * 0.42, w * 0.16, h * 0.18, 3); c.fillStyle = '#ff6b6b'; c.fill(); c.lineWidth = 1.6; c.strokeStyle = OUT; c.stroke(); } },
  pinecrest: { sky: ['#dcecff', '#ffffff'], ground: '#eef6ff', draw: (w, h) => { pine(w * 0.2, h * 0.7, h); pine(w * 0.84, h * 0.72, h); mug(w * 0.52, h * 0.6); } },
  ashford: { sky: ['#c4e4ff', '#fff7e8'], ground: '#7fbf5f', draw: (w, h) => { const c = V.ctx; c.fillStyle = '#585260'; c.fillRect(0, h * 0.68, w, h * 0.14); c.fillRect(w * 0.44, h * 0.42, w * 0.12, h * 0.58); signpost(w * 0.74, h * 0.6); } },
  gullhaven: { sky: ['#a6e3ff', '#e9fbff'], ground: '#2a9fd6', draw: (w, h) => { boat(w * 0.48, h * 0.72); gull(w * 0.25, h * 0.3); gull(w * 0.7, h * 0.24); } },
  glimmerton: { sky: ['#1a1236', '#3b2a6b'], ground: '#231c44', draw: (w, h) => { skyline(w, h); } },
  lighthouse: { sky: ['#ffb4a2', '#ffe5b4'], ground: '#2a9fd6', draw: (w, h) => { lighthouseArt(w * 0.56, h * 0.82, h); } },
};
export function drawPostcard(id, x, y, w, h, owned) {
  const c = V.ctx, card = CARDS[id] || CARDS.millbrook;
  c.save(); c.translate(x, y);
  roundRect(0, 0, w, h, 6); c.save(); c.clip();
  const g = c.createLinearGradient(0, 0, 0, h); g.addColorStop(0, card.sky[0]); g.addColorStop(1, card.sky[1]); c.fillStyle = g; c.fillRect(0, 0, w, h);
  c.fillStyle = card.ground; c.fillRect(0, h * 0.64, w, h);
  card.draw(w, h);
  c.restore();
  if (!owned) { roundRect(0, 0, w, h, 6); c.fillStyle = 'rgba(236,234,230,0.82)'; c.fill(); label('?', w / 2, h / 2, h * 0.4, '#bdb7b0'); }
  roundRect(0, 0, w, h, 6); c.lineWidth = 2.5; c.strokeStyle = OUT; c.stroke();
  c.restore();
}
function house(x, y, roof) { const c = V.ctx; c.fillStyle = '#fff7e8'; c.fillRect(x - 14, y - 10, 28, 20); c.lineWidth = 1.6; c.strokeStyle = OUT; c.strokeRect(x - 14, y - 10, 28, 20); poly([[x - 18, y - 10], [x + 18, y - 10], [x, y - 24]], roof, 1.6); c.fillStyle = '#5a3e36'; c.fillRect(x - 3, y, 6, 10); }
function tree(x, y) { line(x, y, x, y + 12, 3, '#6d4c41'); ell(x, y - 2, 10, 10, '#5fae48', 1.6); ell(x - 3, y - 5, 2, 2, '#ff4d4d'); ell(x + 4, y, 2, 2, '#ff4d4d'); }
function duck(x, y) { ell(x, y, 5, 3, '#fff7e8', 1.2); ell(x + 4, y - 3, 2.5, 2.5, '#fff7e8', 1.2); poly([[x + 6, y - 3], [x + 9, y - 2], [x + 6, y - 1.5]], '#ff9f1c'); }
function haybale(x, y) { ell(x, y, 9, 7, '#ffd166', 1.6); V.ctx.beginPath(); V.ctx.arc(x, y, 4, 0, 6); V.ctx.lineWidth = 1; V.ctx.stroke(); }
function windmill(x, y, h) { const c = V.ctx; poly([[x - 5, y + h * 0.12], [x + 5, y + h * 0.12], [x + 2, y - h * 0.22], [x - 2, y - h * 0.22]], '#d9d9d9', 1.4); c.save(); c.translate(x, y - h * 0.22); for (let i = 0; i < 6; i++) { c.rotate(Math.PI / 3); poly([[0, 0], [3, -h * 0.16], [-3, -h * 0.16]], '#fff7e8', 1.2); } c.restore(); }
function cactus(x, y) { line(x, y + 10, x, y - 12, 6, '#3fb37f'); line(x, y - 2, x - 7, y - 6, 4, '#3fb37f'); line(x - 7, y - 6, x - 7, y - 12, 4, '#3fb37f'); }
function pie(x, y) { ell(x, y + 4, 16, 6, '#c08552', 1.6); poly([[x - 16, y + 4], [x + 16, y + 4], [x + 12, y - 4], [x - 12, y - 4]], '#e2a36b', 1.6); ell(x, y - 4, 12, 4, '#f4c38c', 1.2); }
function pine(x, y, h) { poly([[x, y - h * 0.32], [x + 12, y], [x - 12, y]], '#2d6a4f', 1.6); poly([[x, y - h * 0.32], [x + 6, y - h * 0.18], [x - 6, y - h * 0.18]], '#ffffff', 1.2); }
function mug(x, y) { const c = V.ctx; roundRect(x - 10, y - 10, 20, 22, 4); c.fillStyle = '#ff6b6b'; c.fill(); c.lineWidth = 1.6; c.strokeStyle = OUT; c.stroke(); c.beginPath(); c.arc(x + 11, y + 1, 5, -1.5, 1.5); c.stroke(); line(x - 3, y - 14, x - 1, y - 22, 1.5, '#ffffff'); line(x + 3, y - 14, x + 5, y - 22, 1.5, '#ffffff'); }
function signpost(x, y) { line(x, y + 14, x, y - 16, 3, '#6d4c41'); poly([[x, y - 16], [x + 16, y - 16], [x + 20, y - 12], [x + 16, y - 8], [x, y - 8]], '#fff7e8', 1.3); poly([[x, y - 5], [x - 16, y - 5], [x - 20, y - 1], [x - 16, y + 3], [x, y + 3]], '#fff7e8', 1.3); }
function boat(x, y) { poly([[x - 20, y - 4], [x + 20, y - 4], [x + 14, y + 6], [x - 14, y + 6]], '#e63946', 1.6); line(x, y - 4, x, y - 26, 2, OUT); poly([[x + 1, y - 26], [x + 14, y - 8], [x + 1, y - 8]], '#fff7e8', 1.3); }
function gull(x, y) { const c = V.ctx; c.beginPath(); c.moveTo(x - 7, y); c.quadraticCurveTo(x - 3, y - 4, x, y); c.quadraticCurveTo(x + 3, y - 4, x + 7, y); c.lineWidth = 1.8; c.strokeStyle = OUT; c.stroke(); }
function skyline(w, h) { const c = V.ctx; const B = [[0.05, 0.4], [0.18, 0.28], [0.3, 0.46], [0.44, 0.2], [0.58, 0.36], [0.72, 0.26], [0.84, 0.42]]; for (const [bx, by] of B) { c.fillStyle = '#2c2c3a'; c.fillRect(bx * w, by * h, w * 0.12, h); c.lineWidth = 1.4; c.strokeStyle = OUT; c.strokeRect(bx * w, by * h, w * 0.12, h); for (let i = 0; i < 4; i++) { c.fillStyle = ['#ff4fd8', '#7df9ff', '#ffd166'][i % 3]; c.fillRect(bx * w + 3, by * h + 6 + i * 8, 4, 3); } } }
function lighthouseArt(x, y, h) { const c = V.ctx; poly([[x - 9, y], [x + 9, y], [x + 5, y - h * 0.56], [x - 5, y - h * 0.56]], '#fff7e8', 1.6); c.fillStyle = '#e63946'; c.fillRect(x - 8, y - h * 0.2, 16, 6); c.fillRect(x - 6.5, y - h * 0.4, 13, 6); roundRect(x - 7, y - h * 0.66, 14, h * 0.1, 2); c.fillStyle = '#ffd166'; c.fill(); c.lineWidth = 1.6; c.strokeStyle = OUT; c.stroke(); poly([[x - 8, y - h * 0.66], [x + 8, y - h * 0.66], [x, y - h * 0.76]], '#e63946', 1.4); poly([[x + 8, y - h * 0.62], [x + 70, y - h * 0.72], [x + 70, y - h * 0.5]], 'rgba(255,240,170,0.55)'); }
export { clamp };
