// Boot, layout, the frame loop and input. Garden Snake is held upright: the
// stage is 360 logical px wide and as tall as the screen allows (600-780);
// the frame (the bed, 15 x 21 cells, and the strip under it) sits at the
// bottom, so extra height is sky and hedge.
import { V } from './gfx.js';
import { W, H_MIN, H_MAX, FRAME_H, PLANTS, BUGS } from './data.js';
import { app, SAVE, persist } from './save.js';
import * as A from './audio.js';
import * as Rules from './rules.js';
import { S, update, drawScene, drawMenuScene, steer, skipCut } from './world.js';
import { openTitle, pauseGame, resumeGame, begin, openMeadow, showScreen } from './ui.js';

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
  stage.style.setProperty('--s', SCALE); stage.style.setProperty('--list-h', (V.H - 140) + 'px');
  if (window.innerWidth > window.innerHeight && window.innerHeight <= 520) pauseGame();
}
window.addEventListener('resize', fit);
window.addEventListener('orientationchange', () => setTimeout(fit, 150));
window.addEventListener('kb-navbar-ready', fit);
document.addEventListener('visibilitychange', () => { if (document.hidden) pauseGame(); });
window.addEventListener('pagehide', () => pauseGame());

// ---------- input: swipe anywhere; a turn fires as soon as the thumb has
// moved far enough, and the swipe can carry on into the next turn ----------
function playing() { return app.screen === 'play' && !app.paused && S.R && !S.R.over; }
let sw = null;
const SWIPE = 16;
stage.addEventListener('pointerdown', (e) => {
  if (e.target.closest('button, .screen.show, input, label')) return;
  A.initAudio();
  if (S.cut) { skipCut(); return; }
  if (!playing()) return;
  e.preventDefault();
  sw = { id: e.pointerId, x: e.clientX, y: e.clientY };
});
stage.addEventListener('pointermove', (e) => {
  if (!sw || e.pointerId !== sw.id || !playing()) return;
  const dx = e.clientX - sw.x, dy = e.clientY - sw.y, min = SWIPE * Math.max(0.6, SCALE);
  if (Math.max(Math.abs(dx), Math.abs(dy)) < min) return;
  if (Math.abs(dx) > Math.abs(dy)) steer(dx > 0 ? 1 : -1, 0); else steer(0, dy > 0 ? 1 : -1);
  sw.x = e.clientX; sw.y = e.clientY;
});
const endSwipe = () => { sw = null; };
stage.addEventListener('pointerup', endSwipe); stage.addEventListener('pointercancel', endSwipe);
const KEYS = { ArrowUp: [0, -1], KeyW: [0, -1], ArrowDown: [0, 1], KeyS: [0, 1], ArrowLeft: [-1, 0], KeyA: [-1, 0], ArrowRight: [1, 0], KeyD: [1, 0] };
window.addEventListener('keydown', (e) => {
  if ((e.code === 'Escape' || e.code === 'KeyP') && (app.screen === 'play' || app.screen === 'pause')) { e.preventDefault(); app.paused ? resumeGame() : pauseGame(); return; }
  if (e.code === 'KeyM') { toggleMute(); return; }
  if (e.code in KEYS && playing()) { e.preventDefault(); if (!e.repeat) steer(...KEYS[e.code]); }
  else if ((e.code === 'Space' || e.code === 'Enter') && S.cut) skipCut();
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
  if (S.R && (app.screen === 'play' || app.screen === 'pause' || app.screen === 'result')) {
    if (!app.paused && app.screen !== 'pause') update(dt);
    drawScene(app.paused ? 0 : dt);
  } else drawMenuScene(dt);
  requestAnimationFrame(frame);
}
fit();
openTitle();
requestAnimationFrame(frame);

// Test handle for headless checks; nothing in the game uses it.
window.gardenSnake = { app, S, SAVE, Rules, A, V, PLANTS, BUGS, begin, openTitle, openMeadow, showScreen, pauseGame, resumeGame, persist, steer, update };
