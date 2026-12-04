// The live scene: camera, drawing order, the build ghost and the loupe,
// the sky's light and weather, selection, problem pins and hit testing.
import { TILE, B, SC, TOOLS, PAL, SPECIES, DAY_SECONDS, isFenceCode, PLOTS, PLOT_ORDER } from './data.js';
import { idx, inMap, tileOf, plan, thingAt, growth } from './grid.js';
import { problems } from './animals.js';
import { toWorld, toScreen } from './camera.js';
import { V, OUT, rrect, text, canvas, clamp, hash } from './gfx.js';
import { drawGround, groundLevel, drawWaterGlints, drawTallGrass, drawHabitats, drawTrails, drawFence, drawTrough, drawScenery, drawPool, drawWallow, drawHay, drawBrowse, drawPlanted, drawShelter, drawRocks, drawLodge, drawGate, drawKiosk, drawToilets, drawBench, drawSign, drawDeck, drawVet, drawRanger, VET_YARD, TALLEST, drawUnowned, drawForSale, drawDrought } from './scenery.js';
import { drawJeep } from './jeep.js';
import { drawPerson, farPerson, FAR_ZOOM, drawBubbles } from './people.js';
import { START } from './grid.js';
import { moodSummary } from './visitors.js';
import { drawAnimal } from './beasts.js';
import { drawFx, dust, splash, puff } from './fx.js';

export const S = {
  park: null, zoo: null, crowd: null, crew: null, econ: null, cam: { x: 0, y: 0, z: 1 }, sky: null,
  time: 0, speed: 1, sel: null, follow: null, pins: [],
  tool: null, ghost: null, // ghost: { tool, cells: plan cells, cost, finger: {x, y} screen }
  placing: null,           // { kind: 'arrive', species } or { kind: 'move', a }: the next tap on a habitat
  rescue: null,            // rescues.js: the call, the vet hut's patients, the book
  wild: null,              // seasons.js: the migrating herd passing through
  seasons: null,           // seasons.js: what has been announced
  home: null,              // the jeep driving a rescue home: { x, y, face, wheel, speed, ids }
};

export function viewRect() {
  const { cam } = S, a = toWorld(cam, V.w, V.h, 0, 0), b = toWorld(cam, V.w, V.h, V.w, V.h), p = S.park;
  return {
    x0: a.x, y0: a.y, x1: b.x, y1: b.y,
    tx0: Math.max(0, Math.floor(a.x / TILE) - 2), ty0: Math.max(0, Math.floor(a.y / TILE) - 1),
    tx1: Math.min(p.w - 1, Math.floor(b.x / TILE) + 1), ty1: Math.min(p.h - 1, Math.floor((b.y + TALLEST) / TILE) + 1),
  };
}

// ---------- objects ----------
const FLAT = { pool: drawPool, wallow: drawWallow, deck: drawDeck };
const STAND = { trough: drawTrough, hay: drawHay, browse: drawBrowse, shelter: drawShelter, rocks: drawRocks, lodge: drawLodge, kiosk: drawKiosk, toilets: drawToilets, bench: drawBench, sign: drawSign, vet: drawVet, ranger: drawRanger };
function drawObject(c, o, t) {
  if (o.kind === 'tree') drawPlanted(c, o, growth(o, S.time, DAY_SECONDS), t);
  else (STAND[o.kind] || FLAT[o.kind])?.(c, o, t);
}
const objFront = (o) => (o.kind === 'vet' ? o.y * TILE + 4 : o.kind === 'ranger' ? (o.y + o.h) * TILE - 6 : o.kind === 'shelter' ? (o.y + o.h) * TILE - 6 : o.kind === 'lodge' ? (o.y + o.h) * TILE - 5 : (o.y + o.h - 0.25) * TILE);
const inView = (o, v) => o.x + o.w >= v.tx0 - 1 && o.x <= v.tx1 + 1 && o.y + o.h >= v.ty0 && o.y <= v.ty1 + 1;

// what to tint and preview while building
function drawGhostTiles(c) {
  const g = S.ghost; if (!g) return;
  const t = TOOLS[g.tool];
  if (g.tool === 'path') {
    const ok = g.cells.filter((k) => k.ok).map((k) => [k.x, k.y]);
    if (ok.length) drawTrails(c, S.park, { tx0: 0, ty0: 0, tx1: -2, ty1: -2 }, ok);
  }
  for (const cell of g.cells) {
    // clearing an area: tiles with nothing on them are only outlined
    if (t.clear && !cell.ok && cell.why === 'Nothing to clear') { c.strokeStyle = 'rgba(255,246,223,0.5)'; c.lineWidth = 1.5; rrect(c, cell.x * TILE + 3, cell.y * TILE + 3, TILE - 6, TILE - 6, 5); c.stroke(); continue; }
    c.fillStyle = cell.ok ? 'rgba(127,194,74,0.32)' : 'rgba(224,83,61,0.45)';
    c.strokeStyle = cell.ok ? '#3f7a1e' : '#a8261a';
    c.lineWidth = 2;
    rrect(c, cell.x * TILE + 1.5, cell.y * TILE + 1.5, t.w * TILE - 3, t.h * TILE - 3, 6); c.fill(); c.stroke();
    if (cell.ok && FLAT[g.tool]) { c.globalAlpha = 0.8; FLAT[g.tool](c, { x: cell.x, y: cell.y, w: t.w, h: t.h, id: 1 }, V.t); c.globalAlpha = 1; }
  }
}
function ghostStanders(list) {
  const g = S.ghost; if (!g) return;
  const t = TOOLS[g.tool], p = S.park;
  const okSet = new Set(g.cells.filter((k) => k.ok).map((k) => k.y * p.w + k.x));
  for (const cell of g.cells) {
    if (!cell.ok) continue;
    if (t.line && g.tool !== 'path') {
      const isF = (x, y) => okSet.has(y * p.w + x) || (inMap(p, x, y) && isFenceCode(p.build[idx(p, x, y)]));
      list.push({ y: (cell.y + 0.5) * TILE + 6.1, draw: (c) => { c.globalAlpha = 0.85; drawFence(c, p, cell.x, cell.y, { e: isF(cell.x + 1, cell.y), s: isF(cell.x, cell.y + 1), code: t.code }); c.globalAlpha = 1; } });
    } else if (t.obj && !FLAT[g.tool]) {
      const o = { kind: g.tool, x: cell.x, y: cell.y, w: t.w, h: t.h, id: 1, fill: 1, born: S.time };
      list.push({ y: objFront(o) + 0.1, draw: (c) => { c.globalAlpha = 0.85; drawObject(c, g.tool === 'tree' ? { ...o, born: S.time - DAY_SECONDS * 0.8 } : o, V.t); c.globalAlpha = 1; } });
    }
  }
}

// ---------- selection ----------
function animalBox(a) {
  const b = SPECIES[a.species].box, k = a.calf ? 0.62 : 1;
  return { x: a.x - (b.w / 2) * k, y: a.y - b.h * k, w: b.w * k, h: b.h * k + 6 };
}
function selectionBox(c) {
  const s = S.sel; if (!s) return;
  let x, y, w, h;
  if (s.kind === 'animal') ({ x, y, w, h } = animalBox(s.a));
  else if (s.kind === 'visitor' || s.kind === 'staff') { const p = s.p; if (p.hidden) return; x = p.x - 8; y = p.y - 28; w = 16; h = 31; }
  else {
    x = s.x * TILE; y = s.y * TILE; w = (s.w || 1) * TILE; h = (s.h || 1) * TILE;
    if (s.kind === 'tree' || s.kind === 'browse') { x -= 30; y -= 52; w += 60; h += 58; }
    if (s.kind === 'shelter') { y -= 30; h += 30; }
    if (s.kind === 'lodge') { x -= 8; y -= 40; w += 16; h += 40; }
    if (s.kind === 'kiosk' || s.kind === 'toilets' || s.kind === 'sign') { y -= 18; h += 18; }
  }
  const dash = (V.t * 18) % 10;
  c.save(); c.setLineDash([6, 4]); c.lineDashOffset = -dash; c.lineWidth = 2.5 / Math.min(1.5, S.cam.z) * 1.2; c.strokeStyle = '#fff6df';
  rrect(c, x, y, w, h, 8); c.stroke(); c.restore();
}
// while choosing a habitat for arrivals or a move: tint the closed ones
function drawPlacing(c, view) {
  if (!S.placing) return;
  const reg = S.park.regions, pulse = 0.18 + Math.sin(V.t * 4) * 0.06;
  c.fillStyle = `rgba(122,79,194,${pulse.toFixed(3)})`;
  c.beginPath();
  for (let y = view.ty0; y <= view.ty1; y++) for (let x = view.tx0; x <= view.tx1; x++) {
    const r = reg.id[idx(S.park, x, y)];
    if (r >= 0 && !reg.open[r]) c.rect(x * TILE, y * TILE, TILE + 0.3, TILE + 0.3);
  }
  c.fill();
}

// ---------- the sky: light, cloud shadows, rain, shimmer, fireflies, birds ----------
function cloudShadows(c, view, sky) {
  if (sky.cloud < 0.05 || V.calm && sky.cloud < 0.3) return;
  const drift = S.time * (8 + sky.wind * 22);
  c.fillStyle = `rgba(42,15,44,${(0.1 * sky.cloud * (1 - sky.night)).toFixed(3)})`;
  c.beginPath();
  const cell = 420;
  const gx0 = Math.floor((view.x0 - drift) / cell) - 1, gx1 = Math.floor((view.x1 - drift) / cell) + 1;
  const gy0 = Math.floor(view.y0 / cell) - 1, gy1 = Math.floor(view.y1 / cell) + 1;
  for (let gy = gy0; gy <= gy1; gy++) for (let gx = gx0; gx <= gx1; gx++) {
    const h = hash(gx * 91 + gy * 37);
    if (h > 0.35 + sky.cloud * 0.6) continue;
    const cx = gx * cell + drift + hash(gx + gy * 7) * cell, cy = gy * cell + hash(gx * 3 + gy) * cell, r = 90 + h * 120;
    c.moveTo(cx + r, cy); c.ellipse(cx, cy, r, r * 0.55, 0, 0, Math.PI * 2);
    c.moveTo(cx + r * 0.9 + 60, cy + 20); c.ellipse(cx + 60, cy + 20, r * 0.7, r * 0.4, 0, 0, Math.PI * 2);
  }
  c.fill();
}
// the light over everything, multiplied in
function drawLight(c, sky) {
  const [r, g, b] = sky.light;
  if (r > 250 && g > 250 && b > 250) return;
  c.save(); c.globalCompositeOperation = 'multiply';
  c.fillStyle = `rgb(${r},${g},${b})`; c.fillRect(0, 0, V.w, V.h);
  c.restore();
  if (sky.night > 0.3) {
    // a soft vignette darkens the corners at night
    const gr = c.createRadialGradient(V.w / 2, V.h / 2, V.h * 0.3, V.w / 2, V.h / 2, V.w * 0.7);
    gr.addColorStop(0, 'rgba(20,10,40,0)'); gr.addColorStop(1, `rgba(20,10,40,${(0.35 * sky.night).toFixed(3)})`);
    c.fillStyle = gr; c.fillRect(0, 0, V.w, V.h);
  }
}
function drawRain(c, sky) {
  if (sky.rain < 0.03) return;
  const n = Math.round((V.calm ? 40 : 160) * sky.rain), slant = 0.25 + sky.wind * 0.3;
  c.strokeStyle = 'rgba(220,235,255,0.5)'; c.lineWidth = 1.2; c.lineCap = 'round';
  c.beginPath();
  for (let i = 0; i < n; i++) {
    const h = hash(i * 13.1), sp = 520 + h * 260, len = 10 + h * 8;
    const y = ((hash(i * 7.7) * V.h + V.t * sp) % (V.h + 40)) - 20, x = (hash(i * 3.3) * (V.w + 80) + y * slant) % (V.w + 80) - 40;
    c.moveTo(x, y); c.lineTo(x - len * slant, y - len);
  }
  c.stroke();
  c.fillStyle = `rgba(200,215,240,${(0.08 * sky.rain).toFixed(3)})`; c.fillRect(0, 0, V.w, V.h);
}
function drawShimmer(c, sky) {
  if (!sky.shimmer || V.calm) return;
  c.fillStyle = 'rgba(255,240,200,0.05)';
  for (let k = 0; k < 4; k++) { const y = ((V.t * 18 + k * V.h / 4) % V.h); c.fillRect(0, y, V.w, 6 + Math.sin(V.t * 3 + k) * 3); }
}
function drawFireflies(c, sky) {
  if (sky.night < 0.5 || sky.rain > 0.2) return;
  const n = V.calm ? 8 : 26, a = (sky.night - 0.5) * 2;
  for (let i = 0; i < n; i++) {
    const h = hash(i * 5.1), x = (hash(i * 2.3) * V.w + Math.sin(V.t * 0.4 + i) * 30), y = V.h * 0.25 + hash(i * 9.7) * V.h * 0.7 + Math.cos(V.t * 0.5 + i * 2) * 14;
    const glow = Math.max(0, Math.sin(V.t * (1.2 + h) + i * 3));
    if (glow < 0.2) continue;
    c.fillStyle = `rgba(255,240,140,${(glow * a * 0.25).toFixed(3)})`; c.beginPath(); c.arc(x, y, 6, 0, Math.PI * 2); c.fill();
    c.fillStyle = `rgba(255,250,200,${(glow * a).toFixed(3)})`; c.beginPath(); c.arc(x, y, 1.6, 0, Math.PI * 2); c.fill();
  }
}
// a skein of birds crossing the sky now and then, in daylight
function drawFlock(c, sky) {
  if (sky.night > 0.5 || sky.rain > 0.3) return;
  const period = 38, k = (V.t % period) / period, id = Math.floor(V.t / period);
  if (hash(id) < 0.45) return;
  const dir = hash(id + 3) < 0.5 ? 1 : -1, y0 = V.h * (0.12 + hash(id + 5) * 0.35);
  const x0 = dir > 0 ? -60 + k * (V.w + 160) : V.w + 60 - k * (V.w + 160);
  c.strokeStyle = 'rgba(42,15,44,0.7)'; c.lineWidth = 1.6; c.lineCap = 'round';
  c.beginPath();
  for (let i = 0; i < 7; i++) {
    const bx = x0 - dir * Math.abs(i - 3) * 14 - dir * i * 2, by = y0 + Math.abs(i - 3) * 8 + i * 2, f = Math.sin(V.t * 9 + i) * 3;
    c.moveTo(bx - 5, by - f); c.quadraticCurveTo(bx - 2, by - 3, bx, by); c.quadraticCurveTo(bx + 2, by - 3, bx + 5, by - f);
  }
  c.stroke();
}
// cattle egrets pick at the grass round grazing animals
function egret(c, x, y, t, seed) {
  const peck = Math.max(0, Math.sin(t * 3 + seed)) ** 4, face = seed % 2 ? 1 : -1;
  c.save(); c.translate(x, y); c.scale(face, 1);
  c.fillStyle = 'rgba(42,15,44,0.18)'; c.beginPath(); c.ellipse(0, 0.5, 3.5, 1.2, 0, 0, Math.PI * 2); c.fill();
  c.strokeStyle = '#3a2a2e'; c.lineWidth = 0.7; c.beginPath(); c.moveTo(-0.5, 0); c.lineTo(-0.2, -3.5); c.moveTo(0.8, 0); c.lineTo(0.6, -3.5); c.stroke();
  c.beginPath(); c.ellipse(0, -5.4, 3.2, 2.2, -0.2, 0, Math.PI * 2); c.fillStyle = '#fbf7ee'; c.fill(); c.lineWidth = 0.9; c.strokeStyle = OUT; c.stroke();
  const hx = 2.6 + peck * 1.5, hy = -7.4 + peck * 5;
  c.beginPath(); c.moveTo(1.8, -6); c.lineTo(hx, hy); c.lineWidth = 1.6; c.strokeStyle = OUT; c.stroke(); c.lineWidth = 0.8; c.strokeStyle = '#fbf7ee'; c.stroke();
  c.fillStyle = '#e9b54a'; c.beginPath(); c.moveTo(hx, hy - 0.6); c.lineTo(hx + 2.4, hy + 0.6); c.lineTo(hx, hy + 0.6); c.closePath(); c.fill();
  c.restore();
}

// ---------- the scene ----------
export function drawScene(dt) {
  const c = V.ctx, { cam, park } = S, sky = S.sky;
  V.sun = sky.sun;
  c.setTransform(V.dpr, 0, 0, V.dpr, 0, 0);
  c.fillStyle = '#c99a55'; c.fillRect(0, 0, V.w, V.h);
  const view = viewRect();
  c.save();
  c.translate(V.w / 2, V.h / 2); c.scale(cam.z, cam.z); c.translate(-cam.x, -cam.y);
  drawGround(c, park, view, groundLevel(cam.z, V.dpr));
  drawDrought(c, park, sky.drought, V.t);
  // the wet season greens the grass up
  if (sky.green > 0.01) { c.fillStyle = `rgba(120,170,60,${(sky.green * 0.2).toFixed(3)})`; c.fillRect(view.x0, view.y0, view.x1 - view.x0, view.y1 - view.y0); }
  drawHabitats(c, park, view);
  drawWaterGlints(c, park, view, V.t);
  drawTrails(c, park, view);
  drawUnowned(c, park, view);
  for (const o of park.objects.values()) if (FLAT[o.kind] && inView(o, view)) FLAT[o.kind](c, o, V.t);
  drawPlacing(c, view);
  drawGhostTiles(c);
  drawTallGrass(c, park, view, V.t, V.calm);
  // everything that stands up, back to front
  const list = [];
  for (let y = view.ty0; y <= view.ty1; y++) for (let x = view.tx0; x <= view.tx1; x++) {
    const i = idx(park, x, y);
    if (park.scen[i]) list.push({ y: (y + 0.75) * TILE, draw: (k) => drawScenery(k, park, x, y, V.t, V.calm) });
    if (isFenceCode(park.build[i])) list.push({ y: (y + 0.5) * TILE + 6, draw: (k) => drawFence(k, park, x, y) });
  }
  for (const o of park.objects.values()) if (STAND[o.kind] || o.kind === 'tree') if (inView(o, view)) list.push({ y: objFront(o), draw: (k) => drawObject(k, o, V.t) });
  const zt = S.time, sdt = dt * S.speed;
  for (const a of S.zoo.animals) {
    if (a.x < view.x0 - 60 || a.x > view.x1 + 60 || a.y < view.y0 - 10 || a.y > view.y1 + 110) continue;
    list.push({ y: a.y, draw: (k) => drawAnimal(k, a, zt, sdt) });
    if (!sdt) continue;
    if (a.speed > SPECIES[a.species].walk * 2 && Math.random() < sdt * 14) dust(a.x - a.face * 8, a.y, a.face);
    if (a.state === 'spray' && a.tip && Math.random() < sdt * 22) splash(a.tip.x, a.tip.y, a.face);
    if (a.state === 'dust' && a.tip && Math.random() < sdt * 10) puff(a.tip.x, a.tip.y - 4, 3, '#e3c38a');
    if (a.state === 'wallow' && Math.random() < sdt * 1.5) puff(a.x + (Math.random() - 0.5) * 20, a.y, 2, '#a8743f');
    if (a.state === 'graze' && !a.calf && (a.species === 'zebra' || a.species === 'elephant' || a.species === 'rhino') && a.seed % 3 === 0 && sky.night < 0.5) {
      const ex = a.x + a.face * (a.species === 'zebra' ? 22 : 38), ey = a.y + 4 + (a.seed % 5);
      list.push({ y: ey, draw: (k) => egret(k, ex, ey, zt, a.seed) });
    }
  }
  // the vet hut's patients in its yard, and its front rail
  for (const o of park.objects.values()) if (o.kind === 'vet' && inView(o, view)) {
    patientsIn(o).forEach(({ a, x, y, k }) => list.push({ y: o.y * TILE + 5 + y / 100, draw: (c2) => drawPatient(c2, a, x, y, k, zt, sdt) }));
    list.push({ y: (o.y + o.h) * TILE - 1, draw: (c2) => drawVet(c2, o, V.t, 'front') });
  }
  for (const id of PLOT_ORDER) { const P = PLOTS[id]; if (P.sign && !park.land.has(id) && P.sign.x >= view.tx0 - 1 && P.sign.x <= view.tx1 + 1 && P.sign.y >= view.ty0 - 1 && P.sign.y <= view.ty1 + 2) list.push({ y: (P.sign.y + 0.8) * TILE, draw: (k) => drawForSale(k, P.sign.x, P.sign.y, P.cost, V.t) }); }
  // the migration passing through, and anything else wild
  if (S.wild) for (const a of S.wild) {
    if (a.x < view.x0 - 60 || a.x > view.x1 + 60 || a.y < view.y0 - 10 || a.y > view.y1 + 110) continue;
    list.push({ y: a.y, draw: (k) => drawAnimal(k, a, zt, sdt) });
    if (sdt && a.speed > 30 && Math.random() < sdt * 6) dust(a.x - a.face * 8, a.y, a.face);
  }
  if (S.home) list.push({ y: S.home.y, draw: (c2) => drawJeep(c2, S.home, V.t, { scale: 0.72, cargo: true }) });
  // the gate, visitors and staff
  if (START.gate.x >= view.tx0 - 1 && START.gate.y >= view.ty0 && START.gate.y <= view.ty1 + 2) list.push({ y: (START.gate.y + 0.5) * TILE + 16.5, draw: (k) => drawGate(k, START.gate.x, START.gate.y) });
  const inV = (p) => p.x > view.x0 - 20 && p.x < view.x1 + 20 && p.y > view.y0 - 4 && p.y < view.y1 + 40;
  // zoomed far out, people are a few pixels tall: a simple figure does (phase 6 performance pass)
  const person = S.cam.z < FAR_ZOOM ? farPerson : drawPerson;
  if (S.crowd) for (const v of S.crowd.list) if (!v.hidden && v.state !== 'gone' && inV(v)) list.push({ y: v.y, draw: (k) => person(k, v, V.t) });
  if (S.crew) for (const p of S.crew.list) if (inV(p)) list.push({ y: p.y, draw: (k) => person(k, p, V.t, p.kind) });
  ghostStanders(list);
  list.sort((p, q) => p.y - q.y);
  for (const e of list) e.draw(c);
  cloudShadows(c, view, sky);
  selectionBox(c);
  drawFx(c, cam.z);
  c.restore();
  drawLight(c, sky);
  drawFireflies(c, sky);
  drawShimmer(c, sky);
  drawFlock(c, sky);
  drawRain(c, sky);
  bubbles(c);
  drawPins(c);
  if (S.ghost && S.ghost.finger) drawLoupe(c);
}

// ---------- the vet hut's yard ----------
// Where each patient rests (up to four in view; the card lists them all).
export function patientsIn(o) {
  const R = S.rescue; if (!R || !R.ward.length) return [];
  const hide = S.home ? S.home.ids : null, Y = VET_YARD;
  const list = R.ward.filter((a) => !hide || !hide.has(a.id)).slice(0, 4);
  const slots = [[0.3, 0.42], [0.76, 0.52], [0.36, 0.86], [0.8, 0.94]];
  return list.map((a, i) => ({ a, x: o.x * TILE + Y.x0 + (Y.x1 - Y.x0) * slots[i][0], y: o.y * TILE + Y.y0 + (Y.y1 - Y.y0) * slots[i][1], k: a.calf ? 0.62 : a.species === 'elephant' || a.species === 'rhino' || a.species === 'giraffe' ? 0.46 : 0.58 }));
}
function drawPatient(c, a, x, y, k, t, dt) {
  // they rest and blink; the sickest lie down
  a.blink = (a.blink ?? 2) - dt; if (a.blink < -0.14) a.blink = 1.5 + Math.random() * 3;
  a.state = a.ward.heal < 0.5 && !a.calf ? 'rest' : 'idle'; a.lie = a.state === 'rest'; a.speed = 0;
  a.x = x; a.y = y; // for tapping and pins
  c.save(); c.translate(x, y); c.scale(k, k);
  const ox = a.x, oy = a.y; a.x = 0; a.y = 0;
  drawAnimal(c, a, t, dt);
  a.x = ox; a.y = oy;
  c.restore();
}

// ---------- thought bubbles ----------
function bubbles(c) {
  const out = [], z = S.cam.z;
  const add = (p) => {
    if (!p.thought || p.hidden) return;
    const s = toScreen(S.cam, V.w, V.h, p.x, p.y - 27 * (p.kid ? 0.7 : 1));
    if (s.x < -40 || s.x > V.w + 40 || s.y < 30 || s.y > V.h + 20) return;
    out.push({ sx: s.x, sy: s.y, text: p.thought.text, good: p.thought.good, a: Math.min(1, p.thought.t * 3) });
  };
  if (z < 0.7) return; // too far out to read
  if (S.crowd) for (const v of S.crowd.list) add(v);
  if (S.crew) for (const p of S.crew.list) add(p);
  out.sort((a, b) => a.sy - b.sy);
  drawBubbles(c, out.slice(-(V.calm ? 6 : 14)));
}

// ---------- problem pins ----------
const PIN_COL = { vet: PAL.purple, water: PAL.water, food: PAL.ok, heat: '#f0a030', social: PAL.pink, bad: PAL.bad, story: PAL.purple, gold: '#d9a520' };
export function refreshPins(simDt) { S.pins = problems(S.park, S.zoo, simDt, S.sky).concat(visitorPins(), rescuePins(), landPins(), S.extraPins || []); }
// land for sale: a gold pin over each board
function landPins() {
  const out = [];
  for (const id of PLOT_ORDER) {
    const P = PLOTS[id];
    if (!P.sign || S.park.land.has(id)) continue;
    out.push({ id: `plot:${id}`, plot: id, obj: { x: P.sign.x, y: P.sign.y - 1, w: 1, h: 1, kind: 'sign' }, col: 'gold', glyph: 'coin', label: `For sale: ${P.name}`, key: 'plot' });
  }
  return out;
}
// a rescue call waiting (at the lodge) and patients ready to leave the vet hut
function rescuePins() {
  const R = S.rescue, out = []; if (!R) return out;
  let lodge = null, vet = null;
  for (const o of S.park.objects.values()) { if (o.kind === 'lodge') lodge = o; if (o.kind === 'vet') vet = o; }
  if (R.call && lodge) out.push({ id: 'call', obj: lodge, col: 'story', glyph: 'radio', label: 'Rescue call!', key: 'call', call: R.call });
  const ready = R.ward.filter((a) => a.ward.heal >= 1).length;
  if (ready && vet) out.push({ id: 'ready', obj: vet, col: 'story', glyph: 'home', label: ready > 1 ? `${ready} ready to go` : 'Ready to go', key: 'ready' });
  return out;
}
// visitors' problems, pinned on the building they are about (or the lodge)
function visitorPins() {
  const out = [], park = S.park;
  if (!S.crowd || !S.econ) return out;
  let lodge = null;
  for (const o of park.objects.values()) if (o.kind === 'lodge') lodge = o;
  const at = lodge || { x: START.gate.x + 1, y: START.gate.y - 1, w: 1, h: 1, kind: 'gate' };
  for (const [id, q] of S.crowd.queue) { const o = park.objects.get(id); if (o && o.kind === 'kiosk' && q.length > 5) out.push({ id: `q${id}`, obj: o, col: 'bad', glyph: 'queue', label: 'Long queue', key: 'queue' }); }
  if (park.money < 0) out.push({ id: 'overdrawn', obj: at, col: 'gold', glyph: 'coin', label: 'Overdrawn', key: 'money' });
  const m = moodSummary(S.crowd);
  if (m.count >= 6) {
    if (m.lack.loo / m.count > 0.25) out.push({ id: 'loo', obj: at, col: 'social', glyph: 'loo', label: 'Visitors need toilets', key: 'loo' });
    else if (m.lack.food / m.count > 0.25) out.push({ id: 'food', obj: at, col: 'food', glyph: 'leaf', label: 'Visitors hungry', key: 'food' });
    else if (m.lack.seat / m.count > 0.3) out.push({ id: 'seat', obj: at, col: 'social', glyph: 'bench', label: 'Visitors want benches', key: 'seat' });
  }
  return out;
}
function pinWorld(p) {
  if (p.a) return { x: p.a.x, y: p.a.y - animalBox(p.a).h + 2 };
  const o = p.obj; return { x: (o.x + o.w / 2) * TILE, y: o.y * TILE - (o.kind === 'browse' ? 70 : o.kind === 'lodge' ? 40 : o.kind === 'vet' ? 30 : 24) };
}
function pinPos(p) { const w = pinWorld(p); return toScreen(S.cam, V.w, V.h, w.x, w.y); }
function glyph(c, g) {
  c.fillStyle = '#fff'; c.strokeStyle = '#fff'; c.lineWidth = 2; c.lineCap = 'round'; c.lineJoin = 'round';
  c.beginPath();
  if (g === 'drop') { c.moveTo(0, -6.5); c.quadraticCurveTo(5.5, 0, 0, 5); c.quadraticCurveTo(-5.5, 0, 0, -6.5); c.fill(); }
  else if (g === 'leaf') { c.moveTo(-5, 5); c.quadraticCurveTo(-5, -5, 5.5, -5.5); c.quadraticCurveTo(5, 5, -5, 5); c.fill(); c.strokeStyle = PIN_COL.food; c.lineWidth = 1.2; c.beginPath(); c.moveTo(-4, 4); c.lineTo(3, -3); c.stroke(); }
  else if (g === 'sun') { c.arc(0, 0, 3.2, 0, Math.PI * 2); c.fill(); c.beginPath(); for (let k = 0; k < 8; k++) { const a = k * Math.PI / 4; c.moveTo(Math.cos(a) * 5, Math.sin(a) * 5); c.lineTo(Math.cos(a) * 7, Math.sin(a) * 7); } c.stroke(); }
  else if (g === 'fence') { c.moveTo(-5, 6); c.lineTo(-5, -5); c.moveTo(5, 6); c.lineTo(5, -5); c.moveTo(-7, -2); c.lineTo(7, -2); c.moveTo(-7, 2.5); c.lineTo(7, 2.5); c.stroke(); }
  else if (g === 'heart') { c.moveTo(0, 5); c.bezierCurveTo(-8, -1, -5, -8, 0, -4); c.bezierCurveTo(5, -8, 8, -1, 0, 5); c.fill(); }
  else if (g === 'cross') { c.fillRect(-1.8, -6, 3.6, 12); c.fillRect(-6, -1.8, 12, 3.6); }
  else if (g === 'radio') { c.fillRect(-5, -2, 10, 7); c.lineWidth = 1.8; c.beginPath(); c.moveTo(2, -2); c.lineTo(5, -8); c.stroke(); c.beginPath(); c.arc(5, -8, 3.2, -0.9, 0.9); c.stroke(); }
  else if (g === 'home') { c.moveTo(-6.5, -0.5); c.lineTo(0, -6.5); c.lineTo(6.5, -0.5); c.lineTo(4.5, -0.5); c.lineTo(4.5, 5.5); c.lineTo(-4.5, 5.5); c.lineTo(-4.5, -0.5); c.closePath(); c.fill(); }
  else if (g === 'arrow') { c.lineWidth = 2.4; c.moveTo(-6, -5); c.lineTo(0, 0); c.lineTo(-6, 5); c.moveTo(0, -5); c.lineTo(6, 0); c.lineTo(0, 5); c.stroke(); }
  else if (g === 'squeeze') { c.lineWidth = 2; c.moveTo(-7, 0); c.lineTo(-2, 0); c.moveTo(-4.5, -2.5); c.lineTo(-2, 0); c.lineTo(-4.5, 2.5); c.moveTo(7, 0); c.lineTo(2, 0); c.moveTo(4.5, -2.5); c.lineTo(2, 0); c.lineTo(4.5, 2.5); c.moveTo(0, -6); c.lineTo(0, 6); c.stroke(); }
  else if (g === 'snare') { c.lineWidth = 2; c.moveTo(-6, 7); c.lineTo(-6, -7); c.moveTo(-6, -4); c.lineTo(-1, -4); c.stroke(); c.beginPath(); c.ellipse(1.5, 1.5, 4.5, 5.5, 0, 0, Math.PI * 2); c.stroke(); } // a wire noose tied to a peg
  else if (g === 'queue') { for (const x of [-5, 0, 5]) { c.beginPath(); c.arc(x, -2.5, 2, 0, Math.PI * 2); c.fill(); c.fillRect(x - 1.8, 0.5, 3.6, 5); } }
  else if (g === 'bench') { c.lineWidth = 2; c.moveTo(-7, -1); c.lineTo(7, -1); c.moveTo(-6, -4.5); c.lineTo(6, -4.5); c.moveTo(-5, -1); c.lineTo(-5, 5); c.moveTo(5, -1); c.lineTo(5, 5); c.stroke(); }
  else if (g === 'loo') text(c, 'WC', 0, 0.5, 9.5, '#fff', 'center', 900);
  else if (g === 'coin') { c.lineWidth = 2; c.beginPath(); c.arc(0, 0, 5.5, 0, Math.PI * 2); c.stroke(); text(c, '$', 0, 0.5, 9, '#fff'); }
  else text(c, '!', 0, 0, 14, '#fff');
}
function drawPins(c) {
  for (const p of S.pins) {
    const s = pinPos(p), bob = V.calm ? 0 : Math.sin(V.t * 4 + (p.a ? p.a.id : 0)) * 2;
    const x = s.x, y = s.y + bob;
    if (x < -40 || x > V.w + 40 || y < -10 || y > V.h + 60) continue;
    c.save(); c.translate(x, y);
    c.beginPath();
    // danger pins get a diamond head, the rest a round one: urgency never rests on colour alone
    if (p.col === 'bad') { c.moveTo(0, 0); c.lineTo(-14, -18); c.lineTo(0, -34); c.lineTo(14, -18); c.closePath(); }
    else { c.moveTo(0, 0); c.lineTo(-7, -12); c.arc(0, -18, 12, Math.PI * 0.8, Math.PI * 0.2); c.closePath(); }
    c.fillStyle = PIN_COL[p.col] || PAL.bad; c.fill(); c.lineWidth = 2.4; c.strokeStyle = OUT; c.stroke();
    c.save(); c.translate(0, -18); glyph(c, p.glyph); c.restore();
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
  for (const p of S.pins) { const s = pinPos(p); if (Math.hypot(sx - s.x, sy - (s.y - 18)) < 24 || (sx > s.x + 12 && sx < s.x + 150 && Math.abs(sy - (s.y - 26)) < 16)) return { kind: 'pin', pin: p }; }
  const w = toWorld(S.cam, V.w, V.h, sx, sy), slack = 12 / S.cam.z;
  let best = null, bd = 1e9;
  for (const a of S.zoo.animals) {
    const b = animalBox(a);
    if (w.x > b.x - slack && w.x < b.x + b.w + slack && w.y > b.y - slack && w.y < b.y + b.h + slack) {
      const d = Math.hypot(w.x - a.x, (w.y - (b.y + b.h * 0.6)) * 0.8) - b.w * 0.1;
      if (d < bd) { bd = d; best = a; }
    }
  }
  if (best) return { kind: 'animal', a: best };
  // people: a small box round each
  let bp = null, bpd = 1e9;
  const people = [...(S.crew ? S.crew.list.map((p) => ['staff', p]) : []), ...(S.crowd ? S.crowd.list.filter((v) => !v.hidden && v.state !== 'gone').map((v) => ['visitor', v]) : [])];
  for (const [kind, p] of people) {
    const k = p.kid ? 0.7 : 1;
    if (w.x > p.x - 7 - slack && w.x < p.x + 7 + slack && w.y > p.y - 26 * k - slack && w.y < p.y + 3 + slack) { const d = Math.hypot(w.x - p.x, w.y - (p.y - 12 * k)); if (d < bpd) { bpd = d; bp = { kind, p }; } }
  }
  if (bp) return bp;
  const t = tileOf(w.x, w.y), p = S.park;
  // tall things hang over the tiles above them: tree crowns, the browse pole, the shelter roof
  for (let dy = 1; dy <= 2; dy++) {
    if (!inMap(p, t.x, t.y + dy)) continue;
    const i = idx(p, t.x, t.y + dy);
    const th = thingAt(p, t.x, t.y + dy);
    const tall = p.scen[i] === SC.TREE || (th && (th.kind === 'tree' || th.kind === 'browse' || th.kind === 'shelter'));
    if (tall && th) return th;
  }
  return thingAt(p, t.x, t.y) || null;
}

export function ghostPlan(tool, cells, finger) {
  const p = plan(S.park, tool, cells);
  S.ghost = { tool, cells: p.cells, cost: p.cost, finger };
  return p;
}
