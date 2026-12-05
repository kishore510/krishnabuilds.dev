// The DOM screens: title, race board (seasons and the daily race), the
// briefing before a race, standings after it, the season finale, sails,
// pause and settings.
import { SEASONS, SKIPPERS, VENUES, WINDS, POINTS, SAILS, NEW_THINGS, PODIUM } from './data.js';
import { app, SAVE, persist, seasonOpen, unlockSail, today, yesterday } from './save.js';
import * as A from './audio.js';
import * as R from './race.js';
import { S, startRace, startMenuRace, refreshLooks } from './world.js';
import { V } from './gfx.js';
import { drawSailPreview } from './art.js';

const $ = (id) => document.getElementById(id);
const ORD = (n) => n + (n === 1 ? 'st' : n === 2 ? 'nd' : n === 3 ? 'rd' : 'th');
const TROPHY = ['', '🏆', '🥈', '🥉', '⛵'];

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
  $('tackBtn').style.display = on ? 'block' : 'none';
  document.body.classList.toggle('playing', on);
  window.kbSetChromeHidden?.(on);
}
export function goFullscreen() { if (!document.fullscreenElement) window.kbEnterFullscreen?.(document.documentElement); }
function menuMusic() { A.initAudio(); if (A.getSongMode() !== 'menu') A.startSong('title', 'menu'); }
function backdrop() { if (!S.menu) startMenuRace(); }

// ---------- title / settings ----------
export function openTitle() { setPlayUI(false); backdrop(); showScreen('title'); }
$('playBtn').addEventListener('click', () => { goFullscreen(); menuMusic(); A.sfx.ui(); wipe(openBoard); });
$('sailsBtn').addEventListener('click', () => { menuMusic(); A.sfx.ui(); openSails('title'); });
$('settingsBtn').addEventListener('click', () => { menuMusic(); buildSliders($('settings').querySelector('.sliders')); showScreen('settings'); });
$('settingsDone').addEventListener('click', () => { persist(); showScreen('title'); });
function buildSliders(el) {
  el.innerHTML = `<label for="sMusic">Music</label><input id="sMusic" type="range" min="0" max="1" step="0.05" value="${SAVE.music}">
    <label for="sSfx">Sound effects</label><input id="sSfx" type="range" min="0" max="1" step="0.05" value="${SAVE.sfx}">
    <label for="sReduced">Calm effects</label><input id="sReduced" type="checkbox" ${SAVE.reduced ? 'checked' : ''}>`;
  const apply = () => { SAVE.music = +el.querySelector('#sMusic').value; SAVE.sfx = +el.querySelector('#sSfx').value; SAVE.reduced = el.querySelector('#sReduced').checked; V.reduced = SAVE.reduced || V.prefReduced; A.setVolumes(SAVE.music, SAVE.sfx); persist(); };
  el.querySelectorAll('input').forEach((i) => i.addEventListener('input', apply));
}

// ---------- the race board ----------
const BANDS = ['linear-gradient(135deg,#8ff0e8,#1fb5c9)', 'linear-gradient(135deg,#ffd29a,#e8642f)', 'linear-gradient(135deg,#b7c6ff,#2b3a7a)', 'linear-gradient(135deg,#fff1a8,#ffb703)'];
const ICONS = ['☀️', '🍂', '❄️', '📅'];
let confirmSeason = -1;
export function openBoard() {
  app.screen = 'board'; setPlayUI(false); menuMusic(); backdrop();
  const cards = SEASONS.map((se, i) => {
    const open = seasonOpen(i), cur = SAVE.season && SAVE.season.si === i ? SAVE.season : null, best = SAVE.best[se.id];
    let status = '', btn = '';
    if (!open) { status = `🔒 Finish ${SEASONS[i - 1].name} in the top ${PODIUM} to open`; btn = `<button class="btn alt" type="button" disabled>Locked</button>`; }
    else if (cur) { status = `Race ${cur.race + 1} of ${se.races.length} next · you have ${cur.pts[0]} pts`; btn = `<button class="btn go" type="button" data-s="${i}">Continue ▶</button>`; }
    else {
      status = best ? `Best finish: ${TROPHY[best]} ${ORD(best)}` : `${se.races.length} races`;
      const other = SAVE.season && SAVE.season.si !== i;
      btn = `<button class="btn ${other ? 'alt' : 'go'}" type="button" data-s="${i}">${confirmSeason === i ? 'Tap again to switch' : best ? 'Sail it again' : 'Start'}</button>`;
      if (other) status += `<br><small>Starting ends your ${SEASONS[SAVE.season.si].name}.</small>`;
    }
    return `<div class="scard ${open ? '' : 'locked'}"><div class="band" style="background:${BANDS[i]}">${ICONS[i]}</div><h3>${se.name}</h3><div>${se.blurb}</div><div class="st">${status}</div>${btn}</div>`;
  });
  const d = today(), dn = SAVE.daily.date === d, streak = SAVE.daily.last === d || SAVE.daily.last === yesterday() ? SAVE.daily.streak : 0;
  const spec = R.dailySpec(d);
  cards.push(`<div class="scard"><div class="band" style="background:${BANDS[3]}">${ICONS[3]}</div><h3>Daily race</h3><div>Today: ${VENUES[spec.venue].name}, ${windWords(spec.wind)}. The same water for everyone.</div>
    <div class="st">${dn && SAVE.daily.bestPlace ? `Today's best: ${ORD(SAVE.daily.bestPlace)}` : 'Not raced today'}${streak ? ` · ${streak}-day streak` : ''}</div><button class="btn go" type="button" data-daily="1">Race today ▶</button></div>`);
  $('seasons').innerHTML = cards.join('');
  showScreen('board');
}
$('seasons').addEventListener('click', (e) => {
  const b = e.target.closest('button'); if (!b || b.disabled) return;
  A.sfx.ui();
  if (b.dataset.daily) { openBrief(R.dailySpec(today())); return; }
  const i = +b.dataset.s;
  if (SAVE.season && SAVE.season.si === i) { openBrief(R.seasonSpec(i, SAVE.season.race)); return; }
  if (SAVE.season && confirmSeason !== i) { confirmSeason = i; openBoard(); return; }
  confirmSeason = -1;
  SAVE.season = { si: i, race: 0, pts: [0, 0, 0, 0], results: [] }; persist();
  openBrief(R.seasonSpec(i, 0));
});
$('boardTitle').addEventListener('click', () => { A.sfx.ui(); confirmSeason = -1; wipe(openTitle); });
$('boardSails').addEventListener('click', () => { A.sfx.ui(); openSails('board'); });

// ---------- briefing ----------
function windWords(w) {
  const W = WINDS[w];
  const bits = [`${W.kn} kn`];
  if (W.gusts) bits.push(W.kn >= 16 ? 'storm gusts' : 'gusts and lulls');
  if (W.shift >= 10) bits.push('big shifts'); else if (W.shift > 0) bits.push('small shifts'); else if (!W.gusts) bits.push('steady');
  return bits.join(', ');
}
let pending = null;
export function openBrief(spec) {
  pending = spec;
  const Vn = VENUES[spec.venue];
  if (spec.mode === 'season') {
    const se = SEASONS[spec.season];
    $('briefKicker').textContent = `${se.name} · race ${spec.race + 1} of ${se.races.length}`;
  } else $('briefKicker').textContent = `Daily race · ${spec.date}`;
  $('briefName').textContent = Vn.name;
  const laps = Vn.marks.length;
  $('briefWind').innerHTML = `<b>Wind:</b> ${windWords(spec.wind)}<br><b>Course:</b> round ${laps} mark${laps > 1 ? 's' : ''} in order, then cross the finish line.`;
  const nt = Vn.newThing && NEW_THINGS[Vn.newThing];
  const first = !nt && spec.venue === 'harbour';
  $('briefNew').innerHTML = first ? '<b>How to sail:</b> drag on the left to steer. Your speed depends on your angle to the wind: keep the white tick out of the red. Round each orange mark, then cross the line.'
    : nt ? `<b>${spec.venue === 'storm' ? 'Watch out' : 'New here'}:</b> ${nt}` : '';
  $('briefNew').style.display = $('briefNew').innerHTML ? '' : 'none';
  const pts = spec.mode === 'season' && SAVE.season ? SAVE.season.pts : null;
  $('briefFleet').innerHTML = SKIPPERS.map((K, i) => `<span class="chip"><i style="--c:${K.sail === '#ffffff' ? '#1fb5c9' : K.sail}"></i>${K.name}${pts ? ` · ${pts[i]}` : ''}</span>`).join('');
  drawCourse($('courseCv'), spec);
  showScreen('brief');
}
$('briefBack').addEventListener('click', () => { A.sfx.ui(); openBoard(); });
$('briefGo').addEventListener('click', () => { A.sfx.ui(); begin(pending); });

// a little chart of the course: land, marks in order, the line and the wind
function drawCourse(cv, spec) {
  const c = cv.getContext('2d'), Vn = VENUES[spec.venue], [bx0, by0, bx1, by1] = Vn.bounds, W = cv.width, H = cv.height;
  const sc = Math.min(W / (bx1 - bx0), H / (by1 - by0)) * 0.92, ox = W / 2 - (bx0 + bx1) / 2 * sc, oy = H / 2 - (by0 + by1) / 2 * sc;
  const X = (x) => ox + x * sc, Y = (y) => oy + y * sc;
  c.fillStyle = Vn.water[1]; c.fillRect(0, 0, W, H);
  c.fillStyle = '#ffd98a'; c.strokeStyle = '#2a0f2c'; c.lineWidth = 3;
  for (const l of [...Vn.land, ...Vn.rocks]) { c.beginPath(); c.arc(X(l.x), Y(l.y), l.r * sc, 0, Math.PI * 2); c.fill(); }
  c.fillStyle = '#6fcf5a'; for (const l of Vn.land) { c.beginPath(); c.arc(X(l.x), Y(l.y), Math.max(0, l.r - 16) * sc, 0, Math.PI * 2); c.fill(); }
  c.setLineDash([8, 8]); c.strokeStyle = 'rgba(255,255,255,.8)'; c.lineWidth = 3;
  c.beginPath(); c.moveTo(X(0), Y(0)); Vn.marks.forEach(([x, y]) => c.lineTo(X(x), Y(y))); c.lineTo(X(0), Y(0)); c.stroke(); c.setLineDash([]);
  c.strokeStyle = '#2a0f2c'; c.lineWidth = 5; c.beginPath(); c.moveTo(X(Vn.line[0][0]), Y(Vn.line[0][1])); c.lineTo(X(Vn.line[1][0]), Y(Vn.line[1][1])); c.stroke();
  Vn.marks.forEach(([x, y], i) => { c.fillStyle = '#ff7a1a'; c.beginPath(); c.arc(X(x), Y(y), 15, 0, Math.PI * 2); c.fill(); c.lineWidth = 3; c.stroke(); c.fillStyle = '#fff'; c.font = '900 17px system-ui'; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText(String(i + 1), X(x), Y(y) + 1); });
  // wind arrow
  const a = Vn.dir * Math.PI / 180 + Math.PI, cx = 60, cy = 60;
  c.save(); c.translate(cx, cy); c.rotate(a); c.fillStyle = '#fff4dc'; c.strokeStyle = '#2a0f2c'; c.lineWidth = 3;
  c.beginPath(); c.moveTo(30, 0); c.lineTo(4, -16); c.lineTo(8, -6); c.lineTo(-28, -6); c.lineTo(-28, 6); c.lineTo(8, 6); c.lineTo(4, 16); c.closePath(); c.fill(); c.stroke(); c.restore();
  c.fillStyle = '#fff4dc'; c.strokeStyle = '#2a0f2c'; c.lineWidth = 4; c.font = '900 18px system-ui'; c.textAlign = 'center'; c.strokeText('WIND', cx, cy + 46); c.fillText('WIND', cx, cy + 46);
}

export function begin(spec) {
  A.initAudio(); goFullscreen();
  pending = spec; app.paused = false;
  wipe(() => { showScreen(null); app.screen = 'play'; setPlayUI(true); startRace(spec, endRace); });
}

// ---------- after a race ----------
function endRace(race) {
  setPlayUI(false);
  const spec = race.spec, res = race.results, you = res.find((r) => r.i === 0), place = you.place;
  SAVE.races++; if (place === 1) SAVE.wins++;
  const unlocked = [];
  if (place === 1 && unlockSail('sunrise')) unlocked.push('Sunrise');
  const b = race.boats[0];
  const stats = [`⏱ ${you.t ? fmt(you.t) : 'Still sailing at the end'}`, `↺ Tacks: <b>${b.tacks}</b>${b.gybes ? ` · gybes: <b>${b.gybes}</b>` : ''}`];
  const winner = res[0];
  if (winner.i !== 0 && you.t && winner.t) stats.push(`🏁 <b>${(you.t - winner.t).toFixed(1)} s</b> behind ${SKIPPERS[winner.i].name}`);
  else if (place === 1 && res[1].t) stats.push(`🏁 <b>${(res[1].t - you.t).toFixed(1)} s</b> ahead of ${SKIPPERS[res[1].i].name}`);
  let note = '';
  if (b.tacks > 14) note = 'Lots of tacks: each one costs speed. Hold each tack longer.';
  else if (place > 2) note = 'Sail just outside the red with the tick in the green going upwind, and steer through the dark gusts.';
  $('resAgain').style.display = 'none'; $('resNext').style.display = '';
  if (spec.mode === 'season') {
    const se = SEASONS[spec.season], cur = SAVE.season;
    const before = rankBy(cur.pts);
    res.forEach((r) => { cur.pts[r.i] += POINTS[r.place - 1]; });
    const places = [0, 0, 0, 0]; res.forEach((r) => { places[r.i] = r.place; }); cur.results.push(places);
    cur.race++;
    const after = rankBy(cur.pts, cur.results);
    $('resKicker').textContent = `${se.name} · race ${spec.race + 1} of ${se.races.length}`;
    $('resTitle').textContent = race.V.name;
    $('resBadge').textContent = `${ORD(place)} place`;
    $('resTableLabel').textContent = 'Standings';
    $('resTable').innerHTML = after.map((i, k) => {
      const mv = before.indexOf(i) - k;
      return row(k + 1, i, `${cur.pts[i]}<small> pts</small>`, `+${POINTS[places[i] - 1]} for ${ORD(places[i])}`, cur.race > 1 && mv ? (mv > 0 ? `<span class="up">▲${mv}</span>` : `<span class="dn">▼${-mv}</span>`) : '');
    }).join('');
    const done = cur.race >= se.races.length;
    $('resNext').textContent = done ? 'Prize-giving ▶' : 'Next race ▶';
    if (!done) { const [v] = se.races[cur.race]; stats.push(`➡ Next: <b>${VENUES[v].name}</b>`); }
  } else {
    const d = today();
    if (SAVE.daily.date !== d) { SAVE.daily.date = d; SAVE.daily.bestPlace = 0; SAVE.daily.bestTime = 0; }
    const newBest = !SAVE.daily.bestPlace || place < SAVE.daily.bestPlace || (place === SAVE.daily.bestPlace && you.t && you.t < SAVE.daily.bestTime);
    if (newBest) { SAVE.daily.bestPlace = place; SAVE.daily.bestTime = you.t || 0; }
    if (SAVE.daily.last !== d) { SAVE.daily.streak = SAVE.daily.last === yesterday() ? SAVE.daily.streak + 1 : 1; SAVE.daily.last = d; }
    if (SAVE.daily.streak >= 3 && unlockSail('tide')) unlocked.push('Tide Chart');
    $('resKicker').textContent = `Daily race · ${d}`;
    $('resTitle').textContent = race.V.name;
    $('resBadge').textContent = `${ORD(place)} place`;
    $('resTableLabel').textContent = 'Result';
    $('resTable').innerHTML = res.map((r) => row(r.place, r.i, r.t ? fmt(r.t) : '—', SKIPPERS[r.i].style || '')).join('');
    stats.push(`📅 Today's best: <b>${ORD(SAVE.daily.bestPlace)}</b>${newBest ? ' (new!)' : ''} · streak <b>${SAVE.daily.streak}</b>`);
    $('resAgain').style.display = ''; $('resNext').style.display = 'none';
  }
  if (unlocked.length) note = `New sail: <b>${unlocked.join(', ')}</b>! Pick it in Sails.` + (note ? '<br>' + note : '');
  $('resStats').innerHTML = stats.join('<br>');
  $('resNote').innerHTML = note;
  persist();
  showScreen('result');
  A.startSong('title', 'menu');
}
function fmt(t) { return `${Math.floor(t / 60)}:${(t % 60).toFixed(1).padStart(4, '0')}`; }
function row(n, i, right, sub, mv) {
  const K = SKIPPERS[i];
  return `<div class="row4 ${i === 0 ? 'you' : ''}"><span class="n">${n}</span><span class="dot" style="--c:${i === 0 ? '#1fb5c9' : K.sail}"></span><span class="nm">${i === 0 ? 'YOU' : K.name} ${mv || ''}${sub ? `<small>${sub}</small>` : ''}</span><span class="pts">${right}</span></div>`;
}
// order boats by points; ties go to whoever did better in the latest race
function rankBy(pts, results) {
  const last = results && results.length ? results[results.length - 1] : [1, 2, 3, 4];
  return [0, 1, 2, 3].sort((a, b) => pts[b] - pts[a] || last[a] - last[b]);
}
$('resBoard').addEventListener('click', () => { A.sfx.ui(); wipe(openBoard); });
$('resAgain').addEventListener('click', () => begin(R.dailySpec(today())));
$('resNext').addEventListener('click', () => {
  A.sfx.ui();
  const cur = SAVE.season;
  if (!cur) { openBoard(); return; }
  if (cur.race >= SEASONS[cur.si].races.length) openFinal(); else openBrief(R.seasonSpec(cur.si, cur.race));
});

// ---------- the prize-giving ----------
function openFinal() {
  const cur = SAVE.season, se = SEASONS[cur.si], order = rankBy(cur.pts, cur.results), place = order.indexOf(0) + 1;
  const prev = SAVE.best[se.id];
  SAVE.best[se.id] = prev ? Math.min(prev, place) : place;
  SAVE.seasonsDone++;
  const unlocked = [];
  const podiumSail = ['lagoon', 'ember', 'night'][cur.si];
  if (place <= PODIUM && unlockSail(podiumSail)) unlocked.push(SAILS.find((s) => s.id === podiumSail).name);
  if (place === 1 && unlockSail('champion')) unlocked.push('Champion');
  const opened = place <= PODIUM && cur.si + 1 < SEASONS.length && !(prev && prev <= PODIUM);
  $('finKicker').textContent = 'Prize-giving';
  $('finTitle').textContent = se.name;
  $('finBadge').textContent = place === 1 ? 'Champion!' : `${ORD(place)} overall`;
  $('finTrophy').textContent = TROPHY[place];
  $('finTable').innerHTML = order.map((i, k) => row(k + 1, i, `${cur.pts[i]}<small> pts</small>`, cur.results.map((r) => r[i]).join(' · '))).join('');
  const lines = [`Races won: <b>${cur.results.filter((r) => r[0] === 1).length}</b> of ${cur.results.length}`];
  if (unlocked.length) lines.push(`New sail${unlocked.length > 1 ? 's' : ''}: <b>${unlocked.join(', ')}</b>`);
  if (opened) lines.push(`<b>${SEASONS[cur.si + 1].name}</b> is open!`);
  $('finStats').innerHTML = lines.join('<br>');
  $('finNote').textContent = place === 1 ? 'The whole harbour is talking about you.' : place <= PODIUM ? 'On the podium. Can you take the top step?' : `A top-${PODIUM} finish opens the next season. Sail it again any time.`;
  SAVE.season = null;
  persist();
  showScreen('final');
  if (place <= PODIUM) A.sfx.trophy();
}
$('finBoard').addEventListener('click', () => { A.sfx.ui(); wipe(openBoard); });

// ---------- sails ----------
let sailsFrom = 'title';
export function openSails(from) {
  if (from) sailsFrom = from;
  $('sailsBody').innerHTML = SAILS.map((s) => {
    const own = SAVE.sails.includes(s.id), on = SAVE.sail === s.id;
    return `<button class="sailcard ${on ? 'on' : ''} ${own ? '' : 'locked'}" type="button" data-sail="${s.id}"><canvas width="192" height="192" data-prev="${s.id}"></canvas><b>${s.name}</b><small>${on ? 'Flying' : own ? 'Tap to fly' : '🔒 ' + s.how}</small></button>`;
  }).join('');
  $('sailsBody').querySelectorAll('canvas[data-prev]').forEach((cv) => drawSailPreview(cv, SAILS.find((s) => s.id === cv.dataset.prev)));
  showScreen('sails');
}
$('sailsBody').addEventListener('click', (e) => {
  const b = e.target.closest('[data-sail]'); if (!b) return;
  if (!SAVE.sails.includes(b.dataset.sail)) { A.sfx.no(); return; }
  SAVE.sail = b.dataset.sail; persist(); A.sfx.ui(); refreshLooks(); openSails();
});
$('sailsBack').addEventListener('click', () => { A.sfx.ui(); if (sailsFrom === 'board') openBoard(); else openTitle(); });

// ---------- pause ----------
export function pauseGame() {
  if (app.screen !== 'play' || app.paused || !S.active) return;
  app.paused = true; A.suspend();
  buildSliders($('pause').querySelector('.sliders'));
  $('pause').classList.add('show');
}
export function resumeGame() {
  if (!app.paused) return;
  app.paused = false; A.resume(); persist();
  $('pause').classList.remove('show');
}
$('resumeBtn').addEventListener('click', resumeGame);
$('quitBtn').addEventListener('click', () => { app.paused = false; A.resume(); A.stopAmbience(); $('pause').classList.remove('show'); S.active = false; S.race = null; persist(); setPlayUI(false); wipe(openBoard); });
