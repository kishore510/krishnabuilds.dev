// Boot, layout, the frame loop and input. Burrow Bash is held upright: the
// stage is 360 logical px wide and as tall as the screen allows (600-780);
// the garden frame (540 tall) sits at the bottom, so extra height is sky.
import { V } from './gfx.js';
import { W, H_MIN, H_MAX, FRAME_H, HOLES, CRITTERS, MALLETS, ORNAMENTS } from './data.js';
import { app, SAVE, persist } from './save.js';
import * as A from './audio.js';
import * as Rules from './rules.js';
import { S, update, drawScene, drawMenuScene, tap } from './world.js';
import { openTitle, pauseGame, resumeGame, begin, openShed, showScreen } from './ui.js';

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
  stage.style.setProperty('--s', SCALE); stage.style.setProperty('--list-h', (V.H - 150) + 'px');
  if (window.innerWidth > window.innerHeight && window.innerHeight <= 520) pauseGame();
}
window.addEventListener('resize', fit);
window.addEventListener('orientationchange', () => setTimeout(fit, 150));
window.addEventListener('kb-navbar-ready', fit);
document.addEventListener('visibilitychange', () => { if (document.hidden) pauseGame(); });
window.addEventListener('pagehide', () => pauseGame());

// ---------- input: tap a critter (on pointerdown, so it lands at once) ----------
function playing() { return app.screen === 'play' && !app.paused && S.R && !S.R.over; }
stage.addEventListener('pointerdown', (e) => {
  if (e.target.closest('button, .screen.show, input, label')) return;
  A.initAudio();
  if (!playing()) return;
  e.preventDefault();
  const r = stage.getBoundingClientRect();
  tap((e.clientX - r.left) / SCALE, (e.clientY - r.top) / SCALE);
});
// keys: the number pad's layout maps to the holes (7 8 9 top, 1 2 3 bottom), and Q-W-E / A-S-D / Z-X-C
const KEYS = { Numpad7: 0, Numpad8: 1, Numpad9: 2, Numpad4: 3, Numpad5: 4, Numpad6: 5, Numpad1: 6, Numpad2: 7, Numpad3: 8,
  KeyQ: 0, KeyW: 1, KeyE: 2, KeyA: 3, KeyS: 4, KeyD: 5, KeyZ: 6, KeyX: 7, KeyC: 8 };
window.addEventListener('keydown', (e) => {
  if ((e.code === 'Escape' || e.code === 'KeyP') && (app.screen === 'play' || app.screen === 'pause')) { e.preventDefault(); app.paused ? resumeGame() : pauseGame(); return; }
  if (e.code === 'KeyM') { toggleMute(); return; }
  if (e.code in KEYS && playing() && !e.repeat) { const h = HOLES[KEYS[e.code]]; tap(h.x, V.oy + h.y - 30); }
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
window.burrowBash = { app, S, SAVE, Rules, A, V, HOLES, CRITTERS, MALLETS, ORNAMENTS, begin, openTitle, openShed, showScreen, pauseGame, resumeGame, persist, tap };
