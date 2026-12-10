// Boot, layout, the frame loop and input. Hoops is held upright: the stage
// is 360 logical px wide and as tall as the screen allows (560-760); the
// physics frame (540 tall) sits at the bottom, so extra height is sky.
import { V } from './gfx.js';
import { W, H_MIN, H_MAX, FRAME_H, COURTS, STICKERS } from './data.js';
import { app, SAVE, persist } from './save.js';
import * as A from './audio.js';
import * as R from './shot.js';
import { S, update, drawScene, drawMenuScene } from './world.js';
import { openTitle, pauseGame, resumeGame, begin, openCourts, openCard } from './ui.js';

const $ = (id) => document.getElementById(id);
const cv = $('cv'), stage = $('stage');
V.ctx = cv.getContext('2d');
V.prefReduced = !!(window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches);
V.reduced = SAVE.reduced || V.prefReduced;
A.setVolumes(SAVE.music, SAVE.sfx); A.setMuted(SAVE.muted);
let SCALE = 1, DPR = 1;

function fit() {
  const aw = window.innerWidth, ah = window.innerHeight - (window.kbNavbarHeight || 0) - (window.kbBottomReserve || 0);
  // the height follows the screen's shape, so tall phones aren't letterboxed
  const H = Math.round(Math.max(H_MIN, Math.min(H_MAX, (W * ah) / aw)));
  if (!(app.screen === 'play' || app.screen === 'pause')) { V.H = H; V.oy = H - FRAME_H; }
  SCALE = Math.min(aw / W, ah / V.H);
  DPR = Math.min(2, window.devicePixelRatio || 1);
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

// ---------- input: a flick anywhere; its shape is the shot ----------
function playing() { return app.screen === 'play' && !app.paused && S.g && !S.g.over; }
function toFrame(e) { const r = stage.getBoundingClientRect(); return { x: (e.clientX - r.left) / SCALE, y: (e.clientY - r.top) / SCALE }; }
stage.addEventListener('pointerdown', (e) => {
  if (e.target.closest('button, .screen.show, input, label')) return;
  A.initAudio();
  if (!playing() || S.drag) return;
  e.preventDefault();
  const p = toFrame(e);
  S.drag = { id: e.pointerId, x0: p.x, y0: p.y, x: p.x, y: p.y };
  try { stage.setPointerCapture(e.pointerId); } catch (err) {}
});
stage.addEventListener('pointermove', (e) => {
  if (!S.drag || e.pointerId !== S.drag.id) return;
  const p = toFrame(e); S.drag.x = p.x; S.drag.y = p.y;
});
stage.addEventListener('pointerup', (e) => {
  if (!S.drag || e.pointerId !== S.drag.id) return;
  const d = S.drag, p = toFrame(e); S.drag = null;
  if (playing()) R.flick(S.g, p.x - d.x0, p.y - d.y0);
});
stage.addEventListener('pointercancel', (e) => { if (S.drag && e.pointerId === S.drag.id) S.drag = null; });

window.addEventListener('keydown', (e) => {
  if ((e.code === 'Escape' || e.code === 'KeyP') && (app.screen === 'play' || app.screen === 'pause')) { e.preventDefault(); app.paused ? resumeGame() : pauseGame(); return; }
  if (e.code === 'KeyM') toggleMute();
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
  const inGame = S.g && !S.g.demo && (app.screen === 'play' || app.screen === 'pause' || app.screen === 'result' || app.screen === 'card');
  if (inGame) {
    if (!app.paused && app.screen !== 'pause') update(dt);
    drawScene(app.paused ? 0 : dt);
  } else drawMenuScene(dt);
  requestAnimationFrame(frame);
}
fit();
openTitle();
requestAnimationFrame(frame);

// Test handle for headless checks; nothing in the game uses it.
window.hoops = { app, S, SAVE, R, A, COURTS, STICKERS, begin, openTitle, openCourts, openCard, pauseGame, resumeGame, persist };
