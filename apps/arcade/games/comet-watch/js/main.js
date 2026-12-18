// Boot, layout, the frame loop and input. Comet Watch is held upright: the
// stage is 360 logical px wide and as tall as the screen's shape allows
// (600-800). A tall grid of clouds wants the phone's height, and the thumb
// reaches every cell of it; a wide screen would only shrink the cells.
import { V } from './gfx.js';
import { app, init, SAVE, persist } from './save.js';
import * as L from './logic.js';
import * as A from './audio.js';
import * as SKY from './sky.js';
import { drawParts, updateParts } from './fx.js';
import * as B from './board.js';
import * as U from './ui.js';

const $ = (id) => document.getElementById(id);
const W = 360, H_MIN = 600, H_MAX = 800;
init();
const cv = $('cv'), stage = $('stage');
V.ctx = cv.getContext('2d'); V.W = W;
V.prefReduced = !!(window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches);
V.reduced = SAVE.reduced || V.prefReduced;
A.setVolumes(SAVE.music, SAVE.sfx); A.setMuted(SAVE.muted);
let SCALE = 1, DPR = 1;
// room above the title's logo for tonight's moon
const titleTop = () => Math.max(130, Math.min(260, V.H - 470));

function fit() {
  const wrap = $('wrap'), aw = wrap.clientWidth || window.innerWidth, ah = wrap.clientHeight || window.innerHeight;
  V.H = Math.round(Math.max(H_MIN, Math.min(H_MAX, (W * ah) / aw)));
  SCALE = Math.min(aw / W, ah / V.H);
  DPR = Math.min(3, window.devicePixelRatio || 1);
  cv.width = Math.round(W * SCALE * DPR); cv.height = Math.round(V.H * SCALE * DPR);
  cv.style.width = W * SCALE + 'px'; cv.style.height = V.H * SCALE + 'px';
  stage.style.width = W * SCALE + 'px'; stage.style.height = V.H * SCALE + 'px';
  stage.style.setProperty('--s', SCALE);
  B.layout(V.H);
  stage.style.setProperty('--bar-y', B.LY.barY + 'px');
  stage.style.setProperty('--title-top', titleTop() + 'px');
}
window.addEventListener('resize', fit);
window.addEventListener('orientationchange', () => setTimeout(fit, 150));
window.addEventListener('kb-navbar-ready', fit);
document.addEventListener('visibilitychange', () => {
  if (document.hidden) { A.suspend(); B.save(); if (app.screen === 'play' && B.S.G && !B.S.won && !B.S.lost) U.openMenu(); }
  else A.resume();
});
window.addEventListener('pagehide', () => { A.suspend(); B.save(); });
B.setPlayingFn(() => app.screen === 'play' && app.view === 'play' && !document.hidden);

// ---------- input ----------
function toStage(e) { const r = stage.getBoundingClientRect(); return { x: (e.clientX - r.left) / SCALE, y: (e.clientY - r.top) / SCALE }; }
let tracking = false;
stage.addEventListener('pointerdown', (e) => {
  A.initAudio();
  if (app.screen !== 'play' && A.getSongMode() === 'none') A.startSong('title', 'menu');
  if (e.target.closest('button, input, label, a')) return;
  if (app.screen !== 'play' || app.view !== 'play') return;
  const p = toStage(e); e.preventDefault(); tracking = true;
  B.pointerDown(p.x, p.y);
});
window.addEventListener('pointermove', (e) => { if (!tracking) return; const p = toStage(e); B.pointerMove(p.x, p.y); });
window.addEventListener('pointerup', () => { if (!tracking) return; tracking = false; B.pointerUp(); });
window.addEventListener('pointercancel', () => { tracking = false; B.pointerMove(-1e4, -1e4); });
stage.addEventListener('contextmenu', (e) => e.preventDefault());
const DIRS = { ArrowUp: [-1, 0], ArrowDown: [1, 0], ArrowLeft: [0, -1], ArrowRight: [0, 1] };
window.addEventListener('keydown', (e) => {
  if (e.ctrlKey || e.metaKey || e.altKey) return;
  if (e.key === 'Escape') { if (app.screen === 'play') U.openMenu(); else if (app.screen === 'menu') U.showScreen(null); return; }
  const k = e.key.length === 1 ? e.key.toLowerCase() : e.key;
  if (k === 'm') { toggleMute(); return; }
  if (app.screen !== 'play' || app.view !== 'play' || !B.S.G || B.S.won || B.S.lost) return;
  A.initAudio();
  if (DIRS[k]) { B.moveCursor(...DIRS[k]); e.preventDefault(); }
  else if (k === ' ' || k === 'Enter') { B.keyAct(); e.preventDefault(); }
  else if (k === 's') B.keyAct(1);
  else if (k === 'f' || k === 'x') B.keyAct(2);
  else if (k === 'h') B.hint();
  else if (k === 'Tab') { B.setMode(SAVE.mode === 1 ? 2 : 1); e.preventDefault(); }
});
function toggleMute() { SAVE.muted = !SAVE.muted; A.setMuted(SAVE.muted); $('muteBtn').textContent = SAVE.muted ? '✕' : '♪'; persist(); }
$('muteBtn').textContent = SAVE.muted ? '✕' : '♪';
$('muteBtn').addEventListener('click', toggleMute);

// ---------- loop ----------
let last = performance.now();
function frame(now) {
  const dt = Math.max(0, Math.min(0.05, (now - last) / 1000)); last = now;
  const px = SCALE * DPR;
  V.ctx.setTransform(px, 0, 0, px, 0, 0);
  if ((app.view === 'play' || app.view === 'result') && B.S.G) { B.update(dt); B.draw(U.hudInfo()); }
  else drawMenuScene(dt);
  requestAnimationFrame(frame);
}
// The title and the other screens: tonight's sky over the hill, tonight's
// moon at its real phase, and a comet drifting across.
let sceneT = 0;
function drawMenuScene(dt) {
  sceneT += dt; updateParts(dt);
  const c = V.ctx, d = U.today(), look = SKY.fieldFor(d).id, H = V.H;
  B.backdrop(c, look, H, sceneT, dt);
  B.drawMoon(c, 268, Math.min(118, titleTop() - 50), Math.min(44, titleTop() / 2 - 22), SKY.moonAge(d), { glow: 0.9 });
  // the comet, crossing slowly and coming round again
  const k = V.reduced ? 0.45 : ((sceneT * 0.025) % 1.3) - 0.15;
  const x = 420 - k * 520, y = 60 + k * 120 + Math.sin(k * 3) * 10;
  B.drawComet(c, x, y, 22, { hue: 190, tail: 1.4, twin: true, ang: -0.32, core: '#f2fdff' });
  B.hill(c, H, sceneT, { domeX: 300 });
  if (app.view !== 'title') { c.fillStyle = 'rgba(10,6,30,.45)'; c.fillRect(0, 0, W, H); }
  drawParts();
}
fit();
app.view = 'title';
U.openTitle();
requestAnimationFrame(frame);

// Test handle for headless checks; nothing in the game uses it.
window.cometWatch = {
  app, S: B.S, get SAVE() { return SAVE; }, L, A, V, B, U, SKY, persist, fit,
  playNight: U.playNight, playFree: U.playFree, resume: U.resume, openTitle: U.openTitle, openFree: U.openFree, openLog: U.openLog, openCatalogue: U.openCatalogue, openResult: U.openResult, openMenu: U.openMenu,
  // a tap on cell i in a mode (1 sweep, 2 mark)
  tap(i, mode) { B.act(i, mode || 1); },
  // play n hints through (show, then do); returns hints used
  follow(n = 1e9) { let k = 0; while (k < n && B.S.G && !B.S.G.over) { B.hint(); B.hint(); k++; } return k; },
  // clear the sky from the answer, as a player who knows it
  solve() { const G = B.S.G; for (let i = 0; i < G.st.length && !G.over; i++) if (!G.comets[i] && G.st[i] === 0) B.act(i, 1); },
};
