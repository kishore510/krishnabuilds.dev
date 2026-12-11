// Boot, layout, the frame loop and input. Globe Quiz is held upright: the
// stage is 360 logical px wide and as tall as the screen's shape allows
// (600-800). The globe sits above the question and four answer buttons.
import { V, clamp } from './gfx.js';
import { app, init, SAVE, persist } from './save.js';
import * as R from './rules.js';
import * as A from './audio.js';
import * as G from './geo.js';
import { S, update, drawScene, drawSky, choose, skip, geo, layoutDom } from './scene.js';
import { drawGlobe, countryAt, CENTRES } from './globe.js';
import { drawParts, updateParts } from './fx.js';
import { openTitle, openAtlas, openResult, openMenu, showScreen, startFlight, atlas, pickCountry, renderAtlas } from './ui.js';

const $ = (id) => document.getElementById(id);
const W = 360, H_MIN = 600, H_MAX = 800;
init();
const cv = $('cv'), stage = $('stage');
V.ctx = cv.getContext('2d'); V.W = W;
V.prefReduced = !!(window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches);
V.reduced = SAVE.reduced || V.prefReduced;
A.setVolumes(SAVE.music, SAVE.sfx); A.setMuted(SAVE.muted);
let SCALE = 1, DPR = 1;

// Where the globe sits on the screens that aren't a flight.
export function menuGlobe() {
  const H = V.H;
  if (app.view === 'atlas') { const R0 = clamp(Math.floor((H - 330) / 2), 100, 150); return { cx: W / 2, cy: 16 + R0, R: R0 }; }
  if (app.view === 'result') { const R0 = clamp(Math.floor((H - 520) / 2), 52, 100); return { cx: W / 2, cy: 12 + R0, R: R0 }; }
  const R0 = clamp(Math.floor((H - 430) / 2), 82, 128); return { cx: W / 2, cy: 22 + R0, R: R0 };
}

function fit() {
  const wrap = $('wrap'), aw = wrap.clientWidth || window.innerWidth, ah = wrap.clientHeight || window.innerHeight;
  V.H = Math.round(Math.max(H_MIN, Math.min(H_MAX, (W * ah) / aw)));
  SCALE = Math.min(aw / W, ah / V.H);
  DPR = Math.min(2, window.devicePixelRatio || 1);
  cv.width = Math.round(W * SCALE * DPR); cv.height = Math.round(V.H * SCALE * DPR);
  cv.style.width = W * SCALE + 'px'; cv.style.height = V.H * SCALE + 'px';
  stage.style.width = W * SCALE + 'px'; stage.style.height = V.H * SCALE + 'px';
  stage.style.setProperty('--s', SCALE);
  stage.style.setProperty('--H', V.H + 'px');
  placeMenus(); layoutDom();
}
function placeMenus() {
  const st = stage.style, keep = app.view;
  for (const v of ['title', 'atlas', 'result']) { app.view = v; const g = menuGlobe(); st.setProperty(`--${v}-gb`, g.cy + g.R + 'px'); }
  app.view = keep;
}
window.addEventListener('resize', fit);
window.addEventListener('orientationchange', () => setTimeout(fit, 150));
window.addEventListener('kb-navbar-ready', fit);
document.addEventListener('visibilitychange', () => { if (document.hidden) { A.suspend(); if (app.screen === 'play' && S.run && !S.run.over) openMenu(); } else A.resume(); });
window.addEventListener('pagehide', () => A.suspend());

// ---------- input ----------
function toStage(e) { const r = stage.getBoundingClientRect(); return { x: (e.clientX - r.left) / SCALE, y: (e.clientY - r.top) / SCALE }; }
let drag = null;
stage.addEventListener('pointerdown', (e) => {
  A.initAudio();
  if (e.target.closest('button, input, label, a')) return;
  const p = toStage(e);
  if (app.screen === 'play') { skip(); return; }
  if (app.screen === 'atlas') {
    const g = menuGlobe();
    if (Math.hypot(p.x - g.cx, p.y - g.cy) > g.R + 10) return;
    drag = { x: p.x, y: p.y, sx: p.x, sy: p.y, moved: 0, id: e.pointerId, t: performance.now() };
    stage.setPointerCapture?.(e.pointerId); e.preventDefault();
  }
});
stage.addEventListener('pointermove', (e) => {
  if (!drag || e.pointerId !== drag.id) return;
  const p = toStage(e), g = menuGlobe(), k = 57.3 / (g.R * atlas.cam.zoom);
  atlas.cam.lon -= (p.x - drag.x) * k; atlas.cam.lat = clamp(atlas.cam.lat + (p.y - drag.y) * k, -70, 75);
  atlas.vel = -(p.x - drag.x) * k / Math.max(0.008, (performance.now() - drag.t) / 1000);
  drag.moved += Math.hypot(p.x - drag.x, p.y - drag.y); drag.x = p.x; drag.y = p.y; drag.t = performance.now();
});
stage.addEventListener('pointerup', (e) => {
  if (!drag || e.pointerId !== drag.id) return;
  if (drag.moved < 8) { atlas.vel = 0; pickCountry(countryAt(drag.sx, drag.sy)); }
  drag = null;
});
stage.addEventListener('pointercancel', () => { drag = null; });
stage.addEventListener('wheel', (e) => { if (app.screen !== 'atlas') return; e.preventDefault(); atlas.cam.zoom = clamp(atlas.cam.zoom * (e.deltaY < 0 ? 1.15 : 1 / 1.15), 1, 5); }, { passive: false });
window.addEventListener('keydown', (e) => {
  if (e.ctrlKey || e.metaKey || e.altKey) return;
  if (e.key === 'Escape') { if (app.screen === 'play') openMenu(); else if (app.screen === 'menu') showScreen(null); return; }
  if (e.key === '0') { toggleMute(); return; }
  if (app.screen !== 'play') return;
  if (/^[1-4]$/.test(e.key)) { A.initAudio(); choose(+e.key - 1); e.preventDefault(); }
  else if (e.key === 'Enter' || e.key === ' ') { skip(); }
});
function toggleMute() { SAVE.muted = !SAVE.muted; A.setMuted(SAVE.muted); $('muteBtn').textContent = SAVE.muted ? '✕' : '♪'; persist(); }
$('muteBtn').textContent = SAVE.muted ? '✕' : '♪';
$('muteBtn').addEventListener('click', toggleMute);

// ---------- loop ----------
let last = performance.now(), t = 0;
const cam = { lon: 10, lat: 18, zoom: 1 };
function frame(now) {
  const dt = Math.max(0, Math.min(0.05, (now - last) / 1000)); last = now; t += dt;
  V.ctx.setTransform(SCALE * DPR, 0, 0, SCALE * DPR, 0, 0);
  if (app.view === 'play' && S.run) { update(dt); drawScene(dt); }
  else drawMenuScene(dt);
  requestAnimationFrame(frame);
}
function drawMenuScene(dt) {
  S.spin += dt; updateParts(dt);
  const g = menuGlobe();
  if (app.view === 'atlas') {
    drawSky('places', S.spin);
    if (!drag) { atlas.cam.lon += atlas.vel * dt; atlas.vel *= Math.pow(0.05, dt); if (Math.abs(atlas.vel) < 2) atlas.vel = 0; }
    drawGlobe(g.cx, g.cy, g.R, atlas.cam, { stamps: SAVE.stamps, highlight: atlas.sel, hiPulse: (Math.sin(S.spin * 4) + 1) / 2, t: S.spin, reduced: V.reduced });
  } else if (app.view === 'result' && S.run) {
    drawSky(S.sky, S.spin);
    const stops = S.run.stops, last = stops.length ? CENTRES[stops[stops.length - 1]] : [cam.lon, cam.lat];
    cam.lon += G.lonDiff(cam.lon, last[0] - 8 * Math.sin(S.spin * 0.3)) * Math.min(1, dt * 2); cam.lat += (clamp(last[1], -50, 60) - cam.lat) * Math.min(1, dt * 2); cam.zoom = 1;
    drawGlobe(g.cx, g.cy, g.R, cam, { stamps: SAVE.stamps, route: stops, t: S.spin, reduced: V.reduced, plane: stops.length ? { lon: last[0], lat: last[1], ang: -0.4 } : null });
  } else {
    drawSky('title', S.spin);
    cam.lon += dt * 8; cam.lat += (18 - cam.lat) * Math.min(1, dt); cam.zoom = 1;
    // a plane loops the globe on the title
    const a = S.spin * 0.35, pl = [cam.lon + 25 * Math.cos(a), 25 + 18 * Math.sin(a)], nx = [cam.lon + 25 * Math.cos(a + 0.05), 25 + 18 * Math.sin(a + 0.05)];
    const v = G.makeView(cam.lon, cam.lat), p1 = G.project(v, pl[0], pl[1]), p2 = G.project(v, nx[0], nx[1]);
    drawGlobe(g.cx, g.cy, g.R, cam, { stamps: SAVE.stamps, t: S.spin, reduced: V.reduced, plane: { lon: pl[0], lat: pl[1], ang: Math.atan2(p2.y - p1.y, p2.x - p1.x), lift: 0.6 } });
  }
  drawParts();
}
fit();
app.view = 'title';
openTitle();
requestAnimationFrame(frame);

// Test handle for headless checks; nothing in the game uses it.
window.globeQuiz = { app, S, get SAVE() { return SAVE; }, R, A, V, geo, choose, skip, startFlight, openTitle, openAtlas, openResult, pickCountry, renderAtlas, atlas, fit, persist,
  // the index of the right option for the current question
  right() { return S.q ? S.q.options.indexOf(S.q.answer) : -1; } };
