// The slides: twenty painted scenes, four per show, drawn in a 100 x 100
// space onto any canvas. `paint(c, size, plateId, t)` draws one; `t` is
// seconds, so a solved slide comes alive (clouds drift, the sea moves, the
// beam turns, snow falls); t = 0 is the still picture the tiles are cut from.
// Bold dark outlines and saturated colour, like a hand-painted lantern slide.
const OUT = '#2a0f2c';
const TAU = Math.PI * 2;
const hash = (i) => { const s = Math.sin(i * 127.1 + 311.7) * 43758.5453; return s - Math.floor(s); };
let c = null; // the context being painted
let LW = 1.1; // outline width in scene units

function fill(col) { c.fillStyle = col; c.fill(); }
function stroke(w) { c.lineWidth = w || LW; c.strokeStyle = OUT; c.lineJoin = 'round'; c.lineCap = 'round'; c.stroke(); }
function fs(col, w) { fill(col); stroke(w); }
function circle(x, y, r) { c.beginPath(); c.arc(x, y, Math.max(0.05, r), 0, TAU); }
function ellipse(x, y, rx, ry, rot) { c.beginPath(); c.ellipse(x, y, Math.max(0.05, rx), Math.max(0.05, ry), rot || 0, 0, TAU); }
function poly(pts) { c.beginPath(); pts.forEach(([x, y], i) => (i ? c.lineTo(x, y) : c.moveTo(x, y))); c.closePath(); }
function rect(x, y, w, h) { c.beginPath(); c.rect(x, y, w, h); }
function line(x1, y1, x2, y2, w, col) { c.beginPath(); c.moveTo(x1, y1); c.lineTo(x2, y2); c.lineWidth = w; c.strokeStyle = col || OUT; c.lineCap = 'round'; c.stroke(); }
function sky(stops) { const g = c.createLinearGradient(0, 0, 0, 100); stops.forEach(([o, col]) => g.addColorStop(o, col)); c.fillStyle = g; c.fillRect(0, 0, 100, 100); }
function glow(x, y, r, col, a) { const g = c.createRadialGradient(x, y, 0, x, y, r); g.addColorStop(0, rgba(col, a)); g.addColorStop(1, rgba(col, 0)); c.fillStyle = g; c.fillRect(x - r, y - r, r * 2, r * 2); }
function rgba(hex, a) { const n = parseInt(hex.slice(1), 16); return `rgba(${n >> 16},${(n >> 8) & 255},${n & 255},${a})`; }
// a rolling ridge from x 0 to 100, filled down to the bottom
function ridge(base, amp, freq, phase, col, w) {
  c.beginPath(); c.moveTo(-2, 102); c.lineTo(-2, base);
  for (let x = -2; x <= 102; x += 2) c.lineTo(x, base + Math.sin(x / 100 * TAU * freq + phase) * amp + Math.sin(x / 100 * TAU * freq * 2.3 + phase * 1.7) * amp * 0.35);
  c.lineTo(102, 102); c.closePath(); fs(col, w);
}
function peaks(base, pts, col, snow) {
  c.beginPath(); c.moveTo(-2, 102); c.lineTo(-2, base);
  pts.forEach(([x, y]) => c.lineTo(x, y)); c.lineTo(102, base); c.lineTo(102, 102); c.closePath(); fs(col);
  if (snow) for (let i = 0; i < pts.length; i++) {
    const [x, y] = pts[i]; if (y > base - 12) continue;
    const d = (base - y) * 0.28;
    poly([[x, y], [x + d * 0.7, y + d], [x + d * 0.25, y + d * 0.8], [x, y + d * 1.05], [x - d * 0.3, y + d * 0.75], [x - d * 0.7, y + d]]); fs(snow, 0.7);
  }
}
function cloud(x, y, s, col) {
  c.beginPath();
  c.arc(x - 6 * s, y, 4.5 * s, Math.PI * 0.5, Math.PI * 1.5);
  c.arc(x - 2 * s, y - 4 * s, 5 * s, Math.PI, Math.PI * 1.85);
  c.arc(x + 4 * s, y - 3 * s, 4.5 * s, Math.PI * 1.2, Math.PI * 2);
  c.arc(x + 7 * s, y + 0.5 * s, 4 * s, Math.PI * 1.5, Math.PI * 0.5);
  c.closePath(); fs(col || '#ffffff', LW * 0.8);
}
const drift = (x, t, v, span = 130) => ((x + t * v + 15) % span + span) % span - 15;
function sunDisc(x, y, r, col, t) { glow(x, y, r * 2.6, col, 0.45); circle(x, y, r * (1 + Math.sin(t * 2) * 0.02)); fs(col); }
function oak(x, y, s, col, dark) {
  poly([[x - 1.6 * s, y], [x - 1 * s, y - 9 * s], [x + 1 * s, y - 9 * s], [x + 1.8 * s, y]]); fs('#7a4a2a');
  c.beginPath();
  c.arc(x - 5 * s, y - 12 * s, 5.5 * s, 0, TAU); c.moveTo(x + 10 * s, y - 13 * s);
  c.arc(x + 4.5 * s, y - 13 * s, 5.5 * s, 0, TAU); c.moveTo(x + 6 * s, y - 19 * s);
  c.arc(x, y - 19 * s, 6.5 * s, 0, TAU);
  fill(col); stroke();
  circle(x - 2 * s, y - 21 * s, 2.2 * s); fill(dark ? rgba(dark, 0.0) : 'rgba(255,255,255,.18)');
}
function pine(x, y, s, col, snow) {
  rect(x - 0.9 * s, y - 3 * s, 1.8 * s, 3 * s); fs('#5a3a22', LW * 0.7);
  for (let k = 0; k < 3; k++) {
    const yy = y - 3 * s - k * 5 * s, w = (7 - k * 1.8) * s;
    poly([[x - w, yy], [x, yy - 8 * s], [x + w, yy]]); fs(col, LW * 0.8);
    if (snow) { poly([[x - w * 0.45, yy - 4.4 * s], [x, yy - 8 * s], [x + w * 0.45, yy - 4.4 * s], [x, yy - 5.4 * s]]); fs(snow, LW * 0.5); }
  }
}
function house(x, y, w, h, wall, roof, lit, chimney) {
  rect(x, y - h, w, h); fs(wall);
  if (chimney) { rect(x + w * 0.65, y - h - h * 0.6, w * 0.14, h * 0.5); fs('#8a3b2a', LW * 0.7); }
  poly([[x - w * 0.12, y - h], [x + w / 2, y - h - h * 0.62], [x + w * 1.12, y - h]]); fs(roof);
  const wc = lit ? '#ffd166' : '#5b7894';
  rect(x + w * 0.18, y - h * 0.72, w * 0.22, h * 0.28); fs(wc, LW * 0.6);
  rect(x + w * 0.6, y - h * 0.72, w * 0.22, h * 0.28); fs(wc, LW * 0.6);
  rect(x + w * 0.4, y - h * 0.38, w * 0.2, h * 0.38); fs('#7a3b2a', LW * 0.6);
  if (lit) { glow(x + w * 0.29, y - h * 0.58, w * 0.5, '#ffd166', 0.35); glow(x + w * 0.71, y - h * 0.58, w * 0.5, '#ffd166', 0.35); }
}
function stars(n, seed, t, maxY, col) {
  for (let i = 0; i < n; i++) {
    const x = hash(seed + i) * 100, y = hash(seed + i * 3.1) * maxY, tw = 0.55 + 0.45 * Math.sin(t * (1.5 + hash(i) * 2) + i);
    c.globalAlpha = tw; circle(x, y, 0.35 + hash(seed + i * 7) * 0.5); fill(col || '#fff7d6');
  }
  c.globalAlpha = 1;
}
function waves(y, col, light, t, amp, spd) {
  c.beginPath(); c.moveTo(-2, 102); c.lineTo(-2, y);
  for (let x = -2; x <= 102; x += 2) c.lineTo(x, y + Math.sin(x * 0.25 + t * spd) * amp + Math.sin(x * 0.11 - t * spd * 0.7) * amp * 0.6);
  c.lineTo(102, 102); c.closePath(); fs(col, LW * 0.9);
  if (light) for (let k = 0; k < 9; k++) {
    const xx = drift(k * 13 + 5, t, spd * 1.5, 115), yy = y + 5 + (k % 3) * 6;
    c.beginPath(); c.arc(xx, yy, 2.4, Math.PI * 1.15, Math.PI * 1.85); c.lineWidth = 0.8; c.strokeStyle = light; c.stroke();
  }
}
function gull(x, y, s, t) { const f = Math.sin(t * 6 + x) * 0.6; c.beginPath(); c.moveTo(x - 3 * s, y - (1 + f) * s); c.quadraticCurveTo(x - 1.5 * s, y - 2 * s, x, y); c.quadraticCurveTo(x + 1.5 * s, y - 2 * s, x + 3 * s, y - (1 + f) * s); c.lineWidth = 0.9; c.strokeStyle = OUT; c.stroke(); }
function snowfall(n, seed, t, col) {
  for (let i = 0; i < n; i++) {
    const x = ((hash(seed + i) * 110 + Math.sin(t * 0.8 + i) * 2 + t * 3) % 110) - 5, y = ((hash(seed + i * 5.3) * 110 + t * (6 + hash(i) * 6)) % 110) - 5;
    circle(x, y, 0.45 + hash(i * 3) * 0.55); fill(col || '#ffffff');
  }
}

// ---------- characters and props ----------
function girl(x, y, s, pose, t) {
  // Nell: a round head, a yellow coat, a long red scarf that streams in the wind
  const bob = Math.sin(t * 8) * 0.4 * (pose === 'run' ? 1 : 0);
  const legA = pose === 'run' ? Math.sin(t * 8) * 2.2 : 0.8;
  line(x - 1 * s, y - 5 * s + bob, x - 1 * s - legA * s, y, 1.5 * s); line(x + 1 * s, y - 5 * s + bob, x + 1 * s + legA * s, y, 1.5 * s);
  poly([[x - 3.2 * s, y - 4.5 * s + bob], [x - 2 * s, y - 12 * s + bob], [x + 2 * s, y - 12 * s + bob], [x + 3.2 * s, y - 4.5 * s + bob]]); fs('#ffc93c');
  const sw = Math.sin(t * 5) * 1.2;
  poly([[x - 1.6 * s, y - 12 * s + bob], [x - 6 * s, y - 11 * s + sw * s + bob], [x - 9 * s, y - 12.5 * s + sw * 1.4 * s + bob], [x - 6 * s, y - 12.5 * s + sw * s + bob], [x + 1.6 * s, y - 13 * s + bob]]); fs('#e63946', LW * 0.8);
  circle(x, y - 15 * s + bob, 3 * s); fs('#ffd8b5');
  c.beginPath(); c.arc(x, y - 15.4 * s + bob, 3.1 * s, Math.PI * 1.05, Math.PI * 1.95); c.lineTo(x + 2 * s, y - 16 * s + bob); fs('#6b3a1f', LW * 0.7);
  circle(x + 1.1 * s, y - 15 * s + bob, 0.45 * s); fill(OUT);
  if (pose === 'reach') { line(x + 1.5 * s, y - 11 * s, x + 4.5 * s, y - 16 * s, 1.2 * s); }
  else line(x + 1.5 * s, y - 11 * s + bob, x + 4.5 * s, y - 9.5 * s + bob, 1.2 * s);
}
function kite(x, y, s, rot, t, tailTo) {
  c.save(); c.translate(x, y); c.rotate(rot + Math.sin(t * 3) * 0.08);
  poly([[0, -6 * s], [4 * s, 0], [0, 8 * s], [-4 * s, 0]]); fs('#e63946');
  poly([[0, -6 * s], [4 * s, 0], [0, 0]]); fill('#ff6b6b');
  line(0, -6 * s, 0, 8 * s, 0.6); line(-4 * s, 0, 4 * s, 0, 0.6);
  // the tail with its bows
  c.beginPath(); c.moveTo(0, 8 * s);
  for (let k = 1; k <= 4; k++) c.quadraticCurveTo(Math.sin(t * 4 + k) * 3 * s + 2 * s, 8 * s + (k - 0.5) * 3.5 * s, Math.sin(t * 4 + k + 1) * 2 * s, 8 * s + k * 3.5 * s);
  c.lineWidth = 0.6; c.strokeStyle = OUT; c.stroke();
  for (let k = 1; k <= 4; k++) { const bx = Math.sin(t * 4 + k + 1) * 2 * s, by = 8 * s + k * 3.5 * s; poly([[bx - 1.3 * s, by - 0.8 * s], [bx + 1.3 * s, by + 0.8 * s], [bx + 1.3 * s, by - 0.8 * s], [bx - 1.3 * s, by + 0.8 * s]]); fs(k % 2 ? '#ffc93c' : '#4cc9f0', 0.5); }
  c.restore();
  if (tailTo) { c.beginPath(); c.moveTo(x, y + 1); c.quadraticCurveTo((x + tailTo[0]) / 2 + 4, (y + tailTo[1]) / 2 + 8, tailTo[0], tailTo[1]); c.lineWidth = 0.5; c.strokeStyle = 'rgba(42,15,44,.8)'; c.stroke(); }
}
function crow(x, y, s, t) {
  ellipse(x, y, 3 * s, 2 * s); fs('#2b2d42');
  circle(x + 2.4 * s, y - 1.6 * s, 1.5 * s); fs('#2b2d42');
  poly([[x + 3.6 * s, y - 1.8 * s], [x + 5.4 * s, y - 1.3 * s], [x + 3.6 * s, y - 1 * s]]); fs('#ffb703', 0.5);
  circle(x + 2.8 * s, y - 2 * s, 0.4 * s); fill('#fff');
  poly([[x - 2.5 * s, y], [x - 5.5 * s, y - 0.5 * s + Math.sin(t * 3) * 0.3], [x - 2.5 * s, y + 1.3 * s]]); fs('#2b2d42', 0.6);
}
function lighthouse(x, y, s, lit, t, beam) {
  if (lit && beam) {
    const a = t * 0.9, len = 90;
    for (const side of [0, Math.PI]) {
      const aa = a + side, cs = Math.cos(aa);
      if (Math.abs(cs) < 0.08) continue;
      const g = c.createLinearGradient(x, y - 27 * s, x + cs * len, y - 27 * s);
      g.addColorStop(0, 'rgba(255,236,160,.75)'); g.addColorStop(1, 'rgba(255,236,160,0)');
      c.fillStyle = g; c.beginPath(); c.moveTo(x, y - 27 * s); c.lineTo(x + cs * len, y - 27 * s - 9 * Math.abs(cs)); c.lineTo(x + cs * len, y - 27 * s + 9 * Math.abs(cs)); c.closePath(); c.fill();
    }
  }
  poly([[x - 5 * s, y], [x - 3.4 * s, y - 22 * s], [x + 3.4 * s, y - 22 * s], [x + 5 * s, y]]); fs('#f8f1e5');
  for (let k = 0; k < 3; k++) { const y1 = y - (4 + k * 7) * s, y2 = y1 - 3 * s, w1 = 5 * s - (4 + k * 7) / 22 * 1.6 * s, w2 = 5 * s - (7 + k * 7) / 22 * 1.6 * s; poly([[x - w1, y1], [x - w2, y2], [x + w2, y2], [x + w1, y1]]); fs('#d62828', LW * 0.6); }
  rect(x - 4.4 * s, y - 23.5 * s, 8.8 * s, 1.5 * s); fs('#2b2d42', LW * 0.6);
  rect(x - 2.6 * s, y - 29 * s, 5.2 * s, 5.5 * s); fs(lit ? '#fff3b0' : '#7aa5c6', LW * 0.7);
  if (lit) glow(x, y - 26.5 * s, 14 * s, '#ffe066', 0.6 + Math.sin(t * 3) * 0.08);
  poly([[x - 3.6 * s, y - 29 * s], [x, y - 33 * s], [x + 3.6 * s, y - 29 * s]]); fs('#d62828', LW * 0.7);
}
function keeper(x, y, s) {
  rect(x - 1.5 * s, y - 6 * s, 3 * s, 6 * s); fs('#264653', LW * 0.6);
  circle(x, y - 7.5 * s, 1.6 * s); fs('#ffd8b5', LW * 0.6);
  poly([[x - 2 * s, y - 8.4 * s], [x, y - 10.3 * s], [x + 2 * s, y - 8.4 * s]]); fs('#264653', LW * 0.5);
}
function boat(x, y, s, t, sail, rock) {
  const r = Math.sin(t * 1.6) * (rock || 0.08);
  c.save(); c.translate(x, y); c.rotate(r);
  poly([[-8 * s, -2 * s], [8 * s, -2 * s], [5.5 * s, 2.5 * s], [-5.5 * s, 2.5 * s]]); fs('#a0522d');
  rect(-8 * s, -2.6 * s, 16 * s, 1.2 * s); fs('#ffd166', LW * 0.6);
  line(0, -2 * s, 0, -16 * s, 0.9);
  if (sail) { poly([[0.5 * s, -15 * s], [7 * s, -3.5 * s], [0.5 * s, -3.5 * s]]); fs(sail); poly([[-0.5 * s, -13 * s], [-5.5 * s, -3.5 * s], [-0.5 * s, -3.5 * s]]); fs('#fff7e8'); }
  c.restore();
}
function fox(x, y, s, pose, t) {
  const sit = pose === 'sit', tail = Math.sin(t * 2.5) * 0.25;
  // the tail
  c.save(); c.translate(x - 5 * s, y - 3 * s); c.rotate(tail - (sit ? 0.4 : 0));
  c.beginPath(); c.moveTo(0, 0); c.quadraticCurveTo(-7 * s, -1 * s, -9 * s, -6 * s); c.quadraticCurveTo(-4 * s, -5 * s, 0, -2.5 * s); c.closePath(); fs('#e76f2a');
  c.beginPath(); c.moveTo(-7.4 * s, -3.6 * s); c.quadraticCurveTo(-8.6 * s, -4.6 * s, -9 * s, -6 * s); c.quadraticCurveTo(-7.4 * s, -5.6 * s, -6.6 * s, -4.4 * s); c.closePath(); fs('#fff7e8', 0.5);
  c.restore();
  if (sit) { ellipse(x - 1 * s, y - 4 * s, 4.5 * s, 4.5 * s); fs('#e76f2a'); ellipse(x + 0.6 * s, y - 3.5 * s, 2 * s, 3 * s); fill('#fff7e8'); }
  else {
    ellipse(x - 1 * s, y - 4 * s, 6 * s, 3 * s); fs('#e76f2a');
    for (const lx of [-5, -2, 2, 4]) line(x + lx * s, y - 2 * s, x + lx * s + Math.sin(t * 6 + lx) * 0.6 * s, y, 1.1 * s, '#3a1d0f');
  }
  const hx = x + (sit ? 1.5 : 5) * s, hy = y - (sit ? 9.5 : 6) * s;
  poly([[hx - 3 * s, hy - 1 * s], [hx - 2.4 * s, hy - 5 * s], [hx - 0.6 * s, hy - 2 * s]]); fs('#e76f2a', LW * 0.7);
  poly([[hx + 0.6 * s, hy - 2 * s], [hx + 2 * s, hy - 5.2 * s], [hx + 2.8 * s, hy - 1 * s]]); fs('#e76f2a', LW * 0.7);
  poly([[hx - 3 * s, hy - 1.5 * s], [hx + 3 * s, hy - 1.5 * s], [hx + 4.6 * s, hy + 1.2 * s], [hx, hy + 2.8 * s], [hx - 2.6 * s, hy + 1 * s]]); fs('#e76f2a');
  poly([[hx - 1.4 * s, hy + 1.6 * s], [hx + 4.6 * s, hy + 1.2 * s], [hx, hy + 2.8 * s]]); fill('#fff7e8');
  circle(hx + 4.6 * s, hy + 1.2 * s, 0.6 * s); fill(OUT);
  const blink = (t % 4) < 0.12 ? 0.1 : 1;
  ellipse(hx + 0.8 * s, hy - 0.2 * s, 0.55 * s, 0.6 * s * blink); fill(OUT);
}
function owl(x, y, s, t) {
  ellipse(x, y, 3 * s, 4 * s); fs('#8d6e63');
  ellipse(x, y + 1 * s, 2 * s, 2.6 * s); fill('#d7ccc8');
  const bl = (t % 5) < 0.15 ? 0.1 : 1;
  for (const d of [-1.2, 1.2]) { circle(x + d * s, y - 1.6 * s, 1.1 * s); fs('#fff3b0', 0.5); ellipse(x + d * s, y - 1.6 * s, 0.5 * s, 0.5 * s * bl); fill(OUT); }
  poly([[x - 0.5 * s, y - 0.6 * s], [x + 0.5 * s, y - 0.6 * s], [x, y + 0.6 * s]]); fill('#ffb703');
  poly([[x - 2.6 * s, y - 3 * s], [x - 2 * s, y - 5 * s], [x - 1 * s, y - 3.6 * s]]); fs('#8d6e63', 0.5);
  poly([[x + 2.6 * s, y - 3 * s], [x + 2 * s, y - 5 * s], [x + 1 * s, y - 3.6 * s]]); fs('#8d6e63', 0.5);
}
function robin(x, y, s, t) {
  const hop = Math.abs(Math.sin(t * 3)) * 0.8;
  ellipse(x, y - hop, 3 * s, 2.6 * s); fs('#8d6e63');
  ellipse(x + 1.2 * s, y + 0.2 * s - hop, 1.8 * s, 1.8 * s); fill('#e85d04');
  circle(x + 2 * s, y - 2.2 * s - hop, 1.5 * s); fs('#8d6e63', 0.6);
  circle(x + 2.5 * s, y - 2.5 * s - hop, 0.35 * s); fill(OUT);
  poly([[x + 3.4 * s, y - 2.4 * s - hop], [x + 4.8 * s, y - 2 * s - hop], [x + 3.4 * s, y - 1.6 * s - hop]]); fill('#ffb703');
  poly([[x - 2.6 * s, y - 0.6 * s - hop], [x - 5 * s, y - 2.4 * s - hop], [x - 3 * s, y + 0.6 * s - hop]]); fs('#6d4c41', 0.5);
}
function cabbage(x, y, s, col) {
  circle(x, y, 3.2 * s); fs(col || '#52b788', LW * 0.8);
  c.beginPath(); c.arc(x, y + 0.6 * s, 1.8 * s, Math.PI * 1.1, Math.PI * 1.9); c.lineWidth = 0.6; c.strokeStyle = OUT; c.stroke();
  c.beginPath(); c.arc(x - 1.4 * s, y + 1.4 * s, 2 * s, Math.PI * 1.4, Math.PI * 2); c.stroke();
}
function balloon(x, y, s, t, burn) {
  const bob = Math.sin(t * 1.2) * 0.8;
  y += bob;
  if (burn) glow(x, y + 7 * s, 6 * s, '#ff9f1c', 0.5 + Math.sin(t * 20) * 0.15);
  line(x - 4 * s, y + 4 * s, x - 2.4 * s, y + 9 * s, 0.6); line(x + 4 * s, y + 4 * s, x + 2.4 * s, y + 9 * s, 0.6);
  rect(x - 2.8 * s, y + 9 * s, 5.6 * s, 3.6 * s); fs('#a0522d', LW * 0.8);
  rect(x - 2.8 * s, y + 9 * s, 5.6 * s, 0.9 * s); fill('#7a3b1d');
  // the envelope in gores
  const cols = ['#e63946', '#ffc93c', '#2a9d8f', '#ffc93c', '#e63946'];
  for (let k = 0; k < 5; k++) {
    const a0 = -1 + k * 0.4, a1 = a0 + 0.4;
    c.beginPath(); c.moveTo(x + a0 * 9 * s * 0.45, y + 4 * s);
    c.bezierCurveTo(x + a0 * 13 * s, y - 2 * s, x + a0 * 11 * s, y - 13 * s, x, y - 13.5 * s);
    c.bezierCurveTo(x + a1 * 11 * s, y - 13 * s, x + a1 * 13 * s, y - 2 * s, x + a1 * 9 * s * 0.45, y + 4 * s);
    c.closePath(); fill(cols[k]);
  }
  c.beginPath(); c.moveTo(x - 4 * s, y + 4 * s); c.bezierCurveTo(x - 13 * s, y - 2 * s, x - 11 * s, y - 13 * s, x, y - 13.5 * s); c.bezierCurveTo(x + 11 * s, y - 13 * s, x + 13 * s, y - 2 * s, x + 4 * s, y + 4 * s); c.closePath(); stroke();
  ellipse(x - 4 * s, y - 7 * s, 1.6 * s, 3 * s, 0.4); fill('rgba(255,255,255,.35)');
}
function train(x, y, s, t, cars) {
  // the engine faces right; carriages trail to the left
  for (let k = 1; k <= (cars || 2); k++) {
    const cx = x - k * 15 * s;
    rect(cx - 6.5 * s, y - 8 * s, 13 * s, 7 * s); fs('#2a9d8f');
    rect(cx - 7 * s, y - 9 * s, 14 * s, 1.6 * s); fs('#264653', LW * 0.6);
    for (const wx of [-4, 0, 4]) { rect(cx + (wx - 1.3) * s, y - 6.6 * s, 2.6 * s, 2.4 * s); fs('#ffd166', LW * 0.5); }
    for (const wx of [-4, 4]) { circle(cx + wx * s, y - 0.6 * s, 1.5 * s); fs('#2b2d42', LW * 0.6); }
  }
  rect(x - 8 * s, y - 7 * s, 11 * s, 6 * s); fs('#d62828');
  rect(x - 8 * s, y - 12 * s, 6 * s, 6 * s); fs('#d62828');
  rect(x - 7 * s, y - 11 * s, 4 * s, 2.6 * s); fs('#ffd166', LW * 0.5);
  rect(x - 9 * s, y - 13 * s, 8 * s, 1.4 * s); fs('#2b2d42', LW * 0.6);
  rect(x + 0.5 * s, y - 11.5 * s, 2 * s, 4.5 * s); fs('#2b2d42', LW * 0.6);
  poly([[x + 3 * s, y - 1 * s], [x + 6 * s, y - 1 * s], [x + 3 * s, y - 5 * s]]); fs('#2b2d42', LW * 0.6);
  circle(x + 3.6 * s, y - 5.4 * s, 1 * s); fs('#fff3b0', LW * 0.5); glow(x + 5 * s, y - 5.4 * s, 8 * s, '#fff3b0', 0.35);
  const spin = t * 6;
  for (const wx of [-6, -2.5, 1]) { circle(x + wx * s, y - 1 * s, 1.7 * s); fs('#2b2d42', LW * 0.6); line(x + wx * s, y - 1 * s, x + wx * s + Math.cos(spin) * 1.6 * s, y - 1 * s + Math.sin(spin) * 1.6 * s, 0.4, '#ffd166'); }
  // steam
  for (let k = 0; k < 4; k++) {
    const ph = ((t * 0.9 + k * 0.25) % 1), px = x + 1.5 * s - ph * 14 * s, py = y - 12 * s - ph * 9 * s, r = (1.4 + ph * 3) * s;
    c.globalAlpha = 0.85 * (1 - ph); circle(px, py, r); fill('#f1f5f9'); c.globalAlpha = 1;
  }
}

// ---------- the twenty scenes ----------
const SCENES = {
  // The Kite: a bright windy day on the hill
  kite0(t) {
    sky([[0, '#5ec8f2'], [0.7, '#c9f0ff'], [1, '#e9fbff']]);
    sunDisc(80, 18, 8, '#ffd166', t);
    cloud(drift(22, t, 1.2), 20, 1.2); cloud(drift(58, t, 0.8), 33, 0.9);
    ridge(64, 4, 0.8, 1, '#9bd770'); ridge(74, 3, 1.1, 2.4, '#6cbf43');
    oak(82, 77, 1.05, '#4f9a34');
    // a windmill on the far ridge
    rect(20, 50, 6, 14); fs('#f4e4c1'); poly([[19, 50], [23, 45], [27, 50]]); fs('#d62828', LW * 0.8);
    c.save(); c.translate(23, 49); c.rotate(t * 1.2); for (let k = 0; k < 4; k++) { c.rotate(TAU / 4); rect(-0.8, 0, 1.6, 9); fs('#fff7e8', LW * 0.6); } c.restore();
    girl(48, 88, 1.2, 'stand', t);
    kite(58, 72, 0.9, 0.35, t * 0.3);
    ridge(92, 1.5, 1.6, 0.5, '#4f9a34');
    for (let k = 0; k < 7; k++) { const fx = 6 + k * 14, fy = 94 + (k % 2) * 3; circle(fx, fy, 1.3); fs(k % 2 ? '#ffd166' : '#ff8fab', 0.5); }
  },
  kite1(t) {
    sky([[0, '#4cc9f0'], [0.75, '#bde9ff'], [1, '#e9fbff']]);
    cloud(drift(12, t, 2), 16, 1); cloud(drift(48, t, 1.6), 28, 1.3); cloud(drift(84, t, 2.2), 12, 0.8);
    ridge(70, 5, 0.6, 2, '#9bd770'); ridge(82, 4, 1, 0.3, '#6cbf43');
    girl(30 + Math.sin(t) * 2, 92, 1.25, 'run', t + 0.3);
    kite(70 + Math.sin(t * 0.7) * 3, 26 + Math.cos(t * 0.9) * 2, 1.15, 0.5, t, [34 + Math.sin(t) * 2, 80]);
    for (let k = 0; k < 5; k++) { const lx = drift(k * 22, t, 14, 120); line(lx, 40 + k * 7, lx + 8, 40 + k * 7, 0.6, 'rgba(255,255,255,.8)'); }
    for (let k = 0; k < 6; k++) { const fx = 8 + k * 17, fy = 96; circle(fx, fy, 1.3); fs(k % 2 ? '#ffd166' : '#fff', 0.5); }
  },
  kite2(t) {
    sky([[0, '#90e0ef'], [0.8, '#dff6ff']]);
    cloud(drift(16, t, 1), 14, 1.1);
    ridge(80, 3, 1, 1.2, '#7ec850');
    // the big oak, the kite caught in its crown
    poly([[44, 100], [47, 62], [55, 62], [58, 100]]); fs('#7a4a2a');
    line(51, 66, 36, 52, 2.6, '#7a4a2a'); line(52, 66, 68, 50, 2.6, '#7a4a2a');
    c.beginPath(); c.arc(30, 46, 13, 0, TAU); c.moveTo(87, 44); c.arc(74, 44, 13, 0, TAU); c.moveTo(66, 30); c.arc(51, 30, 15, 0, TAU); c.moveTo(62, 50); c.arc(51, 50, 11, 0, TAU); fill('#3f8f2f'); stroke();
    for (let k = 0; k < 12; k++) { circle(22 + hash(k) * 60, 24 + hash(k * 2) * 32, 1.4); fill('rgba(255,255,255,.18)'); }
    kite(64, 34, 0.95, -0.7, t * 0.4);
    crow(37, 52, 1.1, t);
    girl(78, 96, 1.15, 'reach', t);
    for (let k = 0; k < 4; k++) { const lx = drift(k * 30, t, 6, 120); line(lx, 70 + k * 5, lx + 6, 70 + k * 5, 0.5, 'rgba(255,255,255,.7)'); }
  },
  kite3(t) {
    sky([[0, '#ff9e6d'], [0.45, '#ffc6a0'], [0.8, '#ffe6c7']]);
    sunDisc(24, 54, 9, '#ffd166', t);
    cloud(drift(60, t, 1), 18, 1.1, '#fff1e6');
    // the town below, roofs and a spire
    ridge(70, 2, 1.2, 0, '#9c89b8');
    rect(76, 50, 6, 22); fs('#c9ada7'); poly([[75, 50], [79, 38], [83, 50]]); fs('#6d597a');
    const hs = [[4, 12, 10, '#f4a261', '#9d0208'], [17, 10, 9, '#e9c46a', '#6a040f'], [29, 13, 11, '#f4e4c1', '#bc4749'], [44, 11, 8, '#e5989b', '#6d597a'], [57, 12, 10, '#ffd6a5', '#9d0208'], [86, 12, 9, '#f4a261', '#6a040f']];
    for (const [x, w, h, wall, roof] of hs) house(x, 84, w, h, wall, roof, false, true);
    rect(0, 84, 100, 16); fs('#7a8b6f');
    for (let k = 0; k < 8; k++) { rect(4 + k * 12.5, 88, 8, 2); fill('#5d6b53'); }
    kite(66 + Math.sin(t * 0.8) * 4, 18 + Math.cos(t) * 2, 1.05, 0.25, t);
    c.beginPath(); c.moveTo(66 + Math.sin(t * 0.8) * 4, 20); c.quadraticCurveTo(50, 50, 30, 100); c.lineWidth = 0.4; c.strokeStyle = 'rgba(42,15,44,.7)'; c.stroke();
    for (let k = 0; k < 3; k++) gull(drift(30 + k * 14, t, 4, 120), 30 + k * 4, 1, t + k);
  },
  // The Lighthouse
  light0(t) {
    sky([[0, '#5a189a'], [0.35, '#e85d75'], [0.62, '#ffb385'], [0.66, '#ffd29d']]);
    sunDisc(28, 62, 10, '#ffbe0b', t);
    cloud(drift(60, t, 0.6), 22, 1.2, '#ffb3c1'); cloud(drift(14, t, 0.9), 14, 0.8, '#ffccd5');
    waves(64, '#3a0ca3', '#ff99c8', t, 0.6, 1.2);
    // the rock and the tower
    poly([[52, 100], [56, 76], [64, 70], [80, 70], [92, 78], [100, 100]]); fs('#4a4e69');
    lighthouse(72, 72, 1.25, true, t, false);
    keeper(78, 39.2, 0.8);
    for (let k = 0; k < 3; k++) gull(drift(10 + k * 12, t, 3, 120), 36 + k * 5, 1.1, t + k);
    c.globalAlpha = 0.6; for (let k = 0; k < 5; k++) { rect(18 + k * 4 - k * k * 0.4, 70 + k * 5, 18 - k * 2, 0.9); fill('#ffd29d'); } c.globalAlpha = 1;
  },
  light1(t) {
    sky([[0, '#0b132b'], [0.6, '#1c2541'], [1, '#3a506b']]);
    const flash = Math.max(0, Math.sin(t * 1.3) - 0.93) * 12;
    if (flash > 0) { c.fillStyle = `rgba(220,230,255,${Math.min(0.5, flash)})`; c.fillRect(0, 0, 100, 100); }
    cloud(drift(20, t, 3), 14, 1.8, '#5c677d'); cloud(drift(66, t, 2.4), 22, 1.5, '#7d8597'); cloud(drift(90, t, 3.5), 10, 1.3, '#5c677d');
    c.beginPath(); c.moveTo(58, 18); c.lineTo(52, 32); c.lineTo(57, 32); c.lineTo(49, 48); c.lineWidth = 1.6; c.strokeStyle = '#fff3b0'; c.stroke(); line(58, 18, 49, 48, 0.5, '#fff');
    // rain
    for (let k = 0; k < 40; k++) { const rx = (hash(k) * 120 + t * 30) % 120 - 10, ry = (hash(k * 3) * 110 + t * 70) % 110 - 5; line(rx, ry, rx - 2, ry + 5, 0.4, 'rgba(200,220,255,.7)'); }
    poly([[0, 100], [6, 78], [16, 72], [30, 74], [36, 100]]); fs('#3d405b');
    lighthouse(18, 74, 1.1, true, t, true);
    waves(76, '#1d3557', '#a8dadc', t, 2.6, 2.4);
    waves(86, '#14213d', '#caf0f8', t * 1.2 + 2, 2.2, 2.8);
  },
  light2(t) {
    sky([[0, '#03045e'], [0.7, '#023e8a'], [1, '#0077b6']]);
    stars(26, 4, t, 50);
    c.globalAlpha = 0.9; circle(84, 16, 6); fill('#fff7d6'); circle(86.5, 14.5, 5.4); fill('#03045e'); c.globalAlpha = 1;
    poly([[0, 100], [4, 64], [12, 56], [22, 60], [28, 100]]); fs('#3d405b');
    lighthouse(13, 58, 1.0, true, t, false);
    // the beam, finding the boat
    const sweep = 0.12 + Math.sin(t * 0.7) * 0.06;
    c.save(); c.translate(13, 31.5); c.rotate(sweep);
    const g = c.createLinearGradient(0, 0, 90, 0); g.addColorStop(0, 'rgba(255,236,160,.8)'); g.addColorStop(1, 'rgba(255,236,160,.08)');
    c.fillStyle = g; c.beginPath(); c.moveTo(0, -1.5); c.lineTo(95, -11); c.lineTo(95, 13); c.lineTo(0, 1.5); c.closePath(); c.fill(); c.restore();
    waves(72, '#023047', '#48cae4', t, 1.6, 1.6);
    boat(66, 74, 1.1, t, '#e63946', 0.14);
    glow(63, 64, 5, '#ffd166', 0.7);
    waves(84, '#03045e', '#90e0ef', t + 1, 1.8, 2);
  },
  light3(t) {
    sky([[0, '#ffafcc'], [0.45, '#ffd6a5'], [0.7, '#fdffb6']]);
    sunDisc(50, 60, 11, '#ffd166', t);
    cloud(drift(18, t, 0.8), 20, 1, '#fff'); cloud(drift(74, t, 0.6), 30, 0.8, '#fff');
    waves(62, '#48cae4', '#ffffff', t, 0.7, 1);
    // the harbour wall and a moored boat
    rect(0, 74, 46, 26); fs('#b08968'); for (let k = 0; k < 5; k++) for (let r = 0; r < 3; r++) { rect(k * 10 - (r % 2) * 5, 76 + r * 8, 9, 7); stroke(0.5); }
    rect(40, 62, 3, 14); fs('#6f4518', 0.7);
    boat(64, 76, 1.2, t, '#2a9d8f', 0.05);
    c.beginPath(); c.moveTo(42, 64); c.quadraticCurveTo(50, 72, 56, 74); c.lineWidth = 0.5; c.strokeStyle = OUT; c.stroke();
    waves(82, '#0096c7', '#caf0f8', t + 2, 0.9, 1.3);
    poly([[78, 100], [84, 66], [96, 64], [100, 100]]); fs('#8d99ae');
    lighthouse(90, 66, 0.7, false, t, false);
    for (let k = 0; k < 4; k++) gull(drift(20 + k * 18, t, 5, 120), 14 + (k % 2) * 8, 1.2, t + k);
    gull(24, 72, 1, 0); // one resting on the wall
  },
  // The Night Garden
  garden0(t) {
    sky([[0, '#10002b'], [0.6, '#240046'], [1, '#3c096c']]);
    stars(40, 11, t, 60);
    const my = 46 - Math.min(1, t * 0.02) * 6;
    glow(70, my, 28, '#fff3b0', 0.35); circle(70, my, 11); fs('#fff7d6');
    circle(66, my - 3, 2.2); fill('rgba(200,190,150,.45)'); circle(74, my + 3, 1.6); fill('rgba(200,190,150,.45)');
    // shed, fence and the cabbage rows
    rect(8, 50, 22, 18); fs('#6f4e37'); poly([[6, 50], [19, 40], [32, 50]]); fs('#432818'); rect(14, 56, 6, 12); fs('#3e2723', 0.7);
    rect(23, 54, 5, 5); fs('#ffd166', 0.6); glow(25.5, 56.5, 6, '#ffd166', 0.4);
    for (let k = 0; k < 11; k++) { rect(k * 10 - 2, 60, 3, 12); fs('#8d6e63', 0.7); } rect(0, 63, 100, 2); fs('#8d6e63', 0.6);
    rect(0, 72, 100, 28); fs('#3e2a1e');
    for (let r = 0; r < 3; r++) for (let k = 0; k < 6; k++) cabbage(8 + k * 17 + (r % 2) * 8, 78 + r * 8, 0.9 + r * 0.12, r === 1 ? '#74c69d' : '#52b788');
  },
  garden1(t) {
    sky([[0, '#10002b'], [0.7, '#2a0a4a']]);
    stars(30, 21, t, 40);
    circle(18, 20, 8); fs('#fff7d6'); glow(18, 20, 20, '#fff3b0', 0.3);
    // a wheelbarrow and the cabbages, and the fox
    rect(0, 66, 100, 34); fs('#3e2a1e');
    for (let k = 0; k < 6; k++) cabbage(6 + k * 18, 70, 1, '#52b788');
    for (let k = 0; k < 5; k++) cabbage(14 + k * 18, 82, 1.15, '#74c69d');
    poly([[56, 52], [76, 52], [72, 60], [60, 60]]); fs('#577590'); line(56, 54, 48, 58, 1.2); circle(66, 62, 3); fs('#2b2d42');
    ellipse(66, 51, 7, 3); fs('#ff7b00'); // pumpkin in the barrow
    owl(86, 30 + Math.sin(t) * 0.3, 1.2, t);
    line(78, 35, 96, 35, 1.4, '#5d4037');
    fox(36 + Math.sin(t * 0.5) * 6, 94, 1.5, 'walk', t);
  },
  garden2(t) {
    sky([[0, '#0d1b2a'], [0.7, '#1b263b'], [1, '#2a3d55']]);
    stars(20, 31, t, 35);
    // tall grass and foxgloves
    rect(0, 70, 100, 30); fs('#1b4332');
    for (let k = 0; k < 18; k++) { const gx = k * 6 + 2; c.beginPath(); c.moveTo(gx, 100); c.quadraticCurveTo(gx + Math.sin(t + k) * 2, 82, gx + Math.sin(t * 0.8 + k) * 3, 66 + hash(k) * 6); c.lineWidth = 1.2; c.strokeStyle = '#2d6a4f'; c.stroke(); }
    for (const fx of [12, 84]) { line(fx, 100, fx, 52, 1.2, '#2d6a4f'); for (let k = 0; k < 6; k++) { ellipse(fx + (k % 2 ? 2 : -2), 56 + k * 5, 1.6, 2.4); fs('#c77dff', 0.5); } }
    fox(50, 92, 1.6, 'sit', t);
    // fireflies
    for (let k = 0; k < 16; k++) {
      const fx = 50 + Math.sin(t * (0.4 + hash(k) * 0.5) + k * 2) * (18 + hash(k * 3) * 22), fy = 58 + Math.cos(t * (0.5 + hash(k * 5) * 0.4) + k) * (16 + hash(k * 7) * 12);
      const on = 0.5 + 0.5 * Math.sin(t * 3 + k * 1.7);
      glow(fx, fy, 5, '#d9ed92', 0.5 * on + 0.15); circle(fx, fy, 0.8); fill('#f1ffc4');
    }
  },
  garden3(t) {
    sky([[0, '#90e0ef'], [0.4, '#ffd6a5'], [0.65, '#ffadad']]);
    sunDisc(78, 60, 9, '#ffd166', t);
    cloud(drift(28, t, 0.7), 20, 1.1, '#fff');
    ridge(64, 2, 1.4, 0.4, '#95d5b2');
    // the hedge, the fox going home through the gap in it
    ridge(66, 2.2, 2, 2, '#2d6a4f');
    fox(76 + Math.sin(t * 0.3) * 2, 70, 0.9, 'walk', t);
    rect(0, 70, 100, 30); fs('#6f4e37');
    for (let r = 0; r < 2; r++) for (let k = 0; k < 6; k++) cabbage(8 + k * 17 + r * 8, 76 + r * 10, 1 + r * 0.15, '#52b788');
    // the fence post and the robin singing on it
    rect(22, 44, 5, 28); fs('#a1887f'); poly([[22, 44], [24.5, 41], [27, 44]]); fs('#a1887f', 0.6);
    robin(24.5, 40, 1.2, t);
    for (let k = 0; k < 3; k++) { const ph = (t * 0.8 + k / 3) % 1; c.globalAlpha = 1 - ph; c.font = '6px serif'; c.fillStyle = OUT; c.fillText('♪', 30 + ph * 14, 36 - ph * 12 - k); } c.globalAlpha = 1;
  },
  // The Balloon
  balloon0(t) {
    sky([[0, '#8ecae6'], [0.6, '#ffe5b4'], [1, '#ffd6a5']]);
    sunDisc(18, 30, 7, '#ffd166', t);
    cloud(drift(70, t, 0.8), 16, 1);
    ridge(72, 3, 0.8, 1.1, '#a7c957'); ridge(82, 2, 1.3, 2.2, '#6a994e');
    for (let k = 0; k < 9; k++) { rect(k * 12, 88, 10, 1.5); fill('#386641'); }
    // the barn and a field of sunflowers
    rect(72, 64, 18, 14); fs('#bc4749'); poly([[70, 64], [81, 56], [92, 64]]); fs('#6a040f'); rect(79, 70, 5, 8); fs('#fff7e8', 0.6);
    const lift = Math.min(1, t * 0.05) * 8;
    balloon(42, 52 - lift, 1.6, t, true);
    for (let k = 0; k < 7; k++) { const fx = 6 + k * 15, fy = 94; line(fx, 100, fx, fy, 0.9, '#386641'); circle(fx, fy, 2); fs('#ffb703', 0.6); circle(fx, fy, 0.8); fill('#6f4518'); }
    line(42, 66 - lift, 30, 86, 0.4); line(42, 66 - lift, 54, 86, 0.4);
  },
  balloon1(t) {
    sky([[0, '#4361ee'], [0.5, '#4cc9f0'], [1, '#caf0f8']]);
    sunDisc(82, 18, 8, '#fff3b0', t);
    // a sea of cloud
    for (let r = 0; r < 3; r++) for (let k = 0; k < 6; k++) cloud(drift(k * 22 - 6 + r * 9, t, 1 + r * 0.5, 132), 68 + r * 11, 1.5 + r * 0.2, r === 2 ? '#ffffff' : '#edf2fb');
    balloon(40, 40, 1.7, t, false);
    for (let k = 0; k < 3; k++) gull(drift(60 + k * 9, t, 3, 120), 44 + k * 3, 1, t + k);
  },
  balloon2(t) {
    sky([[0, '#7b2cbf'], [0.45, '#c77dff'], [0.8, '#ffc8dd']]);
    stars(14, 141, t, 26, '#fff7e8');
    c.globalAlpha = 0.9; circle(14, 14, 5); fill('#fff7d6'); circle(16, 12.5, 4.4); fill('#8a3cc9'); c.globalAlpha = 1;
    cloud(drift(30, t, 0.6), 14, 0.7, '#f3d9ff'); cloud(drift(88, t, 0.5), 30, 0.6, '#f3d9ff');
    peaks(80, [[0, 70], [14, 44], [24, 56], [38, 30], [50, 50], [62, 38], [78, 60], [90, 42], [100, 58]], '#5a189a', '#f8f9fa');
    peaks(92, [[0, 82], [18, 66], [34, 80], [52, 64], [70, 82], [86, 70], [100, 80]], '#3c096c', '#e0aaff');
    cloud(drift(20, t, 1.5), 60, 1.2, '#f8edff'); cloud(drift(74, t, 1.1), 52, 0.9, '#f8edff');
    balloon(64 + Math.sin(t * 0.4) * 3, 22, 1.25, t, true);
    for (let k = 0; k < 3; k++) { const gx = drift(18 + k * 7, t, 2, 120); gull(gx, 22 + k * 3, 1.1, t + k); }
  },
  balloon3(t) {
    sky([[0, '#ffbe0b'], [0.45, '#ffd6a5'], [0.6, '#fefae0']]);
    sunDisc(70, 46, 8, '#ff9f1c', t);
    cloud(drift(16, t, 0.9), 14, 1.1, '#fff1d6'); cloud(drift(52, t, 0.7), 24, 0.8, '#fff1d6'); cloud(drift(90, t, 1.1), 10, 0.9, '#fff1d6');
    for (let k = 0; k < 4; k++) gull(drift(34 + k * 8, t, 3, 120), 34 + (k % 2) * 4, 0.9, t + k);
    // another balloon, far off
    c.save(); c.translate(drift(86, t, 1.2, 130), 26); c.scale(0.35, 0.35); balloon(0, 0, 1.4, t, false); c.restore();
    peaks(56, [[0, 48], [12, 40], [26, 50], [40, 38], [54, 50], [66, 44], [80, 52], [100, 42]], '#b5838d');
    ridge(56, 3, 1, 0.5, '#90a955');
    for (let k = 0; k < 8; k++) pine(4 + k * 13, 58, 0.45, '#4f772d');
    // the lake
    rect(0, 60, 100, 18); fs('#4895ef');
    for (let k = 0; k < 7; k++) { const wx = drift(k * 16, t, 2, 120); line(wx, 64 + (k % 3) * 4, wx + 6, 64 + (k % 3) * 4, 0.6, '#bde0fe'); }
    c.globalAlpha = 0.5; for (let k = 0; k < 4; k++) { rect(66 - k * 2, 62 + k * 3.4, 8 + k * 4, 1); fill('#ffd166'); } c.globalAlpha = 1;
    rect(0, 76, 100, 24); fs('#6a994e');
    pine(10, 78, 1.1, '#386641'); pine(18, 80, 0.8, '#386641'); pine(92, 80, 1, '#386641');
    // tea on a rug, and the balloon settling
    rect(56, 86, 24, 8); fs('#e63946', LW * 0.8); for (let k = 0; k < 4; k++) { rect(56 + k * 6, 86, 3, 8); fill('#fff7e8'); }
    circle(64, 86, 1.8); fs('#fff7e8', 0.6); circle(72, 87, 1.6); fs('#ffb703', 0.6);
    const sag = 0.85 + Math.sin(t * 0.6) * 0.02;
    c.save(); c.translate(32, 88); c.scale(1, sag); balloon(0, -16, 1.4, 0, false); c.restore();
  },
  // The Snow Train
  train0(t) {
    sky([[0, '#a2d2ff'], [0.6, '#dbeafe'], [1, '#f1f5f9']]);
    peaks(60, [[0, 52], [20, 34], [38, 48], [58, 28], [80, 46], [100, 36]], '#8e9aaf', '#ffffff');
    // the station: a platform, a canopy and a clock
    rect(0, 72, 100, 28); fs('#e2eafc');
    rect(0, 70, 100, 4); fs('#6c757d', LW * 0.8);
    for (let k = 0; k < 12; k++) { rect(k * 9, 74.5, 5, 1.2); fill('#495057'); }
    rect(56, 40, 40, 3); fs('#bc4749'); poly([[54, 40], [76, 32], [98, 40]]); fs('#9d0208');
    for (const px of [58, 94]) { rect(px - 0.8, 43, 1.6, 27); fs('#495057', 0.6); }
    circle(76, 46, 3.4); fs('#fff7e8'); line(76, 46, 76, 43.6, 0.6); line(76, 46, 77.6, 46, 0.6);
    train(46, 70, 1.6, t * 0.6, 2);
    // a passenger with a parcel
    rect(84, 58, 4, 9); fs('#2a9d8f'); circle(86, 56, 2); fs('#ffd8b5', 0.6); rect(88, 62, 4, 4); fs('#e63946', 0.6); line(90, 62, 90, 66, 0.5, '#ffd166');
    snowfall(50, 41, t, '#ffffff');
  },
  train1(t) {
    sky([[0, '#90e0ef'], [0.7, '#e0fbfc']]);
    peaks(70, [[0, 40], [16, 52], [30, 30], [48, 44], [66, 24], [84, 46], [100, 34]], '#adb5bd', '#ffffff');
    // the river far below, and the viaduct's arches
    rect(0, 78, 100, 22); fs('#4895ef'); for (let k = 0; k < 6; k++) line(drift(k * 18, t, 3, 120), 84 + (k % 3) * 5, drift(k * 18, t, 3, 120) + 6, 84 + (k % 3) * 5, 0.6, '#caf0f8');
    rect(0, 50, 100, 5); fs('#b08968');
    for (let k = 0; k < 5; k++) { c.beginPath(); c.moveTo(k * 22 - 2, 100); c.lineTo(k * 22 - 2, 55); c.lineTo(k * 22 + 20, 55); c.lineTo(k * 22 + 20, 100); c.lineTo(k * 22 + 15, 100); c.lineTo(k * 22 + 15, 66); c.arc(k * 22 + 9, 66, 6, 0, Math.PI, true); c.lineTo(k * 22 + 3, 100); c.closePath(); fs('#b08968', LW * 0.8); }
    const tx = drift(70, t, 7, 160);
    train(tx, 50, 1.3, t, 3);
    snowfall(30, 51, t, '#ffffff');
  },
  train2(t) {
    sky([[0, '#03071e'], [0.7, '#0b2545'], [1, '#13315c']]);
    stars(30, 61, t, 50);
    // the green lights
    for (let k = 0; k < 3; k++) {
      c.beginPath(); c.moveTo(-2, 30 + k * 6);
      for (let x = -2; x <= 102; x += 4) c.lineTo(x, 22 + k * 6 + Math.sin(x * 0.06 + t * 0.5 + k) * 7);
      for (let x = 102; x >= -2; x -= 4) c.lineTo(x, 34 + k * 6 + Math.sin(x * 0.05 + t * 0.4 + k * 2) * 6);
      c.closePath(); c.fillStyle = k === 1 ? 'rgba(128,237,153,.35)' : 'rgba(86,207,225,.25)'; c.fill();
    }
    ridge(70, 3, 1, 1, '#e2eafc');
    for (let k = 0; k < 6; k++) pine(4 + k * 18, 74, 1.4, '#1b4332', '#f1f5f9');
    rect(0, 78, 100, 22); fs('#dbe7f0');
    line(-2, 82, 102, 82, 0.8, '#6c757d');
    train(drift(50, t, 6, 150), 82, 1.2, t, 2);
    for (let k = 0; k < 5; k++) pine(10 + k * 22, 100, 1.6, '#081c15', '#e9f5ff');
    snowfall(24, 71, t, '#e9f5ff');
  },
  train3(t) {
    sky([[0, '#14213d'], [0.6, '#3a506b'], [1, '#5c677d']]);
    stars(24, 81, t, 40);
    circle(82, 18, 6); fs('#fff7d6'); glow(82, 18, 18, '#fff3b0', 0.3);
    ridge(64, 3, 0.7, 2, '#e2eafc');
    // the village, every window lit
    const hs = [[4, 14, 12, '#f4a261', '#9d0208'], [22, 12, 10, '#e9c46a', '#6a040f'], [38, 16, 13, '#e5989b', '#bc4749'], [60, 13, 11, '#ffd6a5', '#6d597a'], [78, 15, 12, '#f4a261', '#9d0208']];
    for (const [x, w, h, wall, roof] of hs) { house(x, 82, w, h, wall, roof, true, true); poly([[x - w * 0.12, 82 - h], [x + w / 2, 82 - h - h * 0.62], [x + w * 1.12, 82 - h], [x + w / 2, 82 - h - h * 0.4]]); fs('#ffffff', LW * 0.5); }
    for (let k = 0; k < 5; k++) { const sx = hs[k][0] + hs[k][1] * 0.72, sy = 82 - hs[k][2] * 1.9; for (let j = 0; j < 3; j++) { const ph = (t * 0.4 + j / 3 + k * 0.2) % 1; c.globalAlpha = 0.6 * (1 - ph); circle(sx + ph * 5, sy - ph * 12, 1 + ph * 2); fill('#cbd5e1'); } } c.globalAlpha = 1;
    rect(0, 82, 100, 18); fs('#f1f5f9');
    // the train in, waiting at the end of the line
    train(32, 98, 0.9, t * 0.1, 1);
    pine(94, 98, 1.2, '#1b4332', '#ffffff');
    snowfall(36, 91, t, '#ffffff');
  },
};

// Paint one slide into a square of `size` px at the context's origin.
export function paint(ctx, size, id, t = 0) {
  const fn = SCENES[id]; if (!fn) return;
  c = ctx; c.save(); c.beginPath(); c.rect(0, 0, size, size); c.clip();
  c.scale(size / 100, size / 100); LW = 1.1; fn(t); c.restore(); c = null;
}
export const sceneIds = () => Object.keys(SCENES);

// A slide rendered once into its own canvas (the still the tiles are cut
// from), cached by id and pixel size.
const cache = new Map();
export function still(id, px) {
  const k = id + '@' + px;
  if (cache.has(k)) return cache.get(k);
  const cv = document.createElement('canvas'); cv.width = cv.height = px;
  paint(cv.getContext('2d'), px, id, 0);
  if (cache.size > 40) cache.delete(cache.keys().next().value);
  cache.set(k, cv); return cv;
}
// A photo of the player's own, cropped square into a canvas (never saved or sent).
export function fromImage(img, px) {
  const cv = document.createElement('canvas'); cv.width = cv.height = px;
  const s = Math.min(img.naturalWidth || img.width, img.naturalHeight || img.height), sx = ((img.naturalWidth || img.width) - s) / 2, sy = ((img.naturalHeight || img.height) - s) / 2;
  cv.getContext('2d').drawImage(img, sx, sy, s, s, 0, 0, px, px);
  return cv;
}
