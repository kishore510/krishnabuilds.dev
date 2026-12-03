// Boot, layout, the frame loop and input. Star Salvo is held upright: the
// stage is 360 logical px wide and as tall as the screen allows (560-760).
import { V } from './gfx.js';
import { W, H_MIN, H_MAX, SECTORS } from './data.js';
import { app, SAVE, persist } from './save.js';
import * as A from './audio.js';
import * as R from './sim.js';
import { S, update, drawScene, drawMenuScene } from './world.js';
import { openTitle, pauseGame, resumeGame, begin, openLaunch, openHangar, dragged } from './ui.js';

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
  // keep the play area the same size during a run
  if (!S.run || S.run.phase === 'over') V.H = H;
  SCALE = Math.min(aw / W, ah / V.H);
  DPR = Math.min(2, window.devicePixelRatio || 1);
  cv.width = Math.round(W * SCALE * DPR); cv.height = Math.round(V.H * SCALE * DPR);
  cv.style.width = W * SCALE + 'px'; cv.style.height = V.H * SCALE + 'px';
  stage.style.width = W * SCALE + 'px'; stage.style.height = V.H * SCALE + 'px';
  stage.style.setProperty('--s', SCALE);
  // held sideways on a phone: the rotate card covers the game, so pause it
  if (window.innerWidth > window.innerHeight && window.innerHeight <= 520) pauseGame();
}
window.addEventListener('resize', fit);
window.addEventListener('orientationchange', () => setTimeout(fit, 150));
window.addEventListener('kb-navbar-ready', fit);
document.addEventListener('visibilitychange', () => { if (document.hidden) pauseGame(); });
window.addEventListener('pagehide', () => pauseGame());

// ---------- input: drag anywhere (relative, so your thumb never covers the ship) ----------
const SENS = 1.2;
let drag = null;
function playing() { return app.screen === 'play' && !app.paused && S.run && S.run.phase !== 'over'; }
function toLogical(e) { const r = stage.getBoundingClientRect(); return [(e.clientX - r.left) / SCALE, (e.clientY - r.top) / SCALE]; }
stage.addEventListener('pointerdown', (e) => {
  if (e.target.closest('button, .screen.show, input, label')) return;
  A.initAudio();
  if (!playing()) return;
  e.preventDefault();
  if (drag) { salvo(); return; } // a second finger fires the salvo
  const [x, y] = toLogical(e);
  drag = { id: e.pointerId, fx: x, fy: y, sx: S.run.ship.x, sy: S.run.ship.y };
  try { stage.setPointerCapture(e.pointerId); } catch (err) {}
});
stage.addEventListener('pointermove', (e) => {
  if (!drag || e.pointerId !== drag.id || !playing()) return;
  const [x, y] = toLogical(e);
  S.run.input.tx = drag.sx + (x - drag.fx) * SENS;
  S.run.input.ty = drag.sy + (y - drag.fy) * SENS;
  // keep the anchor inside the ship's box so a drag back responds at once
  const s = S.run.ship, top = R.shipTop(S.run), bot = S.run.H - 34;
  if (S.run.input.tx < 12 || S.run.input.tx > W - 12) { drag.sx = s.x; drag.fx = x; }
  if (S.run.input.ty < top || S.run.input.ty > bot) { drag.sy = s.y; drag.fy = y; }
  if (Math.hypot(x - drag.fx, y - drag.fy) > 12) dragged();
});
function endDrag(e) { if (drag && e.pointerId === drag.id) { drag = null; if (S.run) S.run.input.tx = S.run.input.ty = null; } }
stage.addEventListener('pointerup', endDrag);
stage.addEventListener('pointercancel', endDrag);
function salvo() { if (playing() && S.run.meter >= 1) S.run.input.salvo = true; else if (playing()) A.sfx.no(); }
$('salvoBtn').addEventListener('pointerdown', (e) => { e.preventDefault(); e.stopPropagation(); A.initAudio(); salvo(); });

const keys = new Set();
const MOVE = { ArrowLeft: [-1, 0], KeyA: [-1, 0], ArrowRight: [1, 0], KeyD: [1, 0], ArrowUp: [0, -1], KeyW: [0, -1], ArrowDown: [0, 1], KeyS: [0, 1] };
function keyInput() {
  if (!S.run) return;
  let dx = 0, dy = 0; for (const k of keys) if (MOVE[k]) { dx += MOVE[k][0]; dy += MOVE[k][1]; }
  S.run.input.dx = dx; S.run.input.dy = dy; S.run.input.focus = keys.has('ShiftLeft') || keys.has('ShiftRight');
  if (dx || dy) { S.run.input.tx = S.run.input.ty = null; drag = null; dragged(); }
}
window.addEventListener('keydown', (e) => {
  if ((e.code === 'Escape' || e.code === 'KeyP') && (app.screen === 'play' || app.screen === 'pause')) { e.preventDefault(); app.paused ? resumeGame() : pauseGame(); return; }
  if (e.code === 'KeyM') { toggleMute(); return; }
  if (app.screen !== 'play') return;
  if (MOVE[e.code] || e.code.startsWith('Shift')) { e.preventDefault(); keys.add(e.code); keyInput(); }
  if ((e.code === 'Space' || e.code === 'KeyX' || e.code === 'Enter') && !e.repeat) { e.preventDefault(); salvo(); }
});
window.addEventListener('keyup', (e) => { keys.delete(e.code); keyInput(); });
window.addEventListener('blur', () => { keys.clear(); keyInput(); });
function toggleMute() { SAVE.muted = !SAVE.muted; A.setMuted(SAVE.muted); $('muteBtn').textContent = SAVE.muted ? '✕' : '♪'; persist(); }
$('muteBtn').textContent = SAVE.muted ? '✕' : '♪';
$('muteBtn').addEventListener('click', toggleMute);
$('pauseBtn').addEventListener('click', pauseGame);

// ---------- loop ----------
let last = performance.now();
function frame(now) {
  const dt = Math.min(0.05, (now - last) / 1000); last = now;
  V.ctx.setTransform(SCALE * DPR, 0, 0, SCALE * DPR, 0, 0);
  if ((app.screen === 'play' || app.screen === 'result' || app.screen === 'pause') && S.run) {
    if (!app.paused && app.screen === 'play') update(dt);
    else if (app.screen === 'result') update(dt * 0.5);
    drawScene(app.paused ? 0 : dt);
    const b = $('salvoBtn'), m = S.run.meter;
    b.style.setProperty('--m', m.toFixed(3)); b.classList.toggle('ready', m >= 1);
  } else {
    drawMenuScene(SECTORS[SAVE.reached].id, dt);
  }
  requestAnimationFrame(frame);
}
fit();
openTitle();
requestAnimationFrame(frame);

// Test handle for headless checks; nothing in the game uses it.
window.starSalvo = { app, S, SAVE, R, A, begin, openLaunch, openHangar, openTitle, pauseGame, resumeGame, salvo };
