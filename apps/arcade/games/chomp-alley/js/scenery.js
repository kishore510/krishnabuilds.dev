// Each block's look, drawn once into offscreen canvases: the maze (roofs
// seen from above with a lit wall face on their south side, cobbled lanes,
// bins, drainpipes and the gate frame), and the backdrop around it (the
// night sky and skyline above, the street below).
import { V, OUT, hash, mix, hexA, ell, line, roundRect, poly, glow, star4 } from './gfx.js';
import { COLS, ROWS, TILE, W, HUD_H, BAR_H, MAZE_H } from './data.js';

const cache = {};
export function clearScenery() { for (const k in cache) delete cache[k]; }

function offscreen(w, h, res) {
  const cv = document.createElement('canvas');
  cv.width = Math.ceil(w * res); cv.height = Math.ceil(h * res);
  const c = cv.getContext('2d'); c.scale(res, res);
  return { cv, c };
}
function withCtx(c, fn) { const save = V.ctx; V.ctx = c; try { fn(); } finally { V.ctx = save; } }

// connected groups of wall tiles, so each building gets one roof colour
function buildings(grid) {
  const id = Array.from({ length: ROWS }, () => new Array(COLS).fill(-1));
  let n = 0;
  for (let r = 0; r < ROWS; r++) for (let c = 0; c < COLS; c++) {
    if (grid[r][c] !== '#' || id[r][c] >= 0) continue;
    const q = [[r, c]]; id[r][c] = n;
    while (q.length) {
      const [qr, qc] = q.pop();
      for (const [dr, dc] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
        const nr = qr + dr, nc = qc + dc;
        if (nr < 0 || nr >= ROWS || nc < 0 || nc >= COLS || grid[nr][nc] !== '#' || id[nr][nc] >= 0) continue;
        // the outer wall is its own run of buildings, broken every few tiles
        id[nr][nc] = n; q.push([nr, nc]);
      }
    }
    n++;
  }
  return id;
}

export function mazeLayer(def, res) {
  const k = def.id + '@' + res;
  if (cache[k]) return cache[k];
  const { cv, c } = offscreen(W, MAZE_H, res);
  withCtx(c, () => drawMaze(def));
  return (cache[k] = cv);
}

function drawMaze(def) {
  const c = V.ctx, P = def.pal, grid = def.map, T = TILE;
  const wall = (r, cc) => r < 0 || r >= ROWS || cc < 0 || cc >= COLS || grid[r][cc] === '#';
  // lanes: cobbles
  c.fillStyle = P.ground; c.fillRect(0, 0, W, MAZE_H);
  for (let r = 0; r < ROWS; r++) for (let cc = 0; cc < COLS; cc++) {
    if (wall(r, cc)) continue;
    const x = cc * T, y = r * T;
    c.fillStyle = P.lane; c.fillRect(x, y, T, T);
    for (let i = 0; i < 4; i++) for (let j = 0; j < 3; j++) {
      const h = hash(r * 97 + cc * 13 + i * 7 + j);
      c.fillStyle = hexA(h > 0.5 ? '#ffffff' : '#000000', 0.05 + h * 0.04);
      roundRect(x + 1 + i * 6 + (j % 2) * 3 - 1.5, y + 1 + j * 8, 5, 6.5, 2); c.fill();
    }
    // a puddle or a weed now and then
    const h = hash(r * 31 + cc * 71 + def.id.length);
    if (h < 0.06) { ell(x + 12, y + 14, 8, 4, hexA(P.accent, 0.25)); ell(x + 9, y + 13, 3, 1.2, hexA('#ffffff', 0.25)); }
    else if (h > 0.95) { for (const s of [-1, 0, 1]) line(x + 4 + s * 2, y + T - 2, x + 4 + s * 3, y + T - 7, 1.4, '#5a9a4a'); }
  }
  // soft shade along the foot of each building's south side
  for (let r = 0; r < ROWS; r++) for (let cc = 0; cc < COLS; cc++) {
    if (wall(r, cc) || !wall(r - 1, cc)) continue;
    const g = c.createLinearGradient(0, r * T, 0, r * T + 9); g.addColorStop(0, 'rgba(0,0,0,0.35)'); g.addColorStop(1, 'rgba(0,0,0,0)');
    c.fillStyle = g; c.fillRect(cc * T, r * T, T, 9);
  }
  const ids = buildings(grid);
  const FACE = 7;
  for (let r = 0; r < ROWS; r++) for (let cc = 0; cc < COLS; cc++) {
    if (!wall(r, cc)) continue;
    const x = cc * T, y = r * T, bid = ids[r][cc];
    const outer = r === 0 || r === ROWS - 1 || cc === 0 || cc === COLS - 1;
    const roof = outer ? mix(P.roof[1], P.ground, 0.35) : P.roof[bid % 2];
    const southOpen = !wall(r + 1, cc);
    const roofH = southOpen ? T - FACE : T;
    c.fillStyle = roof; c.fillRect(x, y, T, roofH);
    // roof tiles: rows of little scallops
    c.fillStyle = hexA('#000000', 0.12);
    for (let j = 0; j < roofH; j += 6) for (let i = 0; i < T; i += 6) { c.beginPath(); c.arc(x + i + 3 + ((j / 6) % 2) * 3, y + j + 6, 3, Math.PI, 0); c.fill(); }
    c.fillStyle = hexA('#ffffff', 0.1); c.fillRect(x, y, T, 2);
    // the south wall face, with a lit window or a door
    if (southOpen) {
      const fy = y + roofH;
      c.fillStyle = mix(P.roof[1], '#1a1020', 0.55); c.fillRect(x, fy, T, FACE);
      const h = hash(r * 13 + cc * 29 + 5);
      if (h < 0.55) { c.fillStyle = h < 0.35 ? P.glow : '#2a2440'; c.fillRect(x + 7, fy + 1.5, 10, 4); if (h < 0.35) { c.fillStyle = hexA(P.glow, 0.25); c.fillRect(x + 4, fy + FACE, 16, 4); } }
      line(x, fy, x + T, fy, 1.5, OUT);
    }
    // outlines where a building meets a lane
    c.strokeStyle = OUT; c.lineWidth = 2.5; c.lineCap = 'square';
    if (!wall(r - 1, cc)) { c.beginPath(); c.moveTo(x, y + 1); c.lineTo(x + T, y + 1); c.stroke(); }
    if (!wall(r + 1, cc)) { c.beginPath(); c.moveTo(x, y + T - 1); c.lineTo(x + T, y + T - 1); c.stroke(); }
    if (!wall(r, cc - 1)) { c.beginPath(); c.moveTo(x + 1, y); c.lineTo(x + 1, y + T); c.stroke(); }
    if (!wall(r, cc + 1)) { c.beginPath(); c.moveTo(x + T - 1, y); c.lineTo(x + T - 1, y + T); c.stroke(); }
    // roof clutter for the block
    const h2 = hash(r * 7 + cc * 131 + 11);
    if (!outer && h2 < 0.22) roofProp(def.id, x + 12, y + (southOpen ? 8 : 12), h2);
    else if (outer && h2 < 0.08 && r > 0 && r < ROWS - 1) roofProp(def.id, x + 12, y + 12, h2);
  }
  // bins in their nooks
  for (let r = 0; r < ROWS; r++) for (let cc = 0; cc < COLS; cc++) {
    const ch = grid[r][cc], x = cc * T + T / 2, y = r * T + T / 2;
    if (ch === 'B') drawBin(x, y);
    if (ch === 'a' || ch === 'b') {
      const side = cc === 0 ? -1 : 1;
      ell(x + side * 8, y, 5, 10, '#1a1420', 2.2); ell(x + side * 8, y, 3, 7, '#3a3448');
      line(x + side * 4, y - 10, x + side * 4, y + 10, 3, '#8a96a8');
    }
  }
  // the gate frame
  const [gr, gc] = gateOf(def);
  const gx = gc * T, gy = gr * T;
  c.fillStyle = '#1a1420'; c.fillRect(gx, gy, T, T);
  roundRect(gx - 4, gy + 2, 4, T, 1.5); c.fillStyle = '#6b4a3a'; c.fill(); c.lineWidth = 1.8; c.strokeStyle = OUT; c.stroke();
  roundRect(gx + T, gy + 2, 4, T, 1.5); c.fill(); c.stroke();
}
export function gateOf(def) { for (let r = 0; r < ROWS; r++) { const cc = def.map[r].indexOf('G'); if (cc >= 0) return [r, cc]; } return [0, 7]; }

export function drawBin(x, y, lift = 0) {
  ell(x, y + 7, 9, 3.4, 'rgba(0,0,0,0.35)');
  const c = V.ctx;
  roundRect(x - 8, y - 5, 16, 13, 3); c.fillStyle = '#7d8aa0'; c.fill(); c.lineWidth = 2; c.strokeStyle = OUT; c.stroke();
  for (const s of [-4, 0, 4]) line(x + s, y - 3, x + s, y + 6, 1.2, '#5a667c');
  ell(x, y - 6 - lift, 9.5, 4, '#9aa6b8', 2);
  ell(x, y - 8 - lift, 2.4, 1.4, '#6c7890', 1.4);
}

function roofProp(id, x, y, h) {
  const c = V.ctx;
  if (id === 'fish') {
    if (h < 0.11) { roundRect(x - 6, y - 6, 12, 10, 1.5); c.fillStyle = '#a8743a'; c.fill(); c.lineWidth = 1.6; c.strokeStyle = OUT; c.stroke(); line(x - 6, y - 1, x + 6, y - 1, 1, '#7a5228'); }
    else { c.strokeStyle = hexA('#d8c8a0', 0.7); c.lineWidth = 1; for (let i = -6; i <= 6; i += 3) { c.beginPath(); c.moveTo(x + i, y - 6); c.lineTo(x + i + 3, y + 6); c.moveTo(x - 6, y + i * 0.8); c.lineTo(x + 6, y + i * 0.8 + 1); c.stroke(); } }
  } else if (id === 'bakery' || id === 'roofs') {
    roundRect(x - 4, y - 7, 8, 9, 1); c.fillStyle = id === 'roofs' ? '#8a5a4a' : '#b0603a'; c.fill(); c.lineWidth = 1.6; c.strokeStyle = OUT; c.stroke();
    c.fillStyle = '#2a1a1a'; c.fillRect(x - 2.5, y - 6, 5, 2.4);
    if (id === 'roofs' && h > 0.15) { line(x + 6, y + 2, x + 6, y - 9, 1.2, '#c8d0e0'); line(x + 2, y - 7, x + 10, y - 7, 1.2, '#c8d0e0'); line(x + 3, y - 4, x + 9, y - 4, 1.2, '#c8d0e0'); }
  } else if (id === 'market') {
    for (let i = 0; i < 3; i++) { ell(x - 5 + i * 5, y - 2 + (i % 2) * 2, 2.6, 3.2, ['#ff4d4d', '#ffcf5a', '#ff9f1c'][i], 1.2); }
  } else {
    for (let i = 0; i < 4; i++) ell(x - 6 + i * 4, y + Math.sin(i) * 2, 1.6, 1.6, ['#fff2a8', '#ff9ff0', '#7ae582', '#5ec8e8'][i]);
  }
}

// ---------- the backdrop ----------
export function backdrop(def, H, mazeY, res) {
  const k = 'bg:' + def.id + ':' + H + ':' + mazeY + '@' + res;
  if (cache[k]) return cache[k];
  const { cv, c } = offscreen(W, H, res);
  withCtx(c, () => {
    const P = def.pal;
    const g = c.createLinearGradient(0, 0, 0, mazeY + 20);
    g.addColorStop(0, P.sky[0]); g.addColorStop(1, P.sky[1]);
    c.fillStyle = g; c.fillRect(0, 0, W, H);
    for (let i = 0; i < 40; i++) { const x = hash(i * 3.1) * W, y = hash(i * 7.7) * Math.max(10, mazeY - 20); ell(x, y, 0.8 + hash(i) * 0.8, 0.8 + hash(i) * 0.8, hexA('#ffffff', 0.4 + hash(i * 2) * 0.5)); }
    // the moon
    const my = Math.max(HUD_H + 6, mazeY - 40);
    glow(300, my, 40, '#fff6d0', 0.35); ell(300, my, 13, 13, '#fff3c4'); ell(305, my - 3, 11, 11, mix(P.sky[0], P.sky[1], 0.5));
    // a far skyline
    c.fillStyle = mix(P.sky[1], '#000000', 0.45);
    let x = 0; let i = 0;
    while (x < W) { const w = 18 + hash(i * 5.3) * 30, h = 14 + hash(i * 9.1) * 34; c.fillRect(x, mazeY - h, w + 1, h); if (hash(i * 2.2) > 0.6) { c.fillRect(x + w / 2 - 2, mazeY - h - 8, 4, 8); } x += w; i++; }
    c.fillStyle = hexA(P.glow, 0.5);
    for (let j = 0; j < 30; j++) { const wx = hash(j * 4.4) * W, wy = mazeY - 6 - hash(j * 8.8) * 30; c.fillRect(wx, wy, 2, 2.5); }
    // the street below
    const sy = mazeY + MAZE_H;
    c.fillStyle = mix(P.ground, '#000000', 0.25); c.fillRect(0, sy, W, H - sy);
    c.fillStyle = hexA('#ffffff', 0.06);
    for (let j = 0; j < W; j += 26) c.fillRect(j, sy + 14, 14, 3);
  });
  return (cache[k] = cv);
}
export { star4, poly };
