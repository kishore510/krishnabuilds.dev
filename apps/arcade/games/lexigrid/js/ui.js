// The DOM screens: title, How to play, the result card with the share card,
// the Proof Book (stats, a calendar of every sheet, late editions of missed
// days, tile finishes), settings and the menu. Also starts a day's sheet.
import { FINISHES, MARK, WEEK, finishOf } from './data.js';
import { app, SAVE, persist, wins } from './save.js';
import * as R from './rules.js';
import * as A from './audio.js';
import { ANSWERS } from './words.js';
import { S, startBoard, musicLevel, setStreak, toast, hideHint, shortDate } from './world.js';
import { V } from './gfx.js';

const $ = (id) => document.getElementById(id);
const MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
const longDate = (day) => { const d = R.dateOf(day); return `${WEEK[d.getDay()].name} ${d.getDate()} ${MONTHS[d.getMonth()]}`; };
export const today = () => (app.today = R.dayNumber());
const st = () => R.stats(SAVE.days, today(), SAVE.legacy);

export function showScreen(id) {
  document.querySelectorAll('.screen').forEach((s) => s.classList.toggle('show', s.id === id));
  app.screen = id || 'play';
}
let wiping = false;
function wipe(fn) {
  if (V.reduced || wiping) { fn(); return; }
  wiping = true; const w = $('wipe'); w.className = 'close';
  setTimeout(() => { fn(); w.className = 'open'; setTimeout(() => { w.className = ''; wiping = false; }, 360); }, 240);
}
export function setPlayUI(on) {
  $('topBtns').style.display = on ? 'flex' : 'none';
  document.body.classList.toggle('playing', on);
  window.kbSetChromeHidden?.(on);
  if (!on) { hideHint(); $('toast').classList.remove('show'); }
}
// portrait fullscreen; must run inside the click, before anything async
function goFullscreen() { if (!document.fullscreenElement) window.kbEnterFullscreen?.(document.documentElement); }
function menuMusic() { A.initAudio(); if (A.getSongMode() !== 'menu') A.startSong(A.WEEK_SONGS[new Date().getDay()], 'menu'); }
const fmt = (n) => Number(n).toLocaleString('en-GB');

// ---------- title ----------
export function openTitle() {
  setPlayUI(false); showScreen('title'); S.sheet = null; S.demo = null;
  const n = today(), sh = SAVE.days[n], s = st();
  $('titleDate').textContent = `No. ${n} · ${longDate(n)}`;
  const ps = SAVE.practice;
  $('practiceBtn').querySelector('small').textContent = ps && ps.st === 'playing' && ps.g.length ? `Carry on · ${ps.g.length} of ${R.ROWS} set` : 'Endless words, not counted';
  const sub = !sh || !sh.g.length ? 'A new word is waiting' : sh.st === 'playing' ? `Carry on · ${sh.g.length} of ${R.ROWS} set` : sh.st === 'won' ? `Printed in ${sh.g.length} ✓ · see the sheet` : 'Missed today · see the sheet';
  $('playBtn').innerHTML = `${sh && sh.st !== 'playing' ? "Today's sheet" : "Set today's word"}<small>${sub}</small>`;
  $('bookBtn').querySelector('small').textContent = s.current ? `🔥 ${s.current}-day streak` : `${fmt(s.played)} sheet${s.played === 1 ? '' : 's'}`;
  document.documentElement.style.setProperty('--accent', WEEK[new Date().getDay()].accent);
}
$('playBtn').addEventListener('click', () => { goFullscreen(); A.initAudio(); A.sfx.ui(); wipe(() => beginDay(today())); });
$('bookBtn').addEventListener('click', () => { menuMusic(); A.sfx.ui(); openBook('title'); });
$('howBtn').addEventListener('click', () => { menuMusic(); A.sfx.ui(); openHowto('title'); });
$('settingsBtn').addEventListener('click', () => { menuMusic(); A.sfx.ui(); openSettings('title'); });

$('practiceBtn').addEventListener('click', () => { goFullscreen(); A.initAudio(); A.sfx.ui(); wipe(beginPractice); });

// ---------- a day's sheet ----------
export function beginDay(day) {
  const n = today();
  let sh = SAVE.days[day];
  if (!sh) { sh = { w: R.answerFor(day), g: [], st: 'playing' }; if (day < n) sh.late = true; }
  openSheet(day, sh);
}
// Practice press: any answer except the coming week's, never counted.
export function beginPractice() {
  let sh = SAVE.practice;
  if (!sh || sh.st !== 'playing') {
    const n = today(), soon = new Set(Array.from({ length: 8 }, (_, i) => R.answerFor(n + i)));
    const pool = ANSWERS.filter((w) => !soon.has(w));
    sh = { w: pool[Math.floor(Math.random() * pool.length)], g: [], st: 'playing', practice: true };
    SAVE.practice = sh; persist();
  }
  openSheet(0, sh);
}
function openSheet(day, sh) {
  startBoard(day, sh);
  setStreak(st().current);
  setPlayUI(true); showScreen(null);
  $('resultBtn').style.display = sh.st === 'playing' ? 'none' : '';
  A.initAudio(); A.startSong(A.WEEK_SONGS[(day ? R.dateOf(day) : new Date()).getDay()], 'game', musicLevel);
  if (sh.st !== 'playing') setTimeout(() => { if (app.screen === 'play' && S.sheet === sh) openResult(sh, false); }, 500);
  else if (!SAVE.howto) setTimeout(() => { if (app.screen === 'play') openHowto('play'); }, 350);
}
S.onEnd = (sh) => { if (S.sheet === sh && app.screen === 'play') openResult(sh, true); };

// ---------- result ----------
let nextTimer = 0, resultSheet = null;
export function openResult(sh, fresh) {
  resultSheet = sh;
  const s = st(), won = sh.st === 'won', day = S.day, pr = !!sh.practice;
  setStreak(s.current);
  $('resultBtn').style.display = '';
  $('resTag').textContent = (pr ? 'Practice press · not counted' : `No. ${day} · ${shortDate(day)}${sh.late ? ' · late edition' : ''}`) + (sh.strict ? ' · strict' : '');
  $('resLook').href = 'https://en.wiktionary.org/wiki/' + sh.w;
  $('shareBtn').style.display = pr ? 'none' : '';
  $('resAgain').style.display = pr ? '' : 'none';
  $('resNext').style.display = pr ? 'none' : '';
  $('resTitle').textContent = won ? R.PRAISE[sh.g.length - 1] : 'Not this time';
  $('resLine').textContent = won ? `Set in ${sh.g.length} of ${R.ROWS}.` : 'The word was';
  $('resWord').innerHTML = [...sh.w].map((c) => `<span class="mt ${won ? 'hit' : 'miss'}">${c}</span>`).join('');
  const ps = SAVE.pstats;
  $('resStats').innerHTML = pr ? `<div><b>${fmt(ps.played)}</b>practised</div><div><b>${ps.played ? Math.round((ps.won / ps.played) * 100) : 0}%</b>won</div><div class="wide3"><b>${s.current}</b>daily streak, untouched</div>` : statsHtml(s);
  distMe = distHtml(pr ? ps : s, won ? sh.g.length : 0); distAll = '';
  $('resDist').innerHTML = distMe;
  setDistTab('me');
  $('distTabs').classList.remove('show'); $('resWorld').textContent = '';
  if (!pr) tallyFor(sh, day);
  const an = R.analyse(sh);
  $('resProof').innerHTML = `Proofreader's notes<small>Skill ${an.skill} · Luck ${an.luck}</small>`;
  // a new tile finish?
  const total = wins(), opened = FINISHES.find((f) => f.need && f.need === total && won);
  $('resUnlock').innerHTML = fresh && opened ? `New tile finish: <b>${opened.name}</b>. Pick it in the Proof Book.` : '';
  $('resUnlock').style.display = $('resUnlock').innerHTML ? '' : 'none';
  if (fresh && opened) A.sfx.unlock();
  showScreen('result');
  tick(); clearInterval(nextTimer); nextTimer = setInterval(tick, 1000);
  if (fresh) A.sfx.reveal();
}
function tick() {
  if (app.screen !== 'result') { clearInterval(nextTimer); return; }
  const ms = R.msToMidnight(), h = Math.floor(ms / 36e5), m = Math.floor(ms / 6e4) % 60, s = Math.floor(ms / 1000) % 60;
  const p = (x) => String(x).padStart(2, '0');
  $('resNext').textContent = `Next word in ${p(h)}:${p(m)}:${p(s)}`;
}
function statsHtml(s) {
  return `<div><b>${fmt(s.played)}</b>printed</div><div><b>${s.pct}%</b>won</div><div><b>${s.current}</b>streak</div><div><b>${s.best}</b>best</div>`;
}
function distHtml(s, mine) {
  const top = Math.max(1, ...s.dist);
  return s.dist.map((n, i) => `<div class="drow${mine === i + 1 ? ' me' : ''}"><span>${i + 1}</span><i style="width:${Math.max(8, (n / top) * 100)}%">${n}</i></div>`).join('');
}
// ---------- everyone's tally ----------
// A daily sheet finished on its own day is sent once (sheet.sent); the
// result card then shows how everyone did that day. Offline or on a server
// without the API, the card just shows your own record.
let distMe = '', distAll = '', distTab = 'me';
function setDistTab(d) {
  distTab = d;
  document.querySelectorAll('#distTabs button').forEach((b) => b.classList.toggle('on', b.dataset.d === d));
  $('resDist').innerHTML = d === 'all' && distAll ? distAll : distMe;
}
$('distTabs').addEventListener('click', (e) => { const b = e.target.closest('button'); if (b && b.dataset.d !== distTab) { A.sfx.ui(); setDistTab(b.dataset.d); } });
async function tallyFor(sh, day) {
  let t = null;
  try {
    if (!sh.late && !sh.sent) {
      const res = await fetch('/api/lexigrid/tally', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ day, g: sh.g }) });
      if (res.status === 200 || res.status === 400) { sh.sent = true; persist(); }
      if (res.ok) t = (await res.json()).tally;
    }
    if (!t) { const res = await fetch('/api/lexigrid/tally/' + day); if (res.ok) t = await res.json(); }
  } catch (e) { return; }
  if (!t || !Array.isArray(t.dist) || !t.players || resultSheet !== sh || app.screen !== 'result') return;
  const tries = sh.st === 'won' ? sh.g.length : 0, c = R.compare(t, tries);
  const when = day === today() ? 'today' : 'that day';
  const you = sh.late ? '' : c.beat === null ? ' · you were first' : tries ? ` · you beat ${c.beat}%` : ` · ${c.solved}% set it`;
  $('resWorld').textContent = `${fmt(c.players)} printed it ${when}${c.won ? ` · average ${c.avg.toFixed(1)}` : ''}${you}`;
  const top = Math.max(1, t.lost, ...t.dist), pc = (n) => Math.round((n / t.players) * 100) + '%';
  distAll = t.dist.map((n, i) => `<div class="drow${tries === i + 1 ? ' me' : ''}"><span>${i + 1}</span><i style="width:${Math.max(8, (n / top) * 100)}%">${pc(n)}</i></div>`).join('') +
    `<div class="drow x${!tries && sh.st === 'lost' ? ' me' : ''}"><span>✕</span><i style="width:${Math.max(8, (t.lost / top) * 100)}%">${pc(t.lost)}</i></div>`;
  $('distTabs').classList.add('show');
  if (distTab === 'all') setDistTab('all');
}

$('shareBtn').addEventListener('click', async () => {
  if (!resultSheet) return;
  const text = R.shareText(S.day, resultSheet);
  A.sfx.share(); SAVE.shares++; persist();
  try {
    if (navigator.share && matchMedia('(pointer: coarse)').matches) { await navigator.share({ text }); return; }
    await navigator.clipboard.writeText(text); toast('Copied. Paste it anywhere.');
  } catch (e) { if (e && e.name === 'AbortError') return; toast('Could not copy'); }
});
$('resAgain').addEventListener('click', () => { goFullscreen(); A.sfx.ui(); wipe(beginPractice); });
$('resProof').addEventListener('click', () => { A.sfx.ui(); openProof(resultSheet); });

// ---------- the Proofreader's notes ----------
const REMARK = [[90, 'Set like a master printer.'], [75, 'Sharp setting.'], [55, 'Solid work at the case.'], [35, 'Some letters went begging.'], [0, 'The Proofreader has a red pen ready.']];
export function openProof(sh) {
  const an = R.analyse(sh), mt = (g) => R.score(g, sh.w).map((m, i) => `<span class="mt sm ${m}">${g[i]}</span>`).join('');
  $('proofSum').innerHTML = `<div><b>${an.skill}</b>skill</div><div><b>${an.luck}</b>luck</div>`;
  $('proofRemark').textContent = REMARK.find(([n]) => an.skill >= n)[1];
  $('proofRows').innerHTML = an.rows.map((r, i) => {
    const left = r.g === sh.w ? 'Printed!' : `${fmt(r.before)} → ${fmt(r.after)} word${r.after === 1 ? '' : 's'} left`;
    const best = r.g === r.best ? 'The Proofreader’s pick too.' : r.before <= 1 ? `Only <b>${r.best}</b> was left.` : `Proofreader: <b>${r.best}</b> (~${r.eBest < 10 ? r.eBest.toFixed(1) : Math.round(r.eBest)} left); yours ~${r.eYou < 10 ? r.eYou.toFixed(1) : Math.round(r.eYou)}${r.fits ? '' : ', and it couldn’t be the word'}.`;
    return `<div class="prow"><div class="ex">${mt(r.g)}</div><div class="pinfo"><b>${i + 1}.</b> ${left}<div class="pbar"><i style="width:${r.skill}%"></i></div><small>Skill ${r.skill} · Luck ${r.luck}. ${best}</small></div></div>`;
  }).join('');
  showScreen('proof');
}
$('proofBack').addEventListener('click', () => { A.sfx.ui(); openResult(resultSheet, false); });

$('resSheet').addEventListener('click', () => { A.sfx.ui(); showScreen(null); });
$('resultBtn').addEventListener('click', () => { if (S.sheet && S.sheet.st !== 'playing') { A.sfx.ui(); openResult(S.sheet, false); } });
$('resBook').addEventListener('click', () => { A.sfx.ui(); openBook('result'); });
$('resHome').addEventListener('click', () => { A.sfx.ui(); wipe(openTitle); });

// ---------- how to play ----------
let howFrom = 'title';
export function openHowto(from) { howFrom = from; showScreen('howto'); }
$('howDone').addEventListener('click', () => {
  A.sfx.ui(); SAVE.howto = true; persist();
  if (howFrom === 'play') showScreen(null); else if (howFrom === 'menu') showScreen('menu'); else openTitle();
});

// ---------- the Proof Book ----------
let bookFrom = 'title', bookMonth = null;
export function openBook(from) {
  bookFrom = from || bookFrom;
  const d = new Date(); if (!bookMonth) bookMonth = { y: d.getFullYear(), m: d.getMonth() };
  renderBook(); showScreen('book');
}
function renderBook() {
  const s = st(), n = today();
  $('bookStats').innerHTML = statsHtml(s) + (s.late ? `<div class="wide2"><b>${s.late}</b>late editions</div>` : '');
  $('bookDist').innerHTML = distHtml(s, 0);
  const { y, m } = bookMonth;
  $('calTitle').textContent = `${MONTHS[m]} ${y}`;
  const first = new Date(y, m, 1), days = new Date(y, m + 1, 0).getDate(), lead = (first.getDay() + 6) % 7; // Monday first
  let html = ['M', 'T', 'W', 'T', 'F', 'S', 'S'].map((x) => `<b>${x}</b>`).join('') + '<i></i>'.repeat(lead);
  for (let i = 1; i <= days; i++) {
    const dn = R.dayNumber(new Date(y, m, i)), sh = SAVE.days[dn];
    let cls = 'cd', inner = i, ok = false, title = longDate(dn);
    if (dn < 1 || dn > n) cls += ' off';
    else if (sh && sh.st === 'won') { cls += ' won' + (sh.late ? ' late' : ''); inner = `${i}<small>${sh.g.length}/6</small>`; ok = true; }
    else if (sh && sh.st === 'lost') { cls += ' lost' + (sh.late ? ' late' : ''); inner = `${i}<small>×</small>`; ok = true; }
    else if (sh) { cls += ' going'; inner = `${i}<small>${sh.g.length}/6</small>`; ok = true; }
    else if (dn === n) { cls += ' today'; inner = `${i}<small>today</small>`; ok = true; }
    else if (dn >= n - R.ARCHIVE_DAYS) { cls += ' missed'; inner = `${i}<small>print</small>`; ok = true; }
    else cls += ' gone';
    if (dn === n) cls += ' now';
    html += ok ? `<button type="button" class="${cls}" data-day="${dn}" title="${title}">${inner}</button>` : `<span class="${cls}">${inner}</span>`;
  }
  $('calGrid').innerHTML = html;
  const minM = { y: 2024, m: 0 }, now = new Date();
  $('calPrev').disabled = y === minM.y && m === minM.m;
  $('calNext').disabled = y === now.getFullYear() && m === now.getMonth();
  $('bookFin').innerHTML = FINISHES.map((f) => {
    const open = wins() >= f.need;
    return `<button type="button" class="tset${SAVE.finish === f.id ? ' on' : ''}" data-fin="${f.id}" ${open ? '' : 'disabled'}>
      <span class="tdisc" style="--f0:${f.face[0]};--f1:${f.face[1]};--fe:${f.edge};--tink:${f.letter};font-family:${f.font.replace(/"/g, "'")}">A</span>
      <span>${f.name}<small>${open ? (SAVE.finish === f.id ? 'In the case' : 'Use it') : `Print ${f.need} words`}</small></span></button>`;
  }).join('');
}
$('calGrid').addEventListener('click', (e) => {
  const b = e.target.closest('button[data-day]'); if (!b) return;
  goFullscreen(); A.initAudio(); A.sfx.ui();
  const dn = +b.dataset.day; wipe(() => beginDay(dn));
});
$('calPrev').addEventListener('click', () => { bookMonth.m--; if (bookMonth.m < 0) { bookMonth.m = 11; bookMonth.y--; } A.sfx.ui(); renderBook(); });
$('calNext').addEventListener('click', () => { bookMonth.m++; if (bookMonth.m > 11) { bookMonth.m = 0; bookMonth.y++; } A.sfx.ui(); renderBook(); });
$('bookFin').addEventListener('click', (e) => {
  const b = e.target.closest('button[data-fin]'); if (!b || b.disabled) return;
  SAVE.finish = b.dataset.fin; persist(); A.sfx.ui(); renderBook();
});
$('bookBack').addEventListener('click', () => {
  A.sfx.ui();
  if (bookFrom === 'result' && resultSheet && S.sheet) openResult(resultSheet, false);
  else if (bookFrom === 'menu' && S.sheet) showScreen('menu');
  else openTitle();
});

// ---------- settings and the menu ----------
let setFrom = 'title';
export function openSettings(from) {
  setFrom = from;
  const el = $('settings').querySelector('.sliders');
  el.innerHTML = `<label for="sMusic">Music</label><input id="sMusic" type="range" min="0" max="1" step="0.05" value="${SAVE.music}">
    <label for="sSfx">Sound effects</label><input id="sSfx" type="range" min="0" max="1" step="0.05" value="${SAVE.sfx}">
    <label for="sReduced">Calm effects</label><input id="sReduced" type="checkbox" ${SAVE.reduced ? 'checked' : ''}>
    <label for="sStrict">Strict press</label><input id="sStrict" type="checkbox" ${SAVE.strict ? 'checked' : ''}>`;
  const apply = () => {
    SAVE.music = +el.querySelector('#sMusic').value; SAVE.sfx = +el.querySelector('#sSfx').value;
    SAVE.reduced = el.querySelector('#sReduced').checked; SAVE.strict = el.querySelector('#sStrict').checked;
    V.reduced = SAVE.reduced || V.prefReduced; A.setVolumes(SAVE.music, SAVE.sfx); persist();
  };
  el.querySelectorAll('input').forEach((i) => i.addEventListener('input', apply));
  showScreen('settings');
}
$('settingsDone').addEventListener('click', () => { A.sfx.ui(); if (setFrom === 'menu') showScreen('menu'); else openTitle(); });
export function openMenu() { if (app.screen !== 'play') return; hideHint(); A.sfx.ui(); showScreen('menu'); }
$('menuBtn').addEventListener('click', openMenu);
$('menuResume').addEventListener('click', () => { A.sfx.ui(); showScreen(null); });
$('menuHow').addEventListener('click', () => { A.sfx.ui(); openHowto('menu'); });
$('menuBook').addEventListener('click', () => { A.sfx.ui(); openBook('menu'); });
$('menuSettings').addEventListener('click', () => { A.sfx.ui(); openSettings('menu'); });
$('menuHome').addEventListener('click', () => { A.sfx.ui(); wipe(openTitle); });

// the mini tiles in How to play take the marks' real colours
document.documentElement.style.setProperty('--hit', MARK.hit.fill);
document.documentElement.style.setProperty('--near', MARK.near.fill);
document.documentElement.style.setProperty('--miss', MARK.miss.fill);
export { finishOf };
