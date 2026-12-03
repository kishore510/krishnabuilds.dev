// Drawing the hazards, pickups and the finish line. Each hazard is drawn to
// sit inside (or just around) the hit shape reef.js uses, so what you see is
// what hurts. Animation comes from the run clock and the music's pulse.
import { V, OUT, ell, line, label, hexA, mix, roundRect, pearl, hash } from './gfx.js';
import { TOP, G, HAZ, POWERS, ZONES } from './data.js';
import { jellyY, eelState, pufferR } from './reef.js';

export function drawEnt(e, x, z, t, pulse, run) {
  const c = V.ctx;
  // smashed by a surge: tumble away and fade
  let gone = 0;
  if (e.smashed) { gone = run.t - e.smashT; if (gone > 0.8) return; c.save(); c.globalAlpha = 1 - gone / 0.8; c.translate(gone * 260, -gone * 120); }
  switch (e.t) {
    case 'gate': drawGate(e, x, z, t, pulse); break;
    case 'urchin': drawUrchin(x, e.y, e.r, t + e.v * 9, pulse, e); break;
    case 'jelly': drawJelly(e, x, jellyY(e, t), t, z, pulse); break;
    case 'puffer': drawPuffer(e, x, pufferR(e, t), t, run); break;
    case 'eel': drawEel(e, x, t, z); break;
    case 'current': drawCurrent(e, x, t, z); break;
    case 'power': if (!e.got) powerOrb(e.p, x, e.y + Math.sin(t * 3) * 4, pulse); break;
    case 'heart': if (!e.got) { const yy = e.y + Math.sin(t * 3) * 4; ell(x, yy, 20 + pulse * 3, 20 + pulse * 3, hexA('#ff4d6d', 0.25)); heart(x, yy, 12, '#ff4d6d'); } break;
  }
  if (e.smashed) c.restore();
}

// ---------- reef gates ----------
function drawGate(e, x, z, t, pulse) {
  const c = V.ctx, w = e.w, top = e.gy - e.gap / 2, bot = e.gy + e.gap / 2;
  const col = z.gateCol, dark = mix(col, '#000000', 0.25), light = mix(col, '#ffffff', 0.25);
  const flash = e.hitT != null && t - e.hitT < 0.25;
  for (const [y0, y1, cap] of [[-20, top, top], [bot, G + 30, bot]]) {
    const isTop = cap === top;
    roundRect(x, y0, w, y1 - y0, 8); c.fillStyle = flash ? '#ffffff' : col; c.fill();
    c.save(); c.clip();
    if (z.gate === 'rock') { c.fillStyle = dark; for (let k = 0; k < 8; k++) { const yy = (isTop ? y1 : y0) + (isTop ? -1 : 1) * (14 + k * 26); c.fillRect(x, yy, w, 4); } ell(x + w * 0.3, (isTop ? y1 - 40 : y0 + 50), 8, 5, light); }
    else if (z.gate === 'kelp') { c.fillStyle = dark; for (let k = 0; k < 10; k++) ell(x + hash(k + e.x) * w, (isTop ? y1 : y0) + (isTop ? -1 : 1) * (20 + k * 24), 9, 7, dark); }
    else if (z.gate === 'coral') { for (let k = 0; k < 12; k++) { const yy = (isTop ? y1 : y0) + (isTop ? -1 : 1) * (12 + k * 18), xx = x + 10 + hash(k * 3 + e.x) * (w - 20); ell(xx, yy, 7 + pulse * 1.5, 7 + pulse * 1.5, k % 2 ? '#ffd166' : mix(col, '#ffffff', 0.45)); ell(xx, yy, 2.5, 2.5, dark); } }
    else if (z.gate === 'hull') { c.fillStyle = dark; for (let k = 1; k < 4; k++) c.fillRect(x + (k * w) / 4 - 1, y0, 3, y1 - y0); for (let k = 0; k < 10; k++) { const yy = (isTop ? y1 : y0) + (isTop ? -1 : 1) * (18 + k * 30); ell(x + 8, yy, 2.5, 2.5, '#e0b07a'); ell(x + w - 8, yy, 2.5, 2.5, '#e0b07a'); } c.fillStyle = hexA('#7a3a1a', 0.5); ell(x + w * 0.6, (isTop ? y1 - 60 : y0 + 70), 14, 22, c.fillStyle); }
    else if (z.gate === 'crystal') { c.fillStyle = hexA(z.accent, 0.25 + pulse * 0.15); c.beginPath(); c.moveTo(x + w * 0.3, y0); c.lineTo(x + w * 0.5, y1); c.lineTo(x + w * 0.4, y1); c.lineTo(x + w * 0.2, y0); c.fill(); c.fillStyle = hexA('#ffffff', 0.18); c.fillRect(x + 6, y0, 6, y1 - y0); }
    c.restore();
    roundRect(x, y0, w, y1 - y0, 8); c.lineWidth = 3; c.strokeStyle = OUT; c.stroke();
    // the lip at the gap: a little wider than the column, so the edge reads clearly
    const ly = isTop ? cap - 12 : cap;
    roundRect(x - 4, ly, w + 8, 12, 6); c.fillStyle = flash ? '#ffffff' : z.gate === 'crystal' ? mix(z.accent, col, 0.3) : light; c.fill(); c.lineWidth = 3; c.strokeStyle = OUT; c.stroke();
    // zone dressing on the lip
    const ey = isTop ? cap + 2 : cap - 2, dir = isTop ? 1 : -1;
    if (z.gate === 'kelp') for (let k = 0; k < 3; k++) { const kx = x + 12 + k * 20, sw = Math.sin(t * 2 + k + e.x) * 6; c.beginPath(); c.moveTo(kx, ey); c.quadraticCurveTo(kx + sw, ey + dir * 12, kx + sw * 0.5, ey + dir * 22); c.lineWidth = 5; c.strokeStyle = OUT; c.stroke(); c.lineWidth = 3; c.strokeStyle = z.plant; c.stroke(); }
    else if (z.gate === 'rock' && !isTop) for (let k = 0; k < 3; k++) { const kx = x + 14 + k * 18, sw = Math.sin(t * 2 + k) * 3; c.beginPath(); c.moveTo(kx, cap); c.quadraticCurveTo(kx + sw, cap - 10, kx + sw * 1.4, cap - 16); c.lineWidth = 3; c.strokeStyle = z.plant; c.stroke(); }
    else if (z.gate === 'crystal') { line(x - 2, ey, x + w + 2, ey, 2.5, hexA(z.accent, 0.5 + pulse * 0.4)); }
  }
}

// ---------- urchin: a spiky ball with a sleepy face ----------
export function drawUrchin(x, y, r, t, pulse, e) {
  const c = V.ctx, n = 16, flash = e && e.hitT != null && t - e.hitT < 0.25;
  c.save(); c.translate(x, y); c.rotate(Math.sin(t * 0.7) * 0.15);
  c.lineCap = 'round';
  for (let i = 0; i < n; i++) {
    const a = (i / n) * Math.PI * 2, wig = Math.sin(t * 3 + i) * 0.06, len = r + 9 + (i % 2) * 4 + pulse * 2;
    const ax = Math.cos(a + wig), ay = Math.sin(a + wig);
    c.beginPath(); c.moveTo(ax * r * 0.7, ay * r * 0.7); c.lineTo(ax * len, ay * len);
    c.lineWidth = 5; c.strokeStyle = OUT; c.stroke(); c.lineWidth = 2.6; c.strokeStyle = i % 2 ? '#c77dff' : '#7b2d8b'; c.stroke();
  }
  ell(0, 0, r, r, flash ? '#ffffff' : '#5a1f6b', 2.8);
  ell(-r * 0.3, -r * 0.35, r * 0.35, r * 0.22, hexA('#ffffff', 0.25));
  // face: half-closed eyes, looking at you
  line(-7, -1, -3, -1, 2.4, '#ffd6f0'); line(3, -1, 7, -1, 2.4, '#ffd6f0');
  c.restore();
}

// ---------- jellyfish ----------
function drawJelly(e, x, y, t, z, pulse) {
  const c = V.ctx, J = HAZ.jelly, glow = z.dark;
  const vy = Math.cos((Math.PI * 2 * t) / e.period + e.ph); // up/down phase: squeeze the bell as it pushes
  const sq = 1 + vy * 0.1, body = glow ? '#7af0ff' : e.v > 0.5 ? '#ff8fd0' : '#c39bff';
  if (glow) ell(x, y + 6, 40 + pulse * 6, 44 + pulse * 6, hexA(body, 0.12));
  // tentacles
  c.lineCap = 'round';
  for (let k = 0; k < 4; k++) {
    const tx = x - 9 + k * 6;
    c.beginPath(); c.moveTo(tx, y + 4);
    for (let s = 1; s <= 4; s++) c.lineTo(tx + Math.sin(t * 4 + k + s) * 3.5, y + 4 + s * ((J.tail + 6) / 4));
    c.lineWidth = 4.5; c.strokeStyle = OUT; c.stroke(); c.lineWidth = 2.2; c.strokeStyle = mix(body, '#ffffff', 0.3); c.stroke();
  }
  // bell
  c.save(); c.translate(x, y); c.scale(1 / sq, sq);
  c.beginPath(); c.moveTo(-J.r - 2, 4); c.bezierCurveTo(-J.r - 2, -J.r * 1.5, J.r + 2, -J.r * 1.5, J.r + 2, 4);
  for (let k = 0; k < 4; k++) c.quadraticCurveTo(J.r + 2 - (k + 0.5) * (J.r + 2) / 2, 9, J.r + 2 - (k + 1) * (J.r + 2) / 2, 4);
  c.closePath(); c.fillStyle = hexA(body, 0.85); c.fill(); c.lineWidth = 2.6; c.strokeStyle = OUT; c.stroke();
  ell(-5, -8, 5, 3, hexA('#ffffff', 0.6));
  ell(-5, -1, 1.8, 2.4, OUT); ell(5, -1, 1.8, 2.4, OUT);
  c.restore();
}

// ---------- puffer ----------
function drawPuffer(e, x, r, t, run) {
  const c = V.ctx, P = HAZ.puffer, k = (r - P.r0) / (P.r1 - P.r0);
  const since = e.trigT != null ? run.t - e.trigT : -1;
  const wob = since >= 0 && since < P.wobble ? Math.sin(since * 70) * 3 : 0;
  const flash = e.hitT != null && run.t - e.hitT < 0.25;
  c.save(); c.translate(x + wob, e.y);
  // spikes when puffed
  if (k > 0.2) { c.lineCap = 'round'; for (let i = 0; i < 14; i++) { const a = (i / 14) * Math.PI * 2; c.beginPath(); c.moveTo(Math.cos(a) * r * 0.85, Math.sin(a) * r * 0.85); c.lineTo(Math.cos(a) * (r + 6 * k), Math.sin(a) * (r + 6 * k)); c.lineWidth = 4; c.strokeStyle = OUT; c.stroke(); c.lineWidth = 2; c.strokeStyle = '#fff3b0'; c.stroke(); } }
  // tail and fins (facing left, toward you)
  const tw = Math.sin(t * 9 + e.v * 5) * 0.3;
  c.save(); c.translate(r * 0.9, 0); c.rotate(tw); c.beginPath(); c.moveTo(0, 0); c.lineTo(12, -9); c.lineTo(12, 9); c.closePath(); c.fillStyle = '#ffb703'; c.fill(); c.lineWidth = 2.2; c.strokeStyle = OUT; c.stroke(); c.restore();
  ell(0, 0, r, r * (1 - 0.15 * (1 - k)), flash ? '#ffffff' : '#ffd166', 2.8);
  c.save(); c.beginPath(); c.ellipse(0, 0, r, r * (1 - 0.15 * (1 - k)), 0, 0, Math.PI * 2); c.clip(); ell(0, r * 0.6, r, r * 0.6, '#fff3d6'); c.restore();
  c.beginPath(); c.ellipse(0, 0, r, r * (1 - 0.15 * (1 - k)), 0, 0, Math.PI * 2); c.lineWidth = 2.8; c.strokeStyle = OUT; c.stroke();
  for (const [sx, sy] of [[0.2, -0.45], [0.45, -0.1], [-0.05, -0.15], [0.3, 0.2]]) ell(sx * r, sy * r, 2 + k * 1.5, 2 + k * 1.5, '#d98a1f');
  // face: worried until it pops, then cross
  const ex = -r * 0.45, ey = -r * 0.25, er = 4 + k * 2;
  ell(ex, ey, er, er, '#ffffff', 2); ell(ex - 1, ey + (k > 0.5 ? 0 : 1), er * 0.5, er * 0.5, OUT);
  if (k > 0.5) line(ex - er, ey - er - 2, ex + er, ey - er + 2, 2.4);
  c.beginPath(); c.ellipse(-r * 0.85, r * 0.1, 3, 2 + k * 2, 0, 0, Math.PI * 2); c.fillStyle = '#7a1f3d'; c.fill(); c.lineWidth = 1.8; c.strokeStyle = OUT; c.stroke();
  c.restore();
  if (since >= 0 && since < P.wobble + P.swell) label('!', x, e.y - r - 16, 22, '#ff4d6d');
}

// ---------- eel: lives in a rock, lunges on a cycle ----------
function drawEel(e, x, t, z) {
  const c = V.ctx, L = HAZ.eel, top = e.side === 'top', dir = top ? 1 : -1;
  const st = eelState(e, t), mouthY = top ? TOP + 30 : G - 30;
  const rockCol = z.dark ? '#3a3470' : mix(z.gateCol, '#555555', 0.4);
  // body
  if (st.f > 0.02) {
    const tipY = mouthY + dir * e.reach * st.f, len = Math.abs(tipY - mouthY), body = z.dark ? '#5fd3a8' : '#7fb83a';
    c.lineCap = 'round'; c.beginPath(); c.moveTo(x, mouthY - dir * 10);
    for (let s = 1; s <= 8; s++) { const k = s / 8; c.lineTo(x + Math.sin(t * 10 + k * 5) * 6 * k * (1 - k) * 2, mouthY + dir * len * k); }
    c.lineWidth = L.r * 2 + 4; c.strokeStyle = OUT; c.stroke(); c.lineWidth = L.r * 2 - 1; c.strokeStyle = body; c.stroke();
    c.lineWidth = 3; c.strokeStyle = mix(body, '#ffffff', 0.35); c.stroke();
    // head with an open jaw at full stretch
    c.save(); c.translate(x, tipY); if (!top) c.scale(1, -1);
    const open = st.f > 0.8 ? 0.6 : 0.2;
    ell(0, 0, L.r + 3, L.r + 6, body, 2.6);
    c.beginPath(); c.moveTo(-8, 8); c.lineTo(0, 8 + 10 * open); c.lineTo(8, 8); c.closePath(); c.fillStyle = '#7a1f3d'; c.fill(); c.lineWidth = 2; c.strokeStyle = OUT; c.stroke();
    for (const sx of [-1, 1]) for (let k = 0; k < 2; k++) { c.beginPath(); c.moveTo(sx * (2 + k * 3), 8); c.lineTo(sx * (3 + k * 3), 11); c.lineTo(sx * (4 + k * 3), 8); c.fillStyle = '#ffffff'; c.fill(); }
    ell(-5, -2, 3.2, 3.6, '#fff3b0', 1.6); ell(5, -2, 3.2, 3.6, '#fff3b0', 1.6); ell(-5, -1, 1.4, 2, OUT); ell(5, -1, 1.4, 2, OUT);
    c.restore();
  }
  // the rock it lives in, with a dark hole
  const ry0 = top ? -10 : G - 30, ry1 = top ? TOP + 30 : G + 30;
  c.beginPath(); c.moveTo(x - 30, ry0); c.lineTo(x - 30, top ? ry1 - 8 : ry0 + 8); c.quadraticCurveTo(x - 30, top ? ry1 : ry0, x - 18, top ? ry1 : ry0); c.lineTo(x + 18, top ? ry1 : ry0); c.quadraticCurveTo(x + 30, top ? ry1 : ry0, x + 30, top ? ry1 - 8 : ry0 + 8); c.lineTo(x + 30, top ? ry0 : ry1); c.lineTo(x - 30, top ? ry0 : ry1); c.closePath();
  c.fillStyle = rockCol; c.fill(); c.lineWidth = 3; c.strokeStyle = OUT; c.stroke();
  ell(x - 14, top ? TOP + 6 : G + 4, 6, 4, mix(rockCol, '#ffffff', 0.2));
  ell(x, mouthY - dir * 2, 13, 7, '#120a1a', 2);
  // the warning: eyes glowing in the dark, and a "!"
  if (st.warn) {
    const g = 0.5 + 0.5 * Math.sin(t * 30);
    ell(x - 5, mouthY - dir * 2, 2.6, 2.6, hexA('#ff4d6d', 0.6 + g * 0.4)); ell(x + 5, mouthY - dir * 2, 2.6, 2.6, hexA('#ff4d6d', 0.6 + g * 0.4));
    label('!', x, mouthY + dir * 26, 24, g > 0.5 ? '#ff4d6d' : '#fff3b0');
  } else if (st.f <= 0.02) { ell(x - 5, mouthY - dir * 2, 1.6, 1.6, hexA('#fff3b0', 0.5)); ell(x + 5, mouthY - dir * 2, 1.6, 1.6, hexA('#fff3b0', 0.5)); }
}

// ---------- current: a column of moving water ----------
function drawCurrent(e, x, t, z) {
  const c = V.ctx, up = e.dir < 0, col = up ? '#bff7ff' : '#1b2a6b';
  const g = c.createLinearGradient(x, 0, x + e.w, 0);
  g.addColorStop(0, hexA(col, 0)); g.addColorStop(0.2, hexA(col, 0.16)); g.addColorStop(0.8, hexA(col, 0.16)); g.addColorStop(1, hexA(col, 0));
  c.fillStyle = g; c.fillRect(x, TOP, e.w, G - TOP);
  // streaming chevrons and bubbles
  const speed = 140, ph = (t * speed) % 60;
  for (let row = 0; row < 7; row++) {
    const yy = up ? G - ((row * 60 + ph) % (G - TOP)) : TOP + ((row * 60 + ph) % (G - TOP));
    for (let k = 0; k < 3; k++) {
      const cx = x + e.w * (0.25 + k * 0.25), a = 0.35 + 0.25 * Math.sin(t * 3 + row + k);
      c.beginPath(); c.moveTo(cx - 10, yy + (up ? 7 : -7)); c.lineTo(cx, yy); c.lineTo(cx + 10, yy + (up ? 7 : -7));
      c.lineWidth = 3; c.strokeStyle = hexA(up ? '#ffffff' : '#a8c0ff', a); c.lineCap = 'round'; c.stroke();
    }
  }
  if (up) for (let i = 0; i < 8; i++) { const bx = x + hash(i + e.x) * e.w, by = G - ((t * (90 + hash(i) * 60) + hash(i + 2) * 400) % (G - TOP)); ell(bx, by, 3, 3, null); c.lineWidth = 1.5; c.strokeStyle = hexA('#ffffff', 0.7); c.stroke(); }
}

// ---------- pickups ----------
export function heart(x, y, s, col) {
  const c = V.ctx; c.beginPath();
  c.moveTo(x, y + s * 0.8); c.bezierCurveTo(x - s * 1.4, y - s * 0.1, x - s * 0.6, y - s * 1.1, x, y - s * 0.4);
  c.bezierCurveTo(x + s * 0.6, y - s * 1.1, x + s * 1.4, y - s * 0.1, x, y + s * 0.8);
  c.fillStyle = col; c.fill(); c.lineWidth = 2.5; c.strokeStyle = OUT; c.stroke();
}
export function powerIcon(p, x, y, s) {
  const c = V.ctx;
  if (p === 'magnet') { // a spiral shell
    c.save(); c.translate(x, y); c.scale(s, s);
    c.beginPath(); c.moveTo(-9, 6); c.quadraticCurveTo(-11, -9, 2, -9); c.quadraticCurveTo(11, -8, 9, 2); c.quadraticCurveTo(7, 9, -9, 6); c.closePath();
    c.fillStyle = POWERS.magnet.color; c.fill(); c.lineWidth = 2; c.strokeStyle = OUT; c.stroke();
    c.beginPath(); c.arc(1, -1, 5, 0, Math.PI * 1.6); c.stroke(); c.beginPath(); c.arc(1, -1, 2, 0, Math.PI * 1.6); c.stroke();
    c.restore();
  } else if (p === 'shield') { ell(x, y, 10 * s, 10 * s, hexA(POWERS.shield.color, 0.5), 2); ell(x - 3 * s, y - 3 * s, 3 * s, 2 * s, '#ffffff'); }
  else { c.beginPath(); c.moveTo(x + 2 * s, y - 11 * s); c.lineTo(x - 7 * s, y + 2 * s); c.lineTo(x, y + 2 * s); c.lineTo(x - 3 * s, y + 11 * s); c.lineTo(x + 7 * s, y - 2 * s); c.lineTo(x, y - 2 * s); c.closePath(); c.fillStyle = POWERS.surge.color; c.fill(); c.lineWidth = 2; c.strokeStyle = OUT; c.stroke(); }
}
function powerOrb(p, x, y, pulse) {
  const col = POWERS[p].color;
  ell(x, y, 24 + pulse * 3, 24 + pulse * 3, hexA(col, 0.22));
  ell(x, y, 17, 17, hexA('#ffffff', 0.85), 3);
  ell(x - 6, y - 7, 4, 2.5, '#ffffff');
  powerIcon(p, x, y, 1);
}
export function drawPearls(list, cam, t, pulse) {
  for (const p of list) {
    if (p.got) continue;
    const x = p.x - cam; if (x < -20 || x > V.W + 20) continue;
    const bob = Math.sin(t * 3 + p.x * 0.05) * 2;
    if (p.v > 1) { ell(x, p.y + bob, 18 + pulse * 4, 18 + pulse * 4, hexA('#ffd23f', 0.28)); pearl(x, p.y + bob, 10, true, 0.5 + 0.5 * Math.sin(t * 4 + p.x)); }
    else pearl(x, p.y + bob, 6.5 + pulse * 0.6, false);
  }
}

// ---------- the finish: a line of glowing buoys from the surface to the sand ----------
export function drawFinish(x, t, pulse, z) {
  if (x < -100 || x > V.W + 100) return;
  const c = V.ctx;
  c.setLineDash([10, 8]); line(x, TOP - 6, x, G, 4, hexA('#ffffff', 0.7)); c.setLineDash([]);
  const C = ['#ff4d6d', '#ffd23f', '#3ddc97', '#4cc9f0', '#c77dff'];
  for (let i = 0; i < 7; i++) { const y = TOP + 18 + i * ((G - TOP - 36) / 6), s = 10 + (i % 2 ? pulse * 3 : 0); ell(x + Math.sin(t * 2 + i) * 3, y, s + 8, s + 8, hexA(C[i % 5], 0.25)); ell(x + Math.sin(t * 2 + i) * 3, y, s, s, C[i % 5], 2.5); ell(x + Math.sin(t * 2 + i) * 3 - 3, y - 3, 3, 2, '#ffffff'); }
  label('FINISH', x, G + 26 + pulse * 2, 18, '#fff7e8');
}
export { ZONES };
