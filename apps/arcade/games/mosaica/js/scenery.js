// The workshop around the board: each kiln's sky and skyline, the brick
// dome and chimney, the board's sooty back wall, the brick arch around it,
// the grate the fire burns in and the bench the tray sits on. The still parts
// are drawn once per kiln, stage height and scale into an offscreen canvas;
// the fire's glow, the coals and the chimney smoke are drawn live.
import { V, OUT, ell, line, poly, hash, mix, glow, hexA, roundRect, star4 } from './gfx.js';
import { W, FRAME_H, COLS, ROWS, CELL, BX, BY, GRATE_Y, TRAY_Y, KILN } from './data.js';

let bg = null, built = '';
function offscreen(w, h, k) { const cv = document.createElement('canvas'); cv.width = Math.ceil(w * k); cv.height = Math.ceil(h * k); const c = cv.getContext('2d'); c.scale(k, k); return { cv, c }; }

function bricks(c, x, y, w, h, col, col2, bw, bh) {
  c.save(); c.beginPath(); c.rect(x, y, w, h); c.clip();
  c.fillStyle = col2; c.fillRect(x, y, w, h);
  for (let row = 0; row * bh < h + bh; row++) {
    const off = row % 2 ? bw / 2 : 0;
    for (let bx = -bw; bx < w + bw; bx += bw) {
      const px = x + bx + off, py = y + row * bh, v = hash(px * 0.37 + py * 1.3);
      c.fillStyle = mix(col, col2, v * 0.45); c.fillRect(px + 1, py + 1, bw - 2, bh - 2);
      if (v > 0.8) { c.fillStyle = hexA('#000000', 0.12); c.fillRect(px + 1, py + bh - 3, bw - 2, 2); }
    }
  }
  c.restore();
}

export function build(k, kilnId, H) {
  const key = `${k.toFixed(3)}|${kilnId}|${H}`;
  if (built === key) return; built = key;
  const K = KILN[kilnId] || KILN.terracotta, oy = H - FRAME_H;
  const save = V.ctx; bg = offscreen(W, H, k); V.ctx = bg.c; const c = V.ctx;
  // sky
  const sky = c.createLinearGradient(0, 0, 0, Math.max(120, oy + 120));
  sky.addColorStop(0, K.sky[0]); sky.addColorStop(1, K.sky[1]);
  c.fillStyle = sky; c.fillRect(0, 0, W, H);
  // the skyline behind the kiln, per kiln
  const base = oy + 70;
  if (K.id === 'terracotta') { for (let i = 0; i < 8; i++) { const x = i * 52 - 10, h = 30 + hash(i) * 26, w = 50; c.fillStyle = mix('#e8a070', '#c87a50', hash(i + 3)); c.fillRect(x, base - h, w, h + 40); poly([[x - 4, base - h], [x + w / 2, base - h - 16], [x + w + 4, base - h]], '#c4502a', 2); c.fillStyle = hexA('#5a2a1a', 0.5); c.fillRect(x + 12, base - h + 12, 8, 10); } }
  else if (K.id === 'harbour') { c.fillStyle = '#2a7ac0'; c.fillRect(0, base - 26, W, 60); for (let i = 0; i < 20; i++) line(hash(i) * W, base - 20 + hash(i + 9) * 20, hash(i) * W + 12, base - 20 + hash(i + 9) * 20, 2, hexA('#ffffff', 0.5)); poly([[250, base - 26], [270, base - 70], [272, base - 26]], '#fff7e8', 2); line(270, base - 70, 270, base - 22, 2); poly([[40, base - 30], [100, base - 30], [92, base - 20], [48, base - 20]], '#d2552a', 2); }
  else if (K.id === 'grove') { for (let i = 0; i < 3; i++) { c.beginPath(); c.ellipse(60 + i * 130, base, 120, 50 - i * 8, 0, Math.PI, 0); c.fillStyle = mix('#8ab85a', '#5a8a3a', i / 2); c.fill(); } for (let i = 0; i < 9; i++) { const x = 18 + i * 40 + hash(i) * 10, y = base - 22 - hash(i + 2) * 14; line(x, y, x, y + 18, 3, '#6a4a2a'); ell(x, y - 6, 13, 9, '#7a9a4a', 2); ell(x - 4, y - 8, 3, 2, '#3a3a2a'); } }
  else if (K.id === 'ember') { poly([[0, base], [80, base - 70], [130, base - 50], [200, base - 90], [260, base - 40], [W, base - 60], [W, base + 40], [0, base + 40]], '#2a1420', 2); glow(200, base - 90, 60, '#ff5a1a', 0.5); }
  else { for (let i = 0; i < 40; i++) star4(hash(i * 3) * W, hash(i * 7) * (oy + 60), 1.5 + hash(i) * 2, hexA('#ffffff', 0.5 + hash(i + 1) * 0.5), 0); ell(300, 40, 22, 22, '#fff3c0', 2); ell(310, 34, 18, 18, K.sky[0]); poly([[0, base], [120, base - 30], [240, base - 20], [W, base - 40], [W, base + 40], [0, base + 40]], '#2a3060', 2); }
  // the kiln: a brick dome over the board, and the chimney
  const top = oy + BY, dcx = W / 2, dcy = top + 70, drx = 178, dry = Math.max(70, dcy - 24);
  c.save(); c.beginPath(); c.ellipse(dcx, dcy, drx, dry, 0, Math.PI, 0); c.lineTo(W, H); c.lineTo(0, H); c.closePath(); c.clip();
  bricks(c, 0, 0, W, H, K.brick, K.brick2, 24, 12);
  c.restore();
  c.beginPath(); c.ellipse(dcx, dcy, drx, dry, 0, Math.PI, 0); c.lineWidth = 4; c.strokeStyle = OUT; c.stroke();
  // chimney through the dome
  const chx = W - 74, chTop = Math.max(-10, dcy - dry - 60);
  if (dcy - dry > 20) { bricks(c, chx, chTop, 34, dcy - dry - chTop + 20, K.brick2, mix(K.brick2, '#000000', 0.2), 17, 9); c.strokeStyle = OUT; c.lineWidth = 3; c.strokeRect(chx, chTop, 34, dcy - dry - chTop + 12); c.fillStyle = mix(K.brick2, '#000000', 0.35); c.fillRect(chx - 4, chTop, 42, 8); c.strokeRect(chx - 4, chTop, 42, 8); }
  // the board's back wall: soot, with a faint grout grid
  const bw = COLS * CELL, bh = ROWS * CELL, by = oy + BY;
  roundRect(BX - 14, by - 14, bw + 28, bh + 26, 14); c.fillStyle = mix(K.brick2, '#000000', 0.35); c.fill(); c.lineWidth = 4; c.strokeStyle = OUT; c.stroke();
  // the arch's voussoirs over the board
  for (let i = 0; i <= 12; i++) { const x = BX - 12 + i * (bw + 24) / 12; roundRect(x - 1, by - 14, (bw + 24) / 12 - 1, 10, 2); c.fillStyle = i % 2 ? K.brick : mix(K.brick, '#ffffff', 0.12); c.fill(); c.lineWidth = 1.5; c.strokeStyle = OUT; c.stroke(); }
  roundRect(BX - 3, by - 3, bw + 6, bh + 6, 6); c.fillStyle = '#1e120e'; c.fill();
  const wall = c.createLinearGradient(0, by, 0, by + bh); wall.addColorStop(0, '#24140f'); wall.addColorStop(1, '#3a1c10');
  c.fillStyle = wall; c.fillRect(BX, by, bw, bh);
  c.strokeStyle = hexA('#000000', 0.35); c.lineWidth = 1;
  for (let i = 1; i < COLS; i++) { c.beginPath(); c.moveTo(BX + i * CELL, by); c.lineTo(BX + i * CELL, by + bh); c.stroke(); }
  for (let i = 1; i < ROWS; i++) { c.beginPath(); c.moveTo(BX, by + i * CELL); c.lineTo(BX + bw, by + i * CELL); c.stroke(); }
  c.strokeStyle = hexA('#ffffff', 0.035);
  for (let i = 1; i < COLS; i++) { c.beginPath(); c.moveTo(BX + i * CELL + 1, by); c.lineTo(BX + i * CELL + 1, by + bh); c.stroke(); }
  // the grate strip
  const gy = oy + GRATE_Y;
  roundRect(BX - 14, gy - 4, bw + 28, 30, 6); c.fillStyle = '#2a1c18'; c.fill(); c.lineWidth = 3; c.strokeStyle = OUT; c.stroke();
  // the bench
  const ty = oy + TRAY_Y - 6;
  roundRect(-6, ty, W + 12, H - ty + 10, 10); c.fillStyle = '#a8743f'; c.fill(); c.lineWidth = 4; c.strokeStyle = OUT; c.stroke();
  c.strokeStyle = hexA('#5a3418', 0.35); c.lineWidth = 1.2;
  for (let i = 0; i < 6; i++) { const yy = ty + 10 + i * 13; c.beginPath(); c.moveTo(0, yy); for (let x = 0; x <= W; x += 30) c.lineTo(x, yy + Math.sin(x * 0.05 + i) * 1.5); c.stroke(); }
  // corner bolts on the arch
  [[BX - 8, by + bh + 2], [BX + bw + 8, by + bh + 2]].forEach(([x, y]) => ell(x, y, 3.5, 3.5, '#5a4a40', 1.5));
  V.ctx = save;
}

export function drawBackdrop() { if (bg) V.ctx.drawImage(bg.cv, 0, 0, W, V.H); }

// the fire's light on the back wall: stronger with heat, throbbing on the beat
export function drawFireGlow(K, heat, beat, danger) {
  const c = V.ctx, by = V.oy + BY, bw = COLS * CELL, bh = ROWS * CELL;
  c.save(); c.beginPath(); c.rect(BX, by, bw, bh); c.clip();
  const a = 0.22 + heat * 0.08 + beat * 0.06, g = c.createLinearGradient(0, by + bh, 0, by + bh * 0.2);
  g.addColorStop(0, hexA(K.fire, Math.min(0.75, a))); g.addColorStop(1, hexA(K.fire, 0));
  c.fillStyle = g; c.fillRect(BX, by, bw, bh);
  if (danger > 0) { const d = c.createLinearGradient(0, by, 0, by + CELL * 3); d.addColorStop(0, hexA('#ff3a2a', danger * (0.35 + beat * 0.15))); d.addColorStop(1, hexA('#ff3a2a', 0)); c.fillStyle = d; c.fillRect(BX, by, bw, CELL * 3); }
  c.restore();
}
// the coals and flames in the grate
export function drawGrate(K, heat, t, flare) {
  const c = V.ctx, gy = V.oy + GRATE_Y, bw = COLS * CELL;
  c.save(); roundRect(BX - 11, gy - 1, bw + 22, 24, 4); c.clip();
  c.fillStyle = '#1a0e0a'; c.fillRect(BX - 11, gy - 1, bw + 22, 24);
  const n = 18;
  for (let i = 0; i < n; i++) {
    const x = BX - 6 + i * (bw + 12) / (n - 1), f = 0.5 + 0.5 * Math.sin(t * (3 + hash(i) * 3) + i * 1.7);
    const h = 6 + heat * 2.5 + f * 6 + flare * 10;
    ell(x, gy + 20, 9, h, hexA(K.fire, 0.55 + f * 0.25));
    ell(x, gy + 22, 5, h * 0.55, hexA('#fff0a0', 0.5 + f * 0.3));
  }
  c.restore();
  // iron bars
  for (let i = 0; i <= 8; i++) { const x = BX - 8 + i * (bw + 16) / 8; line(x, gy, x, gy + 22, 3, '#3a2e2a'); }
  line(BX - 11, gy + 22, BX + bw + 11, gy + 22, 3, '#3a2e2a');
}
// smoke from the chimney
export function drawSmoke(t, heat) {
  if (V.reduced) return;
  const c = V.ctx, oy = V.oy, dcy = oy + BY + 70, dry = Math.max(70, dcy - 24), chTop = Math.max(-10, dcy - dry - 60);
  if (dcy - dry <= 20) return;
  for (let i = 0; i < 6; i++) {
    const k = ((t * (0.25 + heat * 0.05) + i / 6) % 1), x = W - 57 + Math.sin(k * 5 + i) * 10 + k * 30, y = chTop - k * 90;
    c.globalAlpha = (1 - k) * 0.4; ell(x, y, 8 + k * 18, 7 + k * 14, '#d8d0c8'); c.globalAlpha = 1;
  }
}
