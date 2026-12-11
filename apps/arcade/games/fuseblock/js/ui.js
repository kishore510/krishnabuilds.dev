// The DOM screens: title, shaft stops, the camp (crew and kit), settings,
// pause and the result of a descent.
import { V } from './gfx.js';
import { app, SAVE, persist, stops, toggleKit, record } from './save.js';
import { CREW, CREW_BY, SEAMS, BOSSES, METRES, DEEP, CHAMBERS, kitSlots } from './data.js';
import * as A from './audio.js';
import { S, startGame } from './world.js';
import { chamberName, startChamber } from './rules.js';

const $ = (id) => document.getElementById(id);
const fmt = (n) => Number(n).toLocaleString('en-GB');

export function showScreen(id) {
  document.querySelectorAll('.screen').forEach((s) => s.classList.toggle('show', s.id === id));
  if (id) app.screen = id;
}
let wiping = false;
export function wipe(fn) {
  if (V.reduced || wiping) { fn(); return; }
  wiping = true; const w = $('wipe'); w.className = 'close';
  setTimeout(() => { fn(); w.className = 'open'; setTimeout(() => { w.className = ''; wiping = false; }, 360); }, 260);
}
export function setPlayUI(on) {
  $('topBtns').style.display = on ? 'flex' : 'none';
  $('pad').style.display = on ? 'block' : 'none';
  document.body.classList.toggle('playing', on);
  window.kbSetChromeHidden?.(on);
  if (!on) { $('hint').classList.remove('show'); $('toast').classList.remove('show'); }
}
export function goFullscreen() { if (!document.fullscreenElement) window.kbEnterFullscreen?.(document.documentElement); }
function menuMusic() { A.initAudio(); if (A.getSongMode() !== 'menu') A.startSong('title', 'menu'); }

// ---------- title ----------
export function openTitle() {
  S.r = null; app.paused = false; setPlayUI(false); showScreen('title');
  const n = SAVE.crew.length;
  $('titleStats').innerHTML = SAVE.descents
    ? `<span>⛏️ Best ${fmt(SAVE.best)}</span><span>⬇️ ${(SAVE.deepest + 1) * METRES} m</span><span>👷 ${n}/12 home</span>`
    : '<span>12 miners are trapped below. Bring them home.</span>';
  // the button starts a descent at once until there is a shaft stop to pick
  const direct = stops(SAVE) === 0;
  $('playBtn').toggleAttribute('data-kb-play', direct);
  $('playBtn').textContent = direct ? 'Descend!' : 'Descend ▶';
  $('campBtn').style.display = n || SAVE.descents ? '' : 'none';
}
$('playBtn').addEventListener('click', () => {
  goFullscreen(); A.initAudio(); A.sfx.ui();
  if (stops(SAVE) === 0) wipe(() => begin(0)); else openShaft();
});
$('campBtn').addEventListener('click', () => { menuMusic(); A.sfx.ui(); openCamp('title'); });
$('settingsBtn').addEventListener('click', () => { menuMusic(); buildSliders($('settings').querySelector('.sliders')); showScreen('settings'); });
$('settingsDone').addEventListener('click', () => { persist(); showScreen('title'); });
export function buildSliders(el) {
  el.innerHTML = `<label for="sMusic">Music</label><input id="sMusic" type="range" min="0" max="1" step="0.05" value="${SAVE.music}">
    <label for="sSfx">Sound effects</label><input id="sSfx" type="range" min="0" max="1" step="0.05" value="${SAVE.sfx}">
    <label for="sReduced">Calm effects</label><input id="sReduced" type="checkbox" ${SAVE.reduced ? 'checked' : ''}>`;
  const apply = () => { SAVE.music = +el.querySelector('#sMusic').value; SAVE.sfx = +el.querySelector('#sSfx').value; SAVE.reduced = el.querySelector('#sReduced').checked; V.reduced = SAVE.reduced || V.prefReduced; A.setVolumes(SAVE.music, SAVE.sfx); persist(); };
  el.querySelectorAll('input').forEach((i) => i.addEventListener('input', apply));
}

// ---------- shaft stops ----------
const SEAM_BG = ['linear-gradient(135deg,#fdf3d8,#d9c7a0)', 'linear-gradient(135deg,#ffc79a,#b8562a)', 'linear-gradient(135deg,#c9b8ff,#4b3a9a)', 'linear-gradient(135deg,#ffb36b,#8a1f2c)'];
const SEAM_ICON = ['🪨', '🟠', '💎', '🔥'];
export function openShaft() {
  menuMusic(); setPlayUI(false);
  const n = stops(SAVE);
  $('stops').innerHTML = SEAMS.map((se, i) => {
    const open = i <= n, b = BOSSES[se.boss];
    const gift = i ? `Starts with +${i} charge, +${i} cord${i >= 2 ? ', boots' : ''}` : 'From the top';
    return `<div class="scard ${open ? '' : 'locked'}">
      <div class="band" style="background:${SEAM_BG[i]}">${open ? SEAM_ICON[i] : '🔒'}</div>
      <h3>${se.name}</h3>
      <div class="st">${(startChamber(i) + 1) * METRES} m · ${chamberName(startChamber(i))}</div>
      <div>${open ? gift : `Beat ${BOSSES[SEAMS[i - 1].boss].name} to open`}</div>
      <div class="small">Boss: ${open ? b.name : '???'}</div>
      ${open ? `<button class="btn go" type="button" data-seam="${i}" data-kb-play>Go down</button>` : ''}
    </div>`;
  }).join('');
  $('stops').querySelectorAll('[data-seam]').forEach((b) => b.addEventListener('click', () => { A.sfx.ui(); goFullscreen(); wipe(() => begin(+b.dataset.seam)); }));
  kitLine($('shaftKit'));
  showScreen('shaft');
}
$('shaftBack').addEventListener('click', () => { A.sfx.ui(); openTitle(); });
$('shaftCamp').addEventListener('click', () => { A.sfx.ui(); openCamp('shaft'); });
function kitLine(el) {
  const k = SAVE.kit.map((id) => CREW_BY[id]);
  el.innerHTML = k.length ? `Kit: ${k.map((c) => `<b>${c.name.split(' ')[0]}</b> (${c.kit.toLowerCase()})`).join(', ')}` : SAVE.crew.length ? 'No kit picked: choose some at the camp.' : '';
}

// ---------- the camp ----------
let campFrom = 'title';
export function openCamp(from) {
  campFrom = from || 'title';
  const slots = kitSlots(SAVE.crew.length);
  $('campInfo').textContent = `${SAVE.crew.length} of 12 home · kit slots ${SAVE.kit.length}/${slots}${slots < 2 ? ' (two once six are home)' : ''}`;
  $('crew').innerHTML = CREW.map((c, i) => {
    const home = SAVE.crew.includes(c.id), on = SAVE.kit.includes(c.id);
    return `<button class="crewcard ${home ? '' : 'locked'} ${on ? 'on' : ''}" type="button" data-id="${c.id}" ${home ? '' : 'disabled'}>
      <canvas width="96" height="96" data-face="${c.id}"></canvas>
      <b>${home ? c.name : '???'}</b>
      <small>${home ? c.trade : `Trapped in ${chamberName(chamberOf(c.id))}`}</small>
      <span>${home ? c.kit : ''}</span>${on ? '<i>IN KIT</i>' : ''}
    </button>`;
  }).join('');
  $('crew').querySelectorAll('[data-id]').forEach((b) => b.addEventListener('click', () => { if (toggleKit(SAVE, b.dataset.id)) { A.sfx.ui(); persist(); openCamp(campFrom); } }));
  drawFaces();
  showScreen('camp');
}
let faceFn = null;
export function setFaceDrawer(fn) { faceFn = fn; }
function drawFaces() { if (!faceFn) return; document.querySelectorAll('canvas[data-face]').forEach((cv) => faceFn(cv, cv.dataset.face, SAVE.crew.includes(cv.dataset.face))); }
function chamberOf(id) { return CHAMBERS.findIndex((c) => c.crew === id); }
$('campBack').addEventListener('click', () => { A.sfx.ui(); if (campFrom === 'shaft') openShaft(); else if (campFrom === 'result') showScreen('result'); else openTitle(); });

// ---------- play ----------
export function begin(seam) {
  app.paused = false; app.screen = 'play';
  showScreen(null); app.screen = 'play';
  setPlayUI(true);
  S.onEnd = endRun;
  startGame({ seam });
}
export function pauseGame() {
  if (app.screen !== 'play' || app.paused || !S.r || S.r.over) return;
  app.paused = true; A.suspend();
  buildSliders($('pause').querySelector('.sliders'));
  setPlayUI(false); showScreen('pause'); app.screen = 'play';
}
export function resumeGame() {
  if (!app.paused) return;
  app.paused = false; A.resume(); persist();
  showScreen(null); app.screen = 'play'; setPlayUI(true);
}
$('pauseBtn').addEventListener('click', pauseGame);
$('resumeBtn').addEventListener('click', () => { goFullscreen(); resumeGame(); });
$('quitBtn').addEventListener('click', () => { A.resume(); const r = S.r; app.paused = false; if (r) { r.over = true; endRun(r, true); } });

// ---------- the result ----------
function endRun(r, quit) {
  const res = record(SAVE, r); persist();
  setPlayUI(false);
  A.startSong('title', 'menu');
  const depth = (r.chamber + 1) * METRES;
  const seam = r.deep ? DEEP.name : SEAMS[r.seam].name;
  $('resKicker').textContent = quit ? 'Came back up' : r.won ? 'The mine is yours' : 'Lamps out';
  $('resTitle').textContent = `${depth} m down · ${chamberName(r.chamber)}`;
  $('resBadge').textContent = fmt(r.score);
  $('resBadge').classList.toggle('best', res.best);
  const s = r.stats;
  $('resStats').innerHTML = [
    `Seam: <b>${seam}</b>`,
    `Chambers cleared: <b>${s.chambers}</b>`,
    `Critters: <b>${s.kills}</b>${s.crushed ? ` (${s.crushed} flattened)` : ''}${s.bestMulti > 1 ? ` · best blast x${s.bestMulti}` : ''}`,
    `Gear: <b>${s.gear}</b> · Ore: <b>${fmt(s.ore)}</b>`,
  ].join('<br>');
  const notes = [];
  if (res.best && res.prev > 0) notes.push(`🏆 A new best! (was ${fmt(res.prev)})`);
  else if (res.best) notes.push('🏆 Your first best score.');
  if (res.crew.length) notes.push(`👷 ${res.crew.map((id) => CREW_BY[id].name).join(', ')} ${res.crew.length > 1 ? 'are' : 'is'} home at the camp.`);
  if (res.newSlot) notes.push('🎒 Six miners home: you can take two kits now.');
  if (res.newStop) notes.push(`🛗 A new shaft stop: start in ${SEAMS[stops(SAVE)].name}.`);
  if (res.firstWin) notes.push('🔥 Cinderking is beaten. The Deep goes on for ever.');
  if (!notes.length) notes.push(r.won ? 'The Deep goes on below. How far can you go?' : 'Each miner you free lends you their kit next time.');
  $('resNote').innerHTML = notes.join('<br>');
  $('resCrew').innerHTML = res.crew.map((id) => `<canvas width="96" height="96" data-face="${id}"></canvas>`).join('');
  drawFaces();
  if (res.best) setTimeout(() => A.sfx.best(), 500);
  refreshAgain();
  showScreen('result');
}
$('resAgain').addEventListener('click', () => { A.sfx.ui(); goFullscreen(); if (stops(SAVE) === 0) wipe(() => begin(0)); else openShaft(); });
$('resCamp').addEventListener('click', () => { A.sfx.ui(); openCamp('result'); });
$('resTitleBtn').addEventListener('click', () => { A.sfx.ui(); openTitle(); });
function refreshAgain() { $('resAgain').toggleAttribute('data-kb-play', stops(SAVE) === 0); }
