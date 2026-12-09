// Losing the Plot: layout, the loop, input, the hand jobs, the
// gardener, robin and worms, saving, and the test handle `window.plot`.
import { GRID, BEDS, CROPS, JOBS, P, WATER, WEEDS, WILD, WILD_ORDER, KIT, FEATURES, PESTS, seedCrop, VARIETIES, HARVEST, PRODUCE, STRUCT, PERENNIALS, PER_SLOTS, FOLK } from './data.js';
import { harvestable, harvestPlant, pickRow } from './harvest.js';
import { putOut, takeBack, toStore, sortStore } from './kitchen.js';
import { build } from './build.js';
import { qty, amount } from './ui-kitchen.js';
import { V, clamp, lerp, hash } from './gfx.js';
import { newGame, forkCell, drawDrill, sowSeed, drillAt, spend, visitOver, walkTo, bedAt, kindAt, pullCrop, hoeRange, fillCan, pour, waterRow, mulchRow, sowTray, plantOut, buySeed, supportRow, featureAt, bedsOf, rowsOf } from './plot.js';
import { coverAt, putCover, takeCover, collar, setTrap, pickSlug, pickCats, pinch as pinchTip, squash, earthUpRow, cutHaulmRow, buyKit, buildWild, nearestSlug } from './pests.js';
import { turnHeap, addBrowns, collectLeaves, manureRow, limeRow } from './soil.js';
import { newSandbox } from './sandbox.js';
import { monthOf, seasonOf } from './weather.js';
import { nearestShoot, pullSpan, pullCouch, couchInCell, nearestWeed, pullWeed } from './weeds.js';
import { passWeek } from './week.js';
import { stageIndex, indexOfStage, sowAdvice } from './crops.js';
import * as SV_ from './save.js';
import { CU, BU } from './art.js';
import { SV, zBase, gyBase, toWorld, toScreen, clampSide, zoomSideAt, centreOn, drawSide, forkGrip, plantAt, weedAt, cellAtWorld, clearSprites, PLOT_W } from './sideview.js';
import { PV, clampPlan, fitZoom, zoomPlanAt, screenToCell, drawPlan, invalidatePlan, PU, MARGIN, planToScreen } from './planview.js';
import { POSES, blendPose, copyPose, walkPose, GS } from './gardener.js';
import { fx } from './fx.js';
import * as A from './audio.js';
import { showGate, showBrief, showLost, showTip, perCard, ghCard } from './ui-site.js';
import { slotAt, perIn, plantPerennial, pickPerennial, weedPerennial, mulchPerennial, perPickable } from './perennials.js';
import { plantTomatoes, waterGreenhouse, pickTomatoes, saveTomatoSeed, clearTomatoes } from './greenhouse.js';
import { answer } from './folk.js';
import { tutStep, tutEvent, tutLeft } from './tutorial.js';
import { briefing } from './site.js';
import { startMusic, setMusic, musicMood, musicState } from './music.js';
import { $, updateHud as hud, toast, showCard, closeCard, plantCard, couchCard, weedCard, soilCard, seedCard, rowCard, meter, showWeek, showYear, openPanel, closePanel, kitCard, compostCard, wildCard } from './ui.js';

const cv = $('cv'), ctx = cv.getContext('2d');
V.ctx = ctx;
const prefReduced = matchMedia('(prefers-reduced-motion: reduce)').matches;
const store = (() => { try { return window.localStorage; } catch { return null; } })();

let S = (store && SV_.load(store)) || null;
const hadSave = !!S;
const app = {
  playing: false, mode: 'plan', tool: 'look', sel: null, ver: 1, job: null, t: 0, wind: 0.5,
  settings: { ...SV_.DEFAULT_SETTINGS }, hints: {}, robin: null, worms: [], forks: 0, idle: 0, hudT: 0,
  seed: 'bean', tray: null, armPull: null, kit: 'net', pigeon: null, sandbox: false, own: null,
};
const updateHud = () => hud(S, app.mode, app.tool);
// a loaded save carries the settings, hints and view along with the plot
function unpack(L) {
  if (L.settings) app.settings = L.settings;
  if (L.hints) app.hints = L.hints;
  if (L.view) { app.mode = L.view.mode; SV.row = L.view.row; SV.x = L.view.x * CU; if (L.view.kit && KIT[L.view.kit]) app.kit = L.view.kit; }
  delete L.settings; delete L.hints; delete L.view;
  if (!L.visit) L.visit = { day: 180, dayMax: 180, energy: 100, jobs: 0, x: 4.5 };
  return L;
}
if (S) S = unpack(S);
else S = newGame((Date.now() % 100000) + 1);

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
      base.hB = [((grip.top[0] - G.x) * G.face) / GS, -grip.top[1] / GS];
      base.hF = [((grip.mid[0] - G.x) * G.face) / GS, -grip.mid[1] / GS];
      target = base;
    } else if (J.kind === 'pull') {
      const p = blendPose(POSES.kneel, POSES.pull, J.prog);
      p.hF = [((J.sx * CU - G.x) * G.face) / GS, (J.prog * 60 + 28) / GS]; p.hB = [((J.sx * CU - G.x) * G.face) / GS - 10, (J.prog * 60 + 18) / GS];
      target = p;
    } else if (J.kind === 'hoe') {
      // standing, both hands on the long handle, reaching forward
      const p = blendPose(POSES.stand, POSES.dig, 0.45), hx = ((J.x * CU - G.x) * G.face) / GS;
      p.hF = [clamp(hx * 0.55, 20, 70), 88]; p.hB = [clamp(hx * 0.4, 8, 50), 112];
      target = p;
    } else if (J.kind === 'can') {
      const p = copyPose(POSES.stand); p.hF = [44, J.pouring ? 76 : 66]; p.hB = [10, 92]; p.lean = 0.12;
      target = p;
    } else if (J.kind === 'sow' || J.kind === 'drill') {
      const p = copyPose(POSES.sow);
      const hx = J.kind === 'sow' ? J.hand?.x : J.hand;
      if (hx != null) p.hF = [clamp(((hx * CU - G.x) * G.face) / GS, 20, 95), 36];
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
  SV_.store(store, S, { settings: app.settings, hints: app.hints, view: { mode: app.mode, row: SV.row, x: SV.x / CU, kit: app.kit } }, app.sandbox ? SV_.SANDBOX_KEY : SV_.SAVE_KEY);
}
function applySettings() {
  V.calm = app.settings.calm || prefReduced;
  A.setMuted(app.settings.muted);
  $('calmTog').checked = app.settings.calm; $('soundTog').checked = !app.settings.muted;
  $('musicTog').checked = app.settings.music !== false; $('tipsTog').checked = app.settings.tips !== false;
  setMusic(app.settings.music !== false);
  refreshTip();
}
const changed = () => { app.ver++; invalidatePlan(); };
// toasts that Ada's tutorial says in her own words, while it runs
const TUT_SAYS = new Set(['start', 'side', 'fork', 'sow', 'hoe', 'can', 'harvest', 'lifted', 'week']);
const tutOn = () => app.settings.tips !== false && !app.sandbox && S.tut && tutLeft(S) > 0;
function hint(key, msg, ms = 3800) { if (app.hints[key] || (TUT_SAYS.has(key) && tutOn())) return; app.hints[key] = 1; setTimeout(() => toast(msg, false, ms), 300); }

// ---------- Ada's tutorial: one tip at a time, gone once you have done it ----------
function refreshTip() {
  const on = app.playing && app.settings.tips !== false && !app.sandbox && S.tut && !document.querySelector('.screen.show');
  showTip(on ? tutStep(S) : null, { skip: (id) => { S.tut.done[id] = 1; refreshTip(); save(); } });
}
function tut(ev) { if (S.tut && tutEvent(S, ev)) { refreshTip(); A.sfx.pluck(); } }

// ---------- modes ----------
function setMode(mode) {
  app.mode = mode;
  document.body.classList.toggle('side', mode === 'side');
  closeCard(); meter(false);
  if (mode === 'side') {
    rowCard(S, null);
    makeWorms(); closePanel();
    hint('side', 'Pick a tool on the left. Fork the turf over before you sow.');
  } else {
    rowCard(S, app.sel, rowH);
    if (app.job) cancelJob();
  }
  setTool(mode === 'side' ? app.tool : 'look', true);
  updateHud();
}
function goSide() {
  if (!app.sel) { const b = bedAt(Math.floor(SV.x / CU), SV.row) || BEDS[0]; app.sel = { bed: b, y: SV.row }; }
  SV.row = app.sel.y;
  SV.z = Math.max(SV.z, zBase()); SV.gy = gyBase();
  centreOn(((app.sel.bed.x0 + app.sel.bed.x1 + 1) / 2) * CU);
  comeOver(SV.x); G.tx = app.sel.bed.x0 * CU - 30;
  A.sfx.open();
  setMode('side');
  tut('goSide');
}
function selectRow(x, y) {
  const b = bedAt(x, y);
  if (!b) { app.sel = null; rowCard(S, null); return false; }
  closePanel();
  app.sel = { bed: b, y }; SV.row = y;
  rowCard(S, app.sel, rowH);
  return true;
}
function setTool(t, quiet) {
  app.tool = t;
  document.querySelectorAll('#rail [data-tool]').forEach((b) => b.classList.toggle('on', b.dataset.tool === t));
  updateHud();
  if (quiet) return;
  closeCard(); closePanel();
  if (t !== 'sow') app.tray = null;
  if (t === 'fork') hint('fork', 'Fork: drag down to push it in, then drag up to lever the soil over.');
  if (t === 'sow') {
    if (app.tray) { toast('Tap along a dug row to plant them out, one at a time.', false, 3600); return; }
    seedCard(S, app.seed, seedH, app.sel?.bed); hint('sow', 'Drag along a dug row to draw a drill, then drag along it again to drop the seed.', 4200);
  }
  if (t === 'pull') hint('pull', 'Hold a weed or a seedling and drag up slowly. Too fast and a root snaps.');
  if (t === 'hoe') hint('hoe', 'Drag along the row just under the surface. Higher skims over; lower cuts the crop.', 4200);
  if (t === 'can') hint('can', 'Hold to pour, and drag along the row. An empty can refills from the butt.', 3800);
  if (t === 'kit') { kitCard(S, app.kit, kitH); hint('kit', 'Nets and fleece: drag along the row. Collars: tap a plant. Traps: tap the soil.', 4200); }
  if (t === 'harvest') hint('harvest', 'Tap a plant to pick or cut it. Hold a root and pull up slowly. Potatoes: push the fork in beside the plant, then lever up.', 5200);
  if (t === 'pick') hint('pick', 'Tap a slug to pick it off, or a plant to pick caterpillars, pinch a bean or squash blackfly.', 4200);
}
const kitH = {
  pick: (k) => { app.kit = k; A.sfx.tap(); kitCard(S, k, kitH); },
  buy: (k) => { const r = buyKit(S, k); if (r.ok) { A.sfx.coin(); save(); updateHud(); kitCard(S, k, kitH); } else { A.sfx.no(); toast('Not enough money.', true); } },
};
// the seed card's buttons, the row card's quick jobs and the panel's
const seedH = {
  pick: (c) => { app.seed = c; app.tray = null; A.sfx.tap(); seedCard(S, c, seedH, app.sel?.bed); },
  tray: (c) => {
    if (!canWork()) return;
    const r = sowTray(S, c);
    if (!r.ok) { A.sfx.no(); toast(r.why === 'full' ? 'Both trays in the shed are full.' : r.why === 'none' ? 'No seed left: buy a packet.' : 'Sow this one straight in the bed.', true); return; }
    A.sfx.seed(); toast(`A tray of ${r.tray.n} ${CROPS[c].name.toLowerCase()} in the shed. Find it in the Seed tin.`, false, 3400);
    changed(); afterJob(); seedCard(S, c, seedH, app.sel?.bed);
  },
};
const panelH = {
  buy: (c) => { const r = buySeed(S, c); if (r.ok) { A.sfx.coin(); tut('buy'); const k = VARIETIES[c] || CROPS[c]; toast(`A packet of ${VARIETIES[c] ? `${k.variety} ${CROPS[k.crop].name.toLowerCase()}` : k.name.toLowerCase()}: ${k.packet} ${seedCrop(c) === 'potato' ? 'seed potatoes' : 'seeds'}.`); save(); updateHud(); } else { A.sfx.no(); toast('Not enough money.', true); } },
  kit: (k) => { const r = buyKit(S, k); if (r.ok) { A.sfx.coin(); toast(k === 'manure' ? 'A load of horse manure on the heap. Let it rot before it goes on.' : `${KIT[k].name}: ${KIT[k].pack > 1 ? `${KIT[k].pack} more` : 'one more'} in the shed.`); save(); updateHud(); } else { A.sfx.no(); toast('Not enough money.', true); } },
  heap: (q) => heapJob(q),
  wild: (id) => { closePanel(); wildCard(S, id, wildH); },
  sow: (c) => { app.seed = c; app.tray = null; closePanel(); if (app.mode === 'side') setTool('sow'); else { app.tool = 'sow'; toast(app.sel ? 'Now Side view, and sow along the row.' : 'Tap a bed to pick a row, then Side view.'); } },
  kitchen: (q, p) => kitchenJob(q, p),
  build: (id) => buildIt(id),
  plantOut: (id) => {
    const t = S.trays.find((q) => q.id === id); if (!t) return;
    app.seed = t.crop; closePanel();
    if (app.mode === 'side') { setTool('sow', true); app.tray = id; closeCard(); toast('Tap along a dug row to plant them out, one at a time.', false, 3600); }
    else { app.tool = 'sow'; app.tray = id; toast(app.sel ? 'Now Side view, and tap to plant them out.' : 'Tap a bed to pick a row, then Side view.'); }
  },
};
// the Kitchen tab's buttons
function kitchenJob(q, p) {
  let r;
  if (q === 'put') { r = putOut(S, p); if (r.ok) { A.sfx.basket(); toast(`${qty(p, r.n)} on the swap table at the gate. Plot-holders pay into the honesty box.`, false, 3400); } }
  else if (q === 'back') { r = takeBack(S, p); if (r.ok) A.sfx.tap(); }
  else if (q === 'store') {
    if (!canWork()) return;
    r = toStore(S, p);
    if (r.ok) { A.sfx.cover(); const K = PRODUCE[p]; toast(`${qty(p, r.n)} into the store${K.cure ? `: ${K.cure} weeks curing first` : ''}.`, false, 3200); }
    else { A.sfx.no(); toast(r.why === 'full' ? 'The store is full. A lean-to on the shed would give room.' : r.why === 'keep' ? 'That does not keep: eat it or swap it.' : 'Nothing sound to store.', true); return; }
  } else if (q === 'sort') {
    if (!canWork()) return;
    r = sortStore(S);
    if (r.ok) { A.sfx.squish(); toast(`Sorted the sacks: ${r.n.toFixed(1)} rotten thrown out before it spread.`); }
  }
  if (r && !r.ok && q !== 'store') { A.sfx.no(); return; }
  tut('kitchen');
  changed(); afterJob();
}
function buildIt(id, bedId) {
  const r = build(S, id, bedId);
  if (!r.ok) { A.sfx.no(); toast(r.why === 'coins' ? 'Not enough money.' : r.why === 'tired' ? 'Not enough day left for that: come back fresh.' : 'Already built.', true); return false; }
  A.sfx.plant();
  toast(id === 'butt2' ? 'A second butt beside the first, joined at the top: 400 litres now.' : id === 'leanto' ? 'A lean-to on the shed: room in the store, and more rain into the butts.' : id === 'frame' ? 'A cold frame by the shed: a third tray, and seedlings go out hardened off.' : id === 'greenhouse' ? 'A greenhouse at the far end: tomatoes in the border from late April, and a warm shelf for one more tray.' : 'Boards round the bed: it drains and warms sooner.', false, 4000);
  changed(); afterJob();
  return true;
}
function openTab(tab) { A.initAudio(); A.sfx.tap(); closeCard(); if ($('panel').classList.contains('show') && $('panel').dataset.tab === tab) closePanel(); else openPanel(S, tab, panelH); }
const rowH = { side: () => goSide(), quick: (q) => quickJob(q) };
const wildH = { build: (id) => buildCorner(id) };
const heapH = { heap: (q) => heapJob(q) };
function heapJob(q) {
  if (!canWork()) return;
  let r;
  if (q === 'turn') {
    r = turnHeap(S);
    if (!r.ok) { A.sfx.no(); toast(r.why === 'fresh' ? 'It was turned lately: give it a couple of weeks.' : 'Bay 1 needs a couple of barrows in it first.', true); return; }
    A.sfx.lever(); toast(r.moved ? `Forked ${r.moved.toFixed(1)} barrows into bay 2 to rot.` : 'Turned: air in, and it heats up again.', false, 3200);
  } else if (q === 'straw') {
    r = addBrowns(S);
    if (!r.ok) { A.sfx.no(); toast('No straw left: buy a bale in the Shed.', true); return; }
    A.sfx.cover(); toast('A barrow of straw on bay 1: browns to balance the greens.');
  } else if (q === 'leaves') {
    r = collectLeaves(S);
    if (!r.ok) { A.sfx.no(); toast(r.why === 'done' ? 'You have raked up all there is today.' : 'The leaves fall in autumn.', true); return; }
    A.sfx.cover(); toast(`${r.n} barrows of autumn leaves on bay 1. Free browns.`);
  }
  afterJob();
}
function buildCorner(id) {
  const r = buildWild(S, id);
  if (!r.ok) { A.sfx.no(); toast(r.why === 'coins' ? 'Not enough money.' : r.why === 'tired' ? 'Not enough day left for that: come back fresh.' : r.why === 'season' ? 'Wildflower seed goes in from March to June.' : 'Already made.', true); return; }
  A.sfx.plant(); fx.word((WILD[id].x0 + 1) * CU, -90, 'Made!', P.cream);
  toast(id === 'pond' ? 'A pond. Frogs find it in spring, and frogs eat slugs.' : id === 'logs' ? 'A log pile in the corner. A hedgehog may move in.' : 'A strip of wildflowers. Hoverflies come for it, and their young eat blackfly.', false, 4200);
  changed(); afterJob(); wildCard(S, id, wildH);
}
// the plant card's buttons
const plantH = { act: (q, p) => plantJob(q, p) };
function plantJob(q, p) {
  if (!canWork()) return;
  const b = bedAt(Math.floor(p.x), p.y);
  if (q === 'harvest' || q === 'seed') { harvestHand(p); if (S.plants.includes(p)) plantCard(S, p, plantH); else closeCard(); return; }
  if (q === 'cats') { const r = pickCats(S, p); if (r.ok) { A.sfx.pluck(); fx.word(p.x * CU, -120, `${r.n} picked off`, P.cream); } }
  else if (q === 'pinch') { const r = pinchTip(S, p); if (r.ok) { A.sfx.pluck(); toast(r.had ? 'Pinched out: the blackfly lose their soft tip.' : 'Pinched out: the pods fill and blackfly find less to eat.'); } }
  else if (q === 'earth' && b) { const n = earthUpRow(S, b, p.y); A.sfx.cover(); toast(n ? `Earthed up ${n} potato${n > 1 ? 'es' : ''}: the tubers are safe from spores and light.` : 'Nothing to earth up.'); }
  else if (q === 'haulm' && b) { const n = cutHaulmRow(S, b, p.y); A.sfx.slice(); toast(n ? 'Haulm cut. Leave the tubers two weeks for the skins to set, then lift.' : 'Nothing to cut.'); }
  else if (q === 'collar') { const r = collar(S, p); if (!r.ok) { A.sfx.no(); toast(r.why === 'none' ? 'No collars left: buy some in the Shed.' : 'It already has one.', true); return; } A.sfx.plant(); }
  else if (q === 'support' && b) { const n = supportRow(S, b, p.y); if (!n) { A.sfx.no(); toast(`No ${CROPS[p.crop].support === 'poles' ? 'poles' : 'pea sticks'} in the shed: buy some.`, true); return; } A.sfx.plant(); toast(`${n} given ${CROPS[p.crop].support === 'poles' ? 'a pole' : 'sticks'} to climb.`); }
  changed(); afterJob();
  if (S.plants.includes(p)) plantCard(S, p, plantH); else closeCard();
}
function quickJob(q) {
  const sel = app.sel; if (!sel || !canWork()) return;
  const b = sel.bed, y = sel.y;
  if (q === 'pick') {
    const r = pickRow(S, b, y);
    if (!r.plants) { A.sfx.no(); toast('Nothing ready to pick on this row.'); return; }
    A.sfx.basket(); toast(`Picked ${r.plants} plant${r.plants > 1 ? 's' : ''}: ${Object.entries(r.got).map(([k, n]) => qty(k, n)).join(', ')}. In the basket.`, false, 3600);
  } else if (q === 'raise') {
    if (!buildIt('raised', b.id)) return;
    rowCard(S, app.sel, rowH); return;
  } else if (q === 'water') {
    const r = waterRow(S, b, y);
    if (!r.litres) toast('The row is moist enough already.');
    else { A.sfx.pour(); toast(`${r.litres} L on the row${r.fills ? `, ${r.fills} can${r.fills > 1 ? 's' : ''}` : ''}${r.trough ? ' (the butt ran dry: from the trough)' : ''}.`, false, 3200); }
  } else if (q === 'hoe') {
    const r = hoeRange(S, y, b.x0, b.x1 + 1, 0.4);
    A.sfx.slice();
    toast(r.len ? hoeWords(r) : 'Nothing to hoe: dig it first.', r.cut.length > 0, 3200);
  } else if (q === 'mulch') {
    const r = mulchRow(S, b, y);
    if (!r.ok) { A.sfx.no(); toast(r.why === 'none' ? 'No mulch left: the compost heap makes more.' : r.why === 'seed' ? 'Wait for the seed to come up: mulch smothers it.' : 'Dig it first.', true); }
    else { A.sfx.cover(); toast(`Mulched${r.smothered ? `: ${r.smothered} weed seedling${r.smothered > 1 ? 's' : ''} smothered` : ''}. It keeps the soil moist.`, false, 3200); }
  } else if (q === 'earth') {
    const n = earthUpRow(S, b, y); A.sfx.cover(); toast(n ? `Earthed up ${n} potato${n > 1 ? 'es' : ''}.` : 'Nothing to earth up.');
  } else if (q === 'manure') {
    const r = manureRow(S, b, y);
    if (!r.ok) { A.sfx.no(); toast(r.why === 'crop' ? 'Manure goes on an empty row.' : r.why === 'none' ? 'The manure heap is empty: buy a load in the Shed.' : 'Dig it first.', true); return; }
    A.sfx.cover(); toast(r.fresh ? 'Fresh manure dug in: it feeds, but roots sown in it fork. Better rotted.' : 'Well-rotted manure dug in: food and crumb for the next crop.', r.fresh, 3600);
  } else if (q === 'lime') {
    const r = limeRow(S, b, y);
    if (!r.ok) { A.sfx.no(); toast('No lime left: buy a bag in the Shed.', true); return; }
    A.sfx.cover(); toast('Limed: clubroot spores struggle in it for two years. Not before potatoes: it brings scab.', false, 3800);
  } else if (q === 'net' || q === 'fleece') {
    const r = putCover(S, b, y, q);
    if (!r.ok) { A.sfx.no(); toast(r.why === 'none' ? `No ${q === 'net' ? 'nets' : 'fleece'} left in the shed.` : 'It is already covered.', true); return; }
    A.sfx.cover(); toast(coverWords(q));
  } else if (q === 'uncover') {
    const cv_ = coverAt(S, b.id, y); if (cv_) { takeCover(S, cv_); A.sfx.cover(); toast(`${cv_.kind === 'net' ? 'Net' : 'Fleece'} back in the shed.`); }
  }
  changed(); afterJob(); rowCard(S, app.sel, rowH);
}
const coverWords = (k) => (k === 'net' ? 'Netted: pigeons and cabbage whites stay off. Slugs still get under.' : 'Fleece laid: a couple of degrees against frost, and carrot fly cannot find the row.');
function hoeWords(r) {
  const bits = [];
  if (r.killed) bits.push(`${r.killed} weed${r.killed > 1 ? 's' : ''} sliced`);
  if (r.couch) bits.push(`${r.couch} couch shoot${r.couch > 1 ? 's' : ''} cut (the roots live on)`);
  if (r.topped) bits.push(`${r.topped} perennial top${r.topped > 1 ? 's' : ''} cut: they will shoot again`);
  if (r.rerooted) bits.push(`${r.rerooted} re-rooted in the wet soil`);
  if (r.cut.length) bits.push(`and ${r.cut.length} crop seedling${r.cut.length > 1 ? 's' : ''} cut too!`);
  return bits.length ? `Hoed: ${bits.join(', ')}.` : 'Hoed: nothing much up yet.';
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
function standX(x, face, gap) { return x - face * gap * GS; }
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
  if (J.lift) { finishLift(J); return; }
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
  tut('fork');
  changed(); afterJob();
}
function endFork(J) {
  if (J.lift && J.phase === 'lever' && J.lever > 0.45) { finishLift(J); return; }
  if (J.phase === 'lever' && J.lever > 0.45) { finishFork(J); return; }
  cancelJob(J.depth < 0.7 ? 'Push the fork in further: drag down.' : 'Now drag up to lever the soil over.');
}

function startSow(w) {
  const x = w.x / CU, y = SV.row, cx = Math.floor(x), b = bedAt(cx, y);
  if (!b) { toast('Sow in a bed.'); A.sfx.no(); return; }
  if (app.tray) { plantOneOut(x, y); return; }
  if ((S.inv[app.seed] || 0) <= 0) { toast(`No ${CROPS[seedCrop(app.seed)].name.toLowerCase()} seed left. Buy a packet in the Seed tin.`, true); return; }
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
  const k = CROPS[seedCrop(app.seed)], d = J.drill, a = Math.min(J.last, x), b = Math.max(J.last, x);
  for (let p = d.x0 + k.gap / 2; p <= d.x1; p += k.gap) {
    if (p < a - 0.05 || p > b + 0.05) continue;
    const r = sowSeed(S, app.seed, p, SV.row);
    if (r.ok) { J.n++; A.sfx.seed(); fx.seed(p * CU, -40, k.depth * BU); }
    else if (r.why === 'none') { toast('That was the last seed.', true); break; }
  }
  J.last = x;
}
function endSow(J) {
  app.job = null;
  if (J.kind === 'drill') {
    const r = drawDrill(S, SV.row, J.a, J.b, seedCrop(app.seed));
    if (!r.ok) { toast(r.why === 'short' ? 'Draw a longer drill: drag along the row.' : r.why === 'undug' ? 'Part of that row is not dug yet.' : 'Keep the drill inside one bed.'); return; }
    A.sfx.scrape(); fx.dust(((J.a + J.b) / 2) * CU, -4);
    toast('Now drag along the drill to drop the seed.');
    changed(); afterJob(); return;
  }
  if (J.n) {
    A.sfx.cover(); fx.puff(J.hand.x * CU, -2, 6);
    fx.word(J.hand.x * CU, -80, `${J.n} sown`, P.cream);
    const adv = sowAdvice(seedCrop(app.seed), S.week, S.soilT, false);
    if (adv.tone !== 'good') toast(adv.text, adv.tone === 'bad', 3600);
    tut('sow');
    changed(); afterJob();
    if (app.tool === 'sow' && $('card').dataset.kind === 'seed') seedCard(S, app.seed, seedH, app.sel?.bed);
  }
}

function plantOneOut(x, y) {
  const t = S.trays.find((q) => q.id === app.tray);
  if (!t) { app.tray = null; toast('That tray is empty.'); return; }
  const r = plantOut(S, t, x, y);
  if (!r.ok) { A.sfx.no(); toast(r.why === 'undug' ? 'Dig it first: fork the soil over.' : r.why === 'close' ? `Too close: give each ${Math.round(CROPS[t.crop].spacing * 50)} cm.` : r.why === 'small' ? 'Not big enough to go out yet.' : 'Plant it in a bed.'); return; }
  comeOver(x * CU); G.tx = standX(x * CU, G.x <= x * CU ? 1 : -1, 50);
  A.sfx.plant(); fx.puff(x * CU, -4, 8);
  const left = S.trays.includes(t) ? t.n : 0;
  fx.word(x * CU, -90, left ? `${left} left` : 'Tray done!', P.cream);
  if (!left) app.tray = null;
  if (CROPS[t.crop].tender && S.week < 22) toast('Tender: a frost will kill it. Late May is safer.', true, 3400);
  else hint('plantOut', 'Water them in: a moved plant sulks a week before it grows on.');
  changed(); afterJob();
}

// ---------- the harvest by hand ----------
// A tap: pick pods, leaves or a courgette, cut a head, or save seed.
function harvestHand(p, o = {}) {
  if (!canWork()) return null;
  const r = harvestPlant(S, p, o);
  if (!r.ok) {
    A.sfx.no();
    toast({ early: 'Not ready yet.', picked: 'Already picked today: more next week.', over: 'Gone over: nothing worth picking.', seedling: 'Gone over: leave it two more weeks and save its seed.', far: 'Too far from the plant: the fork missed them all.' }[r.why] || 'Nothing to take.', true);
    return r;
  }
  const x = p.x * CU;
  comeOver(x); G.tx = standX(x, G.x <= x ? 1 : -1, 40);
  tut('harvest');
  if (r.how === 'seed') { A.sfx.seed(); fx.word(x, -130, `${r.n} seeds saved`, P.cream); toast(`Seed saved: ${r.n} ${r.variety} in the seed tin. Your own variety, used to this soil.`, false, 4200); }
  else {
    A.sfx.basket(); fx.puff(x, -40, 6, PRODUCE[r.prod].col);
    fx.word(x, -130 - (app.t * 37 % 3) * 16, `+${r.prod === "courgette" || r.prod === "marrow" ? qty(r.prod, r.n) : amount(r.prod, r.n)}`, P.cream);
    if (r.marrow) setTimeout(() => fx.word(x, -170, '+a marrow', P.cream), 250);
    if (r.snapped) { A.sfx.snap(); toast('Too fast: the root snapped and the tip stayed in. It will not keep. Fork alongside first.', true, 3600); }
    else if (r.speared > 0.05) toast('The fork speared some: those will not keep. Go in further from the plant.', true, 3600);
    else if (r.missed > 0.15) toast('Some were left in the ground: too far from the plant. They may come up again next spring.', true, 3600);
    else if (r.how === 'pick' && HARVEST[p.crop].hold) hint('pickMore', 'Keep picking every week and it keeps cropping. Left, it sets seed and stops.', 4200);
    if (r.young) hint('young', 'Picked young: less of it, but the sweetest.', 3200);
    hint('basket', 'It goes in the basket. Going home takes it to the kitchen: see the Kitchen tab.', 4200);
  }
  changed(); afterJob(); clearSprites();
  return r;
}
// the nearest ripe plant to a finger on this row
function ripeAt(x) {
  const reach = Math.max(0.45, 40 / SV.z / CU);
  let best = null, bd = reach;
  for (const p of S.plants) if (p.y === SV.row && !p.dead) { const d = Math.abs(p.x - x); if (d < bd && harvestable(S, p).ok) { bd = d; best = p; } }
  return best;
}
// potatoes: the fork goes in where the finger is; the plant nearest is lifted
function startLift(p, w, sy) {
  if (!canWork()) return;
  const x = w.x / CU;
  comeOver(x * CU);
  const face = G.x <= x * CU ? 1 : -1;
  app.job = { kind: 'fork', lift: p, x, face, gx: standX(x * CU, face, 64), depth: 0, lever: 0, phase: 'push', sy0: sy, ly0: 0, maxY: sy, turf: false, crunch: 0 };
  walkTo(S, x);
}
function finishLift(J) {
  app.job = null;
  if (!S.plants.includes(J.lift)) return;
  if (J.depth < 0.6) { toast('Push the fork right in first, or it only scratches the top.', true); return; }
  A.sfx.lever(); fx.puff(J.x * CU, -6, 16, P.soil);
  harvestHand(J.lift, { dx: Math.abs(J.x - J.lift.x) });
}
// a pull: couch (k, sx), another weed (w) or a crop plant (p, thinning)
function startPull(tg, sy) {
  if (!canWork()) return;
  const x = tg.x;
  if (tg.p && !tg.harvest) {
    const si = stageIndex(tg.p), prime = !(tg.p.stage === 'over' || tg.p.bolt) && si > indexOfStage(tg.p.crop, 'young');
    if (prime && app.armPull !== tg.p.id) { app.armPull = tg.p.id; A.sfx.no(); toast(`That ${CROPS[tg.p.crop].name.toLowerCase()} is doing well. Pull again to pull it anyway.`, true, 3200); return; }
  }
  app.armPull = null;
  comeOver(x * CU);
  const face = G.x <= x * CU ? 1 : -1;
  const target = tg.harvest ? 'harvest' : tg.k ? 'couch' : tg.w ? 'weed' : 'crop';
  const cell = S.cells[SV.row * GRID.W + Math.floor(x)];
  const span = tg.k ? pullSpan(S, tg.k, x) : { loose: cell.loose > 0 };
  // only roots that can snap need a steady pull: couch, dandelion, bindweed
  const steady = target === 'couch' || (tg.w && !WEEDS[tg.w.kind].annual) || (tg.harvest && !!HARVEST[tg.p.crop].steady);
  app.job = { kind: 'pull', target, k: tg.k, obj: tg.w || tg.p || null, steady, sx: x, span, face, gx: standX(x * CU, face, 46), prog: 0, tension: 0, over: 0, sy0: sy, lastY: sy, lastT: performance.now(), v: 0, wob: 0, snapT: 0 };
  walkTo(S, x);
  if (steady) { meter(true, 0, 0); A.pullCreak(true, 0); }
}
// the nearest thing a finger at x can pull on this row
function pullTarget(x, wy) {
  const reach = Math.max(0.3, 30 / SV.z / CU);
  const cands = [];
  const sh = nearestShoot(S, x, SV.row, reach); if (sh) cands.push({ k: sh.k, x: sh.x, d: Math.abs(sh.x - x) });
  const w = nearestWeed(S, x, SV.row, reach); if (w) cands.push({ w, x: w.x, d: Math.abs(w.x - x) - 0.02 });
  let bp = null, bd = reach;
  for (const p of S.plants) if (p.y === SV.row && stageIndex(p) >= 2) { const d = Math.abs(p.x - x); if (d < bd) { bd = d; bp = p; } }
  if (bp) cands.push({ p: bp, x: bp.x, d: bd + (wy > -40 ? 0.04 : -0.04) });
  cands.sort((a, b) => a.d - b.d);
  return cands[0] || null;
}
const pullLimit = (J) => (J.span.loose ? 520 : 330) * V.s;
function movePull(J, sy, now) {
  const dt = Math.max(0.008, (now - J.lastT) / 1000);
  const v = (J.lastY - sy) / dt;
  J.v = lerp(J.v, Math.max(0, v), 0.35);
  J.lastY = sy; J.lastT = now;
  J.tension = clamp(J.v / pullLimit(J), 0, 1.4);
  const need = (J.steady ? 120 : 60) * V.s * (J.span.loose ? 0.85 : 1);
  J.prog = clamp((J.sy0 - sy) / need, 0, 1);
  // a yank snaps it at once
  if (J.steady && J.tension >= 1.35 && J.prog > 0.1) { finishPull(J, Math.max(0.15, J.prog * 0.8)); return; }
  if (J.prog >= 1) finishPull(J, J.tension > 1 ? 0.6 : 1);
}
function pullTick(J, dt) {
  J.v *= Math.exp(-dt * 6);
  if (!J.steady) return;
  J.tension = clamp(J.v / pullLimit(J), 0, 1.4);
  J.wob = Math.sin(app.t * 30) * J.tension * 0.6;
  if (J.tension > 1) { J.over += dt; if (J.over > 0.08) { finishPull(J, Math.max(0.15, J.prog)); return; } }
  else J.over = Math.max(0, J.over - dt);
  meter(true, J.prog, J.tension);
  A.pullCreak(true, J.tension);
}
function finishPull(J, q) {
  if (J.target !== 'couch') { finishPullOther(J, q); return; }
  const r = pullCouch(S, J.k, J.sx, q);
  app.job = null; meter(false); A.pullCreak(false);
  spend(S, { day: JOBS.pull.day + (r.cm / 10) * JOBS.pullPer10cm.day, energy: JOBS.pull.energy + (r.cm / 10) * JOBS.pullPer10cm.energy });
  fx.root(J.sx * CU, -60, Math.min(80, r.len * CU * 0.5)); fx.puff(J.sx * CU, -4, 8);
  if (r.whole) { A.sfx.pop(); fx.word(J.sx * CU, -110, 'Whole root!', '#bfe39a'); toast(`Out whole: ${r.cm} cm of couch root.`); }
  else if (q < 1) { A.sfx.snap(); fx.word(J.sx * CU, -110, 'Snapped!', '#ffb4a0'); toast('Too fast: it snapped, and the bit left in will regrow.', true, 3200); }
  else { A.sfx.pop(); A.sfx.snap(); fx.word(J.sx * CU, -110, `${r.cm} cm`, P.cream); toast(`${r.cm} cm came up; the rest snapped off in the firm soil. Fork it loose first.`, false, 3600); }
  tut('couch');
  changed(); afterJob();
}
function finishPullOther(J, q) {
  app.job = null; meter(false); A.pullCreak(false);
  const x = J.sx * CU;
  if (J.target === 'harvest') { harvestHand(J.obj, { q }); return; }
  if (J.target === 'crop') {
    const r = pullCrop(S, J.obj);
    A.sfx.pop(); fx.puff(x, -4, 6);
    fx.word(x, -100, r.kind === 'thinned' ? 'Thinned' : r.kind === 'cleared' ? 'Cleared' : 'Pulled', P.cream);
    if (r.kind === 'thinned') hint('thin', 'Thinning gives the ones left room to grow.');
    if (J.obj.crop === 'carrot' && r.kind === 'thinned') hint('scent', 'Bruised carrot leaves smell: carrot fly follows the scent.', 3600);
  } else {
    const w = J.obj, K = WEEDS[w.kind], r = pullWeed(S, w, q);
    spend(S, K.annual ? JOBS.pullAnnual : { day: JOBS.pull.day + (r.cm / 10) * JOBS.pullPer10cm.day, energy: JOBS.pull.energy + (r.cm / 10) * JOBS.pullPer10cm.energy });
    fx.puff(x, -4, 6);
    if (r.popped) { A.sfx.snap(); fx.word(x, -100, 'Pop!', '#ffb4a0'); toast('The ripe pods flung their seed. Pull them before they ripen.', true, 3200); }
    else if (K.annual) { A.sfx.pop(); fx.word(x, -100, 'Out!', '#bfe39a'); }
    else if (r.gone) { A.sfx.pop(); fx.root(x, -50, 30); fx.word(x, -100, r.whole ? 'Whole root!' : 'Gone!', '#bfe39a'); toast(w.kind === 'bindweed' ? 'The bindweed has given up at last.' : `Out whole: ${r.cm} cm of tap root.`); }
    else { A.sfx.snap(); fx.root(x, -50, 20); fx.word(x, -100, 'Snapped!', '#ffb4a0'); toast(w.kind === 'bindweed' ? `${r.cm} cm came up. It snaps and comes back, weaker each time.` : `${r.cm} cm came up; the rest of the tap root will regrow. Fork it loose first.`, true, 3600); }
  }
  changed(); afterJob();
}

// ---------- the hoe: drag along the row; the finger's height is the depth ----------
const hoeDepth = (wy) => clamp((wy + 15) / 90, 0, 1);
function startHoe(w) {
  const x = w.x / CU, y = SV.row, cx = Math.floor(x);
  if (!bedAt(cx, y)) { toast('Hoe along a bed.'); A.sfx.no(); return; }
  if (S.cells[y * GRID.W + cx].state === 'turf') { toast('The hoe bounces off turf: dig it first.'); A.sfx.no(); return; }
  if (!canWork()) return;
  comeOver(x * CU);
  const face = G.x <= x * CU ? 1 : -1;
  app.job = { kind: 'hoe', a: x, b: x, x, last: x, depth: hoeDepth(w.y), face, gx: standX(x * CU, face, 110), sum: { killed: 0, couch: 0, topped: 0, rerooted: 0, cut: [], missed: 0, len: 0, turf: 0 }, scr: x };
  walkTo(S, x);
}
function moveHoe(J, w) {
  const b = bedAt(Math.floor(J.a), SV.row);
  const x = clamp(w.x / CU, b.x0 + 0.02, b.x1 + 0.98);
  J.depth = lerp(J.depth, hoeDepth(w.y), 0.5);
  if (Math.abs(x - J.last) < 0.05) return;
  const r = hoeRange(S, SV.row, Math.min(J.last, x), Math.max(J.last, x), J.depth);
  for (const k of ['killed', 'couch', 'topped', 'rerooted', 'missed', 'len', 'turf']) J.sum[k] += r[k];
  J.sum.cut.push(...r.cut);
  if (r.killed || r.couch || r.topped) { A.sfx.slice(); fx.puff(x * CU, -4, 4, P.couch); }
  if (r.cut.length) { A.sfx.chop(); fx.word(x * CU, -90, 'Too deep!', '#ffb4a0'); }
  if (Math.abs(x - J.scr) > 0.25) { J.scr = x; A.sfx.scrape(); }
  J.x = x; J.b = x; J.last = x;
  J.gx = standX(x * CU, J.face, 110);
  if (visitOver(S)) endHoe(J);
}
function endHoe(J) {
  app.job = null;
  const r = J.sum;
  if (r.len < 0.1) { toast('Drag along the row with the hoe.'); return; }
  if (r.missed && !r.killed && !r.couch) toast('Too shallow: the blade skimmed over the weeds. Drag a little lower.', true, 3400);
  else toast(hoeWords(r), r.cut.length > 0, 3400);
  if (r.cut.length) hint('hoeDeep', 'Keep the blade just under the surface: deeper cuts the crop and onion roots.');
  if (r.killed) tut('hoe');
  changed(); afterJob();
}

// ---------- the can: hold to pour where the finger is ----------
function startCan(w) {
  const x = w.x / CU, y = SV.row, cell = S.cells[y * GRID.W + Math.floor(x)];
  if (!cell || cell.kind !== 'bed') { toast('Water the beds.'); A.sfx.no(); return; }
  if (!canWork()) return;
  comeOver(x * CU);
  const face = G.x <= x * CU ? 1 : -1;
  if (S.can < 0.2) {
    const from = fillCan(S);
    A.sfx.fill();
    toast(from === 'butt' ? 'Filled the can from the butt.' : 'The butt is empty: a long walk to the trough.', from !== 'butt', 2600);
    updateHud();
  }
  app.job = { kind: 'can', x, face, gx: standX(x * CU, face, 70), pouring: true, litres: 0, wet: 0, t: 0 };
  walkTo(S, x);
}
function canTick(J, dt) {
  if (!J.pouring || Math.abs(G.x - G.tx) > 6) return;
  J.t += dt;
  const before = S.cells[SV.row * GRID.W + Math.floor(J.x)].moist;
  const l = pour(S, J.x, SV.row, 2.5 * dt);
  J.litres += l;
  if (before >= WATER.cap) J.wet += l;
  if (J.t > 0.2) { J.t = 0; A.sfx.pour(); }
  if (S.can < 0.05) { J.pouring = false; toast('The can is empty: lift your finger, then hold again to refill.', false, 3000); }
  if (visitOver(S)) endCan(J);
}
function endCan(J) {
  app.job = null;
  if (J.litres > 0.5) { tut('pour'); toast(`${Math.round(J.litres)} L poured${J.wet > J.litres * 0.4 ? ': a lot ran off already-wet soil' : ''}. ${Math.round(S.can)} L left in the can.`); changed(); afterJob(); }
}

function endPull(J) {
  if (J.prog > 0.95) { finishPull(J, 1); return; }
  cancelJob('Keep hold and pull up slowly, all the way.');
}

function afterJob() {
  save(); updateHud();
  if (visitOver(S)) setTimeout(() => toast(S.visit.day <= 0 ? 'The light is going. Time to go home.' : 'That is enough for today. Go home and rest.', false, 3600), 700);
}

// ---------- a pigeon after the brassicas ----------
// In the hungry months a wood pigeon drops onto an unnetted row of brassicas
// and pecks until shooed (a tap) or the gardener comes close.
function pigeonStep(dt) {
  const P_ = app.pigeon;
  if (!P_) {
    if (app.mode !== 'side' || app.job || Math.random() > dt * 0.04) return;
    if (Math.random() > PESTS.pigeon.months[monthOf(S.week)]) return;
    const ps = S.plants.filter((p) => p.y === SV.row && CROPS[p.crop].family === 'Brassicas' && stageIndex(p) >= 2 && !p.dead);
    if (!ps.length) return;
    const p = ps[Math.floor(Math.random() * ps.length)], b = bedAt(Math.floor(p.x), p.y);
    if (!b || coverAt(S, b.id, p.y) || Math.abs(p.x * CU - G.x) < 260) return;
    const face = Math.random() < 0.5 ? 1 : -1;
    app.pigeon = { x: p.x * CU - face * 600, h: 420, y: SV.row, face, tx: p.x * CU + face * 20, p, state: 'in', t: 0, peck: 0 };
    A.sfx.flap();
    return;
  }
  P_.t += dt;
  if (P_.y !== SV.row || app.mode !== 'side') { app.pigeon = null; return; }
  if (P_.state === 'in') {
    P_.x += (P_.tx - P_.x) * Math.min(1, dt * 2.2); P_.h += (0 - P_.h) * Math.min(1, dt * 2.6);
    if (P_.h < 4) { P_.h = 0; P_.state = 'peck'; P_.t = 0; hint('pigeon', 'A pigeon on the brassicas! Tap it to shoo it, and net the row.'); }
  } else if (P_.state === 'peck') {
    P_.peck = V.calm ? 0 : Math.max(0, Math.sin(P_.t * 7));
    if (S.plants.includes(P_.p) && P_.t > 1.5 && Math.floor(P_.t / 1.5) !== Math.floor((P_.t - dt) / 1.5)) { P_.p.hit = Math.min(0.9, (P_.p.hit || 0) + 0.015); clearSprites(); }
    if (Math.abs(G.x - P_.x) < 150 || P_.t > 14) shoo();
  } else {
    P_.x += P_.face * 420 * dt; P_.h += 300 * dt; P_.peck = 0;
    if (P_.h > 700) app.pigeon = null;
  }
}
function shoo() {
  const P_ = app.pigeon; if (!P_ || P_.state === 'out') return;
  P_.state = 'out'; P_.face = G.x < P_.x ? 1 : -1; A.sfx.flap();
  fx.word(P_.x, -P_.h - 60, 'Shoo!', P.cream);
}

// ---------- going home ----------
function goHome() {
  if (app.job) return;
  A.sfx.home(); closeCard(); closePanel(); meter(false);
  const r = passWeek(S);
  changed(); clearSprites();
  app.robin = null; app.forks = 0; app.pigeon = null;
  G.x = G.tx = 4.5 * CU; G.face = 1;
  save();
  setTimeout(() => A.sfx.week(), 250);
  app.armPull = null;
  tut('home');
  if (r.page && !app.sandbox) yearSnapshot();
  const go = () => { updateHud(); if (app.mode === 'side') makeWorms(); hint('week', 'Each visit: daylight and energy run down as you work.'); };
  const site = () => { if (app.sandbox) { go(); return; } if (r.lost) { lostCard(); return; } if (r.brief) showBrief(r.brief, () => { S.brief = S.year; save(); gate(go); }); else gate(go); };
  showWeek(r, () => (r.page ? showYear(r.page, site) : site()));
}

// ---------- the site: the gate, the briefing, the plot lost ----------
const YEAR_KEY = 'losingThePlotYear';
// a copy of the plot as each year starts, so a lost plot can try the year again
function yearSnapshot() { try { store?.setItem(YEAR_KEY, JSON.stringify({ ...S, v: SV_.SAVE_VERSION })); } catch { /* full or blocked */ } }
const gateH = {
  answer: (id, act) => {
    const was = !!S.half, r = answer(S, id, act);
    if (r.ok) A.sfx[act === 'no' || act === 'later' ? 'tap' : 'coin']();
    changed(); updateHud(); save();
    return r;
  },
  say: (t, bad) => toast(t, bad, 3200),
};
function gate(then) { showGate(S, gateH, () => { refreshTip(); then?.(); }); }
// as a visit opens: the plot lost, the year's briefing, then the gate
function siteOpen() {
  if (app.sandbox || !S.com) { refreshTip(); return; }
  try { if (store && !store.getItem(YEAR_KEY)) yearSnapshot(); } catch { /* blocked */ }
  if (S.com.step >= 4) { lostCard(); return; }
  if ((S.brief || 0) < S.year) { showBrief(briefing(S), () => { S.brief = S.year; save(); gate(); }); return; }
  gate();
}
function lostCard() {
  showTip(null);
  let snap = null; try { snap = store && store.getItem(YEAR_KEY); } catch { snap = null; }
  showLost(S, !!snap, {
    retry: () => {
      const L = SV_.load({ getItem: () => snap });
      if (!L) { toast('That copy would not load: a fresh plot instead.', true); freshPlot(); return; }
      S = unpack(L);
      // the slate wiped: no letters on file, no visitors waiting
      S.com.step = 0; S.com.due = 0; S.folk.chat = []; S.brief = 0;
      resetView(); changed(); clearSprites(); save(); setMode('plan'); siteOpen();
    },
    fresh: () => freshPlot(),
  });
}
function freshPlot() {
  S = newGame((Date.now() % 100000) + 1);
  try { store?.removeItem(YEAR_KEY); } catch { /* blocked */ }
  resetView(); changed(); clearSprites(); save(); yearSnapshot(); setMode('plan'); siteOpen();
}

// ---------- the perennials and the greenhouse ----------
const perH = {
  per: (q, id) => {
    let r;
    if (q === 'plant') {
      r = plantPerennial(S, id);
      if (r.ok) { A.sfx.plant(); const k = PERENNIALS[r.per.kind]; toast(`${k.name} planted. ${k.first > 1 ? `No picking for ${k.first} years while it settles.` : 'Leave it be this year while it settles.'}`, false, 3800); }
      else { A.sfx.no(); toast({ season: 'Plant while it is dormant: November to mid March.', coins: 'Not enough money.', tired: 'Not enough day left: come back fresh.' }[r.why] || 'Not now.', true); }
    } else {
      const p = perIn(S, id); if (!p) return;
      if (!canWork()) return;
      r = q === 'pick' ? pickPerennial(S, p) : q === 'weed' ? weedPerennial(S, p) : mulchPerennial(S, p);
      if (r.ok) {
        if (q === 'pick') { A.sfx.basket(); tut('harvest'); toast(`${amount(r.prod, r.n)} of ${PRODUCE[r.prod].name.toLowerCase()} in the basket.`); }
        else if (q === 'weed') { A.sfx.chop(); toast('Weeded round it.'); } else { A.sfx.cover(); toast('Mulched: the weeds will be slower now.'); }
      } else { A.sfx.no(); toast({ young: 'Leave it: it is still settling in.', season: 'Not in season.', picked: 'Picked already this visit.', done: 'Picked for this year.', none: 'No compost in bay 3.', mulched: 'Still mulched.', clean: 'Nothing to weed.' }[r.why] || 'Not now.', true); }
    }
    changed(); afterJob(); updateHud();
    if (app.playing) perCard(S, id, perH);
  },
};
const ghH = {
  gh: (q) => {
    if (q === 'build') { buildIt('greenhouse'); ghCard(S, ghH); return; }
    if (!canWork()) return;
    const r = q === 'plant' || q === 'own' ? plantTomatoes(S, q === 'own') : q === 'water' ? waterGreenhouse(S) : q === 'pick' ? pickTomatoes(S) : q === 'seed' ? saveTomatoSeed(S) : clearTomatoes(S);
    if (r.ok) {
      ({ plant: () => { A.sfx.plant(); toast('Four tomatoes in the border, tied to canes. Water them every visit.'); }, own: () => { A.sfx.plant(); toast('Four of your own tomatoes in the border.'); },
        water: () => { A.sfx.pour(); toast(r.trough ? 'The butt was low: a long walk to the trough.' : 'The border is soaked.', r.trough); }, pick: () => { A.sfx.basket(); tut('harvest'); toast(`${amount('tomato', r.n)} of tomatoes in the basket.`); },
        seed: () => { A.sfx.seed(); toast(`${r.n} tomato seeds saved for next year.`); }, clear: () => { A.sfx.chop(); toast('Cleared the border.'); } })[q]();
    } else { A.sfx.no(); toast({ season: 'Tomatoes go in from late April to early June.', coins: 'Not enough money.', seed: 'Not enough of your own seed.', ripe: 'Leave a plant to ripen two pickings first.', done: 'Seed saved already this year.', wet: 'Still moist.', none: 'Nothing ripe.' }[r.why] || 'Not now.', true); }
    changed(); afterJob(); updateHud();
    ghCard(S, ghH);
  },
};
const inGH = (x, y) => { const k = STRUCT.greenhouse; return x >= k.x0 && x <= k.x1 && y >= k.y0 && y <= k.y1; };
// the far end in Side view: the slot in this row nearest the tap
function farEnd(wx) {
  const x = wx / CU, row = PER_SLOTS.filter((sl) => SV.row >= sl.y0 && SV.row <= sl.y1);
  if (row.length) return { slot: row.sort((a, b) => Math.abs((a.x0 + a.x1 + 1) / 2 - x) - Math.abs((b.x0 + b.x1 + 1) / 2 - x))[0].id };
  if (inGH(Math.floor(x), SV.row)) return { gh: true };
  return null;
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
    const tg = w.y > -260 && w.y < 80 ? pullTarget(w.x / CU, w.y) : null;
    // a ripe root under the Pull tool is a harvest, not a thinning
    if (tg?.p) { const h = harvestable(S, tg.p); if (h.ok && h.how === 'pull') tg.harvest = true; }
    if (tg) { startPull(tg, e.clientY); if (app.job) drag = null; }
  }
  else if (app.tool === 'harvest' && w.y > -260 && w.y < 100) {
    const p = ripeAt(w.x / CU), h = p && harvestable(S, p);
    if (h?.how === 'pull') { startPull({ p, harvest: true, x: p.x }, e.clientY); if (app.job) drag = null; }
    else if (h?.how === 'fork' && w.y > -40) { startLift(p, w, e.clientY); if (app.job) drag = null; }
  }
  else if (app.tool === 'hoe' && w.y > -80 && w.y < 120) { startHoe(w); if (app.job) drag = null; }
  else if (app.tool === 'can' && w.y > -200) { startCan(w); if (app.job) drag = null; }
  else if (app.tool === 'kit' && (app.kit === 'net' || app.kit === 'fleece') && w.y > -200 && w.y < 80) { startCover(w); if (app.job) drag = null; }
}
// a net or fleece unrolled along the row by dragging; dragging along a covered row lifts it
function startCover(w) {
  const x = w.x / CU, b = bedAt(Math.floor(x), SV.row);
  if (!b) { toast('Cover a row in a bed.'); A.sfx.no(); return; }
  if (!canWork()) return;
  const have = coverAt(S, b.id, SV.row);
  if (!have && (S.kit[app.kit] || 0) < 1) { A.sfx.no(); toast(`No ${app.kit === 'net' ? 'nets' : 'fleece'} left: buy more in the Shed.`, true); return; }
  comeOver(x * CU);
  const face = G.x <= x * CU ? 1 : -1;
  app.job = { kind: 'cover', a: x, b: x, bed: b, cover: have ? have.kind : app.kit, lift: !!have, face, gx: standX(x * CU, face, 60) };
}
function moveCover(J, w) { J.b = clamp(w.x / CU, J.bed.x0, J.bed.x1 + 1); J.gx = standX(J.b * CU, J.face, 60); }
function endCover(J) {
  app.job = null;
  if (Math.abs(J.b - J.a) < 0.6) { toast(J.lift ? 'Drag along the row to lift it off.' : 'Drag along the row to unroll it.'); return; }
  if (J.lift) { const cv_ = coverAt(S, J.bed.id, SV.row); if (cv_) { takeCover(S, cv_); A.sfx.cover(); toast(`${cv_.kind === 'net' ? 'Net' : 'Fleece'} lifted and back in the shed.`); } }
  else {
    const r = putCover(S, J.bed, SV.row, J.cover);
    if (!r.ok) { A.sfx.no(); toast(r.why === 'none' ? 'None left in the shed.' : 'It is already covered.', true); return; }
    A.sfx.cover(); fx.word(((J.a + J.b) / 2) * CU, -150, J.cover === 'net' ? 'Netted!' : 'Fleeced!', P.cream);
    toast(coverWords(J.cover), false, 3600);
  }
  changed(); afterJob();
  if (app.tool === 'kit') kitCard(S, app.kit, kitH);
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
    else if (J.kind === 'hoe') moveHoe(J, toWorld(e.clientX, e.clientY));
    else if (J.kind === 'cover') moveCover(J, toWorld(e.clientX, e.clientY));
    else if (J.kind === 'can') { const b = bedAt(Math.floor(J.x), SV.row); const x = toWorld(e.clientX, e.clientY).x / CU; J.x = b ? clamp(x, b.x0, b.x1 + 0.99) : J.x; J.face = G.x <= J.x * CU ? 1 : -1; J.gx = standX(J.x * CU, J.face, 70); }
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
    else if (J.kind === 'hoe') endHoe(J);
    else if (J.kind === 'can') endCan(J);
    else if (J.kind === 'cover') endCover(J);
    drag = null; downAt = null;
    return;
  }
  if (downAt && !downAt.moved && performance.now() - downAt.t < 450) tap(e.clientX, e.clientY);
  drag = null; downAt = null;
}
const wildAt = (x, y) => WILD_ORDER.find((id) => { const w = WILD[id]; return x >= w.x0 && x <= w.x1 && y >= w.y0 && y <= w.y1; }) || null;
function tap(sx, sy) {
  if (app.mode === 'plan') {
    const c = screenToCell(sx, sy);
    if (c && selectRow(c.x, c.y)) { A.sfx.tap(); return; }
    app.sel = null; rowCard(S, null);
    if (c) {
      const wd = wildAt(c.x, c.y), f = featureAt(c.x, c.y), sl = slotAt(c.x, c.y);
      if (wd) { A.sfx.tap(); wildCard(S, wd, wildH); return; }
      if (sl) { A.sfx.tap(); perCard(S, sl.id, perH); return; }
      if (inGH(c.x, c.y)) { A.sfx.tap(); ghCard(S, ghH); return; }
      if (f?.kind === 'compost') { A.sfx.tap(); compostCard(S, heapH); return; }
      if (f?.kind === 'shed') { openTab('shed'); return; }
    }
    return;
  }
  const w = toWorld(sx, sy);
  // a pigeon on the row: shoo it
  if (app.pigeon && Math.abs(w.x - app.pigeon.x) < 70 && w.y < -app.pigeon.h + 40 && w.y > -app.pigeon.h - 90) { shoo(); return; }
  // the far end: perennials and the greenhouse
  if (w.x >= 44.6 * CU && w.y < 30) {
    const fe = farEnd(w.x);
    if (fe?.slot) {
      const p = perIn(S, fe.slot);
      if (p && app.tool === 'harvest' && perPickable(S, p).ok) { perH.per('pick', fe.slot); return; }
      A.sfx.tap(); perCard(S, fe.slot, perH); return;
    }
    if (fe?.gh) { A.sfx.tap(); ghCard(S, ghH); return; }
  }
  if (app.tool === 'pick' && w.y > -60 && w.y < 60) {
    const s_ = nearestSlug(S, w.x / CU, SV.row, Math.max(0.25, 30 / SV.z / CU));
    if (s_ && canWork()) {
      pickSlug(S, s_); A.sfx.squish(); fx.word(s_.x * CU, -60, s_.snail ? 'Snail!' : 'Slug!', P.cream);
      const left = S.slugsOut.filter((o) => o.y === SV.row).length;
      if (!left) hint('slugsDone', 'Every slug on this row picked. A wet evening brings more out.');
      changed(); afterJob(); return;
    }
  }
  if (app.tool === 'harvest' && w.y > -320 && w.y < 60) {
    const rp = plantAt(S, w.x, w.y) || ripeAt(w.x / CU), h = rp && harvestable(S, rp);
    if (h?.ok && (h.how === 'pick' || h.how === 'cut' || h.how === 'seed')) { harvestHand(rp); return; }
    if (h?.ok) { A.sfx.no(); toast(h.how === 'pull' ? 'Hold it and pull up slowly.' : 'Push the fork in beside the plant: drag down, then up.'); return; }
  }
  const p = plantAt(S, w.x, w.y);
  if (p && app.tool === 'pick' && canWork()) {
    if (p.cats) { plantJob('cats', p); return; }
    if ((p.crop === 'bean' || p.crop === 'runner') && !p.pinched && stageIndex(p) >= indexOfStage(p.crop, 'flowering')) { plantJob('pinch', p); return; }
    if (p.aph > 0.05) { squash(S, p); A.sfx.squish(); fx.word(p.x * CU, -120, 'Squashed', P.cream); changed(); afterJob(); return; }
  }
  if (p && app.tool === 'kit' && app.kit === 'collars') {
    if (canWork()) { const r = collar(S, p); if (r.ok) { A.sfx.plant(); fx.word(p.x * CU, -50, 'Collar on', P.cream); changed(); afterJob(); kitCard(S, app.kit, kitH); } else { A.sfx.no(); toast(r.why === 'none' ? 'No collars left: buy some in the Shed.' : r.why === 'seed' ? 'Too small yet: wait till it is up.' : 'It has one already.', true); } }
    return;
  }
  if (app.tool === 'kit' && app.kit === 'traps' && w.y > -40 && w.y < 120) {
    const x = w.x / CU;
    if (bedAt(Math.floor(x), SV.row) && canWork()) {
      const r = setTrap(S, x, SV.row);
      if (!r.ok) { A.sfx.no(); toast(r.why === 'none' ? 'No traps left: buy some in the Shed.' : r.why === 'many' ? 'Three traps a bed is plenty.' : 'Sink it in a bed.', true); return; }
      A.sfx.pour(); fx.word(x * CU, -50, r.refilled ? 'Topped up' : 'Trap set', P.cream);
      if (!r.refilled) hint('trap', 'Beer traps catch slugs for two weeks, then need topping up: tap a trap again.');
      changed(); afterJob(); kitCard(S, app.kit, kitH); return;
    }
  }
  if (p) { A.sfx.tap(); plantCard(S, p, plantH); return; }
  const wdd = weedAt(S, w.x, w.y);
  if (wdd) { A.sfx.tap(); weedCard(S, wdd); return; }
  const sh = nearestShoot(S, w.x / CU, SV.row, Math.max(0.25, 26 / SV.z / CU));
  if (sh && w.y < 120) { A.sfx.tap(); couchCard(S, sh.k, sh.x); return; }
  if (w.y > 0) {
    const cx = cellAtWorld(w.x);
    // a rhizome tapped below ground
    const k = S.couch.find((q) => q.y === SV.row && w.x / CU >= q.x0 && w.x / CU <= q.x1 && Math.abs(w.y - q.depth * BU) < 30);
    if (k) { A.sfx.tap(); couchCard(S, k); return; }
    const wc = wildAt(cx, SV.row);
    if (wc && S.wild[wc]) { A.sfx.tap(); wildCard(S, wc, wildH); return; }
    A.sfx.tap(); soilCard(S, cx, SV.row); return;
  }
  // behind the slice: the shed, the compost bays, the wild corners
  const wd = wildAt(cellAtWorld(w.x), SV.row);
  if (wd && S.wild[wd]) { A.sfx.tap(); wildCard(S, wd, wildH); return; }
  if (w.x < 7 * CU && w.y > -320) { if (SV.row <= 8) openTab('shed'); else { A.sfx.tap(); compostCard(S, heapH); } return; }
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
  if (e.key === 'Escape') { if ($('panel').classList.contains('show')) closePanel(); else if ($('card').classList.contains('show')) closeCard(); else if (app.mode === 'side') setMode('plan'); else pause(); }
  else if (app.mode === 'side' && ['1', '2', '3', '4', '5', '6', '7', '8', '9'].includes(e.key)) setTool(TOOLS[+e.key - 1]);
  else if (e.key === 's' || e.key === 'S') openTab('seeds');
  else if (e.key === 'd' || e.key === 'D') openTab('diary');
  else if (e.key === 'k' || e.key === 'K') openTab('shed');
  else if (e.key === 'b' || e.key === 'B') openTab('kitchen');
  else if (e.key === 'ArrowLeft' && app.mode === 'side') { SV.x -= 60 / SV.z; clampSide(); }
  else if (e.key === 'ArrowRight' && app.mode === 'side') { SV.x += 60 / SV.z; clampSide(); }
  else if (e.key === 'ArrowUp' && app.mode === 'side' && SV.row > 0) { const y = nextRow(-1); if (y != null) { SV.row = y; makeWorms(); } }
  else if (e.key === 'ArrowDown' && app.mode === 'side') { const y = nextRow(1); if (y != null) { SV.row = y; makeWorms(); } }
});
const TOOLS = ['look', 'fork', 'sow', 'pull', 'hoe', 'can', 'kit', 'pick', 'harvest'];
function nextRow(d) { for (let y = SV.row + d; y >= 0 && y < rowsOf(S); y += d) if (bedsOf(S).some((b) => y >= b.y0 && y <= b.y1)) return y; return null; }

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
$('seedsBtn').addEventListener('click', () => openTab('seeds'));
$('diaryBtn').addEventListener('click', () => openTab('diary'));
$('shedBtn').addEventListener('click', () => openTab('shed'));
$('kitchenBtn').addEventListener('click', () => openTab('kitchen'));
$('menuBtn').addEventListener('click', () => { A.sfx.tap(); pause(); });
$('resumeBtn').addEventListener('click', resume);
$('calmTog').addEventListener('change', (e) => { app.settings.calm = e.target.checked; applySettings(); save(); });
$('soundTog').addEventListener('change', (e) => { app.settings.muted = !e.target.checked; applySettings(); save(); });
$('musicTog').addEventListener('change', (e) => { app.settings.music = e.target.checked; applySettings(); save(); });
$('tipsTog').addEventListener('change', (e) => { app.settings.tips = e.target.checked; applySettings(); save(); });

function pause() { if (!app.playing) return; if (app.job) cancelJob(); $('menu').classList.add('show'); save(); }
function resume() { $('menu').classList.remove('show'); }
function start() {
  A.initAudio();
  $('title').classList.remove('show');
  document.body.classList.add('playing');
  window.kbSetChromeHidden?.(true);
  app.playing = true;
  setMode(app.mode);
  startMusic(); setMusic(app.settings.music !== false);
  if (!tutOn() && !app.hints.start) { app.hints.start = 1; setTimeout(() => toast('Plot 14: tap a bed to choose a row, then Side view.', false, 4200), 500); }
  siteOpen();
}
const coarse = () => matchMedia('(pointer: coarse)').matches;
$('startBtn').addEventListener('click', () => { if (coarse()) window.kbEnterFullscreen?.(document.documentElement); start(); });
let armed = 0;
function askNew(btn) {
  if ((hadSave || app.playing) && Date.now() - armed > 2500) { armed = Date.now(); btn.textContent = 'Tap again'; setTimeout(() => (btn.textContent = 'New plot'), 2500); return false; }
  armed = 0; btn.textContent = 'New plot';
  if (app.sandbox) { app.sandbox = false; document.body.classList.remove('sandbox'); }
  S = newGame((Date.now() % 100000) + 1);
  app.sel = null; app.job = null; app.robin = null; SV.row = 3; app.mode = 'plan';
  G.x = G.tx = 4.5 * CU;
  changed(); clearSprites(); save(); yearSnapshot();
  return true;
}
$('newBtn').addEventListener('click', (e) => { if (askNew(e.currentTarget)) start(); });
// ---------- the sandbox: a midsummer plot under its own save key ----------
function resetView() { app.sel = null; app.job = null; app.robin = null; app.pigeon = null; SV.row = 3; app.mode = 'plan'; G.x = G.tx = 4.5 * CU; }
function enterSandbox(fresh) {
  if (!app.sandbox) { if (app.playing) save(); app.own = S; }
  const L = !fresh && store && SV_.load(store, SV_.SANDBOX_KEY);
  app.sandbox = true;
  resetView();
  if (L) S = unpack(L);
  else { const r = newSandbox((Date.now() % 1000) + 1); S = r.S; S.visit && (S.visit.x = 4.5); }
  document.body.classList.add('sandbox');
  changed(); clearSprites(); save();
}
function leaveSandbox() {
  save();
  app.sandbox = false;
  resetView();
  const L = store && SV_.load(store);
  S = L ? unpack(L) : app.own || newGame((Date.now() % 100000) + 1);
  app.own = null;
  document.body.classList.remove('sandbox');
  changed(); clearSprites();
}
$('sandboxBtn').addEventListener('click', () => { enterSandbox(false); start(); if (!app.hints.sandbox) { app.hints.sandbox = 1; setTimeout(() => toast('A summer plot to try things on. Your own plot is safe: Menu, then Back to my plot.', false, 5200), 900); } });
$('sandboxNew').addEventListener('click', () => { enterSandbox(true); resume(); setMode('plan'); toast('A fresh summer plot.'); });
$('ownBtn').addEventListener('click', () => { leaveSandbox(); resume(); setMode(app.mode); toast('Back on your own plot.'); });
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
const droop = (p) => { const c = S.cells[p.y * GRID.W + Math.floor(p.x)], w = WATER.wiltAt + ((CROPS[p.crop].thirst || 1) - 1) * 0.08; return c.moist < w ? Math.min(1, (w - c.moist) / w * 1.5) : 0; };
let last = performance.now();
function frame(now) {
  const dt = Math.min(0.05, (now - last) / 1000); last = now;
  app.t += dt; V.t = app.t;
  app.wind = 0.6 + 0.4 * Math.sin(app.t * 0.21) * Math.sin(app.t * 0.07 + 1);
  if (app.playing) {
    gardenerStep(dt); robinStep(dt); wormsStep(dt); pigeonStep(dt); fx.step(dt);
    if (app.job?.kind === 'pull') pullTick(app.job, dt);
    if (app.job?.kind === 'can') canTick(app.job, dt);
    app.hudT -= dt; if (app.hudT <= 0) { app.hudT = 0.3; updateHud(); refreshTip(); musicMood(seasonOf(S.week), S.visit.dayMax ? Math.max(0, S.visit.day / S.visit.dayMax) : 1); }
  }
  if (app.mode === 'side' && app.playing) drawSide(ctx, { S, g: G, job: app.job, robin: app.robin, worms: app.worms, fx, t: app.t, wind: app.wind, droop, pigeon: app.pigeon ? { x: app.pigeon.x, h: app.pigeon.h, y: app.pigeon.y, face: app.pigeon.face, peck: app.pigeon.peck } : null });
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
  start, setMode, goSide, selectRow, setTool, goHome, save, changed, enterSandbox, leaveSandbox, newSandbox,
  shoo, heapJob, buildCorner, plantJob, startCover, moveCover, endCover,
  setKit: (k) => { app.kit = k; if (app.tool === 'kit') kitCard(S, k, kitH); },
  pigeon: (p) => { app.pigeon = p; },
  newGame: (seed) => { S = newGame(seed); changed(); clearSprites(); return S; },
  fork: (x, y, d = 1) => { const r = forkCell(S, x, y, d); changed(); return r; },
  drill: (y, a, b) => { const r = drawDrill(S, y, a, b); changed(); return r; },
  sow: (x, y, crop = 'bean') => { const r = sowSeed(S, crop, x, y); changed(); return r; },
  hoe: (y, a, b, d = 0.4) => { const r = hoeRange(S, y, a, b, d); changed(); return r; },
  waterRow: (b, y) => { const r = waterRow(S, b, y); changed(); return r; },
  mulchRow: (b, y) => { const r = mulchRow(S, b, y); changed(); return r; },
  openTab, closePanel, quickJob, startHoe, moveHoe, endHoe, startCan, endCan, pullTarget, plantOneOut,
  pull: (k, sx, q) => { const r = pullCouch(S, k, sx, q); changed(); return r; },
  week: () => { const r = passWeek(S); changed(); clearSprites(); return r; },
  toScreen, toWorld, planToScreen, PU, MARGIN, CU, BU, zBase,
  // drive a job as a finger would, for screenshots
  job: (j) => { app.job = j; }, startFork, moveFork, finishFork, startPull, movePull, finishPull, startSow, moveSow, endSow,
  card: { plantCard: (p) => plantCard(S, p, plantH), couchCard: (k) => couchCard(S, k), weedCard: (w) => weedCard(S, w), seedCard: (c = 'bean') => seedCard(S, c, seedH, app.sel?.bed), soilCard: (x, y) => soilCard(S, x, y), kitCard: (k = app.kit) => kitCard(S, k, kitH), compostCard: () => compostCard(S, heapH), wildCard: (id) => wildCard(S, id, wildH), showCard, closeCard },
  stageIndex, harvestHand, ripeAt, startLift, finishLift, kitchenJob, buildIt, showYear,
  // phase 5: the site, the perennials, the greenhouse, the tutorial and the music
  gate, siteOpen, lostCard, yearSnapshot, answer: gateH.answer, refreshTip, tut, musicState, FOLK,
  per: perH.per, gh: ghH.gh, card2: { perCard: (id) => perCard(S, id, perH), ghCard: () => ghCard(S, ghH) },
};
