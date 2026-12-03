// The DOM screens: title, dive map, shop (fish, upgrades), briefing, pause,
// results and settings.
import { DIVES, ZONES, HINTS, FISH, UPGRADES, POWERS, PEARL_GOAL, STAR_BONUS, ENDLESS, DAILY } from './data.js';
import { app, SAVE, persist, isOpen, highestOpen, totalStars, dailyOpen, endlessOpen, today, yesterday } from './save.js';
import * as A from './audio.js';
import * as R from './reef.js';
import { S, startRun, nudge } from './world.js';
import { V } from './gfx.js';
import { drawFishPreview } from './rig.js';

const $ = (id) => document.getElementById(id);
const purse = () => `<i class="pl">${SAVE.pearls}</i><i class="st">${totalStars()}</i>`;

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
  $('tapHint').style.display = on ? '' : 'none';
  document.body.classList.toggle('playing', on);
  window.kbSetChromeHidden?.(on);
}
export function goFullscreen() { if (!document.fullscreenElement) window.kbEnterFullscreen?.(document.documentElement); }
function menuMusic() { A.initAudio(); if (A.getSongMode() !== 'menu') A.startSong('title', 'menu'); }

// ---------- title / settings ----------
export function openTitle() { setPlayUI(false); showScreen('title'); }
$('playBtn').addEventListener('click', () => { goFullscreen(); menuMusic(); A.sfx.ui(); nudge(); wipe(openMap); });
$('settingsBtn').addEventListener('click', () => { menuMusic(); buildSliders($('settings').querySelector('.sliders')); showScreen('settings'); });
$('settingsDone').addEventListener('click', () => { persist(); showScreen('title'); });
function buildSliders(el) {
  el.innerHTML = `<label for="sMusic">Music</label><input id="sMusic" type="range" min="0" max="1" step="0.05" value="${SAVE.music}">
    <label for="sSfx">Sound effects</label><input id="sSfx" type="range" min="0" max="1" step="0.05" value="${SAVE.sfx}">
    <label for="sReduced">Calm effects</label><input id="sReduced" type="checkbox" ${SAVE.reduced ? 'checked' : ''}>`;
  const apply = () => { SAVE.music = +el.querySelector('#sMusic').value; SAVE.sfx = +el.querySelector('#sSfx').value; SAVE.reduced = el.querySelector('#sReduced').checked; V.reduced = SAVE.reduced || V.prefReduced; A.setVolumes(SAVE.music, SAVE.sfx); persist(); };
  el.querySelectorAll('input').forEach((i) => i.addEventListener('input', apply));
}

// ---------- map ----------
export function openMap() {
  app.screen = 'map'; setPlayUI(false); menuMusic();
  const next = highestOpen();
  $('nodes').innerHTML = DIVES.map((d, i) => {
    const open = isOpen(i), st = SAVE.stars[d.id] || 0;
    return `<button class="node ${i === next && !st ? 'next' : ''}" type="button" data-d="${i}" ${open ? '' : 'disabled'} style="left:${d.map[0] * 100}%;top:${d.map[1] * 100}%">
      <span class="dot" style="background:${ZONES[d.zone].water[1]}">${i + 1}</span>
      <span class="nm">${open ? d.name : '???'}${SAVE.riptide[d.id] ? ' ♛' : ''}</span>
      <span class="sts">${'★'.repeat(st)}<span class="off">${'★'.repeat(3 - st)}</span></span></button>`;
  }).join('');
  $('mapPurse').innerHTML = purse();
  $('mapEndless').style.display = endlessOpen() ? '' : 'none';
  $('mapEndless').textContent = '∞ Open water' + (SAVE.endlessBest ? ' · ' + SAVE.endlessBest + ' m' : '');
  $('mapDaily').style.display = dailyOpen() ? '' : 'none';
  const streak = SAVE.daily.last === today() || SAVE.daily.last === yesterday() ? SAVE.daily.streak : 0;
  $('mapDaily').textContent = '☀ Daily' + (streak ? ' · ' + streak + ' day' + (streak > 1 ? 's' : '') : '');
  showScreen('map');
}
$('nodes').addEventListener('click', (e) => { const b = e.target.closest('[data-d]'); if (b && !b.disabled) { A.sfx.ui(); openBrief('dive', +b.dataset.d); } });
$('mapTitle').addEventListener('click', () => wipe(openTitle));
$('mapShop').addEventListener('click', () => { A.sfx.ui(); openShop(); });
$('mapEndless').addEventListener('click', () => { A.sfx.ui(); openBrief('endless'); });
$('mapDaily').addEventListener('click', () => { A.sfx.ui(); openBrief('daily'); });

// ---------- briefing ----------
const NAMES = { gate: 'Reef gates', urchin: 'Urchins', jelly: 'Jellyfish', puffer: 'Puffers', eel: 'Eels', current: 'Currents' };
export function openBrief(mode, i) {
  app.mode = mode; app.diveIdx = i || 0;
  const vet = $('ripRow');
  if (mode === 'dive') {
    const d = DIVES[i], seen = new Set();
    DIVES.slice(0, i).forEach((p) => Object.keys(p.mix).forEach((k) => seen.add(k)));
    const fresh = Object.keys(d.mix).filter((k) => !seen.has(k));
    $('briefName').textContent = `${i + 1}. ${d.name}`;
    $('briefText').innerHTML = `${ZONES[d.zone].name} · ${d.len} m` + (fresh.length ? `<br><b>New:</b> ${fresh.map((k) => `${NAMES[k]}. ${HINTS[k]}`).join('<br>')}` : '');
    const pw = d.powers.filter((p) => !DIVES.slice(0, i).some((q) => q.powers.includes(p)));
    $('briefTip').innerHTML = (pw.length ? `<b>New power-up:</b> ${pw.map((p) => HINTS[p]).join('. ')}<br>` : '') + `★ Reach the finish &nbsp; ★ Collect ${Math.round(PEARL_GOAL * 100)}% of the pearls &nbsp; ★ Don't get hit`;
    const st = SAVE.stars[d.id] || 0;
    $('briefStars').innerHTML = '★'.repeat(st) + `<span class="off">${'★'.repeat(3 - st)}</span>`;
    vet.style.display = st > 0 ? '' : 'none';
    $('ripBox').checked = app.riptide && st > 0;
  } else if (mode === 'endless') {
    $('briefName').textContent = 'Open water';
    $('briefText').innerHTML = `Swim as far as you can. Every ${ENDLESS.zoneLen} m takes you deeper, and it only gets faster. Hearts turn up along the way.`;
    $('briefTip').innerHTML = SAVE.endlessBest ? `Your best: <b>${SAVE.endlessBest} m</b>` : 'Every power-up can turn up here.';
    $('briefStars').innerHTML = ''; vet.style.display = 'none';
  } else {
    const d = today(), best = SAVE.daily.date === d ? SAVE.daily.best : 0;
    const streak = SAVE.daily.last === d || SAVE.daily.last === yesterday() ? SAVE.daily.streak : 0;
    const bonus = SAVE.daily.claimed === d ? 0 : Math.min(DAILY.maxBonus, DAILY.bonus + DAILY.perStreak * streak);
    $('briefName').textContent = 'Daily dive';
    $('briefText').innerHTML = `Today's water is the same for everyone. Swim it as often as you like; your best counts.`;
    $('briefTip').innerHTML = `Today's best: <b>${best} m</b> · streak: <b>${streak}</b> day${streak === 1 ? '' : 's'}` + (bonus ? `<br>First dive today pays <b>+${bonus}</b> pearls` : '');
    $('briefStars').innerHTML = ''; vet.style.display = 'none';
  }
  showScreen('brief');
}
$('briefBack').addEventListener('click', () => { A.sfx.ui(); openMap(); });
$('ripBox').addEventListener('change', () => { app.riptide = $('ripBox').checked; A.sfx.ui(); });
$('briefGo').addEventListener('click', () => { A.sfx.ui(); begin(app.mode, app.diveIdx, app.mode === 'dive' && $('ripBox').checked); });

export function begin(mode, i, riptide) {
  A.initAudio(); goFullscreen();
  app.mode = mode; app.diveIdx = i || 0; app.riptide = !!riptide; app.paused = false;
  let spec;
  if (mode === 'dive') spec = { mode, dive: DIVES[app.diveIdx], riptide: app.riptide };
  else if (mode === 'daily') spec = { mode, seed: R.dailySeed(today()), date: today() };
  else spec = { mode: 'endless', seed: (Math.random() * 1e9) >>> 0 };
  wipe(() => { showScreen(null); app.screen = 'play'; setPlayUI(true); startRun(spec, endRun); });
}

// ---------- results ----------
function endRun(run) {
  setPlayUI(false);
  const m = R.metres(run);
  let bonus = 0, title = '', line = '', note = '', stars = null, newBest = false;
  if (run.spec.mode === 'dive') {
    const d = run.spec.dive, st = R.starsFor(run), n = st.filter(Boolean).length, before = SAVE.stars[d.id] || 0;
    if (run.done) {
      bonus = Math.max(0, n - before) * STAR_BONUS * (run.spec.riptide ? 2 : 1);
      SAVE.stars[d.id] = Math.max(before, n);
      if (run.spec.riptide) SAVE.riptide[d.id] = true;
      title = run.spec.riptide ? 'Riptide clear!' : 'Dive clear!';
      stars = st;
      const total = run.course.pearlTotal * run.pearlValue;
      line = `Pearls ${run.pearls} of ${total}` + (run.hits ? ` · ${run.hits} bump${run.hits > 1 ? 's' : ''}` : ' · no bumps!');
      if (!st[1]) note = `Collect ${Math.ceil(total * PEARL_GOAL)} pearls for the second star. Gold pearls are worth five.`;
      else if (!st[2]) note = 'Swim it without a bump for the third star.';
      else if (!SAVE.riptide[d.id]) note = 'Try it in a riptide: faster, with double pearls.';
      else if (run.nears) note = `${run.nears} close shave${run.nears > 1 ? 's' : ''}. Nice swimming.`;
    } else {
      title = 'Out of hearts'; stars = [false, false, false];
      line = `You swam ${m} of ${d.len} m.`;
      note = run.swims > (run.t * 2.5) ? 'Fewer, calmer taps: each one lifts you about a fish and a half.' : 'Follow the pearls: they always show a safe way through.';
    }
  } else if (run.spec.mode === 'endless') {
    newBest = m > SAVE.endlessBest; SAVE.endlessBest = Math.max(SAVE.endlessBest, m);
    title = newBest ? 'New best!' : 'Swim over'; line = `${m} m · best ${SAVE.endlessBest} m`;
    note = `You reached ${ZONES[run.zone].name}.`;
  } else {
    const d = today();
    if (SAVE.daily.date !== d) { SAVE.daily.date = d; SAVE.daily.best = 0; }
    newBest = m > SAVE.daily.best; SAVE.daily.best = Math.max(SAVE.daily.best, m);
    if (SAVE.daily.last !== d) { SAVE.daily.streak = SAVE.daily.last === yesterday() ? SAVE.daily.streak + 1 : 1; SAVE.daily.last = d; }
    if (SAVE.daily.claimed !== d) { bonus = Math.min(DAILY.maxBonus, DAILY.bonus + DAILY.perStreak * (SAVE.daily.streak - 1)); SAVE.daily.claimed = d; }
    title = newBest ? "Today's best!" : 'Daily dive'; line = `${m} m · today's best ${SAVE.daily.best} m`;
    note = `Streak: ${SAVE.daily.streak} day${SAVE.daily.streak > 1 ? 's' : ''}. Come back tomorrow for new water.`;
  }
  SAVE.pearls += run.pearls + bonus; SAVE.totalRuns++;
  persist();
  $('resTitle').textContent = title;
  $('resStars').innerHTML = stars ? stars.map((s) => `<span class="${s ? '' : 'off'}">★</span>`).join('') : '';
  if (stars) stars.forEach((s, i) => s && setTimeout(() => A.sfx.star(i), 250 + i * 150));
  $('resLine').textContent = line;
  $('resLoot').innerHTML = `<i class="pl">+${run.pearls + bonus}</i>` + (bonus ? ` <small>(${run.pearls} + ${bonus} bonus)</small>` : '');
  $('resNote').textContent = note;
  const nextOk = run.spec.mode === 'dive' && run.done && app.diveIdx < DIVES.length - 1;
  $('resNext').style.display = nextOk ? '' : 'none';
  $('resRetry').textContent = run.spec.mode === 'dive' ? 'Retry' : 'Swim again';
  showScreen('result');
  A.startSong('title', 'menu');
}
$('resMap').addEventListener('click', () => { A.sfx.ui(); wipe(openMap); });
$('resShop').addEventListener('click', () => { A.sfx.ui(); openShop(); });
$('resRetry').addEventListener('click', () => begin(app.mode, app.diveIdx, app.riptide));
$('resNext').addEventListener('click', () => { A.sfx.ui(); openBrief('dive', app.diveIdx + 1); });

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
  S.intro = Math.max(S.intro, 1.2); // a moment to get your thumb back on
}
$('resumeBtn').addEventListener('click', resumeGame);
$('quitBtn').addEventListener('click', () => { app.paused = false; A.resume(); $('pause').classList.remove('show'); S.active = false; S.run = null; setPlayUI(false); wipe(openMap); });

// ---------- shop ----------
let shopTab = 'fish';
export function openShop(tab) {
  shopTab = tab || shopTab; app.screen = 'shop';
  document.querySelectorAll('.tab').forEach((t) => t.classList.toggle('on', t.dataset.tab === shopTab));
  $('shopPurse').innerHTML = purse();
  const body = $('shopBody');
  if (shopTab === 'fish') {
    body.innerHTML = `<div class="fishes">${FISH.map((o) => {
      const own = SAVE.fish.includes(o.id), on = SAVE.current === o.id;
      return `<button class="fishcard ${on ? 'on' : ''}" type="button" data-o="${o.id}"><canvas width="200" height="120" data-prev="${o.id}"></canvas><b>${o.name}</b><small>${on ? 'Swimming' : own ? 'Choose' : '<i class="pl">' + o.cost + '</i>'}</small></button>`;
    }).join('')}</div>`;
    body.querySelectorAll('canvas[data-prev]').forEach((cv) => drawFishPreview(cv, FISH.find((o) => o.id === cv.dataset.prev)));
  } else {
    body.innerHTML = UPGRADES.map((u) => {
      const lv = SAVE.up[u.id] || 0, max = u.cost.length, cost = u.cost[lv];
      const dur = POWERS[u.id] ? ` (${POWERS[u.id].dur[lv]} s${lv < max ? ' → ' + POWERS[u.id].dur[lv + 1] + ' s' : ''})` : '';
      return `<div class="item"><span class="nm">${u.name}<small>${u.blurb}${dur}</small></span><span class="pips">${'●'.repeat(lv)}${'○'.repeat(max - lv)}</span>
        <button type="button" data-u="${u.id}" ${lv >= max || SAVE.pearls < cost ? 'disabled' : ''}>${lv >= max ? 'Done' : '<i class="pl">' + cost + '</i>'}</button></div>`;
    }).join('');
  }
  showScreen('shop');
}
document.querySelectorAll('.tab').forEach((t) => t.addEventListener('click', () => { A.sfx.ui(); openShop(t.dataset.tab); }));
$('shopBody').addEventListener('click', (e) => {
  const ob = e.target.closest('[data-o]'), ub = e.target.closest('[data-u]');
  if (ob) {
    const o = FISH.find((q) => q.id === ob.dataset.o);
    if (SAVE.fish.includes(o.id)) { SAVE.current = o.id; A.sfx.ui(); }
    else if (SAVE.pearls >= o.cost) { SAVE.pearls -= o.cost; SAVE.fish.push(o.id); SAVE.current = o.id; A.sfx.buy(); }
    else { A.sfx.no(); return; }
    persist(); openShop();
  } else if (ub && !ub.disabled) {
    const u = UPGRADES.find((q) => q.id === ub.dataset.u), lv = SAVE.up[u.id] || 0;
    if (lv < u.cost.length && SAVE.pearls >= u.cost[lv]) { SAVE.pearls -= u.cost[lv]; SAVE.up[u.id] = lv + 1; A.sfx.buy(); persist(); openShop(); }
  }
});
$('shopBack').addEventListener('click', () => { A.sfx.ui(); openMap(); });
