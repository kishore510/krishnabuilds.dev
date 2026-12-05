// Boot, layout, the frame loop and input. Plot Defender is held upright: the
// stage is 360 logical px wide and as tall as the screen allows (600-780);
// the plot sits between the HUD strip and the dock.
import { V } from './gfx.js';
import { W, H_MIN, H_MAX, PLOTS, OPEN_DAY, HELPERS } from './data.js';
import { app, SAVE, persist } from './save.js';
import * as A from './audio.js';
import * as R from './rules.js';
import { S, update, drawScene, layout, toField } from './world.js';
import { openTitle, openPlots, openBrief, openBench, pauseGame, resumeGame, begin, selectSpot, refreshDock } from './ui.js';
import { drawMenu } from './menu.js';

const $ = (id) => document.getElementById(id);
const cv = $('cv'), stage = $('stage');
V.ctx = cv.getContext('2d');
V.prefReduced = !!(window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches);
V.reduced = SAVE.reduced || V.prefReduced;
A.setVolumes(SAVE.music, SAVE.sfx); A.setMuted(SAVE.muted);

function fit() {
  const aw = window.innerWidth, ah = window.innerHeight - (window.kbNavbarHeight || 0) - (window.kbBottomReserve || 0);
  // the height follows the screen's shape, so tall phones aren't letterboxed
  V.H = Math.round(Math.max(H_MIN, Math.min(H_MAX, (W * ah) / aw)));
  V.scale = Math.min(aw / W, ah / V.H);
  V.dpr = Math.min(2, window.devicePixelRatio || 1);
  cv.width = Math.round(W * V.scale * V.dpr); cv.height = Math.round(V.H * V.scale * V.dpr);
  cv.style.width = W * V.scale + 'px'; cv.style.height = V.H * V.scale + 'px';
  stage.style.width = W * V.scale + 'px'; stage.style.height = V.H * V.scale + 'px';
  stage.style.setProperty('--s', V.scale);
  layout();
  if (window.innerWidth > window.innerHeight && window.innerHeight <= 520) pauseGame();
}
window.addEventListener('resize', fit);
window.addEventListener('orientationchange', () => setTimeout(fit, 150));
window.addEventListener('kb-navbar-ready', fit);
document.addEventListener('visibilitychange', () => { if (document.hidden) pauseGame(); });
window.addEventListener('pagehide', () => pauseGame());

// ---------- input: tap a soil spot to plant or to open a helper ----------
function playing() { return app.screen === 'play' && !app.paused && S.G && !S.G.over; }
stage.addEventListener('pointerdown', (e) => {
  if (e.target.closest('button, .screen.show, input, label, #dock')) return;
  A.initAudio();
  if (!playing()) return;
  e.preventDefault();
  const r = stage.getBoundingClientRect(), x = (e.clientX - r.left) / V.scale, y = (e.clientY - r.top) / V.scale;
  const f = toField(x, y);
  let best = null, bd = 26;
  for (const s of S.G.spots) { const d = Math.hypot(s.x - f.x, s.y - f.y); if (d < bd) { bd = d; best = s; } }
  // a roaming hedgehog can be tapped too
  if (!best) for (const s of S.G.spots) if (s.h && s.h.kind === 'hedgehog' && Math.hypot(s.h.hx - f.x, s.h.hy - f.y) < 18) best = s;
  selectSpot(best ? (S.sel === best.i ? null : best.i) : null);
});

window.addEventListener('keydown', (e) => {
  if ((e.code === 'Escape' || e.code === 'KeyP') && (app.screen === 'play' || app.screen === 'pause')) {
    e.preventDefault();
    if (app.screen === 'play' && S.sel != null && e.code === 'Escape') { selectSpot(null); return; }
    app.paused ? resumeGame() : pauseGame(); return;
  }
  if (e.code === 'KeyM') { SAVE.muted = !SAVE.muted; A.setMuted(SAVE.muted); persist(); return; }
  if (!playing() || e.repeat) return;
  if (e.code === 'Space' || e.code === 'Enter') { e.preventDefault(); R.callWave(S.G); refreshDock(); }
  if (e.code === 'KeyF') toggleSpeed();
});
function toggleSpeed() { app.speed = app.speed === 1 ? 2 : 1; $('speedBtn').classList.toggle('on', app.speed === 2); $('speedBtn').textContent = app.speed === 2 ? '▶▶▶' : '▶▶'; A.sfx.ui(); }
$('speedBtn').addEventListener('click', toggleSpeed);
$('pauseBtn').addEventListener('click', pauseGame);

// ---------- loop ----------
let last = performance.now(), dockT = 0;
function frame(now) {
  const dt = Math.min(0.05, (now - last) / 1000); last = now;
  V.ctx.setTransform(V.scale * V.dpr, 0, 0, V.scale * V.dpr, 0, 0);
  if (S.G && (app.screen === 'play' || app.screen === 'pause')) {
    if (!app.paused && app.screen !== 'pause') update(dt);
    drawScene();
    dockT += dt; if (dockT > 0.25) { dockT = 0; refreshDock(); }
  } else drawMenu(dt);
  requestAnimationFrame(frame);
}
fit();
openTitle();
requestAnimationFrame(frame);

// Test handle for headless checks; nothing in the game uses it.
window.plotDefender = { app, S, SAVE, R, A, V, PLOTS, OPEN_DAY, HELPERS, begin, openTitle, openPlots, openBrief, openBench, pauseGame, resumeGame, selectSpot, persist, toggleSpeed };
