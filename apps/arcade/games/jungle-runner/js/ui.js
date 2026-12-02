// The DOM screens: title, trail map, shop (outfits, upgrades), briefing,
// pause, results and settings.
import { TRAILS, BIOMES, HAZ, HINTS, OUTFITS, UPGRADES, POWERS, FRUIT_GOAL, STAR_BONUS, ENDLESS, DAILY, WILD } from './data.js';
import { app, SAVE, persist, isOpen, highestOpen, totalStars, dailyOpen, today, yesterday } from './save.js';
import * as A from './audio.js';
import * as R from './course.js';
import { S, startRun, nudge } from './world.js';
import { V } from './gfx.js';
import { makeRig, rigUpdate, drawRunner } from './rig.js';

const $ = (id) => document.getElementById(id);
const purse = () => `<i class="sf">${SAVE.fruit}</i><i class="st">${totalStars()}</i>`;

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
  document.querySelectorAll('.pad').forEach((p) => (p.style.display = on ? 'flex' : 'none'));
  $('topBtns').style.display = on ? 'flex' : 'none';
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
  $('nodes').innerHTML = TRAILS.map((t, i) => {
    const open = isOpen(i), st = SAVE.stars[t.id] || 0;
    return `<button class="node ${i === next && !st ? 'next' : ''}" type="button" data-t="${i}" ${open ? '' : 'disabled'} style="left:${t.map[0] * 100}%;top:${t.map[1] * 100}%">
      <span class="dot" style="background:${BIOMES[t.biome].sky[1]}">${i + 1}</span>
      <span class="nm">${open ? t.name : '???'}${SAVE.wild[t.id] ? ' ♛' : ''}</span>
      <span class="sts">${'★'.repeat(st)}<span class="off">${'★'.repeat(3 - st)}</span></span></button>`;
  }).join('');
  $('mapPurse').innerHTML = purse();
  $('mapEndless').textContent = '∞ Endless' + (SAVE.endlessBest ? ' · ' + SAVE.endlessBest + ' m' : '');
  $('mapDaily').style.display = dailyOpen() ? '' : 'none';
  const streak = SAVE.daily.last === today() || SAVE.daily.last === yesterday() ? SAVE.daily.streak : 0;
  $('mapDaily').textContent = '☀ Daily' + (streak ? ' · ' + streak + ' day' + (streak > 1 ? 's' : '') : '');
  showScreen('map');
}
$('nodes').addEventListener('click', (e) => { const b = e.target.closest('[data-t]'); if (b && !b.disabled) { A.sfx.ui(); openBrief('trail', +b.dataset.t); } });
$('mapTitle').addEventListener('click', () => wipe(openTitle));
$('mapShop').addEventListener('click', () => { A.sfx.ui(); openShop(); });
$('mapEndless').addEventListener('click', () => { A.sfx.ui(); openBrief('endless'); });
$('mapDaily').addEventListener('click', () => { A.sfx.ui(); openBrief('daily'); });

// ---------- briefing ----------
const NAMES = { log: 'Logs', thorns: 'Thorn bushes', stump: 'Tall stumps', gap: 'Gaps', branch: 'Low branches', bird: 'Dart-birds', boulder: 'Boulders', vine: 'Swinging vines' };
export function openBrief(mode, i) {
  app.mode = mode; app.trailIdx = i || 0;
  const vet = $('wildRow');
  if (mode === 'trail') {
    const t = TRAILS[i], seen = new Set();
    TRAILS.slice(0, i).forEach((p) => Object.keys(p.mix).forEach((k) => seen.add(k)));
    const fresh = Object.keys(t.mix).filter((k) => !seen.has(k));
    $('briefName').textContent = `${i + 1}. ${t.name}`;
    $('briefText').innerHTML = `${BIOMES[t.biome].name} · ${t.len} m` + (fresh.length ? `<br><b>New:</b> ${fresh.map((k) => `${NAMES[k]}. ${HINTS[k]}`).join('<br>')}` : '');
    const pw = t.powers.filter((p) => !TRAILS.slice(0, i).some((q) => q.powers.includes(p)));
    $('briefTip').innerHTML = (pw.length ? `<b>New power-up:</b> ${pw.map((p) => HINTS[p]).join('. ')}<br>` : '') + `★ Reach the flag &nbsp; ★ Grab ${Math.round(FRUIT_GOAL * 100)}% of the starfruit &nbsp; ★ Don't get hit`;
    const st = SAVE.stars[t.id] || 0;
    $('briefStars').innerHTML = '★'.repeat(st) + `<span class="off">${'★'.repeat(3 - st)}</span>`;
    vet.style.display = st > 0 ? '' : 'none';
    $('wildBox').checked = app.wild && st > 0;
  } else if (mode === 'endless') {
    $('briefName').textContent = 'Endless run';
    $('briefText').innerHTML = `Run as far as you can. The jungle changes every ${ENDLESS.biomeLen} m and only gets faster. Hearts turn up along the way.`;
    $('briefTip').innerHTML = SAVE.endlessBest ? `Your best: <b>${SAVE.endlessBest} m</b>` : 'Every power-up can turn up here.';
    $('briefStars').innerHTML = ''; vet.style.display = 'none';
  } else {
    const d = today(), best = SAVE.daily.date === d ? SAVE.daily.best : 0;
    const streak = SAVE.daily.last === d || SAVE.daily.last === yesterday() ? SAVE.daily.streak : 0;
    const bonus = SAVE.daily.claimed === d ? 0 : Math.min(DAILY.maxBonus, DAILY.bonus + DAILY.perStreak * streak);
    $('briefName').textContent = 'Daily run';
    $('briefText').innerHTML = `Today's course is the same for everyone. Run it as often as you like; your best counts.`;
    $('briefTip').innerHTML = `Today's best: <b>${best} m</b> · streak: <b>${streak}</b> day${streak === 1 ? '' : 's'}` + (bonus ? `<br>First run today pays <b>+${bonus}</b> starfruit` : '');
    $('briefStars').innerHTML = ''; vet.style.display = 'none';
  }
  showScreen('brief');
}
$('briefBack').addEventListener('click', () => { A.sfx.ui(); openMap(); });
$('wildBox').addEventListener('change', () => { app.wild = $('wildBox').checked; A.sfx.ui(); });
$('briefGo').addEventListener('click', () => { A.sfx.ui(); begin(app.mode, app.trailIdx, app.mode === 'trail' && $('wildBox').checked); });

export function begin(mode, i, wild) {
  A.initAudio(); goFullscreen();
  app.mode = mode; app.trailIdx = i || 0; app.wild = !!wild; app.paused = false;
  let spec;
  if (mode === 'trail') spec = { mode, trail: TRAILS[app.trailIdx], wild: app.wild };
  else if (mode === 'daily') spec = { mode, seed: R.dailySeed(today()), date: today() };
  else spec = { mode: 'endless', seed: (Math.random() * 1e9) >>> 0 };
  wipe(() => { showScreen(null); app.screen = 'play'; setPlayUI(true); startRun(spec, endRun); });
}

// ---------- results ----------
function endRun(run) {
  setPlayUI(false);
  const m = R.metres(run);
  let bonus = 0, title = '', line = '', note = '', stars = null, newBest = false;
  if (run.spec.mode === 'trail') {
    const t = run.spec.trail, st = R.starsFor(run), n = st.filter(Boolean).length, before = SAVE.stars[t.id] || 0;
    if (run.done) {
      const newOnes = Math.max(0, n - before);
      bonus = newOnes * STAR_BONUS * (run.spec.wild ? 2 : 1);
      SAVE.stars[t.id] = Math.max(before, n);
      if (run.spec.wild) SAVE.wild[t.id] = true;
      title = run.spec.wild ? 'Wild trail clear!' : 'Trail clear!';
      stars = st;
      const total = run.course.fruitTotal * run.fruitValue;
      line = `Starfruit ${run.fruit} of ${total}` + (run.hits ? ` · ${run.hits} hit${run.hits > 1 ? 's' : ''}` : ' · no hits!');
      if (!st[1]) note = `Grab ${Math.ceil(total * FRUIT_GOAL)} starfruit for the second star.`;
      else if (!st[2]) note = 'Get through without a hit for the third star.';
      else if (!SAVE.wild[t.id]) note = 'Try it Wild: faster, with double starfruit.';
    } else {
      title = 'Out of hearts'; stars = [false, false, false];
      line = `You made it ${m} of ${t.len} m.`;
      note = run.falls ? 'Jump gaps from close to the edge, and tap again in the air to double jump.' : 'Watch for the red "!" at the right edge: something is coming.';
    }
  } else if (run.spec.mode === 'endless') {
    newBest = m > SAVE.endlessBest; SAVE.endlessBest = Math.max(SAVE.endlessBest, m);
    title = newBest ? 'New best!' : 'Run over'; line = `${m} m · best ${SAVE.endlessBest} m`;
    note = `You reached ${BIOMES[run.biome].name}.`;
  } else {
    const d = today();
    if (SAVE.daily.date !== d) { SAVE.daily.date = d; SAVE.daily.best = 0; }
    newBest = m > SAVE.daily.best; SAVE.daily.best = Math.max(SAVE.daily.best, m);
    if (SAVE.daily.last !== d) { SAVE.daily.streak = SAVE.daily.last === yesterday() ? SAVE.daily.streak + 1 : 1; SAVE.daily.last = d; }
    if (SAVE.daily.claimed !== d) { bonus = Math.min(DAILY.maxBonus, DAILY.bonus + DAILY.perStreak * (SAVE.daily.streak - 1)); SAVE.daily.claimed = d; }
    title = newBest ? "Today's best!" : 'Daily run'; line = `${m} m · today's best ${SAVE.daily.best} m`;
    note = `Streak: ${SAVE.daily.streak} day${SAVE.daily.streak > 1 ? 's' : ''}. Come back tomorrow for a new course.`;
  }
  SAVE.fruit += run.fruit + bonus; SAVE.totalRuns++;
  persist();
  $('resTitle').textContent = title;
  $('resStars').innerHTML = stars ? stars.map((s, i) => `<span class="${s ? '' : 'off'}">★</span>`).join('') : '';
  if (stars) stars.forEach((s, i) => s && setTimeout(() => A.sfx.star(i), 250 + i * 150));
  $('resLine').textContent = line;
  $('resLoot').innerHTML = `<i class="sf">+${run.fruit + bonus}</i>` + (bonus ? ` <small>(${run.fruit} + ${bonus} bonus)</small>` : '');
  $('resNote').textContent = note;
  const nextOk = run.spec.mode === 'trail' && run.done && app.trailIdx < TRAILS.length - 1;
  $('resNext').style.display = nextOk ? '' : 'none';
  $('resRetry').textContent = run.spec.mode === 'trail' ? 'Retry' : 'Run again';
  showScreen('result');
  A.startSong('title', 'menu');
}
$('resMap').addEventListener('click', () => { A.sfx.ui(); wipe(openMap); });
$('resShop').addEventListener('click', () => { A.sfx.ui(); openShop(); });
$('resRetry').addEventListener('click', () => begin(app.mode, app.trailIdx, app.wild));
$('resNext').addEventListener('click', () => { A.sfx.ui(); openBrief('trail', app.trailIdx + 1); });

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
  S.intro = Math.max(S.intro, 0.6); // a beat to get your thumbs back on
}
$('resumeBtn').addEventListener('click', resumeGame);
$('quitBtn').addEventListener('click', () => { app.paused = false; A.resume(); $('pause').classList.remove('show'); S.active = false; S.run = null; setPlayUI(false); wipe(openMap); });

// ---------- shop ----------
let shopTab = 'outfits';
export function openShop(tab) {
  shopTab = tab || shopTab; app.screen = 'shop';
  document.querySelectorAll('.tab').forEach((t) => t.classList.toggle('on', t.dataset.tab === shopTab));
  $('shopPurse').innerHTML = purse();
  const body = $('shopBody');
  if (shopTab === 'outfits') {
    body.innerHTML = `<div class="outfits">${OUTFITS.map((o) => {
      const own = SAVE.outfits.includes(o.id), on = SAVE.outfit === o.id;
      return `<button class="outfit ${on ? 'on' : ''}" type="button" data-o="${o.id}"><canvas width="140" height="150" data-prev="${o.id}"></canvas><b>${o.name}</b><small>${on ? 'Wearing' : own ? 'Wear' : '<i class="sf">' + o.cost + '</i>'}</small></button>`;
    }).join('')}</div>`;
    body.querySelectorAll('canvas[data-prev]').forEach((cv) => preview(cv, OUTFITS.find((o) => o.id === cv.dataset.prev)));
  } else {
    body.innerHTML = UPGRADES.map((u) => {
      const lv = SAVE.up[u.id] || 0, max = u.cost.length, cost = u.cost[lv];
      const dur = POWERS[u.id] ? ` (${POWERS[u.id].dur[lv]} s${lv < max ? ' → ' + POWERS[u.id].dur[lv + 1] + ' s' : ''})` : '';
      return `<div class="item"><span class="nm">${u.name}<small>${u.blurb}${dur}</small></span><span class="pips">${'●'.repeat(lv)}${'○'.repeat(max - lv)}</span>
        <button type="button" data-u="${u.id}" ${lv >= max || SAVE.fruit < cost ? 'disabled' : ''}>${lv >= max ? 'Done' : '<i class="sf">' + cost + '</i>'}</button></div>`;
    }).join('');
  }
  showScreen('shop');
}
function preview(cv, o) {
  const prev = V.ctx; V.ctx = cv.getContext('2d');
  V.ctx.setTransform(1.6, 0, 0, 1.6, 0, 0);
  const rig = makeRig(); rig.blink = 0; rigUpdate(rig, 0.016, { mode: 'idle' });
  drawRunner(rig, 44, 86, { mode: 'cheer', ground: 86 }, o, 1);
  V.ctx = prev;
}
document.querySelectorAll('.tab').forEach((t) => t.addEventListener('click', () => { A.sfx.ui(); openShop(t.dataset.tab); }));
$('shopBody').addEventListener('click', (e) => {
  const ob = e.target.closest('[data-o]'), ub = e.target.closest('[data-u]');
  if (ob) {
    const o = OUTFITS.find((q) => q.id === ob.dataset.o);
    if (SAVE.outfits.includes(o.id)) { SAVE.outfit = o.id; A.sfx.ui(); }
    else if (SAVE.fruit >= o.cost) { SAVE.fruit -= o.cost; SAVE.outfits.push(o.id); SAVE.outfit = o.id; A.sfx.buy(); }
    else { A.sfx.no(); return; }
    persist(); openShop();
  } else if (ub && !ub.disabled) {
    const u = UPGRADES.find((q) => q.id === ub.dataset.u), lv = SAVE.up[u.id] || 0;
    if (lv < u.cost.length && SAVE.fruit >= u.cost[lv]) { SAVE.fruit -= u.cost[lv]; SAVE.up[u.id] = lv + 1; A.sfx.buy(); persist(); openShop(); }
  }
});
$('shopBack').addEventListener('click', () => { A.sfx.ui(); openMap(); });
export { WILD };
