// Boot, layout, the frame loop and input. Mosaica is held upright: the stage
// is 360 logical px wide and as tall as the screen allows (600-780); the
// frame (the board, the grate and the tray) sits at the bottom, so extra
// height shows more of the kiln's dome and the sky.
import { V } from './gfx.js';
import { W, H_MIN, H_MAX, FRAME_H, GRATE_Y, BX, COLS, CELL, KILNS, GLAZES } from './data.js';
import { app, SAVE, persist } from './save.js';
import * as A from './audio.js';
import * as Rules from './rules.js';
import { S, update, drawScene, drawMenuScene, slotAt, lift, moveHeld, release, cancelHeld, rotateSlot, armMend, cancelMend, rowAt, mendRow, keySel, keyMove, keyTurn, keyDrop, playable } from './world.js';
import { openTitle, pauseGame, resumeGame, begin, openCourt, showScreen } from './ui.js';

const $ = (id) => document.getElementById(id);
const cv = $('cv'), stage = $('stage');
V.ctx = cv.getContext('2d');
V.prefReduced = !!(window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches);
V.reduced = SAVE.reduced || V.prefReduced;
A.setVolumes(SAVE.music, SAVE.sfx); A.setMuted(SAVE.muted);
let SCALE = 1, DPR = 1;

function fit() {
  const wrap = $('wrap'), aw = wrap.clientWidth || window.innerWidth, ah = wrap.clientHeight || window.innerHeight;
  // the height follows the screen's shape, so tall phones aren't letterboxed
  const H = Math.round(Math.max(H_MIN, Math.min(H_MAX, (W * ah) / aw)));
  if (!(app.screen === 'play' || app.screen === 'pause')) { V.H = H; V.oy = H - FRAME_H; }
  SCALE = Math.min(aw / W, ah / V.H);
  DPR = Math.min(2, window.devicePixelRatio || 1);
  V.k = SCALE * DPR;
  cv.width = Math.round(W * SCALE * DPR); cv.height = Math.round(V.H * SCALE * DPR);
  cv.style.width = W * SCALE + 'px'; cv.style.height = V.H * SCALE + 'px';
  stage.style.width = W * SCALE + 'px'; stage.style.height = V.H * SCALE + 'px';
  stage.style.setProperty('--s', SCALE); stage.style.setProperty('--court-h', Math.max(180, V.H - 330) + 'px');
  // the Mend button sits on the right of the grate strip
  const mb = $('mendBtn');
  mb.style.top = (V.oy + GRATE_Y - 2) * SCALE + 'px'; mb.style.left = (BX + COLS * CELL - 80) * SCALE + 'px';
  if (window.innerWidth > window.innerHeight && window.innerHeight <= 520) pauseGame();
}
window.addEventListener('resize', fit);
window.addEventListener('orientationchange', () => setTimeout(fit, 150));
window.addEventListener('kb-navbar-ready', fit);
document.addEventListener('visibilitychange', () => { if (document.hidden) pauseGame(); });
window.addEventListener('pagehide', () => pauseGame());

// ---------- input: drag a piece from the tray to a column; tap to turn it ----------
function logical(e) { const r = stage.getBoundingClientRect(); return { x: (e.clientX - r.left) / SCALE, y: (e.clientY - r.top) / SCALE }; }
let cand = null;
const DRAG = 9;
stage.addEventListener('pointerdown', (e) => {
  if (e.target.closest('button, .screen.show, input, label')) return;
  A.initAudio();
  if (!playable() || app.paused) return;
  e.preventDefault();
  const p = logical(e);
  if (S.armed) { const r = rowAt(p.x, p.y); if (r >= 0 && Rules.canMend(S.F, r)) mendRow(r); else cancelMend(); return; }
  const slot = slotAt(p.x, p.y);
  if (slot < 0 || !S.F.tray[slot]) return;
  cand = { id: e.pointerId, slot, x: p.x, y: p.y, lifted: false };
  try { stage.setPointerCapture(e.pointerId); } catch (err) {}
});
stage.addEventListener('pointermove', (e) => {
  if (!cand || e.pointerId !== cand.id) return;
  const p = logical(e);
  if (!cand.lifted) { if (Math.hypot(p.x - cand.x, p.y - cand.y) < DRAG) return; if (!lift(cand.slot, p.x, p.y)) { cand = null; return; } cand.lifted = true; }
  moveHeld(p.x, p.y);
});
stage.addEventListener('pointerup', (e) => {
  if (!cand || e.pointerId !== cand.id) return;
  if (cand.lifted) { moveHeld(...Object.values(logical(e))); release(); } else rotateSlot(cand.slot);
  cand = null;
});
stage.addEventListener('pointercancel', () => { cancelHeld(); cand = null; });

window.addEventListener('keydown', (e) => {
  if ((e.code === 'Escape' || e.code === 'KeyP') && (app.screen === 'play' || app.screen === 'pause')) {
    e.preventDefault();
    if (e.code === 'Escape' && S.armed) { cancelMend(); return; }
    app.paused ? resumeGame() : pauseGame(); return;
  }
  if (e.code === 'KeyM') { toggleMute(); return; }
  if (app.screen !== 'play' || app.paused || !playable()) return;
  const map = { Digit1: 0, Digit2: 1, Digit3: 2 };
  if (e.code in map) { e.preventDefault(); keySel(map[e.code]); }
  else if (e.code === 'ArrowLeft' || e.code === 'KeyA') { e.preventDefault(); keyMove(-1); }
  else if (e.code === 'ArrowRight' || e.code === 'KeyD') { e.preventDefault(); keyMove(1); }
  else if (e.code === 'ArrowUp' || e.code === 'KeyW' || e.code === 'KeyR') { e.preventDefault(); if (S.armed) keyMove(-1); else keyTurn(); }
  else if (e.code === 'ArrowDown' || e.code === 'KeyS') { e.preventDefault(); if (S.armed) keyMove(1); else keyDrop(); }
  else if (e.code === 'Space' || e.code === 'Enter') { e.preventDefault(); keyDrop(); }
  else if (e.code === 'KeyG') { e.preventDefault(); armMend(); }
});
function toggleMute() { SAVE.muted = !SAVE.muted; A.setMuted(SAVE.muted); $('muteBtn').textContent = SAVE.muted ? '✕' : '♪'; persist(); }
$('muteBtn').textContent = SAVE.muted ? '✕' : '♪';
$('muteBtn').addEventListener('click', toggleMute);
$('pauseBtn').addEventListener('click', pauseGame);
$('mendBtn').addEventListener('click', () => { A.initAudio(); armMend(); });

// ---------- loop ----------
let last = performance.now();
function frame(now) {
  const dt = Math.min(0.05, (now - last) / 1000); last = now;
  V.ctx.setTransform(SCALE * DPR, 0, 0, SCALE * DPR, 0, 0);
  if (S.F && (app.screen === 'play' || app.screen === 'pause' || app.screen === 'result')) {
    if (!app.paused && app.screen !== 'pause') update(dt);
    drawScene(app.paused ? 0 : dt);
  } else drawMenuScene(dt, SAVE.kiln);
  requestAnimationFrame(frame);
}
fit();
openTitle();
requestAnimationFrame(frame);

// Test handle for headless checks; nothing in the game uses it.
window.mosaica = { app, S, SAVE, Rules, A, V, KILNS, GLAZES, begin, openTitle, openCourt, showScreen, pauseGame, resumeGame, persist, update, keySel, keyMove, keyTurn, keyDrop, armMend, mendRow };
