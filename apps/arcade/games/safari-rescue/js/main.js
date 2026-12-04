// Boot, layout, the frame loop, input and the test handle.
import { TILE, TOOLS, MAP_W, MAP_H, SPECIES, FEEDER, T, B, STAFF, SHOP, TICKET, ECON, WEAR, isFenceCode, PLOTS } from './data.js';
import * as V3 from './visitors.js';
import * as St from './staff.js';
import * as E from './economy.js';
import { makeSandbox } from './sandbox.js';
import * as G from './grid.js';
import * as Z from './animals.js';
import { skyAt } from './sky.js';
import * as SV from './save.js';
import { clampCam, zoomAt, toWorld, ZOOM_MAX, minZoom } from './camera.js';
import { V } from './gfx.js';
import { S, drawScene, refreshPins, hitTest, ghostPlan, viewRect } from './world.js';
import { UI, updateHud, toast, setTab, openCard, closeCard, refreshTray, habitatName, redrawPanel, refreshPanel } from './ui.js';
import { warmSprites } from './beasts.js';
import { resetChunks } from './scenery.js';
import * as FX from './fx.js';
import * as A from './audio.js';
import * as RS from './rescues.js';
import { makeMission, stepMission, abandon, JEEP } from './mission.js';
import { MV, setupMission, followCam, missionInput, bindMissionInput, releaseInput, missionEvents, drawMission, missionHud } from './missionview.js';
import { RU, showBanner, openBrief, closeBrief, openResult, openBook, openSendoff, curtain, isOpen } from './rescueui.js';
import { trailNet, field, downhill, tileCentre } from './trails.js';
import { MISSIONS, DAILY, RESCUE } from './data.js';
import * as SE from './seasons.js';
import * as ST from './story.js';
import { SU, speak, hint, sayTick, goalsChip, openChapter, chapterOpen, clearSay } from './storyui.js';
import { nextHint } from './tutor.js';
import { music, setMusic } from './music.js';

const $ = (id) => document.getElementById(id);
const cv = $('cv');
V.ctx = cv.getContext('2d');
const MW = MAP_W * TILE, MH = MAP_H * TILE;
const app = { daily: { last: '', streak: 0, best: 0, offered: '' }, did: {}, chQueue: [], tutT: 0, storyT: 0, scene: 'park', banner: null, mres: null, mAcc: 0, mHudT: 0, mode: 'park', coinT: 0, playing: false, settings: { ...SV.DEFAULT_SETTINGS }, hints: {}, prevSpeed: 1, saveT: 0, pinT: 0, simDt: 0, waterT: 0, near: { water: 0 } };
const prefReduced = !!(window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches);

// ---------- the park: from the save, or a fresh one ----------
function habitatRegion(park) { const hb = G.START.habitat; return park.regions.id[G.idx(park, hb.x0 + 3, hb.y1 - 3)]; }
function newPark(seed = 1 + ((Math.random() * 9999) | 0)) {
  S.park = G.makePark(seed);
  G.startLand(S.park); // a story park owns Kopje Springs; the land across the river is for sale
  S.zoo = Z.makeZoo(seed + 11);
  Z.startHerd(S.park, S.zoo, habitatRegion(S.park), 6);
  S.crew = St.makeCrew(seed + 21); S.econ = E.makeEcon(); S.crowd = V3.makeCrowd(seed + 31); app.mode = 'park';
  freshStart();
  S.rescue = RS.makeRescue(seed + 41, 0);
  S.story = ST.makeStory(); S.rescue.storyMode = true; S.rescue.random = false;
  S.seasons = SE.makeSeasons(seed + 51);
  app.hints = {}; app.did = app.hints.did = {}; app.chQueue = []; clearSay();
}
// a ready-made park with every species, visitor buildings and staff
function newSandbox(seed = 1 + ((Math.random() * 9999) | 0)) {
  const b = makeSandbox(seed);
  S.park = b.park; S.zoo = b.zoo; S.crew = b.crew; S.econ = b.econ; S.crowd = b.crowd; app.mode = 'sandbox';
  freshStart();
  S.rescue = RS.makeRescue(seed + 41, 0);
  S.story = null; S.seasons = SE.makeSeasons(seed + 51);
  app.chQueue = []; clearSay();
}
function freshStart() {
  S.time = 0; S.sel = null; S.follow = null; S.tool = null; S.ghost = null; S.placing = null; S.home = null;
  setSky();
  S.cam = homeCam();
  resetChunks();
}
// start looking at the herd, with the trail in view below
function homeCam() {
  const as = S.zoo.animals, n = Math.max(1, as.length);
  const x = as.reduce((t, a) => t + a.x, 0) / n, y = as.reduce((t, a) => t + a.y, 0) / n;
  const k = Math.max(1, Math.min(window.innerWidth / 915, window.innerHeight / 412));
  return { x: x + 120, y: y + 60, z: 1.05 * k };
}
function loadOrNew() {
  const s = SV.load(localStorage);
  if (s) {
    try {
      S.park = G.parkFromSave(s.park);
      S.zoo = Z.zooFromSave(s.animals, s.park.seed + 11);
      if (!S.zoo.animals.length) Z.startHerd(S.park, S.zoo, habitatRegion(S.park), 6);
      S.time = s.time; setSky();
      S.econ = s.econ ? E.econFromSave(s.econ) : E.makeEcon();
      // a v2 park carries on from where its clock is
      if (!s.econ) { S.econ.dayNo = S.sky.day; S.econ.seasonNo = S.sky.season; S.econ.closed = S.sky.tod >= 0.8 ? S.sky.day : 0; }
      S.crew = St.crewFromSave(s.staff, S.park, s.park.seed + 21);
      S.crowd = V3.makeCrowd(s.park.seed + 31 + ((s.time * 10) | 0));
      S.rescue = RS.rescueFromSave(s.rescue || { seed: s.park.seed + 41, next: RS.makeRescue(1, S.time).next }, S.zoo, S.time);
      RS.tidyBook(S.rescue, S.zoo);
      app.mode = s.mode;
      app.settings = s.settings; app.hints = s.hints;
      app.did = app.hints.did = app.hints.did && typeof app.hints.did === 'object' ? app.hints.did : {};
      if (s.daily) Object.assign(app.daily, s.daily);
      S.seasons = SE.seasonsFromSave(s.seasons, s.park.seed + 51);
      // a park from before the story starts it, with what it has done ticked off
      S.story = s.mode === 'sandbox' ? null : s.story ? ST.storyFromSave(s.story) : ST.catchUp(ST.makeStory(), storyCtx());
      if (S.story && S.story.ended === S.story.ch) app.chQueue.push('end');
      S.cam = s.cam || homeCam();
      return true;
    } catch { /* a broken save starts afresh */ }
  }
  newPark();
  return false;
}
function save() {
  SV.store(localStorage, { park: G.parkToSave(S.park), animals: Z.zooToSave(S.zoo), time: S.time, cam: S.cam, settings: app.settings, hints: app.hints, econ: E.econToSave(S.econ), staff: St.crewToSave(S.crew), rescue: RS.rescueToSave(S.rescue), mode: app.mode, story: S.story ? ST.storyToSave(S.story) : null, seasons: SE.seasonsToSave(S.seasons), daily: app.daily });
}
// the sim: one fixed step of everything that lives
function setSky() { S.park.time = S.time; S.sky = skyAt(S.time, S.park.seed); }
function tick(dt) {
  Z.stepZoo(S.park, S.zoo, dt, S.sky);
  St.stepCrew(S.park, S.zoo, S.crew, S.econ, dt, S.sky);
  V3.stepCrowd(S.park, S.zoo, S.crowd, S.crew, S.econ, dt, S.sky);
  RS.stepRescue(S.rescue, S.park, S.zoo, S.crew, S.econ, dt, S.time);
  SE.stepSeasons(S.seasons, S.park, S.zoo, S.sky, dt); S.wild = S.seasons.wild;
  if (S.story) ST.stepStory(S.story, storyCtx(), dt, S.time);
  S.time += dt; app.simDt += dt; setSky();
  const out = E.stepEcon(S.park, S.zoo, S.crew, S.econ, S.sky, S.rescue.ward);
  if (out.day && app.playing) dayClosed(out.day);
  if (out.season && app.playing) toast(`The ${out.season.wet ? 'wet' : 'dry'} season's books: ${out.season.net >= 0 ? '+' : '−'}$${Math.abs(Math.round(out.season.net)).toLocaleString('en-US')}`, out.season.net < 0, 4200);
}
const storyCtx = () => ({ park: S.park, zoo: S.zoo, R: S.rescue, econ: S.econ, crew: S.crew, sky: S.sky, story: S.story, ui: { did: app.did } });
function dayClosed(d) {
  const n = Math.round(d.net), m = `$${Math.abs(n).toLocaleString('en-US')}`;
  toast(`Day ${d.no}: ${d.visitors} visitors · ${n >= 0 ? `+${m}` : `−${m}`} after bills${S.park.money < 0 ? ' · overdrawn!' : ''}`, n < 0, 3600);
  if (UI.tab === 'money') redrawPanel();
}
// what visitors and staff did since the last frame: sound and sparkle
function drainEvents(dt) {
  app.coinT -= dt;
  for (const e of S.crowd.events.splice(0)) {
    if (e.kind === 'coin') { if (!V.calm || e.gate) FX.pop(e.x, e.y, `+$${e.amt}`, '#ffd84a'); if (app.coinT <= 0 && near(e)) { A.sfx.coin(); app.coinT = 0.35; } }
    else if (e.kind === 'photo' && !V.calm) FX.ring(e.x + 4, e.y, '#fffbe0');
    else if (e.kind === 'cheer' && !V.calm) FX.heart(e.x, e.y);
    else if (e.kind === 'balk') FX.pop(e.x, e.y - 18, 'Too dear!', '#ffb4a6');
  }
  for (const e of S.crew.events.splice(0)) {
    if (e.kind === 'refill') { FX.puff(e.x, e.y, 6, '#e9c35a'); FX.pop(e.x, e.y - 14, `−$${e.cost}`, '#ffb4a6'); }
    else if (e.kind === 'heal') { FX.heart(e.x, e.y); FX.sparkle(e.x, e.y, 5); }
    else if (e.kind === 'mend') { FX.puff(e.x, e.y + 10, 8, '#c9a97a'); if (near(e)) A.sfx.fence(); }
    else if (e.kind === 'company') FX.heart(e.x, e.y);
  }
  for (const e of S.rescue.events.splice(0)) {
    if (e.kind === 'call') { A.radio(); toast(`📻 A rescue call from ${e.call.place}`, false, 2600); if (!app.hints.call) { app.hints.call = 1; setTimeout(() => toast('Tap the purple banner to hear the call', false, 3200), 2700); } }
    else if (e.kind === 'expired') toast(`Another team took the call at ${e.call.place}`, false, 2600);
    else if (e.kind === 'ready') { A.sfx.coin(); toast(`${e.a.name} is well again: give ${e.a.calf ? 'it' : e.a.sex === 'm' ? 'him' : 'her'} a home or a send-off from the vet hut`, false, 3600); }
    else if (e.kind === 'admit') { if (S.sel && S.sel.a === e.a) select(null); if (S.follow === e.a) S.follow = null; toast(`${e.a.name} was very unwell: taken in to the vet hut`, true, 3200); afterChange(); }
  }
  for (const e of S.seasons.events.splice(0)) seasonEvent(e);
  if (S.story) for (const e of S.story.events.splice(0)) storyEvent(e);
  syncBanner();
}
function syncBanner() {
  const c = app.playing && app.scene === 'park' ? S.rescue.call : null;
  if (c !== app.banner) { app.banner = c; showBanner(c); }
}
// ---------- the seasons and the story ----------
function seasonEvent(e) {
  if (e.kind === 'drought') { toast('☀️ The drought deepens: the waterhole is shrinking', true, 3400); speak('neema', e.first ? 'The waterhole is going fast. Make sure every habitat has a trough or a pool.' : 'Dry spell again: the waterhole is shrinking. Check the troughs.'); A.sfx.no(); }
  else if (e.kind === 'rains') {
    toast('🌧️ The rains are here!', false, 3200); A.fanfare();
    if (!V.calm) for (const a of S.zoo.animals.slice(0, 24)) FX.heart(a.x, a.y - 20);
  } else if (e.kind === 'migration') {
    toast('🦓 The migration is passing the park! Visitors are flocking in', false, 3600);
    speak('neema', 'The herds are moving! Look for them on the open ground. Tap the pin to follow them.');
  } else if (e.kind === 'blocked') toast('The migrating herds found no open way through the park, and went round', false, 3200);
}
function storyEvent(e) {
  if (e.kind === 'brief') app.chQueue.push('brief');
  else if (e.kind === 'end') app.chQueue.push('end');
  else if (e.kind === 'free') { app.chQueue.push('free'); }
  else if (e.kind === 'goal') {
    A.sfx.coin();
    toast(`✔ ${e.goal.text}${e.grant ? ` · +$${e.grant.toLocaleString('en-US')} grant` : ''}`, false, 3400);
    afterChange();
  } else if (e.kind === 'say') speak(e.who, e.text);
  else if (e.kind === 'snares') refreshPins(0);
  else if (e.kind === 'retry') toast(`We'll try ${e.goal ? e.goal.call.place : 'again'} again soon`, false, 2600);
}
// a chapter card waits until nothing else is open
function showChapters() {
  if (!app.chQueue.length || !app.playing || app.scene !== 'park' || chapterOpen() || S.home) return;
  if (['brief', 'mresult', 'book', 'sendoff', 'menu'].some((id) => $(id).classList.contains('show')) || $('curtain').classList.contains('show')) return;
  const mode = app.chQueue.shift();
  app.chSpeed = S.speed || app.chSpeed || 1; S.speed = 0; updateHud();
  A.sfx.open(); select(null); setTab(null);
  openChapter(S.story || ST.makeStory(), mode === 'free' ? 'goals' : mode);
}
SU.onClose = (mode, choice) => {
  S.speed = app.chSpeed || 1; updateHud();
  if (mode === 'end') {
    if (choice === 'yes') temboGoes(); else if (choice === 'no') { E.addFame(S.econ, 0.05); speak('amani', 'He stays. The keepers are thrilled, and I think he is too.'); }
    ST.nextChapter(S.story, choice);
    save();
  }
  goalsChip(S.story);
};
SU.onGoals = () => { app.did.goals = 1; if (S.story) { app.chQueue.unshift(S.story.ch >= ST.CHAPTERS.length ? 'free' : 'goals'); showChapters(); } };
SU.onHintX = (h) => { app.hints['t:' + h.id] = 1; save(); };
function temboGoes() {
  const R = S.rescue, a = S.zoo.animals.find((b) => b.species === 'elephant' && b.name === 'Tembo') || R.ward.find((b) => b.name === 'Tembo');
  if (!a) return;
  const g = RS.release(R, S.zoo, S.econ, a, S.sky.day, true);
  if (!g) return;
  if (S.sel && g.includes(S.sel.a)) select(null);
  A.fanfare(); openSendoff(g, 'the river crossing'); afterChange();
}
// the snares Neema found, and the migration's lead animal, as pins
function storyPins() {
  const out = [];
  if (S.story) S.story.snares.forEach((sn, k) => { if (!sn.cleared) out.push({ id: 'snare' + k, obj: { x: sn.x, y: sn.y, w: 1, h: 1, kind: 'snare' }, col: 'bad', glyph: 'snare', label: 'Snare', key: 'snare', onTap: () => clearSnare(k) }); });
  const lead = S.wild && S.wild.find((a) => a.x > 0 && a.y > 0 && a.y < MH);
  if (lead) out.push({ id: 'migration', a: lead, col: 'gold', glyph: 'arrow', label: 'Migration', key: 'mig', onTap: () => { S.follow = lead; toast('Following the herd'); } });
  return out;
}
function clearSnare(k) {
  const sn = S.story.snares[k];
  if (!S.crew.list.some((p) => p.kind === 'ranger')) { A.sfx.no(); toast('Hire a ranger first (Money tab)', true, 2400); return; }
  if (!ST.clearSnare(S.story, k)) return;
  const c = G.center(sn.x, sn.y); FX.puff(c.x, c.y, 8, '#c9a97a'); FX.pop(c.x, c.y - 20, 'Cleared!', '#7fc24a'); A.sfx.fence();
  toast(`A ranger cleared the snare · ${S.story.snares.filter((x) => x.cleared).length} of ${S.story.snares.length}`, false, 2400);
  refreshPins(0); save();
}
// the tutorial: one hint at a time (story parks only)
function tutor() {
  if (!S.story || app.scene !== 'park') { hint(null); return; }
  const seen = {}; for (const k in app.hints) if (k.startsWith('t:')) seen[k.slice(2)] = 1;
  const h = nextHint(seen, storyCtx());
  for (const k in seen) if (!app.hints['t:' + k]) app.hints['t:' + k] = 1;
  hint(h ? { id: h.id, who: h.who, text: h.text } : null);
  document.querySelector('#tabs [data-tab=build]').classList.toggle('point', !!h && h.point === 'build' && UI.tab !== 'build');
  document.querySelector('.speeds [data-speed="2"]').classList.toggle('point', !!h && h.point === 'speed');
}
// the daily call: once a real day, when the vet hut stands
const today = () => { const d = new Date(); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`; };
function checkDaily() {
  const R = S.rescue, key = today();
  if (app.daily.offered === key || app.daily.last === key || R.call || R.active || !RS.vetHut(S.park)) return;
  if (S.story && !S.story.done.redridge) return;
  if (S.sky.tod < RESCUE.hours[0] || S.sky.tod > RESCUE.hours[1]) return;
  const c = RS.offerCall(R, RS.dailyCall(key, R.allow), S.time);
  if (c) { app.daily.offered = key; save(); }
}
// how well the sanctuary is doing, 0..1, for the music
function wellness() {
  const as = S.zoo.animals, m = as.length ? as.reduce((t, a) => t + Z.moodScore(a), 0) / as.length : 0.5;
  return Math.max(0, Math.min(1, m * 0.6 + (E.stars(S.econ) - 1) / 4 * 0.4 - (S.park.money < 0 ? 0.2 : 0)));
}
const near = (e) => { const v = viewRect(); return e.x > v.x0 && e.x < v.x1 && e.y > v.y0 && e.y < v.y1; };
const animalTiles = () => S.zoo.animals.map((a) => { const t = G.tileOf(a.x, a.y); return G.idx(S.park, t.x, t.y); });

// ---------- layout ----------
function fit() {
  V.w = window.innerWidth; V.h = window.innerHeight;
  V.dpr = Math.min(2, window.devicePixelRatio || 1);
  cv.width = Math.round(V.w * V.dpr); cv.height = Math.round(V.h * V.dpr);
  cv.style.width = V.w + 'px'; cv.style.height = V.h + 'px';
  const s = Math.max(0.85, Math.min(1.35, Math.min(V.w / 915, V.h / 412)));
  document.documentElement.style.setProperty('--s', s.toFixed(3));
  document.body.classList.toggle('sheet', V.w < 640);
  clampCam(S.cam, V.w, V.h, MW, MH);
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

function applySettings() {
  V.calm = app.settings.calm || prefReduced;
  A.setMuted(app.settings.muted); setMusic(app.settings.music !== false);
  $('calmTog').checked = app.settings.calm; $('soundTog').checked = !app.settings.muted; $('musicTog').checked = app.settings.music !== false;
}

// ---------- screens ----------
function start() {
  A.initAudio();
  $('title').classList.remove('show');
  document.body.classList.add('playing');
  window.kbSetChromeHidden?.(true);
  app.playing = true;
  if (!S.speed) S.speed = 1;
  updateHud(); refreshPins(0);
  if (!S.story && !app.hints.move) { app.hints.move = 1; setTimeout(() => toast('Drag to look round · pinch or +/− to zoom · tap an animal', false, 3800), 400); }
  goalsChip(S.story); dailyNote();
}
function pause() { if (!app.playing) return; app.prevSpeed = S.speed || app.prevSpeed || 1; S.speed = 0; dailyNote(); $('menu').classList.add('show'); save(); }
function dailyNote() { const d = app.daily; $('dailyNote').textContent = d.streak ? `Daily rescue streak: ${d.streak} day${d.streak > 1 ? 's' : ''} (best ${d.best}).${d.last === today() ? ' Today\'s call answered.' : ' A new call comes each day.'}` : 'A new rescue call comes every day, once your vet hut is built.'; }
function resume() { $('menu').classList.remove('show'); S.speed = app.prevSpeed || 1; }
const coarse = () => matchMedia('(pointer: coarse)').matches;
$('startBtn').addEventListener('click', () => { if (coarse()) window.kbEnterFullscreen?.(document.documentElement); start(); });
let newArmed = 0;
let armedBtn = null;
// a new park or sandbox replaces the saved one: tap twice when there is one
function askNew(btn, sandbox) {
  const label = sandbox ? 'Sandbox' : 'New park';
  if ((hadSave || app.playing) && (armedBtn !== btn || Date.now() - newArmed > 2500)) {
    newArmed = Date.now(); armedBtn = btn; btn.textContent = 'Tap again'; setTimeout(() => (btn.textContent = label), 2500); return false;
  }
  newArmed = 0; armedBtn = null; btn.textContent = label;
  if (app.scene === 'mission') { app.scene = 'park'; MV.m = null; A.engine(null); releaseInput(); document.body.classList.remove('mission'); $('mintro').classList.remove('show'); }
  for (const id of ['brief', 'mresult', 'book', 'sendoff', 'chapter']) $(id).classList.remove('show');
  if (sandbox) newSandbox(); else newPark();
  save(); refreshPins(0); closeCard(); if (UI.tab) setTab(UI.tab, true);
  return true;
}
$('newBtn').addEventListener('click', (e) => { if (askNew(e.currentTarget)) start(); });
$('sandboxBtn').addEventListener('click', (e) => { if (askNew(e.currentTarget, true)) start(); });
$('resetBtn').addEventListener('click', (e) => { if (askNew(e.currentTarget)) resume(); });
$('resetSandBtn').addEventListener('click', (e) => { if (askNew(e.currentTarget, true)) resume(); });
$('resumeBtn').addEventListener('click', resume);
$('menuBtn').addEventListener('click', () => { A.sfx.tap(); pause(); });
$('calmTog').addEventListener('change', (e) => { app.settings.calm = e.target.checked; applySettings(); save(); });
$('soundTog').addEventListener('change', (e) => { app.settings.muted = !e.target.checked; applySettings(); save(); });
$('musicTog').addEventListener('change', (e) => { app.settings.music = e.target.checked; applySettings(); save(); });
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

document.querySelectorAll('.speeds [data-speed]').forEach((b) => b.addEventListener('click', () => { A.sfx.tap(); S.speed = +b.dataset.speed; if (S.speed >= 2) app.did.fast = 1; updateHud(); }));
document.querySelectorAll('#tabs button').forEach((b) => b.addEventListener('click', () => { A.sfx.open(); setTab(b.dataset.tab); app.did[b.dataset.tab + 'Tab'] = 1; if (UI.tab === 'build' && !app.hints.build) { app.hints.build = 1; toast('Drag a piece onto the map · keep dragging for a row', false, 3200); } }));
$('zoomIn').addEventListener('click', () => { A.sfx.tap(); zoomBy(1.35); });
$('zoomOut').addEventListener('click', () => { A.sfx.tap(); zoomBy(1 / 1.35); });
function zoomBy(k) { zoomAt(S.cam, V.w, V.h, MW, MH, S.cam.z * k, V.w / 2, V.h / 2); }

// ---------- selecting ----------
function select(sel) {
  S.sel = sel;
  if (sel) app.did[sel.kind] = 1;
  if (!sel) { closeCard(); S.follow = null; return; }
  if (sel.kind === 'animal') {
    FX.heart(sel.a.x, sel.a.y - SPECIES[sel.a.species].box.h * (sel.a.calf ? 0.4 : 0.65));
    if (Math.random() < 0.35) A.call(sel.a.species); else A.sfx.tap();
  } else A.sfx.tap();
  openCard(sel);
}
UI.onSelect = (a) => {
  if (!a) { select(null); return; }
  if (UI.tab === 'animals') setTab('animals');
  select({ kind: 'animal', a }); S.follow = a;
};
UI.onFollow = (a) => { S.follow = S.follow === a ? null : a; toast(S.follow ? `Following ${a.name}` : 'Stopped following'); };
// buttons in the Visitors and Money tabs and the cards
UI.onAct = (act, arg, sel) => {
  const e = S.econ, step = +arg;
  if (rescueAct(act, arg)) return;
  if (act === 'ticket') { e.ticket = Math.max(TICKET.min, Math.min(TICKET.max, e.ticket + step)); A.sfx.tap(); }
  else if (act === 'price') { const [k, d] = arg.split(':'), sh = SHOP[k]; e.prices[k] = Math.max(sh.min, Math.min(sh.max, e.prices[k] + +d)); A.sfx.tap(); }
  else if (act === 'hire') {
    const p = St.hire(S.crew, S.park, arg);
    if (!p) { A.sfx.no(); toast('No room for more staff', true); return; }
    A.sfx.place(); toast(`${p.name} joins as a ${STAFF[arg].name.toLowerCase()}: $${STAFF[arg].wage} a day`, false, 2400); redrawPanel();
  } else if (act === 'fire' || act === 'dismiss') {
    const p = act === 'fire' ? St.fire(S.crew, arg) : (S.crew.list.splice(S.crew.list.indexOf(sel.p), 1)[0]);
    if (!p) return;
    A.sfx.undo(); toast(`${p.name} has left`);
    if (act === 'dismiss') select(null);
    redrawPanel();
  } else if (act === 'loan') {
    const r = arg === 'take' ? E.takeLoan(e, S.park) : E.repayLoan(e, S.park);
    if (!r.ok) { A.sfx.no(); toast(r.why, true); return; }
    A.sfx.coin(); toast(arg === 'take' ? `Borrowed $${ECON.loan.size.toLocaleString('en-US')}` : 'Loan repaid'); redrawPanel();
  } else if (act === 'buy') {
    const r = G.buyPlot(S.park, arg);
    if (!r.ok) { A.sfx.no(); toast(r.why, true); return; }
    E.note(e, 'land', -r.cost);
    A.fanfare(); toast(`${PLOTS[arg].name} is yours: build there now`, false, 3200);
    const P = PLOTS[arg]; if (P.sign) { const c = G.center(P.sign.x, P.sign.y); FX.sparkle(c.x, c.y - 20, 12); FX.pop(c.x, c.y - 40, 'Sold!', '#7fc24a'); }
    select(null); afterChange();
  } else if (act === 'repair') {
    const i = G.idx(S.park, sel.x, sel.y), worn = S.park.wear[i];
    if (worn < 0.05) { toast('It is in good repair'); return; }
    const tiles = Z.mend(S.park, i, 0) || 1, cost = Math.round(tiles * ECON.repair);
    E.book(e, S.park, 'repair', -cost);
    const c = G.center(sel.x, sel.y); FX.puff(c.x, c.y + 8, 8, '#c9a97a'); FX.pop(c.x, c.y - 16, `−$${cost}`, '#ffb4a6'); A.sfx.fence();
    afterChange();
  }
  refreshPanel();
};
UI.onRemove = (sel) => {
  if (sel.kind === 'vet' && S.rescue.ward.length) { A.sfx.no(); toast('Patients are recovering in it: move or release them first', true, 2600); return; }
  const r = G.remove(S.park, sel.x, sel.y, animalTiles());
  if (!r.ok) { A.sfx.no(); toast(r.why, true); return; }
  E.note(S.econ, 'build', r.refund);
  const c = G.center(sel.x + (sel.w - 1) / 2, sel.y + (sel.h - 1) / 2);
  FX.puff(c.x, c.y + 6, 10); FX.pop(c.x, c.y, `+$${r.refund}`, '#7fc24a'); A.sfx.thud();
  select(null); afterChange();
};
// clear one bush, tree or boulder from its card
UI.onClear = (sel) => { commit('clear', [{ x: sel.x, y: sel.y }]); select(null); };
UI.onUndo = () => {
  const r = G.undo(S.park, animalTiles());
  if (!r.ok) { A.sfx.no(); toast(r.why, true); return; }
  A.sfx.undo();
  E.note(S.econ, 'build', r.action.type === 'place' ? r.action.cost : -r.action.refund);
  const c0 = r.action.cells[0]; if (c0) { const c = G.center(c0.x, c0.y); FX.puff(c.x, c.y + 6, 6, '#fff6df'); }
  if (S.sel && S.sel.kind !== 'animal') select(null);
  afterChange();
};
UI.onTool = (id) => { S.tool = id; S.ghost = null; refreshTray(); };
UI.onArrive = (species) => {
  setTab(null);
  S.placing = { kind: 'arrive', species };
  A.sfx.open();
  toast(`Tap a closed habitat for the ${SPECIES[species].plural} · Esc to cancel`, false, 4000);
};
UI.onMove = (a) => {
  select(null);
  S.placing = { kind: 'move', a };
  A.sfx.open();
  toast(`Tap the habitat to move ${a.name} to`, false, 4000);
};
UI.onRefill = (o) => {
  const cost = FEEDER.refillCost[o.kind];
  if (o.fill > 0.95) { toast('It is full'); return; }
  if (S.park.money < cost) { A.sfx.no(); toast('Not enough money', true); return; }
  E.book(S.econ, S.park, 'feed', -cost); o.fill = 1;
  const c = G.center(o.x, o.y); FX.puff(c.x, c.y, 6, '#e9c35a'); FX.pop(c.x, c.y - 20, `−$${cost}`, '#ffb4a6'); A.sfx.place();
  afterChange();
};
// a tap while choosing a habitat for arrivals or a move
function placeTap(p) {
  const pl = S.placing, t = tileAtScreen(p), R = S.park.regions;
  if (!G.inMap(S.park, t.x, t.y)) return;
  const reg = R.id[G.idx(S.park, t.x, t.y)];
  if (reg < 0 || R.open[reg]) { A.sfx.no(); toast('That ground is open: tap inside a closed ring of fence', true, 2200); return; }
  S.placing = null;
  const at = G.idx(S.park, t.x, t.y);
  if (pl.kind === 'patient') {
    const g = RS.placePatient(S.rescue, S.zoo, S.park, pl.a, reg, S.time);
    if (!g) { A.sfx.no(); return; }
    for (const a of g) { FX.puff(a.x, a.y, 6); FX.heart(a.x, a.y - 16); }
    A.call(pl.a.species);
    toast(`${pl.a.name} moves into ${habitatName(reg)}`, false, 2400);
    select({ kind: 'animal', a: pl.a });
  } else if (pl.kind === 'arrive') {
    const fee = E.transferFee(pl.species);
    if (S.park.money < fee) { A.sfx.no(); toast('Not enough money for the transfer', true); return; }
    const made = Z.arrive(S.park, S.zoo, pl.species, reg, { at, origin: 'arrival' });
    if (!made.length) { A.sfx.no(); toast('No room for more animals', true); return; }
    for (const a of made) FX.puff(a.x, a.y, 6);
    E.book(S.econ, S.park, 'transfer', -fee);
    A.call(pl.species);
    toast(`${made.length} ${SPECIES[pl.species].plural} arrive in ${habitatName(reg)}`, false, 2200);
    select({ kind: 'animal', a: made[0] });
  } else {
    const g = Z.moveTo(S.park, S.zoo, pl.a, reg);
    if (!g) { A.sfx.no(); return; }
    for (const a of g) FX.puff(a.x, a.y, 6);
    A.sfx.place();
    select({ kind: 'animal', a: pl.a });
  }
  afterChange();
}
function afterChange() { updateHud(); refreshTray(); S.extraPins = storyPins(); refreshPins(0); goalsChip(S.story); save(); }

// ---------- rescues ----------
// buttons in the cards and the Animals tab that are about rescues
function rescueAct(act, arg) {
  const R = S.rescue;
  if (act === 'book') { A.sfx.open(); openBook(R, S.zoo, habitatName); return true; }
  if (act === 'story') { A.sfx.open(); openBook(R, S.zoo, habitatName, +arg); return true; }
  if (act === 'pmove') {
    const a = R.ward.find((b) => b.id === +arg); if (!a) return true;
    select(null); setTab(null);
    S.placing = { kind: 'patient', a }; A.sfx.open();
    toast(`Tap a closed habitat for ${a.name} · Esc to cancel`, false, 4000);
    return true;
  }
  if (act === 'release') {
    const a = R.ward.find((b) => b.id === +arg) || S.zoo.animals.find((b) => b.id === +arg); if (!a) return true;
    const why = RS.cannotRelease(a, R);
    if (why) { A.sfx.no(); toast(why, true, 2600); return true; }
    const page = RS.pageOf(R, a);
    const g = RS.release(R, S.zoo, S.econ, a, S.sky.day);
    if (!g) return true;
    if (S.sel && g.includes(S.sel.a)) select(null);
    if (g.includes(S.follow)) S.follow = null;
    if (!g[0].ward) for (const b of g) { FX.puff(b.x, b.y, 8); FX.heart(b.x, b.y - 18); }
    A.fanfare();
    openSendoff(g, page && page.place);
    afterChange(); redrawPanel(); if (UI.tab === 'animals') setTab('animals', true);
    return true;
  }
  return false;
}
// the call: open its briefing (the park pauses while you read it)
function openCall() {
  const R = S.rescue, c = R.call; if (!c || app.scene !== 'park') return;
  A.sfx.open(); app.did.brief = 1;
  app.briefSpeed = S.speed || app.briefSpeed || 1; S.speed = 0; updateHud();
  openBrief(c, RS.blocked(R, S.park, S.zoo, c));
}
RU.onBrief = openCall;
RU.onNo = () => { RS.decline(S.rescue, S.time); S.speed = app.briefSpeed || 1; updateHud(); syncBanner(); };
RU.onBuild = () => {
  const why = RS.blocked(S.rescue, S.park, S.zoo, S.rescue.call);
  S.speed = app.briefSpeed || 1;
  UI.page = 'rescue'; setTab('build', true); UI.onTool(why === 'ranger' ? 'ranger' : 'vet');
  toast(`${why === 'ranger' ? 'Ranger post' : 'Vet hut'}: drag it onto the map beside a trail`, false, 3200);
};
RU.onGo = () => {
  const c = RS.accept(S.rescue, S.park, S.zoo, S.econ);
  if (!c) { A.sfx.no(); return; }
  closeBrief(); A.sfx.coin(); syncBanner();
  startMission(c);
};
function startMission(call) {
  select(null); setTab(null); S.tool = null; S.ghost = null; S.placing = null; S.follow = null;
  curtain(`Heading out to ${call.place}…`, () => {
    const m = makeMission(call);
    app.scene = 'mission'; app.mres = null; app.mAcc = 0; app.mHudT = 0;
    FX.clearFx();
    setupMission(m);
    document.body.classList.add('mission');
    $('mintroT').textContent = MISSIONS[call.type].verb.toUpperCase();
    $('mintroS').textContent = MISSIONS[call.type].hint;
    $('mintro').classList.add('show');
    missionHud(); syncBanner(); save();
  });
}
// one frame of a mission: the rules at 60 a second, the camera, the sound
const MSTEP = 1 / 60;
function missionFrame(dt) {
  const m = MV.m;
  if ($('menu').classList.contains('show')) { A.engine(null); return; }
  if (MV.intro > 0) {
    MV.intro -= dt;
    if (MV.intro <= 0) { $('mintro').classList.remove('show'); if (!app.hints.drive) { app.hints.drive = 1; toast('Drag on the left to drive · the button on the right acts', false, 3200); } }
  } else if (!m.done) {
    const inp = missionInput();
    app.mAcc += dt; let n = 0;
    while (app.mAcc >= MSTEP && n < 6) { stepMission(m, inp, MSTEP); inp.press = false; app.mAcc -= MSTEP; n++; }
    if (n >= 6) app.mAcc = 0;
    A.engine(0.25 + Math.min(1, m.jeep.speed / JEEP.max) * 0.75);
  } else {
    A.engine(null);
    MV.endT += dt;
    if (MV.endT > 1.4 && !app.mres) endMission(m);
  }
  missionEvents(m);
  music(null, 'mission');
  FX.updateFx(dt);
  followCam(dt);
  app.mHudT -= dt; if (app.mHudT <= 0) { app.mHudT = 0.1; missionHud(); }
}
function endMission(m) {
  releaseInput();
  const res = RS.finish(S.rescue, S.zoo, S.econ, S.park, m.out, S.time);
  // today's call: a bonus and the streak when it goes well (one try a day)
  const dk = m.out.call && m.out.call.daily;
  if (dk) {
    app.daily.offered = dk;
    if (m.out.ok) { RS.dailyDone(app.daily, dk); E.book(S.econ, S.park, 'donations', DAILY.bonus); res.donation += DAILY.bonus; res.daily = app.daily.streak; }
  }
  app.mres = { out: m.out, res };
  openResult(m.out, res);
  save();
}
RU.onHome = () => {
  const { res } = app.mres || { res: { patients: [] } };
  curtain(res.patients.length ? 'Home to the sanctuary' : 'Back at the sanctuary', () => {
    app.scene = 'park'; MV.m = null; FX.clearFx();
    document.body.classList.remove('mission');
    if (res.patients.length) driveHome(res.patients);
    S.speed = app.briefSpeed || 1;
    afterChange(); syncBanner();
  });
};
$('mquit').addEventListener('click', () => {
  const m = MV.m; if (!m || m.done) return;
  const b = $('mquit');
  if (b.dataset.armed && Date.now() - +b.dataset.armed < 2500) { delete b.dataset.armed; abandon(m); return; }
  b.dataset.armed = Date.now(); A.sfx.tap(); toast('Tap ✕ again to give up and head home', false, 2400);
});
bindMissionInput();

// The jeep brings the patients home: in at the gate, along the trail to
// the vet hut. They are hidden from the yard until it arrives.
function driveHome(patients) {
  const net = trailNet(S.park), f = field(net, 'vet'), vet = RS.vetHut(S.park);
  const done = () => { S.home = null; if (S.follow && S.follow.jeep) S.follow = null; arrived(patients, vet); };
  if (!vet || net.gate < 0 || f[net.gate] < 0) { done(); return; }
  const c = tileCentre(net, net.gate);
  S.home = { jeep: true, x: c.x - 40, y: c.y + 6, face: 1, wheel: 0, speed: 120, bump: 0, tn: net.gate, f, net, ids: new Set(patients.map((a) => a.id)), done, t: 0 };
  S.follow = S.home;
}
function stepHome(dt) {
  const h = S.home; if (!h) return;
  h.t += dt;
  if (h.net !== trailNet(S.park) || h.t > 40) { h.done(); return; } // the trail changed under it, or something is in the way
  const c = tileCentre(h.net, h.tn), tx = c.x, ty = c.y + 6, dx = tx - h.x, dy = ty - h.y, d = Math.hypot(dx, dy), step = h.speed * dt;
  if (Math.abs(dx) > 2) h.face = dx > 0 ? 1 : -1;
  h.wheel += (step / 7) * h.face;
  if (Math.random() < dt * 3 && !V.calm) FX.dust(h.x - h.face * 16, h.y, h.face);
  if (d > step) { h.x += (dx / d) * step; h.y += (dy / d) * step; return; }
  h.x = tx; h.y = ty;
  const nx = downhill(h.net, h.f, h.tn, Math.random);
  if (nx < 0) { h.done(); return; }
  h.tn = nx;
}
function arrived(patients, vet) {
  if (vet) { const p = G.center(vet.x + 2, vet.y + 1); FX.heart(p.x, p.y - 20); FX.sparkle(p.x, p.y - 10, 8); FX.pop(p.x, p.y - 40, 'Home!', '#7fc24a'); }
  A.sfx.coin(); A.call(patients[0].species);
  const names = patients.map((a) => a.name);
  toast(`${names.length > 1 ? `${names.slice(0, -1).join(', ')} and ${names.at(-1)} are` : `${names[0]} is`} settling into the vet hut`, false, 3000);
  if (vet) select({ kind: 'vet', obj: vet, x: vet.x, y: vet.y, w: vet.w, h: vet.h });
  refreshPins(0);
}

// ---------- placing ----------
function commit(tool, cells) {
  const r = G.place(S.park, tool, cells, animalTiles());
  S.ghost = null;
  if (!r.placed.length) { A.sfx.no(); toast(/^A (tree|bush|boulder)$/.test(r.why) ? `${r.why} in the way: clear it with Clear land (Build › Trails & fences), or tap it` : r.why || 'Can\'t build there', true, 3000); return; }
  E.note(S.econ, 'build', -r.cost);
  const t = TOOLS[tool];
  for (const c of r.placed) { const p = G.center(c.x + (t.w - 1) / 2, c.y + (t.h - 1) / 2); FX.puff(p.x, p.y + 8, t.obj ? 12 : 5); }
  const last = r.placed[r.placed.length - 1], lp = G.center(last.x + (t.w - 1) / 2, last.y);
  FX.pop(lp.x, lp.y, `−$${r.cost}`, '#ffb4a6');
  if (t.clear) A.sfx.thud(); else if (t.group === 'water' && tool !== 'hay' && tool !== 'browse') { FX.sparkle(lp.x, lp.y, 8); A.sfx.splash(); } else if (t.line && tool !== 'path') A.sfx.fence(); else A.sfx.place();
  // building close by startles the animals there
  const mid = G.center(r.placed[0].x, r.placed[0].y);
  const spooked = Z.startle(S.park, S.zoo, mid.x, mid.y, 3 * TILE);
  if (spooked) setTimeout(() => A.call(spooked), 200);
  if (t.line && tool !== 'path' && !app.hints.ring) { app.hints.ring = 1; toast('Close a ring of fence to make a new habitat', false, 2800); }
  afterChange();
}

// ---------- input ----------
const ptrs = new Map();
let gest = null, vel = { x: 0, y: 0 };
const screenPt = (e) => ({ x: e.clientX, y: e.clientY });
const tileAtScreen = (p) => { const w = toWorld(S.cam, V.w, V.h, p.x, p.y); return G.tileOf(w.x, w.y); };
function toolCells(tool, a, b) {
  const t = TOOLS[tool];
  if (t.line) return G.lineCells(a, b);
  if (t.area) return G.areaCells(a, b);
  return [{ x: b.x - Math.floor((t.w - 1) / 2), y: b.y }];
}
function startPinch() {
  const [p, q] = [...ptrs.values()];
  gest = { type: 'pinch', d0: Math.hypot(p.x - q.x, p.y - q.y) || 1, z0: S.cam.z, m: { x: (p.x + q.x) / 2, y: (p.y + q.y) / 2 } };
  S.ghost = null; S.follow = null;
}

cv.addEventListener('pointerdown', (e) => {
  if (!app.playing) return;
  A.initAudio();
  cv.setPointerCapture(e.pointerId);
  ptrs.set(e.pointerId, screenPt(e));
  vel = { x: 0, y: 0 };
  if (ptrs.size === 2) { startPinch(); return; }
  if (ptrs.size > 2) return;
  const p = screenPt(e);
  if (S.tool) {
    const t0 = tileAtScreen(p);
    gest = { type: 'paint', id: e.pointerId, a: t0, b: t0, p };
    ghostPlan(S.tool, toolCells(S.tool, t0, t0), p);
  } else gest = { type: 'pan', id: e.pointerId, last: p, start: p, moved: false, t: performance.now() };
});
cv.addEventListener('pointermove', (e) => {
  if (!ptrs.has(e.pointerId)) return;
  const p = screenPt(e);
  ptrs.set(e.pointerId, p);
  if (!gest) return;
  if (gest.type === 'pinch' && ptrs.size >= 2) {
    const [a, b] = [...ptrs.values()];
    const d = Math.hypot(a.x - b.x, a.y - b.y), m = { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 };
    zoomAt(S.cam, V.w, V.h, MW, MH, gest.z0 * (d / gest.d0), m.x, m.y);
    S.cam.x -= (m.x - gest.m.x) / S.cam.z; S.cam.y -= (m.y - gest.m.y) / S.cam.z; gest.m = m;
    clampCam(S.cam, V.w, V.h, MW, MH);
  } else if (gest.type === 'pan' && e.pointerId === gest.id) {
    if (!gest.moved && Math.hypot(p.x - gest.start.x, p.y - gest.start.y) > 8) { gest.moved = true; S.follow = null; }
    if (gest.moved) {
      const now = performance.now(), dt = Math.max(1, now - gest.t) / 1000;
      const dx = (p.x - gest.last.x) / S.cam.z, dy = (p.y - gest.last.y) / S.cam.z;
      S.cam.x -= dx; S.cam.y -= dy; clampCam(S.cam, V.w, V.h, MW, MH);
      vel = { x: lerpV(vel.x, -dx / dt, 0.4), y: lerpV(vel.y, -dy / dt, 0.4) };
      gest.last = p; gest.t = now;
    }
  } else if (gest.type === 'paint' && e.pointerId === gest.id) {
    gest.p = p;
    const b = tileAtScreen(p);
    if (b.x !== gest.b.x || b.y !== gest.b.y || !S.ghost) { gest.b = b; ghostPlan(S.tool, toolCells(S.tool, gest.a, b), p); }
    else S.ghost.finger = p;
  }
});
const lerpV = (a, b, t) => a + (b - a) * t;
function endPointer(e, cancelled) {
  if (!ptrs.has(e.pointerId)) return;
  ptrs.delete(e.pointerId);
  if (!gest) return;
  if (gest.type === 'pinch') {
    if (ptrs.size === 1) { const [id, p] = [...ptrs.entries()][0]; gest = { type: 'pan', id, last: p, start: p, moved: true, t: performance.now() }; }
    else if (!ptrs.size) gest = null;
    vel = { x: 0, y: 0 };
    return;
  }
  if (gest.type === 'pan' && e.pointerId === gest.id) {
    if (!gest.moved && !cancelled) tap(gest.start);
    if (performance.now() - gest.t > 80) vel = { x: 0, y: 0 };
    gest = null;
  } else if (gest.type === 'paint' && e.pointerId === gest.id) {
    if (!cancelled) commit(S.tool, toolCells(S.tool, gest.a, gest.b));
    S.ghost = null; gest = null;
  }
}
cv.addEventListener('pointerup', (e) => endPointer(e, false));
cv.addEventListener('pointercancel', (e) => endPointer(e, true));
cv.addEventListener('wheel', (e) => { e.preventDefault(); if (!app.playing) return; zoomAt(S.cam, V.w, V.h, MW, MH, S.cam.z * Math.exp(-e.deltaY * 0.0015), e.clientX, e.clientY); }, { passive: false });

function tap(p) {
  if (S.placing) { placeTap(p); return; }
  const h = hitTest(p.x, p.y);
  if (!h) {
    if (S.sel) { select(null); return; }
    // empty ground inside a habitat: its card
    const t = tileAtScreen(p), R = S.park.regions;
    if (G.inMap(S.park, t.x, t.y)) {
      const reg = R.id[G.idx(S.park, t.x, t.y)];
      if (reg >= 0 && !R.open[reg]) select({ kind: 'habitat', region: reg });
      else if (!G.owns(S.park, t.x, t.y) && S.park.terrain[G.idx(S.park, t.x, t.y)] !== T.WATER) select({ kind: 'plot', id: G.plotId(S.park, t.x, t.y) });
    }
    return;
  }
  if (h.kind === 'pin' && h.pin.id === 'call') { openCall(); return; }
  if (h.kind === 'pin' && h.pin.plot) { select({ kind: 'plot', id: h.pin.plot }); return; }
  if (h.kind === 'pin' && h.pin.onTap) { h.pin.onTap(); return; }
  if (h.kind === 'pin') { if (h.pin.a) { select({ kind: 'animal', a: h.pin.a }); S.follow = h.pin.a; } else if (h.pin.obj) { const o = h.pin.obj; select({ kind: o.kind, obj: o, x: o.x, y: o.y, w: o.w, h: o.h }); } return; }
  if (h.kind === 'animal') { if (S.sel && S.sel.a === h.a) { FX.heart(h.a.x, h.a.y - 10); return; } select({ kind: 'animal', a: h.a }); return; }
  select(h);
}

// dragging a piece from the tray onto the map
$('tray').addEventListener('pointerdown', (e) => {
  const b = e.target.closest('.tool'); if (!b) return;
  A.initAudio();
  e.preventDefault();
  b.setPointerCapture(e.pointerId);
  gest = { type: 'tray', id: e.pointerId, tool: b.dataset.tool, start: screenPt(e), moved: false, btn: b };
});
$('tray').addEventListener('pointermove', (e) => {
  if (!gest || gest.type !== 'tray' || e.pointerId !== gest.id) return;
  const p = screenPt(e);
  if (!gest.moved && Math.hypot(p.x - gest.start.x, p.y - gest.start.y) > 10) { gest.moved = true; S.tool = gest.tool; refreshTray(); A.sfx.tap(); }
  if (!gest.moved) return;
  gest.p = p;
  const over = document.elementFromPoint(p.x, p.y);
  if (over === cv) { const t = tileAtScreen(p); ghostPlan(gest.tool, toolCells(gest.tool, t, t), p); }
  else S.ghost = null;
});
function endTray(e, cancelled) {
  if (!gest || gest.type !== 'tray' || e.pointerId !== gest.id) return;
  const g = gest; gest = null;
  if (!g.moved) {
    // a tap on a piece arms it (or puts it away)
    S.tool = S.tool === g.tool ? null : g.tool; S.ghost = null; refreshTray(); A.sfx.tap();
    if (S.tool) toast(`${TOOLS[S.tool].name}: ${TOOLS[S.tool].clear ? "drag over bushes, trees and boulders to clear them" : "drag on the map to build"} · two fingers to move`, false, 2400);
    return;
  }
  const over = !cancelled && g.p && document.elementFromPoint(g.p.x, g.p.y) === cv;
  if (over && S.ghost) commit(g.tool, S.ghost.cells.map((c) => ({ x: c.x, y: c.y })));
  S.ghost = null;
}
$('tray').addEventListener('pointerup', (e) => endTray(e, false));
$('tray').addEventListener('pointercancel', (e) => endTray(e, true));

window.addEventListener('keydown', (e) => {
  if (!app.playing) return;
  if (app.scene === 'mission') { if (e.code === 'Escape' || e.code === 'KeyP') { if ($('menu').classList.contains('show')) resume(); else pause(); } return; }
  if (isOpen('brief') || isOpen('book') || isOpen('sendoff') || isOpen('mresult') || chapterOpen()) return;
  if (e.code === 'Escape') { if (S.placing) { S.placing = null; toast('Cancelled'); } else if (S.tool) UI.onTool(null); else if (S.sel) select(null); else pause(); }
  else if (e.code === 'Space') { e.preventDefault(); S.speed = S.speed ? 0 : app.prevSpeed || 1; if (S.speed) app.prevSpeed = S.speed; updateHud(); }
  else if (e.key >= '1' && e.key <= '3') { S.speed = +e.key; updateHud(); }
  else if ((e.ctrlKey || e.metaKey) && e.code === 'KeyZ') UI.onUndo();
  else if (e.key === '+' || e.key === '=') zoomBy(1.25);
  else if (e.key === '-') zoomBy(0.8);
});

// how much water is in view, 0..1, for the ambience
function waterInView() {
  const v = viewRect(), p = S.park; let n = 0, all = 0;
  for (let y = v.ty0; y <= v.ty1; y += 2) for (let x = v.tx0; x <= v.tx1; x += 2) { all++; const i = G.idx(p, x, y); if (p.terrain[i] === T.WATER || p.build[i] === B.POOL || p.build[i] === B.TROUGH) n++; }
  return Math.min(1, (n / Math.max(1, all)) * 5);
}
// the screen point at the middle of a tile (for the test handle)
function toScreenTile(x, y) { const c = G.center(x, y); return { x: (c.x - S.cam.x) * S.cam.z + V.w / 2, y: (c.y - S.cam.y) * S.cam.z + V.h / 2 }; }

// ---------- loop ----------
const STEP = 1 / 30;
let last = performance.now(), acc = 0, hudT = 0;
function frame(now) {
  const dt = Math.min(0.05, (now - last) / 1000); last = now;
  V.t += dt;
  if (app.playing && app.scene === 'mission' && MV.m) {
    missionFrame(dt);
    drawMission(dt);
    requestAnimationFrame(frame);
    return;
  }
  if (app.playing) {
    acc += dt * S.speed;
    let n = 0;
    while (acc >= STEP && n < 8) { tick(STEP); acc -= STEP; n++; }
    if (n >= 8) acc = 0;
    // camera: glide, follow, and nudge along while building near an edge
    if (!gest && (Math.abs(vel.x) > 1 || Math.abs(vel.y) > 1)) { S.cam.x += vel.x * dt; S.cam.y += vel.y * dt; vel.x *= Math.pow(0.04, dt); vel.y *= Math.pow(0.04, dt); clampCam(S.cam, V.w, V.h, MW, MH); }
    if (S.follow) { S.cam.x += (S.follow.x - S.cam.x) * Math.min(1, dt * 3); S.cam.y += (S.follow.y - 20 - S.cam.y) * Math.min(1, dt * 3); clampCam(S.cam, V.w, V.h, MW, MH); }
    const fp = gest && (gest.type === 'paint' || gest.type === 'tray') && gest.p;
    if (fp) {
      const m = 44, sp = 320 / S.cam.z * dt;
      const dx = fp.x < m ? -sp : fp.x > V.w - m ? sp : 0, dy = fp.y < m + 40 ? -sp : fp.y > V.h - m ? sp : 0;
      if ((dx || dy) && gest.type === 'paint') { S.cam.x += dx; S.cam.y += dy; clampCam(S.cam, V.w, V.h, MW, MH); const b = tileAtScreen(fp); gest.b = b; ghostPlan(S.tool, toolCells(S.tool, gest.a, b), fp); }
    }
    if (S.home && S.speed) stepHome(dt * Math.min(2, S.speed));
    drainEvents(dt);
    FX.updateFx(dt);
    app.pinT -= dt; if (app.pinT <= 0) { app.pinT = 0.5; S.extraPins = storyPins(); refreshPins(app.simDt); app.simDt = 0; }
    app.waterT -= dt; if (app.waterT <= 0) { app.waterT = 1; app.near.water = waterInView(); }
    A.ambience(S.sky, app.near, dt);
    music({ level: wellness(), night: S.sky.night, wet: S.sky.wet, drought: S.sky.drought, dawn: Math.max(0, 1 - Math.abs(S.sky.tod - 0.28) / 0.05) });
    sayTick(dt); showChapters();
    app.tutT -= dt; if (app.tutT <= 0) { app.tutT = 0.5; tutor(); checkDaily(); goalsChip(S.story); }
    hudT -= dt; if (hudT <= 0) { hudT = 0.25; updateHud(); }
    app.saveT += dt; if (app.saveT > 20) { app.saveT = 0; save(); }
  } else {
    // behind the title: the herd carries on, the camera drifts
    acc += dt; while (acc >= STEP) { tick(STEP); acc -= STEP; }
    S.crowd.events.length = 0; S.crew.events.length = 0; S.rescue.events.length = 0;
    if (!prefReduced) S.cam.x += Math.sin(V.t * 0.1) * dt * 6;
    clampCam(S.cam, V.w, V.h, MW, MH);
  }
  drawScene(dt);
  requestAnimationFrame(frame);
}

// ---------- boot ----------
let hadSave = loadOrNew();
applySettings();
warmSprites();
fit();
$('startBtn').textContent = hadSave ? 'Continue' : 'Start';
$('title').classList.add('show');
updateHud();
requestAnimationFrame(frame);

// Test handle for headless checks and bots; nothing in the game uses it.
window.safari = {
  S, G, Z, app, V, TILE, MW, MH, skyAt,
  start, pause, resume, save, newPark, newSandbox, select, V3, St, E,
  hire: (kind) => UI.onAct('hire', kind), act: (a, arg) => UI.onAct(a, arg, S.sel), setTab, commit, fit, refreshPins,
  place: (tool, cells) => commit(tool, cells),
  undo: () => UI.onUndo(),
  remove: (x, y) => UI.onRemove({ ...G.thingAt(S.park, x, y) }),
  setTool: (id) => UI.onTool(id),
  ghost: (tool, a, b, finger) => ghostPlan(tool, toolCells(tool, a, b), finger),
  clearGhost: () => { S.ghost = null; },
  lookAt: (x, y, z) => { S.cam.x = x; S.cam.y = y; if (z) S.cam.z = z; clampCam(S.cam, V.w, V.h, MW, MH); },
  step: (sec) => { for (let t = 0; t < sec; t += STEP) tick(STEP); refreshPins(app.simDt); app.simDt = 0; },
  setTime: (t) => { S.time = t; setSky(); },
  arrive: (species, x, y) => { S.placing = { kind: 'arrive', species }; const s = toScreenTile(x, y); placeTap(s); return S.zoo.animals.length; },
  move: (a, x, y) => { S.placing = { kind: 'move', a }; placeTap(toScreenTile(x, y)); },
  refill: (o) => UI.onRefill(o),
  placing: () => S.placing,
  minZoom: () => minZoom(V.w, V.h, MW, MH), ZOOM_MAX,
  RS, MV, openCall, startMission, rescueAct, driveHome,
  // bring the next call in now (moving the clock to open hours if need be)
  call: () => {
    const R = S.rescue;
    if (!R.call && !R.active) {
      const tod = S.sky.tod;
      if (tod < 0.33 || tod > 0.65) { S.time = RS.timeAt(S.sky.day + (tod > 0.65 ? 1 : 0), 0.4); setSky(); }
      R.next = 0; RS.stepRescue(R, S.park, S.zoo, S.crew, S.econ, 0, S.time);
    }
    syncBanner(); refreshPins(0); return R.call;
  },
  mission: () => MV.m,
  ST, SE, story: () => S.story, storyStep: () => ST.stepStory(S.story, storyCtx(), 1, S.time), today, checkDaily, tutor, chapters: () => app.chQueue,
};
