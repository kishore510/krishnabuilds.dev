// The DOM screens: title (fame and the next dish), how to chop, the menu,
// pause, settings and the end of a night (takings, new dishes, mastery).
import { DISHES, DISH, CUTS, MASTER, menuFor, nextDish } from './data.js';
import { app, SAVE, persist, recordNight } from './save.js';
import * as A from './audio.js';
import { S, startNight, endNight, setMarket } from './world.js';
import { marketFor } from './scenery.js';
import { iconUrl } from './art.js';
import { V } from './gfx.js';
import * as FX from './fx.js';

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
  if (!on) $('hint').classList.remove('show');
}
function goFullscreen() { if (!document.fullscreenElement) window.kbEnterFullscreen?.(document.documentElement); }
function menuMusic() { A.initAudio(); if (A.getSongMode() !== 'menu') A.startSong(SAVE.nights, 'menu'); }

// ---------- title ----------
function fameHtml() {
  const nx = nextDish(SAVE.fame);
  if (!SAVE.nights) return '';
  const prev = DISHES.filter((d) => d.fame <= SAVE.fame).reduce((a, d) => Math.max(a, d.fame), 0);
  const bar = nx ? Math.round(((SAVE.fame - prev) / (nx.fame - prev)) * 100) : 100;
  return `<b>Fame ${SAVE.fame}</b> · best night ${SAVE.best.takings}<br>${nx ? `Next on the menu: <b>${nx.name}</b> at ${nx.fame}` : 'Every dish is on your menu.'}<div class="bar"><i style="width:${bar}%"></i></div>`;
}
export function openTitle() {
  setPlayUI(false); showScreen('title'); app.paused = false; endNight();
  const night = SAVE.nights + 1; setMarket(night);
  $('titleFame').innerHTML = fameHtml();
  $('playBtn').querySelector('small').textContent = `Night ${night} · ${marketFor(night).name}`;
}
$('playBtn').addEventListener('click', () => { goFullscreen(); A.initAudio(); A.sfx.ui(); begin(); });
$('menuBtn').addEventListener('click', () => { menuMusic(); A.sfx.ui(); openMenu(); });
$('howBtn').addEventListener('click', () => { menuMusic(); A.sfx.ui(); showScreen('how'); });
$('howDone').addEventListener('click', () => { A.sfx.ui(); showScreen('title'); });
$('settingsBtn').addEventListener('click', () => { menuMusic(); buildSliders($('settings').querySelector('.sliders')); showScreen('settings'); });
$('settingsDone').addEventListener('click', () => { persist(); showScreen('title'); });
function buildSliders(el) {
  el.innerHTML = `<label for="sMusic">Music</label><input id="sMusic" type="range" min="0" max="1" step="0.05" value="${SAVE.music}">
    <label for="sSfx">Sound effects</label><input id="sSfx" type="range" min="0" max="1" step="0.05" value="${SAVE.sfx}">
    <label for="sReduced">Calm effects</label><input id="sReduced" type="checkbox" ${SAVE.reduced ? 'checked' : ''}>`;
  const apply = () => { SAVE.music = +el.querySelector('#sMusic').value; SAVE.sfx = +el.querySelector('#sSfx').value; SAVE.reduced = el.querySelector('#sReduced').checked; V.reduced = SAVE.reduced || V.prefReduced; A.setVolumes(SAVE.music, SAVE.sfx); persist(); };
  el.querySelectorAll('input').forEach((i) => i.addEventListener('input', apply));
}

// ---------- the menu ----------
export function dishHtml(d) {
  const n = SAVE.served[d.id] || 0, locked = SAVE.fame < d.fame, mastered = n >= MASTER;
  const ings = d.lines.map(([ing, cut, q]) => `<div class="ing"><img src="${iconUrl(ing)}" alt="">${q > 1 ? `<em>×${q}</em>` : ''}<span class="${cut}">${CUTS[cut].label}</span></div>`).join('');
  const pips = Array.from({ length: 10 }, (_, i) => `<i class="${i < Math.floor((n / MASTER) * 10) ? 'on' : ''}"></i>`).join('');
  const sub = locked ? `At ${d.fame} fame` : mastered ? `Mastered ✦ pays half as much again · served ${n}` : `Served ${n} of ${MASTER} to master`;
  return `<div class="dish ${locked ? 'locked' : ''} ${mastered ? 'mastered' : ''}"><div class="nm">${locked ? '🔒 ' : ''}${d.name}<small>${sub}</small>${locked || mastered ? '' : `<div class="pips">${pips}</div>`}</div><div class="ings">${ings}</div></div>`;
}
export function openMenu() {
  const on = menuFor(SAVE.fame).length;
  $('menuNote').textContent = `${on} of ${DISHES.length} dishes on your menu. Fame from every night adds more.`;
  $('menuList').innerHTML = DISHES.map(dishHtml).join('');
  showScreen('menu');
}
$('menuBack').addEventListener('click', () => { A.sfx.ui(); showScreen('title'); });

// ---------- a night ----------
export function begin() {
  wipe(() => {
    const night = SAVE.nights + 1;
    startNight({ menu: menuFor(SAVE.fame), seed: (Math.random() * 2 ** 31) >>> 0 || 1, night });
    S.hooks.over = finishNight;
    showScreen(null); app.screen = 'play'; app.paused = false; setPlayUI(true);
  });
}
export function pauseGame() {
  if (app.screen !== 'play' || app.paused) return;
  app.paused = true; A.suspend();
  buildSliders($('pause').querySelector('.sliders')); showScreen('pause'); app.screen = 'pause';
}
export function resumeGame() {
  if (!app.paused) return;
  app.paused = false; A.resume(); showScreen(null); app.screen = 'play';
}
$('resumeBtn').addEventListener('click', resumeGame);
$('quitBtn').addEventListener('click', () => { A.resume(); A.stopSong(); persist(); wipe(openTitle); });
function finishNight(n) {
  const news = recordNight(SAVE, n); persist();
  setPlayUI(false);
  const walked = n.why === 'walked';
  $('resTitle').textContent = walked ? 'The queue gave up' : `Night ${SAVE.nights} · ${S.market.name}`;
  $('resScore').textContent = n.coins;
  const notes = [];
  if (news.takings) notes.push('<p>🏆 Your best night yet!</p>');
  if (!walked && n.walks === 0 && n.servedTickets >= 6) notes.push('<p>Nobody walked off. A happy queue.</p>');
  if (walked) notes.push('<p>Three customers walked off, so the stall shut early. Takings still count.</p>');
  $('resNotes').innerHTML = notes.join('');
  $('resStats').innerHTML = [['Tickets', n.servedTickets], ['Tips', n.tips], ['Best chain', n.bestChain], ['Wasted', n.waste], ['Walk-offs', n.walks], ['Fame', SAVE.fame]].map(([k, v]) => `<div>${k}<b>${v}</b></div>`).join('');
  let un = '';
  if (news.unlocked.length) { un += `<div class="lbl">New on the menu</div>${news.unlocked.map((id) => dishHtml(DISH[id])).join('')}`; A.sfx.unlock(); }
  if (news.mastered.length) un += `<div class="lbl">Mastered</div>${news.mastered.map((id) => dishHtml(DISH[id])).join('')}`;
  if (!un) { const nx = nextDish(SAVE.fame); if (nx) un = `<p class="small">${nx.fame - SAVE.fame} more fame for <b>${nx.name}</b>.</p>`; }
  $('resUnlock').innerHTML = `<div class="unlock">${un}</div>`;
  const next = SAVE.nights + 1;
  $('resAgain').firstChild.textContent = 'Next night';
  $('resAgain').title = `Night ${next} · ${marketFor(next).name}`;
  showScreen('result'); app.screen = 'result';
  menuMusic();
}
$('resHome').addEventListener('click', () => { A.sfx.ui(); FX.reset(); wipe(openTitle); });
$('resAgain').addEventListener('click', () => { goFullscreen(); A.sfx.ui(); FX.reset(); begin(); });
