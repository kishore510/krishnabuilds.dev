// Boot, layout, the frame loop and input. Trebuchet is held upright: the
// stage is 360 logical px wide and as tall as the screen allows (580-780);
// the board's tiles shrink to fit and the order panel sits under it.
import { V } from './gfx.js';
import { COLS, ROWS, SIEGES } from './data.js';
import { app, SAVE, persist } from './save.js';
import * as A from './audio.js';
import * as R from './rules.js';
import * as W from './world.js';
import { S, update, drawScene, drawMenuScene } from './world.js';
import { openTitle, openChronicle, openBrief, openWorks, pauseGame, resumeGame, begin } from './ui.js';

const $ = (id) => document.getElementById(id);
const cv = $('cv'), stage = $('stage');
V.ctx = cv.getContext('2d');
V.prefReduced = !!(window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches);
V.reduced = SAVE.reduced || V.prefReduced;
A.setVolumes(SAVE.music, SAVE.sfx); A.setMuted(SAVE.muted);
const LW = 360, H_MIN = 580, H_MAX = 780;
let SCALE = 1, DPR = 1;

function fit() {
  const aw = window.innerWidth, ah = window.innerHeight - (window.kbNavbarHeight || 0) - (window.kbBottomReserve || 0);
  V.W = LW;
  V.H = Math.round(Math.max(H_MIN, Math.min(H_MAX, (LW * ah) / aw)));
  SCALE = Math.min(aw / LW, ah / V.H);
  DPR = Math.min(2, window.devicePixelRatio || 1);
  cv.width = Math.round(LW * SCALE * DPR); cv.height = Math.round(V.H * SCALE * DPR);
  cv.style.width = LW * SCALE + 'px'; cv.style.height = V.H * SCALE + 'px';
  stage.style.width = LW * SCALE + 'px'; stage.style.height = V.H * SCALE + 'px';
  stage.style.setProperty('--s', SCALE);
  const { panelTop } = W.layout(V.H);
  stage.style.setProperty('--panel-top', panelTop + 'px');
  // held sideways on a phone: the rotate card covers the game, so pause it
  if (window.innerWidth > window.innerHeight && window.innerHeight <= 520) pauseGame();
}
window.addEventListener('resize', fit);
window.addEventListener('orientationchange', () => setTimeout(fit, 150));
window.addEventListener('kb-navbar-ready', fit);
document.addEventListener('visibilitychange', () => { if (document.hidden) pauseGame(); });
window.addEventListener('pagehide', () => pauseGame());

// ---------- input: tap a tile ----------
function playing() { return app.screen === 'play' && !app.paused && S.run && !S.run.result; }
function tileAt(e) {
  const r = stage.getBoundingClientRect();
  const x = (e.clientX - r.left) / SCALE - V.bx, y = (e.clientY - r.top) / SCALE - V.by;
  const tx = Math.floor(x / V.T), ty = Math.floor(y / V.T);
  return tx >= 0 && ty >= 0 && tx < COLS && ty < ROWS ? R.idx(tx, ty) : -1;
}
stage.addEventListener('pointerdown', (e) => {
  if (e.target.closest('button, .screen.show, input, label, #panel')) return;
  A.initAudio();
  if (!playing()) return;
  e.preventDefault();
  const i = tileAt(e);
  if (i < 0) { W.deselect(); return; }
  W.tapTile(i);
});

// keyboard: arrows move a cursor, Space/Enter taps it, E ends the turn
let cursor = -1;
window.addEventListener('keydown', (e) => {
  if ((e.code === 'Escape' || e.code === 'KeyP') && (app.screen === 'play' || app.screen === 'pause')) {
    e.preventDefault();
    if (app.screen === 'play' && S.sel != null && e.code === 'Escape') { W.deselect(); return; }
    app.paused ? resumeGame() : pauseGame(); return;
  }
  if (e.code === 'KeyM') { toggleMute(); return; }
  if (!playing()) return;
  const D = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] }[e.code];
  if (D) {
    e.preventDefault();
    if (cursor < 0) cursor = S.run.keepAt;
    const [x, y] = R.xy(cursor), nx = Math.max(0, Math.min(COLS - 1, x + D[0])), ny = Math.max(0, Math.min(ROWS - 1, y + D[1]));
    cursor = R.idx(nx, ny); S.cursor = cursor; return;
  }
  if ((e.code === 'Space' || e.code === 'Enter') && cursor >= 0) { e.preventDefault(); W.tapTile(cursor); return; }
  if (e.code === 'KeyE' && !e.repeat) { e.preventDefault(); W.endTurn(); return; }
  if (e.code === 'KeyU' || e.code === 'Backspace') { e.preventDefault(); W.undo(); }
});
function toggleMute() { SAVE.muted = !SAVE.muted; A.setMuted(SAVE.muted); $('muteBtn').textContent = SAVE.muted ? '✕' : '♪'; persist(); }
$('muteBtn').textContent = SAVE.muted ? '✕' : '♪';
$('muteBtn').addEventListener('click', toggleMute);
$('pauseBtn').addEventListener('click', pauseGame);

// ---------- loop ----------
let last = performance.now();
function frame(now) {
  const dt = Math.min(0.05, (now - last) / 1000); last = now;
  V.ctx.setTransform(SCALE * DPR, 0, 0, SCALE * DPR, 0, 0);
  if ((app.screen === 'play' || app.screen === 'result' || app.screen === 'pause') && S.run) {
    if (!app.paused && app.screen === 'play') update(dt);
    else if (app.screen === 'result') update(dt * 0.5);
    drawScene(app.paused ? 0 : dt);
  } else {
    drawMenuScene(dt);
  }
  requestAnimationFrame(frame);
}
fit();
openTitle();
requestAnimationFrame(frame);

// Test handle for headless checks; nothing in the game uses it.
window.trebuchet = { app, S, SAVE, R, A, W, SIEGES, begin, openTitle, openChronicle, openBrief, openWorks, pauseGame, resumeGame };
