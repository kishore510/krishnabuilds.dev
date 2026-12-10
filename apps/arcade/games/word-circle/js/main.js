// Boot, layout, the frame loop and input. Word Circle is held upright: the
// stage is 360 logical px wide and as tall as the screen allows (600-800,
// fixed while a circle is in play); the board takes what the circle leaves.
import { V } from './gfx.js';
import { W, H_MIN, H_MAX, PLACES, TILESETS, ECON } from './data.js';
import { app, SAVE, persist, BOOK, today } from './save.js';
import * as A from './audio.js';
import * as C from './circle.js';
import { S, update, drawScene, drawMenuScene, down, move, up, typeLetter, backspace, enter, press } from './world.js';
import { openTitle, pauseGame, resumeGame, beginRoad, beginDaily, openBook, openStop, roadPlace } from './ui.js';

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
  if (!(app.screen === 'play' || app.screen === 'pause')) V.H = H;
  SCALE = Math.min(aw / W, ah / V.H);
  DPR = Math.min(2, window.devicePixelRatio || 1);
  cv.width = Math.round(W * SCALE * DPR); cv.height = Math.round(V.H * SCALE * DPR);
  cv.style.width = W * SCALE + 'px'; cv.style.height = V.H * SCALE + 'px';
  stage.style.width = W * SCALE + 'px'; stage.style.height = V.H * SCALE + 'px';
  stage.style.setProperty('--s', SCALE); stage.style.setProperty('--list-h', (V.H - 150) + 'px'); stage.style.setProperty('--hint-b', '282px');
  if (window.innerWidth > window.innerHeight && window.innerHeight <= 520) pauseGame();
}
window.addEventListener('resize', fit);
window.addEventListener('orientationchange', () => setTimeout(fit, 150));
window.addEventListener('kb-navbar-ready', fit);
document.addEventListener('visibilitychange', () => { if (document.hidden) pauseGame(); });
window.addEventListener('pagehide', () => pauseGame());

// ---------- input: swipe across the letters ----------
const live = () => app.screen === 'play' && !app.paused && S.p;
function toStage(e) { const r = stage.getBoundingClientRect(); return { x: (e.clientX - r.left) / SCALE, y: (e.clientY - r.top) / SCALE }; }
stage.addEventListener('pointerdown', (e) => {
  if (e.target.closest('button, .screen.show, input, label')) return;
  A.initAudio();
  if (!live()) return;
  const p = toStage(e);
  if (down(p.x, p.y, e.pointerId)) { e.preventDefault(); try { stage.setPointerCapture(e.pointerId); } catch (err) {} }
});
stage.addEventListener('pointermove', (e) => { if (live()) { const p = toStage(e); move(p.x, p.y, e.pointerId); } });
stage.addEventListener('pointerup', (e) => { if (live()) up(e.pointerId); });
stage.addEventListener('pointercancel', () => { S.drag = null; S.sel = []; });

window.addEventListener('keydown', (e) => {
  if ((e.code === 'Escape' || e.code === 'KeyP' && !live()) && (app.screen === 'play' || app.screen === 'pause')) { e.preventDefault(); app.paused ? resumeGame() : pauseGame(); return; }
  if (!live()) { if (e.code === 'KeyM') toggleMute(); return; }
  if (e.ctrlKey || e.metaKey || e.altKey) return;
  if (/^[a-z]$/i.test(e.key)) { typeLetter(e.key.toLowerCase()); e.preventDefault(); }
  else if (e.key === 'Backspace') { backspace(); e.preventDefault(); }
  else if (e.key === 'Enter') { enter(); e.preventDefault(); }
  else if (e.key === ' ') { press('shuffle'); e.preventDefault(); }
  else if (e.key === '1') press('hint');
  else if (e.key === '2') press('lens');
  else if (e.key === '0') toggleMute();
});
function toggleMute() { SAVE.muted = !SAVE.muted; A.setMuted(SAVE.muted); $('muteBtn').textContent = SAVE.muted ? '✕' : '♪'; persist(); }
$('muteBtn').textContent = SAVE.muted ? '✕' : '♪';
$('muteBtn').addEventListener('click', toggleMute);
$('pauseBtn').addEventListener('click', pauseGame);

// ---------- loop ----------
let last = performance.now();
function frame(now) {
  const dt = Math.max(0, Math.min(0.05, (now - last) / 1000)); last = now;
  V.ctx.setTransform(SCALE * DPR, 0, 0, SCALE * DPR, 0, 0);
  const inGame = S.p && (app.screen === 'play' || app.screen === 'pause' || app.screen === 'result' || (app.screen === 'book' && app.mode && S.p));
  if (inGame) {
    if (!app.paused) update(dt);
    drawScene(app.paused ? 0 : dt);
  } else drawMenuScene(dt, app.screen === 'stop' && S.menuPlace ? S.menuPlace : roadPlace().place);
  requestAnimationFrame(frame);
}
fit();
openTitle();
requestAnimationFrame(frame);
// warm the daily list while the title plays, so the Daily button answers at once
(window.requestIdleCallback || ((f) => setTimeout(f, 1200)))(() => C.dailyCircle(today()));

// Test handle for headless checks; nothing in the game uses it.
window.wordCircle = { app, S, SAVE, BOOK, C, A, PLACES, TILESETS, ECON, persist, beginRoad, beginDaily, openTitle, openBook, openStop, pauseGame, resumeGame, press, fit };
