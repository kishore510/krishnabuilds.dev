// The plan view: the whole plot from straight above, drawn from the same
// grid as the side view. The plot is painted into a cached canvas whenever
// it changes; the selection, the gardener and the pins are drawn live.
import { GRID, P, ALL_BEDS, FEATURES, CROPS, WATER, WILD, WILD_ORDER, MAIN_H, HALF } from './data.js';
import { coverAbove, pondAbove, logsAbove, flowersAbove, siteAbove } from './art-pests.js';
import { bedPests, flowersInBloom } from './pests.js';
import { weedAbove } from './art-weeds.js';
import { V, OUT, ell, stroke, clamp, hash, mix, canvas, text, rrect, pin } from './gfx.js';
import { stageIndex, heightOf, indexOfStage } from './crops.js';
import { bedState, bedsOf, rowsOf } from './plot.js';
import { seasonOf } from './weather.js';
import { structsAbove, raisedAbove } from './art-build.js';
import { perennialsAbove, greenhouseAbove } from './art-site.js';
import { perIn } from './perennials.js';
import { PER_SLOTS } from './data.js';

export const PU = 16, MARGIN = 26; // plan units per cell, and the margin round the plot
export const MAP_W = GRID.W * PU + MARGIN * 2;
// the map grows by the half plot's rows once it is yours
export let MAP_H = MAIN_H * PU + MARGIN * 2;
let ROWS = MAIN_H;
export function setPlanRows(n) { if (n === ROWS) return false; ROWS = n; MAP_H = n * PU + MARGIN * 2; return true; }
export const PV = { x: MAP_W / 2, y: MAP_H / 2, z: 1, top: 46, left: 0 };

export function fitZoom() { return Math.min((V.w - PV.left - 20 * V.s) / MAP_W, (V.h - PV.top - 16 * V.s) / MAP_H); }
export function clampPlan() {
  const zf = fitZoom();
  PV.z = clamp(PV.z, zf, zf * 3);
  const vw = (V.w - PV.left) / PV.z, vh = (V.h - PV.top) / PV.z;
  PV.x = vw >= MAP_W ? MAP_W / 2 : clamp(PV.x, vw / 2, MAP_W - vw / 2);
  PV.y = vh >= MAP_H ? MAP_H / 2 : clamp(PV.y, vh / 2, MAP_H - vh / 2);
}
const cx = () => PV.left + (V.w - PV.left) / 2, cy = () => PV.top + (V.h - PV.top) / 2;
export const planToScreen = (mx, my) => ({ x: (mx - PV.x) * PV.z + cx(), y: (my - PV.y) * PV.z + cy() });
export const screenToPlan = (sx, sy) => ({ x: (sx - cx()) / PV.z + PV.x, y: (sy - cy()) / PV.z + PV.y });
export function screenToCell(sx, sy) {
  const m = screenToPlan(sx, sy);
  const x = Math.floor((m.x - MARGIN) / PU), y = Math.floor((m.y - MARGIN) / PU);
  return x >= 0 && y >= 0 && x < GRID.W && y < ROWS ? { x, y, fx: (m.x - MARGIN) / PU } : null;
}
export function zoomPlanAt(z, sx, sy) {
  const before = screenToPlan(sx, sy);
  PV.z = z; clampPlan();
  const after = screenToPlan(sx, sy);
  PV.x += before.x - after.x; PV.y += before.y - after.y;
  clampPlan();
}

let cache = null, cacheKey = '';
export function invalidatePlan() { cacheKey = ''; }

function paint(S, k) {
  const c = k.getContext('2d'), q = k.width / MAP_W, season = seasonOf(S.week), winter = season === 'winter';
  c.setTransform(q, 0, 0, q, 0, 0);
  // the grass round and between everything, mown in stripes
  c.fillStyle = winter ? '#8a9a52' : P.grass; c.fillRect(0, 0, MAP_W, MAP_H);
  for (let x = 0; x < MAP_W; x += 24) { c.fillStyle = 'rgba(255,255,255,.05)'; c.fillRect(x, 0, 12, MAP_H); }
  c.save(); c.translate(MARGIN, MARGIN);
  // the boundary: a dashed line round the plot
  c.setLineDash([6, 5]); c.strokeStyle = 'rgba(251,243,223,.8)'; c.lineWidth = 2; c.strokeRect(-6, -6, GRID.W * PU + 12, MAIN_H * PU + 12); c.setLineDash([]);
  // the main path, worn
  c.fillStyle = mix(winter ? '#8a9a52' : P.grass, P.path, 0.55); c.fillRect(0, 9 * PU + 2, GRID.W * PU, 2 * PU - 4);
  for (let i = 0; i < 60; i++) ell(c, hash(i) * GRID.W * PU, 9 * PU + 4 + hash(i * 3) * (2 * PU - 8), 1.6, 1.1, P.pathDk);
  if (ROWS > MAIN_H) halfAbove(c, S, winter);
  // beds, cell by cell
  for (const b of bedsOf(S)) {
    for (let y = b.y0; y <= b.y1; y++) for (let x = b.x0; x <= b.x1; x++) cellTop(c, S.cells[y * GRID.W + x], x, y, winter);
    c.beginPath(); c.rect(b.x0 * PU, b.y0 * PU, (b.x1 - b.x0 + 1) * PU, (b.y1 - b.y0 + 1) * PU); stroke(c, 2);
    if (S.raised?.includes(b.id)) raisedAbove(c, b, PU);
  }
  // drills
  for (const d of S.drills) { c.beginPath(); c.moveTo(d.x0 * PU, (d.y + 0.5) * PU); c.lineTo(d.x1 * PU, (d.y + 0.5) * PU); stroke(c, 2.2, '#4a3020'); }
  // couch shoots: tufts of grass
  for (const kk of S.couch) for (const s of kk.shoots) tuft(c, s * PU, (kk.y + 0.5) * PU + (hash(s * 7) - 0.5) * 6, winter, s);
  // weeds and plants from above
  for (const w of S.weeds) weedAbove(c, w, w.x * PU, (w.y + 0.5) * PU + (hash(w.id * 3) - 0.5) * 7, winter);
  for (const p of S.plants) cropAbove(c, p);
  // beer traps, then nets and fleece over their rows
  for (const t of S.traps || []) { ell(c, t.x * PU, (t.y + 0.5) * PU, 3, 3, '#d9d4c4', 1.2); if (t.beer) ell(c, t.x * PU, (t.y + 0.5) * PU, 1.8, 1.8, '#c98a2a'); }
  for (const cv of S.covers || []) { const b = ALL_BEDS.find((q) => q.id === cv.bed); coverAbove(c, b.x0 * PU, cv.y * PU, (b.x1 - b.x0 + 1) * PU, PU, cv.kind); }
  // the shed, butt, compost and perennials
  for (const f of FEATURES) feature(c, f, S, season);
  structsAbove(c, S, PU);
  perennialsAbove(c, S, PU, S.week, winter); greenhouseAbove(c, S, PU);
  // the wild corners, built or waiting
  for (const id of WILD_ORDER) {
    const w = WILD[id], x = w.x0 * PU, y = w.y0 * PU, ww = (w.x1 - w.x0 + 1) * PU, hh = (w.y1 - w.y0 + 1) * PU;
    if (!S.wild?.[id]) { siteAbove(c, x, y, ww, hh); continue; }
    if (id === 'pond') pondAbove(c, x, y, ww, hh, S.wild.frogs, winter);
    else if (id === 'logs') logsAbove(c, x, y, ww, hh);
    else flowersAbove(c, x, y, ww, hh, flowersInBloom(S), winter);
  }
  c.restore();
}

function cellTop(c, cell, x, y, winter) {
  const x0 = x * PU, y0 = y * PU;
  let col = cell.state === 'turf' ? (winter ? '#7b8a48' : P.grassDk) : cell.state === 'rough' ? mix(P.turfSoil, P.soil, 0.5) : P.soil;
  if (cell.state === 'dug' && cell.loose > 0) col = mix(col, P.tilth, 0.4);
  if (cell.state !== 'turf' && cell.moist < 0.3) col = mix(col, P.dry, 0.5);
  c.fillStyle = col; c.fillRect(x0, y0, PU, PU);
  if (cell.state === 'turf') {
    c.beginPath(); for (let i = 0; i < 6; i++) { const px = x0 + hash(x * 7 + y * 13 + i) * PU, py = y0 + hash(x * 3 + y * 5 + i * 9) * PU; c.moveTo(px, py); c.lineTo(px + 2, py - 4); } stroke(c, 1.3, winter ? '#9aa65a' : P.grass);
  } else for (let i = 0; i < 3; i++) ell(c, x0 + hash(x * 5 + y * 3 + i) * PU, y0 + hash(x + y * 7 + i * 3) * PU, 1.8, 1.4, mix(col, '#c09060', 0.35));
  if (cell.mulch > 0) {
    c.fillStyle = '#3b2616'; c.fillRect(x0 + 1, y0 + 2, PU - 2, PU - 4);
    for (let i = 0; i < 5; i++) ell(c, x0 + 2 + hash(x * 9 + y + i) * (PU - 4), y0 + 3 + hash(x + y * 3 + i * 7) * (PU - 6), 1.4, 0.9, '#6a5030');
  }
}
function tuft(c, x, y, winter, seed) {
  c.beginPath();
  for (let i = 0; i < 6; i++) { const a = (i / 6) * Math.PI * 2 + hash(seed + i); c.moveTo(x, y); c.lineTo(x + Math.cos(a) * 5, y + Math.sin(a) * 5); }
  c.lineCap = 'round'; c.lineWidth = 3.4; c.strokeStyle = OUT; c.stroke(); c.lineWidth = 1.8; c.strokeStyle = winter ? '#a8b462' : P.couch; c.stroke();
}
// each crop from above, by its habit: leaves round the centre, sized by height
function cropAbove(c, p) {
  const x = p.x * PU, y = (p.y + 0.5) * PU, si = stageIndex(p), k = CROPS[p.crop];
  if (p.dead) return;
  if (si <= 1) { ell(c, x, y, 1.6, 1.3, '#c9b98a', 0.8); return; }
  const maxH = Math.max(...k.stages.map((s) => s.h)), over = p.stage === 'over' || p.bolt;
  const col = over ? '#8a7a3a' : k.col, lt = mix(col, '#ffffff', 0.25), dk = mix(col, '#000000', 0.2);
  const f = Math.min(1, heightOf(p) / maxH);
  if (p.crop === 'onion') { for (let i = 0; i < 4; i++) { const a = i * 1.6 + p.v; c.beginPath(); c.moveTo(x, y); c.lineTo(x + Math.cos(a) * (2 + f * 5), y + Math.sin(a) * (2 + f * 5)); stroke(c, 2.6, OUT); stroke(c, 1.3, col); } if (si >= 6) ell(c, x, y, 2.4, 2.4, '#d9b46a', 0.8); return; }
  if (p.crop === 'carrot' || p.crop === 'parsnip') { const r = 1.5 + f * 5; for (let i = 0; i < 7; i++) { const a = i * 0.9 + p.v; ell(c, x + Math.cos(a) * r * 0.5, y + Math.sin(a) * r * 0.5, r * 0.5, r * 0.18, i % 2 ? col : lt, 0.6, a); } return; }
  const big = { courgette: 9, potato: 8, cabbage: 7, kale: 7, runner: 6, lettuce: 5, beet: 4.5, pea: 4, bean: 6 }[p.crop] || 5;
  const r = 1.8 + f * big;
  const n = p.crop === 'cabbage' || p.crop === 'lettuce' ? 7 : 6;
  for (let i = 0; i < n; i++) { const a = i * (6.28 / n) + p.v; ell(c, x + Math.cos(a) * r * 0.55, y + Math.sin(a) * r * 0.55, r * 0.55, r * (p.crop === 'kale' ? 0.25 : 0.34), i % 2 ? col : lt, 0.9, a); }
  if (p.crop === 'cabbage' && si >= 5) ell(c, x, y, r * 0.45, r * 0.45, lt, 0.9);
  else if (p.crop === 'beet') ell(c, x, y, 1.6, 1.6, '#8a2a4a', 0.7);
  else ell(c, x, y, Math.max(1, r * 0.22), Math.max(1, r * 0.22), dk, 0.6);
  if (si === indexOfStage(p.crop, 'flowering')) {
    const fl = { runner: '#d8543a', courgette: '#f2c23a', potato: '#fbf7ee', pea: '#fbf7ee', bean: '#fbf7ee' }[p.crop];
    if (fl) for (let i = 0; i < 3; i++) ell(c, x + Math.cos(i * 2 + p.v) * r * 0.45, y + Math.sin(i * 2 + p.v) * r * 0.45, 1.4, 1.4, fl, 0.6);
  }
}
function feature(c, f, S, season) {
  const x0 = f.x0 * PU, y0 = f.y0 * PU, w = (f.x1 - f.x0 + 1) * PU, h = (f.y1 - f.y0 + 1) * PU;
  if (f.kind === 'shed') {
    c.fillStyle = 'rgba(0,0,0,.18)'; c.fillRect(x0 + 4, y0 + 4, w, h);
    c.beginPath(); c.rect(x0, y0, w, h); c.fillStyle = '#4a4248'; c.fill(); stroke(c, 2);
    c.beginPath(); c.moveTo(x0, y0 + h / 2); c.lineTo(x0 + w, y0 + h / 2); stroke(c, 2, '#6a6068');
    for (let x = x0 + 8; x < x0 + w; x += 8) { c.beginPath(); c.moveTo(x, y0 + 2); c.lineTo(x, y0 + h - 2); stroke(c, 0.8, '#5a5258'); }
    label(c, x0 + w / 2, y0 - 9, 'Plot 14');
  } else if (f.kind === 'butt') {
    ell(c, x0 + PU / 2, y0 + PU, 8, 8, '#3f6b4a', 2); ell(c, x0 + PU / 2, y0 + PU, 5, 5, mix('#3f6b4a', P.water, S.butt), 1.2);
  } else if (f.kind === 'compost') {
    const bw = w / 3;
    for (let i = 0; i < 3; i++) {
      c.beginPath(); c.rect(x0 + i * bw + 2, y0 + 4, bw - 4, h - 8); c.fillStyle = ['#7d8a42', '#6a4a2a', '#4a3020'][i]; c.fill(); stroke(c, 2.4, P.woodDk); stroke(c, 1);
      for (let j = 0; j < 5; j++) { const px = x0 + i * bw + 6 + hash(i * 5 + j) * (bw - 12), py = y0 + 8 + hash(j * 3 + i) * (h - 16); c.beginPath(); c.moveTo(px, py); c.lineTo(px + 3, py - 3); stroke(c, 1.4, i ? '#8a6a44' : '#a8c060'); }
    }
    label(c, x0 + w / 2, y0 + h + 8, 'Compost');
  } else if (f.kind === 'perennial' && f.y0 < 9) label(c, x0 + w / 2, y0 - 9, 'Perennials');
}
// plot 14a, the half plot below: its own dashed boundary and a path along its top
function halfAbove(c, S, winter) {
  const y0 = HALF.y0 * PU, h = (HALF.y1 - HALF.y0 + 1) * PU;
  c.fillStyle = mix(winter ? '#8a9a52' : P.grass, P.path, 0.4); c.fillRect(0, y0 + 3, GRID.W * PU, PU - 6);
  c.setLineDash([6, 5]); c.strokeStyle = 'rgba(251,243,223,.8)'; c.lineWidth = 2; c.strokeRect(HALF.beds[0].x0 * PU - 14, y0 + PU - 6, (HALF.beds[2].x1 - HALF.beds[0].x0 + 1) * PU + 28, h - PU + 12); c.setLineDash([]);
  label(c, (HALF.beds[0].x0 - 3) * PU, y0 + PU * 2.2, 'Plot 14a');
  void S;
}
// a name tag; `k` scales it so its text stays at least 11 px on screen
function label(c, x, y, s, k = 1) {
  const fs = 9 * k;
  c.font = `800 ${fs}px system-ui, sans-serif`;
  const w = c.measureText(s).width + 12 * k;
  rrect(c, x - w / 2, y - 7 * k, w, 14 * k, 7 * k); c.fillStyle = P.cream; c.fill(); stroke(c, 1.4 * Math.min(1.4, k));
  text(c, s, x, y + 0.5 * k, fs, OUT, 'center', 800);
}

// ---------- draw ----------
export function drawPlan(c, A) {
  const { S } = A, dpr = V.dpr;
  // the half plot taken (or a save without it loaded): fit the new map
  if (setPlanRows(rowsOf(S))) { cacheKey = ''; PV.z = 0; clampPlan(); }
  const z = PV.z;
  const q = Math.min(4, Math.max(1, Math.ceil(z * dpr * 2) / 2));
  const key = `${A.ver}|${q}|${S.week}`;
  if (key !== cacheKey) { cache = cache && cache.width === Math.ceil(MAP_W * q) && cache.height === Math.ceil(MAP_H * q) ? cache : canvas(MAP_W * q, MAP_H * q); paint(S, cache); cacheKey = key; }
  c.setTransform(dpr, 0, 0, dpr, 0, 0);
  c.fillStyle = '#5f7a3a'; c.fillRect(0, 0, V.w, V.h);
  const o = planToScreen(0, 0);
  c.drawImage(cache, o.x, o.y, MAP_W * z, MAP_H * z);
  // bed names and their pins
  c.save(); c.translate(o.x, o.y); c.scale(z, z); c.translate(MARGIN, MARGIN);
  const lk = Math.max(1, (11 * V.s) / (9 * z));
  for (const b of bedsOf(S)) {
    const st = bedState(S, b), plants = S.plants.filter((p) => p.x >= b.x0 && p.x < b.x1 + 1 && p.y >= b.y0 && p.y <= b.y1);
    const kinds = [...new Set(plants.map((p) => p.crop))];
    const name = kinds.length > 1 ? 'Mixed' : kinds.length ? CROPS[kinds[0]].name.replace('Broad bean', 'Beans').replace('Runner bean', 'Runners') : st.dug > 0.5 ? 'Dug' : st.dug > 0 ? 'Started' : b.id > 10 ? 'Rough' : 'Uncleared';
    const top = b.y0 < 9 || b.y0 > MAIN_H, lx = (b.x0 + b.x1 + 1) / 2 * PU, ly = top ? (b.y1 + 1) * PU + 1 : b.y0 * PU - 1;
    label(c, lx, ly, `${b.id} · ${name}`, lk);
  }
  // the selected row
  if (A.sel) {
    const b = A.sel.bed;
    c.setLineDash([4, 3]); c.lineWidth = 2.2; c.strokeStyle = P.cream;
    c.strokeRect(b.x0 * PU - 1, A.sel.y * PU + 1, (b.x1 - b.x0 + 1) * PU + 2, PU - 2); c.setLineDash([]);
    c.strokeStyle = OUT; c.lineWidth = 1; c.strokeRect(b.x0 * PU - 2.5, A.sel.y * PU - 0.5, (b.x1 - b.x0 + 1) * PU + 5, PU + 1);
  }
  // the wild corners: a + to build, or a name once built
  for (const id of WILD_ORDER) {
    const w = WILD[id], mx = (w.x0 + w.x1 + 1) / 2 * PU, my = (w.y0 + w.y1 + 1) / 2 * PU;
    if (S.wild?.[id]) { if (id !== 'flowers') label(c, mx, id === 'pond' ? w.y0 * PU - 2 : (w.y1 + 1) * PU + 8, w.name, lk * 0.9); }
    else { const r = 6 * lk; ell(c, mx, my, r, r, P.cream, 1.4); c.beginPath(); c.moveTo(mx - r * 0.5, my); c.lineTo(mx + r * 0.5, my); c.moveTo(mx, my - r * 0.5); c.lineTo(mx, my + r * 0.5); stroke(c, 1.6 * Math.min(1.4, lk)); }
  }
  // empty perennial beds: a + to plant one
  for (const sl of PER_SLOTS) {
    if (perIn(S, sl.id)) continue;
    const mx = (sl.x0 + sl.x1 + 1) / 2 * PU, my = (sl.y0 + sl.y1 + 1) / 2 * PU, r = 4.5 * lk;
    ell(c, mx, my, r, r, P.cream, 1.2); c.beginPath(); c.moveTo(mx - r * 0.5, my); c.lineTo(mx + r * 0.5, my); c.moveTo(mx, my - r * 0.5); c.lineTo(mx, my + r * 0.5); stroke(c, 1.4 * Math.min(1.4, lk));
  }
  // the gardener, from above: a cap on shoulders
  const gx = (A.gx ?? S.visit.x) * PU, gy = 9.9 * PU;
  ell(c, gx, gy + 2, 7, 5, 'rgba(0,0,0,.2)');
  ell(c, gx, gy, 7, 5.5, '#d99a2b', 1.6); ell(c, gx + 1, gy, 4.2, 4.2, '#3f6f9a', 1.4); ell(c, gx + 4.6, gy, 2.2, 3, '#2f5577', 1);
  c.restore();
  // pins over beds with trouble
  for (const b of bedsOf(S)) {
    const st = bedState(S, b);
    const waiting = S.plants.some((p) => p.x >= b.x0 && p.x < b.x1 + 1 && p.y >= b.y0 && p.y <= b.y1 && stageIndex(p) <= 1);
    const snapped = S.couch.some((k) => k.snapped && k.x0 >= b.x0 && k.x0 <= b.x1 + 1 && k.y >= b.y0 && k.y <= b.y1);
    const inBed = (o) => o.x >= b.x0 && o.x < b.x1 + 1 && o.y >= b.y0 && o.y <= b.y1;
    const seeding = S.weeds.some((w) => inBed(w) && w.top && (w.stage === 'seeding' || w.stage === 'flowering'));
    const thirsty = S.plants.some((p) => inBed(p) && stageIndex(p) >= 2 && S.cells[p.y * GRID.W + Math.floor(p.x)].moist < WATER.wiltAt);
    const ready = S.plants.some((p) => inBed(p) && p.stage === 'ready');
    const bp = bedPests(S, b);
    const p = planToScreen(MARGIN + ((b.x0 + b.x1 + 1) / 2) * PU, MARGIN + (b.y0 + 2) * PU);
    if (thirsty) pin(c, p.x, p.y, P.water, 'drop', V.s * 0.85);
    else if (bp.blight) pin(c, p.x, p.y, P.bad, 'leaf', V.s * 0.85);
    else if (bp.stripped || bp.cats >= 2 || bp.fly) pin(c, p.x, p.y, P.bad, 'bug', V.s * 0.85);
    else if (seeding) pin(c, p.x, p.y, P.bad, '!', V.s * 0.85);
    else if (bp.aph || bp.cats) pin(c, p.x, p.y, P.warn, 'bug', V.s * 0.85);
    else if (bp.out >= 3) pin(c, p.x, p.y, P.warn, 'slug', V.s * 0.85);
    else if (st.weedy >= 1 / 3 && st.dug > 0.2) pin(c, p.x, p.y, P.bad, '!', V.s * 0.85);
    else if (snapped) pin(c, p.x, p.y, P.bad, 'root', V.s * 0.85);
    else if (ready) pin(c, p.x, p.y, P.good, '✓', V.s * 0.85);
    else if (waiting) pin(c, p.x, p.y, P.warn, 'seed', V.s * 0.85);
  }
}
