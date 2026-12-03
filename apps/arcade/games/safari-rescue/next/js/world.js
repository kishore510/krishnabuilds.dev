// The live scene: camera, drawing order, the build ghost and the loupe,
// selection, problem pins and hit testing.
import { TILE, B, SC, TOOLS, ZEBRA, PAL } from './data.js';
import { idx, inMap, tileOf, plan, thingAt } from './grid.js';
import { toWorld, toScreen } from './camera.js';
import { V, OUT, rrect, text, canvas, clamp } from './gfx.js';
import { drawGround, groundLevel, drawWaterGlints, drawTallGrass, drawHabitats, drawTrails, drawFence, drawTrough, drawScenery, TALLEST } from './scenery.js';
import { drawZebra } from './zebra.js';
import { drawFx, dust } from './fx.js';

export const S = {
  park: null, herd: null, cam: { x: 0, y: 0, z: 1 },
  time: 0, speed: 1, sel: null, follow: null, pins: [],
  tool: null, ghost: null, // ghost: { tool, cells: plan cells, cost, finger: {x, y} screen }
};

export function viewRect() {
  const { cam } = S, a = toWorld(cam, V.w, V.h, 0, 0), b = toWorld(cam, V.w, V.h, V.w, V.h), p = S.park;
  return {
    x0: a.x, y0: a.y, x1: b.x, y1: b.y,
    tx0: Math.max(0, Math.floor(a.x / TILE) - 1), ty0: Math.max(0, Math.floor(a.y / TILE) - 1),
    tx1: Math.min(p.w - 1, Math.floor(b.x / TILE) + 1), ty1: Math.min(p.h - 1, Math.floor((b.y + TALLEST) / TILE) + 1),
  };
}

// what to tint and preview while building
function drawGhostTiles(c) {
  const g = S.ghost; if (!g) return;
  const t = TOOLS[g.tool];
  if (g.tool === 'path') {
    const ok = g.cells.filter((k) => k.ok).map((k) => [k.x, k.y]);
    if (ok.length) drawTrails(c, S.park, { tx0: 0, ty0: 0, tx1: -2, ty1: -2 }, ok);
  }
  for (const cell of g.cells) {
    c.fillStyle = cell.ok ? 'rgba(127,194,74,0.32)' : 'rgba(224,83,61,0.45)';
    c.strokeStyle = cell.ok ? '#3f7a1e' : '#a8261a';
    c.lineWidth = 2;
    rrect(c, cell.x * TILE + 1.5, cell.y * TILE + 1.5, t.w * TILE - 3, t.h * TILE - 3, 6); c.fill(); c.stroke();
  }
}
function ghostStanders(list) {
  const g = S.ghost; if (!g) return;
  const okSet = new Set(g.cells.filter((k) => k.ok).map((k) => k.y * S.park.w + k.x));
  for (const cell of g.cells) {
    if (!cell.ok) continue;
    if (g.tool === 'fence') {
      const p = S.park, isF = (x, y) => okSet.has(y * p.w + x) || (inMap(p, x, y) && p.build[idx(p, x, y)] === B.FENCE);
      list.push({ y: (cell.y + 0.5) * TILE + 6.1, draw: (c) => { c.globalAlpha = 0.85; drawFence(c, p, cell.x, cell.y, { e: isF(cell.x + 1, cell.y), s: isF(cell.x, cell.y + 1) }); c.globalAlpha = 1; } });
    } else if (g.tool === 'trough') {
      list.push({ y: (cell.y + 0.75) * TILE + 0.1, draw: (c) => { c.globalAlpha = 0.85; drawTrough(c, { x: cell.x, y: cell.y, w: 2, h: 1 }, V.t); c.globalAlpha = 1; } });
    }
  }
}

function selectionBox(c) {
  const s = S.sel; if (!s) return;
  let x, y, w, h;
  if (s.kind === 'animal') { const a = s.a, sc = a.foal ? 0.72 : 1; x = a.x - 26 * sc; y = a.y - 44 * sc; w = 52 * sc; h = 50 * sc; }
  else { x = s.x * TILE; y = s.y * TILE; w = s.w * TILE; h = s.h * TILE; if (s.kind === 'tree') { x -= 30; y -= 52; w += 60; h += 58; } }
  const dash = (V.t * 18) % 10;
  c.save(); c.setLineDash([6, 4]); c.lineDashOffset = -dash; c.lineWidth = 2.5 / Math.min(1.5, S.cam.z) * 1.2; c.strokeStyle = '#fff6df';
  rrect(c, x, y, w, h, 8); c.stroke(); c.restore();
}

export function drawScene(dt) {
  const c = V.ctx, { cam, park } = S;
  c.setTransform(V.dpr, 0, 0, V.dpr, 0, 0);
  c.fillStyle = '#c99a55'; c.fillRect(0, 0, V.w, V.h);
  const view = viewRect();
  c.save();
  c.translate(V.w / 2, V.h / 2); c.scale(cam.z, cam.z); c.translate(-cam.x, -cam.y);
  drawGround(c, park, view, groundLevel(cam.z, V.dpr));
  drawHabitats(c, park, view);
  drawWaterGlints(c, park, view, V.t);
  drawTrails(c, park, view);
  drawGhostTiles(c);
  drawTallGrass(c, park, view, V.t, V.calm);
  // everything that stands up, back to front
  const list = [];
  for (let y = view.ty0; y <= view.ty1; y++) for (let x = view.tx0; x <= view.tx1; x++) {
    const i = idx(park, x, y);
    if (park.scen[i]) list.push({ y: (y + 0.75) * TILE, draw: (k) => drawScenery(k, park, x, y, V.t, V.calm) });
    if (park.build[i] === B.FENCE) list.push({ y: (y + 0.5) * TILE + 6, draw: (k) => drawFence(k, park, x, y) });
  }
  for (const o of park.objects.values()) if (o.kind === 'trough' && o.x + o.w >= view.tx0 && o.x <= view.tx1 && o.y >= view.ty0 && o.y <= view.ty1) list.push({ y: (o.y + 0.75) * TILE, draw: (k) => drawTrough(k, o, V.t) });
  const zt = S.time;
  for (const a of S.herd.animals) {
    if (a.x < view.x0 - 40 || a.x > view.x1 + 40 || a.y < view.y0 - 10 || a.y > view.y1 + 60) continue;
    list.push({ y: a.y, draw: (k) => drawZebra(k, a, zt, dt * S.speed, ZEBRA.walk, ZEBRA.run) });
    if (a.speed > 45 && Math.random() < dt * 14) dust(a.x - a.face * 8, a.y, a.face);
  }
  ghostStanders(list);
  list.sort((p, q) => p.y - q.y);
  for (const e of list) e.draw(c);
  selectionBox(c);
  drawFx(c, cam.z);
  c.restore();
  drawPins(c);
  if (S.ghost && S.ghost.finger) drawLoupe(c);
}

// ---------- problem pins ----------
export function refreshPins() {
  const pins = [], as = S.herd.animals;
  const avg = (k) => as.reduce((s, a) => s + a[k], 0) / Math.max(1, as.length);
  const worst = (k) => as.reduce((m, a) => (a[k] < m[k] ? a : m), as[0]);
  if (as.length && avg('thirst') < 0.38) pins.push({ id: 'thirst', a: worst('thirst'), col: PAL.water, icon: '!', label: 'Zebras thirsty' });
  else if (as.length && avg('hunger') < 0.35) pins.push({ id: 'hunger', a: worst('hunger'), col: PAL.ok, icon: '!', label: 'Zebras hungry' });
  if (as.length && !S.herd.info.drink.length) pins.push({ id: 'nowater', a: as[0], col: PAL.bad, icon: '!', label: 'No water!' });
  S.pins = pins;
}
function pinPos(p) { return toScreen(S.cam, V.w, V.h, p.a.x, p.a.y - 40); }
function drawPins(c) {
  for (const p of S.pins) {
    const s = pinPos(p), bob = V.calm ? 0 : Math.sin(V.t * 4) * 2;
    const x = s.x, y = s.y + bob;
    c.save(); c.translate(x, y);
    c.beginPath(); c.moveTo(0, 0); c.lineTo(-7, -12); c.arc(0, -18, 12, Math.PI * 0.8, Math.PI * 0.2); c.closePath();
    c.fillStyle = p.col; c.fill(); c.lineWidth = 2.4; c.strokeStyle = OUT; c.stroke();
    text(c, p.icon, 0, -18, 14, '#fff');
    c.font = '800 11.5px system-ui, sans-serif';
    const w = c.measureText(p.label).width + 16;
    rrect(c, 15, -36, w, 20, 10); c.fillStyle = '#fff6df'; c.fill(); c.lineWidth = 1.8; c.strokeStyle = OUT; c.stroke();
    text(c, p.label, 15 + w / 2, -26, 11.5, OUT, 'center', 800);
    c.restore();
  }
}

// ---------- the loupe: a magnified look under the finger while building ----------
let loupeK = null;
function drawLoupe(c) {
  const f = S.ghost.finger, R = 50, mag = 2;
  if (!loupeK) loupeK = canvas(1, 1);
  const px = Math.round(R * 2 * V.dpr);
  if (loupeK.width !== px) { loupeK.width = px; loupeK.height = px; }
  const lc = loupeK.getContext('2d');
  // copy the area under the finger from the main canvas, magnified
  const src = R / mag;
  lc.clearRect(0, 0, px, px);
  lc.drawImage(c.canvas, (f.x - src) * V.dpr, (f.y - src) * V.dpr, src * 2 * V.dpr, src * 2 * V.dpr, 0, 0, px, px);
  let lx = f.x, ly = f.y - R - 46;
  if (ly - R < 46) ly = f.y + R + 46;
  lx = clamp(lx, R + 6, V.w - R - 6);
  c.save();
  c.beginPath(); c.arc(lx + 3, ly + 4, R + 3, 0, Math.PI * 2); c.fillStyle = OUT; c.fill();
  c.save(); c.beginPath(); c.arc(lx, ly, R, 0, Math.PI * 2); c.clip();
  c.drawImage(loupeK, lx - R, ly - R, R * 2, R * 2);
  c.restore();
  c.beginPath(); c.arc(lx, ly, R, 0, Math.PI * 2); c.lineWidth = 3; c.strokeStyle = OUT; c.stroke();
  c.beginPath(); c.arc(lx, ly, R - 3, 0, Math.PI * 2); c.lineWidth = 2; c.strokeStyle = '#fff6df'; c.stroke();
  // crosshair and the cost
  c.strokeStyle = 'rgba(42,15,44,0.6)'; c.lineWidth = 1.5; c.beginPath(); c.moveTo(lx - 7, ly); c.lineTo(lx + 7, ly); c.moveTo(lx, ly - 7); c.lineTo(lx, ly + 7); c.stroke();
  const g = S.ghost, ok = g.cells.some((k) => k.ok);
  const label = ok ? `$${g.cost.toLocaleString()}` : (g.cells.find((k) => !k.ok)?.why || '');
  if (label) {
    c.font = '900 12px system-ui, sans-serif';
    const w = c.measureText(label).width + 16;
    rrect(c, lx - w / 2, ly + R - 12, w, 22, 11); c.fillStyle = ok ? '#2f9e6b' : '#e0533d'; c.fill(); c.lineWidth = 2; c.strokeStyle = OUT; c.stroke();
    text(c, label, lx, ly + R - 1, 12, '#fff');
  }
  c.restore();
}

// ---------- hit testing ----------
export function hitTest(sx, sy) {
  for (const p of S.pins) { const s = pinPos(p); if (Math.hypot(sx - s.x, sy - (s.y - 18)) < 24 || (sx > s.x + 12 && sx < s.x + 140 && Math.abs(sy - (s.y - 26)) < 16)) return { kind: 'pin', pin: p }; }
  const w = toWorld(S.cam, V.w, V.h, sx, sy), slack = 12 / S.cam.z;
  let best = null, bd = 1e9;
  for (const a of S.herd.animals) {
    const sc = a.foal ? 0.75 : 1;
    if (Math.abs(w.x - a.x) < 22 * sc + slack && w.y > a.y - 42 * sc - slack && w.y < a.y + 6 + slack) {
      const d = Math.hypot(w.x - a.x, (w.y - (a.y - 18)) * 0.8);
      if (d < bd) { bd = d; best = a; }
    }
  }
  if (best) return { kind: 'animal', a: best };
  const t = tileOf(w.x, w.y);
  // a tree's crown hangs over the tiles above it
  for (let dy = 1; dy <= 2; dy++) if (inMap(S.park, t.x, t.y + dy) && S.park.scen[idx(S.park, t.x, t.y + dy)] === SC.TREE) {
    const cx = (t.x + 0.5) * TILE, cy = (t.y + dy + 0.75) * TILE - 46;
    if (Math.abs(w.x - cx) < 36 && Math.abs(w.y - cy) < 14) return { ...thingAt(S.park, t.x, t.y + dy) };
  }
  const th = thingAt(S.park, t.x, t.y);
  return th || null;
}

export function ghostPlan(tool, cells, finger) {
  const p = plan(S.park, tool, cells);
  S.ghost = { tool, cells: p.cells, cost: p.cost, finger };
  return p;
}
