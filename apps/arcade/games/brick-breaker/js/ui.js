// The DOM screens: title, the Charm Hall, the charm stall between walls,
// pause, settings and the end of the night.
import { CHARMS, CHARM, WALLS, TOWNS } from './data.js';
import { app, SAVE, persist, unlocked, record, GIFT_FEAT } from './save.js';
import * as A from './audio.js';
import * as Rules from './rules.js';
import { S, startGame, goNextWall, hint } from './world.js';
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
  document.body.classList.toggle('playing', on);
  window.kbSetChromeHidden?.(on);
  if (!on) { $('hint').classList.remove('show'); $('toast').classList.remove('show'); }
}
// portrait fullscreen (owner's rule: every game takes the whole screen);
// must run inside the click, before anything async
function goFullscreen() { if (!document.fullscreenElement) window.kbEnterFullscreen?.(document.documentElement); }
function menuMusic() { A.initAudio(); if (A.getSongMode() !== 'menu') A.startSong('title', 'menu'); }

// ---------- title ----------
export function openTitle() {
  setPlayUI(false); showScreen('title'); app.paused = false; S.r = null;
  const n = SAVE.night;
  $('titleBest').innerHTML = SAVE.best ? `Best <b>${fmt(SAVE.best)}</b> · furthest wall <b>${Math.min(WALLS.length, SAVE.furthest)}</b>${SAVE.won ? ` · <b>${SAVE.won}</b> ${SAVE.won === 1 ? 'night' : 'nights'} lit` : ''}` : 'Twenty walls of fireworks between you and the finale.';
  $('resumeNight').style.display = n ? '' : 'none';
  if (n) $('resumeNight').querySelector('small').textContent = `${n.encore ? 'Encore · ' : ''}wall ${(n.wall % WALLS.length) + 1}, ${fmt(n.score)} pts`;
  $('playBtn').firstChild.textContent = n ? 'New night' : 'Light up!';
  $('playBtn').classList.toggle('go', !n); $('playBtn').classList.toggle('alt', !!n);
  $('encoreBtn').style.display = SAVE.won ? '' : 'none';
  if (SAVE.won) $('encoreBtn').querySelector('small').textContent = SAVE.bestEncore ? `best ${fmt(SAVE.bestEncore)}` : 'faster, mirrored';
  const got = Object.values(unlocked(SAVE)).filter(Boolean).length;
  $('charmsBtn').querySelector('small').textContent = `${got} of ${CHARMS.length}`;
}
$('playBtn').addEventListener('click', () => { goFullscreen(); A.initAudio(); wipe(() => begin({})); });
$('resumeNight').addEventListener('click', () => { goFullscreen(); A.initAudio(); wipe(() => begin({ resume: SAVE.night })); });
$('encoreBtn').addEventListener('click', () => { goFullscreen(); A.initAudio(); wipe(() => begin({ encore: true })); });
$('charmsBtn').addEventListener('click', () => { menuMusic(); A.sfx.ui(); openHall('title'); });
$('settingsBtn').addEventListener('click', () => { menuMusic(); buildSliders($('settings').querySelector('.sliders')); showScreen('settings'); });
$('settingsDone').addEventListener('click', () => { persist(); showScreen('title'); });
function buildSliders(el) {
  el.innerHTML = `<label for="sMusic">Music</label><input id="sMusic" type="range" min="0" max="1" step="0.05" value="${SAVE.music}">
    <label for="sSfx">Sound effects</label><input id="sSfx" type="range" min="0" max="1" step="0.05" value="${SAVE.sfx}">
    <label for="sReduced">Calm effects</label><input id="sReduced" type="checkbox" ${SAVE.reduced ? 'checked' : ''}>`;
  const apply = () => { SAVE.music = +el.querySelector('#sMusic').value; SAVE.sfx = +el.querySelector('#sSfx').value; SAVE.reduced = el.querySelector('#sReduced').checked; V.reduced = SAVE.reduced || V.prefReduced; A.setVolumes(SAVE.music, SAVE.sfx); persist(); };
  el.querySelectorAll('input').forEach((i) => i.addEventListener('input', apply));
}

// ---------- the Charm Hall ----------
const ICON = { long: '⟷', lucky: '❀', star: '✶', hands: '♨', linger: '⌛', spare: '●', heavy: '⬤', net: '⌗', magnet: 'U', sparkler: '✦' };
function charmRow(c, on, extra) {
  return `<div class="charm ${on ? 'got' : ''}"><div class="ico">${on ? ICON[c.id] : '?'}</div><div class="nm">${c.name}<small>${on ? c.how : c.featHow}</small></div>${extra || ''}</div>`;
}
let hallFrom = 'title';
export function openHall(from) {
  hallFrom = from || hallFrom; showScreen('hall');
  const u = unlocked(SAVE), got = Object.values(u).filter(Boolean).length;
  $('hallCount').textContent = `${got} / ${CHARMS.length}`;
  $('hallList').innerHTML = CHARMS.map((c) => charmRow(c, u[c.id], c.feat === 'gifts' && !u[c.id] ? `<div class="price">${Math.min(SAVE.gifts, GIFT_FEAT)}/${GIFT_FEAT}</div>` : '')).join('');
}
$('hallBack').addEventListener('click', () => { A.sfx.ui(); hallFrom === 'result' ? showScreen('result') : openTitle(); });

// ---------- play ----------
export function begin(opts) {
  setPlayUI(true); showScreen(null); app.screen = 'play'; app.paused = false;
  S.onEnd = endNight; S.onClear = afterClear;
  startGame(opts);
}
export function pauseGame() {
  if (app.screen !== 'play' || app.paused || !S.r || S.r.over) return;
  app.paused = true; A.suspend();
  buildSliders($('pause').querySelector('.sliders')); showScreen('pause');
}
export function resumeGame() { if (!app.paused) return; app.paused = false; A.resume(); showScreen(null); app.screen = 'play'; }
$('resumeBtn').addEventListener('click', resumeGame);
$('quitBtn').addEventListener('click', () => { app.paused = false; A.resume(); A.stopSong(); S.r = null; wipe(() => { openTitle(); menuMusic(); }); });

// ---------- the stall: one of three charms ----------
function afterClear(e) {
  if (!S.r) return;
  if (!e.stall) { goNextWall(); return; }
  const offer = Rules.charmsOffered(S.r, unlocked(SAVE));
  if (!offer.length) { goNextWall(); return; }
  app.screen = 'stall'; showScreen('stall');
  const town = TOWNS[Math.floor(((S.r.wall + 1) % WALLS.length) / 5)];
  $('stallNext').textContent = `Next: ${WALLS[(S.r.wall + 1) % WALLS.length].name}, ${town.name}`;
  const have = Object.entries(S.r.charms).filter(([, n]) => n > 0).map(([id, n]) => CHARM[id].name + (n > 1 ? ` x${n}` : ''));
  $('stallHave').textContent = have.length ? 'Tonight: ' + have.join(', ') : 'No charms yet tonight.';
  $('stallList').innerHTML = offer.map((id) => `<button class="charm pick" type="button" data-id="${id}"><div class="ico">${ICON[id]}</div><div class="nm">${CHARM[id].name}${S.r.charms[id] ? ` <i>x${S.r.charms[id] + 1}</i>` : ''}<small>${CHARM[id].how}</small></div></button>`).join('');
  $('stallList').querySelectorAll('button').forEach((b) => b.addEventListener('click', () => {
    if (!S.r) return;
    Rules.pickCharm(S.r, b.dataset.id); S.r.events.length = 0; A.sfx.charm();
    showScreen(null); app.screen = 'play'; goNextWall();
  }));
  hint('stall', 300);
}

// ---------- the end of the night ----------
function endNight(r) {
  if (app.screen !== 'play') return;
  setPlayUI(false);
  const news = record(SAVE, r); persist();
  if (news.best && news.prev) A.sfx.best();
  $('resTitle').textContent = r.won ? (r.encore ? 'Encore!' : 'What a night!') : 'The embers are out';
  $('resScore').textContent = fmt(r.score);
  $('resBest').textContent = news.best ? (news.prev ? `New best! The old one was ${fmt(news.prev)}` : 'Your first night') : `Best ${fmt(news.prev)}`;
  const lines = [];
  const wallsDone = r.wall + (r.won ? 1 : 0) - (r.encore ? WALLS.length : 0);
  if (r.won) lines.push(r.encore ? '<b>All twenty walls, mirrored and faster.</b>' : '<b>All twenty walls lit.</b> The Encore night is open: the walls mirrored, the embers faster.');
  else lines.push(`You reached <b>${WALLS[r.wall % WALLS.length].name}</b> in ${TOWNS[Math.floor((r.wall % WALLS.length) / 5)].name}.`);
  if (news.further) lines.push('<b>Further than ever!</b>');
  news.charms.forEach((id) => lines.push(`<b>New charm: ${CHARM[id].name}!</b> It can turn up at the stall now.`));
  if (!news.charms.length && !r.won) {
    const u = unlocked(SAVE), next = CHARMS.find((c) => !u[c.id]);
    if (next) lines.push(`Still locked: ${next.name}. ${next.featHow}`);
  }
  $('resNotes').innerHTML = lines.map((l) => `<p>${l}</p>`).join('');
  $('resStats').innerHTML = `<div><b>${wallsDone}</b>walls</div><div><b>${fmt(r.stats.bricks)}</b>crates</div><div><b>${r.stats.bestChain}</b>longest fuse</div><div><b>${r.stats.gifts}</b>gifts</div>`;
  showScreen('result');
}
$('resAgain').addEventListener('click', () => { goFullscreen(); A.initAudio(); wipe(() => begin({ encore: false })); });
$('resHall').addEventListener('click', () => { A.sfx.ui(); menuMusic(); openHall('result'); });
$('resHome').addEventListener('click', () => { A.sfx.ui(); S.r = null; menuMusic(); openTitle(); });
