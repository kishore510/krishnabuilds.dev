// DOM screens: the HUD strip, the four tabs and their panel, the Build tray
// (three pages), the inspect cards (animal, build, feeder, habitat) and toasts.
import { TOOLS, TOOL_GROUPS, PAL, TILE, SPECIES, SPECIES_ORDER, FEEDER, DAY_SECONDS, MAX_ANIMALS, B } from './data.js';
import { growth, habitatInfo, START, idx } from './grid.js';
import { mood, advice, sync, fenceOk } from './animals.js';
import { timeLabel } from './sky.js';
import { drawPortrait } from './beasts.js';
import { drawFence, drawTrough, drawTrails, drawPool, drawWallow, drawHay, drawBrowse, drawPlanted, drawShelter, drawRocks } from './scenery.js';
import { S } from './world.js';

const $ = (id) => document.getElementById(id);
export const UI = { tab: null, page: 'lay', onTool: null, onRemove: null, onFollow: null, onUndo: null, onSelect: null, onArrive: null, onMove: null, onRefill: null };

const money = (n) => '$' + Math.round(n).toLocaleString('en-US');
const cap = (s) => s[0].toUpperCase() + s.slice(1);
const WEATHER_ICON = { clear: '☀️', hot: '🔥', windy: '💨', cloudy: '☁️', showers: '🌦️', storm: '⛈️' };

// ---------- HUD ----------
let lastMoney = null;
export function updateHud() {
  const m = S.park.money;
  if (m !== lastMoney) {
    $('money').textContent = money(m);
    if (lastMoney !== null && m < lastMoney) { const ch = $('money').parentElement; ch.classList.remove('flash'); void ch.offsetWidth; ch.classList.add('flash'); }
    lastMoney = m;
  }
  const n = S.zoo.animals.length;
  $('animalCount').innerHTML = `${n} <em>animals</em>`;
  const sky = S.sky;
  const dl = `${sky.seasonName.toUpperCase()} · DAY ${sky.day}`;
  if ($('dayLabel').textContent !== dl) $('dayLabel').textContent = dl;
  const icon = sky.night > 0.5 && !sky.rain && (sky.kind === 'clear' || sky.kind === 'hot') ? '🌙' : WEATHER_ICON[sky.kind] || '';
  const cl = `${icon} ${timeLabel(sky)}`;
  if ($('clock').textContent !== cl) { $('clock').textContent = cl; $('clock').title = sky.name; }
  document.querySelectorAll('.speeds [data-speed]').forEach((b) => b.classList.toggle('on', +b.dataset.speed === S.speed));
  if (S.sel && $('card').classList.contains('show')) refreshCard();
  if (UI.tab === 'animals') refreshAnimalList();
  if (UI.tab === 'build') refreshTray();
}

// ---------- toast ----------
let toastT = 0;
export function toast(msg, bad = false, ms = 1600) {
  const t = $('toast');
  t.textContent = msg; t.classList.toggle('bad', bad);
  t.classList.remove('show'); void t.offsetWidth; t.classList.add('show');
  clearTimeout(toastT); toastT = setTimeout(() => t.classList.remove('show'), ms);
}

// ---------- tabs and panel ----------
export function setTab(tab, keep) {
  UI.tab = keep ? tab : UI.tab === tab ? null : tab;
  document.querySelectorAll('#tabs button').forEach((b) => b.classList.toggle('on', b.dataset.tab === UI.tab));
  const p = $('panel');
  p.classList.remove('show'); $('tray').classList.remove('show');
  if (UI.tab !== 'build' && S.tool) UI.onTool?.(null);
  document.body.classList.toggle('building', UI.tab === 'build');
  if (!UI.tab) return;
  if (UI.tab === 'build') { buildTray(); $('tray').classList.add('show'); return; }
  p.innerHTML = panelHtml(UI.tab);
  p.classList.add('show');
  if (UI.tab === 'animals') {
    animalListPics();
    p.querySelectorAll('[data-aid]').forEach((b) => b.addEventListener('click', () => UI.onSelect?.(S.zoo.animals.find((a) => a.id === +b.dataset.aid))));
    p.querySelectorAll('[data-arrive]').forEach((b) => b.addEventListener('click', () => UI.onArrive?.(b.dataset.arrive)));
  }
}

// the closed habitats with animals in them, biggest first
function habitats() {
  sync(S.park, S.zoo);
  const out = [];
  let n = 0;
  for (const [reg, h] of S.zoo.hab) {
    const as = S.zoo.animals.filter((a) => a.region === reg);
    if (!as.length) continue;
    out.push({ reg, h, as, name: habitatName(reg) });
    n++;
  }
  return out.sort((p, q) => q.as.length - p.as.length);
}
export function habitatName(reg) {
  const R = S.park.regions;
  if (reg < 0 || R.open[reg]) return 'Open ground';
  const hb = START.habitat, home = R.id[idx(S.park, hb.x0 + 3, hb.y1 - 3)];
  if (reg === home) return 'Grassland Plains';
  const closed = R.open.map((o, i) => (o || i === home ? -1 : i)).filter((i) => i >= 0);
  return `Habitat ${closed.indexOf(reg) + 2}`;
}
function countWords(as) {
  const by = {};
  for (const a of as) { const k = a.species + (a.calf ? ':c' : ''); by[k] = (by[k] || 0) + 1; }
  return Object.entries(by).map(([k, n]) => { const [sp, c] = k.split(':'), S2 = SPECIES[sp]; return `${n} ${c ? S2.young + (n > 1 ? 's' : '') : n > 1 ? S2.plural : S2.name.split(' ').pop()}`; }).join(', ');
}
function panelHtml(tab) {
  if (tab === 'animals') {
    const hs = habitats(), total = S.zoo.animals.length;
    const groups = hs.map(({ h, as, name }) => {
      const bad = !h.drink.length ? 'No water' : '';
      return `<h4>${name} <small>${countWords(as)}${bad ? ` · <b class="bad">${bad}</b>` : ''}</small></h4>
      <div class="alist">${as.map((a) => `<button type="button" data-aid="${a.id}"><canvas width="96" height="80" data-pic="${a.id}"></canvas><span>${a.name}<small>${cap(a.calf ? SPECIES[a.species].young : SPECIES[a.species].name.split(' ').pop())} · <span data-mood="${a.id}"></span></small></span><span class="mini"><span style="--c:${PAL.ok}" data-h="${a.id}"></span><span style="--c:${PAL.water}" data-t="${a.id}"></span><span style="--c:${PAL.bad}" data-l="${a.id}"></span></span></button>`).join('')}</div>`;
    }).join('');
    const full = total >= MAX_ANIMALS;
    const arrive = `<h4>New arrivals <small>preview: rescues come later</small></h4>
      <p class="small">Pick a species, then tap a closed habitat. Check its fence, water and food first.</p>
      <div class="arrive">${SPECIES_ORDER.map((id) => { const sp = SPECIES[id]; return `<button type="button" data-arrive="${id}" ${full ? 'disabled' : ''}><canvas width="96" height="80" data-spic="${id}"></canvas><span>${sp.name}<small>${sp.arrive[0]} + ${sp.arrive[1]} ${sp.young} · ${sp.fence} fence</small></span></button>`; }).join('')}</div>
      ${full ? `<p class="small">The park holds ${MAX_ANIMALS} animals for now.</p>` : ''}`;
    return `<h3>Animals · ${total}</h3>${groups || '<p>No animals yet.</p>'}${arrive}`;
  }
  if (tab === 'visitors') return `<h3>Visitors</h3><p>The gate opens in a later build. Visitors will walk your trails, stop to watch the animals, and pay the bills.</p><p>For now the trails are yours to lay out.</p>`;
  if (tab === 'money') return `<h3>Money</h3><p>Balance: <b>${money(S.park.money)}</b></p><p>Building and feeder refills cost money now. Tickets, the kiosk, wages and the season's books arrive with the visitors.</p>`;
  return '';
}
function animalListPics() {
  document.querySelectorAll('canvas[data-pic]').forEach((k) => {
    const a = S.zoo.animals.find((b) => b.id === +k.dataset.pic);
    const c = k.getContext('2d'); c.clearRect(0, 0, k.width, k.height);
    if (a) drawPortrait(c, a, k.width, k.height);
  });
  document.querySelectorAll('canvas[data-spic]').forEach((k) => {
    const c = k.getContext('2d'); c.clearRect(0, 0, k.width, k.height);
    drawPortrait(c, { id: 0, seed: 7, species: k.dataset.spic, calf: false, gait: 0 }, k.width, k.height);
  });
  refreshAnimalList();
}
function refreshAnimalList() {
  for (const a of S.zoo.animals) {
    const m = document.querySelector(`[data-mood="${a.id}"]`); if (m) { const md = mood(a); m.textContent = md.word; m.className = md.tone; }
    for (const [k, key] of [['h', 'hunger'], ['t', 'thirst'], ['l', 'health']]) { const e = document.querySelector(`[data-${k}="${a.id}"]`); if (e) e.style.setProperty('--v', Math.round(a[key] * 100) + '%'); }
  }
}

// ---------- the Build tray ----------
function fakePark(n, code) { return { w: n, h: 1, build: new Uint8Array(n).fill(code), terrain: new Uint8Array(n), scen: new Uint8Array(n), variant: new Uint8Array(n) }; }
// draw a piece of the tool into a canvas, scaled to fit
function drawPiece(c, id, W, H) {
  const t = TOOLS[id];
  const fit = (w, h, ox, oy, fn) => { const k = Math.min(W / w, H / h); c.save(); c.translate((W - w * k) / 2, (H - h * k) / 2); c.scale(k, k); c.translate(ox, oy); fn(); c.restore(); };
  const o = { kind: id, x: 0, y: 0, w: t.w, h: t.h, id: 3, fill: 1, born: -1e9 };
  if (id === 'path') fit(100, 40, 2, 4, () => drawTrails(c, fakePark(3, B.PATH), { tx0: 0, ty0: 0, tx1: 2, ty1: 0 }));
  else if (t.line) fit(100, id === 'tall' ? 52 : 42, 2, id === 'tall' ? 24 : 14, () => { const f = fakePark(3, t.code); for (let x = 0; x < 3; x++) drawFence(c, f, x, 0); });
  else if (id === 'trough') fit(70, 34, 3, 2, () => drawTrough(c, o, 0));
  else if (id === 'pool') fit(104, 70, 4, 3, () => drawPool(c, o, 0));
  else if (id === 'wallow') fit(72, 70, 4, 3, () => drawWallow(c, o, 0));
  else if (id === 'hay') fit(40, 40, 4, 12, () => drawHay(c, o, 0));
  else if (id === 'browse') fit(40, 84, 4, 58, () => drawBrowse(c, o, 0));
  else if (id === 'tree') fit(100, 86, 34, 58, () => drawPlanted(c, o, 1, 0));
  else if (id === 'shelter') fit(80, 84, 8, 26, () => drawShelter(c, o, 0));
  else if (id === 'rocks') fit(46, 30, 7, 5, () => drawRocks(c, o, 0));
}
function toolIcon(k, id) { const c = k.getContext('2d'); c.clearRect(0, 0, k.width, k.height); drawPiece(c, id, k.width, k.height); }
function buildTray() {
  const t = $('tray'), g = TOOL_GROUPS.find((x) => x.id === UI.page) || TOOL_GROUPS[0];
  t.innerHTML = `<div class="pages">${TOOL_GROUPS.map((x) => `<button type="button" data-page="${x.id}" class="${x.id === g.id ? 'on' : ''}">${x.name}</button>`).join('')}</div>`
    + `<div class="tools">${g.tools.map((id) => `<button type="button" class="tool" data-tool="${id}" title="${TOOLS[id].blurb}"><canvas width="174" height="96"></canvas><span>${TOOLS[id].name}</span><small>$${TOOLS[id].cost}</small></button>`).join('')}`
    + `<button type="button" class="pill cream tbtn" id="undoBtn">↶ Undo</button></div>`;
  t.querySelectorAll('.tool').forEach((b) => toolIcon(b.querySelector('canvas'), b.dataset.tool));
  t.querySelectorAll('[data-page]').forEach((b) => b.addEventListener('click', () => { UI.page = b.dataset.page; if (S.tool) UI.onTool?.(null); buildTray(); }));
  $('undoBtn').addEventListener('click', () => UI.onUndo?.());
  refreshTray();
}
export function refreshTray() {
  document.querySelectorAll('#tray .tool').forEach((b) => {
    b.classList.toggle('on', S.tool === b.dataset.tool);
    b.classList.toggle('poor', S.park.money < TOOLS[b.dataset.tool].cost);
  });
  const u = $('undoBtn'); if (u) u.disabled = !S.park.undo.length;
}

// ---------- the inspect card ----------
const NAMES = { bridge: 'Footbridge', tree: 'Umbrella thorn', bush: 'Raisin bush', rock: 'Boulder', water: 'Water', habitat: 'Habitat' };
const BLURB = {
  bridge: 'The old footbridge over the river. It stays.',
  tree: 'An acacia with a flat crown: shade, and browse for giraffes and elephants.',
  bush: 'A shrub with sweet berries.',
  rock: 'A sun-warmed boulder.',
  water: 'River water: animals drink at its edge.',
};
let cardSel = null;
export function openCard(sel) {
  const c = $('card');
  cardSel = sel;
  c.innerHTML = cardHtml(sel);
  c.classList.add('show');
  document.body.classList.add('carding');
  c.querySelector('.cx')?.addEventListener('click', () => UI.onSelect?.(null));
  const k = c.querySelector('canvas.pic');
  if (sel.kind === 'animal') {
    drawPortrait(k.getContext('2d'), sel.a, k.width, k.height);
    c.querySelector('[data-act=follow]')?.addEventListener('click', () => UI.onFollow?.(sel.a));
    c.querySelector('[data-act=move]')?.addEventListener('click', () => UI.onMove?.(sel.a));
  } else {
    if (k && TOOLS[sel.kind]) { const g = k.getContext('2d'); g.clearRect(0, 0, k.width, k.height); drawPiece(g, sel.kind, k.width, k.height); }
    c.querySelector('[data-act=remove]')?.addEventListener('click', () => UI.onRemove?.(sel));
    c.querySelector('[data-act=refill]')?.addEventListener('click', () => UI.onRefill?.(sel.obj));
  }
  refreshCard();
}
export function closeCard() { $('card').classList.remove('show'); document.body.classList.remove('carding'); cardSel = null; }

const bar = (key, label, col) => `<span>${label}</span><div class="bar"><b data-bar="${key}" style="--c:${col}"></b></div>`;
function cardHtml(sel) {
  const close = '<button class="cx" type="button" aria-label="Close">✕</button>';
  if (sel.kind === 'animal') {
    const a = sel.a, sp = SPECIES[a.species];
    const age = a.calf ? `${Math.max(1, Math.round(a.age * 12))} months` : `${a.age} yrs`;
    const role = a.calf ? sp.young : a.sex === 'm' ? sp.male : sp.female;
    const badge = a.origin === 'founder' ? 'Founding herd' : a.origin === 'born' ? 'Born at the sanctuary' : 'New arrival';
    return `${close}
      <div class="chead"><canvas class="pic" width="132" height="112"></canvas><div><h3>${a.name}</h3><div class="sub">${sp.name} · ${role} · ${age}</div><span class="badge">${badge}</span></div></div>
      <div class="bars">${bar('hunger', 'Hunger', PAL.ok)}${bar('thirst', 'Thirst', PAL.water)}${bar('shade', 'Shade', PAL.gold)}${bar('space', 'Space', PAL.brown)}${bar('company', 'Herd', PAL.pink)}${bar('health', 'Health', PAL.bad)}</div>
      <div class="moodline">Mood: <b data-mood-word></b> · <span data-doing></span></div>
      <div class="advice" data-advice></div>
      <div class="cbtns"><button class="pill" data-act="follow" type="button">Follow</button><button class="pill cream" data-act="move" type="button">Move</button><button class="pill purple" type="button" disabled>Story</button></div>`;
  }
  if (sel.kind === 'habitat') {
    return `${close}<div class="chead"><div><h3 data-hname></h3><div class="sub" data-hsub></div></div></div><div class="hlist" data-hinfo></div>`;
  }
  const name = TOOLS[sel.kind]?.name || NAMES[sel.kind] || 'Ground';
  const t = TOOLS[sel.kind], own = t && (!t.obj || sel.obj);
  const isFeeder = sel.obj && (sel.kind === 'hay' || sel.kind === 'browse');
  const isTree = sel.obj && sel.kind === 'tree';
  return `${close}
    <div class="chead">${own ? '<canvas class="pic" width="132" height="112"></canvas>' : ''}<div><h3>${name}</h3>${own ? `<div class="sub">Cost $${t.cost} · removing gives back $${Math.round(t.cost / 2)}</div>` : ''}</div></div>
    <p class="moodline">${own ? t.blurb : BLURB[sel.kind] || ''}</p>
    ${isFeeder ? `<div class="bars">${bar('fill', 'Food', PAL.ok)}</div>` : ''}
    ${isTree ? `<div class="bars">${bar('grow', 'Grown', PAL.leafMid)}</div>` : ''}
    <div class="cbtns">${isFeeder ? `<button class="pill" data-act="refill" type="button">Refill $${FEEDER.refillCost[sel.kind]}</button>` : ''}${own ? '<button class="pill red" data-act="remove" type="button">Remove</button>' : ''}</div>`;
}
const DOING = {
  idle: 'standing easy', walk: 'wandering', run: 'running', graze: 'grazing', dig: 'digging for roots', nurse: 'suckling', drink: 'drinking',
  browse: 'browsing', feed: 'at the feeder', rest: 'resting', wallow: 'wallowing in mud', spray: 'spraying water', groom: 'grooming a friend',
  neck: 'necking', dust: 'dust-bathing', rub: 'rubbing on the rocks', kneel: 'kneeling together', alert: 'on the lookout', pace: 'pacing the fence',
};
export function refreshCard() {
  const sel = cardSel; if (!sel) return;
  const c = $('card');
  const setBar = (k, v) => { const b = c.querySelector(`[data-bar=${k}]`); if (b) b.style.width = Math.round(Math.max(0, Math.min(1, v)) * 100) + '%'; };
  if (sel.kind === 'animal') {
    const a = sel.a;
    for (const k of ['hunger', 'thirst', 'shade', 'space', 'company', 'health']) setBar(k, a[k]);
    const m = mood(a), w = c.querySelector('[data-mood-word]');
    if (w) { w.textContent = m.word; w.className = m.tone; }
    const d = c.querySelector('[data-doing]'); if (d) d.textContent = DOING[a.state === 'rest' && !a.lie ? 'idle' : a.state] || a.state;
    const ad = c.querySelector('[data-advice]'); if (ad) { const t = advice(S.park, S.zoo, a, S.sky); ad.textContent = t; ad.style.display = t ? '' : 'none'; }
    return;
  }
  if (sel.kind === 'habitat') { habitatCard(c, sel.region); return; }
  if (sel.obj) {
    setBar('fill', sel.obj.fill ?? 1);
    setBar('grow', growth(sel.obj, S.time, DAY_SECONDS));
  }
}
function habitatCard(c, reg) {
  sync(S.park, S.zoo);
  const h = S.zoo.hab.get(reg) || habitatInfo(S.park, reg);
  const as = S.zoo.animals.filter((a) => a.region === reg);
  c.querySelector('[data-hname]').textContent = habitatName(reg);
  c.querySelector('[data-hsub]').textContent = `${h.tiles.length} tiles · ${as.length ? countWords(as) : 'empty'}`;
  const f = h.fence, fence = f.strong ? (f.standard || f.tall ? 'mixed' : 'strong') : f.tall ? (f.standard ? 'mixed' : 'tall') : 'standard';
  const species = [...new Set(as.map((a) => a.species))];
  const rows = [
    ['Fence', `${fence}${species.some((s) => !fenceOk(h, s)) ? ' <b class="bad">too weak</b>' : ''}`],
    ['Water', h.drink.length ? `${h.drink.length} drinking spots${h.pool.length ? ', a pool' : ''}` : '<b class="bad">none</b>'],
    ['Shade', h.shade.length ? `${h.shade.length} spots` : '<b class="bad">none</b>'],
    ['Food', [h.grass ? `${h.grass} grass tiles` : '', h.browse.length ? `${h.browse.length} browse` : '', h.feeder.length ? `${h.feeder.length} feeders` : ''].filter(Boolean).join(', ') || '<b class="bad">none</b>'],
    ['Mud', h.wallow.length ? 'a wallow' : 'none'],
  ];
  c.querySelector('[data-hinfo]').innerHTML = rows.map(([k, v]) => `<span>${k}</span><span>${v}</span>`).join('');
}
