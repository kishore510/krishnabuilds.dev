// Boot, layout, the frame loop and input. Koala Climb is held upright: the
// stage is 360 logical px wide and as tall as the screen allows (560-760).
import { V } from './gfx.js';
import { W, H_MIN, H_MAX, DIFF, BANDS, CRITTERS } from './data.js';
import { app, SAVE, persist } from './save.js';
import * as A from './audio.js';
import * as R from './climb.js';
import { S, update, drawScene, drawMenuScene } from './world.js';
import { openTitle, pauseGame, resumeGame, begin, openWardrobe, openGuide, tapped } from './ui.js';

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
  if (!S.run || S.run.over) V.H = H; // keep the stage the same during a climb
  SCALE = Math.min(aw / W, ah / V.H);
  DPR = Math.min(2, window.devicePixelRatio || 1);
  cv.width = Math.round(W * SCALE * DPR); cv.height = Math.round(V.H * SCALE * DPR);
  cv.style.width = W * SCALE + 'px'; cv.style.height = V.H * SCALE + 'px';
  stage.style.width = W * SCALE + 'px'; stage.style.height = V.H * SCALE + 'px';
  stage.style.setProperty('--s', SCALE);
  if (window.innerWidth > window.innerHeight && window.innerHeight <= 520) pauseGame();
}
window.addEventListener('resize', fit);
window.addEventListener('orientationchange', () => setTimeout(fit, 150));
window.addEventListener('kb-navbar-ready', fit);
document.addEventListener('visibilitychange', () => { if (document.hidden) pauseGame(); });
window.addEventListener('pagehide', () => pauseGame());

// ---------- input: tap a half of the screen; swipe up to leap ----------
function playing() { return app.screen === 'play' && !app.paused && S.run && !S.run.over; }
let touch = null;
stage.addEventListener('pointerdown', (e) => {
  if (e.target.closest('button, .screen.show, input, label')) return;
  A.initAudio();
  if (!playing()) return;
  e.preventDefault();
  const r = stage.getBoundingClientRect(), x = (e.clientX - r.left) / SCALE;
  touch = { id: e.pointerId, y: e.clientY, t: e.timeStamp, leapt: false };
  R.tap(S.run, x < W / 2 ? 0 : 1);
  tapped();
});
stage.addEventListener('pointermove', (e) => {
  if (!touch || e.pointerId !== touch.id || touch.leapt || !playing()) return;
  if (touch.y - e.clientY > 36 * SCALE && e.timeStamp - touch.t < 400) { touch.leapt = true; R.leap(S.run); }
});
const endTouch = (e) => { if (touch && e.pointerId === touch.id) touch = null; };
stage.addEventListener('pointerup', endTouch);
stage.addEventListener('pointercancel', endTouch);

window.addEventListener('keydown', (e) => {
  if ((e.code === 'Escape' || e.code === 'KeyP') && (app.screen === 'play' || app.screen === 'pause')) { e.preventDefault(); app.paused ? resumeGame() : pauseGame(); return; }
  if (e.code === 'KeyM') { toggleMute(); return; }
  if (!playing() || e.repeat) return;
  if (e.code === 'ArrowLeft' || e.code === 'KeyA') { e.preventDefault(); R.switchTo(S.run, 0); tapped(); }
  if (e.code === 'ArrowRight' || e.code === 'KeyD') { e.preventDefault(); R.switchTo(S.run, 1); tapped(); }
  if (e.code === 'ArrowUp' || e.code === 'KeyW' || e.code === 'Space') { e.preventDefault(); R.leap(S.run); tapped(); }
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
  if (S.run && (app.screen === 'play' || app.screen === 'pause' || app.screen === 'result')) {
    if (!app.paused && app.screen !== 'pause') update(dt);
    drawScene(app.paused ? 0 : dt);
  } else drawMenuScene(dt);
  requestAnimationFrame(frame);
}
fit();
openTitle();
requestAnimationFrame(frame);

// Test handle for headless checks; nothing in the game uses it.
window.koalaClimb = { app, S, SAVE, R, A, DIFF, BANDS, CRITTERS, begin, openTitle, openWardrobe, openGuide, pauseGame, resumeGame };
