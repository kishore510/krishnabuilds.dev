// Each home table and its hall, rendered once per table and screen size into
// an offscreen canvas and blitted every frame: the room behind the rival, the
// floor under you, the felt with its air holes and markings, the rails, the
// goal slots and the bollards. Lights that blink and the turntable are drawn
// live on top.
import { V, OUT, ell, line, roundRect, mix, hexA, hash } from './gfx.js';
import { W, TW, TH, RAIL, TABLE_X, GOAL, BUMPERS, TURN, TABLES } from './data.js';

const cache = { key: '', cv: null };
// L: { top (rail top y), zone, foot }
export function drawHall(id, L) {
  const k = V.k || 1, key = `${id}|${V.H}|${k}|${L.top}`;
  if (cache.key !== key) {
    const cv = document.createElement('canvas');
    cv.width = Math.round(W * k); cv.height = Math.round(V.H * k);
    const prev = V.ctx; V.ctx = cv.getContext('2d'); V.ctx.scale(k, k);
    paintHall(TABLES[id], id, L);
    V.ctx = prev; cache.key = key; cache.cv = cv;
  }
  V.ctx.drawImage(cache.cv, 0, 0, W, V.H);
}

function paintHall(T, id, L) {
  const c = V.ctx, H = V.H;
  const g = c.createLinearGradient(0, 0, 0, H);
  g.addColorStop(0, T.sky[0]); g.addColorStop(0.5, T.sky[1]); g.addColorStop(1, T.floor);
  c.fillStyle = g; c.fillRect(0, 0, W, H);
  const zt = 50, zb = L.top; // the room behind the rival
  if (id === 'pier') {
    // the sea at night and a string of bulbs
    c.fillStyle = '#2a1d63'; c.fillRect(0, zb - 40, W, 40);
    for (let i = 0; i < 26; i++) { c.fillStyle = hexA('#9fd8ff', 0.25 + hash(i) * 0.3); c.fillRect(hash(i * 3) * W, zb - 36 + hash(i * 7) * 30, 10 + hash(i * 5) * 20, 1.5); }
    ell(300, zt + 26, 14, 14, '#fff3c4'); ell(305, zt + 22, 12, 12, T.sky[0]);
  } else if (id === 'dock') {
    // corrugated walls, crates
    for (let x = 0; x < W; x += 10) { c.fillStyle = x % 20 ? '#4a3424' : '#3e2b1d'; c.fillRect(x, zt, 10, zb - zt); }
    for (const [x, w, h] of [[8, 46, 40], [300, 50, 52], [262, 34, 28]]) { roundRect(x, zb - h - 2, w, h, 3); c.fillStyle = '#9a6a3a'; c.fill(); c.lineWidth = 2.5; c.strokeStyle = OUT; c.stroke(); line(x + 4, zb - h + 2, x + w - 4, zb - 6, 2, OUT); }
  } else if (id === 'glass') {
    for (let x = 0; x < W; x += 45) { c.fillStyle = hexA('#bff7e6', 0.07); c.fillRect(x + 2, zt, 41, zb - zt); line(x, zt, x, zb, 3, '#20453b'); }
    for (let i = 0; i < 9; i++) { const x = 10 + i * 42, h = 26 + hash(i) * 40; c.fillStyle = i % 2 ? '#2e8b57' : '#3fbf7f'; c.beginPath(); c.ellipse(x, zb - h * 0.5, 14, h * 0.6, (hash(i * 3) - 0.5) * 0.6, 0, Math.PI * 2); c.fill(); c.lineWidth = 2; c.strokeStyle = OUT; c.stroke(); }
  } else if (id === 'tent') {
    for (let x = -20, i = 0; x < W + 40; x += 36, i++) { c.beginPath(); c.moveTo(W / 2, zt - 30); c.lineTo(x, zb); c.lineTo(x + 36, zb); c.closePath(); c.fillStyle = i % 2 ? '#7a1f4a' : '#f3d1dc'; c.globalAlpha = i % 2 ? 1 : 0.22; c.fill(); c.globalAlpha = 1; }
  } else if (id === 'loft') {
    for (let i = 0; i < 40; i++) { c.fillStyle = hexA('#ffffff', 0.3 + hash(i) * 0.6); c.fillRect(hash(i * 3) * W, zt + hash(i * 7) * (zb - zt), 1.6, 1.6); }
    // a round window and the lamp's beam
    ell(60, zt + 40, 26, 26, '#0b1030', 4); c.save(); c.beginPath(); c.arc(60, zt + 40, 24, 0, Math.PI * 2); c.clip(); for (let i = 0; i < 8; i++) { c.fillStyle = '#ffffff'; c.fillRect(40 + hash(i) * 40, zt + 20 + hash(i * 9) * 40, 1.5, 1.5); } c.restore(); line(34, zt + 40, 86, zt + 40, 3, OUT); line(60, zt + 14, 60, zt + 66, 3, OUT);
  }
  // the floor under you: tiles
  const fy = L.top + TH + RAIL * 2;
  c.fillStyle = mix(T.floor, '#000000', 0.2); c.fillRect(0, fy, W, H - fy);
  for (let x = 0; x < W; x += 24) for (let y = fy; y < H; y += 24) if (((x + y) / 24) % 2 === 0) { c.fillStyle = hexA('#ffffff', 0.04); c.fillRect(x, y, 24, 24); }
  paintTable(T, id, L.top);
}

function paintTable(T, id, top) {
  const c = V.ctx, x0 = TABLE_X, y0 = top + RAIL;
  // the table's shadow and its rails
  roundRect(x0 - RAIL + 4, top + 8, TW + RAIL * 2, TH + RAIL * 2, 16); c.fillStyle = 'rgba(0,0,0,0.35)'; c.fill();
  roundRect(x0 - RAIL, top, TW + RAIL * 2, TH + RAIL * 2, 16);
  const rg = c.createLinearGradient(x0 - RAIL, 0, x0 + TW + RAIL, 0); rg.addColorStop(0, T.rail2); rg.addColorStop(0.5, T.rail); rg.addColorStop(1, T.rail2);
  c.fillStyle = rg; c.fill(); c.lineWidth = 3.5; c.strokeStyle = OUT; c.stroke();
  // the felt
  roundRect(x0, y0, TW, TH, 6);
  const fg = c.createRadialGradient(x0 + TW / 2, y0 + TH / 2, 40, x0 + TW / 2, y0 + TH / 2, TH * 0.6);
  fg.addColorStop(0, T.felt); fg.addColorStop(1, T.felt2);
  c.fillStyle = fg; c.fill(); c.lineWidth = 2.5; c.strokeStyle = OUT; c.stroke();
  c.save(); roundRect(x0, y0, TW, TH, 6); c.clip();
  if (id === 'tent') for (let x = 0; x < TW; x += 40) { c.fillStyle = 'rgba(255,255,255,0.06)'; c.fillRect(x0 + x, y0, 20, TH); }
  // air holes
  c.fillStyle = 'rgba(0,0,0,0.18)';
  for (let y = 14; y < TH; y += 16) for (let x = 12 + ((y / 16) % 2) * 8; x < TW; x += 16) c.fillRect(x0 + x - 0.8, y0 + y - 0.8, 1.6, 1.6);
  // markings
  const lc = hexA(T.lines, 0.75);
  c.strokeStyle = lc; c.lineWidth = 3;
  c.beginPath(); c.moveTo(x0, y0 + TH / 2); c.lineTo(x0 + TW, y0 + TH / 2); c.stroke();
  c.beginPath(); c.arc(x0 + TW / 2, y0 + TH / 2, 46, 0, Math.PI * 2); c.stroke();
  ell(x0 + TW / 2, y0 + TH / 2, 5, 5, lc);
  c.lineWidth = 2.5;
  c.beginPath(); c.arc(x0 + TW / 2, y0, 74, 0, Math.PI); c.stroke();
  c.beginPath(); c.arc(x0 + TW / 2, y0 + TH, 74, Math.PI, Math.PI * 2); c.stroke();
  c.setLineDash([6, 8]); c.lineWidth = 2;
  c.beginPath(); c.moveTo(x0, y0 + TH * 0.25); c.lineTo(x0 + TW, y0 + TH * 0.25); c.moveTo(x0, y0 + TH * 0.75); c.lineTo(x0 + TW, y0 + TH * 0.75); c.stroke();
  c.setLineDash([]);
  if (id === 'tent') { ell(x0 + TURN.x, y0 + TURN.y, TURN.r, TURN.r, hexA('#ffd166', 0.25), 3); }
  // a sheen across the felt
  const sg = c.createLinearGradient(x0, y0, x0 + TW, y0 + TH);
  sg.addColorStop(0, 'rgba(255,255,255,0.12)'); sg.addColorStop(0.45, 'rgba(255,255,255,0)'); sg.addColorStop(1, 'rgba(0,0,0,0.12)');
  c.fillStyle = sg; c.fillRect(x0, y0, TW, TH);
  c.restore();
  // goal slots in the rails
  for (const gy of [top, y0 + TH]) {
    roundRect(x0 + GOAL.x0, gy + 1, GOAL.w, RAIL - 2, 4); c.fillStyle = '#0c0a18'; c.fill(); c.lineWidth = 2.5; c.strokeStyle = OUT; c.stroke();
  }
  for (const gx of [GOAL.x0, GOAL.x1]) for (const gy of [y0, y0 + TH]) ell(x0 + gx, gy, 4, 4, T.rail, 2);
  // rail studs
  for (let y = 30; y < TH; y += 60) { ell(x0 - RAIL / 2, y0 + y, 2, 2, hexA('#ffffff', 0.5)); ell(x0 + TW + RAIL / 2, y0 + y, 2, 2, hexA('#ffffff', 0.5)); }
  if (id === 'glass') for (let y = 20; y < TH; y += 18) { line(x0 - RAIL + 2, y0 + y, x0 - 2, y0 + y + 8, 2, hexA('#3d2a00', 0.6)); line(x0 + TW + 2, y0 + y, x0 + TW + RAIL - 2, y0 + y + 8, 2, hexA('#3d2a00', 0.6)); }
  if (id === 'dock') for (const b of BUMPERS) { ell(x0 + b.x + 2, y0 + b.y + 3, b.r, b.r, 'rgba(0,0,0,0.3)'); ell(x0 + b.x, y0 + b.y, b.r, b.r, '#ffd23f', 3); ell(x0 + b.x, y0 + b.y - 2, b.r * 0.55, b.r * 0.55, '#2b2b2b', 2.5); }
}

// string lights along the far rail that blink with the beat
export function bulbs(T, top, beat, t) {
  for (let i = 0; i < 13; i++) {
    const x = TABLE_X - RAIL + 8 + i * ((TW + RAIL * 2 - 16) / 12), on = (i + Math.floor(t * 4)) % 3 !== 0;
    ell(x, top + RAIL / 2, 2.6 + (on ? beat * 1.2 : 0), 2.6 + (on ? beat * 1.2 : 0), on ? T.glow : mix(T.glow, '#000000', 0.6));
  }
}
export function turntable(tx, ty, ang, dir) {
  const c = V.ctx;
  c.save(); c.translate(tx, ty); c.rotate(ang);
  c.globalAlpha = 0.35;
  for (let i = 0; i < 6; i++) { c.beginPath(); c.moveTo(0, 0); c.arc(0, 0, TURN.r - 3, (i / 6) * Math.PI * 2, (i / 6) * Math.PI * 2 + 0.45); c.closePath(); c.fillStyle = i % 2 ? '#ffd166' : '#ffffff'; c.fill(); }
  c.globalAlpha = 0.8;
  // an arrow round the rim, the way it turns
  c.beginPath(); c.arc(0, 0, TURN.r - 8, 0, Math.PI * 0.6); c.lineWidth = 3; c.strokeStyle = '#fff0f3'; c.stroke();
  const a = dir > 0 ? Math.PI * 0.6 : 0, r = TURN.r - 8;
  c.save(); c.rotate(a); c.translate(r, 0); c.rotate(dir > 0 ? Math.PI / 2 : -Math.PI / 2);
  c.beginPath(); c.moveTo(0, -6); c.lineTo(6, 2); c.lineTo(-6, 2); c.closePath(); c.fillStyle = '#fff0f3'; c.fill(); c.restore();
  c.restore(); c.globalAlpha = 1;
}
export function gateBar(x, y, glowA) {
  const c = V.ctx, w = 32;
  if (glowA) { c.globalAlpha = glowA; roundRect(x - w / 2 - 4, y - 7, w + 8, 14, 7); c.fillStyle = '#f2c14e'; c.fill(); c.globalAlpha = 1; }
  roundRect(x - w / 2, y - 4, w, 8, 4); c.fillStyle = '#f2c14e'; c.fill(); c.lineWidth = 2.5; c.strokeStyle = OUT; c.stroke();
  line(x - w / 2 + 5, y - 1, x + w / 2 - 5, y - 1, 1.5, 'rgba(255,255,255,0.7)');
}
