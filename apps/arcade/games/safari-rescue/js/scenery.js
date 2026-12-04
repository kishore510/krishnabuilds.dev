// The park's look: terrain pre-rendered into cached chunks (one set per zoom
// level), and live drawing for what changes or moves: trails, fences,
// troughs, trees, swaying grass and glinting water.
import { TILE, T, SC, B, PAL, isFenceCode, PLOT_ORDER, PLOTS } from './data.js';
import { idx, inMap, riverX, RIVER_HALF, START } from './grid.js';
import { OUT, V, canvas, hash, ell, rrect } from './gfx.js';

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
  // each plot's look: the woods are lush and green, the hill red earth
  for (const [look, col] of [['woods', 'rgba(150,180,70,0.42)'], ['kopje', 'rgba(205,120,70,0.2)']]) {
    c.fillStyle = col; c.beginPath();
    for (let y = y0; y < y1; y++) for (let x = x0; x < x1; x++) {
      if (!inMap(park, x, y) || PLOTS[PLOT_ORDER[park.plot[idx(park, x, y)]]].look !== look) continue;
      const v = park.variant[idx(park, x, y)], r = TILE * (0.66 + (v % 5) * 0.03);
      c.moveTo((x + 0.5) * TILE + r, (y + 0.5) * TILE); c.arc((x + 0.5) * TILE, (y + 0.5) * TILE, r, 0, Math.PI * 2);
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
// The drought: the waterhole's rim dries to cracked mud and the water
// shrinks to a puddle in the middle (none at all at the worst).
export function drawDrought(c, park, drought, t) {
  if (drought < 0.02) return;
  const wh = START.waterhole, cx = wh.cx * TILE, cy = wh.cy * TILE, rx = wh.rx * TILE, ry = wh.ry * TILE;
  const left = Math.max(0, 1 - drought);
  c.save();
  c.beginPath(); c.ellipse(cx, cy, rx + 1, ry + 1, 0, 0, Math.PI * 2); c.fillStyle = '#c9a26a'; c.fill();
  c.lineWidth = 2.6; c.strokeStyle = OUT; c.stroke();
  // cracks in the drying mud
  c.clip();
  c.strokeStyle = 'rgba(122,84,48,0.75)'; c.lineWidth = 1.3; c.beginPath();
  for (let k = 0; k < 34; k++) {
    const a = hash(k * 13) * Math.PI * 2, d = 0.25 + hash(k * 7) * 0.8, x = cx + Math.cos(a) * rx * d, y = cy + Math.sin(a) * ry * d;
    c.moveTo(x, y); c.lineTo(x + (hash(k * 3) - 0.5) * 22, y + (hash(k * 5) - 0.5) * 14); c.lineTo(x + (hash(k * 11) - 0.5) * 30, y + (hash(k * 17) - 0.5) * 20);
  }
  c.stroke();
  // a darker damp ring where the water was lately
  if (left > 0.02) {
    c.beginPath(); c.ellipse(cx, cy, rx * Math.min(1, left + 0.18), ry * Math.min(1, left + 0.18), 0, 0, Math.PI * 2); c.fillStyle = '#9a6a3a'; c.fill();
    c.beginPath(); c.ellipse(cx, cy, rx * left, ry * left, 0, 0, Math.PI * 2); c.fillStyle = PAL.water; c.fill(); c.lineWidth = 2.2; c.strokeStyle = OUT; c.stroke();
    c.beginPath(); c.ellipse(cx + 3, cy + 2, rx * left * 0.6, ry * left * 0.5, 0, 0, Math.PI * 2); c.fillStyle = PAL.waterDeep; c.fill();
    const g = (t * 0.4) % 1; c.strokeStyle = 'rgba(255,255,255,0.5)'; c.lineWidth = 1.5; c.beginPath(); c.moveTo(cx - rx * left * 0.4, cy - ry * left * 0.2 + g * 4); c.lineTo(cx - rx * left * 0.15, cy - ry * left * 0.2 + g * 4); c.stroke();
  }
  c.restore();
}
export function drawWaterGlints(c, park, view, t) {
  c.strokeStyle = 'rgba(255,255,255,0.55)'; c.lineWidth = 1.6; c.lineCap = 'round';
  c.beginPath();
  for (let y = view.ty0; y <= view.ty1; y++) for (let x = view.tx0; x <= view.tx1; x++) {
    const i = idx(park, x, y);
    if (park.terrain[i] !== T.WATER || park.build[i] === B.BRIDGE || park.variant[i] % 3 || park.dried[i]) continue;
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

// land you do not own yet: soft diagonal hatching and a dashed boundary
let hatch = null;
export function drawUnowned(c, park, view) {
  if (park.land.size >= PLOT_ORDER.length) return;
  if (!hatch) {
    const k = canvas(24, 24), g = k.getContext('2d');
    g.strokeStyle = 'rgba(42,15,44,0.16)'; g.lineWidth = 4;
    g.beginPath(); for (let d = -24; d <= 48; d += 12) { g.moveTo(d, 0); g.lineTo(d - 24, 24); } g.stroke();
    hatch = c.createPattern(k, 'repeat');
  }
  const mine = (x, y) => !inMap(park, x, y) || park.land.has(PLOT_ORDER[park.plot[idx(park, x, y)]]) || park.terrain[idx(park, x, y)] === T.WATER;
  c.fillStyle = 'rgba(70,40,60,0.10)';
  c.beginPath();
  for (let y = view.ty0; y <= view.ty1; y++) for (let x = view.tx0; x <= view.tx1; x++) if (!mine(x, y)) c.rect(x * TILE, y * TILE, TILE + 0.3, TILE + 0.3);
  c.fill(); c.fillStyle = hatch; c.fill();
  // the edge between two plots (not along the river, which is edge enough)
  c.save(); c.setLineDash([7, 6]); c.lineWidth = 2.4; c.strokeStyle = 'rgba(255,246,223,0.85)'; c.beginPath();
  for (let y = view.ty0; y <= view.ty1; y++) for (let x = view.tx0; x <= view.tx1; x++) {
    if (mine(x, y)) continue;
    const p = park.plot[idx(park, x, y)];
    if (inMap(park, x, y - 1) && park.plot[idx(park, x, y - 1)] !== p && park.terrain[idx(park, x, y - 1)] !== T.WATER) { c.moveTo(x * TILE, y * TILE); c.lineTo((x + 1) * TILE, y * TILE); }
    if (inMap(park, x, y + 1) && park.plot[idx(park, x, y + 1)] !== p && park.terrain[idx(park, x, y + 1)] !== T.WATER) { c.moveTo(x * TILE, (y + 1) * TILE); c.lineTo((x + 1) * TILE, (y + 1) * TILE); }
  }
  c.stroke(); c.restore();
}

// a For sale board on a post
export function drawForSale(c, x, y, cost, t) {
  const bx = (x + 0.5) * TILE, by = (y + 0.8) * TILE, sw = V.calm ? 0 : Math.sin(t * 1.3) * 0.03;
  ell(c, bx + 3, by + 1, 12, 3, 'rgba(42,15,44,0.2)');
  c.save(); c.translate(bx, by);
  c.fillStyle = PAL.woodDark; c.fillRect(-2, -30, 4, 30); c.lineWidth = 1.6; c.strokeStyle = OUT; c.strokeRect(-2, -30, 4, 30);
  c.rotate(sw);
  rrect(c, -22, -48, 44, 22, 4); c.fillStyle = '#fff6df'; c.fill(); c.lineWidth = 2; c.strokeStyle = OUT; c.stroke();
  c.fillStyle = '#e0533d'; c.fillRect(-20, -46, 40, 7);
  c.fillStyle = '#fff'; c.font = '900 6px system-ui, sans-serif'; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText('FOR SALE', 0, -42.3);
  c.fillStyle = OUT; c.font = '900 8px system-ui, sans-serif'; c.fillText('$' + cost.toLocaleString('en-US'), 0, -32);
  c.restore();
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
// where shadows fall (sky.js sets V.sun each frame)
export const sunShadow = (len = 1) => { const s = V.sun || { x: 0.4, len: 6, alpha: 0.22 }; return { dx: s.x * s.len * len, a: s.alpha }; };
const shade = (a) => `rgba(42,15,44,${a.toFixed(3)})`;
const isFence = (park, x, y) => inMap(park, x, y) && isFenceCode(park.build[idx(park, x, y)]);
// Three looks: the standard rail fence, the strong one (stone footings,
// heavy dark posts, three thick rails) and the tall one (high posts and
// three rails, for giraffes). `ghost` previews: { e, s, code }.
const FENCE_LOOK = {
  [B.FENCE]: { post: 14, pw: 5.2, rails: [9, 3.5], rw: 2.4, col: PAL.woodLight, pc: PAL.wood },
  [B.STRONG]: { post: 17, pw: 6.6, rails: [13, 8, 3], rw: 3.4, col: '#8a5a32', pc: PAL.woodDark, stone: true },
  [B.TALL]: { post: 28, pw: 5, rails: [25, 15, 5], rw: 2.2, col: PAL.woodLight, pc: PAL.wood },
};
export function drawFence(c, park, x, y, ghost) {
  const cx = (x + 0.5) * TILE, cy = (y + 0.5) * TILE + 6;
  const code = ghost ? ghost.code || B.FENCE : park.build[idx(park, x, y)];
  const L = FENCE_LOOK[code] || FENCE_LOOK[B.FENCE];
  const E = ghost ? ghost.e : isFence(park, x + 1, y), S = ghost ? ghost.s : isFence(park, x, y + 1);
  c.lineCap = 'round';
  const sh = sunShadow(0.5);
  if (E) { c.fillStyle = shade(sh.a * 0.6); c.fillRect(cx + sh.dx * 0.6, cy - 1, TILE, 2.2); }
  // the rail running down-screen is seen end-on: one stout plank between posts
  if (S) {
    const top = code === B.TALL ? 10 : 7;
    c.beginPath(); c.moveTo(cx, cy - top); c.lineTo(cx, cy + TILE - top);
    c.lineWidth = L.rw * 2 + 3.3; c.strokeStyle = OUT; c.stroke();
    c.lineWidth = L.rw * 1.75; c.strokeStyle = L.col; c.stroke();
    c.lineWidth = 1.2; c.strokeStyle = L.pc; c.beginPath(); c.moveTo(cx + 0.8, cy - top + 2); c.lineTo(cx + 0.8, cy + TILE - top - 2); c.stroke();
  }
  if (E) for (const h of L.rails) {
    c.beginPath(); c.moveTo(cx, cy - h); c.lineTo(cx + TILE, cy - h);
    c.lineWidth = L.rw + 2.2; c.strokeStyle = OUT; c.stroke();
    c.lineWidth = L.rw; c.strokeStyle = L.col; c.stroke();
  }
  // post (and its shadow)
  c.fillStyle = shade(sh.a); c.beginPath(); c.ellipse(cx + 2 + sh.dx, cy + 1, 4.5 + Math.abs(sh.dx) * 0.4, 2, 0, 0, Math.PI * 2); c.fill();
  if (L.stone) { c.beginPath(); c.ellipse(cx, cy - 1, 6, 3.6, 0, 0, Math.PI * 2); c.fillStyle = PAL.rock; c.fill(); c.lineWidth = 1.5; c.strokeStyle = OUT; c.stroke(); }
  rrect(c, cx - L.pw / 2, cy - L.post, L.pw, L.post + 1, 1.6); c.fillStyle = L.pc; c.fill(); c.lineWidth = 1.6; c.strokeStyle = OUT; c.stroke();
  c.fillStyle = code === B.STRONG ? PAL.wood : PAL.woodLight; c.fillRect(cx - L.pw / 2 + 1.4, cy - L.post + 1.5, 1.4, L.post - 3);
  // wear: cracks in the post, then a rail hanging loose
  const wear = ghost || !park.wear ? 0 : park.wear[idx(park, x, y)];
  if (wear >= 0.4) {
    c.strokeStyle = OUT; c.lineWidth = 0.9; c.beginPath(); c.moveTo(cx - 1, cy - L.post + 3); c.lineTo(cx + 1, cy - L.post + 6); c.lineTo(cx - 0.6, cy - L.post + 9); c.stroke();
  }
  if (wear >= 0.75) {
    const h0 = L.rails[0], ex = E ? cx + TILE * 0.45 : cx + 2, ey = cy - h0;
    c.beginPath(); c.moveTo(ex, ey); c.lineTo(ex + 7, ey + h0 * 0.8);
    c.lineWidth = L.rw + 2.2; c.strokeStyle = OUT; c.stroke(); c.lineWidth = L.rw; c.strokeStyle = '#d9b37a'; c.stroke();
    c.fillStyle = PAL.bad; c.beginPath(); c.arc(ex, ey, 1.6, 0, Math.PI * 2); c.fill();
  }
}

export function drawTrough(c, o, t) {
  const x = o.x * TILE, y = o.y * TILE, w = o.w * TILE, h = o.h * TILE;
  const cx = x + w / 2, by = y + h * 0.75;
  { const sh = sunShadow(0.5); c.fillStyle = shade(sh.a); c.beginPath(); c.ellipse(cx + 3 + sh.dx, by + 3, w * 0.48, 5, 0, 0, Math.PI * 2); c.fill(); }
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
// the woods' trees: a fever tree (lime bark, airy crown) or a wild fig
// (a broad, dense crown on a pale buttressed trunk)
function woodTree(v) {
  if (v % 2) return spr('fever' + (v % 6), 110, 110, 55, 100, (c) => {
    const s = 0.9 + (v % 3) * 0.1; c.scale(s, s);
    const br = () => { c.beginPath(); c.moveTo(0, 0); c.lineTo(1, -40); c.lineTo(-12, -62); c.moveTo(1, -40); c.lineTo(15, -66); c.moveTo(0, -30); c.lineTo(-18, -44); };
    br(); c.lineWidth = 7; c.strokeStyle = OUT; c.stroke();
    br(); c.lineWidth = 4; c.strokeStyle = '#c9d65a'; c.stroke();
    const blob = (x, y, rx, ry, col) => { c.beginPath(); c.ellipse(x, y, rx, ry, 0, 0, Math.PI * 2); c.fillStyle = col; c.fill(); c.lineWidth = 2; c.strokeStyle = OUT; c.stroke(); };
    blob(-16, -66, 17, 8, '#6f9a36'); blob(16, -70, 19, 8.5, '#6f9a36'); blob(-20, -46, 12, 6, '#6f9a36'); blob(0, -78, 15, 7, '#8fbf4a');
    c.fillStyle = '#b8d86a'; for (const [x, y] of [[-18, -69], [13, -73], [-2, -81]]) { c.beginPath(); c.ellipse(x, y, 7, 2.4, 0, 0, Math.PI * 2); c.fill(); }
  });
  return spr('fig' + (v % 6), 120, 100, 60, 90, (c) => {
    const s = 0.9 + (v % 3) * 0.1; c.scale(s, s);
    c.beginPath(); c.moveTo(-9, 0); c.quadraticCurveTo(-4, -8, -4, -26); c.lineTo(5, -26); c.quadraticCurveTo(5, -8, 11, 0); c.closePath();
    c.fillStyle = '#b4a690'; c.fill(); c.lineWidth = 2.2; c.strokeStyle = OUT; c.stroke();
    c.beginPath(); c.moveTo(1, -2); c.lineTo(1, -22); c.lineWidth = 1.2; c.strokeStyle = '#8a7c66'; c.stroke();
    const blob = (x, y, r, col, lw) => { c.beginPath(); c.arc(x, y, r, 0, Math.PI * 2); c.fillStyle = col; c.fill(); if (lw) { c.lineWidth = lw; c.strokeStyle = OUT; c.stroke(); } };
    for (const [x, y, r] of [[-24, -38, 15], [22, -38, 16], [-12, -52, 17], [12, -54, 18], [0, -40, 18]]) blob(x, y, r, '#3f6a24', 2.2);
    for (const [x, y, r] of [[-12, -54, 13], [12, -56, 13], [0, -44, 13], [-22, -40, 10], [21, -40, 10]]) blob(x, y, r, PAL.leaf);
    for (const [x, y, r] of [[-14, -59, 6], [9, -61, 7], [-1, -49, 5]]) blob(x, y, r, PAL.leafMid);
    c.fillStyle = '#d9a548'; for (const [x, y] of [[-6, -46], [14, -48], [-18, -42], [4, -58]]) { c.beginPath(); c.arc(x, y, 1.6, 0, Math.PI * 2); c.fill(); }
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
// a dry thorn bush (the rescue missions' fire break)
function thorn(v) {
  return spr('thorn' + (v % 3), 48, 38, 24, 32, (c) => {
    const s = 0.95 + (v % 3) * 0.08; c.scale(s, s);
    for (const [x, y, r, col] of [[-9, -8, 9, '#6b6a3a'], [8, -9, 10, '#7d7a42'], [0, -16, 8, '#8f8a4a']]) { c.beginPath(); c.arc(x, y, r, 0, Math.PI * 2); c.fillStyle = col; c.fill(); c.lineWidth = 1.8; c.strokeStyle = OUT; c.stroke(); }
    c.strokeStyle = OUT; c.lineWidth = 1.2; c.beginPath();
    for (let k = 0; k < 14; k++) { const a = (k / 14) * Math.PI * 2, r = 12 + (k % 3) * 2; c.moveTo(Math.cos(a) * r * 0.8, -10 + Math.sin(a) * r * 0.7); c.lineTo(Math.cos(a) * (r + 4), -10 + Math.sin(a) * (r + 3)); }
    c.stroke();
    c.fillStyle = '#f3e3b0'; for (const [x, y] of [[-12, -10], [3, -20], [12, -6], [-2, -4]]) { c.beginPath(); c.arc(x, y, 1.1, 0, Math.PI * 2); c.fill(); }
  });
}
// the scenery sprites, for the rescue missions
export const sceneSprite = (kind, v) => (kind === 'tree' ? acacia(v) : kind === 'rock' ? rock(v) : kind === 'thorn' ? thorn(v) : bush(v));
export function drawScenery(c, park, x, y, t, calm) {
  const i = idx(park, x, y), v = park.variant[i], s = park.scen[i];
  const bx = (x + 0.5) * TILE, by = (y + 0.75) * TILE;
  let sp;
  if (s === SC.TREE) {
    sp = PLOTS[PLOT_ORDER[park.plot?.[i] || 0]].look === 'woods' && park.extra?.[i] ? woodTree(v) : acacia(v);
    const sh = sunShadow(2.2);
    c.fillStyle = shade(sh.a * 0.85); c.beginPath(); c.ellipse(bx + 6 + sh.dx, by + 2, 36 + Math.abs(sh.dx) * 0.3, 9, 0, 0, Math.PI * 2); c.fill();
    const sway = calm ? 0 : Math.sin(t * 0.9 + v) * 0.012;
    c.save(); c.translate(bx, by); c.rotate(sway); c.drawImage(sp.img, -sp.ox, -sp.oy, sp.w, sp.h); c.restore();
    return;
  }
  if (s === SC.BUSH) sp = bush(v); else if (s === SC.ROCK) sp = rock(v); else return;
  { const sh = sunShadow(0.6); ell(c, bx + 2 + sh.dx, by + 1, (s === SC.ROCK ? 15 : 11) + Math.abs(sh.dx) * 0.3, 3.5, shade(sh.a)); }
  c.drawImage(sp.img, bx - sp.ox, by - sp.oy, sp.w, sp.h);
}

// how far above its tile a standing thing reaches (for culling)
export const TALLEST = 80;

// ---------- the phase-2 builds ----------
// Pools and wallows lie flat on the ground (drawn before anything stands).
export function drawPool(c, o, t) {
  const x = o.x * TILE, y = o.y * TILE, w = o.w * TILE, h = o.h * TILE, cx = x + w / 2, cy = y + h / 2;
  const blob = (pad) => { c.beginPath(); c.ellipse(cx, cy, w / 2 - 3 + pad, h / 2 - 4 + pad, 0, 0, Math.PI * 2); };
  blob(5); c.fillStyle = PAL.mudLight; c.fill();
  // a rim of rounded stones, uneven in size, set into the bank
  for (let k = 0; k < 13; k++) {
    const h1 = hash(k * 3 + o.id), a = (k / 13) * Math.PI * 2 + h1 * 0.3, rx = w / 2 - 1 + h1 * 2, ry = h / 2 - 2 + h1 * 1.5;
    const sx = 5 + h1 * 3.5, sy = 3.4 + hash(k + 9) * 1.6;
    c.beginPath(); c.ellipse(cx + Math.cos(a) * rx, cy + Math.sin(a) * ry, sx, sy, 0, 0, Math.PI * 2);
    c.fillStyle = h1 < 0.33 ? PAL.rockLight : h1 < 0.66 ? PAL.rock : '#b9aa9a'; c.fill(); c.lineWidth = 1.3; c.strokeStyle = OUT; c.stroke();
  }
  blob(0); c.fillStyle = OUT; c.fill();
  blob(-2.4); c.fillStyle = PAL.water; c.fill();
  c.beginPath(); c.ellipse(cx + 5, cy + 4, w * 0.3, h * 0.24, 0, 0, Math.PI * 2); c.fillStyle = PAL.waterDeep; c.fill();
  c.strokeStyle = 'rgba(255,255,255,0.7)'; c.lineWidth = 1.6; c.lineCap = 'round';
  for (let k = 0; k < 3; k++) { const ph = (t * 0.3 + k / 3) % 1, a = Math.sin(ph * Math.PI); c.beginPath(); c.moveTo(x + w * (0.25 + k * 0.2) - 4 * a, y + h * (0.35 + ph * 0.3)); c.lineTo(x + w * (0.25 + k * 0.2) + 4 * a, y + h * (0.35 + ph * 0.3)); c.stroke(); }
}
export function drawWallow(c, o, t) {
  const x = o.x * TILE, y = o.y * TILE, w = o.w * TILE, h = o.h * TILE, cx = x + w / 2, cy = y + h / 2;
  // a low, flat puddle of mud: wide and shallow, darker and glossy where it is wet
  const blob = (sx, sy, pad) => { c.beginPath(); for (let k = 0; k <= 18; k++) { const a = (k / 18) * Math.PI * 2, r = 1 + (hash(k % 18 + o.id * 3) - 0.5) * 0.14; const px = cx + Math.cos(a) * (w / 2 * sx + pad) * r, py = cy + 2 + Math.sin(a) * (h / 2 * sy + pad) * r; if (k) c.lineTo(px, py); else c.moveTo(px, py); } c.closePath(); };
  blob(0.98, 0.72, 3); c.fillStyle = 'rgba(168,116,63,0.45)'; c.fill();
  blob(0.9, 0.62, 0); c.fillStyle = PAL.mud; c.fill(); c.lineWidth = 1.4; c.strokeStyle = 'rgba(42,15,44,0.7)'; c.stroke();
  blob(0.62, 0.4, 0); c.fillStyle = PAL.mudWet; c.fill();
  c.strokeStyle = 'rgba(255,236,200,0.55)'; c.lineWidth = 1.6; c.lineCap = 'round';
  c.beginPath(); c.moveTo(cx - w * 0.22, cy - 2); c.quadraticCurveTo(cx - w * 0.05, cy - 6, cx + w * 0.1, cy - 4); c.stroke();
  c.beginPath(); c.moveTo(cx + w * 0.05, cy + 6); c.lineTo(cx + w * 0.18, cy + 5); c.stroke();
  // hoof prints at the edge
  c.fillStyle = 'rgba(90,55,30,0.5)';
  for (let k = 0; k < 4; k++) { const a = 0.6 + k * 1.4, px = cx + Math.cos(a) * w * 0.4, py = cy + 2 + Math.sin(a) * h * 0.28; c.beginPath(); c.ellipse(px, py, 1.6, 1.1, 0, 0, Math.PI * 2); c.fill(); }
  // slow bubbles
  for (let k = 0; k < 2; k++) { const ph = (t * 0.25 + k * 0.5 + hash(o.id)) % 1; if (ph > 0.6) continue; c.beginPath(); c.arc(cx - 8 + k * 14, cy + 3 - k * 3, 1 + ph * 2.5, 0, Math.PI * 2); c.lineWidth = 1; c.strokeStyle = 'rgba(42,15,44,0.45)'; c.stroke(); }
}

// Standing builds, y-sorted with the animals at their front edge.
export function drawHay(c, o, t) {
  const cx = (o.x + 0.5) * TILE, by = (o.y + 0.78) * TILE, f = Math.max(0, Math.min(1, o.fill ?? 1));
  const sh = sunShadow(0.6);
  c.fillStyle = shade(sh.a); c.beginPath(); c.ellipse(cx + 2 + sh.dx, by + 1, 15 + Math.abs(sh.dx) * 0.3, 4, 0, 0, Math.PI * 2); c.fill();
  // a slatted wooden rack on legs with a little roof
  for (const lx of [-12, 9]) { rrect(c, cx + lx, by - 24, 3.6, 24, 1); c.fillStyle = PAL.woodDark; c.fill(); c.lineWidth = 1.4; c.strokeStyle = OUT; c.stroke(); }
  rrect(c, cx - 12, by - 20, 24, 14, 2); c.fillStyle = 'rgba(122,79,40,0.35)'; c.fill();
  if (f > 0.02) {
    const hh = 3 + 11 * f;
    c.beginPath(); c.moveTo(cx - 11, by - 6); c.lineTo(cx - 11, by - 6 - hh + 2); c.quadraticCurveTo(cx, by - 9 - hh, cx + 11, by - 6 - hh + 2); c.lineTo(cx + 11, by - 6); c.closePath();
    c.fillStyle = '#e9c35a'; c.fill(); c.lineWidth = 1.3; c.strokeStyle = OUT; c.stroke();
    c.strokeStyle = '#b8902e'; c.lineWidth = 0.8; c.beginPath(); for (let k = -9; k < 10; k += 3) { c.moveTo(cx + k, by - 7); c.lineTo(cx + k + 1.5, by - 5 - hh); } c.stroke();
  }
  c.strokeStyle = OUT; c.lineWidth = 3.4; c.beginPath(); for (const k of [-6, 0, 6]) { c.moveTo(cx + k, by - 20); c.lineTo(cx + k, by - 6); } c.stroke();
  c.strokeStyle = PAL.woodLight; c.lineWidth = 1.6; c.stroke();
  rrect(c, cx - 14, by - 7, 28, 4, 1.4); c.fillStyle = PAL.wood; c.fill(); c.lineWidth = 1.4; c.strokeStyle = OUT; c.stroke();
  c.beginPath(); c.moveTo(cx - 17, by - 22); c.lineTo(cx, by - 31); c.lineTo(cx + 17, by - 22); c.closePath(); c.fillStyle = PAL.thatch; c.fill(); c.lineWidth = 1.8; c.strokeStyle = OUT; c.stroke();
  c.strokeStyle = PAL.thatchDark; c.lineWidth = 0.8; c.beginPath(); for (let k = -12; k <= 12; k += 4) { c.moveTo(cx + k * 0.5, by - 29 + Math.abs(k) * 0.15); c.lineTo(cx + k, by - 23); } c.stroke();
}
export function drawBrowse(c, o, t) {
  const cx = (o.x + 0.5) * TILE, by = (o.y + 0.8) * TILE, f = Math.max(0, Math.min(1, o.fill ?? 1));
  const sh = sunShadow(2);
  c.fillStyle = shade(sh.a); c.beginPath(); c.ellipse(cx + sh.dx, by + 1, 6 + Math.abs(sh.dx) * 0.5, 3, 0, 0, Math.PI * 2); c.fill();
  // a tall pole with a crossbar, the branches hung from it
  rrect(c, cx - 2.4, by - 72, 4.8, 73, 1.6); c.fillStyle = PAL.wood; c.fill(); c.lineWidth = 1.5; c.strokeStyle = OUT; c.stroke();
  rrect(c, cx - 14, by - 72, 28, 4, 1.5); c.fillStyle = PAL.woodDark; c.fill(); c.lineWidth = 1.4; c.strokeStyle = OUT; c.stroke();
  const sway = V.calm ? 0 : Math.sin(t * 1.1 + o.id) * 1.2;
  for (const side of [-1, 1]) {
    const hx = cx + side * 10;
    c.strokeStyle = '#3a2a2e'; c.lineWidth = 1; c.beginPath(); c.moveTo(hx, by - 69); c.lineTo(hx + sway, by - 62); c.stroke();
    if (f < 0.03) continue;
    const n = Math.ceil(2 + f * 4), sz = 0.5 + f * 0.5;
    for (let k = 0; k < n; k++) {
      const lx = hx + sway + (hash(k + o.id * 7 + side) - 0.5) * 10 * sz, ly = by - 58 + k * 2.6 * sz;
      c.beginPath(); c.ellipse(lx, ly, 5.5 * sz, 3.6 * sz, (k % 2 - 0.5) * 0.6, 0, Math.PI * 2);
      c.fillStyle = k % 2 ? PAL.leafMid : PAL.leaf; c.fill(); c.lineWidth = 1.1; c.strokeStyle = OUT; c.stroke();
    }
  }
}
// A planted acacia grows from a staked sapling into a full tree.
export function drawPlanted(c, o, g, t) {
  const bx = (o.x + 0.5) * TILE, by = (o.y + 0.75) * TILE;
  const sh = sunShadow(0.8 + g * 1.4);
  if (g < 0.3) {
    const k = 0.4 + g * 2;
    c.fillStyle = shade(sh.a); c.beginPath(); c.ellipse(bx + sh.dx, by + 1, 8 * k + 4, 3, 0, 0, Math.PI * 2); c.fill();
    c.beginPath(); c.ellipse(bx, by, 7, 3, 0, 0, Math.PI * 2); c.fillStyle = PAL.mud; c.fill(); c.lineWidth = 1.2; c.strokeStyle = OUT; c.stroke();
    rrect(c, bx + 4, by - 18, 2.4, 18, 0.8); c.fillStyle = PAL.woodLight; c.fill(); c.lineWidth = 1; c.strokeStyle = OUT; c.stroke();
    c.beginPath(); c.moveTo(bx, by); c.lineTo(bx - 0.5, by - 14 * k); c.lineWidth = 3.4; c.strokeStyle = OUT; c.stroke(); c.lineWidth = 1.6; c.strokeStyle = '#6b4423'; c.stroke();
    for (const [dx, dy] of [[-4, -14], [4, -15], [0, -18]]) { c.beginPath(); c.ellipse(bx + dx * k, by + dy * k, 4.5 * k, 2.2 * k, 0, 0, Math.PI * 2); c.fillStyle = PAL.leafMid; c.fill(); c.lineWidth = 1; c.strokeStyle = OUT; c.stroke(); }
    return;
  }
  const sp = acacia(o.id * 5 + 2), k = 0.45 + 0.55 * g;
  c.fillStyle = shade(sh.a * 0.85); c.beginPath(); c.ellipse(bx + 6 * k + sh.dx, by + 2, 36 * k + Math.abs(sh.dx) * 0.3, 9 * k, 0, 0, Math.PI * 2); c.fill();
  const sway = V.calm ? 0 : Math.sin(t * 0.9 + o.id) * 0.012;
  c.save(); c.translate(bx, by); c.rotate(sway); c.scale(k, k); c.drawImage(sp.img, -sp.ox, -sp.oy, sp.w, sp.h); c.restore();
}
export function drawShelter(c, o, t) {
  const x = o.x * TILE, y = o.y * TILE, w = o.w * TILE, h = o.h * TILE;
  const by = y + h - 6, top = by - 38;
  // the shade it throws (the roof's shadow, with the sun)
  const sh = sunShadow(1.4);
  c.fillStyle = shade(sh.a * 0.9); rrect(c, x + 4 + sh.dx, y + 10, w - 8, h - 14, 10); c.fill();
  for (const px of [x + 8, x + w - 12]) { rrect(c, px, top + 6, 4.5, by - top - 6, 1.4); c.fillStyle = PAL.woodDark; c.fill(); c.lineWidth = 1.5; c.strokeStyle = OUT; c.stroke(); }
  // the thatched roof, a deep eave over the open sides
  c.beginPath(); c.moveTo(x - 6, top + 10); c.quadraticCurveTo(x + w / 2, top - 18, x + w + 6, top + 10); c.lineTo(x + w + 2, top + 16); c.quadraticCurveTo(x + w / 2, top + 10, x - 2, top + 16); c.closePath();
  c.fillStyle = PAL.thatch; c.fill(); c.lineWidth = 2.2; c.strokeStyle = OUT; c.stroke();
  c.strokeStyle = PAL.thatchDark; c.lineWidth = 1;
  c.beginPath(); for (let k = 0; k <= 12; k++) { const px = x - 3 + (w + 6) * k / 12; c.moveTo(px, top + 15); c.lineTo(x + w / 2 + (px - x - w / 2) * 0.5, top - 2); } c.stroke();
  c.strokeStyle = PAL.thatchLight; c.lineWidth = 1.6; c.beginPath(); c.moveTo(x + 6, top + 4); c.quadraticCurveTo(x + w / 2, top - 10, x + w - 6, top + 4); c.stroke();
}
export function drawRocks(c, o, t) {
  const cx = (o.x + 0.5) * TILE, by = (o.y + 0.75) * TILE, sp = rock(2), sp2 = rock(1);
  const sh = sunShadow(0.7);
  ell(c, cx + 2 + sh.dx, by + 1, 17 + Math.abs(sh.dx) * 0.3, 4, shade(sh.a));
  c.drawImage(sp2.img, cx - 10 - sp2.ox * 0.7, by - sp2.oy * 0.7, sp2.w * 0.7, sp2.h * 0.7);
  c.drawImage(sp.img, cx + 2 - sp.ox, by + 1 - sp.oy, sp.w, sp.h);
  // a polished patch where horns have rubbed it smooth
  c.strokeStyle = 'rgba(255,255,255,0.5)'; c.lineWidth = 2; c.beginPath(); c.moveTo(cx - 3, by - 13); c.quadraticCurveTo(cx + 3, by - 16, cx + 8, by - 12); c.stroke();
}

// ---------- the phase-3 builds: for visitors ----------
// The lodge: a thatched timber house with a deep porch, the ticket window
// and its name board. 3 x 2 tiles, its front on the trail.
export function drawLodge(c, o, t) {
  const x = o.x * TILE, y = o.y * TILE, w = o.w * TILE, h = o.h * TILE, by = y + h - 4, cx = x + w / 2;
  const sh = sunShadow(1.2);
  c.fillStyle = shade(sh.a); rrect(c, x + 2 + sh.dx, by - 12, w - 2, 16, 8); c.fill();
  // walls
  rrect(c, x + 8, by - 34, w - 16, 34, 2); c.fillStyle = '#c98a5a'; c.fill(); c.lineWidth = 2; c.strokeStyle = OUT; c.stroke();
  c.strokeStyle = '#a8703f'; c.lineWidth = 1.1; c.beginPath(); for (let k = 1; k < 5; k++) { c.moveTo(x + 10, by - 34 + k * 7); c.lineTo(x + w - 10, by - 34 + k * 7); } c.stroke();
  // windows with shutters, and the door
  for (const wx of [x + 15, x + w - 31]) { rrect(c, wx, by - 27, 16, 11, 1.5); c.fillStyle = '#bfe3f0'; c.fill(); c.lineWidth = 1.5; c.strokeStyle = OUT; c.stroke(); c.beginPath(); c.moveTo(wx + 8, by - 27); c.lineTo(wx + 8, by - 16); c.stroke(); }
  rrect(c, cx - 7, by - 22, 14, 22, 1.5); c.fillStyle = '#6b3f22'; c.fill(); c.lineWidth = 1.6; c.strokeStyle = OUT; c.stroke();
  c.fillStyle = PAL.gold; c.beginPath(); c.arc(cx + 4, by - 11, 1.2, 0, Math.PI * 2); c.fill();
  // porch posts
  for (const px of [x + 5, x + w - 9]) { rrect(c, px, by - 30, 4, 30, 1); c.fillStyle = PAL.woodDark; c.fill(); c.lineWidth = 1.4; c.strokeStyle = OUT; c.stroke(); }
  // the thatched roof
  const top = by - 66;
  c.beginPath(); c.moveTo(x - 8, by - 26); c.lineTo(cx, top); c.lineTo(x + w + 8, by - 26); c.quadraticCurveTo(cx, by - 32, x - 8, by - 26); c.closePath();
  c.fillStyle = PAL.thatch; c.fill(); c.lineWidth = 2.2; c.strokeStyle = OUT; c.stroke();
  c.strokeStyle = PAL.thatchDark; c.lineWidth = 1.2; c.beginPath();
  for (let k = 1; k < 4; k++) { const f = k / 4, yy = top + (by - 28 - top) * f; c.moveTo(cx - (cx - x + 8) * f + 4, yy); c.lineTo(cx + (cx - x + 8) * f - 4, yy); }
  c.stroke();
  c.strokeStyle = PAL.thatchLight; c.lineWidth = 1.6; c.beginPath(); c.moveTo(cx - 4, top + 6); c.lineTo(x + 6, by - 30); c.stroke();
  // the name board
  rrect(c, cx - 22, by - 44, 44, 12, 3); c.fillStyle = PAL.wood; c.fill(); c.lineWidth = 1.6; c.strokeStyle = OUT; c.stroke();
  c.font = '900 8px system-ui, sans-serif'; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillStyle = '#fff6df'; c.fillText('LODGE', cx, by - 37.6);
}
// the gate: two posts and a beam over the trail at the map's edge
export function drawGate(c, gx, gy) {
  const x = gx * TILE, cy = (gy + 0.5) * TILE;
  for (const py of [cy - 20, cy + 16]) {
    const sh = sunShadow(1.4); c.fillStyle = shade(sh.a); c.beginPath(); c.ellipse(x + 10 + sh.dx, py + 1, 6, 2, 0, 0, Math.PI * 2); c.fill();
    rrect(c, x + 6, py - 44, 7, 45, 1.5); c.fillStyle = PAL.woodDark; c.fill(); c.lineWidth = 1.8; c.strokeStyle = OUT; c.stroke();
  }
  // the beam reaches across from the far post to the near one (seen from above-front)
  rrect(c, x + 2, cy - 74, 15, 62, 3); c.fillStyle = PAL.wood; c.fill(); c.lineWidth = 2; c.strokeStyle = OUT; c.stroke();
  c.save(); c.translate(x + 9.5, cy - 43); c.rotate(-Math.PI / 2);
  c.font = '900 8.5px system-ui, sans-serif'; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillStyle = '#fff6df'; c.fillText('SANCTUARY', 0, 0.5);
  c.restore();
}
export function drawKiosk(c, o, t) {
  const x = o.x * TILE, y = o.y * TILE, w = o.w * TILE, by = y + TILE - 3, cx = x + w / 2;
  const sh = sunShadow(1); c.fillStyle = shade(sh.a); rrect(c, x + 4 + sh.dx, by - 6, w - 8, 9, 4); c.fill();
  rrect(c, x + 6, by - 24, w - 12, 24, 2); c.fillStyle = '#fff6df'; c.fill(); c.lineWidth = 2; c.strokeStyle = OUT; c.stroke();
  rrect(c, x + 12, by - 18, w - 24, 8, 1.5); c.fillStyle = '#6b3f22'; c.fill(); c.lineWidth = 1.2; c.strokeStyle = OUT; c.stroke(); // the hatch
  rrect(c, x + 4, by - 11, w - 8, 4, 1); c.fillStyle = PAL.wood; c.fill(); c.lineWidth = 1.4; c.strokeStyle = OUT; c.stroke(); // the counter
  // drinks and a snack on the counter
  for (const [dx, col] of [[-12, '#3fa7c9'], [-7, '#e0533d'], [8, '#f6cf6a']]) { rrect(c, cx + dx, by - 16, 3.4, 5, 1); c.fillStyle = col; c.fill(); c.lineWidth = 0.9; c.strokeStyle = OUT; c.stroke(); }
  // the striped awning
  const ay = by - 30;
  c.beginPath(); c.moveTo(x, ay + 10); c.lineTo(x + w, ay + 10); c.lineTo(x + w - 4, ay); c.lineTo(x + 4, ay); c.closePath(); c.fillStyle = '#e0533d'; c.fill();
  c.fillStyle = '#fff6df'; for (let k = 0; k < 6; k++) { const sx = x + 4 + (w - 8) * (k * 2 + 1) / 12; c.beginPath(); c.moveTo(sx - 2.6, ay); c.lineTo(sx + 2.6, ay); c.lineTo(sx + 3.4, ay + 10); c.lineTo(sx - 3.4, ay + 10); c.closePath(); c.fill(); }
  c.beginPath(); c.moveTo(x, ay + 10); c.lineTo(x + w, ay + 10); c.lineTo(x + w - 4, ay); c.lineTo(x + 4, ay); c.closePath(); c.lineWidth = 2; c.strokeStyle = OUT; c.stroke();
  // scalloped edge
  c.beginPath(); for (let k = 0; k < 8; k++) { const sx = x + k * w / 8; c.moveTo(sx, ay + 10); c.quadraticCurveTo(sx + w / 16, ay + 15, sx + w / 8, ay + 10); } c.fillStyle = '#e0533d'; c.fill(); c.lineWidth = 1.4; c.stroke();
}
export function drawToilets(c, o, t) {
  const x = o.x * TILE, y = o.y * TILE, w = o.w * TILE, by = y + TILE - 3, cx = x + w / 2;
  const sh = sunShadow(1); c.fillStyle = shade(sh.a); rrect(c, x + 4 + sh.dx, by - 6, w - 8, 9, 4); c.fill();
  rrect(c, x + 5, by - 28, w - 10, 28, 2); c.fillStyle = '#a8c9a0'; c.fill(); c.lineWidth = 2; c.strokeStyle = OUT; c.stroke();
  c.strokeStyle = '#86a87e'; c.lineWidth = 1; c.beginPath(); for (let k = 1; k < 4; k++) { c.moveTo(x + 7, by - 28 + k * 7); c.lineTo(x + w - 7, by - 28 + k * 7); } c.stroke();
  for (const dx of [-14, 4]) {
    rrect(c, cx + dx, by - 20, 10, 20, 1.2); c.fillStyle = '#6b3f22'; c.fill(); c.lineWidth = 1.4; c.strokeStyle = OUT; c.stroke();
    c.fillStyle = '#fff6df'; c.beginPath(); c.arc(cx + dx + 5, by - 15, 1.6, 0, Math.PI * 2); c.fill();
    if (dx < 0) { c.beginPath(); c.moveTo(cx + dx + 5, by - 13); c.lineTo(cx + dx + 2.5, by - 7); c.lineTo(cx + dx + 7.5, by - 7); c.closePath(); c.fill(); } else c.fillRect(cx + dx + 3.6, by - 13, 2.8, 6);
  }
  c.beginPath(); c.moveTo(x + 1, by - 26); c.lineTo(x + w - 1, by - 26); c.lineTo(x + w - 6, by - 36); c.lineTo(x + 6, by - 36); c.closePath();
  c.fillStyle = PAL.woodDark; c.fill(); c.lineWidth = 2; c.strokeStyle = OUT; c.stroke();
}
export function drawBench(c, o, t) {
  const cx = (o.x + 0.5) * TILE, by = (o.y + 0.72) * TILE;
  const sh = sunShadow(0.5); c.fillStyle = shade(sh.a); c.beginPath(); c.ellipse(cx + 1 + sh.dx, by + 1, 13, 3, 0, 0, Math.PI * 2); c.fill();
  for (const lx of [-10, 7]) { rrect(c, cx + lx, by - 7, 3, 8, 0.8); c.fillStyle = PAL.woodDark; c.fill(); c.lineWidth = 1.2; c.strokeStyle = OUT; c.stroke(); }
  rrect(c, cx - 13, by - 9, 26, 4, 1.2); c.fillStyle = PAL.wood; c.fill(); c.lineWidth = 1.5; c.strokeStyle = OUT; c.stroke();
  rrect(c, cx - 13, by - 17, 26, 4, 1.2); c.fillStyle = PAL.woodLight; c.fill(); c.lineWidth = 1.5; c.strokeStyle = OUT; c.stroke();
  for (const lx of [-10, 7]) { rrect(c, cx + lx, by - 15, 3, 7, 0.8); c.fillStyle = PAL.woodDark; c.fill(); c.lineWidth = 1.2; c.strokeStyle = OUT; c.stroke(); }
}
export function drawSign(c, o, t) {
  const cx = (o.x + 0.5) * TILE, by = (o.y + 0.75) * TILE;
  const sh = sunShadow(1); c.fillStyle = shade(sh.a); c.beginPath(); c.ellipse(cx + sh.dx, by + 1, 7, 2, 0, 0, Math.PI * 2); c.fill();
  rrect(c, cx - 1.8, by - 22, 3.6, 22, 1); c.fillStyle = PAL.woodDark; c.fill(); c.lineWidth = 1.3; c.strokeStyle = OUT; c.stroke();
  rrect(c, cx - 13, by - 34, 26, 15, 2.5); c.fillStyle = '#2f9e6b'; c.fill(); c.lineWidth = 1.8; c.strokeStyle = OUT; c.stroke();
  // a little zebra-and-tree painting on the board
  c.fillStyle = '#fff6df'; c.beginPath(); c.ellipse(cx - 4, by - 26, 4.6, 2.4, 0, 0, Math.PI * 2); c.fill();
  c.strokeStyle = OUT; c.lineWidth = 0.9; c.beginPath(); for (const k of [-6, -4, -2]) { c.moveTo(cx + k, by - 28); c.lineTo(cx + k, by - 24); } c.stroke();
  c.beginPath(); c.moveTo(cx + 6, by - 22); c.lineTo(cx + 6, by - 28); c.stroke(); c.fillStyle = PAL.leafLight; c.beginPath(); c.ellipse(cx + 6, by - 29, 4, 1.6, 0, 0, Math.PI * 2); c.fill();
}
// the viewing deck lies flat (visitors stand on it), with a rail on the far side
export function drawDeck(c, o, t) {
  const x = o.x * TILE, y = o.y * TILE, w = o.w * TILE, h = o.h * TILE;
  rrect(c, x + 1, y + 2, w - 2, h - 3, 3); c.fillStyle = OUT; c.fill();
  rrect(c, x + 2.5, y + 3, w - 5, h - 6, 2.5); c.fillStyle = '#b9844b'; c.fill();
  c.strokeStyle = '#8f5f30'; c.lineWidth = 1.4; c.beginPath(); for (let k = 1; k < 8; k++) { const px = x + 2.5 + (w - 5) * k / 8; c.moveTo(px, y + 4); c.lineTo(px, y + h - 4); } c.stroke();
  c.fillStyle = '#d8a468'; c.fillRect(x + 3, y + 4, w - 6, 2);
  // rail posts and top rail on the back edge
  c.fillStyle = PAL.woodDark;
  for (let k = 0; k < 5; k++) { const px = x + 4 + (w - 10) * k / 4; rrect(c, px, y - 6, 3, 10, 0.8); c.fill(); c.lineWidth = 1.1; c.strokeStyle = OUT; c.stroke(); }
  rrect(c, x + 2, y - 8, w - 4, 3.6, 1.2); c.fillStyle = PAL.wood; c.fill(); c.lineWidth = 1.4; c.strokeStyle = OUT; c.stroke();
}

// ---------- the phase-4 builds: for rescues ----------
// The vet hut: a white clinic with a green tin roof and a heart on its board,
// and a straw-floored recovery yard on its right where patients rest.
// `part`: 'back' draws the yard floor, the clinic and the back rails;
// 'front' the yard's front rail (drawn after the patients).
export const VET_YARD = { x0: 46, x1: 94, y0: 18, y1: 62 }; // the yard, in world units from the hut's corner
export function drawVet(c, o, t, part = 'back') {
  const x = o.x * TILE, y = o.y * TILE, w = o.w * TILE, h = o.h * TILE, Y = VET_YARD;
  if (part === 'front') {
    const fy = y + Y.y1 - 2;
    for (const px of [x + Y.x0, x + (Y.x0 + Y.x1) / 2, x + Y.x1 - 3]) { rrect(c, px, fy - 12, 3.4, 13, 1); c.fillStyle = PAL.woodDark; c.fill(); c.lineWidth = 1.2; c.strokeStyle = OUT; c.stroke(); }
    rrect(c, x + Y.x0 - 1, fy - 10, Y.x1 - Y.x0 + 1, 3, 1); c.fillStyle = PAL.woodLight; c.fill(); c.lineWidth = 1.3; c.strokeStyle = OUT; c.stroke();
    return;
  }
  const by = y + h - 6, cx = x + 22;
  const sh = sunShadow(1.2);
  c.fillStyle = shade(sh.a); rrect(c, x + 2 + sh.dx, by - 10, 44, 14, 7); c.fill();
  // the yard: straw on the ground, rails at the back and sides
  rrect(c, x + Y.x0, y + Y.y0, Y.x1 - Y.x0, Y.y1 - Y.y0, 4); c.fillStyle = '#ead08c'; c.fill(); c.lineWidth = 1.6; c.strokeStyle = '#c9a85a'; c.stroke();
  c.strokeStyle = '#d4b46a'; c.lineWidth = 1; c.beginPath();
  for (let k = 0; k < 16; k++) { const sx = x + Y.x0 + 4 + ((k * 37) % (Y.x1 - Y.x0 - 8)), sy = y + Y.y0 + 6 + ((k * 23) % (Y.y1 - Y.y0 - 10)); c.moveTo(sx, sy); c.lineTo(sx + 5, sy - 1.5); } c.stroke();
  for (const px of [x + Y.x0, x + (Y.x0 + Y.x1) / 2, x + Y.x1 - 3]) { rrect(c, px, y + Y.y0 - 10, 3.4, 12, 1); c.fillStyle = PAL.woodDark; c.fill(); c.lineWidth = 1.2; c.strokeStyle = OUT; c.stroke(); }
  rrect(c, x + Y.x0 - 1, y + Y.y0 - 8, Y.x1 - Y.x0 + 1, 3, 1); c.fillStyle = PAL.woodLight; c.fill(); c.lineWidth = 1.3; c.strokeStyle = OUT; c.stroke();
  for (const sx of [x + Y.x0, x + Y.x1 - 3]) { c.fillStyle = PAL.woodLight; c.fillRect(sx, y + Y.y0 - 6, 3, Y.y1 - Y.y0); c.lineWidth = 1; c.strokeStyle = OUT; c.strokeRect(sx, y + Y.y0 - 6, 3, Y.y1 - Y.y0); }
  // the clinic
  rrect(c, x + 4, by - 32, 38, 32, 2); c.fillStyle = '#f4efe2'; c.fill(); c.lineWidth = 2; c.strokeStyle = OUT; c.stroke();
  c.strokeStyle = '#d9d2c0'; c.lineWidth = 1; c.beginPath(); for (let k = 1; k < 4; k++) { c.moveTo(x + 6, by - 32 + k * 8); c.lineTo(x + 40, by - 32 + k * 8); } c.stroke();
  rrect(c, x + 8, by - 21, 11, 21, 1.5); c.fillStyle = '#2f9e6b'; c.fill(); c.lineWidth = 1.5; c.strokeStyle = OUT; c.stroke();
  c.fillStyle = PAL.gold; c.beginPath(); c.arc(x + 16.5, by - 10, 1.1, 0, Math.PI * 2); c.fill();
  rrect(c, x + 24, by - 25, 13, 10, 1.5); c.fillStyle = '#bfe3f0'; c.fill(); c.lineWidth = 1.4; c.strokeStyle = OUT; c.stroke();
  c.beginPath(); c.moveTo(x + 30.5, by - 25); c.lineTo(x + 30.5, by - 15); c.stroke();
  // a green tin roof, ridged
  c.beginPath(); c.moveTo(x - 2, by - 30); c.lineTo(x + 6, by - 46); c.lineTo(x + 40, by - 46); c.lineTo(x + 48, by - 30); c.closePath();
  c.fillStyle = '#3fa77a'; c.fill(); c.lineWidth = 2.2; c.strokeStyle = OUT; c.stroke();
  c.strokeStyle = '#2b7f5a'; c.lineWidth = 1.2; c.beginPath(); for (let k = 1; k < 7; k++) { const px = x + 6 + k * 34 / 7; c.moveTo(px, by - 45); c.lineTo(px + (px - x - 23) * 0.24, by - 31); } c.stroke();
  // the board: a heart over a little cross of green
  rrect(c, cx - 11, by - 58, 22, 14, 3); c.fillStyle = '#fff6df'; c.fill(); c.lineWidth = 1.6; c.strokeStyle = OUT; c.stroke();
  c.save(); c.translate(cx, by - 51); c.scale(0.62, 0.62); c.beginPath(); c.moveTo(0, 5); c.bezierCurveTo(-9, -1, -6, -9, 0, -4.5); c.bezierCurveTo(6, -9, 9, -1, 0, 5); c.fillStyle = PAL.pink; c.fill(); c.lineWidth = 1.6; c.strokeStyle = OUT; c.stroke(); c.restore();
  c.fillStyle = PAL.woodDark; c.fillRect(cx - 1, by - 45, 2, 2);
}
// The ranger post: a lookout on stilts with a thatched top, a ladder and a
// radio mast with a flag.
export function drawRanger(c, o, t) {
  const x = o.x * TILE, y = o.y * TILE, w = o.w * TILE, h = o.h * TILE, by = y + h - 6, cx = x + w / 2;
  const sh = sunShadow(1.8);
  c.fillStyle = shade(sh.a * 0.9); rrect(c, x + 6 + sh.dx, by - 8, w - 12, 12, 6); c.fill();
  // stilts and cross-braces
  const top = by - 40;
  for (const px of [x + 12, x + w - 16]) { rrect(c, px, top, 4, by - top, 1.2); c.fillStyle = PAL.woodDark; c.fill(); c.lineWidth = 1.4; c.strokeStyle = OUT; c.stroke(); }
  c.lineWidth = 2.6; c.strokeStyle = OUT; c.beginPath(); c.moveTo(x + 14, by - 4); c.lineTo(x + w - 14, top + 6); c.moveTo(x + w - 14, by - 4); c.lineTo(x + 14, top + 6); c.stroke();
  c.lineWidth = 1.4; c.strokeStyle = PAL.wood; c.stroke();
  // the ladder
  c.lineWidth = 1.6; c.strokeStyle = OUT; c.beginPath(); c.moveTo(cx - 4, by); c.lineTo(cx - 2, top + 4); c.moveTo(cx + 4, by); c.lineTo(cx + 4, top + 4); for (let k = 1; k < 6; k++) { const yy = by - k * 6.5; c.moveTo(cx - 3.6, yy); c.lineTo(cx + 4, yy); } c.stroke();
  // the hut on top
  rrect(c, x + 6, top - 18, w - 12, 20, 2); c.fillStyle = PAL.woodLight; c.fill(); c.lineWidth = 2; c.strokeStyle = OUT; c.stroke();
  rrect(c, x + 12, top - 13, w - 24, 8, 1.5); c.fillStyle = '#3a2a30'; c.fill();
  c.fillStyle = '#5f6f3a'; c.beginPath(); c.arc(cx + 4, top - 9, 3, 0, Math.PI * 2); c.fill(); // a ranger looking out
  rrect(c, x + 3, top - 2, w - 6, 4, 1.4); c.fillStyle = PAL.wood; c.fill(); c.lineWidth = 1.5; c.strokeStyle = OUT; c.stroke();
  c.beginPath(); c.moveTo(x, top - 16); c.lineTo(cx, top - 34); c.lineTo(x + w, top - 16); c.quadraticCurveTo(cx, top - 20, x, top - 16); c.closePath();
  c.fillStyle = PAL.thatch; c.fill(); c.lineWidth = 2.2; c.strokeStyle = OUT; c.stroke();
  c.strokeStyle = PAL.thatchDark; c.lineWidth = 1; c.beginPath(); for (let k = 1; k < 3; k++) { const f = k / 3; c.moveTo(cx - (cx - x) * f + 3, top - 34 + 16 * f); c.lineTo(cx + (cx - x) * f - 3, top - 34 + 16 * f); } c.stroke();
  // the radio mast and its flag
  c.lineWidth = 1.8; c.strokeStyle = OUT; c.beginPath(); c.moveTo(x + w - 8, top - 20); c.lineTo(x + w - 8, top - 56); c.stroke();
  const fl = Math.sin(t * 3) * 2;
  c.beginPath(); c.moveTo(x + w - 8, top - 56); c.quadraticCurveTo(x + w + 2, top - 54 + fl, x + w + 10, top - 52); c.lineTo(x + w - 8, top - 46); c.closePath();
  c.fillStyle = '#2f9e6b'; c.fill(); c.lineWidth = 1.4; c.strokeStyle = OUT; c.stroke();
}
