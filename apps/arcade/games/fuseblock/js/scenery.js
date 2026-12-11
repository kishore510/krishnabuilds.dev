// The look of each seam: palettes, the cave round the mine (drawn once per
// seam, width and scale into an offscreen canvas), the chamber's floor and
// rock (drawn once per chamber), rubble sprites, and the title's camp at
// the mine mouth with a cutaway of the mountain.
import { V, OUT, ell, line, poly, roundRect, glow, hexA, mix, hash, star4 } from './gfx.js';
import { COLS, ROWS, CELL, BOARD_W, BOARD_H, HUD_H, SEAMS } from './data.js';
import { miner, crewPal, PIP_PAL } from './art.js';

export const PALS = {
  chalk: { bg1: '#8fd8c8', bg2: '#3f8f8a', wall: '#d9cfbd', wallDark: '#a99f8e', floorA: '#efe4cc', floorB: '#e5d8bb', speck: '#cdbf9f', rock: '#bdb5a6', rockTop: '#dfd8ca', rockDark: '#8f877a', rubble: '#cfa874', rubbleLight: '#e8c995', boulder: '#cbc3b5', boulderDark: '#a1988a', accent: '#7ac74f', accent2: '#ffcf5a', glow: '#fff2c0', light: 0.15 },
  copper: { bg1: '#6a3a2e', bg2: '#25121b', wall: '#a0552e', wallDark: '#6e3620', floorA: '#8e5e44', floorB: '#84553d', speck: '#6b4231', rock: '#c46f3c', rockTop: '#e5a066', rockDark: '#8a4824', rubble: '#d98c58', rubbleLight: '#f2b07a', boulder: '#b9876a', boulderDark: '#8a5a40', accent: '#3fb59b', accent2: '#ffb347', glow: '#ffb347', light: 0.35 },
  crystal: { bg1: '#3d2c74', bg2: '#120c2c', wall: '#4f3f8f', wallDark: '#2e2460', floorA: '#4a3e7e', floorB: '#433873', speck: '#5d4f98', rock: '#6c5bb5', rockTop: '#9585dc', rockDark: '#463a86', rubble: '#8c7bd0', rubbleLight: '#b6a8ee', boulder: '#8070bd', boulderDark: '#5a4c94', accent: '#7ff0ff', accent2: '#ff7ad9', glow: '#7ff0ff', light: 0.45 },
  ember: { bg1: '#5a1e1a', bg2: '#16080c', wall: '#3e2c30', wallDark: '#201418', floorA: '#5e3432', floorB: '#552e2d', speck: '#71403a', rock: '#4f3e45', rockTop: '#715c67', rockDark: '#2a1e24', rubble: '#8e5c4a', rubbleLight: '#ad7862', boulder: '#625056', boulderDark: '#3e2e34', accent: '#ff7a1a', accent2: '#ffe066', glow: '#ff7a1a', light: 0.5 },
  deep: { bg1: '#1d3044', bg2: '#070d14', wall: '#34455a', wallDark: '#1c2836', floorA: '#334458', floorB: '#2d3d50', speck: '#3e5168', rock: '#4f6480', rockTop: '#7187a3', rockDark: '#2f3f52', rubble: '#71859a', rubbleLight: '#93a8bd', boulder: '#61768c', boulderDark: '#42546a', accent: '#5ef2c2', accent2: '#8ecae6', glow: '#5ef2c2', light: 0.5 },
};
export const palOf = (seam) => PALS[seam >= 0 && seam < SEAMS.length ? SEAMS[seam].id : 'deep'];

function offscreen(w, h, fn) {
  const cv = document.createElement('canvas');
  cv.width = Math.max(1, Math.round(w * V.k)); cv.height = Math.max(1, Math.round(h * V.k));
  const prev = V.ctx; V.ctx = cv.getContext('2d'); V.ctx.setTransform(V.k, 0, 0, V.k, 0, 0);
  try { fn(V.ctx); } finally { V.ctx = prev; }
  return cv;
}

// ---------- the cave round the mine ----------
const cache = new Map();
export function backdrop(seamKey, W, H) {
  const key = `${seamKey}|${W}|${H}|${V.k}`;
  if (cache.has(key)) return cache.get(key);
  if (cache.size > 12) cache.clear();
  const P = PALS[seamKey];
  const cv = offscreen(W, H, (c) => {
    const g = c.createLinearGradient(0, 0, 0, H); g.addColorStop(0, P.bg1); g.addColorStop(1, P.bg2);
    c.fillStyle = g; c.fillRect(0, 0, W, H);
    // layered rock walls, far to near
    for (let layer = 0; layer < 3; layer++) {
      const col = mix(P.wallDark, P.bg2, 0.55 - layer * 0.25);
      for (const side of [-1, 1]) {
        c.beginPath();
        const x0 = side < 0 ? 0 : W, reach = (W - BOARD_W) / 2 * (0.5 + layer * 0.22) + 12;
        c.moveTo(x0, 0);
        for (let y = 0; y <= H; y += 20) { const n = hash(y * 0.1 + layer * 13 + (side > 0 ? 50 : 0)); c.lineTo(x0 - side * (reach * (0.7 + n * 0.45)), y); }
        c.lineTo(x0, H); c.closePath(); c.fillStyle = col; c.fill();
      }
    }
    const mw = (W - BOARD_W) / 2;
    // seam details in the margins
    for (const side of [-1, 1]) {
      const cx = side < 0 ? mw * 0.5 : W - mw * 0.5;
      if (seamKey === 'chalk') {
        // light from a shaft above, ferns and a timber prop
        const lg = c.createLinearGradient(cx, 0, cx, H * 0.8); lg.addColorStop(0, hexA('#fff6d8', 0.35)); lg.addColorStop(1, hexA('#fff6d8', 0));
        c.fillStyle = lg; c.beginPath(); c.moveTo(cx - 20, 0); c.lineTo(cx + 22, 0); c.lineTo(cx + 50, H * 0.8); c.lineTo(cx - 40, H * 0.8); c.closePath(); c.fill();
        for (let i = 0; i < 5; i++) { const fx = cx + (hash(i + side) - 0.5) * mw * 0.8, fy = H - 10 - i * 4; for (let k = -2; k <= 2; k++) line(fx, fy, fx + k * 5, fy - 14 + Math.abs(k) * 3, 2.2, P.accent); }
      } else if (seamKey === 'copper') {
        // hanging lanterns on a cable
        line(side < 0 ? 0 : W, 70, cx, 82, 1.5, OUT);
        line(cx, 82, cx, 96, 1.5, OUT); glow(cx, 104, 40, '#ffb347', 0.45); roundRect(cx - 6, 96, 12, 16, 3); c.fillStyle = '#ffd98a'; c.fill(); c.lineWidth = 2; c.strokeStyle = OUT; c.stroke();
        for (let i = 0; i < 6; i++) line(cx - mw * 0.4, 160 + i * 34, cx + mw * 0.4, 168 + i * 34, 3, hexA(P.accent, 0.35));
      } else if (seamKey === 'crystal') {
        for (let i = 0; i < 7; i++) { const x = cx + (hash(i * 3 + side) - 0.5) * mw * 0.8, y = 60 + hash(i * 7 + side) * (H - 80), h = 14 + hash(i + 9) * 22, col = i % 2 ? P.accent : P.accent2;
          glow(x, y, h * 1.4, col, 0.3); poly([[x - 5, y], [x, y - h], [x + 5, y], [x, y + h * 0.3]], col, 1.8); }
      } else if (seamKey === 'ember') {
        // a lava fall
        const lg = c.createLinearGradient(cx - 8, 0, cx + 8, 0); lg.addColorStop(0, '#ff7a1a'); lg.addColorStop(0.5, '#ffe066'); lg.addColorStop(1, '#ff7a1a');
        glow(cx, H * 0.5, mw * 0.8, '#ff6a2a', 0.35); c.fillStyle = lg; c.fillRect(cx - 7, 0, 14, H);
        ell(cx, H - 6, mw * 0.35, 8, '#ff9f1c');
      } else {
        for (let i = 0; i < 8; i++) { const x = cx + (hash(i * 5 + side) - 0.5) * mw * 0.8, y = 80 + hash(i * 9 + side) * (H - 100); glow(x, y, 12, P.accent, 0.5); ell(x, y, 3, 2, P.accent); }
      }
    }
    // a dark band behind the HUD
    c.fillStyle = 'rgba(16,8,20,0.82)'; c.fillRect(0, 0, W, HUD_H);
    c.fillStyle = OUT; c.fillRect(0, HUD_H - 2, W, 2);
  });
  cache.set(key, cv);
  return cv;
}

// ---------- the chamber: floor, rock, the cave wall ----------
export function boardLayer(r, pal) {
  return offscreen(BOARD_W, BOARD_H, (c) => {
    // floor
    for (let y = 1; y < ROWS - 1; y++) for (let x = 1; x < COLS - 1; x++) {
      const px = x * CELL, py = y * CELL;
      c.fillStyle = (x + y) % 2 ? pal.floorA : pal.floorB; c.fillRect(px, py, CELL, CELL);
      for (let i = 0; i < 3; i++) { const h = hash(x * 31 + y * 7 + i); ell(px + 4 + h * (CELL - 8), py + 4 + hash(h * 99) * (CELL - 8), 1.4 + h, 1 + h * 0.6, pal.speck); }
    }
    // a soft shadow where floor meets rock
    for (let y = 1; y < ROWS - 1; y++) for (let x = 1; x < COLS - 1; x++) {
      if (r.grid[y * COLS + x] === 1) continue;
      if (r.grid[(y - 1) * COLS + x] === 1) { c.fillStyle = 'rgba(20,8,24,0.22)'; c.fillRect(x * CELL, y * CELL, CELL, 6); }
    }
    // rock: the outer wall, then blocks
    for (let y = 0; y < ROWS; y++) for (let x = 0; x < COLS; x++) {
      if (r.grid[y * COLS + x] !== 1) continue;
      const px = x * CELL, py = y * CELL, edge = x === 0 || y === 0 || x === COLS - 1 || y === ROWS - 1;
      if (edge) {
        c.fillStyle = pal.wall; c.fillRect(px, py, CELL, CELL);
        c.fillStyle = pal.wallDark; c.fillRect(px, py + CELL * 0.62, CELL, CELL * 0.38);
        for (let i = 0; i < 2; i++) { const h = hash(x * 13 + y * 17 + i); ell(px + 6 + h * 20, py + 6 + hash(h * 31) * 14, 4 + h * 3, 2.4 + h * 1.5, mix(pal.wall, '#ffffff', 0.12)); }
      } else {
        const h = hash(x * 7 + y * 29);
        roundRect(px + 1, py + 1, CELL - 2, CELL - 2, 6); c.fillStyle = pal.rockDark; c.fill();
        roundRect(px + 1, py + 1, CELL - 2, CELL - 7, 6); c.fillStyle = pal.rock; c.fill();
        roundRect(px + 4, py + 3, CELL - 8, 7, 4); c.fillStyle = pal.rockTop; c.fill();
        roundRect(px + 1, py + 1, CELL - 2, CELL - 2, 6); c.lineWidth = 2.2; c.strokeStyle = OUT; c.stroke();
        line(px + 8 + h * 10, py + 14, px + 13 + h * 10, py + 20, 1.4, pal.rockDark);
        if (r.seam === 2 && h > 0.45) { glow(px + CELL / 2, py + CELL / 2, 16, h > 0.7 ? pal.accent2 : pal.accent, 0.35); poly([[px + 12, py + 22], [px + 16, py + 9], [px + 20, py + 22]], h > 0.7 ? pal.accent2 : pal.accent, 1.4); }
        if (r.seam === 3 && h > 0.5) { line(px + 7, py + 18, px + 15, py + 22, 2, '#ff7a1a'); line(px + 15, py + 22, px + 22, py + 17, 2, '#ff7a1a'); }
        if (r.seam === 1 && h > 0.6) ell(px + 22, py + 18, 4, 2.4, pal.accent, 1.2);
        if (r.seam === 0 && h > 0.7) for (let k = -1; k <= 1; k++) line(px + 16, py + 4, px + 16 + k * 4, py - 3, 1.8, pal.accent);
      }
    }
    // the wall's inner lip
    c.strokeStyle = OUT; c.lineWidth = 2.5; c.strokeRect(CELL, CELL, BOARD_W - 2 * CELL, BOARD_H - 2 * CELL);
  });
}
// rubble sprites: a few heaps per seam
const rubbleCache = new Map();
export function rubbleSprites(seamKey, drawTile) {
  const key = seamKey + '|' + V.k;
  if (rubbleCache.has(key)) return rubbleCache.get(key);
  const P = PALS[seamKey], out = [];
  for (let i = 0; i < 4; i++) out.push(offscreen(CELL, CELL, () => drawTile(0, 0, CELL, P, i + 1)));
  rubbleCache.set(key, out);
  return out;
}

// ---------- the title: the camp at the mine mouth ----------
export function drawCamp(W, H, t, opts) {
  const c = V.ctx, crew = opts.crew || [], reached = opts.reached || 0;
  // dusk sky
  const g = c.createLinearGradient(0, 0, 0, H); g.addColorStop(0, '#2b1e5a'); g.addColorStop(0.55, '#e0708a'); g.addColorStop(0.75, '#ffb36b'); g.addColorStop(1, '#ffd98f');
  c.fillStyle = g; c.fillRect(0, 0, W, H);
  for (let i = 0; i < 30; i++) { const x = hash(i) * W, y = hash(i * 3) * H * 0.35, tw = 0.5 + 0.5 * Math.sin(t * 2 + i); c.globalAlpha = tw * 0.8; star4(x, y, 1.6 + hash(i * 7) * 1.4, '#fff6d8', 0); }
  c.globalAlpha = 1;
  // the mountain, cut away to show the seams
  const mx = W * 0.62, top = H * 0.16, base = H;
  c.beginPath(); c.moveTo(W * 0.3, base); c.lineTo(mx - 90, top + 40); c.lineTo(mx, top); c.lineTo(mx + 120, top + 70); c.lineTo(W + 40, top + 30); c.lineTo(W + 40, base); c.closePath();
  c.fillStyle = '#5a3e5e'; c.fill(); c.lineWidth = 3; c.strokeStyle = OUT; c.stroke();
  // snow-free grassy cap
  c.beginPath(); c.moveTo(mx - 90, top + 40); c.lineTo(mx, top); c.lineTo(mx + 120, top + 70); c.lineTo(mx + 80, top + 74); c.lineTo(mx, top + 26); c.lineTo(mx - 60, top + 52); c.closePath(); c.fillStyle = '#7ac74f'; c.fill(); c.lineWidth = 2.5; c.stroke();
  // the cutaway: four seams and the Deep, a shaft down the middle
  const cx = mx + 10, cw = Math.min(260, W * 0.3), cy0 = top + 80, bandH = (H - cy0 - 18) / 5;
  const keys = ['chalk', 'copper', 'crystal', 'ember', 'deep'];
  keys.forEach((k, i) => {
    const P = PALS[k], y = cy0 + i * bandH, lit = i <= reached;
    roundRect(cx - cw / 2, y, cw, bandH - 3, 8);
    c.fillStyle = lit ? P.floorA : mix(P.wallDark, '#1a1020', 0.5); c.fill(); c.lineWidth = 2.5; c.strokeStyle = OUT; c.stroke();
    if (lit) { for (let j = 0; j < 5; j++) { const h = hash(i * 9 + j); roundRect(cx - cw / 2 + 14 + h * (cw - 50), y + 6 + hash(h) * (bandH - 22), 18, 10, 4); c.fillStyle = P.rock; c.fill(); c.lineWidth = 1.6; c.stroke(); }
      glow(cx + cw / 2 - 22, y + bandH / 2, 18, P.glow, 0.5); ell(cx + cw / 2 - 22, y + bandH / 2, 3, 3, '#fff6c8', 1.2); }
  });
  // the shaft and the lift cage
  roundRect(cx - 9, cy0 - 30, 18, H - cy0 + 30, 3); c.fillStyle = '#140a18'; c.fill();
  line(cx, cy0 - 40, cx, cy0 + reached * bandH + 6, 1.5, '#c9c9d6');
  roundRect(cx - 8, cy0 + reached * bandH + 6, 16, 16, 3); c.fillStyle = '#c9a06a'; c.fill(); c.lineWidth = 2; c.strokeStyle = OUT; c.stroke();
  // the head frame over the shaft
  poly([[cx - 22, cy0 - 26], [cx, cy0 - 62], [cx + 22, cy0 - 26]], null, 3);
  line(cx - 22, cy0 - 26, cx, cy0 - 62, 4, '#8a5a3a'); line(cx + 22, cy0 - 26, cx, cy0 - 62, 4, '#8a5a3a');
  ell(cx, cy0 - 58, 7, 7, '#5a4a52', 2);
  // the ground and the camp
  const gy = H - 46;
  c.beginPath(); c.moveTo(0, gy); c.quadraticCurveTo(W * 0.25, gy - 16, W * 0.48, gy + 4); c.lineTo(W * 0.48, H); c.lineTo(0, H); c.closePath(); c.fillStyle = '#4f8a3a'; c.fill(); c.lineWidth = 3; c.strokeStyle = OUT; c.stroke();
  const fx = W * 0.2, fy = gy + 18;
  glow(fx, fy - 10, 90, '#ffb347', 0.35 + Math.sin(t * 7) * 0.04);
  line(fx - 12, fy + 2, fx + 12, fy - 4, 4, '#7a4a2a'); line(fx - 12, fy - 4, fx + 12, fy + 2, 4, '#7a4a2a');
  for (let i = 0; i < 3; i++) { const f = 1 + Math.sin(t * 11 + i * 2) * 0.18; poly([[fx - 9 + i * 5, fy - 2], [fx - 6 + i * 5, fy - 22 * f + i * 3], [fx - 1 + i * 5, fy - 2]], i === 1 ? '#ffe066' : '#ff7a1a'); }
  // the crew round the fire, Pip in front
  const seats = crew.slice(0, 12);
  seats.forEach((id, i) => {
    const a = Math.PI + (i + 0.5) / Math.max(seats.length, 1) * Math.PI;
    const x = fx + Math.cos(a) * (70 + (i % 2) * 18), y = fy - 4 + Math.sin(a) * 18 - (i % 2) * 6;
    miner(x, y, crewPal(id), { face: [x < fx ? 1 : -1, 0], cheer: Math.sin(t * 2 + i) > 0.85 ? 1 : 0, scale: 0.85, blink: Math.sin(t * 1.3 + i * 2) > 0.97, noGlow: true });
  });
  miner(fx + 46, fy + 10, PIP_PAL, { face: [0, 1], scarf: [Math.sin(t * 2) * 4 - 3, 3], blink: Math.sin(t * 1.7) > 0.97, wave: opts.wave ? t : 0 });
}
