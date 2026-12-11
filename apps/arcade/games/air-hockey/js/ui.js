// The DOM screens: title, the league table and next fixture, friendlies,
// the trophy cabinet, pause, settings, the end of a match and of a season.
import { RIVALS, RIVAL, TIERS, TABLES } from './data.js';
import { app, SAVE, persist, recordMatch, closeSeason } from './save.js';
import { newSeason, opponent, playRound, standings, position, finished, outlook } from './league.js';
import * as A from './audio.js';
import { S, startMatch, startDemo } from './world.js';
import { portrait } from './art.js';
import { V } from './gfx.js';
import * as FX from './fx.js';

const $ = (id) => document.getElementById(id);
const ord = (n) => n + (n === 1 ? 'st' : n === 2 ? 'nd' : n === 3 ? 'rd' : 'th');
const kmh = (sp) => Math.round(sp * 0.072);
const TWIST = { bumpers: 'Two bollards on the halfway line.', springs: 'Springy rails: banks come back faster.', turntable: 'A turntable in the middle spins the puck.', gates: 'Gates slide across both goals.' };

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
// portrait fullscreen (owner's rule: every game takes the whole screen); must run inside the click
function goFullscreen() { if (!document.fullscreenElement) window.kbEnterFullscreen?.(document.documentElement); }
function menuMusic() { A.initAudio(); if (A.getSongMode() !== 'menu') A.startSong('title', 'menu'); }
function nameOf(id) { return id === 'you' ? 'You' : RIVAL[id].name; }
function face(id) { return id === 'you' ? '<span class="youdot"></span>' : `<img src="${portrait(RIVAL[id])}" alt="">`; }
export function cupSvg(col) {
  return `<svg viewBox="0 0 64 64" aria-hidden="true"><path d="M18 8h28v10c0 12-6 20-14 20S18 30 18 18z" fill="${col}" stroke="#2a0f2c" stroke-width="3.5" stroke-linejoin="round"/><path d="M18 13H9c0 9 5 14 11 14M46 13h9c0 9-5 14-11 14" fill="none" stroke="#2a0f2c" stroke-width="3.5"/><path d="M28 38h8v8h-8z" fill="${col}" stroke="#2a0f2c" stroke-width="3"/><rect x="19" y="46" width="26" height="9" rx="3" fill="#6b4a2b" stroke="#2a0f2c" stroke-width="3.5"/><path d="M24 13c0 8 2 13 5 16" stroke="#fff" stroke-width="3" fill="none" opacity=".6" stroke-linecap="round"/></svg>`;
}

// ---------- title ----------
export function openTitle() {
  setPlayUI(false); showScreen('title'); app.paused = false;
  if (!S.m || S.mode !== 'demo') startDemo();
  const T = TIERS[SAVE.tier], cups = SAVE.cups.reduce((a, b) => a + b, 0), se = SAVE.season;
  $('titleBest').innerHTML = SAVE.totals.matches ? `<b>${T.name}</b> · ${cups} ${cups === 1 ? 'cup' : 'cups'} · ${SAVE.totals.wins} ${SAVE.totals.wins === 1 ? 'win' : 'wins'}` : 'Five rivals, each on a home table with a twist.';
  const btn = $('playBtn'), done = se && finished(se);
  btn.firstChild.textContent = done ? 'Final table' : se ? 'Next match' : 'Start the season';
  btn.querySelector('small').textContent = done ? 'The season is over' : se ? `Round ${se.round + 1} of 5 · v ${RIVALS[se.round].name}` : T.name;
}
$('playBtn').addEventListener('click', () => { menuMusic(); A.sfx.ui(); openLeague(); });
$('tableBtn').addEventListener('click', () => { menuMusic(); A.sfx.ui(); openLeague(); });
$('friendlyBtn').addEventListener('click', () => { menuMusic(); A.sfx.ui(); openFriendly(); });
$('cabinetBtn').addEventListener('click', () => { menuMusic(); A.sfx.ui(); openCabinet(); });
$('settingsBtn').addEventListener('click', () => { menuMusic(); buildSliders($('settings').querySelector('.sliders')); showScreen('settings'); });
$('settingsDone').addEventListener('click', () => { persist(); showScreen('title'); });
function buildSliders(el) {
  el.innerHTML = `<label for="sMusic">Music</label><input id="sMusic" type="range" min="0" max="1" step="0.05" value="${SAVE.music}">
    <label for="sSfx">Sound effects</label><input id="sSfx" type="range" min="0" max="1" step="0.05" value="${SAVE.sfx}">
    <label for="sReduced">Calm effects</label><input id="sReduced" type="checkbox" ${SAVE.reduced ? 'checked' : ''}>`;
  const apply = () => { SAVE.music = +el.querySelector('#sMusic').value; SAVE.sfx = +el.querySelector('#sSfx').value; SAVE.reduced = el.querySelector('#sReduced').checked; V.reduced = SAVE.reduced || V.prefReduced; A.setVolumes(SAVE.music, SAVE.sfx); persist(); };
  el.querySelectorAll('input').forEach((i) => i.addEventListener('input', apply));
}

// ---------- the league ----------
function tableHtml(season, compact) {
  const rows = standings(season).map((r, i) => `<tr class="${r.id === 'you' ? 'you' : ''}"><td>${i + 1}</td><td class="nm">${face(r.id)}${nameOf(r.id)}</td><td>${r.p}</td>${compact ? '' : `<td>${r.w}</td><td>${r.d}</td><td>${r.l}</td>`}<td>${r.gf - r.ga > 0 ? '+' : ''}${r.gf - r.ga}</td><td class="pts">${r.pts}</td></tr>`).join('');
  return `<tr><th></th><th></th><th>P</th>${compact ? '' : '<th>W</th><th>D</th><th>L</th>'}<th>GD</th><th>Pts</th></tr>${rows}`;
}
export function openLeague() {
  // a season played out but not yet closed (the tab shut on the last result): show how it ended
  if (SAVE.season && finished(SAVE.season)) { openSeasonEnd(); return; }
  if (!SAVE.season) { SAVE.season = newSeason(SAVE.tier, (Math.random() * 2 ** 31) >>> 0 || 1); persist(); }
  const se = SAVE.season, T = TIERS[se.tier], R = RIVALS[se.round];
  $('lgTitle').textContent = T.name;
  $('lgRound').textContent = `Round ${se.round + 1} of 5`;
  $('lgTable').innerHTML = tableHtml(se);
  const tb = TABLES[R.table], tw = tb.twist ? ` ${TWIST[tb.twist]}` : '';
  const h = SAVE.h2h[R.id], rec = h.w + h.d + h.l ? `<p class="small">You v ${R.name}: won ${h.w}, drew ${h.d}, lost ${h.l}.</p>` : '';
  $('lgNext').innerHTML = `<div class="fixture"><img src="${portrait(R)}" alt=""><div><div class="at">Next · away at ${tb.name}</div><b>${R.name}, ${R.title}</b><p>${R.blurb}${tw}</p>${rec}</div></div>`;
  $('lgPlay').firstChild.textContent = `Play ${R.name}`;
  if (se.round === 0) $('lgNext').innerHTML += '<p class="small">Two-minute matches. Three points for a win, one for a draw. Top the table to win the cup and go up a league.</p>';
  showScreen('league');
}
$('lgBack').addEventListener('click', () => { A.sfx.ui(); openTitle(); });
$('lgPlay').addEventListener('click', () => {
  const se = SAVE.season; if (!se) return;
  goFullscreen(); A.initAudio(); wipe(() => begin({ mode: 'league', rival: opponent(se), tier: se.tier }));
});

// ---------- friendlies ----------
function openFriendly() {
  $('frList').innerHTML = RIVALS.map((R) => { const h = SAVE.h2h[R.id]; return `<button class="rv" type="button" data-id="${R.id}" data-kb-play><img src="${portrait(R)}" alt=""><div class="nm">${R.name}, ${R.title}<small>${TABLES[R.table].name}</small></div><div class="rec">${h.w}-${h.d}-${h.l}</div></button>`; }).join('');
  $('frList').querySelectorAll('button').forEach((b) => b.addEventListener('click', () => { goFullscreen(); A.initAudio(); const id = b.dataset.id; wipe(() => begin({ mode: 'friendly', rival: id, tier: SAVE.tier })); }));
  showScreen('friendly');
}
$('frBack').addEventListener('click', () => { A.sfx.ui(); openTitle(); });

// ---------- the trophy cabinet ----------
function openCabinet() {
  $('cabCups').innerHTML = TIERS.map((T, i) => `<div class="${SAVE.cups[i] ? '' : 'none'}">${cupSvg(T.col)}<b>${SAVE.cups[i]}</b>${T.cup}</div>`).join('');
  const t = SAVE.totals;
  $('cabStats').innerHTML = `<div><b>${t.matches}</b>matches</div><div><b>${t.wins}-${t.draws}-${t.matches - t.wins - t.draws}</b>won, drawn, lost</div><div><b>${t.goals}</b>goals</div><div><b>${t.curlers}</b>curlers</div><div><b>${kmh(SAVE.best.speed)} km/h</b>fastest hit</div><div><b>${SAVE.best.rally}</b>longest rally</div>`;
  $('cabH2h').innerHTML = RIVALS.map((R) => { const h = SAVE.h2h[R.id]; return `<div class="rv"><img src="${portrait(R)}" alt=""><div class="nm">${R.name}<small>${R.title}</small></div><div class="rec">${h.w}-${h.d}-${h.l}</div></div>`; }).join('');
  showScreen('cabinet');
}
$('cabBack').addEventListener('click', () => { A.sfx.ui(); openTitle(); });

// ---------- play ----------
let last = null;
export function begin(opts) {
  last = opts;
  setPlayUI(true); showScreen(null); app.screen = 'play'; app.paused = false;
  S.onEnd = endMatch;
  startMatch(opts);
}
export function pauseGame() {
  if (app.screen !== 'play' || app.paused || !S.m || S.m.over || S.mode === 'demo') return;
  app.paused = true; A.suspend();
  $('pauseNote').textContent = S.mode === 'league' ? 'Leave now and this match counts as a 3-0 loss.' : 'A friendly: leave whenever you like.';
  buildSliders($('pause').querySelector('.sliders')); showScreen('pause');
}
export function resumeGame() { if (!app.paused) return; app.paused = false; A.resume(); showScreen(null); app.screen = 'play'; }
$('resumeBtn').addEventListener('click', resumeGame);
$('quitBtn').addEventListener('click', () => {
  app.paused = false; A.resume(); A.stopSong();
  const m = S.m;
  if (S.mode === 'league' && m && !m.over) { m.score = [0, 3]; m.over = true; m.winner = 1; endMatch(m, true); return; }
  wipe(() => { openTitle(); menuMusic(); });
});

// ---------- the end of a match ----------
function endMatch(m, forfeit) {
  if (app.screen !== 'play') return;
  setPlayUI(false);
  const R = S.rival, [gf, ga] = m.score, res = gf > ga ? 1 : gf < ga ? -1 : 0;
  const news = recordMatch(SAVE, R.id, m);
  const lines = [];
  let roundHtml = '';
  const league = S.mode === 'league' && SAVE.season;
  if (league) {
    const se = SAVE.season, before = position(se);
    playRound(se, gf, ga);
    const pts = res > 0 ? 3 : res === 0 ? 1 : 0, pos = position(se);
    lines.push(`<b>${pts ? `+${pts} ${pts === 1 ? 'point' : 'points'}` : 'No points'}.</b> You're ${ord(pos)} in the table${pos < before ? ', up from ' + ord(before) : pos > before && se.round > 1 ? ', down from ' + ord(before) : ''}.`);
    const o = outlook(se);
    if (!finished(se)) { if (o.clinched) lines.push('<b>The cup is yours</b> whatever happens next!'); else if (o.gone && pos > 1) lines.push('The cup is out of reach this season, but every place counts.'); }
    const games = se.results[se.results.length - 1].filter(([a]) => a !== 'you');
    roundHtml = `<div class="lbl">Also this round</div><div class="games">${games.map(([a, b, x, y]) => `${nameOf(a)} ${x}–${y} ${nameOf(b)}`).join('<br>')}</div>`;
  }
  if (forfeit) lines.unshift('You left the table: a 3-0 loss.');
  if (m.stats.curlers[0]) lines.push(`${m.stats.curlers[0]} ${m.stats.curlers[0] === 1 ? 'curler' : 'curlers'}!`);
  if (news.speed) lines.push(`<b>Your fastest hit yet!</b> ${kmh(SAVE.best.speed)} km/h.`);
  if (news.rally) lines.push(`<b>Your longest rally yet!</b> ${SAVE.best.rally} hits.`);
  persist();
  $('resTitle').textContent = forfeit ? 'Forfeit' : res > 0 ? 'You win!' : res < 0 ? `${R.name} wins` : 'A draw';
  $('resScore').textContent = `${gf} – ${ga}`;
  $('resNotes').innerHTML = lines.map((l) => `<p>${l}</p>`).join('');
  $('resStats').innerHTML = `<div><b>${m.stats.shots[0]}</b>shots</div><div><b>${m.stats.saves[0]}</b>saves</div><div><b>${kmh(m.stats.top)} km/h</b>fastest hit</div><div><b>${m.stats.rally}</b>longest rally</div>`;
  $('resRound').innerHTML = roundHtml;
  $('resNext').style.display = league ? '' : 'none';
  $('resNext').firstChild.textContent = league && finished(SAVE.season) ? 'Final table' : 'Table';
  $('resAgain').style.display = league ? 'none' : '';
  showScreen('result');
}
$('resNext').addEventListener('click', () => { A.sfx.ui(); menuMusic(); if (SAVE.season && finished(SAVE.season)) openSeasonEnd(); else openLeague(); });
$('resAgain').addEventListener('click', () => { if (!last) return; goFullscreen(); A.initAudio(); wipe(() => begin(last)); });
$('resHome').addEventListener('click', () => { A.sfx.ui(); menuMusic(); if (SAVE.season && finished(SAVE.season)) openSeasonEnd(); else openTitle(); });

// ---------- the end of a season ----------
function openSeasonEnd() {
  const se = SAVE.season; if (!se) { openTitle(); return; }
  const table = tableHtml(se, true);
  const r = closeSeason(SAVE); persist();
  const T = TIERS[r.tier];
  $('seTitle').textContent = r.won ? `${T.cup}!` : `${ord(r.pos)} in the ${T.name}`;
  $('seCup').innerHTML = r.won ? cupSvg(T.col) : '';
  const lines = [];
  if (r.won && r.up) lines.push(`<b>Champions!</b> Next season you go up to the <b>${TIERS[SAVE.tier].name}</b>, and every rival plays sharper.`);
  else if (r.won) lines.push(`<b>Champions of the top league!</b> Defend the ${T.cup} next season.`);
  else lines.push(r.pos === 2 ? 'So close. Top the table to win the cup and go up.' : 'Top the table to win the cup and go up a league.');
  $('seNotes').innerHTML = lines.map((l) => `<p>${l}</p>`).join('');
  $('seTable').innerHTML = table;
  showScreen('seasonEnd');
  if (r.won) { A.sfx.cup(); FX.confetti(360); for (let i = 0; i < 5; i++) setTimeout(() => FX.rocket(40 + Math.random() * 280, V.H, 120 + Math.random() * 200, ['#ffd166', '#3ec5ff', '#ff6b8b'][i % 3], true), 300 + i * 350); }
}
$('seNext').addEventListener('click', () => { A.sfx.ui(); openLeague(); });
$('seHome').addEventListener('click', () => { A.sfx.ui(); openTitle(); });
