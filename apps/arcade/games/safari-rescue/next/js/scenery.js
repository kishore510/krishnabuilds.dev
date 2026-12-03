// The park's look: terrain pre-rendered into cached chunks (one set per zoom
// level), and live drawing for what changes or moves: trails, fences,
// troughs, trees, swaying grass and glinting water.
import { TILE, T, SC, B, PAL } from './data.js';
import { idx, inMap, riverX, RIVER_HALF, START } from './grid.js';
import { OUT, canvas, hash, ell, rrect } from './gfx.js';

const CH = 8;                    // tiles per chunk side
const CHW = CH * TILE;           // world units per chunk side
const chunks = new Map();        // key -> canvas
let chunkRev = -1;

export function resetChunks() { chunks.clear(); }

// pixels per world unit for the cached ground at this zoom
export function groundLevel(z, dpr) { const p = z * dpr; return p <= 1.15 ? 1 : p <= 2.3 ? 2 : 3; }

const TCOL = [PAL.grass, PAL.dry, PAL.tall, PAL.water];

function renderChunk(park, cx, cy, lvl) {
  const k = canvas(CHW * lvl, CHW * lvl), c = k.getContext('2d');
  c.scale(lvl, lvl); c.translate(-cx * CHW, -cy * CHW);
  const x0 = cx * CH - 2, y0 = cy * CH - 2, x1 = cx * CH + CH + 2, y1 = cy * CH + CH + 2;
  c.fillStyle = PAL.grass; c.fillRect(cx * CHW, cy * CHW, CHW, CHW);
  // soft patches of dry earth and tall grass, as overlapping blobs
  for (const t of [T.DRY, T.TALL]) {
    c.fillStyle = TCOL[t];
    c.beginPath();
    for (let y = y0; y < y1; y++) for (let x = x0; x < x1; x++) {
      if (!inMap(park, x, y) || park.terrain[idx(park, x, y)] !== t) continue;
      const v = park.variant[idx(park, x, y)];
      const r = TILE * (0.72 + (v % 7) * 0.03);
      c.moveTo((x + 0.5) * TILE + r, (y + 0.5) * TILE);
      c.arc((x + 0.5) * TILE + ((v >> 3) % 5 - 2), (y + 0.5) * TILE + ((v >> 5) % 5 - 2), r, 0, Math.PI * 2);
    }
    c.fill();
  }
  // grass dots and baked tufts
  for (let y = y0; y < y1; y++) for (let x = x0; x < x1; x++) {
    if (!inMap(park, x, y)) continue;
    const i = idx(park, x, y), t = park.terrain[i];
    if (t === T.WATER) continue;
    const v = park.variant[i];
    for (let n = 0; n < 3; n++) {
      const h = hash(i * 7 + n), px = (x + h) * TILE, py = (y + hash(i * 13 + n)) * TILE;
      c.fillStyle = t === T.DRY ? PAL.dryDot : PAL.grassDot;
      c.beginPath(); c.arc(px, py, 1 + (v >> n) % 2 * 0.4, 0, Math.PI * 2); c.fill();
    }
    if (t === T.GRASS && v % 5 === 0) {
      const px = (x + 0.3 + hash(i) * 0.4) * TILE, py = (y + 0.4 + hash(i + 9) * 0.4) * TILE;
      c.strokeStyle = PAL.tallBlade; c.lineWidth = 1.5; c.lineCap = 'round';
      c.beginPath(); c.moveTo(px - 4, py); c.lineTo(px - 2, py - 6); c.moveTo(px, py); c.lineTo(px, py - 8); c.moveTo(px + 4, py); c.lineTo(px + 2, py - 6); c.stroke();
    }
  }
  // water: the river as a smooth band along its centre line and the
  // waterhole as an ellipse (the tiles count as water where their centres
  // fall inside these), each with a muddy bank and an ink edge
  const wh = START.waterhole;
  const riverLine = (dx) => {
    c.beginPath();
    for (let y = cy * CH - 3, f = true; y <= cy * CH + CH + 3; y += 0.25, f = false) { const x = (riverX(park, y) + dx) * TILE; if (f) c.moveTo(x, y * TILE); else c.lineTo(x, y * TILE); }
  };
  const water = (pad) => {
    riverLine(0); c.lineWidth = RIVER_HALF * 2 * TILE + pad * 2; c.lineCap = 'round'; c.stroke();
    c.beginPath(); c.ellipse(wh.cx * TILE, wh.cy * TILE, wh.rx * TILE + pad, wh.ry * TILE + pad, 0, 0, Math.PI * 2); c.fill();
  };
  c.strokeStyle = c.fillStyle = '#c99a55'; water(7);
  c.strokeStyle = c.fillStyle = OUT; water(2.6);
  c.strokeStyle = c.fillStyle = PAL.water; water(0);
  c.save();
  riverLine(0.25); c.lineWidth = RIVER_HALF * TILE * 0.9; c.strokeStyle = PAL.waterDeep; c.stroke();
  c.beginPath(); c.ellipse(wh.cx * TILE + 4, wh.cy * TILE + 3, wh.rx * TILE * 0.62, wh.ry * TILE * 0.5, 0, 0, Math.PI * 2); c.fillStyle = PAL.waterDeep; c.fill();
  c.setLineDash([10, 26]); riverLine(-RIVER_HALF * 0.5); c.lineWidth = 3; c.strokeStyle = PAL.waterLight; c.stroke(); c.setLineDash([]);
  c.beginPath(); c.ellipse(wh.cx * TILE - 10, wh.cy * TILE - 8, wh.rx * TILE * 0.55, wh.ry * TILE * 0.32, 0, Math.PI * 1.05, Math.PI * 1.75); c.lineWidth = 3; c.strokeStyle = PAL.waterLight; c.stroke();
  c.restore();
  return k;
}

export function drawGround(c, park, view, lvl) {
  if (chunkRev !== park.seed) { chunks.clear(); chunkRev = park.seed; }
  const cx0 = Math.max(0, Math.floor(view.x0 / CHW)), cy0 = Math.max(0, Math.floor(view.y0 / CHW));
  const cx1 = Math.min(Math.ceil(park.w / CH) - 1, Math.floor(view.x1 / CHW)), cy1 = Math.min(Math.ceil(park.h / CH) - 1, Math.floor(view.y1 / CHW));
  let budget = 6;
  for (let cy = cy0; cy <= cy1; cy++) for (let cx = cx0; cx <= cx1; cx++) {
    let key = `${lvl}:${cx}:${cy}`, k = chunks.get(key);
    if (!k) {
      if (budget-- > 0) { k = renderChunk(park, cx, cy, lvl); chunks.set(key, k); }
      else { for (const l of [3, 2, 1]) { k = chunks.get(`${l}:${cx}:${cy}`); if (k) break; } }
      if (!k) { k = renderChunk(park, cx, cy, 1); chunks.set(`1:${cx}:${cy}`, k); }
    }
    c.drawImage(k, cx * CHW, cy * CHW, CHW + 0.5, CHW + 0.5);
  }
  // drop far-off levels once memory adds up
  if (chunks.size > 260) for (const key of [...chunks.keys()]) if (!key.startsWith(lvl + ':')) chunks.delete(key);
}

// ---------- live layers ----------
export function drawWaterGlints(c, park, view, t) {
  c.strokeStyle = 'rgba(255,255,255,0.55)'; c.lineWidth = 1.6; c.lineCap = 'round';
  c.beginPath();
  for (let y = view.ty0; y <= view.ty1; y++) for (let x = view.tx0; x <= view.tx1; x++) {
    const i = idx(park, x, y);
    if (park.terrain[i] !== T.WATER || park.build[i] === B.BRIDGE || park.variant[i] % 3) continue;
    const ph = (t * 0.35 + hash(i)) % 1, a = Math.sin(ph * Math.PI);
    if (a < 0.3) continue;
    const px = (x + 0.2 + hash(i + 3) * 0.6) * TILE, py = (y + 0.3 + ph * 0.4) * TILE;
    c.moveTo(px - 3 * a, py); c.lineTo(px + 3 * a, py);
  }
  c.stroke();
}

export function drawTallGrass(c, park, view, t, calm) {
  const sway = (i) => (calm ? 0 : Math.sin(t * 1.7 + (i % 64) * 0.4) * 2.2);
  c.lineCap = 'round';
  for (const [col, w, dy] of [[PAL.tallBlade, 1.7, 0], [PAL.tallTip, 1.1, -1]]) {
    c.strokeStyle = col; c.lineWidth = w;
    c.beginPath();
    for (let y = view.ty0; y <= view.ty1; y++) for (let x = view.tx0; x <= view.tx1; x++) {
      const i = idx(park, x, y);
      if (park.terrain[i] !== T.TALL || park.build[i] || park.scen[i]) continue;
      for (let n = 0; n < 2; n++) {
        if (hash(i * 11 + n) < 0.3) continue;
        const px = (x + 0.15 + hash(i * 3 + n) * 0.7) * TILE, py = (y + 0.3 + hash(i * 5 + n) * 0.6) * TILE;
        const s = sway(i + n), h = 9 + (n % 2) * 3;
        c.moveTo(px - 3, py); c.quadraticCurveTo(px - 3, py - h * 0.6, px - 4 + s, py - h + dy);
        c.moveTo(px + 1, py); c.quadraticCurveTo(px + 1, py - h * 0.7, px + 1.5 + s, py - h - 2 + dy);
        c.moveTo(px + 4, py); c.quadraticCurveTo(px + 4, py - h * 0.5, px + 6 + s, py - h + 1 + dy);
      }
    }
    c.stroke();
  }
}

// a closed habitat's ground gets a faint warm wash, like the mock-up
export function drawHabitats(c, park, view) {
  const reg = park.regions;
  c.fillStyle = 'rgba(255,240,190,0.16)';
  c.beginPath();
  for (let y = view.ty0; y <= view.ty1; y++) for (let x = view.tx0; x <= view.tx1; x++) {
    const i = idx(park, x, y), r = reg.id[i];
    if (r < 0 || reg.open[r] || park.terrain[i] === T.WATER) continue;
    if ([[1, 0], [-1, 0], [0, 1], [0, -1]].some(([dx, dy]) => inMap(park, x + dx, y + dy) && park.terrain[idx(park, x + dx, y + dy)] === T.WATER)) continue; // the shore keeps its bank
    c.rect(x * TILE, y * TILE, TILE + 0.3, TILE + 0.3);
  }
  c.fill();
}

const isTrail = (park, x, y) => inMap(park, x, y) && (park.build[idx(park, x, y)] === B.PATH || park.build[idx(park, x, y)] === B.BRIDGE);
function trailShape(c, park, x, y, pad, more) {
  const cx = (x + 0.5) * TILE, cy = (y + 0.5) * TILE, r = TILE * 0.34 + pad;
  const on = (a, b) => isTrail(park, a, b) || (more && more.has(b * 4096 + a));
  c.moveTo(cx + r, cy); c.arc(cx, cy, r, 0, Math.PI * 2);
  if (on(x + 1, y)) c.rect(cx, cy - r, TILE, r * 2);
  if (on(x, y + 1)) c.rect(cx - r, cy, r * 2, TILE);
}
// trails: an outline pass then the sandy fill, so joined tiles read as one ribbon
export function drawTrails(c, park, view, extra) {
  const list = [];
  for (let y = view.ty0 - 1; y <= view.ty1 + 1; y++) for (let x = view.tx0 - 1; x <= view.tx1 + 1; x++) if (isTrail(park, x, y)) list.push([x, y]);
  const more = extra ? new Set(extra.map(([x, y]) => y * 4096 + x)) : null;
  if (extra) for (const e of extra) list.push(e);
  if (!list.length) return;
  c.beginPath(); for (const [x, y] of list) trailShape(c, park, x, y, 2.6, more); c.fillStyle = OUT; c.fill();
  c.beginPath(); for (const [x, y] of list) trailShape(c, park, x, y, 0, more); c.fillStyle = PAL.path; c.fill();
  // pebbles
  c.fillStyle = PAL.pathEdge;
  c.beginPath();
  for (const [x, y] of list) { const i = idx(park, x, y); if (!inMap(park, x, y)) continue; for (let n = 0; n < 2; n++) { const px = (x + 0.3 + hash(i + n * 31) * 0.4) * TILE, py = (y + 0.3 + hash(i + n * 17) * 0.4) * TILE; c.moveTo(px + 1.3, py); c.arc(px, py, 1.3, 0, Math.PI * 2); } }
  c.fill();
  // bridges: planks over the water
  for (const [x, y] of list) {
    if (!inMap(park, x, y) || park.build[idx(park, x, y)] !== B.BRIDGE) continue;
    const horiz = isTrail(park, x - 1, y) || isTrail(park, x + 1, y);
    c.save(); c.translate((x + 0.5) * TILE, (y + 0.5) * TILE); if (!horiz) c.rotate(Math.PI / 2);
    c.fillStyle = OUT; c.fillRect(-TILE / 2 - 0.5, -12, TILE + 1, 24);
    c.fillStyle = PAL.wood; c.fillRect(-TILE / 2 - 0.5, -10.5, TILE + 1, 21);
    c.strokeStyle = PAL.woodDark; c.lineWidth = 1.5; c.beginPath();
    for (let k = -TILE / 2 + 4; k < TILE / 2; k += 6.4) { c.moveTo(k, -10); c.lineTo(k, 10); }
    c.stroke();
    c.fillStyle = PAL.woodDark; c.fillRect(-TILE / 2 - 0.5, -13.5, TILE + 1, 3.2); c.fillRect(-TILE / 2 - 0.5, 10.3, TILE + 1, 3.2);
    c.restore();
  }
}

// ---------- standing things (drawn y-sorted with the animals) ----------
const isFence = (park, x, y) => inMap(park, x, y) && park.build[idx(park, x, y)] === B.FENCE;
export function drawFence(c, park, x, y, ghost) {
  const cx = (x + 0.5) * TILE, cy = (y + 0.5) * TILE + 6;
  const E = ghost ? ghost.e : isFence(park, x + 1, y), S = ghost ? ghost.s : isFence(park, x, y + 1);
  c.lineCap = 'round';
  const rail = (x1, y1, x2, y2) => {
    for (const h of [9, 3.5]) {
      c.beginPath(); c.moveTo(x1, y1 - h); c.lineTo(x2, y2 - h);
      c.lineWidth = 4.6; c.strokeStyle = OUT; c.stroke();
      c.lineWidth = 2.4; c.strokeStyle = PAL.woodLight; c.stroke();
    }
  };
  // the rail running down-screen is seen end-on: one stout plank between posts
  if (S) {
    c.beginPath(); c.moveTo(cx, cy - 7); c.lineTo(cx, cy + TILE - 7);
    c.lineWidth = 7.5; c.strokeStyle = OUT; c.stroke();
    c.lineWidth = 4.2; c.strokeStyle = PAL.woodLight; c.stroke();
    c.lineWidth = 1.2; c.strokeStyle = PAL.wood; c.beginPath(); c.moveTo(cx + 0.8, cy - 5); c.lineTo(cx + 0.8, cy + TILE - 9); c.stroke();
  }
  if (E) rail(cx, cy, cx + TILE, cy);
  // post
  c.fillStyle = 'rgba(42,15,44,0.2)'; c.beginPath(); c.ellipse(cx + 2, cy + 1, 4.5, 2, 0, 0, Math.PI * 2); c.fill();
  rrect(c, cx - 2.6, cy - 14, 5.2, 15, 1.6); c.fillStyle = PAL.wood; c.fill(); c.lineWidth = 1.6; c.strokeStyle = OUT; c.stroke();
  c.fillStyle = PAL.woodLight; c.fillRect(cx - 1.2, cy - 12.5, 1.4, 11);
}

export function drawTrough(c, o, t) {
  const x = o.x * TILE, y = o.y * TILE, w = o.w * TILE, h = o.h * TILE;
  const cx = x + w / 2, by = y + h * 0.75;
  c.fillStyle = 'rgba(42,15,44,0.22)'; c.beginPath(); c.ellipse(cx + 3, by + 3, w * 0.48, 5, 0, 0, Math.PI * 2); c.fill();
  // legs, then the box with water and a rim
  c.fillStyle = PAL.woodDark;
  for (const lx of [x + 7, x + w - 11]) { rrect(c, lx, by - 6, 4, 9, 1); c.fill(); c.lineWidth = 1.4; c.strokeStyle = OUT; c.stroke(); }
  rrect(c, x + 3, by - 17, w - 6, 13, 3); c.fillStyle = PAL.wood; c.fill(); c.lineWidth = 2; c.strokeStyle = OUT; c.stroke();
  c.strokeStyle = PAL.woodDark; c.lineWidth = 1.2; c.beginPath(); c.moveTo(x + 5, by - 10); c.lineTo(x + w - 5, by - 10); c.stroke();
  rrect(c, x + 6, by - 20, w - 12, 7, 3); c.fillStyle = PAL.water; c.fill(); c.lineWidth = 1.6; c.strokeStyle = OUT; c.stroke();
  const g = (t * 0.6) % 1;
  c.strokeStyle = 'rgba(255,255,255,0.75)'; c.lineWidth = 1.4; c.beginPath(); c.moveTo(x + 12 + g * (w - 30), by - 17.5); c.lineTo(x + 18 + g * (w - 30), by - 17.5); c.stroke();
}

// acacias, bushes and boulders: drawn once per variant into sprites
const SPR = new Map();
const SR = 3;
function spr(key, w, h, ox, oy, draw) {
  let s = SPR.get(key);
  if (s) return s;
  const k = canvas(w * SR, h * SR), c = k.getContext('2d');
  c.scale(SR, SR); c.translate(ox, oy); c.lineJoin = 'round'; c.lineCap = 'round';
  draw(c);
  s = { img: k, ox, oy, w, h }; SPR.set(key, s);
  return s;
}
function acacia(v) {
  const s = 0.9 + (v % 3) * 0.12, lean = ((v >> 2) % 3 - 1) * 4;
  return spr('tree' + (v % 9), 110, 90, 55, 80, (c) => {
    c.scale(s, s);
    // trunk and branches: a thick ink stroke under a brown one
    const br = () => { c.beginPath(); c.moveTo(0, 0); c.quadraticCurveTo(-1, -14, lean - 2, -26); c.lineTo(lean - 14, -40); c.moveTo(lean - 2, -26); c.lineTo(lean + 12, -42); c.moveTo(lean - 1, -27); c.lineTo(lean + 1, -43); };
    br(); c.lineWidth = 7.5; c.strokeStyle = OUT; c.stroke();
    br(); c.lineWidth = 4.2; c.strokeStyle = '#6b4423'; c.stroke();
    // the flat umbrella crown, layered
    const crown = (dx, dy, rx, ry, col, lw) => { c.beginPath(); c.ellipse(lean + dx, dy, rx, ry, 0, 0, Math.PI * 2); c.fillStyle = col; c.fill(); if (lw) { c.lineWidth = lw; c.strokeStyle = OUT; c.stroke(); } };
    crown(0, -46, 38, 11, PAL.leaf, 2.4);
    crown(-14, -51, 18, 6, PAL.leaf, 2);
    crown(13, -50, 20, 6.5, PAL.leaf, 2);
    crown(-3, -49, 30, 7, PAL.leafMid);
    crown(-10, -53, 12, 3.4, PAL.leafLight); crown(12, -52, 12, 3.2, PAL.leafLight);
    c.fillStyle = 'rgba(42,15,44,0.18)'; c.beginPath(); c.ellipse(lean, -40, 34, 4, 0, 0, Math.PI); c.fill();
  });
}
function bush(v) {
  return spr('bush' + (v % 4), 40, 30, 20, 24, (c) => {
    const s = 0.85 + (v % 4) * 0.08; c.scale(s, s);
    for (const [x, y, r, col] of [[-7, -6, 7.5, '#5d8a2e'], [6, -7, 8.5, PAL.leafMid], [0, -12, 6.5, PAL.leafLight]]) { c.beginPath(); c.arc(x, y, r, 0, Math.PI * 2); c.fillStyle = col; c.fill(); c.lineWidth = 1.8; c.strokeStyle = OUT; c.stroke(); }
    if (v % 2) { c.fillStyle = '#e0533d'; for (const [x, y] of [[-6, -8], [4, -10], [7, -4]]) { c.beginPath(); c.arc(x, y, 1.3, 0, Math.PI * 2); c.fill(); } }
  });
}
function rock(v) {
  return spr('rock' + (v % 3), 44, 30, 22, 24, (c) => {
    const s = 0.9 + (v % 3) * 0.12; c.scale(s, s);
    c.beginPath(); c.moveTo(-15, 0); c.quadraticCurveTo(-17, -12, -6, -15); c.quadraticCurveTo(4, -19, 12, -11); c.quadraticCurveTo(18, -4, 14, 0); c.closePath();
    c.fillStyle = PAL.rock; c.fill(); c.lineWidth = 2; c.strokeStyle = OUT; c.stroke();
    c.beginPath(); c.moveTo(-9, -11); c.quadraticCurveTo(-2, -16, 7, -12); c.lineWidth = 2.6; c.strokeStyle = PAL.rockLight; c.stroke();
    c.beginPath(); c.moveTo(-4, 0); c.quadraticCurveTo(0, -5, 8, -3); c.lineWidth = 1.4; c.strokeStyle = PAL.rockDark; c.stroke();
    if (v % 2) { c.beginPath(); c.moveTo(14, 0); c.quadraticCurveTo(22, -6, 24, 0); c.closePath(); c.fillStyle = PAL.rockDark; c.fill(); c.lineWidth = 1.6; c.strokeStyle = OUT; c.stroke(); }
  });
}
export function drawScenery(c, park, x, y, t, calm) {
  const i = idx(park, x, y), v = park.variant[i], s = park.scen[i];
  const bx = (x + 0.5) * TILE, by = (y + 0.75) * TILE;
  let sp;
  if (s === SC.TREE) {
    sp = acacia(v);
    c.fillStyle = 'rgba(42,15,44,0.18)'; c.beginPath(); c.ellipse(bx + 10, by + 2, 36, 9, 0, 0, Math.PI * 2); c.fill();
    const sway = calm ? 0 : Math.sin(t * 0.9 + v) * 0.012;
    c.save(); c.translate(bx, by); c.rotate(sway); c.drawImage(sp.img, -sp.ox, -sp.oy, sp.w, sp.h); c.restore();
    return;
  }
  if (s === SC.BUSH) sp = bush(v); else if (s === SC.ROCK) sp = rock(v); else return;
  ell(c, bx + 2, by + 1, s === SC.ROCK ? 15 : 11, 3.5, 'rgba(42,15,44,0.2)');
  c.drawImage(sp.img, bx - sp.ox, by - sp.oy, sp.w, sp.h);
}

// how far above its tile a standing thing reaches (for culling)
export const TALLEST = 70;
