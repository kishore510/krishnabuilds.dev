// The DOM screens: title, flight plan (pilot, start sector, perk), medals,
// pause, settings and results, plus the in-play hint and medal toasts.
import { SECTORS, DIFF, PERKS, MEDALS } from './data.js';
import { app, SAVE, persist, perkOpen } from './save.js';
import * as A from './audio.js';
import { S, startRun } from './world.js';
import { V } from './gfx.js';

const $ = (id) => document.getElementById(id);
const fmt = (n) => Number(n).toLocaleString('en-GB');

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
  $('salvoBtn').style.display = on ? 'flex' : 'none';
  document.body.classList.toggle('playing', on);
  window.kbSetChromeHidden?.(on);
  if (!on) { $('hint').classList.remove('show'); $('medalToast').classList.remove('show'); $('dragHint').style.display = 'none'; }
}
function menuMusic() { A.initAudio(); if (A.getSongMode() !== 'menu') A.startSong('title', 'menu'); }

// ---------- title / settings ----------
export function openTitle() {
  setPlayUI(false); showScreen('title');
  const b = SAVE.best;
  $('titleBest').textContent = b.cadet || b.ace ? `Best: Cadet ${fmt(b.cadet)} · Ace ${fmt(b.ace)}` : '';
}
$('launchOpen').addEventListener('click', () => { menuMusic(); A.sfx.ui(); openLaunch(); });
$('settingsBtn').addEventListener('click', () => { menuMusic(); buildSliders($('settings').querySelector('.sliders')); showScreen('settings'); });
$('settingsDone').addEventListener('click', () => { persist(); showScreen('title'); });
$('hangarBtn').addEventListener('click', () => { menuMusic(); A.sfx.ui(); openHangar('title'); });
function buildSliders(el) {
  el.innerHTML = `<label for="sMusic">Music</label><input id="sMusic" type="range" min="0" max="1" step="0.05" value="${SAVE.music}">
    <label for="sSfx">Sound effects</label><input id="sSfx" type="range" min="0" max="1" step="0.05" value="${SAVE.sfx}">
    <label for="sReduced">Calm effects</label><input id="sReduced" type="checkbox" ${SAVE.reduced ? 'checked' : ''}>`;
  const apply = () => { SAVE.music = +el.querySelector('#sMusic').value; SAVE.sfx = +el.querySelector('#sSfx').value; SAVE.reduced = el.querySelector('#sReduced').checked; V.reduced = SAVE.reduced || V.prefReduced; A.setVolumes(SAVE.music, SAVE.sfx); persist(); };
  el.querySelectorAll('input').forEach((i) => i.addEventListener('input', apply));
}

// ---------- flight plan ----------
export function openLaunch() {
  setPlayUI(false);
  const chip = (on, data, html, dis) => `<button class="chip ${on ? 'on' : ''}" type="button" ${data} ${dis ? 'disabled' : ''}>${html}</button>`;
  $('diffChips').innerHTML = Object.entries(DIFF).map(([id, d]) => chip(SAVE.diff === id, `data-diff="${id}"`, `${d.name}<small>${d.note}</small>`)).join('');
  $('startChips').innerHTML = SECTORS.map((s, i) => chip(SAVE.start === i, `data-start="${i}"`, `${i + 1}. ${i <= SAVE.reached ? s.name : '???'}`, i > SAVE.reached)).join('');
  const open = Object.keys(PERKS).filter((p) => perkOpen(p));
  $('perkCount').textContent = `(${open.length - 1} of ${MEDALS.length} unlocked)`;
  $('perkChips').innerHTML = open.map((p) => chip(SAVE.perk === p, `data-perk="${p}"`, `${PERKS[p].name}<small>${PERKS[p].text}</small>`)).join('');
  $('launchNote').textContent = SAVE.start > 0 ? `Starting at ${SECTORS[SAVE.start].name} with a stronger gun. Best scores only count from sector 1.` : SECTORS[0].blurb;
  showScreen('launch');
}
$('launch').addEventListener('click', (e) => {
  const b = e.target.closest('.chip'); if (!b || b.disabled) return;
  A.sfx.ui();
  if (b.dataset.diff) SAVE.diff = b.dataset.diff;
  if (b.dataset.start) SAVE.start = +b.dataset.start;
  if (b.dataset.perk) SAVE.perk = b.dataset.perk;
  persist(); openLaunch();
});
$('launchBack').addEventListener('click', () => { A.sfx.ui(); openTitle(); });
$('launchGo').addEventListener('click', () => { A.initAudio(); wipe(() => begin()); });

export function begin() {
  setPlayUI(true); showScreen(null); app.screen = 'play'; app.paused = false;
  startRun({ diff: SAVE.diff, perk: SAVE.perk, sector: Math.min(SAVE.start, SAVE.reached) });
  if (!SAVE.hintsSeen.drag) { $('dragHint').style.display = 'block'; $('dragHint').classList.remove('gone'); }
}
export function dragged() { if (!SAVE.hintsSeen.drag && app.screen === 'play') { SAVE.hintsSeen.drag = true; persist(); $('dragHint').classList.add('gone'); } }

// ---------- medals ----------
let hangarFrom = 'title';
export function openHangar(from) {
  hangarFrom = from || 'title';
  const got = MEDALS.filter((m) => SAVE.medals[m.id]).length;
  $('medalCount').textContent = `${got} / ${MEDALS.length}`;
  $('medalList').innerHTML = MEDALS.map((m) => medalRow(m, !SAVE.medals[m.id])).join('');
  showScreen('hangar');
}
function medalRow(m, locked) {
  return `<div class="medal ${locked ? 'locked' : ''}"><i>${locked ? '?' : '★'}</i><span class="nm">${m.name}<small>${m.text}</small></span><span class="pk">${PERKS[m.perk].name}</span></div>`;
}
$('hangarBack').addEventListener('click', () => { A.sfx.ui(); hangarFrom === 'launch' ? openLaunch() : openTitle(); });

// ---------- in play ----------
let hintTimer = 0, medalTimer = 0;
S.onHint = (text) => { const h = $('hint'); h.textContent = text; h.classList.add('show'); clearTimeout(hintTimer); hintTimer = setTimeout(() => h.classList.remove('show'), 4200); };
S.onMedal = (m, perk) => { const t = $('medalToast'); t.innerHTML = `★ Medal: ${m.name}<br><small>Perk unlocked: ${perk.name}</small>`; t.classList.add('show'); clearTimeout(medalTimer); medalTimer = setTimeout(() => t.classList.remove('show'), 3800); };
S.onEnd = (res) => showResult(res);

export function pauseGame() {
  if (app.screen !== 'play' || app.paused || !S.run || S.ended) return;
  app.paused = true; A.suspend();
  buildSliders($('pause').querySelector('.sliders'));
  setPlayUI(false); showScreen('pause');
}
export function resumeGame() {
  if (!app.paused) return;
  app.paused = false; A.resume(); persist();
  showScreen(null); app.screen = 'play'; setPlayUI(true);
}
$('resumeBtn').addEventListener('click', resumeGame);
$('quitBtn').addEventListener('click', () => { app.paused = false; A.resume(); S.run = null; A.stopSong(); wipe(openTitle); });

// ---------- results ----------
function showResult(res) {
  app.screen = 'result'; setPlayUI(false);
  $('resTitle').textContent = res.isBest ? 'New best score!' : 'Ship lost';
  $('resScore').textContent = fmt(res.score);
  $('resBest').textContent = res.fresh ? `${DIFF[res.diff].name} best: ${fmt(res.best)}` : 'Warp start: best scores only count from sector 1.';
  const st = res.stats;
  $('resStats').innerHTML = `<div>Reached<b>${res.sector}</b></div><div>Sectors cleared<b>${st.sectorsCleared}</b></div><div>Grazes<b>${st.grazes}</b></div><div>Best chain<b>x${st.maxMult}</b></div><div>Salvos<b>${st.salvos}</b></div><div>Biggest salvo<b>${st.dustBest} shots</b></div>`;
  $('resMedals').innerHTML = res.medals.map((id) => medalRow(MEDALS.find((m) => m.id === id), false)).join('');
  if (res.isBest) setTimeout(() => A.sfx.best(), 300);
  showScreen('result');
  setTimeout(menuMusic, 1500);
}
$('resAgain').addEventListener('click', () => { A.initAudio(); wipe(() => begin()); });
$('resPlan').addEventListener('click', () => { A.sfx.ui(); openLaunch(); });
$('resTitleBtn').addEventListener('click', () => { A.sfx.ui(); S.run = null; wipe(openTitle); });
