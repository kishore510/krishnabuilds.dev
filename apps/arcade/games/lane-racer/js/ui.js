// The DOM screens: title, the town stop (pick your next road), the Road
// Atlas, the garage, pause, settings and the trip's result.
import { TOWNS, ROADS, CARS, REGIONS, townById, roadById, tierOf, carById, PX_PER_M } from './data.js';
import { app, SAVE, persist, postcards, roadsDriven, carOpen } from './save.js';
import * as A from './audio.js';
import * as R from './trip.js';
import { S, startTrip, startLeg, hint } from './world.js';
import { V, OUT, ell, line, roundRect, hexA } from './gfx.js';
import { drawPostcard, drawCar } from './art.js';

const $ = (id) => document.getElementById(id);
const fmt = (n) => Math.round(Number(n)).toLocaleString('en-GB');

export function showScreen(id) {
  document.querySelectorAll('.screen').forEach((s) => s.classList.toggle('show', s.id === id));
  if (id) app.screen = id;
}
let wiping = false;
function wipe(fn) {
  if (V.reduced || wiping) { fn(); return; }
  wiping = true; const w = $('wipe'); w.className = 'close';
  setTimeout(() => { fn(); w.className = 'open'; setTimeout(() => { w.className = ''; wiping = false; }, 360); }, 260);
}
export function setPlayUI(on) {
  $('topBtns').style.display = on ? 'flex' : 'none';
  document.body.classList.toggle('playing', on);
  window.kbSetChromeHidden?.(on);
  if (!on) { $('hint').classList.remove('show'); $('toast').classList.remove('show'); const th = $('tapHint'); if (th) th.style.display = 'none'; }
}
// portrait fullscreen (owner's rule: every game takes the whole screen); must run inside the click
function goFullscreen() { if (!document.fullscreenElement) window.kbEnterFullscreen?.(document.documentElement); }
function menuMusic(id) { A.initAudio(); A.engineOff(); if (A.getSongMode() !== 'menu' || A.songId() !== (id || 'title')) A.startSong(id || 'title', 'menu'); }
// draw into a small canvas at 2x
function paint(cv, fn) {
  // the size comes from the markup once: setting cv.width below rewrites the attribute
  if (!cv.dataset.w) { cv.dataset.w = cv.getAttribute('width'); cv.dataset.h = cv.getAttribute('height'); }
  const R2 = 2, w = +cv.dataset.w, h = +cv.dataset.h;
  cv.width = w * R2; cv.height = h * R2; cv.style.width = `calc(${w}px * var(--s, 1))`; cv.style.height = `calc(${h}px * var(--s, 1))`;
  const c = cv.getContext('2d'), save = V.ctx; V.ctx = c; c.scale(R2, R2); fn(w, h); V.ctx = save;
}

// ---------- title ----------
export function openTitle() {
  setPlayUI(false); showScreen('title'); app.paused = false; S.trip = null;
  const car = carById[SAVE.car];
  $('playBtn').innerHTML = `Drive!<small>${car.name}</small>`;
  $('titleBest').textContent = SAVE.best ? `Best trip ${fmt(SAVE.best)}${SAVE.arrivals ? ` · reached the sea ${SAVE.arrivals}×` : ''}` : 'Five roads from Millbrook to the sea. Choose them well.';
  $('atlasBtn').querySelector('small').textContent = `${postcards(SAVE)}/9 postcards`;
  $('garageBtn').querySelector('small').textContent = `${CARS.filter((c) => carOpen(SAVE, c.id)).length}/${CARS.length} cars`;
}
$('playBtn').addEventListener('click', () => { goFullscreen(); A.initAudio(); A.sfx.ui(); beginTrip(); });
$('atlasBtn').addEventListener('click', () => { menuMusic(); A.sfx.ui(); openAtlas('title'); });
$('garageBtn').addEventListener('click', () => { menuMusic(); A.sfx.ui(); openGarage('title'); });
$('settingsBtn').addEventListener('click', () => { menuMusic(); buildSliders($('settings').querySelector('.sliders')); showScreen('settings'); });
$('settingsDone').addEventListener('click', () => { persist(); showScreen('title'); });
function buildSliders(el) {
  el.innerHTML = `<label for="sMusic">Music</label><input id="sMusic" type="range" min="0" max="1" step="0.05" value="${SAVE.music}">
    <label for="sSfx">Sound effects</label><input id="sSfx" type="range" min="0" max="1" step="0.05" value="${SAVE.sfx}">
    <label for="sReduced">Calm effects</label><input id="sReduced" type="checkbox" ${SAVE.reduced ? 'checked' : ''}>`;
  const apply = () => { SAVE.music = +el.querySelector('#sMusic').value; SAVE.sfx = +el.querySelector('#sSfx').value; SAVE.reduced = el.querySelector('#sReduced').checked; V.reduced = SAVE.reduced || V.prefReduced; A.setVolumes(SAVE.music, SAVE.sfx); persist(); };
  el.querySelectorAll('input').forEach((i) => i.addEventListener('input', apply));
}

// ---------- a trip: the town stop between legs ----------
export function beginTrip(seed) {
  startTrip(SAVE.car, seed);
  S.onLegEnd = openTown; S.onTripEnd = endTrip;
  wipe(() => openTown(S.trip));
}
export function openTown(trip) {
  setPlayUI(false); app.screen = 'town'; app.paused = false;
  const town = townById[trip.town], first = trip.route.length === 0;
  menuMusic(first ? 'title' : 'town');
  const fresh = S.newTowns.includes(town.id) && !first;
  $('townName').textContent = town.name;
  $('townBlurb').textContent = town.blurb;
  $('townKicker').textContent = first ? 'Your trip starts here' : `Leg ${trip.route.length} done${trip.leg && trip.leg.clean ? ' · no dents!' : ''}`;
  const pc = $('townCard');
  paint(pc, (w, h) => drawPostcard(town.id, 1, 1, w - 2, h - 2, true));
  $('townNew').style.display = fresh ? '' : 'none';
  if (fresh) { A.sfx.postcard(); }
  // what the stop gave you
  const last = trip.leg, bits = [];
  if (!first && last) {
    bits.push(`<div><b>${fmt(trip.score)}</b>score</div>`);
    const stop = trip.lastStop || { fuelAdd: 0, fixed: 0 };
    bits.push(`<div><b>Full tank</b>${Math.round(stop.fuelAdd)}% filled</div>`);
    bits.push(`<div><b>${stop.fixed ? 'Mended' : 'No dents'}</b>${stop.fixed ? `${stop.fixed} ${stop.fixed === 1 ? 'dent' : 'dents'} fixed` : 'a clean car'}</div>`);
    bits.push(`<div><b>${trip.stats.near + trip.stats.sling}</b>near misses &amp; slingshots</div>`);
  }
  $('townStats').innerHTML = bits.join('');
  $('townStats').style.display = bits.length ? '' : 'none';
  // the two roads on
  $('roadList').innerHTML = R.choices(trip).map((r) => {
    const reg = REGIONS[r.region], to = townById[r.to], tier = tierOf(r), driven = SAVE.roads[r.id];
    const pips = '●'.repeat(tier + 1) + '○'.repeat(4 - tier);
    return `<button class="road" type="button" data-road="${r.id}" style="--a:${reg.look.accent};--g1:${reg.look.grass};--g2:${reg.look.road}">
      <span class="swatch"></span>
      <span class="nm">to ${to.name}<small>${reg.name} · ${(r.m / 1000).toFixed(1)} km${reg.lanes === 4 ? ' · 4 lanes' : ''}${reg.night ? ' · night' : ''}</small><small class="note">${reg.note}</small></span>
      <span class="meta"><b>x${R.legMult(r).toFixed(2)}</b><small>${pips}</small><small>${driven ? '✓ driven' : 'new road'}</small></span></button>`;
  }).join('');
  if (!first) hint('town', 300);
  showScreen('town');
}
$('roadList').addEventListener('click', (e) => {
  const b = e.target.closest('.road'); if (!b) return;
  goFullscreen(); A.initAudio(); A.sfx.ui();
  const id = b.dataset.road;
  wipe(() => { setPlayUI(true); showScreen(null); app.screen = 'play'; app.paused = false; startLeg(id); });
});
$('townQuit').addEventListener('click', () => { A.sfx.ui(); if (S.trip && S.trip.route.length) { R.abandon(S.trip); endTrip(S.trip); } else openTitle(); });

export function pauseGame() {
  if (app.screen !== 'play' || app.paused || !S.trip || S.trip.over) return;
  app.paused = true; A.suspend(); S.pedal = false; S.keyBrake = false;
  buildSliders($('pause').querySelector('.sliders')); showScreen('pause');
}
export function resumeGame() { if (!app.paused) return; app.paused = false; A.resume(); showScreen(null); app.screen = 'play'; }
$('resumeBtn').addEventListener('click', resumeGame);
$('quitBtn').addEventListener('click', () => {
  app.paused = false; A.resume(); A.engineOff(); A.sfx.brakeOff();
  const trip = S.trip; R.abandon(trip); trip.events.length = 0;
  wipe(() => endTrip(trip));
});

// ---------- result ----------
const REASONS = { arrived: 'You reached the sea!', fuel: 'Out of fuel', wreck: 'Wrecked!', quit: 'Trip over' };
export function endTrip(trip) {
  if (app.screen === 'result') return;
  setPlayUI(false); A.sfx.brakeOff(); A.engineOff();
  const prev = SAVE.best, newBest = trip.score > prev;
  const openBefore = CARS.filter((c) => carOpen(SAVE, c.id)).map((c) => c.id);
  // the towns were stamped as you reached them; count the rest now
  if (newBest) { SAVE.best = trip.score; SAVE.bestRoute = trip.route.slice(); }
  SAVE.trips++; if (trip.won) SAVE.arrivals++;
  SAVE.km += trip.stats.m / 1000; SAVE.near += trip.stats.near; SAVE.sling += trip.stats.sling; SAVE.bestChain = Math.max(SAVE.bestChain, trip.stats.bestChain);
  persist();
  const newCars = CARS.filter((c) => carOpen(SAVE, c.id) && !openBefore.includes(c.id));
  if (trip.won) { A.sfx.win(); A.startSong('title', 'menu'); } else if (newBest && prev) A.sfx.postcard();
  $('resTitle').textContent = REASONS[trip.reason] || 'Trip over';
  $('resKicker').textContent = trip.won ? 'Lighthouse Point' : `Stopped near ${townById[trip.town].name}`;
  $('resScore').textContent = fmt(trip.score);
  $('resBest').textContent = newBest ? (prev ? `New best! Your old best was ${fmt(prev)}` : 'Your first trip score') : `Best ${fmt(prev)}`;
  $('resRoute').innerHTML = ['millbrook', ...trip.route.map((id) => roadById[id].to)].map((id, i) => `<span class="${i === trip.route.length && !trip.won ? '' : 'on'}">${townById[id].name}</span>`).join('<i>›</i>');
  const st = trip.stats;
  $('resStats').innerHTML = `<div><b>${(st.m / 1000).toFixed(1)} km</b>driven</div><div><b>${trip.route.length}/5</b>legs</div><div><b>${st.near}</b>near misses</div><div><b>${st.sling}</b>slingshots</div><div><b>x${R.styleMult(st.bestChain)}</b>best style (${st.bestChain})</div><div><b>${st.cans}</b>fuel cans</div>`;
  const news = [];
  if (S.newTowns.length) news.push(`<p class="lbl">New postcards</p><div class="newst">${S.newTowns.map((id) => `<span class="ns"><canvas width="40" height="28" data-pc="${id}"></canvas>${townById[id].name}</span>`).join('')}</div>`);
  if (newCars.length) news.push(`<p class="lbl">New in the garage</p><div class="newst">${newCars.map((c) => `<span class="ns"><canvas width="22" height="34" data-car="${c.id}"></canvas>${c.name}</span>`).join('')}</div>`);
  $('resNews').innerHTML = news.join('');
  $('resNews').querySelectorAll('canvas[data-pc]').forEach((cv) => paint(cv, (w, h) => drawPostcard(cv.dataset.pc, 1, 1, w - 2, h - 2, true)));
  $('resNews').querySelectorAll('canvas[data-car]').forEach((cv) => paint(cv, (w, h) => { const c = carById[cv.dataset.car]; drawCar(w / 2, h / 2, { shape: c.shape, body: c.body, trim: c.trim, scale: 0.55 }); }));
  showScreen('result');
}
$('resAgain').addEventListener('click', () => { goFullscreen(); A.initAudio(); A.sfx.ui(); beginTrip(); });
$('resAtlas').addEventListener('click', () => { A.sfx.ui(); menuMusic(); openAtlas('result'); });
$('resGarage').addEventListener('click', () => { A.sfx.ui(); menuMusic(); openGarage('result'); });
$('resHome').addEventListener('click', () => { A.sfx.ui(); menuMusic(); openTitle(); });

// ---------- the Road Atlas ----------
let atlasFrom = 'title';
export function openAtlas(from) {
  atlasFrom = from || 'title'; showScreen('atlas');
  $('atlasCount').textContent = `${roadsDriven(SAVE)}/${ROADS.length} roads · ${postcards(SAVE)}/9 postcards`;
  paint($('atlasMap'), drawAtlas);
  $('atlasKey').innerHTML = Object.values(REGIONS).map((r) => `<span style="--a:${r.look.accent}"><i></i>${r.name}${r.night ? ' (night)' : ''}</span>`).join('');
  $('pcList').innerHTML = TOWNS.filter((t) => !t.home).map((t) => `<div class="pc ${SAVE.towns[t.id] ? '' : 'locked'}"><canvas width="74" height="50" data-pc="${t.id}"></canvas><span>${SAVE.towns[t.id] ? t.name : '???'}</span></div>`).join('');
  $('pcList').querySelectorAll('canvas').forEach((cv) => paint(cv, (w, h) => drawPostcard(cv.dataset.pc, 1, 1, w - 2, h - 2, !!SAVE.towns[cv.dataset.pc])));
}
$('atlasBack').addEventListener('click', () => { A.sfx.ui(); atlasFrom === 'result' ? showScreen('result') : openTitle(); });
function drawAtlas(w, h) {
  const c = V.ctx, pos = (t) => ({ x: w * 0.5 + (t.x - 0.5) * (w - 150), y: h - 26 - (t.layer / 5) * (h - 62) });
  // paper
  roundRect(1, 1, w - 2, h - 2, 10); c.fillStyle = '#f6ecd2'; c.fill(); c.lineWidth = 2.5; c.strokeStyle = OUT; c.stroke();
  c.save(); roundRect(1, 1, w - 2, h - 2, 10); c.clip();
  c.fillStyle = '#9fd8ff'; c.beginPath(); c.moveTo(0, 0); c.lineTo(w, 0); c.lineTo(w, 22); c.quadraticCurveTo(w / 2, 34, 0, 20); c.fill(); // the sea at the top
  for (let i = 0; i < 6; i++) line(20 + i * 50, 10 + (i % 2) * 5, 34 + i * 50, 10 + (i % 2) * 5, 1.5, hexA('#ffffff', 0.8));
  c.restore();
  // every road in its region's colour: solid once driven, dashed until then
  for (const r of ROADS) {
    const a = pos(townById[r.from]), b = pos(townById[r.to]), reg = REGIONS[r.region], done = SAVE.roads[r.id];
    c.save(); if (!done) c.setLineDash([5, 4]);
    line(a.x, a.y, b.x, b.y, done ? 6 : 4, done ? OUT : hexA(OUT, 0.25));
    line(a.x, a.y, b.x, b.y, done ? 3.5 : 2.4, done ? reg.look.accent : hexA(reg.look.accent, 0.75));
    c.restore();
  }
  for (const t of TOWNS) {
    const p = pos(t), got = t.home || SAVE.towns[t.id];
    ell(p.x, p.y, t.end ? 8 : 6, t.end ? 8 : 6, got ? (t.end ? '#ffd166' : '#ffffff') : '#d8cfbc', 2.2);
    // names sit beside the dot on the outside of the map, clear of the roads
    const side = t.x < 0.5 ? -1 : t.x > 0.5 ? 1 : 0;
    if (side) mapText(t.name, p.x + side * 10, p.y, got, side < 0 ? 'right' : 'left');
    else mapText(t.name, p.x, p.y + (t.end ? -15 : 15), got, 'center');
  }
}
// dark ink on a paper-coloured halo, so names read over the roads
function mapText(text, x, y, got, align) {
  const c = V.ctx;
  c.font = `${got ? 800 : 700} 9.5px system-ui, -apple-system, 'Segoe UI', Roboto, Arial, sans-serif`;
  c.textAlign = align; c.textBaseline = 'middle'; c.lineJoin = 'round';
  c.lineWidth = 3.5; c.strokeStyle = '#f6ecd2'; c.strokeText(text, x, y);
  c.fillStyle = got ? OUT : '#8a806e'; c.fillText(text, x, y);
}

// ---------- the garage ----------
let garageFrom = 'title';
export function openGarage(from) {
  garageFrom = from || 'title'; showScreen('garage');
  const n = postcards(SAVE);
  $('carList').innerHTML = CARS.map((c) => {
    const open = carOpen(SAVE, c.id), on = SAVE.car === c.id;
    return `<button class="carrow ${open ? '' : 'locked'} ${on ? 'on' : ''}" type="button" data-car="${c.id}" ${open ? '' : 'disabled'}>
      <canvas width="34" height="50" data-car="${c.id}"></canvas>
      <span class="nm">${c.name}<small>${open ? c.trait : `Collect ${c.need} postcards (${n}/${c.need})`}</small></span>${on ? '<span class="tick">✓</span>' : open ? '' : '<span class="lock">🔒</span>'}</button>`;
  }).join('');
  $('carList').querySelectorAll('canvas').forEach((cv) => paint(cv, (w, h) => { const c = carById[cv.dataset.car], open = carOpen(SAVE, c.id); drawCar(w / 2, h / 2, { shape: c.shape, body: open ? c.body : '#bdb7b0', trim: open ? c.trim : '#d8d2cb', scale: 0.78 }); }));
}
$('carList').addEventListener('click', (e) => {
  const b = e.target.closest('.carrow'); if (!b || b.disabled) return;
  SAVE.car = b.dataset.car; persist(); A.sfx.ui(); openGarage(garageFrom);
});
$('garageBack').addEventListener('click', () => { A.sfx.ui(); if (garageFrom === 'result') showScreen('result'); else openTitle(); });
void PX_PER_M; void ell;
