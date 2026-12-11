// Boot, layout, the frame loop and input. Brick Breaker is held upright: the
// stage is 360 logical px wide and as tall as the screen allows (600-780),
// because the ember needs room to fall and one thumb steers the board.
import { V } from './gfx.js';
import { W, H_MIN, H_MAX, CHARMS, WALLS } from './data.js';
import { app, SAVE, persist } from './save.js';
import * as A from './audio.js';
import * as Rules from './rules.js';
import { S, update, drawScene, drawMenuScene, aim, letGo, setHeld } from './world.js';
import { openTitle, pauseGame, resumeGame, begin, openHall, showScreen } from './ui.js';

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
  if (!(app.screen === 'play' || app.screen === 'pause' || app.screen === 'stall')) V.H = H;
  SCALE = Math.min(aw / W, ah / V.H);
  DPR = Math.min(2, window.devicePixelRatio || 1);
  V.k = SCALE * DPR;
  cv.width = Math.round(W * SCALE * DPR); cv.height = Math.round(V.H * SCALE * DPR);
  cv.style.width = W * SCALE + 'px'; cv.style.height = V.H * SCALE + 'px';
  stage.style.width = W * SCALE + 'px'; stage.style.height = V.H * SCALE + 'px';
  stage.style.setProperty('--s', SCALE); stage.style.setProperty('--list-h', (V.H - 150) + 'px');
  if (window.innerWidth > window.innerHeight && window.innerHeight <= 520) pauseGame();
}
window.addEventListener('resize', fit);
window.addEventListener('orientationchange', () => setTimeout(fit, 150));
window.addEventListener('kb-navbar-ready', fit);
document.addEventListener('visibilitychange', () => { if (document.hidden) pauseGame(); });
window.addEventListener('pagehide', () => pauseGame());

// ---------- input ----------
// Touch: drag anywhere and the board follows the drag (not the finger, so
// the thumb never covers it); let go to launch. Mouse: the board follows the
// pointer; click to launch. Keys: arrows or A/D steer, Space launches.
function playing() { return app.screen === 'play' && !app.paused && S.r && !S.r.over; }
const toX = (clientX) => { const rc = cv.getBoundingClientRect(); return ((clientX - rc.left) / rc.width) * W; };
let drag = null;
stage.addEventListener('pointerdown', (e) => {
  if (e.target.closest('button, .screen.show, input, label')) return;
  A.initAudio();
  if (!playing()) return;
  e.preventDefault();
  drag = { id: e.pointerId, x0: toX(e.clientX), b0: S.r.board.x, mouse: e.pointerType === 'mouse' };
  try { stage.setPointerCapture(e.pointerId); } catch (err) {}
  setHeld(true);
});
stage.addEventListener('pointermove', (e) => {
  if (!playing()) return;
  if (e.pointerType === 'mouse' && !e.target.closest('.screen.show')) { aim(toX(e.clientX)); return; }
  if (!drag || drag.id !== e.pointerId) return;
  aim(drag.b0 + (toX(e.clientX) - drag.x0) * 1.25);
});
function up(e) { if (!drag || drag.id !== e.pointerId) return; drag = null; setHeld(false); if (playing()) letGo(); }
stage.addEventListener('pointerup', up);
stage.addEventListener('pointercancel', (e) => { if (drag && drag.id === e.pointerId) { drag = null; setHeld(false); } });
const keys = { left: false, right: false };
window.addEventListener('keydown', (e) => {
  if ((e.code === 'Escape' || e.code === 'KeyP') && (app.screen === 'play' || app.screen === 'pause')) { e.preventDefault(); app.paused ? resumeGame() : pauseGame(); return; }
  if (e.code === 'KeyM') { toggleMute(); return; }
  if (!playing()) return;
  if (e.code === 'ArrowLeft' || e.code === 'KeyA') { keys.left = true; e.preventDefault(); }
  if (e.code === 'ArrowRight' || e.code === 'KeyD') { keys.right = true; e.preventDefault(); }
  if ((e.code === 'Space' || e.code === 'Enter' || e.code === 'ArrowUp') && !e.repeat) { e.preventDefault(); letGo(); }
});
window.addEventListener('keyup', (e) => {
  if (e.code === 'ArrowLeft' || e.code === 'KeyA') keys.left = false;
  if (e.code === 'ArrowRight' || e.code === 'KeyD') keys.right = false;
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
  if (playing() && (keys.left || keys.right)) aim(S.r.board.x + (keys.right - keys.left) * 520 * dt * 2);
  if (S.r && (app.screen === 'play' || app.screen === 'pause' || app.screen === 'stall' || app.screen === 'result')) {
    if (!app.paused && app.screen === 'play') update(dt);
    drawScene(app.paused ? 0 : dt);
  } else drawMenuScene(dt);
  requestAnimationFrame(frame);
}
fit();
openTitle();
requestAnimationFrame(frame);

// Test handle for headless checks; nothing in the game uses it.
window.brickBreaker = { app, S, SAVE, Rules, A, V, CHARMS, WALLS, begin, openTitle, openHall, showScreen, pauseGame, resumeGame, persist, update, aim, letGo, fit };
