// Boot, layout, the frame loop and input.
import { V } from './gfx.js';
import { H, W_MIN, W_MAX, BOARD_W, CREW_BY, SEAMS, CHAMBERS, BOSSES } from './data.js';
import { app, SAVE, persist } from './save.js';
import * as A from './audio.js';
import * as Rules from './rules.js';
import { S, update, drawScene, drawMenuScene, setStick, setKeys, dropCharge, plunge, BX } from './world.js';
import { openTitle, openShaft, openCamp, pauseGame, resumeGame, begin, setFaceDrawer, showScreen } from './ui.js';
import { miner, crewPal } from './art.js';

const $ = (id) => document.getElementById(id);
const cv = $('cv'), stage = $('stage');
V.ctx = cv.getContext('2d');
V.H = H;
V.prefReduced = !!(window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches);
V.reduced = SAVE.reduced || V.prefReduced;
A.setVolumes(SAVE.music, SAVE.sfx); A.setMuted(SAVE.muted);
let SCALE = 1, DPR = 1;

// Landscape: the arena is a wide 15 x 11 grid, and both thumbs are busy (a
// stick on the left, the charge button on the right), so the phone is held
// sideways with the arena between the thumbs. Logical height 400; the width
// follows the screen (640-900), and the spare width either side of the
// arena is where the thumbs rest.
function fit() {
  const aw = window.innerWidth, ah = window.innerHeight - (window.kbNavbarHeight || 0) - (window.kbBottomReserve || 0);
  V.W = Math.round(Math.max(W_MIN, Math.min(W_MAX, (H * aw) / ah)));
  SCALE = Math.min(aw / V.W, ah / H);
  DPR = Math.min(2, window.devicePixelRatio || 1);
  V.k = SCALE * DPR;
  cv.width = Math.round(V.W * SCALE * DPR); cv.height = Math.round(H * SCALE * DPR);
  cv.style.width = V.W * SCALE + 'px'; cv.style.height = H * SCALE + 'px';
  stage.style.width = V.W * SCALE + 'px'; stage.style.height = H * SCALE + 'px';
  stage.style.setProperty('--s', SCALE);
  stage.style.setProperty('--side', ((V.W - BOARD_W) / 2) * SCALE + 'px');
  stage.classList.toggle('narrow', V.W - BOARD_W < 250);
  S.layer = null;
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
// A floating stick: put the left thumb down anywhere on the left half and
// slide. The right thumb drops charges: the big button, or a tap anywhere on
// the right half. The plunger button sets held charges off.
function playing() { return app.screen === 'play' && !app.paused && S.r && !S.r.over; }
const stick = { id: null };
function local(e) { const r = stage.getBoundingClientRect(); return [(e.clientX - r.left) / SCALE, (e.clientY - r.top) / SCALE]; }
stage.addEventListener('pointerdown', (e) => {
  if (e.target.closest('button, .screen.show, input, label')) return;
  A.initAudio();
  if (e.pointerType === 'touch') document.body.classList.add('touch');
  if (!playing()) return;
  const [x, y] = local(e);
  e.preventDefault();
  if (x < V.W * 0.5) { stick.id = e.pointerId; setStick(true, x, y, x, y); stage.setPointerCapture?.(e.pointerId); }
  else doCharge();
});
stage.addEventListener('pointermove', (e) => {
  if (e.pointerId !== stick.id) return;
  const [x, y] = local(e);
  // the base follows a thumb that slides too far, so a turn is never a long reach back
  let { ox, oy } = S.stick; const dx = x - ox, dy = y - oy, d = Math.hypot(dx, dy), max = 40;
  if (d > max) { ox = x - (dx / d) * max; oy = y - (dy / d) * max; }
  setStick(true, ox, oy, x, y);
});
const release = (e) => { if (e.pointerId !== stick.id) return; stick.id = null; setStick(false, 0, 0, 0, 0); };
stage.addEventListener('pointerup', release);
stage.addEventListener('pointercancel', release);
function doCharge() { if (!playing()) return; if (dropCharge()) flash('chargeBtn'); }
function doPlunge() { if (!playing()) return; plunge(); flash('plungeBtn'); }
function flash(id) { const b = $(id); b.classList.add('on'); setTimeout(() => b.classList.remove('on'), 120); }
$('chargeBtn').addEventListener('pointerdown', (e) => { e.preventDefault(); e.stopPropagation(); A.initAudio(); doCharge(); });
$('plungeBtn').addEventListener('pointerdown', (e) => { e.preventDefault(); e.stopPropagation(); A.initAudio(); doPlunge(); });
const held = new Set();
const KEYDIR = { ArrowLeft: [-1, 0], KeyA: [-1, 0], ArrowRight: [1, 0], KeyD: [1, 0], ArrowUp: [0, -1], KeyW: [0, -1], ArrowDown: [0, 1], KeyS: [0, 1] };
// the latest key pressed wins, so a turn while still holding the old key works
let order = [];
function keyDir() { for (let i = order.length - 1; i >= 0; i--) if (held.has(order[i])) return KEYDIR[order[i]]; return [0, 0]; }
window.addEventListener('keydown', (e) => {
  if ((e.code === 'Escape' || e.code === 'KeyP') && app.screen === 'play') { e.preventDefault(); app.paused ? resumeGame() : pauseGame(); return; }
  if (e.code === 'KeyM') { toggleMute(); return; }
  if (app.screen !== 'play') return;
  if (KEYDIR[e.code]) { e.preventDefault(); held.add(e.code); order = order.filter((k) => k !== e.code); order.push(e.code); setKeys(...keyDir()); }
  if ((e.code === 'Space' || e.code === 'KeyX' || e.code === 'Enter') && !e.repeat) { e.preventDefault(); A.initAudio(); doCharge(); }
  if ((e.code === 'KeyZ' || e.code === 'KeyC' || e.code === 'ShiftLeft' || e.code === 'ShiftRight') && !e.repeat) { e.preventDefault(); doPlunge(); }
});
window.addEventListener('keyup', (e) => { if (KEYDIR[e.code]) { held.delete(e.code); setKeys(...keyDir()); } });
window.addEventListener('blur', () => { held.clear(); setKeys(0, 0); });
function toggleMute() { SAVE.muted = !SAVE.muted; A.setMuted(SAVE.muted); $('muteBtn').textContent = SAVE.muted ? '✕' : '♪'; persist(); }
$('muteBtn').textContent = SAVE.muted ? '✕' : '♪';
$('muteBtn').addEventListener('click', toggleMute);
$('fsBtn').addEventListener('click', () => (document.fullscreenElement ? window.kbExitFullscreen?.() : window.kbEnterFullscreen?.(document.documentElement)));

// the crew's faces on the camp and result screens
setFaceDrawer((c, id, home) => {
  const was = V.ctx; V.ctx = c.getContext('2d');
  V.ctx.setTransform(1, 0, 0, 1, 0, 0); V.ctx.clearRect(0, 0, c.width, c.height);
  V.ctx.fillStyle = home ? '#ffe9a8' : '#d8cdbd'; V.ctx.fillRect(0, 0, c.width, c.height);
  V.ctx.save(); if (!home) V.ctx.filter = 'brightness(0.15)';
  miner(48, 66, crewPal(id), { face: [0, 1], scale: 2.1, noGlow: true, cheer: home ? 1 : 0 });
  V.ctx.restore();
  V.ctx = was;
});

// ---------- loop ----------
let last = performance.now();
function frame(now) {
  const dt = Math.min(0.05, (now - last) / 1000); last = now;
  V.ctx.setTransform(SCALE * DPR, 0, 0, SCALE * DPR, 0, 0);
  if (S.r) {
    if (!app.paused) update(dt);
    drawScene(app.paused ? 0 : dt);
    const showPlunge = !!S.r.gear.plunger;
    if ($('plungeBtn').hidden === showPlunge) $('plungeBtn').hidden = !showPlunge;
    $('plungeBtn').classList.toggle('ready', Rules.heldCount(S.r) > 0);
  } else drawMenuScene(dt);
  requestAnimationFrame(frame);
}
fit();
openTitle();
requestAnimationFrame(frame);

// Test handle for headless checks and bots; nothing in the game uses it.
window.fuseblock = { app, S, SAVE, Rules, A, V, CREW_BY, SEAMS, CHAMBERS, BOSSES, persist, begin, openTitle, openShaft, openCamp, showScreen, pauseGame, resumeGame, dropCharge, plunge, setKeys, BX };
