// Boot, layout, the frame loop and input.
import { V } from './gfx.js';
import { app, SAVE, persist, highestOpen } from './save.js';
import { TRAILS, BIOMES } from './data.js';
import * as A from './audio.js';
import * as R from './course.js';
import { S, update, drawScene, drawMenuScene } from './world.js';
import { drawMap } from './scenery.js';
import { openTitle, pauseGame, resumeGame, begin, openBrief, openMap } from './ui.js';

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

// ---------- input: left side slides, right side jumps (held = higher / longer) ----------
const pads = { slide: $('padSlide'), jump: $('padJump') };
const held = new Map();
function playing() { return app.screen === 'play' && !app.paused && S.run && S.active; }
function down(what) { if (!playing()) return; R.press(S.run, what); pads[what].classList.add('hit'); }
function up(what) { if (S.run) R.release(S.run, what); pads[what].classList.remove('hit'); }
stage.addEventListener('pointerdown', (e) => {
  if (e.target.closest('button, .screen.show, input, label')) return;
  A.initAudio();
  if (!playing()) return;
  e.preventDefault();
  const r = stage.getBoundingClientRect(), what = e.clientX - r.left < r.width * 0.4 ? 'slide' : 'jump';
  held.set(e.pointerId, what); down(what);
  try { stage.setPointerCapture(e.pointerId); } catch (err) {}
});
const lift = (e) => { const w = held.get(e.pointerId); if (w) { held.delete(e.pointerId); if (![...held.values()].includes(w)) up(w); } };
stage.addEventListener('pointerup', lift); stage.addEventListener('pointercancel', lift);
const KEYS = { Space: 'jump', ArrowUp: 'jump', KeyW: 'jump', KeyX: 'jump', ArrowDown: 'slide', KeyS: 'slide', KeyZ: 'slide' };
window.addEventListener('keydown', (e) => {
  if ((e.code === 'Escape' || e.code === 'KeyP') && app.screen === 'play') { e.preventDefault(); app.paused ? resumeGame() : pauseGame(); return; }
  if (e.code === 'KeyM') { toggleMute(); return; }
  const w = KEYS[e.code];
  if (w && app.screen === 'play') { e.preventDefault(); if (!e.repeat) down(w); }
});
window.addEventListener('keyup', (e) => { const w = KEYS[e.code]; if (w) up(w); });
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
    drawMap(now / 1000, TRAILS, SAVE.stars);
  } else {
    drawMenuScene(TRAILS[highestOpen()].biome, dt);
  }
  requestAnimationFrame(frame);
}
fit();
openTitle();
requestAnimationFrame(frame);

// Test handle for headless checks; nothing in the game uses it.
window.jungleRunner = { app, S, SAVE, R, A, TRAILS, BIOMES, begin, openBrief, openMap, press: (w) => S.run && R.press(S.run, w), release: (w) => S.run && R.release(S.run, w) };
