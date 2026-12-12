// Boot, layout, the frame loop and input. Inkgrid is held upright: the stage
// is 360 logical px wide and as tall as the screen's shape allows (600-800).
// A square grid wants the phone's width under the thumb; a taller phone gets
// more of the scroll above it.
import { V } from './gfx.js';
import { app, init, SAVE, persist, nextPanel, stretchDone, inked } from './save.js';
import * as L from './logic.js';
import * as Pz from './puzzle.js';
import * as A from './audio.js';
import { drawParts, updateParts } from './fx.js';
import * as B from './board.js';
import * as U from './ui.js';
import { BANK } from './bank.js';
import { STRETCHES } from './scroll.js';
import { PANELS } from './data.js';

const $ = (id) => document.getElementById(id);
const W = 360, H_MIN = 600, H_MAX = 800;
init();
const cv = $('cv'), stage = $('stage');
V.ctx = cv.getContext('2d'); V.W = W;
V.prefReduced = !!(window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches);
V.reduced = SAVE.reduced || V.prefReduced;
A.setVolumes(SAVE.music, SAVE.sfx); A.setMuted(SAVE.muted);
let SCALE = 1, DPR = 1;

// room above the title's logo for the scroll
const titleTop = () => Math.max(190, Math.min(330, V.H - 370));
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
  if (document.hidden) { A.suspend(); B.save(); if (app.screen === 'play' && B.S.G && !B.S.won) U.openMenu(); }
  else A.resume();
});
window.addEventListener('pagehide', () => { A.suspend(); B.save(); });
B.setPlayingFn(() => app.screen === 'play' && app.view === 'play');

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
window.addEventListener('pointercancel', () => { if (!tracking) return; tracking = false; B.pointerUp(); });
const DIRS = { ArrowUp: [-1, 0], ArrowDown: [1, 0], ArrowLeft: [0, -1], ArrowRight: [0, 1] };
window.addEventListener('keydown', (e) => {
  if (e.ctrlKey || e.metaKey || e.altKey) return;
  if (e.key === 'Escape') { if (app.screen === 'play') U.openMenu(); else if (app.screen === 'menu') U.showScreen(null); return; }
  const k = e.key.length === 1 ? e.key.toLowerCase() : e.key;
  if (k === 'm') { toggleMute(); return; }
  if (app.screen !== 'play' || app.view !== 'play' || !B.S.G || B.S.won) return;
  A.initAudio();
  if (DIRS[k]) { B.moveCursor(...DIRS[k]); e.preventDefault(); }
  else if (k === ' ' || k === 'Enter') { B.keyTap(1); e.preventDefault(); }
  else if (k === 'x') B.keyTap(2);
  else if (k === 'z' || k === 'u' || k === 'Backspace') B.undo();
  else if (k === 'h') B.hint();
  else if (k === 'i') B.setMode(1);
  else if (k === 'c') B.setMode(2);
});
function toggleMute() { SAVE.muted = !SAVE.muted; A.setMuted(SAVE.muted); $('muteBtn').textContent = SAVE.muted ? '✕' : '♪'; persist(); }
$('muteBtn').textContent = SAVE.muted ? '✕' : '♪';
$('muteBtn').addEventListener('click', toggleMute);

// ---------- loop ----------
let last = performance.now(), t = 0;
function frame(now) {
  const dt = Math.max(0, Math.min(0.05, (now - last) / 1000)); last = now; t += dt;
  const px = SCALE * DPR;
  V.ctx.setTransform(px, 0, 0, px, 0, 0);
  if ((app.view === 'play' || app.view === 'result') && B.S.G) { B.update(dt); B.draw(V.H); }
  else drawMenuScene(dt);
  requestAnimationFrame(frame);
}
// The title and the scroll screen: the scroll on a dark desk, unrolled at
// the stretch you're on, panning slowly along it.
let sceneT = 0;
function titleStretch() {
  const n = nextPanel(SAVE); if (n) return n.s;
  return STRETCHES.length - 1;
}
function drawMenuScene(dt) {
  sceneT += dt; updateParts(dt);
  const c = V.ctx, s = titleStretch(), top = titleTop();
  B.backdrop(c, STRETCHES[s].light, V.H);
  // an ink pot and a brush on the desk
  const pan = 0.5 + 0.5 * Math.sin(sceneT * 0.18);
  B.drawScroll(c, s, Math.max(30, top - 170), 150, sceneT, { pan: V.reduced ? 0.5 : pan, state: (p) => (inked(SAVE, s, p) ? 'wash' : 'bare'), seals: [0, 1, 2, 3].map((p) => SAVE.panels[`${STRETCHES[s].id}${p}`] && SAVE.panels[`${STRETCHES[s].id}${p}`].seal) });
  // a fresh scroll: the stretch's name brushed across the paper
  if (![0, 1, 2, 3].some((p) => inked(SAVE, s, p))) {
    const y = Math.max(30, top - 170) + 75;
    c.save(); c.globalAlpha = 0.8; c.fillStyle = '#2b2840'; c.textAlign = 'center'; c.textBaseline = 'middle';
    c.font = "italic 900 30px Georgia, 'Times New Roman', serif"; c.fillText(STRETCHES[s].name, W / 2, y - 6);
    c.globalAlpha = 0.55; c.font = "italic 700 12px Georgia, 'Times New Roman', serif"; c.fillText(STRETCHES[s].blurb, W / 2, y + 22);
    c.restore();
  }
  if (app.view !== 'title') { c.fillStyle = 'rgba(16,10,28,.45)'; c.fillRect(0, 0, W, V.H); }
  drawParts();
}
fit();
app.view = 'title';
U.openTitle();
requestAnimationFrame(frame);

// Test handle for headless checks; nothing in the game uses it.
window.inkgrid = {
  app, S: B.S, get SAVE() { return SAVE; }, L, Pz, A, V, B, U, BANK, STRETCHES, PANELS, persist, fit,
  playPanel: U.playPanel, resume: U.resume, openTitle: U.openTitle, openScroll: U.openScroll, openResult: U.openResult, openMenu: U.openMenu,
  // ink (or cross) cell i as a one-square stroke
  tap(i, mode) { B.S.cursor = i; B.keyTap(mode || 1); },
  // play the hint's line n times (as a player following hints); returns hints used
  follow(n = 1e9) { let k = 0; while (k < n && B.S.G && !B.S.won) { B.hint(); B.hint(); k++; } return k; },
  // finish the panel square by square from the answer, as a player who knows it
  solve() { const G = B.S.G; for (let i = 0; i < G.sol.length && !B.S.won; i++) { const want = G.sol[i] ? 1 : 0; if ((G.cells[i] === 1 ? 1 : 0) !== want && !G.lock[i]) this.tap(i, 1); } },
};
