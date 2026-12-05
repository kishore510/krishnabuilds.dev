// Boot, layout, the frame loop and input.
import { V } from './gfx.js';
import { app, SAVE, persist } from './save.js';
import { SEASONS, VENUES, SKIPPERS } from './data.js';
import * as A from './audio.js';
import * as R from './race.js';
import { S, update, drawScene } from './world.js';
import { openTitle, openBoard, openBrief, openSails, pauseGame, resumeGame, begin } from './ui.js';

const $ = (id) => document.getElementById(id);
const cv = $('cv'), stage = $('stage');
V.ctx = cv.getContext('2d');
V.prefReduced = !!(window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches);
V.reduced = SAVE.reduced || V.prefReduced;
A.setVolumes(SAVE.music, SAVE.sfx); A.setMuted(SAVE.muted);
let SCALE = 1, DPR = 1;

// Landscape: a wide screen shows more of the water ahead and the gusts
// coming, which is the skill of the game. Logical height 450, width follows
// the screen (640-1000) so wide phones are filled, not letterboxed.
function fit() {
  const aw = window.innerWidth, ah = window.innerHeight - (window.kbNavbarHeight || 0) - (window.kbBottomReserve || 0);
  V.H = 450; V.W = Math.round(Math.max(640, Math.min(1000, (450 * aw) / ah)));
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

// ---------- input ----------
// Steer: put a thumb down anywhere on the left part of the screen and slide
// it left or right (it works like a tiller you hold). Tack: the button, or
// Space / Up / W. Keys Left / A and Right / D steer.
function playing() { return app.screen === 'play' && !app.paused && S.race && S.active; }
const steer = { id: null, x0: 0 };
const PAD = 46; // px of slide for full helm
function localX(e) { const r = stage.getBoundingClientRect(); return (e.clientX - r.left) / SCALE; }
stage.addEventListener('pointerdown', (e) => {
  if (e.target.closest('button, .screen.show, input, label')) return;
  A.initAudio();
  if (!playing()) return;
  const x = localX(e);
  if (x < V.W * 0.55) { e.preventDefault(); steer.id = e.pointerId; steer.x0 = x; S.pad = { x0: x }; stage.setPointerCapture?.(e.pointerId); }
  else { e.preventDefault(); doTack(); }
});
stage.addEventListener('pointermove', (e) => {
  if (e.pointerId !== steer.id || !S.race) return;
  R.setHelm(S.race, (localX(e) - steer.x0) / PAD);
});
const release = (e) => { if (e.pointerId !== steer.id) return; steer.id = null; S.pad = null; if (S.race) R.setHelm(S.race, keyHelm()); };
stage.addEventListener('pointerup', release);
stage.addEventListener('pointercancel', release);
$('tackBtn').addEventListener('pointerdown', (e) => { e.preventDefault(); e.stopPropagation(); A.initAudio(); if (playing()) doTack(); });
function doTack() { if (!S.race) return; if (R.tack(S.race)) { $('tackBtn').classList.add('on'); setTimeout(() => $('tackBtn').classList.remove('on'), 140); } }
const keys = new Set();
function keyHelm() { return (keys.has('R') ? 1 : 0) - (keys.has('L') ? 1 : 0); }
const KL = new Set(['ArrowLeft', 'KeyA']), KR = new Set(['ArrowRight', 'KeyD']), KT = new Set(['Space', 'ArrowUp', 'KeyW', 'Enter']);
window.addEventListener('keydown', (e) => {
  if ((e.code === 'Escape' || e.code === 'KeyP') && app.screen === 'play') { e.preventDefault(); app.paused ? resumeGame() : pauseGame(); return; }
  if (e.code === 'KeyM') { toggleMute(); return; }
  if (app.screen !== 'play') return;
  if (KL.has(e.code) || KR.has(e.code)) { e.preventDefault(); keys.add(KL.has(e.code) ? 'L' : 'R'); if (S.race && steer.id === null) R.setHelm(S.race, keyHelm()); }
  if (KT.has(e.code)) { e.preventDefault(); if (!e.repeat && playing()) doTack(); }
});
window.addEventListener('keyup', (e) => {
  if (KL.has(e.code) || KR.has(e.code)) { keys.delete(KL.has(e.code) ? 'L' : 'R'); if (S.race && steer.id === null) R.setHelm(S.race, keyHelm()); }
});
function toggleMute() { SAVE.muted = !SAVE.muted; A.setMuted(SAVE.muted); $('muteBtn').textContent = SAVE.muted ? '✕' : '♪'; persist(); }
$('muteBtn').textContent = SAVE.muted ? '✕' : '♪';
$('muteBtn').addEventListener('click', toggleMute);
$('fsBtn').addEventListener('click', () => (document.fullscreenElement ? window.kbExitFullscreen?.() : window.kbEnterFullscreen?.(document.documentElement)));
$('pauseBtn').addEventListener('click', pauseGame);

// ---------- loop ----------
let last = performance.now(), tackWord = '';
function frame(now) {
  const dt = Math.min(0.05, (now - last) / 1000); last = now;
  V.ctx.setTransform(SCALE * DPR, 0, 0, SCALE * DPR, 0, 0);
  if (S.race) {
    if (!app.paused) update(dt);
    drawScene(app.paused ? 0 : dt);
    // the button says what it will do: tack upwind, gybe downwind
    const you = S.race.boats[0], w = Math.abs(you.twa) < 90 ? 'TACK' : 'GYBE';
    if (w !== tackWord) { tackWord = w; $('tackBtn').innerHTML = `${w}<small>${w === 'TACK' ? 'turn through the wind' : 'swing the boom across'}</small>`; }
  } else { V.ctx.fillStyle = '#0b5f86'; V.ctx.fillRect(0, 0, V.W, V.H); }
  requestAnimationFrame(frame);
}
fit();
openTitle();
requestAnimationFrame(frame);

// Test handle for headless checks and bots; nothing in the game uses it.
window.regatta = { app, S, SAVE, R, A, SEASONS, VENUES, SKIPPERS, begin, openBoard, openBrief, openSails, openTitle, pauseGame, resumeGame,
  seasonSpec: R.seasonSpec, dailySpec: R.dailySpec, tack: doTack, helm: (v) => S.race && R.setHelm(S.race, v) };
