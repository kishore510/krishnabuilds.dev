// The DOM screens: title, siege picker, the keep, the day between nights,
// the defender picker by a post, hint cards, pause, results and settings.
import { SEASONS, NIGHTS, KEEP, TREE, BRANCHES, UNITS, POST_KINDS, HINTS, FOES, MAX_LVL, REPAIR } from './data.js';
import { app, SAVE, persist, keepCost, buildKeep } from './save.js';
import * as G from './siege.js';
import * as A from './audio.js';
import { S, setSiege, startNight, showDay, toScreenPt } from './world.js';
import { V } from './gfx.js';
import { portrait } from './art.js';
import { confetti } from './fx.js';

const $ = (id) => document.getElementById(id);
const gold = (n) => `<i class="gd">${n}</i>`;
const renown = (n) => `<i class="rn">${n}</i>`;
const SEASON_ICON = ['🌸', '☀️', '🍂', '❄️', '🌑'];
const BRANCH_ICON = { walls: '🧱', archery: '🏹', garrison: '🐎' };
const KEEP_ICON = { chest: '💰', mason: '🪨', banners: '🚩', bell: '🔔', veteran: '🎖️', turret: '🏰' };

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
  $('actBtns').style.display = on ? 'flex' : 'none';
  document.body.classList.toggle('playing', on);
  window.kbSetChromeHidden?.(on);
}
export function goFullscreen() { if (!document.fullscreenElement) window.kbEnterFullscreen?.(document.documentElement); }
function menuMusic() { A.initAudio(); if (A.getSongMode() !== 'menu') A.startSong('title', 'menu'); }

// ---------- title ----------
export function openTitle() {
  setPlayUI(false); closePick(); S.mode = 'menu';
  const sg = SAVE.siege;
  $('contBtn').style.display = sg ? '' : 'none';
  if (sg) $('contBtn').textContent = `Continue · Night ${sg.night + 1}`;
  $('newBtn').className = sg ? 'btn' : 'btn go';
  $('titleNote').innerHTML = SAVE.sieges ? `${renown(SAVE.renown)} renown · ${SAVE.wins.reduce((a, b) => a + b, 0)} sieges broken` : '';
  showScreen('title');
}
$('contBtn').addEventListener('click', () => { goFullscreen(); menuMusic(); A.sfx.ui(); wipe(() => { setSiege(SAVE.siege); openDay(); }); });
$('newBtn').addEventListener('click', () => { goFullscreen(); menuMusic(); A.sfx.ui(); openSeasons(); });
$('keepBtn').addEventListener('click', () => { goFullscreen(); menuMusic(); A.sfx.ui(); openKeep(); });
$('settingsBtn').addEventListener('click', () => { menuMusic(); buildSliders($('settings').querySelector('.sliders')); showScreen('settings'); });
$('settingsDone').addEventListener('click', () => { persist(); A.sfx.ui(); showScreen('title'); });
function buildSliders(el) {
  el.innerHTML = `<label for="sMusic">Music</label><input id="sMusic" type="range" min="0" max="1" step="0.05" value="${SAVE.music}">
    <label for="sSfx">Sound effects</label><input id="sSfx" type="range" min="0" max="1" step="0.05" value="${SAVE.sfx}">
    <label for="sReduced">Calm effects</label><input id="sReduced" type="checkbox" ${SAVE.reduced ? 'checked' : ''}>`;
  const apply = () => { SAVE.music = +el.querySelector('#sMusic').value; SAVE.sfx = +el.querySelector('#sSfx').value; SAVE.reduced = el.querySelector('#sReduced').checked; V.reduced = SAVE.reduced || V.prefReduced; A.setVolumes(SAVE.music, SAVE.sfx); persist(); };
  el.querySelectorAll('input').forEach((i) => i.addEventListener('input', apply));
}

// ---------- the five sieges ----------
export function openSeasons() {
  $('seasonPurse').innerHTML = renown(SAVE.renown);
  $('seasonList').innerHTML = SEASONS.map((se, i) => {
    const open = i <= SAVE.open, best = SAVE.best[i], wins = SAVE.wins[i];
    return `<button class="season" type="button" data-s="${i}" ${open ? '' : 'disabled'} style="background:linear-gradient(170deg, ${se.sky[2]}, ${se.sky[1]} 55%, ${se.sky[0]})">
      <span class="ic">${open ? SEASON_ICON[i] : '🔒'}</span><b>${se.name}</b>
      <span>${open ? (wins ? `Broken ${wins}×` : best ? `Best: ${best} night${best > 1 ? 's' : ''}` : 'Not yet tried') : `Break the ${SEASONS[i - 1].name}`}</span>
      <span class="rn">${i ? `Foes ×${se.hp.toFixed(1)} · renown ×${se.renown}` : 'Gentle start'}</span></button>`;
  }).join('');
  $('seasonNote').textContent = SAVE.siege ? `Starting a siege ends the one you have going (Night ${SAVE.siege.night + 1}, ${SEASONS[SAVE.siege.season].name}).` : 'Hold seven nights to break a siege. Win or lose, renown builds the keep.';
  showScreen('seasons');
}
$('seasonBack').addEventListener('click', () => { A.sfx.ui(); openTitle(); });
$('seasonList').addEventListener('click', (e) => { const b = e.target.closest('[data-s]'); if (b && !b.disabled) { A.sfx.buy(); startSiege(+b.dataset.s); } });
export function startSiege(season) {
  const s = G.newSiege({ season, keep: SAVE.keep, seed: (Math.random() * 1e9) >>> 0 });
  SAVE.siege = s; SAVE.sieges++; persist();
  wipe(() => { setSiege(s); openDay(); });
}

// ---------- the keep ----------
export function openKeep() {
  closePick(); setPlayUI(false); app.screen = 'keep';
  $('keepPurse').innerHTML = `${renown(SAVE.renown)} renown`;
  $('keepList').innerHTML = KEEP.map((k) => {
    const l = SAVE.keep[k.id] || 0, max = k.cost.length, c = keepCost(k.id);
    return `<div class="branch ${l >= max ? 'done' : ''}"><span class="kicon">${KEEP_ICON[k.id]}</span>
      <span class="bn"><b>${k.name}</b><small>${k.text}</small></span>
      <span class="pips">${'●'.repeat(l)}<span class="off">${'●'.repeat(max - l)}</span></span>
      ${l < max ? `<button type="button" data-k="${k.id}" ${SAVE.renown >= c ? '' : 'disabled'}>Build ${renown(c)}</button>` : ''}</div>`;
  }).join('');
  showScreen('keep');
}
$('keepBack').addEventListener('click', () => { A.sfx.ui(); openTitle(); });
$('keepList').addEventListener('click', (e) => { const b = e.target.closest('[data-k]'); if (b && !b.disabled && buildKeep(b.dataset.k)) { A.sfx.upgrade(); openKeep(); } });

// ---------- the day ----------
export function openDay() {
  closePick(); setPlayUI(false); showDay();
  app.screen = 'day';
  window.kbSetChromeHidden?.(true); document.body.classList.add('playing');
  const s = S.s;
  if (A.getSongMode() !== 'day') A.startSong('day', 'day', () => 2);
  refreshDay();
  showScreen('day');
}
export function refreshDay() {
  const s = S.s;
  if (!s || app.screen !== 'day') return;
  const N = NIGHTS[s.night];
  $('dayTitle').innerHTML = s.night === 0 ? `${SEASON_ICON[s.season]} ${SEASONS[s.season].name}` : `☀️ Day ${s.night}`;
  $('dayTip').innerHTML = `<b>Tonight: ${N.name}.</b> ${N.tip}${s.night ? ' Tap a post to add, level up or sell a defender.' : ''}`;
  const rc = G.repairCost(s);
  $('dayRepair').innerHTML = `<div class="branch"><span class="kicon">🛠️</span><span class="bn"><b>Mend the wall</b><small>Wall ${Math.ceil(s.wall)} / ${G.wallMax(s)} · gold ${gold(s.gold)}</small></span>
    ${rc ? `<button type="button" id="repairBtn" ${s.gold >= rc ? '' : 'disabled'}>+${REPAIR.amount} for ${gold(rc)}</button>` : '<span class="pips">whole</span>'}</div>`;
  $('dayTree').innerHTML = BRANCHES.map(([b, name]) => {
    const n = G.treeNext(s, b), l = s.tree[b];
    return `<div class="branch ${n ? '' : 'done'}"><span class="kicon">${BRANCH_ICON[b]}</span>
      <span class="bn"><b>${n ? n.name : name + ': all built'}</b><small>${n ? n.text : TREE[b].map((x) => x.name).join(' · ')}</small></span>
      <span class="pips">${'●'.repeat(l)}<span class="off">${'●'.repeat(3 - l)}</span></span>
      ${n ? `<button type="button" data-b="${b}" ${s.gold >= n.cost ? '' : 'disabled'}>${gold(n.cost)}</button>` : ''}</div>`;
  }).join('');
  $("nightBtn").textContent = `🎺 Night ${s.night + 1} ▶`;
  const rb = $('repairBtn'); if (rb) rb.addEventListener('click', () => { if (G.repair(s)) { A.sfx.place(); persist(); refreshDay(); } });
}
$('dayTree').addEventListener('click', (e) => { const b = e.target.closest('[data-b]'); if (b && !b.disabled && G.buyTree(S.s, b.dataset.b)) { A.sfx.upgrade(); persist(); refreshDay(); } });
$('dayMenu').addEventListener('click', () => { A.sfx.ui(); persist(); wipe(openTitle); });
$('nightBtn').addEventListener('click', () => { A.initAudio(); goFullscreen(); A.sfx.ui(); beginNight(); });
export function beginNight() {
  const s = S.s;
  closePick();
  // the save keeps the siege as it stands at dusk; leaving mid-night replays the night
  SAVE.siege = G.reviveSiege(JSON.parse(JSON.stringify(G.saveable(s)))); persist();
  wipe(() => { showScreen(null); app.screen = 'play'; app.paused = false; setPlayUI(true); startNight(endNight); });
}

// ---------- results ----------
function endNight(run) {
  const s = run.s;
  setPlayUI(false); closePick(); app.screen = 'result';
  const btns = $('resBtns');
  if (run.done === 'dawn' && !s.won) {
    SAVE.siege = s; SAVE.best[s.season] = Math.max(SAVE.best[s.season], s.night); persist();
    $('resTitle').textContent = `Dawn · Night ${s.night} held`;
    $('resMedal').textContent = run.flawless ? '🛡️' : '🌅';
    $('resLine').innerHTML = `${run.killsNight} of the host fell. ${run.flawless ? '<b>Not a stone lost!</b>' : ''}`;
    $('resLoot').innerHTML = `+${run.goldNight} ${gold('')} in battle · +${run.dawnGold} at dawn` + (run.mended ? ` · wall mended +${Math.round(run.mended)}` : '') + (run.returned ? ` · ${run.returned} back from the barracks` : '');
    $('resNote').textContent = `Next: ${NIGHTS[s.night].name}.`;
    btns.innerHTML = `<button class="btn go" type="button" id="toDay">To the day ▶</button>`;
    $('toDay').addEventListener('click', () => { A.sfx.ui(); wipe(openDay); });
  } else {
    const won = run.done === 'dawn' && s.won, r = G.renownFor(s);
    const wasOpen = SAVE.open;
    SAVE.renown += r; SAVE.best[s.season] = Math.max(SAVE.best[s.season], s.night);
    if (won) { SAVE.wins[s.season]++; SAVE.open = Math.min(SEASONS.length - 1, Math.max(SAVE.open, s.season + 1)); }
    SAVE.siege = null; persist();
    $('resTitle').textContent = won ? 'The siege is broken!' : 'The castle has fallen';
    $('resMedal').textContent = won ? '🏆' : '🏚️';
    $('resLine').innerHTML = won ? `All seven nights held through the ${SEASONS[s.season].name}.` : `You held ${s.night} night${s.night === 1 ? '' : 's'} of the ${SEASONS[s.season].name}.`;
    $('resLoot').innerHTML = `+${renown(r)} renown` + (s.flawless ? ` · ${s.flawless} flawless night${s.flawless > 1 ? 's' : ''}` : '');
    $('resNote').textContent = won && SAVE.open > wasOpen ? `The ${SEASONS[SAVE.open].name} is open.` : 'Spend renown in the Keep to come back stronger.';
    btns.innerHTML = `<button class="btn" type="button" id="resKeep">The Keep</button><button class="btn alt" type="button" id="resAgain" data-kb-play>${won ? 'New siege' : 'Try again'}</button><button class="btn alt" type="button" id="resTitle2">Title</button>`;
    $('resKeep').addEventListener('click', () => { A.sfx.ui(); menuMusic(); wipe(openKeep); });
    $('resAgain').addEventListener('click', () => { A.sfx.ui(); if (won) openSeasons(); else startSiege(s.season); });
    $('resTitle2').addEventListener('click', () => { A.sfx.ui(); menuMusic(); wipe(openTitle); });
    if (won) confetti(V.W);
  }
  showScreen('result');
}

// ---------- pause ----------
export function pauseGame() {
  if (app.screen !== 'play' || app.paused) return;
  app.paused = true; A.suspend(); closePick();
  buildSliders($('pause').querySelector('.sliders'));
  $('pauseNote').textContent = 'Leaving now loses this night: the siege carries on from tonight\'s dusk.';
  showScreen('pause');
}
export function resumeGame() {
  if (!app.paused) return;
  app.paused = false; A.resume(); showScreen(null); app.screen = 'play';
}
$('resumeBtn').addEventListener('click', () => { A.sfx.ui(); resumeGame(); });
$('quitBtn').addEventListener('click', () => {
  A.resume(); app.paused = false; A.stopSong(); S.run = null;
  setSiege(SAVE.siege);
  wipe(openTitle);
});

// ---------- the defender picker ----------
export function openPick(post) {
  const s = S.s, u = s.posts[post.id], el = $('pick');
  S.pick = { id: post.id };
  A.sfx.ui();
  const sc = parseFloat(getComputedStyle($('stage')).getPropertyValue('--s')) || 1;
  if (!u) {
    el.innerHTML = `<button class="x" type="button" aria-label="Close">✕</button><div class="opts">` + POST_KINDS[post.kind].map((t) => {
      const d = UNITS[t], ok = G.unlocked(s, t);
      return `<button class="opt ${s.gold >= d.cost ? '' : 'cant'}" type="button" data-t="${t}" ${ok ? '' : 'disabled'}><canvas width="112" height="112" data-p="${t}"></canvas>${d.name}<span class="cost">${gold(d.cost)}</span><small>${ok ? d.tip : 'Build Stables (Garrison) in the day'}</small></button>`;
    }).join('') + '</div>';
  } else {
    const d = UNITS[u.type], up = G.upgradeCost(u.type, u.lvl), st = G.stats(s, u.type, u.lvl);
    const line = d.kind === 'ranged' ? `Hits ${Math.round(st.dmg)} every ${st.every.toFixed(1)}s` : `Health ${Math.ceil(u.hp || st.hp)} / ${st.hp} · hits ${Math.round(st.dmg)}`;
    el.innerHTML = `<button class="x" type="button" aria-label="Close">✕</button><div class="head"><canvas width="96" height="96" data-p="${u.type}"></canvas><span><b>${d.name} · level ${u.lvl}</b><small>${line}<br>${d.tip}</small></span></div>
      <div class="acts">${u.lvl < MAX_LVL ? `<button type="button" data-a="up" ${s.gold >= up ? '' : 'disabled'}>Level ${u.lvl + 1} · ${gold(up)}</button>` : '<button type="button" disabled>Top level</button>'}
      <button type="button" class="sell" data-a="sell">Sell · +${gold(G.sellValue(u))}</button></div>`;
  }
  el.querySelectorAll('canvas[data-p]').forEach((cv) => portrait(cv, cv.dataset.p));
  el.classList.add('show');
  // place it beside the post, inside the stage
  const r = S.run && S.run.units[post.id], wx = r && r.kind === 'melee' ? r.ux : post.x;
  const p = toScreenPt(wx, post.y - 22);
  const stage = $('stage').getBoundingClientRect(), w = el.offsetWidth, h = el.offsetHeight;
  let x = p.x * sc + 40 * sc, y = p.y * sc - h / 2;
  if (x + w > stage.width - 6) x = p.x * sc - 40 * sc - w;
  x = Math.max(6, Math.min(stage.width - w - 6, x)); y = Math.max(6, Math.min(stage.height - h - 6, y));
  el.style.left = x + 'px'; el.style.top = y + 'px';
}
export function closePick() { $('pick').classList.remove('show'); S.pick = null; }
$('pick').addEventListener('click', (e) => {
  const s = S.s, id = S.pick && S.pick.id;
  if (!id) return;
  if (e.target.closest('.x')) { closePick(); return; }
  const o = e.target.closest('[data-t]'), a = e.target.closest('[data-a]');
  if (o && !o.disabled) { if (G.place(s, S.run, id, o.dataset.t)) { if (!S.run) A.sfx.place(); closePick(); } else { A.sfx.no(); } }
  else if (a && !a.disabled) {
    if (a.dataset.a === 'up') { if (G.upgrade(s, S.run, id) && !S.run) A.sfx.upgrade(); }
    else { G.sell(s, S.run, id); A.sfx.coin(); }
    closePick();
  }
  if (app.screen === 'day') { persist(); refreshDay(); }
});
$('pick').addEventListener('pointerdown', (e) => e.stopPropagation());

// ---------- hints ----------
const HINT_TITLE = { volley: 'Your volley', oil: 'Boiling oil' };
export function showHint(key) {
  $('hintTitle').textContent = HINT_TITLE[key] || (FOES[key] ? FOES[key].name : 'Watch out');
  $('hintText').textContent = HINTS[key];
  $('hint').classList.add('show');
  A.duck(2);
  clearTimeout(showHint.t); showHint.t = setTimeout(hideHint, 6000);
}
export function hideHint() { $('hint').classList.remove('show'); S.slowUntil = 0; }
$('hint').addEventListener('pointerdown', (e) => { e.stopPropagation(); hideHint(); });
S.onHint = showHint;
