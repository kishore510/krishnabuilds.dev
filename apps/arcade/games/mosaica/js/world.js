// Runs a firing: holds the piece under your finger, turns the rules' events
// into a queue of acts (a piece falling, rows going white-hot and bursting
// into shards, gold pouring into a seam, ash rising), with sound, hints and
// the HUD. The title screen shows the kiln tiling itself.
import { V, OUT, ell, line, label, roundRect, glow, hexA, clamp, lerp } from './gfx.js';
import { W, COLS, ROWS, CELL, BX, BY, GRATE_Y, TRAY_Y, TRAY_H, SLOT_W, SLOT_X, GLAZES, KILN, HEAT, HINTS, GOLD } from './data.js';
import * as Rules from './rules.js';
import * as A from './audio.js';
import * as FX from './fx.js';
import { SAVE, persist, layRows } from './save.js';
import { tile, ghost, piece as drawPiece, flame, goldPip } from './art.js';
import { build, drawBackdrop, drawFireGlow, drawGrate, drawSmoke } from './scenery.js';

export const S = { F: null, kiln: 'terracotta', disp: null, acts: [], act: null, held: null, pending: null, armed: false, sel: 0, kbd: false, kcol: 3, squash: [], shake: 0, flash: 0, flashCol: '#ffffff', flare: 0, onEnd: null, done: false, dead: null, rotated: false, demo: null, laid: 0 };
const $ = (id) => document.getElementById(id);
const fmt = (n) => Number(n).toLocaleString('en-GB');
const LIFT = 34; // a held piece floats this far above the finger
const cellX = (c) => BX + c * CELL, cellY = (r) => V.oy + BY + r * CELL;

// ---------- hints and toasts ----------
let hintTimer = 0, toastTimer = 0;
export function hint(key, delay) {
  if (SAVE.hintsSeen[key] || !HINTS[key]) return;
  SAVE.hintsSeen[key] = true; persist();
  setTimeout(() => { const el = $('hint'); if (!el || !S.F) return; el.textContent = HINTS[key]; el.classList.add('show'); clearTimeout(hintTimer); hintTimer = setTimeout(() => el.classList.remove('show'), 4200); }, delay || 0);
}
export function toast(text) { const el = $('toast'); if (!el) return; el.textContent = text; el.classList.add('show'); clearTimeout(toastTimer); toastTimer = setTimeout(() => el.classList.remove('show'), 1700); }

// ---------- a firing ----------
export function startGame(kiln) {
  S.kiln = KILN[kiln] ? kiln : 'terracotta'; S.done = false;
  S.F = Rules.newFiring({ seed: (Math.random() * 2 ** 31) >>> 0, kiln: S.kiln });
  Object.assign(S, { disp: Rules.copyBoard(S.F.board), acts: [], act: null, held: null, pending: null, armed: false, sel: 0, kbd: false, kcol: 3, squash: [], shake: 0, flash: 0, flare: 0, dead: null, rotated: false });
  FX.clearParts(); setMend();
  A.startSong(KILN[S.kiln].song, 'game', () => (S.F && !S.F.over ? Math.min(4, S.F.heat + (S.F.streak >= 2 ? 1 : 0)) : 0));
  hint('drag', 400);
}
const busy = () => !!(S.act || S.acts.length);
export const playable = () => S.F && !S.F.over && !S.dead;

// the Mend button follows the gold
export function setMend() {
  const b = $('mendBtn'); if (!b) return;
  const F = S.F, n = F ? F.gold : 0;
  b.disabled = !F || F.over || n < 1;
  b.classList.toggle('armed', S.armed);
  b.querySelector('b').textContent = n;
}

// ---------- input from main.js (logical px) ----------
export function slotAt(x, y) {
  if (y < V.oy + TRAY_Y - 4 || y > V.oy + TRAY_Y + TRAY_H + 8) return -1;
  for (let i = 0; i < 3; i++) if (x >= SLOT_X[i] - 4 && x <= SLOT_X[i] + SLOT_W + 4) return i;
  return -1;
}
export function rotateSlot(i) {
  if (!playable() || !S.F.tray[i]) return;
  if (Rules.rotate(S.F, i)) { A.sfx.turn(); S.rotated = true; S.trayPop = { i, t: 0 }; }
}
export function lift(i, x, y) {
  if (!playable() || !S.F.tray[i] || S.pending) return false;
  if (S.armed) cancelMend();
  S.held = { slot: i, x, y, col: -1 }; S.kbd = false; A.sfx.lift();
  moveHeld(x, y); return true;
}
function heldShape() { return Rules.shapeOf(S.F.tray[S.held.slot]); }
export function moveHeld(x, y) {
  const H = S.held; if (!H) return;
  H.x = x; H.y = y;
  const sh = heldShape(), col = clamp(Math.round((x - (sh.w * CELL) / 2 - BX) / CELL), 0, COLS - sh.w);
  const over = y < V.oy + TRAY_Y + 6;
  if (over && col !== H.col && H.col >= 0) A.sfx.slide();
  H.col = over ? col : -1;
}
export function release() {
  const H = S.held; if (!H) return;
  S.held = null;
  if (H.col < 0) return; // back to the tray
  tryDrop(H.slot, H.col, H.y - LIFT);
}
export function cancelHeld() { S.held = null; }
function tryDrop(slot, col, fromY) {
  const F = S.F, sh = Rules.shapeOf(F.tray[slot]);
  if (!Rules.fits(F.board, sh, col)) { A.sfx.no(); hint('nofit'); S.noFit = { col, w: sh.w, t: 0 }; return false; }
  if (busy()) { S.pending = { slot, col, fromY }; return true; }
  const p = F.tray[slot], ev = Rules.drop(F, slot, col);
  if (!ev) return false;
  queue(ev, { fromY, id: p.id, rot: p.rot });
  if (F.ashOn && !F.over && F.ashIn <= 3 && !ev.some((e) => e.type === 'ash')) A.sfx.tick(F.ashIn);
  if (!S.rotated && F.drops === 2) hint('rotate', 300);
  return true;
}
// mending: arm, then a tap on a row
export function armMend() {
  if (!playable() || S.F.gold < 1) return;
  if (S.armed) { cancelMend(); return; }
  if (!Rules.mendable(S.F).length) { A.sfx.no(); toast('No row can be mended yet: a row needs 5 tiles and up to 3 gaps.'); return; }
  S.armed = true; S.held = null; A.sfx.arm(); setMend();
  S.krow = Rules.mendable(S.F).slice(-1)[0];
}
export function cancelMend() { S.armed = false; setMend(); }
export function rowAt(x, y) { if (x < BX || x > BX + COLS * CELL) return -1; const r = Math.floor((y - V.oy - BY) / CELL); return r >= 0 && r < ROWS ? r : -1; }
export function mendRow(r) {
  if (!S.armed || busy()) return;
  if (!Rules.canMend(S.F, r)) { A.sfx.no(); return; }
  S.armed = false;
  const ev = Rules.mend(S.F, r); setMend();
  if (ev) queue(ev, {});
}
// keyboard: pick a slot, move a column, turn, drop
export function keySel(i) { if (!playable() || !S.F.tray[i]) return; S.sel = i; S.kbd = true; const sh = Rules.shapeOf(S.F.tray[i]); S.kcol = clamp(S.kcol, 0, COLS - sh.w); A.sfx.lift(); }
export function keyMove(d) {
  if (!playable()) return;
  if (S.armed) { const m = Rules.mendable(S.F); if (!m.length) return; const i = Math.max(0, m.indexOf(S.krow)); S.krow = m[clamp(i + d, 0, m.length - 1)]; return; }
  if (!S.F.tray[S.sel]) return; S.kbd = true;
  const sh = Rules.shapeOf(S.F.tray[S.sel]); S.kcol = clamp(S.kcol + d, 0, COLS - sh.w); A.sfx.slide();
}
export function keyTurn() { if (!playable()) return; S.kbd = true; rotateSlot(S.sel); const p = S.F.tray[S.sel]; if (p) S.kcol = clamp(S.kcol, 0, COLS - Rules.shapeOf(p).w); }
export function keyDrop() {
  if (!playable()) return;
  if (S.armed) { mendRow(S.krow); return; }
  if (!S.F.tray[S.sel]) return; S.kbd = true;
  tryDrop(S.sel, S.kcol, V.oy + BY - CELL * 2);
}

// ---------- events into acts ----------
function queue(ev, info) {
  for (const e of ev) {
    if (e.type === 'land') S.acts.push({ ...e, kind: 'land', t: 0, dur: 0.15, fromY: info.fromY });
    else if (e.type === 'fire') S.acts.push({ ...e, kind: 'fire', t: 0, dur: 0.36 });
    else if (e.type === 'mend') S.acts.push({ ...e, kind: 'mend', t: 0, dur: 0.45 });
    else if (e.type === 'ash') S.acts.push({ ...e, kind: 'ash', t: 0, dur: 0.4 });
    else S.acts.push({ ...e, kind: 'now', t: 0, dur: 0 });
  }
}
const firstAct = () => { S.act = S.acts.shift() || null; if (S.act) beginAct(S.act); };
function beginAct(a) {
  const F = S.F;
  switch (a.kind) {
    case 'fire': A.sfx.fire(a.rows.length, a.streak, a.sets.some(Boolean)); S.flare = 1; break;
    case 'mend': A.sfx.mend(a.gaps.length); a.gaps.forEach((c) => FX.dust(cellX(c) + CELL / 2, cellY(a.row) + CELL / 2, 6)); break;
    case 'ash': S.disp = a.after; A.sfx.ash(); S.shake = Math.max(S.shake, 5); for (let c = 0; c < COLS; c++) FX.puff(cellX(c) + CELL / 2, cellY(ROWS - 1) + CELL); hint('ash', 600); break;
    case 'now': nowEvent(a); break;
  }
}
function nowEvent(e) {
  const F = S.F;
  switch (e.type) {
    case 'heat': {
      A.sfx.heat(e.heat); S.flare = 1.5; S.flash = 0.3; S.flashCol = KILN[S.kiln].fire;
      FX.comic(W / 2, cellY(3), HEAT[e.heat].name.toUpperCase() + '!', '#ff6b3d', true);
      toast(`${HEAT[e.heat].name}: rows score x${HEAT[e.heat].mult}`); hint('heat', 1800);
      break;
    }
    case 'gold': A.sfx.gold(); setMend(); FX.dust(W - 60, V.oy + GRATE_Y + 10, 14); if (Rules.mendable(F).length) hint('gold', 600); break;
    case 'ashOn': toast(`Ash rises every ${e.ashIn} drops now`); break;
    case 'stuck': hint('low'); A.sfx.warn(); toast('No piece fits: mend a row with gold!'); break;
    case 'end': endFiring(e); break;
  }
}
function endAct(a) {
  if (a.after) S.disp = a.after;
  switch (a.kind) {
    case 'land': {
      A.sfx.land(Math.min(...a.cells.map((c) => c[0])), a.cells.length);
      S.squash = a.cells.map(([r, c]) => ({ r, c, t: 0 }));
      a.cells.forEach(([r, c], i) => { if (i % 2 === 0) FX.burst(cellX(c) + CELL / 2, cellY(r) + CELL, '#c8b8a0', 3, 0.5); });
      if (Rules.stackTop(S.F.board) <= 2 && !S.F.over) { hint('low', 200); if (S.F.gold > 0 && Rules.mendable(S.F).length) hint('gold'); }
      break;
    }
    case 'fire': {
      const F = S.F;
      a.rows.forEach((r, i) => {
        const str = a.strings[i];
        for (let c = 0; c < COLS; c++) { const G = GLAZES[str[c]]; FX.shards(cellX(c) + CELL / 2, cellY(r) + CELL / 2, G.base, G.hi, 3); if (c % 2 === 0) FX.mote(cellX(c) + CELL / 2, cellY(r) + CELL / 2, 50, 30, G.base, c * 0.03 + i * 0.05); }
        if (a.sets[i]) { FX.comic(W / 2, cellY(r) + 4, 'SET!', '#2a9a8e', false); hint('set', 800); }
      });
      A.sfx.shards();
      const midY = cellY(a.rows[0]) + CELL / 2;
      FX.popText(W / 2, midY - 18, `+${fmt(a.pts)}`, a.rows.length > 1 ? '#ffe066' : '#fff7e8', a.rows.length > 1 ? 18 : 15);
      const words = [null, null, 'DOUBLE!', 'TRIPLE!', 'KILNFUL!'];
      if (a.rows.length >= 2) { FX.comic(W / 2, midY - 50, words[Math.min(4, a.rows.length)], '#ff6b3d', true); S.shake = Math.max(S.shake, 3 + a.rows.length * 2); S.flash = 0.25; S.flashCol = '#fff3c0'; }
      if (a.streak >= 2) { FX.popText(W / 2, midY + 14, `STREAK x${a.streak}`, '#7ae582', 12); hint('streak', 900); }
      if (a.gold) { FX.comic(W / 2, midY - 40, 'MENDED!', '#e8b830', true); FX.dust(W / 2, midY, 20); }
      if (F.rows === a.rows.length) hint('fire', 500);
      // the rows above slide down into place
      const fired = new Set(a.rows), survivors = []; for (let r = 0; r < ROWS; r++) if (!fired.has(r)) survivors.push(r);
      S.slide = { t: 0, from: Array.from({ length: ROWS }, (_, j) => (j < a.rows.length ? j : survivors[j - a.rows.length])) };
      break;
    }
    case 'ash': if (a.spilled) S.shake = 10; break;
  }
}

function endFiring(e) {
  const F = S.F;
  S.dead = { t: 0, why: e.why }; S.held = null; S.armed = false; setMend();
  $('hint').classList.remove('show');
  if (e.why === 'overflow') { A.sfx.overflow(); S.shake = 10; S.flash = 0.4; S.flashCol = '#ff9a7a'; FX.comic(W / 2, cellY(2), 'OVERFLOW!', '#ff4d6d', true); }
  else if (e.why === 'stuck') { A.sfx.cool(); FX.comic(W / 2, cellY(2), 'NO ROOM!', '#ff4d6d', true); }
  else A.sfx.cool();
  A.fadeSong(1.4);
  setTimeout(() => { if (S.F === F) finish(); }, e.why === 'quench' ? 200 : 1700);
}
function finish() {
  const F = S.F; if (!F || S.done) return; S.done = true;
  const prev = SAVE.best[F.kiln] || 0;
  SAVE.firings++; SAVE.rows += F.rows; SAVE.sets += F.stats.sets;
  if (F.score > prev) SAVE.best[F.kiln] = F.score;
  const before = SAVE.court.length, lay = layRows(SAVE, F.fired);
  persist();
  S.onEnd && S.onEnd({ F, prev, lay, before });
}

// ---------- update ----------
export function update(dt) {
  if (!S.F) return;
  let left = dt;
  if (!S.act && S.acts.length) firstAct();
  while (S.act && left >= 0) {
    const a = S.act; a.t += left;
    if (a.t < a.dur) { left = -1; break; }
    left = a.t - a.dur; endAct(a); S.act = null;
    if (S.acts.length) firstAct(); else break;
  }
  if (!busy() && S.pending) { const p = S.pending; S.pending = null; tryDrop(p.slot, p.col, p.fromY); }
  if (S.dead) S.dead.t += dt;
  tickShared(dt);
}
function tickShared(dt) {
  FX.updateParts(dt);
  S.shake = Math.max(0, S.shake - dt * 22); S.flash = Math.max(0, S.flash - dt); S.flare = Math.max(0, S.flare - dt * 1.5);
  S.squash.forEach((q) => (q.t += dt)); S.squash = S.squash.filter((q) => q.t < 0.25);
  if (S.slide) { S.slide.t += dt; if (S.slide.t > 0.2) S.slide = null; }
  if (S.noFit) { S.noFit.t += dt; if (S.noFit.t > 0.5) S.noFit = null; }
  if (S.trayPop) { S.trayPop.t += dt; if (S.trayPop.t > 0.2) S.trayPop = null; }
  const heat = S.F ? S.F.heat : 1;
  if (Math.random() < dt * (2 + heat * 1.5)) FX.ember(BX + Math.random() * COLS * CELL, V.oy + GRATE_Y, KILN[S.kiln].fire);
}

// ---------- drawing ----------
function boardTiles(b, opts) {
  const o = opts || {}, act = S.act;
  const hot = act && act.kind === 'fire' ? new Set(act.rows) : null, hk = act ? Math.min(1, act.t / 0.26) : 0;
  const sl = S.slide && !(act && act.kind === 'fire') ? S.slide : null, se = sl ? Math.min(1, sl.t / 0.18) : 1, ee = 1 - (1 - se) * (1 - se);
  const ash = act && act.kind === 'ash' ? 1 - Math.min(1, act.t / act.dur) : 0, ae = ash * ash;
  const c = V.ctx;
  c.save(); c.beginPath(); c.rect(BX - 2, V.oy + BY - 2, COLS * CELL + 4, ROWS * CELL + 4); c.clip();
  for (let r = 0; r < ROWS; r++) {
    let ry = r;
    if (sl) ry = lerp(sl.from[r], r, ee);
    ry += ae;
    for (let col = 0; col < COLS; col++) {
      const g = b[r][col];
      if (!g) {
        if (act && act.kind === 'mend' && act.row === r && act.gaps.includes(col)) { const s = CELL * Math.min(1, act.t / 0.35), x = cellX(col) + (CELL - s) / 2, y = V.oy + BY + ry * CELL + (CELL - s) / 2; if (s > 1) tile('g', x, y, s); }
        continue;
      }
      const sq = S.squash.find((q) => q.r === r && q.c === col);
      const sqk = sq ? Math.sin((sq.t / 0.25) * Math.PI) * (1 - sq.t / 0.25) : 0;
      tile(g, cellX(col), V.oy + BY + ry * CELL, CELL, { hot: hot && hot.has(r) ? hk : 0, sq: sqk });
    }
  }
  c.restore();
}
export function drawScene(dt) {
  const c = V.ctx, F = S.F; if (!F) return;
  V.clock += dt;
  const K = KILN[S.kiln], beat = A.pulse();
  build(V.k || 1, S.kiln, V.H);
  drawBackdrop(); drawSmoke(V.clock, F.heat);
  c.save();
  if (S.shake > 0 && !V.reduced) c.translate((Math.random() - 0.5) * S.shake, (Math.random() - 0.5) * S.shake);
  const top = Rules.stackTop(S.disp), danger = top <= 2 ? (3 - top) / 3 : 0;
  drawFireGlow(K, F.heat, beat, playable() ? danger : 0);
  // the board, and a falling piece
  const act = S.act;
  if (act && act.kind === 'land') {
    const pre = act.after.map((row) => row.slice()); act.cells.forEach(([r, cc]) => (pre[r][cc] = ''));
    boardTiles(pre);
    const e = Math.min(1, act.t / act.dur), ee = e * e;
    for (const [r, cc] of act.cells) {
      const minR = Math.min(...act.cells.map((q) => q[0])), y0 = (act.fromY != null ? act.fromY : cellY(-2)) + (r - minR) * CELL - CELL;
      tile(act.glaze, cellX(cc), lerp(y0, cellY(r), ee), CELL);
    }
  } else boardTiles(S.disp);
  // mending: the rows that can take gold
  if (S.armed && playable()) {
    const m = Rules.mendable(F);
    for (const r of m) {
      const y = cellY(r), sel = S.krow === r, p = 0.5 + 0.5 * Math.sin(V.clock * 8);
      roundRect(BX - 3, y - 1, COLS * CELL + 6, CELL + 2, 6); c.lineWidth = sel ? 4 : 2.5; c.strokeStyle = hexA('#ffd46a', 0.6 + p * 0.4); c.stroke();
      F.board[r].forEach((g, cc) => { if (!g) { ell(cellX(cc) + CELL / 2, y + CELL / 2, 6 + p * 2, 6 + p * 2, hexA('#e8b830', 0.5 + p * 0.3)); } });
    }
  }
  // the held piece and its landing
  const H = S.held;
  if (H && playable()) {
    const p = F.tray[H.slot], sh = Rules.shapeOf(p);
    if (H.col >= 0) {
      const y = Rules.landing(F.board, sh, H.col);
      if (y >= 0) {
        for (const [r, cc] of sh.cells) ghost(cellX(H.col + cc), cellY(y + r), CELL, GLAZES[p.glaze].base, 1);
        // a guide down each column
        c.globalAlpha = 0.18; c.fillStyle = '#fff7e8'; c.fillRect(cellX(H.col), V.oy + BY, sh.w * CELL, (y) * CELL); c.globalAlpha = 1;
      } else { c.globalAlpha = 0.35; c.fillStyle = '#ff3a2a'; c.fillRect(cellX(H.col), V.oy + BY, sh.w * CELL, CELL * 2); c.globalAlpha = 1; }
    }
    const px = H.col >= 0 ? cellX(H.col) : H.x - (sh.w * CELL) / 2;
    const py = H.y - LIFT - sh.h * CELL;
    c.globalAlpha = 0.95; drawPiece(sh, p.glaze, px, py, CELL); c.globalAlpha = 1;
  }
  // keyboard cursor
  if (S.kbd && !H && playable() && !S.armed && F.tray[S.sel]) {
    const p = F.tray[S.sel], sh = Rules.shapeOf(p), y = Rules.landing(F.board, sh, S.kcol);
    if (y >= 0) for (const [r, cc] of sh.cells) ghost(cellX(S.kcol + cc), cellY(y + r), CELL, GLAZES[p.glaze].base, 1);
    drawPiece(sh, p.glaze, cellX(S.kcol), V.oy + BY + 2, CELL, { a: 0.6 });
  }
  if (S.noFit) { c.globalAlpha = 0.5 * (1 - S.noFit.t / 0.5); c.fillStyle = '#ff3a2a'; c.fillRect(cellX(S.noFit.col), V.oy + BY, S.noFit.w * CELL, CELL * 3); c.globalAlpha = 1; }
  drawGrate(K, F.heat, V.clock, S.flare);
  drawTray(F, beat);
  FX.drawParts();
  if (S.flash > 0 && !V.reduced) { c.globalAlpha = S.flash * 0.55; c.fillStyle = S.flashCol; c.fillRect(0, 0, W, V.H); c.globalAlpha = 1; }
  c.restore();
  drawHUD(F, beat);
}

function drawTray(F, beat) {
  const c = V.ctx, y = V.oy + TRAY_Y;
  for (let i = 0; i < 3; i++) {
    const x = SLOT_X[i], p = F.tray[i], held = S.held && S.held.slot === i, selK = S.kbd && S.sel === i;
    const pop = S.trayPop && S.trayPop.i === i ? Math.sin((S.trayPop.t / 0.2) * Math.PI) * 4 : 0;
    roundRect(x, y + 4, SLOT_W, TRAY_H - 4, 12); c.fillStyle = OUT; c.fill();
    roundRect(x, y - pop, SLOT_W, TRAY_H - 4, 12); c.fillStyle = held ? '#d8ccb4' : selK ? '#fff0b0' : '#fff7e8'; c.fill(); c.lineWidth = 3; c.strokeStyle = OUT; c.stroke();
    if (!p || held) { roundRect(x + 10, y + 8, SLOT_W - 20, TRAY_H - 20, 8); c.setLineDash([4, 4]); c.lineWidth = 2; c.strokeStyle = hexA(OUT, 0.3); c.stroke(); c.setLineDash([]); continue; }
    const sh = Rules.shapeOf(p), s = Math.min(18, (SLOT_W - 30) / sh.w, (TRAY_H - 18) / sh.h);
    const bob = V.reduced ? 0 : beat * 1.5;
    const fitsAny = Rules.turns(p.id).some((t) => { for (let col = 0; col + t.w <= COLS; col++) if (Rules.fits(F.board, t, col)) return true; return false; });
    drawPiece(sh, p.glaze, x + (SLOT_W - 14 - sh.w * s) / 2, y + (TRAY_H - 4 - sh.h * s) / 2 - bob - pop, s, { a: fitsAny ? 1 : 0.35 });
    // the turn mark
    if (Rules.turns(p.id).length > 1) {
      const cx = x + SLOT_W - 13, cy = y + 13 - pop;
      c.beginPath(); c.arc(cx, cy, 6, 0.4, Math.PI * 1.7); c.lineWidth = 2; c.strokeStyle = hexA(OUT, 0.55); c.stroke();
      c.beginPath(); c.moveTo(cx + 6.5, cy - 4); c.lineTo(cx + 5, cy + 2); c.lineTo(cx + 1, cy - 2); c.closePath(); c.fillStyle = hexA(OUT, 0.55); c.fill();
    }
  }
}

function drawHUD(F, beat) {
  const c = V.ctx;
  // score, best and rows, on a cream tab
  roundRect(8, 8, 132, 46, 12); c.fillStyle = '#fff7e8'; c.fill(); c.lineWidth = 3; c.strokeStyle = OUT; c.stroke();
  c.font = "900 21px system-ui, -apple-system, 'Segoe UI', Roboto, Arial, sans-serif"; c.textAlign = 'left'; c.textBaseline = 'middle'; c.fillStyle = OUT;
  c.fillText(fmt(F.score), 17, 25);
  c.font = "800 9.5px system-ui, -apple-system, 'Segoe UI', Roboto, Arial, sans-serif"; c.globalAlpha = 0.7;
  const best = SAVE.best[F.kiln] || 0;
  c.fillText(`${best ? 'BEST ' + fmt(Math.max(best, F.score)) : 'FIRST FIRING'} · ROWS ${F.rows}`, 17, 44); c.globalAlpha = 1;
  // heat: five flames and its name
  const hx = 150;
  label(HEAT[F.heat].name.toUpperCase() + (F.K.mult > 1 ? `  x${+(HEAT[F.heat].mult * F.K.mult).toFixed(2)}` : `  x${HEAT[F.heat].mult}`), hx, 16, 10, '#fff7e8', 'left');
  for (let i = 0; i < HEAT.length; i++) { const on = i <= F.heat, cur = i === F.heat; flame(hx + 6 + i * 17, 38, cur ? 7.5 + beat * 1.2 : 6.5, KILN[F.kiln].fire, on); }
  // progress to the next heat
  if (F.heat < HEAT.length - 1) { const k = (F.rows % F.K.heatEvery) / F.K.heatEvery; roundRect(hx - 2, 50, 86, 5, 2.5); c.fillStyle = hexA('#000000', 0.35); c.fill(); if (k > 0) { roundRect(hx - 2, 50, 86 * k, 5, 2.5); c.fillStyle = '#ffd46a'; c.fill(); } }
  // the grate strip: ash count on the left, gold on the right (the Mend button sits over it)
  const gy = V.oy + GRATE_Y + 11;
  if (F.ashOn && !F.over) {
    const warn = F.ashIn <= 2, p = warn ? 0.5 + 0.5 * Math.sin(V.clock * 10) : 0;
    roundRect(BX - 8, gy - 10, 82, 20, 8); c.fillStyle = warn ? `rgba(255,${80 + p * 60},60,0.95)` : '#4a3e38'; c.fill(); c.lineWidth = 2; c.strokeStyle = OUT; c.stroke();
    label(`ASH IN ${F.ashIn}`, BX + 33, gy, 11, '#fff7e8');
  } else if (F.K.ashFrom > F.heat) label(`ASH AT ${HEAT[F.K.ashFrom].name.toUpperCase()}`, BX + 2, gy, 9, '#d8c8b8', 'left', 800);
  for (let i = 0; i < GOLD.max; i++) goldPip(BX + COLS * CELL - 104 + i * 15, gy, 5.5, i < F.gold);
  if (F.flakes > 0 && F.gold < GOLD.max) label(`${F.flakes}/${GOLD.flakes}`, BX + COLS * CELL - 118, gy, 8, '#e8b830', 'right', 800);
  if (S.armed) label('TAP A GOLD ROW', W / 2, V.oy + BY - 4 + 0, 11, '#ffd46a');
}

// ---------- the title's kiln, tiling itself ----------
export function drawMenuScene(dt, kiln) {
  const c = V.ctx; V.clock += dt;
  const K = KILN[kiln] || KILN.terracotta, beat = A.pulse();
  build(V.k || 1, K.id, V.H);
  drawBackdrop(); drawSmoke(V.clock, 1);
  if (!S.demo || S.demo.kiln !== K.id) S.demo = { kiln: K.id, b: Array.from({ length: ROWS }, () => new Array(COLS).fill('')), t: 0, hot: null };
  const D = S.demo; D.t += dt;
  if (D.hot) { D.hot.t += dt; if (D.hot.t > 0.4) { const r = D.hot.r; for (let cc = 0; cc < COLS; cc++) { const G = GLAZES[D.b[r][cc]]; FX.shards(cellX(cc) + CELL / 2, cellY(r) + CELL / 2, G.base, G.hi, 2); } D.b.splice(r, 1); D.b.unshift(new Array(COLS).fill('')); D.hot = null; } }
  else if (D.t > 0.16) {
    D.t = 0;
    // drop one tile in the lowest open cell of a random column below the 5th row
    const col = Math.floor(Math.random() * COLS); let r = ROWS - 1; while (r >= 0 && D.b[r][col]) r--;
    if (r >= 5) D.b[r][col] = K.glazes[(col + r) % K.glazes.length];
    else { D.b = Array.from({ length: ROWS }, () => new Array(COLS).fill('')); }
    for (let rr = 0; rr < ROWS; rr++) if (D.b[rr].every(Boolean)) { D.hot = { r: rr, t: 0 }; break; }
  }
  drawFireGlow(K, 1, beat, 0);
  for (let r = 0; r < ROWS; r++) for (let cc = 0; cc < COLS; cc++) { const g = D.b[r][cc]; if (g) tile(g, cellX(cc), cellY(r), CELL, { hot: D.hot && D.hot.r === r ? Math.min(1, D.hot.t / 0.3) : 0 }); }
  drawGrate(K, 1, V.clock, 0);
  tickShared(dt); FX.drawParts();
  c.fillStyle = hexA('#1a0e0a', 0.42); c.fillRect(0, 0, W, V.H);
}
