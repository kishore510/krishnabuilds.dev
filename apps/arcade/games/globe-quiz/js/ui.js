// The DOM screens: the title (decks with their bests), How to play, the
// result card (score, stops, distance, new countries, what you missed), the
// Atlas (a globe to spin, continent progress, a card for any country you
// tap), settings and the menu. Also starts a flight.
import { app, SAVE, persist } from './save.js';
import * as R from './rules.js';
import * as A from './audio.js';
import { COUNTRIES, BY_CODE, CONTINENTS, CONT_ORDER } from './countries.js';
import { S, beginRun, resetScene, hooks, esc, layoutDom, settle } from './scene.js';
import { V } from './gfx.js';

const $ = (id) => document.getElementById(id);
const fmt = (n) => Number(n).toLocaleString('en-GB');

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
function menuMusic() { A.initAudio(); if (A.getSongMode() !== 'menu') A.startSong('title', 'menu'); }

let hintTimer = 0, toastTimer = 0;
export function hint(text) { const el = $('hint'); el.textContent = text; el.classList.add('show'); clearTimeout(hintTimer); hintTimer = setTimeout(hideHint, 4600); }
export function hideHint() { $('hint').classList.remove('show'); }
export function toast(text) { const el = $('toast'); el.textContent = text; el.classList.add('show'); clearTimeout(toastTimer); toastTimer = setTimeout(() => el.classList.remove('show'), 2600); }
hooks.hint = hint; hooks.toast = toast; hooks.say = (t) => { $('sr').textContent = t; };

// ---------- title ----------
export function openTitle() {
  setPlayUI(false); resetScene(); S.sky = 'title'; app.view = 'title'; showScreen('title');
  const st = R.atlasStats(SAVE.stamps);
  $('titleAtlas').textContent = st.painted ? `${st.painted} of ${st.total} countries painted` : 'Every right answer paints a country';
  for (const d of R.DECK_ORDER) {
    const b = document.querySelector(`.deck[data-deck="${d}"]`), best = SAVE.best[d], open = R.deckOpen(d, SAVE.stamps);
    b.classList.toggle('locked', !open);
    b.querySelector('small').textContent = !open ? `Paint ${R.DECKS[d].unlock} countries to open (${st.painted}/${R.DECKS[d].unlock})` : best.score ? `Best ${fmt(best.score)} · ${best.stops} stops` : R.DECKS[d].blurb;
  }
  $('atlasBtn').querySelector('small').textContent = `${st.stamps} of ${st.maxStamps} stamps`;
}
document.querySelectorAll('.deck').forEach((b) => b.addEventListener('click', () => {
  const d = b.dataset.deck;
  A.initAudio();
  if (!R.deckOpen(d, SAVE.stamps)) { A.sfx.wrong(); toast(`Paint ${R.DECKS[d].unlock} countries in the other decks to open the Grand Tour.`); return; }
  goFullscreen(); A.sfx.ui(); wipe(() => startFlight(d));
}));
$('atlasBtn').addEventListener('click', () => { menuMusic(); A.sfx.ui(); wipe(() => openAtlas('title')); });
$('howBtn').addEventListener('click', () => { menuMusic(); A.sfx.ui(); openHowto('title'); });
$('settingsBtn').addEventListener('click', () => { menuMusic(); A.sfx.ui(); openSettings('title'); });

export function startFlight(deck, seed) {
  showScreen(null); setPlayUI(true); app.view = 'play';
  $('playPing').click(); // counts a play (data-kb-play)
  A.initAudio();
  beginRun(deck, seed); layoutDom();
  if (!SAVE.howto) { SAVE.howto = true; persist(); }
}

// ---------- result ----------
let lastRun = null;
hooks.over = (run) => { if (S.run === run && app.screen === 'play') openResult(run); };
export function openResult(run) {
  lastRun = run; setPlayUI(false); app.view = 'result'; showScreen('result');
  const best = S.best && run.score > 0, deck = R.DECKS[run.deck];
  $('resTag').textContent = `${deck.name} · flight landed`;
  $('resTitle').textContent = R.verdict(run);
  $('resScore').textContent = fmt(run.score);
  $('resBest').textContent = best ? 'New best!' : SAVE.best[run.deck].score ? `Best ${fmt(SAVE.best[run.deck].score)}` : '';
  $('resBest').classList.toggle('new', best);
  $('resStats').innerHTML = [['Stops', run.right], ['Flown', fmt(run.km) + ' km'], ['Best run', run.bestStreak], ['New stamps', S.newStamps]].map(([k, v]) => `<div><b>${v}</b>${k}</div>`).join('');
  const np = S.newPainted;
  $('resNew').innerHTML = np.length ? `<p class="lbl">Newly painted (${np.length})</p><div class="flagrow">${np.slice(0, 14).map((c) => `<img src="flags/${c}.svg" alt="${esc(BY_CODE[c].name)}" title="${esc(BY_CODE[c].name)}">`).join('')}${np.length > 14 ? `<span>+${np.length - 14}</span>` : ''}</div>` : '';
  const missed = run.log.filter((l) => !l.right);
  $('resMissed').innerHTML = missed.length ? `<p class="lbl">Worth remembering</p>` + missed.map((l) => { const c = BY_CODE[l.code]; const what = l.kind === 'capital' ? `<b>${esc(c.capital)}</b> is the capital of ${esc(c.name)}` : l.kind === 'flag' ? `That flag is <b>${esc(c.name)}</b>'s` : `That was <b>${esc(c.name)}</b>, in ${CONTINENTS[c.cont].name}`; return `<div class="miss"><img src="flags/${c.code}.svg" alt=""><span>${what}${l.choice ? ` <small>(you said ${esc(l.choice)})</small>` : ' <small>(time ran out)</small>'}</span></div>`; }).join('') : '';
  const st = R.atlasStats(SAVE.stamps);
  $('resAtlas').textContent = `Atlas: ${st.painted} of ${st.total} painted, ${st.complete} complete`;
  $('resAgain').textContent = 'Fly again';
}
$('resAgain').addEventListener('click', () => { goFullscreen(); A.sfx.ui(); const d = lastRun ? lastRun.deck : 'capitals'; wipe(() => startFlight(d)); });
$('resAtlas2').addEventListener('click', () => { A.sfx.ui(); menuMusic(); wipe(() => openAtlas('result')); });
$('resHome').addEventListener('click', () => { A.sfx.ui(); menuMusic(); wipe(openTitle); });

// ---------- the Atlas ----------
export const atlas = { from: 'title', sel: null, drag: null, cam: { lon: 10, lat: 25, zoom: 1 }, vel: 0 };
export function openAtlas(from) {
  atlas.from = from; setPlayUI(false); resetScene(); S.sky = 'places'; app.view = 'atlas'; showScreen('atlas');
  renderAtlas();
}
export function renderAtlas() {
  const st = R.atlasStats(SAVE.stamps);
  $('atlasSum').innerHTML = `<div><b>${st.painted}</b>painted</div><div><b>${st.complete}</b>complete</div><div><b>${st.stamps}</b>stamps</div><div><b>${fmt(SAVE.km)}</b>km flown</div>`;
  $('atlasConts').innerHTML = CONT_ORDER.map((k) => { const c = st.conts[k], col = CONTINENTS[k]; return `<div class="cbar"><span>${col.name}</span><div class="pbar"><i style="width:${(100 * c.painted) / c.total}%;background:${col.color}"></i></div><b>${c.painted}/${c.total}</b></div>`; }).join('');
  renderPick();
}
function renderPick() {
  const el = $('atlasPick'), code = atlas.sel;
  if (!code) { el.innerHTML = '<p class="small">Drag to spin the globe. Tap a country to see it.</p>'; return; }
  const c = BY_CODE[code], m = SAVE.stamps[code] || 0;
  const stamp = (bit, name, has) => `<span class="stamp ${m & bit ? 'on' : ''} ${has ? '' : 'na'}">${m & bit ? '✓ ' : ''}${name}</span>`;
  el.innerHTML = `<div class="pick"><img src="flags/${c.code}.svg" alt="Flag of ${esc(c.name)}"><div><b>${esc(c.name)}</b><small>${c.capital ? 'Capital: ' + esc(c.capital) : 'No capital question'} · ${CONTINENTS[c.cont].name}</small><div class="stamps">${stamp(1, 'Capital', !!c.capital)}${stamp(2, 'Flag', true)}${stamp(4, 'Place', true)}</div></div></div>`;
}
export function pickCountry(code) { atlas.sel = code; renderPick(); if (code) A.sfx.tap(); }
$('atlasDone').addEventListener('click', () => { A.sfx.ui(); wipe(() => (atlas.from === 'result' && lastRun ? openResult(lastRun) : openTitle())); });
$('zoomIn').addEventListener('click', () => { atlas.cam.zoom = Math.min(5, atlas.cam.zoom * 1.5); A.sfx.tap(); });
$('zoomOut').addEventListener('click', () => { atlas.cam.zoom = Math.max(1, atlas.cam.zoom / 1.5); A.sfx.tap(); });

// ---------- how to play ----------
let howFrom = 'title';
export function openHowto(from) { howFrom = from; showScreen('howto'); }
$('howDone').addEventListener('click', () => { A.sfx.ui(); SAVE.howto = true; persist(); if (howFrom === 'menu') showScreen('menu'); else openTitle(); });

// ---------- settings and the menu ----------
let setFrom = 'title';
export function openSettings(from) {
  setFrom = from;
  const el = $('settings').querySelector('.sliders');
  el.innerHTML = `<label for="sMusic">Music</label><input id="sMusic" type="range" min="0" max="1" step="0.05" value="${SAVE.music}">
    <label for="sSfx">Sound effects</label><input id="sSfx" type="range" min="0" max="1" step="0.05" value="${SAVE.sfx}">
    <label for="sReduced">Calm effects</label><input id="sReduced" type="checkbox" ${SAVE.reduced ? 'checked' : ''}>`;
  const apply = () => {
    SAVE.music = +el.querySelector('#sMusic').value; SAVE.sfx = +el.querySelector('#sSfx').value;
    SAVE.reduced = el.querySelector('#sReduced').checked;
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
$('menuSettings').addEventListener('click', () => { A.sfx.ui(); openSettings('menu'); });
// land now: the flight ends here and counts as it stands
$('menuLand').addEventListener('click', () => {
  A.sfx.ui(); const run = S.run; if (!run) return;
  run.over = true; S.phase = 'idle';
  settle(run); A.fadeSong(0.8);
  openResult(run);
});
$('menuHome').addEventListener('click', () => { A.sfx.ui(); menuMusic(); wipe(openTitle); });
