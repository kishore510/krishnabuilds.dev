// Losing the Plot (preview): layout, the loop, input, the hand jobs, the
// gardener, robin and worms, saving, and the test handle `window.plot`.
import { GRID, BEDS, CROPS, JOBS, P } from './data.js';
import { V, clamp, lerp, hash } from './gfx.js';
import { newGame, forkCell, drawDrill, sowSeed, drillAt, spend, visitOver, walkTo, bedAt, kindAt } from './plot.js';
import { nearestShoot, pullSpan, pullCouch, couchInCell } from './weeds.js';
import { passWeek } from './week.js';
import { stageIndex } from './crops.js';
import * as SV_ from './save.js';
import { CU, BU } from './art.js';
import { SV, zBase, gyBase, toWorld, toScreen, clampSide, zoomSideAt, centreOn, drawSide, forkGrip, plantAt, cellAtWorld, clearSprites, PLOT_W } from './sideview.js';
import { PV, clampPlan, fitZoom, zoomPlanAt, screenToCell, drawPlan, invalidatePlan, PU, MARGIN, planToScreen } from './planview.js';
import { POSES, blendPose, copyPose, walkPose } from './gardener.js';
import { fx } from './fx.js';
import * as A from './audio.js';
import { $, updateHud, toast, showCard, closeCard, plantCard, couchCard, soilCard, seedCard, rowCard, meter, showWeek } from './ui.js';

const cv = $('cv'), ctx = cv.getContext('2d');
V.ctx = ctx;
const prefReduced = matchMedia('(prefers-reduced-motion: reduce)').matches;
const store = (() => { try { return window.localStorage; } catch { return null; } })();

let S = (store && SV_.load(store)) || null;
const hadSave = !!S;
const app = {
  playing: false, mode: 'plan', tool: 'look', sel: null, ver: 1, job: null, t: 0, wind: 0.5,
  settings: { ...SV_.DEFAULT_SETTINGS }, hints: {}, robin: null, worms: [], forks: 0, idle: 0, hudT: 0,
};
if (S) {
  app.settings = S.settings; app.hints = S.hints;
  if (S.view) { app.mode = S.view.mode; SV.row = S.view.row; SV.x = S.view.x * CU; }
  delete S.settings; delete S.hints; delete S.view;
  if (!S.visit) S.visit = { day: 180, dayMax: 180, energy: 100, jobs: 0, x: 4.5 };
} else S = newGame((Date.now() % 100000) + 1);

// ---------- the gardener ----------
const G = { x: 4.5 * CU, face: 1, pose: copyPose(POSES.stand), t: 0, blink: 0, ph: 0, tx: 4.5 * CU, want: 'stand', act: null, actT: 0, tool: null };
function gardenerStep(dt) {
  G.t += dt;
  G.blink = (G.t % 3.7) < 0.12 ? 1 : 0;
  const J = app.job;
  let target = POSES.stand;
  if (J) {
    G.tx = J.gx; G.tool = J.kind === 'sow' || J.kind === 'drill' ? 'packet' : null;
  } else G.tool = null;
  const dx = G.tx - G.x;
  if (Math.abs(dx) > 3) {
    const sp = (Math.abs(dx) > 300 ? 520 : 300) * dt, step = Math.sign(dx) * Math.min(Math.abs(dx), sp);
    G.x += step; G.face = Math.sign(dx); G.ph += Math.abs(step) * 0.055;
    if (Math.floor(G.ph / Math.PI) !== Math.floor((G.ph - Math.abs(step) * 0.055) / Math.PI)) A.sfx.step();
    target = walkPose(G.ph);
    G.pose = blendPose(G.pose, target, 1 - Math.exp(-dt * 18));
    app.idle = 0;
    return;
  }
  if (J) {
    G.face = J.face;
    if (J.kind === 'fork') {
      const base = blendPose(POSES.dig, J.phase === 'lever' ? POSES.lever : POSES.push, J.phase === 'lever' ? J.lever : J.depth);
      const grip = forkGrip(J);
      base.hB = [(grip.top[0] - G.x) * G.face, -grip.top[1]];
      base.hF = [(grip.mid[0] - G.x) * G.face, -grip.mid[1]];
      target = base;
    } else if (J.kind === 'pull') {
      const p = blendPose(POSES.kneel, POSES.pull, J.prog);
      p.hF = [(J.sx * CU - G.x) * G.face, J.prog * 60 + 28]; p.hB = [(J.sx * CU - G.x) * G.face - 10, J.prog * 60 + 18];
      target = p;
    } else if (J.kind === 'sow' || J.kind === 'drill') {
      const p = copyPose(POSES.sow);
      const hx = J.kind === 'sow' ? J.hand?.x : J.hand;
      if (hx != null) p.hF = [clamp((hx * CU - G.x) * G.face, 20, 95), 36];
      target = p;
    }
    app.idle = 0;
  } else {
    app.idle += dt;
    if (!G.act && app.idle > 7 && !V.calm) { G.act = Math.random() < 0.5 ? 'stretch' : 'brow'; G.actT = 0; }
    if (G.act) { G.actT += dt; target = POSES[G.act]; if (G.actT > 1.6) { G.act = null; app.idle = 0; } }
  }
  G.pose = blendPose(G.pose, target, 1 - Math.exp(-dt * 10));
}

// ---------- the robin and the worms ----------
function robinStep(dt) {
  const r = app.robin;
  if (!r) return;
  r.t += dt;
  if (r.state === 'in') { r.x = lerp(r.x, r.tx, 1 - Math.exp(-dt * 4)); r.y = lerp(r.y, 0, 1 - Math.exp(-dt * 4)); if (Math.abs(r.y) < 2) r.state = 'hop'; }
  else if (r.state === 'hop') {
    r.hop = Math.max(0, Math.sin(r.t * 7) * 8) * (r.t % 2.4 < 0.8 ? 1 : 0);
    if (r.t % 2.4 < 0.8) r.x += r.face * 30 * dt;
    r.peck = r.t % 2.4 > 1.2 && r.t % 2.4 < 1.6 ? Math.sin((r.t % 0.2) * 31) * 0.5 + 0.5 : 0;
    if (Math.random() < dt * 0.15) { r.face *= -1; }
    if (Math.abs(r.x - G.x) < 50 || r.t > 16) { r.state = 'out'; A.sfx.chirp(); }
  } else { r.x += r.face * 220 * dt; r.y -= 160 * dt; if (r.y < -500) app.robin = null; }
}
function makeWorms() {
  app.worms = [];
  for (let i = 0; i < 9; i++) app.worms.push({ x: hash(SV.row * 31 + i) * PLOT_W, y: (12 + hash(i * 7 + SV.row) * 22) * BU, dir: hash(i * 3) < 0.5 ? -1 : 1, v: 4 + hash(i) * 6 });
}
function wormsStep(dt) {
  if (V.calm) return;
  const J = app.job;
  for (const w of app.worms) {
    let v = w.v;
    if (J && J.kind === 'fork' && Math.abs(w.x - J.x * CU) < 70) { w.dir = w.x < J.x * CU ? -1 : 1; v = 40; }
    w.x += w.dir * v * dt;
    if (w.x < 0 || w.x > PLOT_W) w.dir *= -1;
  }
}

// ---------- layout ----------
function fit() {
  V.w = window.innerWidth; V.h = window.innerHeight;
  V.dpr = Math.min(2, window.devicePixelRatio || 1);
  cv.width = Math.round(V.w * V.dpr); cv.height = Math.round(V.h * V.dpr);
  cv.style.width = V.w + 'px'; cv.style.height = V.h + 'px';
  V.s = Math.max(0.85, Math.min(1.35, Math.min(V.w / 915, V.h / 412)));
  document.documentElement.style.setProperty('--s', V.s.toFixed(3));
  document.body.classList.toggle('sheet', V.w < 640);
  PV.top = 44 * V.s; PV.left = 0;
  if (!fit.done) { PV.z = fitZoom(); SV.z = zBase(); SV.gy = gyBase(); fit.done = true; }
  clampPlan(); clampSide(); clearSprites();
  const portrait = V.w < V.h && matchMedia('(pointer: coarse)').matches;
  $('rotateHint').style.display = portrait ? 'flex' : 'none';
  if (portrait && app.playing) { pause(); $('portraitGo').textContent = 'Resume'; }
  window.kbSetChromeHidden?.(portrait || document.body.classList.contains('playing'));
}
window.addEventListener('resize', fit);
window.addEventListener('orientationchange', () => setTimeout(fit, 150));
window.addEventListener('kb-navbar-ready', fit);
document.addEventListener('fullscreenchange', () => setTimeout(fit, 100));
document.addEventListener('visibilitychange', () => { if (document.hidden && app.playing) save(); });
window.addEventListener('pagehide', () => { if (app.playing) save(); });

function save() {
  if (!store) return;
  SV_.store(store, S, { settings: app.settings, hints: app.hints, view: { mode: app.mode, row: SV.row, x: SV.x / CU } });
}
function applySettings() {
  V.calm = app.settings.calm || prefReduced;
  A.setMuted(app.settings.muted);
  $('calmTog').checked = app.settings.calm; $('soundTog').checked = !app.settings.muted;
}
const changed = () => { app.ver++; invalidatePlan(); };
function hint(key, msg, ms = 3800) { if (app.hints[key]) return; app.hints[key] = 1; setTimeout(() => toast(msg, false, ms), 300); }

// ---------- modes ----------
function setMode(mode) {
  app.mode = mode;
  document.body.classList.toggle('side', mode === 'side');
  closeCard(); meter(false);
  if (mode === 'side') {
    rowCard(S, null);
    makeWorms();
    hint('side', 'Pick a tool on the left. Fork the turf over before you sow.');
  } else {
    rowCard(S, app.sel, goSide);
    if (app.job) cancelJob();
  }
  setTool(mode === 'side' ? app.tool : 'look', true);
  updateHud(S, app.mode);
}
function goSide() {
  if (!app.sel) { const b = bedAt(Math.floor(SV.x / CU), SV.row) || BEDS[0]; app.sel = { bed: b, y: SV.row }; }
  SV.row = app.sel.y;
  SV.z = Math.max(SV.z, zBase()); SV.gy = gyBase();
  centreOn(((app.sel.bed.x0 + app.sel.bed.x1 + 1) / 2) * CU);
  comeOver(SV.x); G.tx = app.sel.bed.x0 * CU - 30;
  A.sfx.open();
  setMode('side');
}
function selectRow(x, y) {
  const b = bedAt(x, y);
  if (!b) { app.sel = null; rowCard(S, null); return false; }
  app.sel = { bed: b, y }; SV.row = y;
  rowCard(S, app.sel, goSide);
  return true;
}
function setTool(t, quiet) {
  app.tool = t;
  document.querySelectorAll('#rail [data-tool]').forEach((b) => b.classList.toggle('on', b.dataset.tool === t));
  if (quiet) return;
  closeCard();
  if (t === 'fork') hint('fork', 'Fork: drag down to push it in, then drag up to lever the soil over.');
  if (t === 'sow') { seedCard(S); hint('sow', 'Drag along a dug row to draw a drill, then drag along it again to drop the seed.', 4200); }
  if (t === 'pull') hint('pull', 'Hold a tuft and drag up slowly. Too fast and the root snaps.');
}

// ---------- the hand jobs ----------
function canWork() {
  if (!visitOver(S)) return true;
  toast(S.visit.day <= 0 ? 'The light has gone. Time to go home.' : 'You are worn out. Time to go home.', true);
  return false;
}
function cancelJob(msg) {
  if (app.job?.kind === 'pull') { meter(false); A.pullCreak(false); }
  app.job = null;
  if (msg) toast(msg);
}
function standX(x, face, gap) { return x - face * gap; }
// the gardener hurries over: from off screen, they appear at the near edge first
function comeOver(wx) {
  const half = V.w / 2 / SV.z;
  if (Math.abs(G.x - wx) > half * 0.9) G.x = wx + Math.sign(G.x - wx || -1) * half * 0.9;
}

function startFork(w, sy) {
  const cx = cellAtWorld(w.x), y = SV.row, kind = kindAt(cx, y);
  if (kind !== 'bed') { toast('Only the beds need digging.'); A.sfx.no(); return; }
  if (S.plants.some((p) => p.y === y && p.x >= cx - 0.05 && p.x < cx + 1.05 && p.stage !== 'over')) { toast('Something is growing there.'); A.sfx.no(); return; }
  if (!canWork()) return;
  const x = cx + 0.5, cell = S.cells[y * GRID.W + cx];
  comeOver(x * CU);
  const face = G.x <= x * CU ? 1 : -1;
  app.job = { kind: 'fork', cx, x, face, gx: standX(x * CU, face, 64), depth: 0, lever: 0, phase: 'push', sy0: sy, ly0: 0, maxY: sy, turf: cell.state === 'turf', couch: couchInCell(S, cx, y).length > 0, crunch: 0 };
  walkTo(S, x);
}
function moveFork(J, sy) {
  if (J.phase === 'push') {
    J.depth = clamp((sy - J.sy0) / (78 * V.s), 0, 1);
    J.maxY = Math.max(J.maxY, sy);
    if (J.depth - J.crunch > 0.16) { J.crunch = J.depth; A.sfx.crunch(J.depth); if (J.depth > 0.3) fx.dust(J.x * CU, -4); }
    if (J.depth >= 1 || (J.depth >= 0.7 && sy < J.maxY - 12)) { J.phase = 'lever'; J.ly0 = J.maxY; }
  } else {
    J.lever = clamp((J.ly0 - sy) / (72 * V.s), 0, 1);
    if (J.lever >= 1) finishFork(J);
  }
}
function finishFork(J) {
  const r = forkCell(S, J.cx, SV.row, J.depth);
  app.job = null;
  if (!r.ok) return;
  A.sfx.lever(); fx.puff(J.x * CU, -6, 16, J.turf ? P.turfSoil : P.soil); fx.dust(J.x * CU, -10);
  fx.word(J.x * CU, -90, r.couch ? 'Roots lifted!' : r.was === 'turf' ? 'Turned!' : 'Dug!', r.couch ? P.root : P.cream);
  if (r.wet) toast('That soil was wet: digging it spoils the crumb.', true);
  app.forks++;
  if (!app.robin && app.forks >= 2 && Math.random() < 0.55) {
    app.robin = { x: J.x * CU + J.face * 120, y: -420, tx: J.x * CU + J.face * 90, face: -J.face, state: 'in', t: 0 };
    setTimeout(() => A.sfx.chirp(), 400);
  }
  if (r.couch) hint('lifted', 'The couch roots are loose now: pull them and they come out whole.');
  changed(); afterJob();
}
function endFork(J) {
  if (J.phase === 'lever' && J.lever > 0.45) { finishFork(J); return; }
  cancelJob(J.depth < 0.7 ? 'Push the fork in further: drag down.' : 'Now drag up to lever the soil over.');
}

function startSow(w) {
  const x = w.x / CU, y = SV.row, cx = Math.floor(x), b = bedAt(cx, y);
  if (!b) { toast('Sow in a bed.'); A.sfx.no(); return; }
  if ((S.inv.bean || 0) <= 0) { toast('The seed tin is empty.', true); return; }
  if (!canWork()) return;
  const d = drillAt(S, x, y);
  comeOver(x * CU);
  const face = G.x <= x * CU ? 1 : -1;
  if (d) {
    app.job = { kind: 'sow', drill: d, face, gx: standX(x * CU, face, 60), hand: { x }, last: x, n: 0 };
    sprinkle(app.job, x);
  } else {
    if (S.cells[y * GRID.W + cx].state !== 'dug') { toast('Dig it first: fork the soil over.'); A.sfx.no(); return; }
    app.job = { kind: 'drill', a: x, b: x, face, gx: standX(x * CU, face, 60), hand: x, bed: b, scr: x };
  }
  walkTo(S, x);
}
function moveSow(J, w) {
  const x = w.x / CU;
  if (J.kind === 'drill') {
    J.b = clamp(x, J.bed.x0 + 0.05, J.bed.x1 + 0.95); J.hand = J.b;
    J.gx = standX(J.b * CU, J.face, 60);
    if (Math.abs(J.b - J.scr) > 0.12) { J.scr = J.b; A.sfx.scrape(); }
  } else {
    J.hand.x = clamp(x, J.drill.x0, J.drill.x1);
    J.gx = standX(J.hand.x * CU, J.face, 60);
    sprinkle(J, J.hand.x);
  }
}
// drop a seed at every spacing point the hand passes along the drill
function sprinkle(J, x) {
  const k = CROPS.bean, d = J.drill, a = Math.min(J.last, x), b = Math.max(J.last, x);
  for (let p = d.x0 + k.spacing / 2; p <= d.x1; p += k.spacing) {
    if (p < a - 0.05 || p > b + 0.05) continue;
    const r = sowSeed(S, 'bean', p, SV.row);
    if (r.ok) { J.n++; A.sfx.seed(); fx.seed(p * CU, -40, k.depth * BU); }
    else if (r.why === 'none') { toast('That was the last seed.', true); break; }
  }
  J.last = x;
}
function endSow(J) {
  app.job = null;
  if (J.kind === 'drill') {
    const r = drawDrill(S, SV.row, J.a, J.b);
    if (!r.ok) { toast(r.why === 'short' ? 'Draw a longer drill: drag along the row.' : r.why === 'undug' ? 'Part of that row is not dug yet.' : 'Keep the drill inside one bed.'); return; }
    A.sfx.scrape(); fx.dust(((J.a + J.b) / 2) * CU, -4);
    toast('Now drag along the drill to drop the seed.');
    changed(); afterJob(); return;
  }
  if (J.n) {
    A.sfx.cover(); fx.puff(J.hand.x * CU, -2, 6);
    fx.word(J.hand.x * CU, -80, `${J.n} sown`, P.cream);
    if (S.soilT < CROPS.bean.minSoil) toast(`Soil ${S.soilT.toFixed(1)}°C: they will sit until it reaches 5°C.`);
    changed(); afterJob();
    if (app.tool === 'sow' && $('card').dataset.kind === 'seed') seedCard(S);
  }
}

function startPull(sh, sy) {
  if (!canWork()) return;
  comeOver(sh.x * CU);
  const face = G.x <= sh.x * CU ? 1 : -1, span = pullSpan(S, sh.k, sh.x);
  app.job = { kind: 'pull', k: sh.k, sx: sh.x, span, face, gx: standX(sh.x * CU, face, 46), prog: 0, tension: 0, over: 0, sy0: sy, lastY: sy, lastT: performance.now(), v: 0, wob: 0, snapT: 0 };
  walkTo(S, sh.x);
  meter(true, 0, 0);
  A.pullCreak(true, 0);
}
const pullLimit = (J) => (J.span.loose ? 520 : 330) * V.s;
function movePull(J, sy, now) {
  const dt = Math.max(0.008, (now - J.lastT) / 1000);
  const v = (J.lastY - sy) / dt;
  J.v = lerp(J.v, Math.max(0, v), 0.35);
  J.lastY = sy; J.lastT = now;
  J.tension = clamp(J.v / pullLimit(J), 0, 1.4);
  const need = 120 * V.s * (J.span.loose ? 0.85 : 1);
  J.prog = clamp((J.sy0 - sy) / need, 0, 1);
  // a yank snaps it at once
  if (J.tension >= 1.35 && J.prog > 0.1) { finishPull(J, Math.max(0.15, J.prog * 0.8)); return; }
  if (J.prog >= 1) finishPull(J, J.tension > 1 ? 0.6 : 1);
}
function pullTick(J, dt) {
  J.v *= Math.exp(-dt * 6);
  J.tension = clamp(J.v / pullLimit(J), 0, 1.4);
  J.wob = Math.sin(app.t * 30) * J.tension * 0.6;
  if (J.tension > 1) { J.over += dt; if (J.over > 0.08) { finishPull(J, Math.max(0.15, J.prog)); return; } }
  else J.over = Math.max(0, J.over - dt);
  meter(true, J.prog, J.tension);
  A.pullCreak(true, J.tension);
}
function finishPull(J, q) {
  const r = pullCouch(S, J.k, J.sx, q);
  app.job = null; meter(false); A.pullCreak(false);
  spend(S, { day: JOBS.pull.day + (r.cm / 10) * JOBS.pullPer10cm.day, energy: JOBS.pull.energy + (r.cm / 10) * JOBS.pullPer10cm.energy });
  fx.root(J.sx * CU, -60, Math.min(80, r.len * CU * 0.5)); fx.puff(J.sx * CU, -4, 8);
  if (r.whole) { A.sfx.pop(); fx.word(J.sx * CU, -110, 'Whole root!', '#bfe39a'); toast(`Out whole: ${r.cm} cm of couch root.`); }
  else if (q < 1) { A.sfx.snap(); fx.word(J.sx * CU, -110, 'Snapped!', '#ffb4a0'); toast('Too fast: it snapped, and the bit left in will regrow.', true, 3200); }
  else { A.sfx.pop(); A.sfx.snap(); fx.word(J.sx * CU, -110, `${r.cm} cm`, P.cream); toast(`${r.cm} cm came up; the rest snapped off in the firm soil. Fork it loose first.`, false, 3600); }
  changed(); afterJob();
}
function endPull(J) {
  if (J.prog > 0.95) { finishPull(J, 1); return; }
  cancelJob('Keep hold and pull up slowly, all the way.');
}

function afterJob() {
  save(); updateHud(S, app.mode);
  if (visitOver(S)) setTimeout(() => toast(S.visit.day <= 0 ? 'The light is going. Time to go home.' : 'That is enough for today. Go home and rest.', false, 3600), 700);
}

// ---------- going home ----------
function goHome() {
  if (app.job) return;
  A.sfx.home(); closeCard(); meter(false);
  const r = passWeek(S);
  changed(); clearSprites();
  app.robin = null; app.forks = 0;
  G.x = G.tx = 4.5 * CU; G.face = 1;
  save();
  setTimeout(() => A.sfx.week(), 250);
  showWeek(r, () => { updateHud(S, app.mode); if (app.mode === 'side') makeWorms(); hint('week', 'Each visit: daylight and energy run down as you work.'); });
}

// ---------- input ----------
const ptrs = new Map();
let pinch = null, drag = null, downAt = null;
function onDown(e) {
  if (!app.playing) return;
  cv.setPointerCapture?.(e.pointerId);
  ptrs.set(e.pointerId, { x: e.clientX, y: e.clientY });
  A.initAudio();
  if (ptrs.size === 2) {
    if (app.job) cancelJob();
    const [a, b] = [...ptrs.values()];
    pinch = { d: Math.hypot(a.x - b.x, a.y - b.y), z: app.mode === 'side' ? SV.z : PV.z, cx: (a.x + b.x) / 2, cy: (a.y + b.y) / 2 };
    drag = null; downAt = null;
    return;
  }
  if (ptrs.size > 2) return;
  downAt = { x: e.clientX, y: e.clientY, t: performance.now(), moved: false };
  drag = { x: e.clientX, y: e.clientY };
  if (app.mode !== 'side' || app.tool === 'look') return;
  const w = toWorld(e.clientX, e.clientY);
  if (app.tool === 'fork' && w.y > -30) { startFork(w, e.clientY); if (app.job) drag = null; }
  else if (app.tool === 'sow' && w.y > -50) { startSow(w); if (app.job) drag = null; }
  else if (app.tool === 'pull') {
    const sh = nearestShoot(S, w.x / CU, SV.row, Math.max(0.3, 30 / SV.z / CU));
    if (sh && w.y > -150 && w.y < 80) { startPull(sh, e.clientY); drag = null; }
  }
}
function onMove(e) {
  if (!ptrs.has(e.pointerId)) return;
  ptrs.set(e.pointerId, { x: e.clientX, y: e.clientY });
  if (pinch && ptrs.size >= 2) {
    const [a, b] = [...ptrs.values()];
    const d = Math.hypot(a.x - b.x, a.y - b.y), cx = (a.x + b.x) / 2, cy = (a.y + b.y) / 2;
    const z = pinch.z * d / Math.max(10, pinch.d);
    if (app.mode === 'side') { zoomSideAt(z, cx, cy); SV.x -= (cx - pinch.cx) / SV.z; clampSide(); pinch.low = z < zBase() * 0.8; }
    else { zoomPlanAt(z, cx, cy); PV.x -= (cx - pinch.cx) / PV.z; PV.y -= (cy - pinch.cy) / PV.z; clampPlan(); }
    pinch.cx = cx; pinch.cy = cy;
    return;
  }
  if (downAt && Math.hypot(e.clientX - downAt.x, e.clientY - downAt.y) > 8) downAt.moved = true;
  const J = app.job;
  if (J) {
    if (J.kind === 'fork') moveFork(J, e.clientY);
    else if (J.kind === 'sow' || J.kind === 'drill') moveSow(J, toWorld(e.clientX, e.clientY));
    else if (J.kind === 'pull') movePull(J, e.clientY, performance.now());
    return;
  }
  if (drag) {
    const dx = e.clientX - drag.x, dy = e.clientY - drag.y;
    if (app.mode === 'side') { SV.x -= dx / SV.z; if (SV.z > zBase() * 1.05) SV.gy += dy; clampSide(); }
    else { PV.x -= dx / PV.z; PV.y -= dy / PV.z; clampPlan(); }
    drag = { x: e.clientX, y: e.clientY };
  }
}
function onUp(e) {
  if (!ptrs.has(e.pointerId)) return;
  ptrs.delete(e.pointerId);
  if (pinch) {
    if (ptrs.size < 2) {
      if (app.mode === 'side' && pinch.low) { app.sel = app.sel || { bed: bedAt(Math.floor(SV.x / CU), SV.row) || BEDS[0], y: SV.row }; SV.z = zBase(); clampSide(); setMode('plan'); }
      pinch = null;
    }
    return;
  }
  const J = app.job;
  if (J) {
    if (J.kind === 'fork') endFork(J);
    else if (J.kind === 'sow' || J.kind === 'drill') endSow(J);
    else if (J.kind === 'pull') endPull(J);
    drag = null; downAt = null;
    return;
  }
  if (downAt && !downAt.moved && performance.now() - downAt.t < 450) tap(e.clientX, e.clientY);
  drag = null; downAt = null;
}
function tap(sx, sy) {
  if (app.mode === 'plan') {
    const c = screenToCell(sx, sy);
    if (c && selectRow(c.x, c.y)) { A.sfx.tap(); return; }
    app.sel = null; rowCard(S, null);
    return;
  }
  const w = toWorld(sx, sy);
  const p = plantAt(S, w.x, w.y);
  if (p) { A.sfx.tap(); plantCard(S, p); return; }
  const sh = nearestShoot(S, w.x / CU, SV.row, Math.max(0.25, 26 / SV.z / CU));
  if (sh && w.y < 120) { A.sfx.tap(); couchCard(S, sh.k, sh.x); return; }
  if (w.y > 0) {
    const cx = cellAtWorld(w.x);
    // a rhizome tapped below ground
    const k = S.couch.find((q) => q.y === SV.row && w.x / CU >= q.x0 && w.x / CU <= q.x1 && Math.abs(w.y - q.depth * BU) < 30);
    if (k) { A.sfx.tap(); couchCard(S, k); return; }
    A.sfx.tap(); soilCard(S, cx, SV.row); return;
  }
  closeCard();
}
cv.addEventListener('pointerdown', onDown);
cv.addEventListener('pointermove', onMove);
cv.addEventListener('pointerup', onUp);
cv.addEventListener('pointercancel', (e) => { ptrs.delete(e.pointerId); if (app.job) cancelJob(); pinch = null; drag = null; });
cv.addEventListener('wheel', (e) => {
  e.preventDefault(); if (!app.playing) return;
  const k = Math.exp(-e.deltaY * 0.0015);
  if (app.mode === 'side') { zoomSideAt(SV.z * k, e.clientX, e.clientY); if (SV.z <= zBase() * 0.72 && k < 1) setMode('plan'); }
  else zoomPlanAt(PV.z * k, e.clientX, e.clientY);
}, { passive: false });
window.addEventListener('keydown', (e) => {
  if (!app.playing) return;
  if (e.key === 'Escape') { if ($('card').classList.contains('show')) closeCard(); else if (app.mode === 'side') setMode('plan'); else pause(); }
  else if (app.mode === 'side' && ['1', '2', '3', '4'].includes(e.key)) setTool(['look', 'fork', 'sow', 'pull'][+e.key - 1]);
  else if (e.key === 'ArrowLeft' && app.mode === 'side') { SV.x -= 60 / SV.z; clampSide(); }
  else if (e.key === 'ArrowRight' && app.mode === 'side') { SV.x += 60 / SV.z; clampSide(); }
  else if (e.key === 'ArrowUp' && app.mode === 'side' && SV.row > 0) { const y = nextRow(-1); if (y != null) { SV.row = y; makeWorms(); } }
  else if (e.key === 'ArrowDown' && app.mode === 'side') { const y = nextRow(1); if (y != null) { SV.row = y; makeWorms(); } }
});
function nextRow(d) { for (let y = SV.row + d; y >= 0 && y < GRID.H; y += d) if (BEDS.some((b) => y >= b.y0 && y <= b.y1)) return y; return null; }

// ---------- buttons ----------
document.querySelectorAll('#rail [data-tool]').forEach((b) => b.addEventListener('click', () => { A.initAudio(); A.sfx.tap(); setTool(b.dataset.tool); }));
$('viewPlan').addEventListener('click', () => { A.sfx.tap(); if (app.mode !== 'plan') setMode('plan'); });
$('viewSide').addEventListener('click', () => { if (app.mode !== 'side') goSide(); });
$('zoomIn').addEventListener('click', () => { A.sfx.tap(); if (app.mode === 'side') zoomSideAt(SV.z * 1.4, V.w / 2, SV.gy); else zoomPlanAt(PV.z * 1.4, V.w / 2, V.h / 2); });
$('zoomOut').addEventListener('click', () => {
  A.sfx.tap();
  if (app.mode === 'side') { if (SV.z <= zBase() * 1.01) { setMode('plan'); return; } zoomSideAt(SV.z / 1.4, V.w / 2, SV.gy); }
  else zoomPlanAt(PV.z / 1.4, V.w / 2, V.h / 2);
});
$('goHome').addEventListener('click', () => { A.initAudio(); goHome(); });
$('menuBtn').addEventListener('click', () => { A.sfx.tap(); pause(); });
$('resumeBtn').addEventListener('click', resume);
$('calmTog').addEventListener('change', (e) => { app.settings.calm = e.target.checked; applySettings(); save(); });
$('soundTog').addEventListener('change', (e) => { app.settings.muted = !e.target.checked; applySettings(); save(); });

function pause() { if (!app.playing) return; if (app.job) cancelJob(); $('menu').classList.add('show'); save(); }
function resume() { $('menu').classList.remove('show'); }
function start() {
  A.initAudio();
  $('title').classList.remove('show');
  document.body.classList.add('playing');
  window.kbSetChromeHidden?.(true);
  app.playing = true;
  setMode(app.mode);
  if (!app.hints.start) { app.hints.start = 1; setTimeout(() => toast('Plot 14: tap a bed to choose a row, then Side view.', false, 4200), 500); }
}
const coarse = () => matchMedia('(pointer: coarse)').matches;
$('startBtn').addEventListener('click', () => { if (coarse()) window.kbEnterFullscreen?.(document.documentElement); start(); });
let armed = 0;
function askNew(btn) {
  if ((hadSave || app.playing) && Date.now() - armed > 2500) { armed = Date.now(); btn.textContent = 'Tap again'; setTimeout(() => (btn.textContent = 'New plot'), 2500); return false; }
  armed = 0; btn.textContent = 'New plot';
  S = newGame((Date.now() % 100000) + 1);
  app.sel = null; app.job = null; app.robin = null; SV.row = 3; app.mode = 'plan';
  G.x = G.tx = 4.5 * CU;
  changed(); clearSprites(); save();
  return true;
}
$('newBtn').addEventListener('click', (e) => { if (askNew(e.currentTarget)) start(); });
$('resetBtn').addEventListener('click', (e) => { if (askNew(e.currentTarget)) { resume(); setMode('plan'); } });
$('portraitGo').addEventListener('click', () => {
  A.initAudio();
  const p = window.kbEnterFullscreen ? window.kbEnterFullscreen(document.documentElement) : null;
  Promise.resolve(p).then((locked) => setTimeout(() => {
    if (window.innerWidth >= window.innerHeight) { fit(); if (!app.playing) start(); return; }
    if (!locked) { $('portraitMsg').textContent = 'Now turn your phone sideways.'; pendingStart = true; }
  }, 400));
});
let pendingStart = false;
window.addEventListener('resize', () => { if (pendingStart && window.innerWidth >= window.innerHeight) { pendingStart = false; if (!app.playing) start(); } });

// ---------- the loop ----------
const droop = (p) => { const c = S.cells[p.y * GRID.W + Math.floor(p.x)]; return c.moist < 0.25 ? (0.25 - c.moist) / 0.25 : 0; };
let last = performance.now();
function frame(now) {
  const dt = Math.min(0.05, (now - last) / 1000); last = now;
  app.t += dt; V.t = app.t;
  app.wind = 0.6 + 0.4 * Math.sin(app.t * 0.21) * Math.sin(app.t * 0.07 + 1);
  if (app.playing) {
    gardenerStep(dt); robinStep(dt); wormsStep(dt); fx.step(dt);
    if (app.job?.kind === 'pull') pullTick(app.job, dt);
    app.hudT -= dt; if (app.hudT <= 0) { app.hudT = 0.3; updateHud(S, app.mode); }
  }
  if (app.mode === 'side' && app.playing) drawSide(ctx, { S, g: G, job: app.job, robin: app.robin, worms: app.worms, fx, t: app.t, wind: app.wind, droop });
  else drawPlan(ctx, { S, ver: app.ver, sel: app.sel, gx: G.x / CU });
  requestAnimationFrame(frame);
}

applySettings();
fit();
$('title').classList.add('show');
requestAnimationFrame(frame);

// ---------- the test handle (bots and screenshots; nothing in the game uses it) ----------
window.plot = {
  app, G, SV, PV, V, fx,
  get S() { return S; }, set S(v) { S = v; changed(); clearSprites(); },
  start, setMode, goSide, selectRow, setTool, goHome, save, changed,
  newGame: (seed) => { S = newGame(seed); changed(); clearSprites(); return S; },
  fork: (x, y, d = 1) => { const r = forkCell(S, x, y, d); changed(); return r; },
  drill: (y, a, b) => { const r = drawDrill(S, y, a, b); changed(); return r; },
  sow: (x, y) => { const r = sowSeed(S, 'bean', x, y); changed(); return r; },
  pull: (k, sx, q) => { const r = pullCouch(S, k, sx, q); changed(); return r; },
  week: () => { const r = passWeek(S); changed(); clearSprites(); return r; },
  toScreen, toWorld, planToScreen, PU, MARGIN, CU, BU, zBase,
  // drive a job as a finger would, for screenshots
  job: (j) => { app.job = j; }, startFork, moveFork, finishFork, startPull, movePull, finishPull, startSow, moveSow, endSow,
  card: { plantCard: (p) => plantCard(S, p), couchCard: (k) => couchCard(S, k), seedCard: () => seedCard(S), soilCard: (x, y) => soilCard(S, x, y), showCard, closeCard },
  stageIndex,
};
