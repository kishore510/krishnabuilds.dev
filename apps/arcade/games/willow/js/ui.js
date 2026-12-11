// The DOM screens: title, the season's fixtures, the brief before a chase,
// the scorebook, pause, settings and the result card.
import { FIXTURES, STAMPS, STYLE_NAMES, BOWLERS } from './data.js';
import { app, SAVE, persist, today } from './save.js';
import * as A from './audio.js';
import * as R from './rules.js';
import { S, startMatch, setStampNames } from './world.js';
import { V } from './gfx.js';

const $ = (id) => document.getElementById(id);
setStampNames(STAMPS);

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
  if (!on) { $('hint').classList.remove('show'); $('toast').classList.remove('show'); }
}
// portrait fullscreen; must run inside the click, before anything async
function goFullscreen() { if (!document.fullscreenElement) window.kbEnterFullscreen?.(document.documentElement); }
function menuMusic() { A.initAudio(); A.crowdOff(); if (A.getSongMode() !== 'menu') A.startSong('title', 'menu'); }
const stampCount = () => STAMPS.filter((s) => SAVE.stamps[s.id]).length;
const wonAll = () => FIXTURES.every((f) => SAVE.results[f.id] && SAVE.results[f.id].won);
function daily() { const d = today(); return SAVE.daily.date === d ? SAVE.daily : { date: d, done: false, won: false }; }

// ---------- title ----------
export function openTitle() {
  setPlayUI(false); showScreen('title'); app.paused = false;
  const f = FIXTURES[SAVE.fi];
  $('playBtn').innerHTML = `Bat!<small>v ${f.club}</small>`;
  const t = SAVE.totals;
  $('titleBest').textContent = t.matches ? `Won ${t.wins} of ${t.matches} · ${t.runs} runs · ${t.sixes} sixes` : 'Read the bowler. Chase it down.';
  $('seasonBtn').querySelector('small').textContent = wonAll() ? 'champions' : `${Math.min(SAVE.open, FIXTURES.length)}/${FIXTURES.length} open`;
  $('bookBtn').querySelector('small').textContent = `${stampCount()}/${STAMPS.length}`;
  const d = daily();
  $('superBtn').querySelector('small').textContent = d.done ? (d.won ? 'won today ✓' : 'back tomorrow') : 'today’s';
  $('superBtn').disabled = d.done;
}
$('playBtn').addEventListener('click', () => { A.initAudio(); A.sfx.ui(); openBrief(SAVE.fi); });
$('seasonBtn').addEventListener('click', () => { menuMusic(); A.sfx.ui(); openSeason(); });
$('bookBtn').addEventListener('click', () => { menuMusic(); A.sfx.ui(); openBook('title'); });
$('superBtn').addEventListener('click', () => { A.initAudio(); A.sfx.ui(); openBrief(-1); });
$('settingsBtn').addEventListener('click', () => { menuMusic(); buildSliders($('settings').querySelector('.sliders')); showScreen('settings'); });
$('settingsDone').addEventListener('click', () => { persist(); showScreen('title'); });
function buildSliders(el) {
  el.innerHTML = `<label for="sMusic">Music</label><input id="sMusic" type="range" min="0" max="1" step="0.05" value="${SAVE.music}">
    <label for="sSfx">Sound effects</label><input id="sSfx" type="range" min="0" max="1" step="0.05" value="${SAVE.sfx}">
    <label for="sReduced">Calm effects</label><input id="sReduced" type="checkbox" ${SAVE.reduced ? 'checked' : ''}>`;
  const apply = () => { SAVE.music = +el.querySelector('#sMusic').value; SAVE.sfx = +el.querySelector('#sSfx').value; SAVE.reduced = el.querySelector('#sReduced').checked; V.reduced = SAVE.reduced || V.prefReduced; A.setVolumes(SAVE.music, SAVE.sfx); persist(); };
  el.querySelectorAll('input').forEach((i) => i.addEventListener('input', apply));
}

// ---------- the season ----------
export function openSeason() {
  showScreen('season');
  $('fixtureList').innerHTML = FIXTURES.map((f, i) => {
    const open = i < SAVE.open, r = SAVE.results[f.id];
    const sub = !open ? `Beat ${FIXTURES[i - 1].club} to play` : `${f.need} off ${f.balls} balls · ${f.wkts} wickets`;
    const right = !open ? '<span class="lock">🔒</span>' : r && r.won ? '<span class="res won">WON</span>' : r && r.played ? '<span class="res">lost</span>' : '<span class="res">–</span>';
    return `<button class="fixture ${open ? '' : 'locked'} ${f.final ? 'final' : ''} ${i === SAVE.fi ? 'on' : ''}" type="button" data-fi="${i}" ${open ? '' : 'disabled'} style="--k:${f.kit}">
      <span class="swatch"></span><span class="nm">${f.final ? 'County Cup final: ' : ''}${f.club}<small>${sub}</small></span>${right}</button>`;
  }).join('');
}
$('fixtureList').addEventListener('click', (e) => {
  const b = e.target.closest('.fixture'); if (!b || b.disabled) return;
  SAVE.fi = +b.dataset.fi; persist(); A.sfx.ui(); openBrief(SAVE.fi);
});
$('seasonBack').addEventListener('click', () => { A.sfx.ui(); openTitle(); });

// ---------- the brief ----------
function briefFixture(fi) { return fi < 0 ? R.dailyFixture(today()) : FIXTURES[fi]; }
export function openBrief(fi) {
  menuMusic(); app.fi = fi; app.daily = fi < 0;
  const f = briefFixture(fi);
  $('brClub').textContent = f.daily ? `Super Over · ${f.date}` : f.final ? 'County Cup final' : `Fixture ${fi + 1} of ${FIXTURES.length}`;
  $('brTitle').textContent = f.daily ? 'The daily Super Over' : `v ${f.club}`;
  $('brGround').textContent = f.ground;
  $('brNeed').innerHTML = `<b>${f.need}</b> to win off <b>${f.balls}</b> balls<br><span>${f.wkts} wicket${f.wkts === 1 ? '' : 's'} in hand</span>`;
  $('brNote').textContent = f.note;
  $('brBowlers').innerHTML = [...new Set(f.bowlers)].map((id) => { const b = BOWLERS[id]; return `<span class="chip">${b.name}<small>${STYLE_NAMES[b.style]} · ${Array.isArray(b.kmh) ? b.kmh.join('–') : b.kmh} km/h</small></span>`; }).join('');
  $('brRing').textContent = f.ring > 0 && f.ring < 0.7 ? 'The pitching ring fades early here.' : '';
  showScreen('brief');
}
$('briefGo').addEventListener('click', () => { goFullscreen(); A.initAudio(); wipe(() => begin(app.fi)); });
$('briefBack').addEventListener('click', () => { A.sfx.ui(); openTitle(); });

// ---------- the scorebook ----------
let bookFrom = 'title';
export function openBook(from) {
  bookFrom = from || 'title'; showScreen('book');
  $('bookCount').textContent = `${stampCount()}/${STAMPS.length}`;
  $('stampList').innerHTML = STAMPS.map((s, i) => `<div class="stamp ${SAVE.stamps[s.id] ? 'got' : ''}" style="--r:${((i * 37) % 11) - 5}deg"><span class="ink">${SAVE.stamps[s.id] ? '★' : '?'}</span><span class="nm">${s.name}<small>${s.how}</small></span></div>`).join('');
  const book = SAVE.book.slice(-12).reverse();
  $('inningsList').innerHTML = book.length ? book.map((e) => `<div class="inn ${e.won ? 'won' : ''}"><span class="d">${e.date.slice(5).replace('-', '/')}</span><span class="nm">${e.daily ? 'Super Over' : 'v ' + e.club}<small>${e.won ? 'Won' : 'Lost'} · ${e.base + e.runs}/${e.bw} · top ${e.top}</small></span><span class="res">${e.won ? 'W' : 'L'}</span></div>`).join('') : '<p class="small">Your innings will be written here.</p>';
}
$('bookBack').addEventListener('click', () => { A.sfx.ui(); bookFrom === 'result' ? showScreen('result') : openTitle(); });

// ---------- play ----------
export function begin(fi) {
  setPlayUI(true); showScreen(null); app.screen = 'play'; app.paused = false; app.fi = fi; app.daily = fi < 0;
  S.onEnd = endMatch;
  const f = briefFixture(fi);
  startMatch(f, f.daily ? f.seed : (Math.random() * 2 ** 32) >>> 0, false);
}
export function pauseGame() {
  if (app.screen !== 'play' || app.paused || !S.m || S.demo) return;
  app.paused = true; A.suspend(); S.sw = null;
  buildSliders($('pause').querySelector('.sliders')); showScreen('pause');
}
export function resumeGame() {
  if (!app.paused) return;
  app.paused = false; A.resume(); showScreen(null); app.screen = 'play';
  // a ball in the air when you paused is bowled again from the run-up
  if (S.phase === 'flight' && !S.pend && !S.o) { S.phase = 'runup'; S.pt = 0; }
}
$('resumeBtn').addEventListener('click', resumeGame);
$('quitBtn').addEventListener('click', () => {
  app.paused = false; A.resume(); A.crowdOff();
  // leaving a daily counts as playing it
  if (app.daily) { SAVE.daily = { date: today(), done: true, won: false }; persist(); }
  S.m = null; wipe(() => { openTitle(); menuMusic(); });
});

// ---------- result ----------
function endMatch(m) {
  const won = m.done === 'won', f = m.fx;
  const top = m.bat.filter((b) => b.balls).sort((a, b) => b.runs - a.runs)[0] || m.bat[0];
  SAVE.totals.matches++; if (won) SAVE.totals.wins++;
  SAVE.totals.runs += m.runs; SAVE.totals.balls += m.balls;
  SAVE.totals.fours += m.bat.reduce((s, b) => s + b.fours, 0); SAVE.totals.sixes += m.bat.reduce((s, b) => s + b.sixes, 0);
  let opened = false, extra = [];
  if (f.daily) {
    SAVE.daily = { date: f.date, done: true, won };
    if (won) { SAVE.superWins++; if (SAVE.superWins >= 3 && !SAVE.stamps.superx3) { SAVE.stamps.superx3 = true; extra.push('superx3'); } }
  } else {
    const r = SAVE.results[f.id] || { won: false, played: 0, wins: 0, best: '' };
    r.played++; if (won) { r.wins++; r.won = true; r.best = `${m.balls} balls`; }
    SAVE.results[f.id] = r;
    const i = FIXTURES.indexOf(f);
    if (won && SAVE.open < i + 2 && i + 1 < FIXTURES.length) { SAVE.open = i + 2; opened = true; }
    if (won && i + 1 < FIXTURES.length) SAVE.fi = i + 1;
  }
  for (const id of m.stamps) SAVE.stamps[id] = true;
  SAVE.book.push({ club: f.club, won, runs: m.runs, wkts: m.wkts, base: m.base.runs, bw: m.base.wkts + m.wkts, top: `${top.name} ${top.runs}${top.out ? '' : '*'}`, date: today(), daily: !!f.daily, note: '' });
  if (SAVE.book.length > 40) SAVE.book.shift();
  persist();
  setPlayUI(false); A.crowdOff(); A.fadeSong(1.5);
  won ? A.sfx.win() : A.sfx.lose();
  const left = m.ballsMax - m.balls, wl = m.wktsMax - m.wkts;
  $('resClub').textContent = f.daily ? 'Super Over' : `v ${f.club} · ${f.ground}`;
  $('resTitle').textContent = won ? (f.final ? 'County champions!' : 'Won it!') : 'Not this time';
  $('resScore').textContent = `${m.base.runs + m.runs}/${m.base.wkts + m.wkts}`;
  $('resLine').textContent = won ? `Won by ${wl} wicket${wl === 1 ? '' : 's'}${left ? ` with ${left} ball${left === 1 ? '' : 's'} to spare` : ' off the last ball'}`
    : m.wkts >= m.wktsMax ? `All out, ${m.target - m.runs} short` : `Lost by ${m.target - m.runs - 1 === 0 ? 'a tie: level on runs' : `${m.target - m.runs - 1} run${m.target - m.runs - 1 === 1 ? '' : 's'}`}`;
  $('resCard').innerHTML = m.bat.filter((b) => b.balls || b.out).map((b) => `<div><span>${b.name}</span><span>${b.out ? b.out : 'not out'}</span><b>${b.runs}</b><span>(${b.balls})</span></div>`).join('');
  const all = [...m.stamps, ...extra];
  $('resStamps').innerHTML = all.length ? `<p class="lbl">New stamps</p><div class="newst">${all.map((id) => `<span class="ns">★ ${STAMPS.find((s) => s.id === id).name}</span>`).join('')}</div>` : '';
  const next = !f.daily && won && FIXTURES.indexOf(f) + 1 < FIXTURES.length;
  $('resNext').style.display = next ? '' : 'none';
  $('resNext').textContent = opened ? `Next: ${FIXTURES[FIXTURES.indexOf(f) + 1].club} ▶` : 'Next fixture ▶';
  $('resAgain').style.display = f.daily ? 'none' : '';
  $('resAgain').textContent = won ? 'Again' : 'Try again';
  showScreen('result');
}
$('resAgain').addEventListener('click', () => { goFullscreen(); A.initAudio(); wipe(() => begin(app.fi)); });
$('resNext').addEventListener('click', () => { A.sfx.ui(); openBrief(SAVE.fi); });
$('resMenu').addEventListener('click', () => { A.sfx.ui(); S.m = null; menuMusic(); setPlayUI(false); openTitle(); });
$('resBook').addEventListener('click', () => { A.sfx.ui(); openBook('result'); });
