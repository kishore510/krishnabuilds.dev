// Boot, layout, the frame loop and input.
import { V } from './gfx.js';
import { app, SAVE, persist, highestOpen } from './save.js';
import { DIVES, ZONES } from './data.js';
import * as A from './audio.js';
import * as R from './reef.js';
import { S, update, drawScene, drawMenuScene, tap } from './world.js';
import { drawMap } from './scenery.js';
import { openTitle, pauseGame, resumeGame, begin, openBrief, openMap, openShop } from './ui.js';

const $ = (id) => document.getElementById(id);
const cv = $('cv'), stage = $('stage');
V.ctx = cv.getContext('2d');
V.prefReduced = !!(window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches);
V.reduced = SAVE.reduced || V.prefReduced;
A.setVolumes(SAVE.music, SAVE.sfx); A.setMuted(SAVE.muted);
let SCALE = 1, DPR = 1;

function fit() {
  const aw = window.innerWidth, ah = window.innerHeight - (window.kbNavbarHeight || 0) - (window.kbBottomReserve || 0);
  V.W = Math.round(Math.max(640, Math.min(1000, (450 * aw) / ah))); // fill wide phones instead of letterboxing
  SCALE = Math.min(aw / V.W, ah / 450);
  DPR = Math.min(2, window.devicePixelRatio || 1);
  cv.width = Math.round(V.W * SCALE * DPR); cv.height = Math.round(450 * SCALE * DPR);
  cv.style.width = V.W * SCALE + 'px'; cv.style.height = 450 * SCALE + 'px';
  stage.style.width = V.W * SCALE + 'px'; stage.style.height = 450 * SCALE + 'px';
  stage.style.setProperty('--s', SCALE);
  const portrait = window.innerWidth < window.innerHeight;
  if (!portrait && pendingStart) { const go = pendingStart; pendingStart = null; setTimeout(() => (go === 'resume' ? resumeGame() : app.screen === 'title' && $('playBtn').click()), 50); }
  $('rotateHint').style.display = portrait ? 'flex' : 'none';
  window.kbSetChromeHidden?.(portrait || document.body.classList.contains('playing'));
  if (portrait) {
    $('portraitGo').textContent = app.paused ? 'Resume' : 'Start'; $('portraitGo').style.display = '';
    $('portraitMsg').textContent = app.paused ? 'Paused. The game turns sideways when you resume.' : 'The game turns sideways when you start.';
    pauseGame();
  }
}
window.addEventListener('resize', fit);
window.addEventListener('orientationchange', () => setTimeout(fit, 150));
window.addEventListener('kb-navbar-ready', fit);
document.addEventListener('fullscreenchange', () => setTimeout(fit, 100));
document.addEventListener('visibilitychange', () => { if (document.hidden) pauseGame(); });
window.addEventListener('pagehide', () => pauseGame());

// Holding the phone upright: Start goes fullscreen and locks landscape where
// the browser allows it (Android); otherwise it asks you to turn the phone.
let pendingStart = null;
$('portraitGo').addEventListener('click', () => {
  A.initAudio();
  const p = window.kbEnterFullscreen ? window.kbEnterFullscreen(document.documentElement) : null;
  const wasPaused = app.paused;
  Promise.resolve(p).then((locked) => {
    setTimeout(() => {
      if (window.innerWidth >= window.innerHeight) { if (wasPaused) resumeGame(); else if (app.screen === 'title') $('playBtn').click(); return; }
      if (!locked) { pendingStart = wasPaused ? 'resume' : 'play'; $('portraitMsg').textContent = 'Now turn your phone sideways.'; $('portraitGo').style.display = 'none'; }
    }, 400);
  });
});

// ---------- input: tap anywhere to swim ----------
function playing() { return app.screen === 'play' && !app.paused && S.run && S.active; }
stage.addEventListener('pointerdown', (e) => {
  if (e.target.closest('button, .screen.show, input, label')) return;
  A.initAudio();
  if (!playing()) return;
  e.preventDefault();
  tap();
  $('tapHint').classList.add('gone');
});
const KEYS = new Set(['Space', 'ArrowUp', 'KeyW', 'KeyX', 'Enter']);
window.addEventListener('keydown', (e) => {
  if ((e.code === 'Escape' || e.code === 'KeyP') && app.screen === 'play') { e.preventDefault(); app.paused ? resumeGame() : pauseGame(); return; }
  if (e.code === 'KeyM') { toggleMute(); return; }
  if (KEYS.has(e.code) && app.screen === 'play') { e.preventDefault(); if (!e.repeat && playing()) { tap(); $('tapHint').classList.add('gone'); } }
});
function toggleMute() { SAVE.muted = !SAVE.muted; A.setMuted(SAVE.muted); $('muteBtn').textContent = SAVE.muted ? '✕' : '♪'; persist(); }
$('muteBtn').textContent = SAVE.muted ? '✕' : '♪';
$('muteBtn').addEventListener('click', toggleMute);
$('fsBtn').addEventListener('click', () => (document.fullscreenElement ? window.kbExitFullscreen?.() : window.kbEnterFullscreen?.(document.documentElement)));
$('pauseBtn').addEventListener('click', pauseGame);

// ---------- loop ----------
let last = performance.now();
function frame(now) {
  const dt = Math.min(0.05, (now - last) / 1000); last = now;
  V.ctx.setTransform(SCALE * DPR, 0, 0, SCALE * DPR, 0, 0);
  if ((app.screen === 'play' || app.screen === 'result') && S.run) {
    if (!app.paused) update(dt);
    drawScene(app.paused ? 0 : dt);
  } else if (app.screen === 'map' || app.screen === 'shop' || app.screen === 'brief') {
    drawMap(now / 1000, DIVES);
  } else {
    drawMenuScene(DIVES[highestOpen()].zone, dt);
  }
  requestAnimationFrame(frame);
}
fit();
openTitle();
requestAnimationFrame(frame);

// Test handle for headless checks; nothing in the game uses it.
window.finDash = { app, S, SAVE, R, A, DIVES, ZONES, begin, openBrief, openMap, openShop, tap, press: () => S.run && R.press(S.run) };
