// The pictures: holes, the five critters (faces, moods, a bucket, ears on
// springs), the soil bump that runs along a tunnel, the six mallets and the
// garden's ornaments. Everything is drawn around a point, in frame space.
import { V, OUT, ell, line, poly, roundRect, glow, star4, hexA } from './gfx.js';

export const SOIL = '#8a5a34', SOIL_DK = '#5e3a20', HOLE = '#231208';
const LOOK = {
  dig: { body: '#9b6b45', belly: '#e2bd90', nose: '#ff8fa3' },
  tin: { body: '#7d6a5a', belly: '#cdb89e', nose: '#ff9eb0' },
  prickle: { body: '#e6c59a', belly: '#f6e2c2', nose: '#2a0f2c', spike: '#5a3d2b', tip: '#8a6a4f' },
  skip: { body: '#f3ece0', belly: '#ffffff', nose: '#ff8fab', ear: '#ffb3c6' },
  gilt: { body: '#ffc93c', belly: '#fff1b8', nose: '#ff8f5a' },
};

// ---------- holes ----------
// the mound and the dark opening (cached with the lawn)
export function moundBack(x, y) {
  const c = V.ctx;
  ell(x, y + 6, 48, 17, hexA('#1a2a10', 0.25));
  ell(x, y + 2, 45, 16, SOIL, 3);
  for (let i = 0; i < 7; i++) { const a = i * 0.9 + x * 0.01; ell(x + Math.cos(a) * 38, y + 2 + Math.sin(a) * 12, 3, 2.2, SOIL_DK); }
  ell(x, y, 34, 11, HOLE, 2.5);
  c.save(); c.beginPath(); c.ellipse(x, y, 34, 11, 0, 0, Math.PI * 2); c.clip();
  ell(x, y + 7, 30, 8, '#3b200f'); c.restore();
}
// the front lip, drawn over a critter's bottom
export function moundLip(x, y) {
  const c = V.ctx;
  c.beginPath(); c.ellipse(x, y + 2, 45, 16, 0, 0, Math.PI); c.ellipse(x, y, 34, 11, 0, Math.PI, 0, true); c.closePath();
  c.fillStyle = SOIL; c.fill(); c.lineWidth = 3; c.strokeStyle = OUT; c.stroke();
  ell(x - 20, y + 11, 3, 2, SOIL_DK); ell(x + 14, y + 13, 3.5, 2.2, SOIL_DK); ell(x + 30, y + 8, 2.5, 1.8, '#a8744a');
}
// clip to everything above the hole's rim line, and the opening itself
export function clipHole(x, y) {
  const c = V.ctx; c.beginPath(); c.rect(x - 70, y - 160, 140, 160); c.ellipse(x, y, 34, 11, 0, 0, Math.PI); c.clip();
}

// ---------- the soil bump running along a tunnel ----------
export function bump(x, y, k, t, size) {
  const c = V.ctx, s = size == null ? 1 : size, w = Math.sin(t * 40) * 1.2;
  ell(x, y + 3, 17 * s, 6 * s, hexA('#1a2a10', 0.25));
  c.beginPath(); c.moveTo(x - 18 * s, y + 3); c.quadraticCurveTo(x + w, y - 15 * s, x + 18 * s, y + 3); c.closePath();
  c.fillStyle = SOIL; c.fill(); c.lineWidth = 2.5; c.strokeStyle = OUT; c.stroke();
  ell(x - 5 * s, y - 4 * s, 2.5, 1.8, SOIL_DK); ell(x + 6 * s, y - 2 * s, 2, 1.5, '#a8744a');
  if (k === 'prickle') for (let i = -2; i <= 2; i++) line(x + i * 5 * s, y - 8 * s + Math.abs(i) * 2, x + i * 6.5 * s, y - 15 * s + Math.abs(i) * 2, 2.2, LOOK.prickle.spike);
  if (k === 'gilt') star4(x + Math.sin(t * 9) * 8, y - 12 * s, 5 + 2 * Math.sin(t * 17), '#fff3a0', t * 3);
  if (k === 'skip') { ell(x - 4, y - 13 * s, 2.5, 6 * s, LOOK.skip.body, 1.8); ell(x + 4, y - 13 * s, 2.5, 6 * s, LOOK.skip.body, 1.8); }
}

// ---------- critters ----------
// k: kind; (x, y): the hole's rim; o: { face, squash, hp, t, beat, blink, earVel }
export function critter(k, x, y, o) {
  const c = V.ctx, L = LOOK[k], sq = o.squash || 0, beat = o.beat || 0;
  c.save(); c.translate(x, y + 10);
  c.scale(1 + sq * 0.3 + beat * 0.02, 1 - sq * 0.35 + beat * 0.035);
  const top = -66;
  if (k === 'gilt') glow(0, -34, 52, '#ffe066', 0.5);
  // hedgehog spikes behind the head
  if (k === 'prickle') {
    const n = 15; c.beginPath();
    for (let i = 0; i <= n * 2; i++) {
      const a = Math.PI * 0.92 + (i / (n * 2)) * Math.PI * 1.16, r = i % 2 ? 26 : 39 + (i % 4 === 0 ? 3 : 0);
      c.lineTo(Math.cos(a) * r * 0.95, -34 + Math.sin(a) * r);
    }
    c.lineTo(24, -12); c.lineTo(-24, -12); c.closePath(); c.fillStyle = L.spike; c.fill(); c.lineWidth = 3; c.strokeStyle = OUT; c.stroke();
    for (let i = 0; i < 7; i++) { const a = Math.PI * 1.1 + i * 0.13 * Math.PI; line(Math.cos(a) * 24, -34 + Math.sin(a) * 24, Math.cos(a) * 33, -34 + Math.sin(a) * 33, 2, L.tip); }
    // a leaf stuck on a spike
    c.save(); c.translate(14, -70); c.rotate(0.5); ell(0, 0, 7, 3.5, '#7ae582', 1.8); c.restore();
  }
  // rabbit ears on springs
  if (k === 'skip') {
    const sw = o.earVel || 0;
    for (const s of [-1, 1]) {
      c.save(); c.translate(s * 10, top + 8); c.rotate(s * 0.2 + sw * s * 0.5 + Math.sin((o.t || 0) * 3 + s) * 0.04);
      ell(0, -22, 8, 24, L.body, 3); ell(0, -20, 4, 17, L.ear);
      c.restore();
    }
  }
  // body
  c.beginPath(); c.moveTo(-25, 10); c.lineTo(-25, -30); c.bezierCurveTo(-25, top + 2, 25, top + 2, 25, -30); c.lineTo(25, 10); c.closePath();
  c.fillStyle = L.body; c.fill(); c.lineWidth = 3; c.strokeStyle = OUT; c.stroke();
  if (k === 'gilt') { ell(-11, -46, 6, 9, hexA('#ffffff', 0.5)); }
  else ell(-12, -46, 4, 7, hexA('#ffffff', 0.25));
  ell(0, -8, 16, 18, L.belly);
  if (k === 'tin' && o.hp <= 1) { // a sticking plaster where the bucket was
    c.save(); c.translate(8, -54); c.rotate(-0.4); roundRect(-8, -3, 16, 6, 2); c.fillStyle = '#ffd6a5'; c.fill(); c.lineWidth = 1.5; c.strokeStyle = OUT; c.stroke(); c.restore();
  }
  face(k, L, o);
  if (k === 'tin' && o.hp > 1) {
    poly([[-27, -42], [27, -42], [20, -76], [-20, -76]], '#b8c2cc', 3);
    line(-25, -50, 25, -50, 2.5, '#8994a0'); line(-22, -66, 22, -66, 2, '#8994a0');
    ell(10, -58, 4, 3, '#9aa5b0');
    c.beginPath(); c.arc(0, -42, 26, Math.PI * 0.15, Math.PI * 0.85); c.lineWidth = 2; c.strokeStyle = '#6c7680'; c.stroke();
    ell(-14, -70, 3, 5, hexA('#ffffff', 0.6));
  }
  c.restore();
  // paws gripping the rim
  if (o.paws) { ell(x - 19, y + 3, 8, 5, LOOK[k].nose === '#2a0f2c' ? '#d9b48a' : '#ffb3c1', 2.2); ell(x + 19, y + 3, 8, 5, LOOK[k].nose === '#2a0f2c' ? '#d9b48a' : '#ffb3c1', 2.2); }
}

function face(k, L, o) {
  const c = V.ctx, f = o.face || 'open', ey = -36;
  if (f === 'dizzy') {
    for (const s of [-1, 1]) { line(s * 9 - 4, ey - 4, s * 9 + 4, ey + 4, 2.6); line(s * 9 - 4, ey + 4, s * 9 + 4, ey - 4, 2.6); }
    ell(0, -16, 6, 4.5, '#5a1020', 2);
    // stars round the head
    for (let i = 0; i < 3; i++) { const a = (o.t || 0) * 7 + i * 2.1; star4(Math.cos(a) * 24, -70 + Math.sin(a) * 6, 6, '#ffe066', a); }
  } else if (f === 'tongue' || f === 'smug') {
    // squeezed-shut eyes and a raspberry, or Prickle's smug grin
    c.lineWidth = 2.6; c.strokeStyle = OUT; c.lineCap = 'round';
    for (const s of [-1, 1]) { c.beginPath(); c.moveTo(s * 9 - 5 * s, ey - 3); c.lineTo(s * 9 + 4 * s, ey); c.lineTo(s * 9 - 5 * s, ey + 3); c.stroke(); }
    if (f === 'tongue') { ell(0, -16, 6, 7, '#ff6b8b', 2); line(0, -18, 0, -12, 1.5, '#c23a5a'); }
    else { c.beginPath(); c.arc(0, -22, 8, 0.15 * Math.PI, 0.85 * Math.PI); c.stroke(); }
  } else {
    const wide = f === 'alarm', blink = o.blink;
    for (const s of [-1, 1]) {
      if (blink) line(s * 9 - 4, ey, s * 9 + 4, ey, 2.6);
      else if (wide) { ell(s * 9, ey, 6, 7, '#ffffff', 2.2); ell(s * 9, ey + 1, 2.6, 3, OUT); }
      else { ell(s * 9, ey, 3.4, 4.2, OUT); ell(s * 9 + 1, ey - 1.6, 1.2, 1.2, '#ffffff'); }
      if (k === 'prickle') line(s * 4, ey - 9, s * 14, ey - 13, 2.4); // cheeky brows
    }
    if (k === 'gilt' && !blink) for (const s of [-1, 1]) star4(s * 9 + 1.5, ey - 2, 2.4, '#ffffff', 0.4);
  }
  // nose and whiskers
  if (f !== 'dizzy') {
    if (k === 'skip') { poly([[-4, -27], [4, -27], [0, -22]], L.nose, 1.8); poly([[-4, -21], [4, -21], [4, -15], [-4, -15]], '#ffffff', 1.6); line(0, -21, 0, -15, 1.2); }
    else if (k === 'prickle') ell(0, -26, 4.5, 3.6, L.nose);
    else ell(0, -26, 7, 5.5, L.nose, 2);
    if (k !== 'prickle') for (const s of [-1, 1]) { line(s * 8, -25, s * 20, -28, 1.3); line(s * 8, -23, s * 20, -21, 1.3); }
  }
  if (o.cheeks !== false && k !== 'prickle') for (const s of [-1, 1]) ell(s * 15, -24, 4, 2.6, hexA('#ff6b8b', 0.35));
}

// ---------- mallets ----------
// The mallet's head lands on (x, y); its handle runs down and right to the
// thumb. `lift` 0 is down on the target, 1 raised.
export function mallet(m, x, y, lift, alpha) {
  const c = V.ctx, px = x + 64, py = y + 58, len = Math.hypot(64, 58);
  const th = Math.atan2(y - py, x - px) + lift * 0.85;
  c.save(); c.globalAlpha = alpha == null ? 1 : alpha; c.translate(x, y); c.scale(0.8, 0.8); c.translate(px - x, py - y); c.rotate(th);
  line(0, 0, len - 6, 0, 8, OUT); line(0, 0, len - 6, 0, 4.5, m.handle);
  c.translate(len, 0);
  if (m.id === 'pan') { ell(6, 0, 15, 24, OUT); ell(6, 0, 12.5, 21.5, m.head); ell(7, 0, 9, 16, '#555b68'); ell(3, -9, 3, 6, hexA('#ffffff', 0.3)); }
  else if (m.id === 'boot') {
    c.rotate(Math.PI / 2); poly([[-10, -18], [10, -18], [10, 8], [22, 12], [22, 22], [-10, 22]], m.head, 3); line(-10, 14, 22, 14, 2.5, '#2a6a32'); ell(-2, -10, 3, 5, hexA('#ffffff', 0.35));
  } else if (m.id === 'marrow') { ell(4, 0, 15, 30, m.head, 3); for (const s of [-1, 0, 1]) line(4 + s * 7, -24 + Math.abs(s) * 4, 4 + s * 7, 24 - Math.abs(s) * 4, 2, '#4f8a3c'); ell(-1, -12, 3, 7, hexA('#ffffff', 0.35)); }
  else if (m.id === 'gong') { ell(4, 0, 15, 15, m.head, 3); ell(0, -5, 4, 4, hexA('#ffffff', 0.45)); }
  else {
    roundRect(-10, -24, 22, 48, 6); c.fillStyle = m.head; c.fill(); c.lineWidth = 3; c.strokeStyle = OUT; c.stroke();
    if (m.id === 'squeak') { line(-8, -16, 10, -16, 4, '#ffd166'); line(-8, 16, 10, 16, 4, '#ffd166'); }
    else { line(-8, -15, 10, -15, 2, '#8a5a2b'); line(-8, 15, 10, 15, 2, '#8a5a2b'); }
    roundRect(-6, -21, 5, 42, 2); c.fillStyle = hexA('#ffffff', 0.25); c.fill();
  }
  c.restore();
}

// ---------- the garden's ornaments ----------
// (x, y) is the foot in frame space; env: { t, beat, sunX, night, rush, wave }
export const ORN_AT = {
  sunflowers: { x: 20, y: 134 }, gnome: { x: 128, y: 128 }, birdbath: { x: 232, y: 130 },
  scarecrow: { x: 306, y: 132 }, beehive: { x: 72, y: 126 }, windmill: { x: 270, y: 52 },
  bunting: { x: 0, y: 0 }, lanterns: { x: 0, y: 0 },
};
export function ornament(id, env) {
  const c = V.ctx, p = ORN_AT[id], b = env.beat || 0, t = env.t;
  if (id === 'sunflowers') for (const [x, h, d] of [[p.x, 64, 0], [p.x + 318, 70, 1], [p.x + 300, 52, 2]]) {
    const y = p.y, sway = Math.sin(t * 1.6 + d) * 2 + b * 2, lean = Math.max(-0.35, Math.min(0.35, (env.sunX - x) / 400));
    line(x, y, x + sway, y - h, 4, '#3f8a2a'); ell(x + sway - 8, y - h * 0.45, 7, 3.5, '#5cb83a', 1.8, -0.5);
    c.save(); c.translate(x + sway, y - h); c.rotate(lean); const s = env.night ? 0.8 : 1 + b * 0.05; c.scale(s, s);
    for (let i = 0; i < 12; i++) { const a = (i / 12) * Math.PI * 2; ell(Math.cos(a) * 12, Math.sin(a) * 12, 6.5, 3.5, '#ffcf3a', 1.6, a); }
    ell(0, 0, 9, 9, '#6b3d1f', 2); ell(-2, -2, 3, 3, '#8a5a34'); c.restore();
  }
  else if (id === 'gnome') {
    const y = p.y, x = p.x, h = b * 2;
    ell(x, y, 13, 4, hexA('#000000', 0.2));
    poly([[x - 11, y], [x + 11, y], [x + 9, y - 18], [x - 9, y - 18]], '#3a7bd5', 2.5);
    ell(x, y - 24 - h * 0.3, 9, 8, '#ffd6a5', 2.2); poly([[x - 8, y - 22], [x + 8, y - 22], [x, y - 8]], '#ffffff', 2);
    poly([[x - 10, y - 29 - h], [x + 10, y - 29 - h], [x + 2, y - 50 - h]], '#e63946', 2.5);
    ell(x, y - 24, 2.6, 2.2, '#ff8fa3'); const bl = Math.sin(t * 0.9) > 0.96;
    if (bl) { line(x - 6, y - 27, x - 2, y - 27, 1.6); line(x + 2, y - 27, x + 6, y - 27, 1.6); } else { ell(x - 4, y - 27, 1.4, 1.6, OUT); ell(x + 4, y - 27, 1.4, 1.6, OUT); }
  }
  else if (id === 'birdbath') {
    const x = p.x, y = p.y;
    ell(x, y, 14, 4, hexA('#000000', 0.2)); poly([[x - 5, y], [x + 5, y], [x + 3, y - 22], [x - 3, y - 22]], '#d6d0c4', 2.2);
    ell(x, y - 24, 19, 6, '#e8e2d6', 2.5); ell(x, y - 25, 14, 3.5, env.night ? '#6a78c0' : '#8ecae6');
    const hop = Math.max(0, Math.sin(t * 2.3)) > 0.9 ? -4 : 0, bx = x + 12, by = y - 30 + hop;
    ell(bx, by, 6, 5, '#8a5a34', 1.8); ell(bx + 3, by + 1.5, 3.5, 3, '#ff6b3d'); ell(bx + 5, by - 4, 3.5, 3.5, '#8a5a34', 1.6);
    poly([[bx + 8, by - 4.5], [bx + 12, by - 3.5], [bx + 8, by - 2.5]], '#ffb703', 1); ell(bx + 6, by - 5, 0.9, 0.9, OUT);
  }
  else if (id === 'scarecrow') {
    const x = p.x, y = p.y, wave = env.wave || 0;
    line(x, y, x, y - 58, 4, '#8a5a2b'); line(x - 24, y - 40, x + 24, y - 40 - wave * 18, 4, '#8a5a2b');
    poly([[x - 13, y - 44], [x + 13, y - 44], [x + 10, y - 16], [x - 10, y - 16]], '#d1495b', 2.5);
    line(x - 10, y - 30, x + 10, y - 30, 2, '#ffd166');
    ell(x, y - 54, 9, 9, '#f2d29b', 2.2); line(x - 4, y - 55, x - 1, y - 55, 2); line(x + 1, y - 55, x + 4, y - 55, 2);
    c.beginPath(); c.arc(x, y - 52, 4, 0.2 * Math.PI, 0.8 * Math.PI); c.lineWidth = 1.6; c.strokeStyle = OUT; c.stroke();
    poly([[x - 15, y - 60], [x + 15, y - 60], [x + 8, y - 64], [x + 5, y - 74], [x - 5, y - 74], [x - 8, y - 64]], '#c98b4a', 2.2);
    for (const s of [-1, 1]) line(x + s * 24, y - 40 - (s > 0 ? wave * 18 : 0), x + s * 29, y - 37 - (s > 0 ? wave * 18 : 0), 2, '#ffd166');
  }
  else if (id === 'beehive') {
    const x = p.x, y = p.y;
    line(x, y, x, y - 14, 3.5, '#8a5a2b');
    for (let i = 0; i < 4; i++) { const w = 13 - Math.abs(i - 1.3) * 2.5; roundRect(x - w, y - 22 - i * 8, w * 2, 9, 4); c.fillStyle = '#ffcf5a'; c.fill(); c.lineWidth = 2; c.strokeStyle = OUT; c.stroke(); }
    ell(x, y - 21, 3, 2.5, '#3b200f');
  }
  else if (id === 'windmill') {
    const x = p.x, y = p.y;
    poly([[x - 8, y + 26], [x + 8, y + 26], [x + 5, y - 4], [x - 5, y - 4]], '#f6e7d0', 2);
    poly([[x - 6, y - 4], [x + 6, y - 4], [x, y - 12]], '#c0563a', 2);
    c.save(); c.translate(x, y - 4); c.rotate(t * (env.rush ? 4.5 : 1.2));
    for (let i = 0; i < 4; i++) { c.rotate(Math.PI / 2); poly([[1, -2], [18, -4], [18, 4], [1, 2]], '#fff7e8', 1.6); }
    ell(0, 0, 2.5, 2.5, OUT); c.restore();
  }
}
// bunting across the sky and lanterns along the fence: drawn by scenery with these
export function bunting(y, t, beat, W) {
  const c = V.ctx, cols = ['#ff5d8f', '#ffd166', '#7ae582', '#5ec8e8', '#c77dff'];
  c.beginPath(); for (let x = 0; x <= W; x += 10) c.lineTo(x, y + Math.sin((x / W) * Math.PI) * 22); c.lineWidth = 1.5; c.strokeStyle = OUT; c.stroke();
  for (let i = 0; i < 13; i++) {
    const x = 14 + i * 26.5, yy = y + Math.sin((x / W) * Math.PI) * 22, sw = Math.sin(t * 2.4 + i) * 0.12 + beat * 0.12;
    c.save(); c.translate(x, yy); c.rotate(sw); poly([[-7, 0], [7, 0], [0, 13]], cols[i % 5], 1.6); c.restore();
  }
}
export function lanterns(y, t, glowA, W) {
  const c = V.ctx;
  c.beginPath(); for (let x = 0; x <= W; x += 10) c.lineTo(x, y + Math.sin((x / W) * Math.PI * 3) * 4 + 6); c.lineWidth = 1.2; c.strokeStyle = OUT; c.stroke();
  for (let i = 0; i < 6; i++) {
    const x = 30 + i * 60, yy = y + Math.sin((x / W) * Math.PI * 3) * 4 + 8, cols = ['#ff7b54', '#ffd166', '#ff5d8f'];
    if (glowA > 0) glow(x, yy + 9, 34, '#ffd166', glowA * (0.75 + 0.25 * Math.sin(t * 5 + i)));
    roundRect(x - 7, yy, 14, 17, 6); c.fillStyle = glowA > 0.1 ? '#fff2b0' : cols[i % 3]; c.fill(); c.lineWidth = 2; c.strokeStyle = OUT; c.stroke();
    line(x - 7, yy + 8.5, x + 7, yy + 8.5, 1.2, cols[i % 3]);
  }
}
