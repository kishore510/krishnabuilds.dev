// The DOM screens: title, the Admirals' Table, the harbour's panel, pause,
// settings and the battle's result.
import { ADMIRALS, ORDERS, RANKS } from './data.js';
import { app, SAVE, persist, flags, daresWon, validLoadout } from './save.js';
import * as A from './audio.js';
import * as R from './battle.js';
import { S, L, startHarbour, startBattle, shuffleFleet, hint } from './world.js';
import { V } from './gfx.js';
import { drawAdmiral, drawFlag, drawMedal, drawOrderIcon } from './art.js';

const $ = (id) => document.getElementById(id);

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
// portrait fullscreen (owner's rule: every game takes the whole screen);
// must run inside the click, before anything async
function goFullscreen() { if (!document.fullscreenElement) window.kbEnterFullscreen?.(document.documentElement); }
function menuMusic() { A.initAudio(); if (A.getSongMode() !== 'menu') A.startSong('title', 'menu'); }

function paint(cv, fn) {
  const R2 = 2, w = +cv.getAttribute('width'), h = +cv.getAttribute('height');
  cv.width = w * R2; cv.height = h * R2; cv.style.width = `calc(${w}px * var(--s, 1))`; cv.style.height = `calc(${h}px * var(--s, 1))`;
  const c = cv.getContext('2d'), save = V.ctx; V.ctx = c; c.scale(R2, R2); fn(w, h); V.ctx = save;
}
const rank = () => RANKS[Math.min(RANKS.length - 1, flags())];
function portrait(cv, a, mood) {
  paint(cv, (w, h) => {
    const c = V.ctx; c.beginPath(); c.arc(w / 2, h / 2, w / 2 - 2, 0, Math.PI * 2); c.fillStyle = a.color + '55'; c.fill(); c.lineWidth = 2.5; c.strokeStyle = '#2a0f2c'; c.stroke();
    c.save(); c.clip(); drawAdmiral(a, w / 2, h / 2 + w * 0.08, w * 0.3, { still: true, mood: mood || 'calm' }); c.restore();
  });
}

// ---------- title ----------
export function openTitle() {
  setPlayUI(false); showScreen('title'); app.paused = false; S.mode = null; S.B = null;
  $('titleBest').textContent = flags() ? `${rank()} · ${flags()}/${ADMIRALS.length} flags · ${daresWon()} dares` : 'Five admirals. One fleet. Sink them all.';
  const next = nextAdmiral();
  $('playBtn').innerHTML = `Set sail<small>vs ${ADMIRALS[next].name}</small>`;
}
export function nextAdmiral() { const open = R.openAdmirals(SAVE.beaten); for (let i = 0; i < open; i++) if (!SAVE.beaten[ADMIRALS[i].id]) return i; return Math.min(SAVE.last, open - 1); }
$('playBtn').addEventListener('click', () => { goFullscreen(); A.initAudio(); A.sfx.ui(); wipe(() => openHarbour(nextAdmiral())); });
$('tableBtn').addEventListener('click', () => { menuMusic(); A.sfx.ui(); openTable(); });
$('settingsBtn').addEventListener('click', () => { menuMusic(); buildSliders($('settings').querySelector('.sliders')); showScreen('settings'); });
$('settingsDone').addEventListener('click', () => { persist(); showScreen('title'); });
function buildSliders(el) {
  el.innerHTML = `<label for="sMusic">Music</label><input id="sMusic" type="range" min="0" max="1" step="0.05" value="${SAVE.music}">
    <label for="sSfx">Sound effects</label><input id="sSfx" type="range" min="0" max="1" step="0.05" value="${SAVE.sfx}">
    <label for="sReduced">Calm effects</label><input id="sReduced" type="checkbox" ${SAVE.reduced ? 'checked' : ''}>`;
  const apply = () => { SAVE.music = +el.querySelector('#sMusic').value; SAVE.sfx = +el.querySelector('#sSfx').value; SAVE.reduced = el.querySelector('#sReduced').checked; V.reduced = SAVE.reduced || V.prefReduced; A.setVolumes(SAVE.music, SAVE.sfx); persist(); };
  el.querySelectorAll('input').forEach((i) => i.addEventListener('input', apply));
}

// ---------- the Admirals' Table ----------
let tableFrom = 'title';
export function openTable(from) {
  tableFrom = from || 'title'; showScreen('table');
  $('tableRank').textContent = rank();
  $('tableFlags').innerHTML = ADMIRALS.map((a) => `<canvas width="34" height="34" data-flag="${a.id}"></canvas>`).join('');
  $('tableFlags').querySelectorAll('canvas').forEach((cv) => paint(cv, (w, h) => drawFlag(ADMIRALS.find((a) => a.id === cv.dataset.flag), w * 0.3, h * 0.55, w * 0.85, 0, !SAVE.beaten[cv.dataset.flag])));
  const open = R.openAdmirals(SAVE.beaten);
  $('tableList').innerHTML = ADMIRALS.map((a, i) => {
    const locked = i >= open, beat = SAVE.beaten[a.id], dare = SAVE.dares[a.id];
    const rw = a.reward.order ? `Captures ${ORDERS[a.reward.order].name.toLowerCase()}` : a.reward.slot ? 'Captures a third order slot' : 'Captures the shoals';
    return `<div class="adm ${locked ? 'locked' : ''} ${beat ? 'beat' : ''}">
      <canvas width="54" height="54" data-adm="${i}"></canvas>
      <div class="info"><b>${locked ? '???' : a.name}</b><small>${locked ? `Beat ${ADMIRALS[i - 1].name} first` : a.blurb}</small>
        ${locked ? '' : `<div class="meta"><span class="ords">${a.orders.map((o) => `<canvas width="18" height="18" data-ord="${o}"></canvas>`).join('')}</span><span>${beat ? '⚑ flag taken' : rw}</span></div>
        <div class="dare"><canvas width="16" height="16" data-medal="${dare ? 1 : 0}"></canvas>${a.dare.text}${SAVE.best[a.id] ? ` · best ${SAVE.best[a.id]} turns` : ''}</div>`}
      </div>
      <button class="btn ${beat ? 'alt' : 'go'} sm" type="button" data-sail="${i}" ${locked ? 'disabled' : ''}>${beat ? 'Again' : 'Sail'}</button>
    </div>`;
  }).join('');
  $('tableList').querySelectorAll('canvas[data-adm]').forEach((cv) => { const i = +cv.dataset.adm; if (i >= open) paint(cv, (w, h) => { const c = V.ctx; c.beginPath(); c.arc(w / 2, h / 2, w / 2 - 2, 0, Math.PI * 2); c.fillStyle = '#c9b48a'; c.fill(); c.lineWidth = 2.5; c.strokeStyle = '#2a0f2c'; c.stroke(); c.font = '900 22px system-ui'; c.fillStyle = '#2a0f2c'; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText('?', w / 2, h / 2 + 1); }); else portrait(cv, ADMIRALS[i], SAVE.beaten[ADMIRALS[i].id] ? 'worried' : 'smug'); });
  $('tableList').querySelectorAll('canvas[data-ord]').forEach((cv) => paint(cv, (w, h) => drawOrderIcon(cv.dataset.ord, w / 2, h / 2, 14)));
  $('tableList').querySelectorAll('canvas[data-medal]').forEach((cv) => paint(cv, (w, h) => drawMedal(w / 2, h / 2 + 1, 11, cv.dataset.medal === '1')));
  const t = SAVE.totals;
  $('tableStats').innerHTML = `<div><b>${t.wins}/${t.battles}</b>battles won</div><div><b>${t.sunk}</b>ships sunk</div><div><b>${t.shots ? Math.round((100 * t.hits) / t.shots) : 0}%</b>on target</div><div><b>${daresWon()}/${ADMIRALS.length}</b>dares</div>`;
}
$('tableList').addEventListener('click', (e) => {
  const b = e.target.closest('[data-sail]'); if (!b || b.disabled) return;
  goFullscreen(); A.initAudio(); A.sfx.ui(); const i = +b.dataset.sail; wipe(() => openHarbour(i));
});
$('tableBack').addEventListener('click', () => { A.sfx.ui(); if (tableFrom === 'result') showScreen('result'); else openTitle(); });

// ---------- the harbour ----------
export function openHarbour(ai) {
  SAVE.last = ai; persist();
  setPlayUI(true); showScreen('harbour'); app.screen = 'harbour'; app.paused = false;
  $('harbour').style.top = `calc(${L.deck + 10}px * var(--s, 1))`;
  startHarbour(ai);
  buildLoadout();
}
function buildLoadout() {
  const u = R.unlocks(SAVE.beaten);
  SAVE.loadout = validLoadout(SAVE.loadout, SAVE.beaten);
  // fill empty slots with what's open, so a new player always brings two
  for (const o of u.orders) if (SAVE.loadout.length < u.slots && !SAVE.loadout.includes(o)) SAVE.loadout.push(o);
  persist();
  $('loadLbl').textContent = `Orders: bring ${u.slots} · carried by flagship, frigate${u.slots > 2 ? ', gunboat' : ''}`;
  $('loadout').innerHTML = ['sonar', 'broadside', 'twin', 'torpedo', 'mortar'].map((o) => {
    const have = u.orders.includes(o), on = SAVE.loadout.includes(o), slot = SAVE.loadout.indexOf(o);
    return `<button class="chip ord ${on ? 'on' : ''}" type="button" data-ord="${o}" ${have ? '' : 'disabled'}><canvas width="22" height="22" data-ico="${o}"></canvas><span>${have ? ORDERS[o].short : '?'}<small>${have ? (on ? ['flagship', 'frigate', 'gunboat'][slot] : `load ${ORDERS[o].charge}`) : 'capture'}</small></span></button>`;
  }).join('');
  $('loadout').querySelectorAll('canvas').forEach((cv) => paint(cv, (w, h) => drawOrderIcon(cv.dataset.ico, w / 2, h / 2, 16)));
  const sel = SAVE.loadout.map((o) => ORDERS[o]).filter(Boolean);
  $('loadDesc').textContent = sel.length ? sel.map((o) => `${o.name}: ${o.desc}`).join(' ') : '';
}
$('loadout').addEventListener('click', (e) => {
  const b = e.target.closest('[data-ord]'); if (!b || b.disabled) return;
  const o = b.dataset.ord, u = R.unlocks(SAVE.beaten), i = SAVE.loadout.indexOf(o);
  if (i >= 0) SAVE.loadout.splice(i, 1);
  else { if (SAVE.loadout.length >= u.slots) SAVE.loadout.shift(); SAVE.loadout.push(o); }
  persist(); A.sfx.pick(); buildLoadout();
});
$('shuffleBtn').addEventListener('click', () => { shuffleFleet(); });
$('harbourBack').addEventListener('click', () => { A.sfx.ui(); S.mode = null; wipe(() => { openTable(); menuMusic(); }); });
$('battleBtn').addEventListener('click', () => { goFullscreen(); A.initAudio(); sail(); });
function sail() {
  SAVE.fleet = S.fleet.map((p) => ({ ...p })); persist();
  begin(S.ai, SAVE.fleet, SAVE.loadout.slice());
}
export function begin(ai, fleet, loadout) {
  setPlayUI(true); showScreen(null); app.screen = 'play'; app.paused = false;
  S.onEnd = endBattle;
  startBattle(ai, fleet, loadout);
}

// ---------- pause ----------
export function pauseGame() {
  if ((app.screen !== 'play' && app.screen !== 'harbour') || app.paused) return;
  if (app.screen === 'play' && (!S.B || S.B.over)) return;
  app.paused = true; app.pausedFrom = app.screen; A.suspend();
  buildSliders($('pause').querySelector('.sliders')); showScreen('pause');
}
export function resumeGame() {
  if (!app.paused) return; app.paused = false; A.resume();
  if (app.pausedFrom === 'harbour') showScreen('harbour'); else { showScreen(null); app.screen = 'play'; }
}
$('resumeBtn').addEventListener('click', resumeGame);
$('quitBtn').addEventListener('click', () => {
  app.paused = false; A.resume();
  const from = app.pausedFrom;
  if (from === 'play' && S.B && S.B.p.stats.turns > 0) { SAVE.totals.battles++; persist(); } // leaving counts as a battle fought, not won
  S.B = null; S.mode = null;
  wipe(() => { setPlayUI(false); openTable(); menuMusic(); });
});

// ---------- result ----------
function endBattle(B) {
  const a = B.adm, won = B.winner === 'p', st = B.p.stats;
  const firstWin = won && !SAVE.beaten[a.id];
  const dare = R.dareMet(B), newDare = dare && !SAVE.dares[a.id];
  SAVE.totals.battles++; if (won) SAVE.totals.wins++;
  SAVE.totals.sunk += st.sunk; SAVE.totals.lost += B.e.stats.sunk; SAVE.totals.shots += st.shots; SAVE.totals.hits += st.hits;
  if (won) { SAVE.beaten[a.id] = true; if (dare) SAVE.dares[a.id] = true; if (!SAVE.best[a.id] || st.turns < SAVE.best[a.id]) SAVE.best[a.id] = st.turns; }
  persist();
  setPlayUI(false);
  if (firstWin) setTimeout(() => A.sfx.flag(), 500);
  $('resWhere').textContent = `vs ${a.name}`;
  $('resTitle').textContent = won ? (R.afloat(B.p) === 5 ? 'Flawless victory!' : 'Victory!') : 'Your fleet is sunk';
  portrait($('resFace'), a, won ? 'worried' : 'smug');
  $('resLine').textContent = `“${S.say || ''}”`;
  let prize = '';
  if (firstWin) {
    if (a.reward.order) prize = `<b>Flag captured!</b> ${ORDERS[a.reward.order].name} joins your orders: ${ORDERS[a.reward.order].desc}`;
    else if (a.reward.slot) prize = '<b>Flag captured!</b> You can now bring three orders (your gunboat carries the third).';
    else prize = '<b>The last flag!</b> You are the Admiral of the Shoals.';
    const nxt = ADMIRALS[ADMIRALS.indexOf(a) + 1];
    if (nxt) prize += ` <br>${nxt.name} awaits.`;
  } else if (!won) prize = `${a.blurb} ${tip(B)}`;
  $('resPrize').innerHTML = prize;
  $('resDare').innerHTML = `<canvas width="18" height="18" id="resMedal"></canvas><span>${a.dare.text}: <b>${dare ? (newDare ? 'done! medal won' : 'done again') : won ? 'not this time' : '—'}</b></span>`;
  paint($('resMedal'), (w, h) => drawMedal(w / 2, h / 2 + 1, 12, dare || SAVE.dares[a.id]));
  $('resStats').innerHTML = `<div><b>${st.turns}</b>turns</div><div><b>${st.shots ? Math.round((100 * st.hits) / st.shots) : 0}%</b>on target</div><div><b>${st.sunk}/5</b>ships sunk</div><div><b>${R.afloat(B.p)}/5</b>yours afloat</div>`;
  const ai = ADMIRALS.indexOf(a), next = ADMIRALS[ai + 1];
  $('resNext').style.display = won && next ? '' : 'none';
  if (next) $('resNext').innerHTML = `Next<small>${next.name.split(' ').pop()}</small>`;
  $('resAgain').innerHTML = `Rematch<small>same fleet</small>`;
  showScreen('result');
}
function tip(B) {
  const st = B.p.stats;
  if (st.orders === 0 && Object.keys(B.p.charge).length) return 'Try your orders: tap one when its pips are full.';
  if (B.p.stats.sunk === 0) return 'After a hit, try the squares next to it.';
  return 'Sink the ships carrying their orders to silence them.';
}
$('resAgain').addEventListener('click', () => { goFullscreen(); A.initAudio(); const ai = S.ai; wipe(() => begin(ai, SAVE.fleet || S.fleet, SAVE.loadout.slice())); });
$('resNext').addEventListener('click', () => { goFullscreen(); A.initAudio(); A.sfx.ui(); const ai = Math.min(ADMIRALS.length - 1, S.ai + 1); wipe(() => openHarbour(ai)); });
$('resTable').addEventListener('click', () => { menuMusic(); A.sfx.ui(); openTable('result'); });
export { hint };
