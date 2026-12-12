// The play screen: a little theatre at the top whose screen shows what the
// lantern projects (only the tiles already in their place, lit), and below
// it the glass slide itself in its wooden carrier, under the thumb. Layout,
// drawing, input (tap a tile, or swipe), peek, hints and the solve.
import { V, OUT, hexA, label, roundRect, glow, clamp, hash, star4 } from './gfx.js';
import { SAVE, persist } from './save.js';
import * as L from './logic.js';
import * as Pz from './puzzle.js';
import * as A from './audio.js';
import { paint, still } from './art.js';
import { SHOWS, plateById, HINTS, AMBER, VELVET } from './data.js';
import { parts, drawParts, updateParts, sparks, comic, ring, slips, popText, clearParts } from './fx.js';

const W = 360;
export const LY = { hud: 44, thTop: 44, thH: 140, scr: { x: 0, y: 0, s: 100 }, fx: 8, fy: 200, F: 344, gx: 18, gy: 210, G: 324, barY: 560 };
export function layout(H) {
  LY.barY = H - 62;
  LY.F = 344; LY.fx = (W - LY.F) / 2; LY.fy = LY.barY - 8 - LY.F;
  LY.G = LY.F - 20; LY.gx = LY.fx + 10; LY.gy = LY.fy + 10;
  LY.thTop = LY.hud; LY.thH = LY.fy - 6 - LY.thTop;
  LY.scr = screenRect(LY.thTop, LY.thH, true);
}

export const S = {
  G: null, src: null, live: null, title: '', sub: '',
  pos: [], flash: [], t: 0, won: false, wonT: 0, peek: false, peekA: 0, hint: -1, shake: 0,
  curtain: 1, swayV: 0, sway: 0, beam: 0, motes: [],
};
export const hooks = { solved: () => {}, hint: () => {}, say: () => {}, changed: () => {} };
let playingFn = () => false;
export function setPlayingFn(fn) { playingFn = fn; }

// ---------- starting ----------
const SRC_PX = 720;
export function begin(G, src, live) {
  S.G = G; S.src = src; S.live = live || null;
  const p = plateById(G.art);
  if (G.plate === 'room' || G.plate === 'photo') { S.title = 'Lantern room'; S.sub = (p ? p.name : 'Your own slide') + ` · ${G.n} x ${G.n}`; }
  else { const sh = SHOWS[p.show]; S.title = sh.name; S.sub = `${p.name} · ${p.k + 1} of 4`; }
  S.won = false; S.wonT = 0; S.peek = false; S.peekA = 0; S.hint = -1; S.shake = 0;
  S.flash = Array(G.n * G.n + 1).fill(0);
  S.pos = []; for (let i = 0; i < G.board.length; i++) { const v = G.board[i]; if (v) S.pos[v] = cellXY(i, G.n); }
  clearParts(); hooks.changed();
}
export const plateSource = (id) => still(id, SRC_PX);
function cellXY(i, n) { const cs = LY.G / n; return { x: LY.gx + (i % n) * cs, y: LY.gy + Math.floor(i / n) * cs }; }
export function save() { if (S.G && !S.G.done && S.G.plate) { SAVE.game = S.G.plate === 'photo' ? null : Pz.toSave(S.G); persist(); } }
export const musicLevel = () => { if (!S.G) return 0; const p = Pz.progress(S.G); return p >= 0.8 ? 3 : p >= 0.5 ? 2 : p >= 0.22 ? 1 : 0; };

// ---------- moves ----------
export function tapCell(i) {
  const G = S.G; if (!G || G.done || S.won) return false;
  const r = Pz.tap(G, i);
  if (!r) { A.sfx.nope(); if (!V.reduced) S.shake = Math.max(S.shake, 0.12); return false; }
  A.sfx.slide(r.moved.length, G.n);
  if (S.hint >= 0) { S.hint = -1; }
  const cs = LY.G / G.n;
  r.lit.forEach((k, j) => {
    const v = G.board[k]; S.flash[v] = 1; A.sfx.lit(v, G.n, j);
    const p = cellXY(k, G.n); sparks(p.x + cs / 2, p.y + cs / 2, AMBER, 7);
  });
  if (r.unlit.length) A.sfx.unlit();
  let k = 0;
  for (const row of r.rows) { lineFx(G, [...Array(G.n)].map((_, c) => row * G.n + c), k++); }
  for (const col of r.cols) { lineFx(G, [...Array(G.n)].map((_, rr) => rr * G.n + col), k++); }
  if (r.lit.length && !SAVE.hintsSeen.home) { SAVE.hintsSeen.home = true; hooks.hint(HINTS.home); }
  if (G.moves >= 30 && !SAVE.hintsSeen.peek && G.n >= 4) { SAVE.hintsSeen.peek = true; hooks.hint(HINTS.peek); }
  hooks.say(r.lit.length ? `${r.lit.length} lit. ${G.lit.filter(Boolean).length} of ${G.n * G.n - 1} in place.` : `Moves ${G.moves}.`);
  if (r.done) solve();
  else save();
  hooks.changed();
  return true;
}
function lineFx(G, cells, k) {
  const vals = cells.map((c) => G.board[c]).filter(Boolean); A.sfx.line(vals, G.n, k);
  const cs = LY.G / G.n, a = cellXY(cells[0], G.n), b = cellXY(cells[cells.length - 1], G.n);
  ring((a.x + b.x) / 2 + cs / 2, (a.y + b.y) / 2 + cs / 2, AMBER, false);
  for (const c of cells) S.flash[G.board[c]] = Math.max(S.flash[G.board[c]], 0.8);
}
export function move(dir) { const G = S.G; if (!G) return; const i = L.cellFor(G.board, dir); if (i >= 0) tapCell(i); else A.sfx.nope(); }
export function hint() {
  const G = S.G; if (!G || G.done || S.won) return;
  if (!SAVE.hintsSeen.hint) { SAVE.hintsSeen.hint = true; hooks.hint(HINTS.hint); }
  const i = Pz.hintCell(G); if (i < 0) return;
  G.hinted = true; S.hint = i; A.sfx.hint(); save(); hooks.changed();
}
export function setPeek(on) {
  if (!S.G || S.won || on === S.peek) return;
  S.peek = on; A.sfx.peek(on); if (on) S.G.peeks++;
}
function solve() {
  const G = S.G; S.won = true; S.wonT = 0; S.hint = -1; S.peek = false;
  A.sfx.solved(G.n);
  SAVE.game = null; persist();
  hooks.changed();
}

// ---------- input ----------
let down = null;
export function pointerDown(x, y) {
  const G = S.G; if (!G || S.won) return;
  const cs = LY.G / G.n;
  if (x < LY.gx || y < LY.gy || x >= LY.gx + LY.G || y >= LY.gy + LY.G) { down = { x, y, cell: -1, acted: false }; return; }
  const cell = Math.floor((y - LY.gy) / cs) * G.n + Math.floor((x - LY.gx) / cs);
  const acted = !!L.lineFor(G.board, cell) && tapCell(cell);
  down = { x, y, cell, acted };
}
export function pointerUp(x, y) {
  if (!down || !S.G) { down = null; return; }
  const dx = x - down.x, dy = y - down.y, d = Math.hypot(dx, dy);
  if (!down.acted) {
    if (d > 14) move(Math.abs(dx) > Math.abs(dy) ? (dx > 0 ? 'right' : 'left') : (dy > 0 ? 'down' : 'up'));
    else if (down.cell >= 0) { A.sfx.nope(); }
  }
  down = null;
}

// ---------- update ----------
export function update(dt) {
  const G = S.G; S.t += dt; updateParts(dt);
  if (!G) return;
  if (!S.won && playingFn()) G.sec += dt;
  const k = Math.min(1, dt * 26);
  for (let i = 0; i < G.board.length; i++) { const v = G.board[i]; if (!v) continue; const p = S.pos[v], t = cellXY(i, G.n); p.x += (t.x - p.x) * k; p.y += (t.y - p.y) * k; }
  for (let v = 1; v < S.flash.length; v++) if (S.flash[v] > 0) S.flash[v] = Math.max(0, S.flash[v] - dt * 1.6);
  S.peekA += ((S.peek ? 1 : 0) - S.peekA) * Math.min(1, dt * 14);
  S.shake = Math.max(0, S.shake - dt);
  S.beam += (Pz.progress(G) - S.beam) * Math.min(1, dt * 3);
  if (S.won) {
    S.wonT += dt;
    if (S.wonT > 1.05 && S.wonT - dt <= 1.05) {
      comic(W / 2, LY.fy + LY.F / 2, 'PROJECTED!', '#d62828', true);
      if (!V.reduced) { slips(W, ['#ffd166', '#fff7e8', '#ef476f', '#8ecae6']); S.shake = 0.25; }
      ring(W / 2, LY.scr.y + LY.scr.s / 2, AMBER, true);
    }
    if (S.wonT > 2.6 && S.wonT - dt <= 2.6) hooks.solved();
  }
  // dust in the lantern's beam
  if (!V.reduced && S.motes.length < 26 && Math.random() < dt * 8) S.motes.push({ x: W / 2 + (Math.random() - 0.5) * 120, y: LY.fy - Math.random() * 10, vy: -8 - Math.random() * 10, life: 4 + Math.random() * 3, ph: Math.random() * 6 });
  for (let i = S.motes.length - 1; i >= 0; i--) { const m = S.motes[i]; m.life -= dt; m.y += m.vy * dt; m.x += Math.sin(S.t + m.ph) * 4 * dt; if (m.life <= 0 || m.y < LY.thTop) S.motes.splice(i, 1); }
}

// ---------- drawing ----------
export function draw(H) {
  const c = V.ctx, G = S.G;
  c.fillStyle = '#1a0b1e'; c.fillRect(0, 0, W, H);
  const sh = S.shake > 0 && !V.reduced ? S.shake * 14 : 0;
  c.save(); if (sh) c.translate((Math.random() - 0.5) * sh, (Math.random() - 0.5) * sh);
  drawTheatre(LY.thTop, LY.thH, S.t, { lit: G ? G.lit : null, n: G ? G.n : 3, src: S.src, live: S.won && S.wonT > 1 ? S.live : null, full: S.won || S.peekA > 0.5, peek: S.peekA, curtain: 1 });
  drawBeam(G ? 0.25 + S.beam * 0.55 : 0.4);
  drawCarrier();
  if (G) drawGlass(G);
  c.restore();
  drawHud(G);
  drawParts();
}

// The theatre: velvet curtains, a valance with a fringe, and the screen.
// opts: { lit (per cell, or null for all), n, src (canvas), live (scene id
// to paint live), full (show the whole picture), peek, curtain (0 shut, 1 open), focus (blur 0-3) }
export function drawTheatre(top, h, t, o) {
  const c = V.ctx, scr = screenRect(top, h), pul = A.pulse();
  // the wall behind
  const g = c.createLinearGradient(0, top, 0, top + h); g.addColorStop(0, '#2b1130'); g.addColorStop(1, '#170818');
  c.fillStyle = g; c.fillRect(0, top, W, h);
  // the screen and what is projected on it
  c.save(); roundRect(scr.x - 6, scr.y - 6, scr.s + 12, scr.s + 12, 6); c.fillStyle = '#efe6d2'; c.fill(); c.lineWidth = 3; c.strokeStyle = OUT; c.stroke(); c.restore();
  c.fillStyle = '#120a14'; c.fillRect(scr.x, scr.y, scr.s, scr.s);
  projection(scr, t, o);
  // a soft vignette, like lantern light
  const vg = c.createRadialGradient(scr.x + scr.s / 2, scr.y + scr.s / 2, scr.s * 0.35, scr.x + scr.s / 2, scr.y + scr.s / 2, scr.s * 0.75);
  vg.addColorStop(0, 'rgba(18,10,20,0)'); vg.addColorStop(1, 'rgba(18,10,20,.55)'); c.fillStyle = vg; c.fillRect(scr.x, scr.y, scr.s, scr.s);
  // curtains: they part as `curtain` goes to 1, and sway on the beat
  const open = clamp(o.curtain === undefined ? 1 : o.curtain, 0, 1), sway = V.reduced ? 0 : Math.sin(t * 0.8) * 1.5 + pul * 1.2;
  const side = (W / 2) * (1 - open) + 34 * open;
  for (const dir of [-1, 1]) {
    const x0 = dir < 0 ? 0 : W, x1 = dir < 0 ? side + sway : W - side - sway;
    c.beginPath(); c.moveTo(x0, top); c.lineTo(x1, top);
    c.quadraticCurveTo(x1 + dir * -6, top + h * 0.6, x1 + dir * (open > 0.5 ? -10 : 0), top + h); c.lineTo(x0, top + h); c.closePath();
    const cg = c.createLinearGradient(x0, 0, x1, 0); cg.addColorStop(0, '#5c0f24'); cg.addColorStop(1, VELVET); c.fillStyle = cg; c.fill(); c.lineWidth = 2.5; c.strokeStyle = OUT; c.stroke();
    // folds
    const wide = Math.abs(x1 - x0);
    for (let k = 1; k < 4; k++) { const fx = x0 + (x1 - x0) * (k / 4); c.beginPath(); c.moveTo(fx, top); c.quadraticCurveTo(fx + dir * -3, top + h * 0.5, fx + dir * (-4 + Math.sin(t + k) * 1.5), top + h); c.lineWidth = Math.max(1, wide / 40); c.strokeStyle = 'rgba(30,0,10,.45)'; c.stroke(); }
    // a tie-back
    if (open > 0.6) { const tx = x0 + (x1 - x0) * 0.8; c.beginPath(); c.ellipse(tx, top + h * 0.62, 5, 2.4, 0, 0, Math.PI * 2); c.fillStyle = AMBER; c.fill(); c.lineWidth = 1.5; c.strokeStyle = OUT; c.stroke(); }
  }
  // the valance and its fringe
  c.fillStyle = '#7a1630'; c.beginPath(); c.moveTo(0, top); c.lineTo(W, top); c.lineTo(W, top + 12);
  for (let k = 12; k >= 0; k--) { const x = (k / 12) * W; c.quadraticCurveTo(x + W / 24, top + 20, x, top + 12); }
  c.closePath(); c.fill(); c.lineWidth = 2.5; c.strokeStyle = OUT; c.stroke();
  for (let k = 0; k <= 24; k++) { const x = (k / 24) * W; c.beginPath(); c.arc(x, top + 13 + (k % 2 ? 4 : 2), 1.6, 0, Math.PI * 2); c.fillStyle = AMBER; c.fill(); }
}
// the screen: square, clear of the valance (22 px) and the curtains (44 px a side)
export function screenRect(top, h, fresh) {
  if (!fresh && top === LY.thTop && h === LY.thH) return LY.scr;
  const s = Math.round(Math.min(h - 34, W - 88)); return { x: (W - s) / 2, y: top + 24 + Math.max(0, (h - 34 - s) / 2), s };
}
// what the lantern throws on the screen: lit tiles only, or the whole picture
function projection(scr, t, o) {
  const c = V.ctx, n = o.n, cs = scr.s / n;
  const flick = V.reduced ? 1 : 0.94 + 0.06 * Math.sin(t * 23) * Math.sin(t * 7.1);
  c.save(); c.beginPath(); c.rect(scr.x, scr.y, scr.s, scr.s); c.clip();
  if (o.live) { if (o.prev && (o.fade || 0) < 1) liveAt(scr, o.prev, t, 1); liveAt(scr, o.live, t, o.fade === undefined ? 1 : o.fade); blurOver(scr, o.focus || 0); }
  else if (o.src) {
    const sp = o.src.width / n;
    if (o.full || !o.lit) { c.globalAlpha = o.lit ? Math.max(0.35, o.peek || 0) * flick : flick; c.drawImage(o.src, scr.x, scr.y, scr.s, scr.s); c.globalAlpha = 1; if (o.focus) blurOver(scr, o.focus); }
    if (o.lit) for (let i = 0; i < o.lit.length; i++) {
      if (!o.lit[i]) continue;
      const sx = (i % n) * sp, sy = Math.floor(i / n) * sp;
      c.globalAlpha = flick; c.drawImage(o.src, sx, sy, sp, sp, scr.x + (i % n) * cs, scr.y + Math.floor(i / n) * cs, cs + 0.5, cs + 0.5); c.globalAlpha = 1;
      const v = i + 1; if (S.flash[v] > 0 && S.G && o.lit === S.G.lit) { c.fillStyle = `rgba(255,240,200,${S.flash[v] * 0.6})`; c.fillRect(scr.x + (i % n) * cs, scr.y + Math.floor(i / n) * cs, cs, cs); }
    }
  }
  // a little grain
  if (!V.reduced) for (let k = 0; k < 14; k++) { c.fillStyle = `rgba(255,255,255,${0.05 + hash(k + Math.floor(t * 12)) * 0.07})`; c.fillRect(scr.x + hash(k * 3.3 + Math.floor(t * 12)) * scr.s, scr.y + hash(k * 7.1 + Math.floor(t * 12)) * scr.s, 1, 1 + hash(k) * 3); }
  c.restore();
}
// a scene painted live (it moves) through its own canvas, so it can fade in
const liveCvs = {};
function liveAt(scr, id, t, a) {
  const c = V.ctx, px = Math.max(16, Math.round(scr.s * c.getTransform().a));
  const cv = liveCvs[id] || (liveCvs[id] = document.createElement('canvas'));
  if (cv.width !== px) cv.width = cv.height = px;
  paint(cv.getContext('2d'), px, id, t);
  c.globalAlpha = a; c.drawImage(cv, scr.x, scr.y, scr.s, scr.s); c.globalAlpha = 1;
}
// Out-of-focus projection: the screen's pixels blurred back over themselves
// (a canvas blur filter where there is one, else shrunk and drawn back up).
const blurCv = typeof document !== 'undefined' ? document.createElement('canvas') : null;
const hasFilter = (() => { try { const t = document.createElement('canvas').getContext('2d'); t.filter = 'blur(2px)'; return t.filter === 'blur(2px)'; } catch (e) { return false; } })();
export function blurOver(scr, focus) {
  if (!focus || focus >= 3 || !blurCv) return;
  const c = V.ctx, m = c.getTransform(), sx = scr.x * m.a + m.e, sy = scr.y * m.d + m.f, sw = Math.round(scr.s * m.a);
  const bx = blurCv.getContext('2d');
  c.save(); c.setTransform(1, 0, 0, 1, 0, 0);
  if (hasFilter) {
    if (blurCv.width !== sw) blurCv.width = blurCv.height = sw;
    bx.clearRect(0, 0, sw, sw); bx.drawImage(c.canvas, sx, sy, sw, sw, 0, 0, sw, sw);
    c.beginPath(); c.rect(sx, sy, sw, sw); c.clip();
    c.filter = `blur(${(focus === 1 ? 2.4 : 1) * m.a}px)`; c.drawImage(blurCv, sx, sy); c.filter = 'none';
  } else {
    const w = Math.max(8, Math.round(sw * (focus === 1 ? 0.28 : 0.5)));
    if (blurCv.width !== w) blurCv.width = blurCv.height = w;
    bx.imageSmoothingEnabled = true; bx.drawImage(c.canvas, sx, sy, sw, sw, 0, 0, w, w);
    c.imageSmoothingEnabled = true; c.globalAlpha = focus === 1 ? 0.9 : 0.7; c.drawImage(blurCv, sx, sy, sw, sw);
  }
  c.restore();
}
function drawBeam(a) {
  const c = V.ctx, scr = LY.scr, x0 = W / 2, y0 = LY.fy + 4;
  c.save(); c.globalCompositeOperation = 'lighter';
  const g = c.createLinearGradient(0, y0, 0, scr.y + scr.s);
  g.addColorStop(0, `rgba(255,214,140,${0.16 * a})`); g.addColorStop(1, `rgba(255,214,140,${0.03 * a})`);
  c.fillStyle = g; c.beginPath(); c.moveTo(x0 - 16, y0); c.lineTo(scr.x + 4, scr.y + scr.s); c.lineTo(scr.x + scr.s - 4, scr.y + scr.s); c.lineTo(x0 + 16, y0); c.closePath(); c.fill();
  for (const m of S.motes) { c.fillStyle = `rgba(255,236,190,${0.35 * Math.min(1, m.life)})`; c.fillRect(m.x, m.y, 1.4, 1.4); }
  c.restore();
}
// the wooden slide carrier, with brass corners and a lens plate at the top
function drawCarrier() {
  const c = V.ctx, { fx, fy, F } = LY;
  c.save(); c.shadowColor = 'rgba(0,0,0,.5)'; c.shadowOffsetY = 6; c.shadowBlur = 0;
  roundRect(fx, fy, F, F, 10); c.fillStyle = '#7a4a2a'; c.fill(); c.restore();
  roundRect(fx, fy, F, F, 10); c.lineWidth = 3; c.strokeStyle = OUT; c.stroke();
  c.save(); roundRect(fx, fy, F, F, 10); c.clip();
  for (let k = 0; k < 14; k++) { c.beginPath(); const y = fy + 3 + k * (F / 14); c.moveTo(fx, y); c.bezierCurveTo(fx + F * 0.3, y + 3, fx + F * 0.6, y - 3, fx + F, y + 1); c.lineWidth = 1; c.strokeStyle = 'rgba(40,18,8,.28)'; c.stroke(); }
  c.restore();
  for (const [x, y] of [[fx, fy], [fx + F, fy], [fx, fy + F], [fx + F, fy + F]]) {
    c.beginPath(); c.moveTo(x, y); c.lineTo(x + (x === fx ? 16 : -16), y); c.lineTo(x, y + (y === fy ? 16 : -16)); c.closePath(); c.fillStyle = '#d4a017'; c.fill(); c.lineWidth = 2; c.strokeStyle = OUT; c.stroke();
    c.beginPath(); c.arc(x + (x === fx ? 5 : -5), y + (y === fy ? 5 : -5), 1.6, 0, Math.PI * 2); c.fillStyle = OUT; c.fill();
  }
  c.fillStyle = '#120a14'; c.fillRect(LY.gx - 1, LY.gy - 1, LY.G + 2, LY.G + 2);
}
function drawGlass(G) {
  const c = V.ctx, n = G.n, cs = LY.G / n, gap = n >= 5 ? 1.5 : 2, r = Math.max(3, 8 - n);
  const sp = S.src.width / n, wonA = S.won ? clamp((S.wonT - 0.4) / 0.6, 0, 1) : 0;
  c.save(); c.beginPath(); c.rect(LY.gx, LY.gy, LY.G, LY.G); c.clip();
  if (wonA >= 1 && S.live) { c.translate(LY.gx, LY.gy); paint(c, LY.G, S.live, S.t); c.translate(-LY.gx, -LY.gy); }
  else {
    for (let v = 1; v < n * n; v++) {
      const p = S.pos[v]; if (!p) continue;
      const home = v - 1, sx = (home % n) * sp, sy = Math.floor(home / n) * sp;
      const lit = G.lit[G.board.indexOf(v)], gg = gap * (1 - wonA);
      const x = p.x + gg / 2, y = p.y + gg / 2, w = cs - gg;
      c.save(); roundRect(x, y, w, w, r * (1 - wonA)); c.clip();
      c.drawImage(S.src, sx, sy, sp, sp, x - (gap - gg) / 2, y - (gap - gg) / 2, cs, cs);
      if (!lit && !S.won) { c.fillStyle = 'rgba(26,10,32,.34)'; c.fillRect(x, y, w, w); }
      if (S.flash[v] > 0) { // a glint sweeping across the glass
        const f = S.flash[v], sx2 = x + (1 - f) * w * 1.6 - w * 0.3;
        const gr = c.createLinearGradient(sx2 - 12, y, sx2 + 12, y + w); gr.addColorStop(0, 'rgba(255,255,255,0)'); gr.addColorStop(0.5, `rgba(255,250,220,${0.7 * f})`); gr.addColorStop(1, 'rgba(255,255,255,0)');
        c.fillStyle = gr; c.fillRect(x, y, w, w);
      }
      c.restore();
      if (wonA < 1) {
        roundRect(x, y, w, w, r); c.lineWidth = lit ? 2.2 : 1.4; c.strokeStyle = lit ? hexA(AMBER, 0.9 * (1 - wonA)) : `rgba(42,15,44,${0.9 * (1 - wonA)})`; c.stroke();
        if (SAVE.numbers && !S.won) {
          const fsz = Math.max(10, cs * 0.17); c.font = `900 ${fsz}px system-ui, sans-serif`;
          const tw = c.measureText(String(v)).width + 7; roundRect(x + 3, y + 3, tw, fsz + 5, 4); c.fillStyle = 'rgba(42,15,44,.72)'; c.fill();
          c.fillStyle = '#fff7e8'; c.textAlign = 'left'; c.textBaseline = 'middle'; c.fillText(String(v), x + 6.5, y + 3 + (fsz + 5) / 2 + 0.5);
        }
      }
    }
    // the last piece slides into the gap once the slide is solved
    if (S.won) {
      const v = n * n, i = v - 1, sx = (i % n) * sp, sy = Math.floor(i / n) * sp, x = LY.gx + (i % n) * cs, y = LY.gy + Math.floor(i / n) * cs;
      c.globalAlpha = clamp(S.wonT / 0.5, 0, 1); c.drawImage(S.src, sx, sy, sp, sp, x, y, cs, cs); c.globalAlpha = 1;
    }
  }
  // peek: the whole picture shows through the glass
  if (S.peekA > 0.02 && !S.won) { c.globalAlpha = S.peekA * 0.88; c.drawImage(S.src, LY.gx, LY.gy, LY.G, LY.G); c.globalAlpha = 1; }
  // the hinted tile
  if (S.hint >= 0 && !S.won) {
    const p = cellXY(S.hint, n), pul = 0.5 + 0.5 * Math.sin(S.t * 6);
    c.lineWidth = 4; c.strokeStyle = `rgba(122,229,130,${0.6 + pul * 0.4})`; roundRect(p.x + 2, p.y + 2, cs - 4, cs - 4, r); c.stroke();
    const g = G.board.indexOf(0), q = cellXY(g, n), ax = q.x + cs / 2 - (p.x + cs / 2), ay = q.y + cs / 2 - (p.y + cs / 2), d = Math.hypot(ax, ay) || 1;
    const mx = p.x + cs / 2 + (ax / d) * (cs * 0.5 + pul * 4), my = p.y + cs / 2 + (ay / d) * (cs * 0.5 + pul * 4);
    c.save(); c.translate(mx, my); c.rotate(Math.atan2(ay, ax)); c.beginPath(); c.moveTo(9, 0); c.lineTo(-6, -8); c.lineTo(-6, 8); c.closePath(); c.fillStyle = '#7ae582'; c.fill(); c.lineWidth = 2.5; c.strokeStyle = OUT; c.stroke(); c.restore();
  }
  c.restore();
  // glass sheen
  c.save(); c.globalAlpha = 0.07; c.fillStyle = '#ffffff'; c.beginPath(); c.moveTo(LY.gx, LY.gy); c.lineTo(LY.gx + LY.G * 0.45, LY.gy); c.lineTo(LY.gx, LY.gy + LY.G * 0.45); c.closePath(); c.fill(); c.restore();
  if (S.won && S.wonT > 1 && !V.reduced) for (let k = 0; k < 3; k++) star4(LY.gx + hash(k + Math.floor(S.wonT * 3)) * LY.G, LY.gy + hash(k * 9 + Math.floor(S.wonT * 3)) * LY.G, 5 + hash(k) * 5, '#fff7e8', S.t);
}
const fmtT = (sec) => { sec = Math.floor(sec); return Math.floor(sec / 60) + ':' + String(sec % 60).padStart(2, '0'); };
function drawHud(G) {
  const c = V.ctx;
  c.fillStyle = '#12060f'; c.fillRect(0, 0, W, LY.hud); c.fillStyle = OUT; c.fillRect(0, LY.hud - 3, W, 3);
  if (!G) return;
  c.textAlign = 'left'; c.textBaseline = 'middle';
  c.font = '900 14px system-ui, sans-serif'; c.fillStyle = '#fff7e8'; c.fillText(S.title, 10, 14);
  c.font = '700 11px system-ui, sans-serif'; c.fillStyle = 'rgba(255,247,232,.7)'; c.fillText(S.sub, 10, 31);
  // moves against par, and the clock
  const x = 248;
  c.textAlign = 'right'; c.font = '900 15px system-ui, sans-serif'; c.fillStyle = G.moves <= Math.ceil(G.par * 1) ? '#ffd166' : '#fff7e8';
  c.fillText(String(G.moves), x - 34, 15); c.font = '700 10px system-ui, sans-serif'; c.fillStyle = 'rgba(255,247,232,.65)'; c.fillText('moves', x - 34, 31);
  c.textAlign = 'left'; c.font = '900 12px system-ui, sans-serif'; c.fillStyle = '#ffd166'; c.fillText('par ' + G.par, x - 28, 15);
  c.font = '700 10px system-ui, sans-serif'; c.fillStyle = 'rgba(255,247,232,.65)'; c.fillText(fmtT(G.sec), x - 28, 31);
}
export { fmtT };
