// Boot, layout, the frame loop and input. Willow is held upright: the stage
// is 360 logical px wide and as tall as the screen allows (560-780); the
// ground's frame (560 tall) sits at the bottom, so extra height is sky.
import { V } from './gfx.js';
import { W, H_MIN, H_MAX, FRAME_H, FIXTURES, STAMPS } from './data.js';
import { app, SAVE, persist } from './save.js';
import * as A from './audio.js';
import * as R from './rules.js';
import { S, update, draw, drawMenu, swipeStart, swipeMove, swipeEnd } from './world.js';
import { openTitle, pauseGame, resumeGame, begin, openSeason, openBook, openBrief } from './ui.js';

const $ = (id) => document.getElementById(id);
const cv = $('cv'), stage = $('stage');
V.ctx = cv.getContext('2d');
V.prefReduced = !!(window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches);
V.reduced = SAVE.reduced || V.prefReduced;
A.setVolumes(SAVE.music, SAVE.sfx); A.setMuted(SAVE.muted);
let SCALE = 1, DPR = 1;

function fit() {
  const wrap = $('wrap'), aw = wrap.clientWidth || window.innerWidth, ah = wrap.clientHeight || window.innerHeight;
  const H = Math.round(Math.max(H_MIN, Math.min(H_MAX, (W * ah) / aw)));
  if (!(app.screen === 'play' || app.screen === 'pause')) { V.H = H; V.oy = H - FRAME_H; }
  SCALE = Math.min(aw / W, ah / V.H);
  DPR = Math.min(2, window.devicePixelRatio || 1);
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

// ---------- input: a swipe anywhere; its direction is the shot ----------
// Timing is judged from each event's own timestamp, not the frame it lands in.
const playing = () => app.screen === 'play' && !app.paused && S.m && !S.demo;
function toFrame(e) { const r = stage.getBoundingClientRect(); return { x: (e.clientX - r.left) / SCALE, y: (e.clientY - r.top) / SCALE }; }
const stamp = (e) => (e.timeStamp > 1e12 ? performance.now() : e.timeStamp); // very old browsers give epoch ms
stage.addEventListener('pointerdown', (e) => {
  if (e.target.closest('button, .screen.show, input, label')) return;
  A.initAudio();
  if (!playing()) return;
  e.preventDefault();
  const p = toFrame(e);
  swipeStart(p.x, p.y, e.pointerId, stamp(e));
  try { stage.setPointerCapture(e.pointerId); } catch (err) {}
});
stage.addEventListener('pointermove', (e) => {
  if (!playing()) return;
  const evs = e.getCoalescedEvents ? e.getCoalescedEvents() : [];
  for (const c of evs.length ? evs : [e]) { const p = toFrame(c); swipeMove(p.x, p.y, e.pointerId, stamp(c)); }
});
stage.addEventListener('pointerup', (e) => { const p = toFrame(e); swipeMove(p.x, p.y, e.pointerId, stamp(e)); swipeEnd(e.pointerId); });
stage.addEventListener('pointercancel', (e) => swipeEnd(e.pointerId));

window.addEventListener('keydown', (e) => {
  if ((e.code === 'Escape' || e.code === 'KeyP') && (app.screen === 'play' || app.screen === 'pause')) { e.preventDefault(); app.paused ? resumeGame() : pauseGame(); return; }
  if (e.code === 'KeyM') toggleMute();
});
function toggleMute() { SAVE.muted = !SAVE.muted; A.setMuted(SAVE.muted); $('muteBtn').textContent = SAVE.muted ? '✕' : '♪'; persist(); }
$('muteBtn').textContent = SAVE.muted ? '✕' : '♪';
$('muteBtn').addEventListener('click', toggleMute);
$('pauseBtn').addEventListener('click', pauseGame);

// ---------- loop ----------
let last = performance.now(), held = 0;
function frame(now) {
  const dt = Math.min(0.05, (now - last) / 1000); last = now;
  V.ctx.setTransform(SCALE * DPR, 0, 0, SCALE * DPR, 0, 0);
  const inGame = S.m && !S.demo;
  if (inGame) {
    // while paused, the flight clock stands still
    if (app.paused || app.screen !== 'play') { held += dt; } else { if (held && S.phase !== 'runup') S.flightStart += held * 1000; held = 0; update(dt, now); }
    draw();
  } else drawMenu(dt, now);
  requestAnimationFrame(frame);
}
fit();
openTitle();
requestAnimationFrame(frame);

// Test handle for headless checks; nothing in the game uses it.
window.willow = { app, S, SAVE, R, A, FIXTURES, STAMPS, begin, openTitle, openSeason, openBook, openBrief, pauseGame, resumeGame, persist, swipeStart, swipeMove, swipeEnd };
