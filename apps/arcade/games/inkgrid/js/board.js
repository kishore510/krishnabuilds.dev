// The panel in play: layout, the scroll above (the stretch on its rollers,
// the panel in play drawn live as you ink it), the grid with its clues,
// strokes of the brush, hints, and the wash when the picture is finished.
import { V, OUT, hash, hexA, mix, roundRect, label, clamp } from './gfx.js';
import * as Pz from './puzzle.js';
import * as L from './logic.js';
import * as A from './audio.js';
import { spatter, sparks, comic, ring, slips, drawParts, updateParts, clearParts } from './fx.js';
import { STRETCHES, LIGHTS } from './scroll.js';
import { drawArt, drawStrip, paper, INKC, PAPER } from './art.js';
import { SAVE, persist, inked } from './save.js';
import { WORDS, fmtT } from './data.js';

const W = 360;
export const S = { G: null, won: false, wonT: 0, reported: false, origin: 0, t: 0, stroke: null, cursor: -1, kb: false, hint: null, hintT: 0, shake: 0, bad: { r: [], c: [] } };
export const LY = { barY: 540 };
export const hooks = { hint() {}, say() {}, changed() {}, solved() {} };
let playingFn = () => true;
export function setPlayingFn(f) { playingFn = f; }
let cellAge = new Float32Array(0), lineAge = { r: [], c: [] };

export function begin(G) {
  S.G = G; S.won = false; S.wonT = 0; S.reported = false; S.stroke = null; S.cursor = -1; S.kb = false; S.hint = null; S.shake = 0;
  cellAge = new Float32Array(G.H * G.H).fill(9);
  lineAge = { r: Array(G.H).fill(9), c: Array(G.H).fill(9) };
  clearParts(); checkBad(); layout(V.H); hooks.changed();
}
export const musicLevel = () => { if (!S.G) return 0; const p = Pz.progress(S.G); return p < 0.22 ? 0 : p < 0.5 ? 1 : p < 0.8 ? 2 : 3; };
export function save() { if (S.G && !S.won && S.G.s >= 0) { SAVE.game = Pz.toSave(S.G); persist(); } }

// ---------- layout ----------
// HUD 44 on top, the scroll under it, then the clues and grid on a sheet of
// paper above the tool bar (50 tall, DOM).
export function layout(Hlog) {
  LY.barY = Hlog - 60;
  const G = S.G; if (!G) return;
  const n = G.H, fs = n <= 9 ? 13 : 12, numW = (v) => String(v).length * fs * 0.6 + fs * 0.62;
  let cw = 0, chN = 0;
  for (const cl of G.clues.rows) cw = Math.max(cw, cl.reduce((a, v) => a + numW(v), 0));
  for (const cl of G.clues.cols) chN = Math.max(chN, cl.length);
  cw = Math.ceil(cw + 8); const chh = Math.ceil(chN * (fs + 3) + 8);
  let cell = Math.floor(Math.min((W - 22 - cw) / n, 36));
  const minRib = 104, room = LY.barY - 12 - 48 - minRib - 10 - chh;
  if (n * cell > room) cell = Math.floor(room / n);
  LY.fs = fs; LY.cw = cw; LY.chh = chh; LY.cell = cell; LY.n = n;
  LY.gw = n * cell;
  LY.gx = Math.round((W - (cw + LY.gw)) / 2 + cw);
  LY.gy = Math.round(LY.barY - 12 - LY.gw);
  LY.cy = LY.gy - chh;
  LY.ribY = 48; LY.ribH = clamp(LY.cy - 12 - LY.ribY, minRib - 10, 220);
  // with room to spare, the scroll sits in the middle of the gap
  const spare = LY.cy - 12 - LY.ribY - LY.ribH; if (spare > 0) LY.ribY += Math.floor(spare / 2);
}
export function cellAt(x, y) {
  const n = LY.n, c = Math.floor((x - LY.gx) / LY.cell), r = Math.floor((y - LY.gy) / LY.cell);
  if (r < 0 || c < 0 || r >= n || c >= n) return -1;
  return r * n + c;
}

// ---------- strokes ----------
const ACT = { ink: [0, 1], erase: [1, 0], cross: [0, 2], uncross: [2, 0] };
function actionFor(i) {
  const v = S.G.cells[i], m = SAVE.mode;
  if (S.G.lock[i]) return m === 1 ? 'ink' : 'cross';
  if (m === 1) return v === 0 ? 'ink' : v === 1 ? 'erase' : 'ink';
  return v === 0 ? 'cross' : v === 2 ? 'uncross' : null;
}
function touch(i, k) {
  const G = S.G, st = S.stroke; if (!st || !st.act) return;
  const [from, to] = ACT[st.act]; let v = G.cells[i];
  // ink mode paints over a cross too
  if (st.act === 'ink' && v === 2) v = 0;
  if (v !== from || G.lock[i]) return;
  const ch = Pz.apply(G, [{ i, v: to }], st.started); if (!ch.length) return;
  st.started = true; st.changed++; cellAge[i] = 0;
  const n = G.H, cx = LY.gx + (i % n + 0.5) * LY.cell, cy = LY.gy + (Math.floor(i / n) + 0.5) * LY.cell;
  if (to === 1) { A.sfx.ink(i % n, k); spatter(cx, cy, INKC, 3); }
  else if (to === 2) A.sfx.cross();
  else A.sfx.erase();
  clearHint();
}
export function pointerDown(x, y) {
  if (!S.G || S.won) return;
  const i = cellAt(x, y); if (i < 0) return;
  S.kb = false; S.cursor = i;
  const act = actionFor(i);
  S.stroke = { start: i, last: i, axis: null, act, started: false, changed: 0, x, y, len: 1 };
  if (!act) A.sfx.nope(); else if (S.G.lock[i]) A.sfx.nope();
  touch(i, 0);
}
export function pointerMove(x, y) {
  const st = S.stroke; if (!st) return;
  st.x = x; st.y = y;
  const n = LY.n, r0 = Math.floor(st.start / n), c0 = st.start % n;
  const c = clamp(Math.floor((x - LY.gx) / LY.cell), 0, n - 1), r = clamp(Math.floor((y - LY.gy) / LY.cell), 0, n - 1);
  if (!st.axis) { if (r === r0 && c === c0) return; st.axis = Math.abs(c - c0) >= Math.abs(r - r0) ? 'r' : 'c'; }
  const target = st.axis === 'r' ? r0 * n + c : r * n + c0;
  if (target === st.last) return;
  // every cell from the last one to the target, along the line
  const step = st.axis === 'r' ? 1 : n, a = st.last, dir = target > a ? step : -step;
  let k = 1;
  for (let i = a + dir; dir > 0 ? i <= target : i >= target; i += dir) touch(i, k++);
  st.last = target; S.cursor = target;
  st.len = (st.axis === 'r' ? Math.abs(target % n - c0) : Math.abs(Math.floor(target / n) - r0)) + 1;
}
export function pointerUp() {
  const st = S.stroke; if (!st) return;
  S.stroke = null;
  if (st.changed) settle();
}
// after a stroke, an undo or a hint: lines, crosses, the finish
function settle(quiet) {
  const G = S.G, fresh = Pz.refreshLines(G);
  checkBad();
  let k = 0;
  for (const ln of fresh) {
    lineAge[ln.type][ln.i] = 0;
    if (!quiet) A.sfx.line(k);
    k++;
    if (SAVE.autoCross) Pz.apply(G, Pz.crossBlanks(G, ln.type, ln.i), true);
    // a sparkle along the line
    const n = G.H;
    for (let j = 0; j < n; j++) {
      const r = ln.type === 'r' ? ln.i : j, c = ln.type === 'r' ? j : ln.i;
      if (G.cells[r * n + c] === 1 && hash(j + ln.i * 7) > 0.5) sparks(LY.gx + (c + 0.5) * LY.cell, LY.gy + (r + 0.5) * LY.cell, '#ffd166', 2);
    }
  }
  if (Pz.isSolved(G)) { solve(); return; }
  save(); hooks.changed();
}
// lines whose ink can't fit their clue any more show their clue in red
function checkBad() {
  const G = S.G, n = G.H; S.bad = { r: [], c: [] };
  for (const type of ['r', 'c']) for (let i = 0; i < n; i++) {
    const line = Pz.lineCells(G, type, i).map((k) => (G.cells[k] === 1 ? 1 : G.cells[k] === 2 ? 0 : -1));
    S.bad[type][i] = !L.solveLine(type === 'r' ? G.clues.rows[i] : G.clues.cols[i], line);
  }
}
export function undo() {
  if (!S.G || S.won) return;
  const ch = Pz.undo(S.G); if (!ch) { A.sfx.nope(); return; }
  A.sfx.undo(); for (const x of ch) cellAge[x.i] = 0;
  clearHint(); checkBad(); save(); hooks.changed();
}
export function setMode(m) { SAVE.mode = m; A.sfx.toggle(m === 2); persist(); hooks.changed(); }
// keys: arrows move a cursor; space inks (or crosses in ✕ mode), x crosses
export function moveCursor(dr, dc) {
  if (!S.G) return; const n = S.G.H; S.kb = true;
  if (S.cursor < 0) S.cursor = 0;
  const r = clamp(Math.floor(S.cursor / n) + dr, 0, n - 1), c = clamp(S.cursor % n + dc, 0, n - 1);
  S.cursor = r * n + c;
}
export function keyTap(mode) {
  if (!S.G || S.won) return; S.kb = true; if (S.cursor < 0) S.cursor = 0;
  const keep = SAVE.mode; if (mode) SAVE.mode = mode;
  const i = S.cursor; S.stroke = { start: i, last: i, axis: null, act: actionFor(i), started: false, changed: 0, x: 0, y: 0, len: 1 };
  touch(i, 0); SAVE.mode = keep; pointerUp();
}

// ---------- hints ----------
function clearHint() { if (S.hint) { S.hint = null; hooks.changed(); } }
export function hint() {
  const G = S.G; if (!G || S.won) return;
  if (S.hint) {
    // second tap: do it
    const h = S.hint; S.hint = null;
    const ch = Pz.apply(G, h.cells.map((x) => ({ i: x.idx, v: x.v })), false);
    for (const x of ch) cellAge[x.i] = 0;
    A.sfx.hint(); settle(); hooks.changed(); return;
  }
  const h = Pz.hintFrom(G); if (!h) return;
  G.hinted = true; S.hint = h; S.hintT = 0; A.sfx.hint();
  const where = h.type === 'r' ? `row ${h.i + 1}` : `column ${h.i + 1}`;
  if (h.kind === 'wrong') hooks.hint(`Something in ${where} doesn't belong to the picture (in red). Tap Hint again to clear it.`);
  else if (h.kind === 'line') hooks.hint(`${h.why} Tap Hint again to do it.`);
  else hooks.hint('Tap Hint again to fill in the lit square.');
  save(); hooks.changed();
}

// ---------- the finish ----------
function solve() {
  const G = S.G, n = G.H;
  S.won = true; S.wonT = 0; S.reported = false; S.origin = S.cursor >= 0 ? S.cursor : Math.floor(n * n / 2);
  Pz.finish(G); S.hint = null;
  A.sfx.solved();
  const cx = LY.gx + LY.gw / 2, cy = LY.gy + LY.gw / 2;
  setTimeout(() => { if (!S.won) return; comic(cx, cy - 10, WORDS[Math.floor(Math.random() * WORDS.length)], '#3a7bd5', true); ring(cx, cy, '#ffd166', true); slips(W, ['#ffd166', '#f28bb8', '#7ae582', '#8fd3ff', '#ff8a3d']); S.shake = 0.25; }, 700);
  SAVE.game = null; persist();
  hooks.changed();
}
// how far the wash has spread to cell (r, c): 0-1
function washAt(r, c) {
  const n = LY.n, or = Math.floor(S.origin / n), oc = S.origin % n, d = Math.hypot(r - or, c - oc);
  return clamp((S.wonT * 9 - d) / 2.5, 0, 1);
}

// ---------- update ----------
export function update(dt) {
  S.t += dt; S.hintT += dt;
  const G = S.G; if (!G) return;
  if (!S.won && playingFn()) G.sec += dt;
  for (let i = 0; i < cellAge.length; i++) cellAge[i] += dt;
  for (const k of ['r', 'c']) for (let i = 0; i < lineAge[k].length; i++) lineAge[k][i] += dt;
  if (S.won) { S.wonT += dt; if (S.wonT > 2.4 && !S.reported) { S.reported = true; hooks.solved(); } }
  S.shake = Math.max(0, S.shake - dt);
  updateParts(dt);
}

// ---------- drawing ----------
export function backdrop(c, s, H) {
  const Lt = LIGHTS[s], g = c.createLinearGradient(0, 0, 0, H);
  g.addColorStop(0, mix(Lt.sky[0], '#1b1530', 0.55)); g.addColorStop(1, mix(Lt.sky[0], '#120d22', 0.82));
  c.fillStyle = g; c.fillRect(0, 0, W, H);
}
// the scroll on its rollers, showing stretch s; `focus` is the panel to centre
export function drawScroll(c, s, y, h, t, opts) {
  opts = opts || {};
  const st = STRETCHES[s], n = st.rows.length, sw = 4 * n - 3;
  const cs = Math.min((h - 14) / n, (W - 52) / sw * (opts.fit ? 1 : 99));
  const fullW = sw * cs, inner = W - 52, panW = (n - 1) * cs;
  let ox = 26;
  if (fullW > inner) {
    const fx = opts.focus === undefined ? (sw / 2) * cs : (opts.focus * (n - 1) + n / 2) * cs;
    const want = opts.pan !== undefined ? opts.pan * (fullW - inner) : fx - inner / 2;
    ox = 26 - clamp(want, 0, fullW - inner);
  } else ox = (W - fullW) / 2;
  const py = y + (h - n * cs) / 2;
  // the paper band and its shadow
  const left = Math.max(22, ox - 6), right = Math.min(W - 22, ox + fullW + 6);
  c.fillStyle = 'rgba(0,0,0,.28)'; c.fillRect(left, py - 4 + 5, right - left, n * cs + 8);
  c.fillStyle = paper(); c.fillRect(left, py - 4, right - left, n * cs + 8);
  c.save(); c.beginPath(); c.rect(left, py - 4, right - left, n * cs + 8); c.clip();
  drawStrip(c, s, ox, py, cs, { state: opts.state, cells: opts.cells, t, alive: true });
  // the panel in play: a frame that breathes
  if (opts.focus !== undefined && opts.frame) {
    const fx = ox + opts.focus * panW, k = 0.5 + 0.5 * Math.sin(t * 3);
    c.strokeStyle = hexA('#ffb703', 0.55 + k * 0.45); c.lineWidth = 2.5; c.strokeRect(fx + 1, py + 1, n * cs - 2, n * cs - 2);
  }
  // red seals on the panels inked without a hint
  if (opts.seals) for (let p = 0; p < 4; p++) if (opts.seals[p]) drawSeal(c, ox + p * panW + n * cs - 9, py + n * cs - 9, 6.5);
  c.restore();
  c.strokeStyle = 'rgba(42,15,44,.55)'; c.lineWidth = 1.5; c.strokeRect(left, py - 4, right - left, n * cs + 8);
  // rollers: dark wood with brass ends
  for (const rx of [left - 8, right]) {
    const g = c.createLinearGradient(rx, 0, rx + 8, 0); g.addColorStop(0, '#5a3420'); g.addColorStop(0.5, '#9a6038'); g.addColorStop(1, '#4a2a18');
    c.fillStyle = g; roundRect(rx, py - 12, 8, n * cs + 24, 3); c.fill(); c.lineWidth = 2; c.strokeStyle = OUT; c.stroke();
    c.fillStyle = '#e0b04a'; roundRect(rx - 1, py - 16, 10, 6, 2); c.fill(); c.stroke(); roundRect(rx - 1, py + n * cs + 10, 10, 6, 2); c.fill(); c.stroke();
  }
  return { ox, py, cs };
}
export function drawSeal(c, x, y, r) {
  c.save(); c.translate(x, y); c.rotate(-0.12);
  c.fillStyle = '#c8322a'; roundRect(-r, -r, r * 2, r * 2, r * 0.3); c.fill();
  c.strokeStyle = '#fbe3cf'; c.lineWidth = Math.max(0.8, r * 0.14); c.strokeRect(-r * 0.62, -r * 0.62, r * 1.24, r * 1.24);
  c.beginPath(); c.moveTo(-r * 0.3, -r * 0.35); c.lineTo(r * 0.3, -r * 0.35); c.moveTo(0, -r * 0.35); c.lineTo(0, r * 0.4); c.moveTo(-r * 0.32, r * 0.1); c.lineTo(r * 0.32, r * 0.1); c.stroke();
  c.restore();
}

export function draw(Hlog) {
  const c = V.ctx, G = S.G, n = G.H, cs = LY.cell, t = S.t, st = STRETCHES[G.s];
  c.save();
  if (S.shake > 0 && !V.reduced) c.translate((Math.random() - 0.5) * 6 * S.shake, (Math.random() - 0.5) * 6 * S.shake);
  backdrop(c, st.light, Hlog);
  // HUD
  label(st.name.toUpperCase(), 12, 15, 10.5, '#ffd166', 'left', 900);
  label(st.panels[G.p], 12, 33, 17, '#fff7e8', 'left', 900);
  label(fmtT(G.sec), 268, 24, 16, '#fff7e8', 'right', 900);
  if (G.hinted) label('hinted', 268, 39, 9, '#ffb4a8', 'right', 800);
  // the scroll, the panel in play drawn live
  const state = (p) => (p === G.p ? (S.won && S.wonT > 1.2 ? 'wash' : 'live') : inked(SAVE, G.s, p) ? 'wash' : 'bare');
  const seals = [0, 1, 2, 3].map((p) => (p === G.p ? S.won && S.wonT > 1.6 && !G.hinted : SAVE.panels[`${st.id}${p}`] && SAVE.panels[`${st.id}${p}`].seal));
  drawScroll(c, G.s, LY.ribY, LY.ribH, t, { focus: G.p, frame: !S.won, state, cells: G.cells, seals });
  // the sheet the grid sits on
  const sx = LY.gx - LY.cw - 6, sy = LY.cy - 4, sw = LY.cw + LY.gw + 12, sh = LY.chh + LY.gw + 10;
  c.fillStyle = OUT; roundRect(sx, sy + 5, sw, sh, 12); c.fill();
  c.fillStyle = paper(); roundRect(sx, sy, sw, sh, 12); c.fill(); c.lineWidth = 3; c.strokeStyle = OUT; c.stroke();
  drawClues(c);
  drawGrid(c, t);
  // the stroke's length, above the finger
  if (S.stroke && S.stroke.axis && S.stroke.len > 1 && !S.won) {
    const bx = clamp(S.stroke.x, 24, W - 24), by = Math.max(LY.cy, S.stroke.y - 46);
    c.fillStyle = '#fff7e8'; roundRect(bx - 16, by - 13, 32, 26, 9); c.fill(); c.lineWidth = 2.5; c.strokeStyle = OUT; c.stroke();
    c.font = "900 15px system-ui, -apple-system, 'Segoe UI', Roboto, Arial, sans-serif"; c.textAlign = 'center'; c.textBaseline = 'middle';
    c.fillStyle = '#2b2840'; c.fillText(String(S.stroke.len), bx, by + 1);
  }
  drawParts();
  c.restore();
}
function drawClues(c) {
  const G = S.G, n = G.H, cs = LY.cell, fs = LY.fs, hl = hlLines();
  c.font = `900 ${fs}px system-ui, -apple-system, 'Segoe UI', Roboto, Arial, sans-serif`; c.textBaseline = 'middle';
  for (let r = 0; r < n; r++) {
    const done = G.rowDone[r], bad = S.bad.r[r], cl = G.clues.rows[r], y = LY.gy + (r + 0.5) * cs;
    if (hl.r === r) { c.fillStyle = 'rgba(255,209,102,.38)'; c.fillRect(LY.gx - LY.cw, y - cs / 2, LY.cw, cs); }
    if (S.hint && S.hint.type === 'r' && S.hint.i === r) { c.fillStyle = hexA('#ffd166', 0.55 + 0.3 * Math.sin(S.hintT * 6)); c.fillRect(LY.gx - LY.cw, y - cs / 2, LY.cw, cs); }
    let x = LY.gx - 7; c.textAlign = 'right';
    const pop = lineAge.r[r] < 0.3 ? 1 + (0.3 - lineAge.r[r]) : 1;
    for (let k = cl.length - 1; k >= 0; k--) {
      c.fillStyle = bad ? '#d8453a' : done ? '#b9ad90' : '#2b2840';
      c.save(); c.translate(x, y); c.scale(pop, pop); c.fillText(String(cl[k]), 0, 1); c.restore();
      x -= String(cl[k]).length * fs * 0.6 + fs * 0.62;
    }
    if (done) { c.strokeStyle = 'rgba(43,40,64,.5)'; c.lineWidth = 1.5; c.beginPath(); c.moveTo(x + 4, y + 1); c.lineTo(LY.gx - 4, y - 1); c.stroke(); }
  }
  for (let col = 0; col < n; col++) {
    const done = G.colDone[col], bad = S.bad.c[col], cl = G.clues.cols[col], x = LY.gx + (col + 0.5) * cs;
    if (hl.c === col) { c.fillStyle = 'rgba(255,209,102,.38)'; c.fillRect(x - cs / 2, LY.cy, cs, LY.chh); }
    if (S.hint && S.hint.type === 'c' && S.hint.i === col) { c.fillStyle = hexA('#ffd166', 0.55 + 0.3 * Math.sin(S.hintT * 6)); c.fillRect(x - cs / 2, LY.cy, cs, LY.chh); }
    let y = LY.gy - 4 - (fs + 3) / 2; c.textAlign = 'center';
    const pop = lineAge.c[col] < 0.3 ? 1 + (0.3 - lineAge.c[col]) : 1;
    for (let k = cl.length - 1; k >= 0; k--) {
      c.fillStyle = bad ? '#d8453a' : done ? '#b9ad90' : '#2b2840';
      c.save(); c.translate(x, y); c.scale(pop, pop); c.fillText(String(cl[k]), 0, 1); c.restore();
      y -= fs + 3;
    }
    if (done) { c.strokeStyle = 'rgba(43,40,64,.5)'; c.lineWidth = 1.5; c.beginPath(); c.moveTo(x + 1, y + 6); c.lineTo(x - 1, LY.gy - 4); c.stroke(); }
  }
}
// the row and column under the finger (or the key cursor)
function hlLines() {
  if (S.won || S.cursor < 0 || !(S.stroke || S.kb)) return { r: -1, c: -1 };
  const n = LY.n; return { r: Math.floor(S.cursor / n), c: S.cursor % n };
}
function drawGrid(c, t) {
  const G = S.G, n = G.H, cs = LY.cell, gx = LY.gx, gy = LY.gy, hl = hlLines(), st = STRETCHES[G.s];
  c.fillStyle = '#fffaf0'; c.fillRect(gx, gy, LY.gw, LY.gw);
  if (hl.r >= 0) { c.fillStyle = 'rgba(255,209,102,.2)'; c.fillRect(gx, gy + hl.r * cs, LY.gw, cs); c.fillRect(gx + hl.c * cs, gy, cs, LY.gw); }
  // hint: the line, its targets
  if (S.hint) {
    const a = 0.22 + 0.12 * Math.sin(S.hintT * 6), h = S.hint;
    c.fillStyle = hexA(h.kind === 'wrong' ? '#ff6b6b' : '#ffd166', a);
    if (h.type === 'r') c.fillRect(gx, gy + h.i * cs, LY.gw, cs); else c.fillRect(gx + h.i * cs, gy, cs, LY.gw);
  }
  const wash = S.won ? Math.min(1, S.wonT / 1.4) : 0;
  // grid lines (heavier every five), fading as the wash spreads
  c.globalAlpha = 1 - wash;
  for (let k = 0; k <= n; k++) {
    const heavy = k % 5 === 0 || k === n;
    c.strokeStyle = heavy ? '#b5a479' : '#e2d6b8'; c.lineWidth = heavy ? 1.4 : 0.8;
    c.beginPath(); c.moveTo(gx + k * cs, gy); c.lineTo(gx + k * cs, gy + LY.gw); c.moveTo(gx, gy + k * cs); c.lineTo(gx + LY.gw, gy + k * cs); c.stroke();
  }
  c.globalAlpha = 1;
  for (let i = 0; i < n * n; i++) {
    const r = Math.floor(i / n), col = i % n, x = gx + col * cs, y = gy + r * cs, v = G.cells[i];
    const w = S.won ? washAt(r, col) : 0; if (w >= 1) continue;
    c.globalAlpha = 1 - w;
    if (v === 1) {
      const age = cellAge[i], s = age < 0.16 ? 1 + (0.16 - age) * 1.6 : 1, inset = Math.max(1, cs * 0.06);
      c.save(); c.translate(x + cs / 2, y + cs / 2); c.scale(s, s);
      c.fillStyle = G.lock[i] === 2 ? '#2f4a74' : G.lock[i] ? '#3d3758' : INKC;
      roundRect(-cs / 2 + inset, -cs / 2 + inset, cs - inset * 2, cs - inset * 2, cs * 0.16); c.fill();
      // a brush streak
      c.strokeStyle = 'rgba(255,255,255,.13)'; c.lineWidth = Math.max(1, cs * 0.12); c.beginPath();
      const j = hash(i) * 0.3; c.moveTo(-cs * 0.3, -cs * (0.18 - j * 0.3)); c.lineTo(cs * 0.25, -cs * (0.26 - j * 0.2)); c.stroke();
      if (G.lock[i]) { c.fillStyle = 'rgba(255,247,232,.55)'; c.beginPath(); c.arc(cs * 0.24, cs * 0.24, Math.max(1, cs * 0.07), 0, Math.PI * 2); c.fill(); }
      c.restore();
    } else if (v === 2) {
      const k = cs * 0.3, age = cellAge[i], s = age < 0.12 ? 1.3 - age * 2.5 : 1;
      c.save(); c.translate(x + cs / 2, y + cs / 2); c.scale(s, s);
      c.strokeStyle = G.lock[i] ? '#6c6152' : '#a69a80'; c.lineWidth = Math.max(1.2, cs * 0.08); c.lineCap = 'round';
      c.beginPath(); c.moveTo(-k, -k); c.lineTo(k, k); c.moveTo(k, -k); c.lineTo(-k, k); c.stroke(); c.restore();
    }
    c.globalAlpha = 1;
  }
  // the wash: the picture in colour, spreading out from the last square
  if (S.won) drawArt(c, G.art, st.light, gx, gy, cs, { t, alive: S.wonT > 1.4, alpha: (r, col) => washAt(r, col) });
  // hint targets
  if (S.hint) {
    c.lineWidth = 2.5; c.strokeStyle = S.hint.kind === 'wrong' ? '#e63946' : '#f4a300';
    for (const x of S.hint.cells) { const r = Math.floor(x.idx / n), col = x.idx % n; c.strokeRect(gx + col * cs + 2, gy + r * cs + 2, cs - 4, cs - 4); }
  }
  // the key cursor
  if (S.kb && S.cursor >= 0 && !S.won) { const r = Math.floor(S.cursor / n), col = S.cursor % n; c.lineWidth = 2.5; c.strokeStyle = '#3a7bd5'; c.strokeRect(gx + col * cs + 1, gy + r * cs + 1, cs - 2, cs - 2); }
  c.lineWidth = 2; c.strokeStyle = OUT; c.strokeRect(gx, gy, LY.gw, LY.gw);
}
