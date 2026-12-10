// Boot, layout, the frame loop and input. Chomp Alley is held upright: the
// stage is 360 logical px wide and as tall as the screen's shape allows
// (600-800); the 15 x 18 maze sits between the HUD and the pocket bar.
import { V } from './gfx.js';
import { W, H_MIN, H_MAX, BLOCKS, HUNTERS, ITEMS, KEEPSAKES, COATS } from './data.js';
import { app, SAVE, persist } from './save.js';
import * as A from './audio.js';
import * as R from './alley.js';
import { S, update, drawScene, drawMenuScene, layout } from './world.js';
import { openTitle, pauseGame, resumeGame, begin, openDen } from './ui.js';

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
  V.H = Math.round(Math.max(H_MIN, Math.min(H_MAX, (W * ah) / aw)));
  SCALE = Math.min(aw / W, ah / V.H);
  DPR = Math.min(2, window.devicePixelRatio || 1);
  S.res = Math.min(3, Math.round(SCALE * DPR * 4) / 4 || 1);
  cv.width = Math.round(W * SCALE * DPR); cv.height = Math.round(V.H * SCALE * DPR);
  cv.style.width = W * SCALE + 'px'; cv.style.height = V.H * SCALE + 'px';
  stage.style.width = W * SCALE + 'px'; stage.style.height = V.H * SCALE + 'px';
  stage.style.setProperty('--s', SCALE);
  layout();
  if (window.innerWidth > window.innerHeight && window.innerHeight <= 520) pauseGame();
}
window.addEventListener('resize', fit);
window.addEventListener('orientationchange', () => setTimeout(fit, 150));
window.addEventListener('kb-navbar-ready', fit);
document.addEventListener('visibilitychange', () => { if (document.hidden) pauseGame(); });
window.addEventListener('pagehide', () => pauseGame());

// ---------- input: swipe anywhere to steer ----------
// Each swipe turns Nib the moment it's long enough, and a held finger can
// keep steering: the anchor moves to where the last turn was read.
const SWIPE = 14; // logical px
let drag = null;
function playing() { return app.screen === 'play' && !app.paused && S.n && !S.n.over; }
function toStage(e) { const r = stage.getBoundingClientRect(); return { x: (e.clientX - r.left) / SCALE, y: (e.clientY - r.top) / SCALE }; }
stage.addEventListener('pointerdown', (e) => {
  if (e.target.closest('button, .screen.show, input, label')) return;
  A.initAudio();
  if (!playing()) return;
  e.preventDefault();
  const p = toStage(e);
  drag = { id: e.pointerId, x: p.x, y: p.y };
  try { stage.setPointerCapture(e.pointerId); } catch (err) {}
});
stage.addEventListener('pointermove', (e) => {
  if (!drag || e.pointerId !== drag.id) return;
  const p = toStage(e), dx = p.x - drag.x, dy = p.y - drag.y;
  if (Math.max(Math.abs(dx), Math.abs(dy)) < SWIPE) return;
  const dir = Math.abs(dx) > Math.abs(dy) ? (dx > 0 ? 1 : 3) : (dy > 0 ? 2 : 0);
  if (playing()) R.setWant(S.n, dir);
  drag.x = p.x; drag.y = p.y;
});
const endDrag = (e) => { if (drag && e.pointerId === drag.id) drag = null; };
stage.addEventListener('pointerup', endDrag);
stage.addEventListener('pointercancel', endDrag);

const KEYS = { ArrowUp: 0, KeyW: 0, ArrowRight: 1, KeyD: 1, ArrowDown: 2, KeyS: 2, ArrowLeft: 3, KeyA: 3 };
window.addEventListener('keydown', (e) => {
  if ((e.code === 'Escape' || e.code === 'KeyP') && (app.screen === 'play' || app.screen === 'pause')) { e.preventDefault(); app.paused ? resumeGame() : pauseGame(); return; }
  if (e.code === 'KeyM') { toggleMute(); return; }
  if (!playing()) return;
  if (e.code in KEYS) { e.preventDefault(); R.setWant(S.n, KEYS[e.code]); }
  if (e.code === 'Space' || e.code === 'KeyE') { e.preventDefault(); usePocket(); }
});
function usePocket() { if (!playing()) return; A.initAudio(); if (!R.useItem(S.n) && S.n.phase === 'play') A.sfx.no(); }
$('pocketBtn').addEventListener('pointerdown', (e) => { e.preventDefault(); e.stopPropagation(); usePocket(); });
$('pocketBtn').addEventListener('click', (e) => { if (e.detail === 0) usePocket(); }); // keyboard activation
function toggleMute() { SAVE.muted = !SAVE.muted; A.setMuted(SAVE.muted); $('muteBtn').textContent = SAVE.muted ? '✕' : '♪'; persist(); }
$('muteBtn').textContent = SAVE.muted ? '✕' : '♪';
$('muteBtn').addEventListener('click', toggleMute);
$('pauseBtn').addEventListener('click', pauseGame);

// ---------- loop ----------
let last = performance.now();
function frame(now) {
  const dt = Math.min(0.05, (now - last) / 1000); last = now;
  V.ctx.setTransform(SCALE * DPR, 0, 0, SCALE * DPR, 0, 0);
  if (S.n && (app.screen === 'play' || app.screen === 'pause')) {
    if (!app.paused && app.screen !== 'pause') update(dt);
    drawScene();
  } else drawMenuScene(dt);
  requestAnimationFrame(frame);
}
fit();
openTitle();
requestAnimationFrame(frame);

// Test handle for headless checks; nothing in the game uses it.
window.chompAlley = { app, S, SAVE, R, A, BLOCKS, HUNTERS, ITEMS, KEEPSAKES, COATS, begin, openTitle, openDen, pauseGame, resumeGame, persist };
