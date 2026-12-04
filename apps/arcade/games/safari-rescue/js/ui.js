// DOM screens: the HUD strip, the four tabs and their panel, the Build tray
// (five pages), the inspect cards (animal, build, feeder, habitat, the vet
// hut and its patients) and toasts.
import { PLOTS, TOOLS, TOOL_GROUPS, PAL, TILE, SPECIES, SPECIES_ORDER, FEEDER, DAY_SECONDS, MAX_ANIMALS, B, STAFF, STAFF_ORDER, SHOP, TICKET, ECON, MAX_STAFF, WEAR, VISITORS, isFenceCode } from './data.js';
import { growth, habitatInfo, START, idx, touchesTrail, clearCost } from './grid.js';
import { LINES, INCOME, stars, fairTicket, dailyCosts, net as netOf } from './economy.js';
import { inPark, capacity, dailyArrivals, moodSummary } from './visitors.js';
import { drawPersonPortrait } from './people.js';
import { trailNet } from './trails.js';
import { mood, advice, sync, fenceOk } from './animals.js';
import { timeLabel } from './sky.js';
import { drawPortrait } from './beasts.js';
import { drawFence, drawTrough, drawTrails, drawPool, drawWallow, drawHay, drawBrowse, drawPlanted, drawShelter, drawRocks, drawLodge, drawKiosk, drawToilets, drawBench, drawSign, drawDeck, drawVet, drawRanger } from './scenery.js';
import { pageOf, cannotRelease } from './rescues.js';
import { S } from './world.js';

const $ = (id) => document.getElementById(id);
export const UI = { tab: null, page: 'lay', onTool: null, onRemove: null, onFollow: null, onUndo: null, onSelect: null, onArrive: null, onMove: null, onRefill: null, onAct: null };

const money = (n) => (n < 0 ? '−$' : '$') + Math.abs(Math.round(n)).toLocaleString('en-US');
const signed = (n) => (n > 0 ? '+' : '') + money(n);
const starRow = (n) => { const k = Math.max(0, Math.min(5, Math.round(n))); return '★'.repeat(k) + `<s>${'★'.repeat(5 - k)}</s>`; };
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
  if (S.econ) {
    const st = `★ ${stars(S.econ).toFixed(1)}`;
    if ($('stars').textContent !== st) $('stars').textContent = st;
    const vh = `${inPark(S.crowd)} <em>visitors</em>`;
    if ($('visitorCount').innerHTML !== vh) $('visitorCount').innerHTML = vh;
  }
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
  if (UI.tab === 'visitors' || UI.tab === 'money') refreshPanel();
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
  document.body.classList.toggle('paneling', !!UI.tab && UI.tab !== 'build');
  if (!UI.tab) return;
  if (UI.tab === 'build') { buildTray(); $('tray').classList.add('show'); return; }
  p.innerHTML = panelHtml(UI.tab);
  p.classList.add('show');
  if (UI.tab === 'animals') {
    animalListPics();
    p.querySelectorAll('[data-aid]').forEach((b) => b.addEventListener('click', () => UI.onSelect?.(S.zoo.animals.find((a) => a.id === +b.dataset.aid))));
    p.querySelectorAll('[data-arrive]').forEach((b) => b.addEventListener('click', () => UI.onArrive?.(b.dataset.arrive)));
  }
  if (UI.tab === 'money') p.querySelectorAll('canvas[data-staffpic]').forEach((k) => drawPersonPortrait(k.getContext('2d'), { id: 1, look: { skin: '#c68a5c', hair: '#2a1a14' } }, k.width, k.height, k.dataset.staffpic));
  refreshPanel();
}
// one listener for every button in the panel and the card (they are redrawn)
for (const id of ['panel', 'card']) document.getElementById(id).addEventListener('click', (e) => {
  const b = e.target.closest('[data-act]');
  if (!b || b.disabled) return;
  const [act, ...rest] = b.dataset.act.split(':'), arg = rest.join(':');
  if (['follow', 'move', 'remove', 'refill'].includes(act)) return; // handled by the card itself
  UI.onAct?.(act, arg, cardSel);
});
// redraw the open tab's panel (after something it shows has changed)
export function redrawPanel() { if (UI.tab === 'visitors' || UI.tab === 'money') setTab(UI.tab, true); }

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
    const full = total >= MAX_ANIMALS, R = S.rescue;
    // transfers: any species the park has kept, nursed or rescued; the rest come by rescue first
    const met = (id) => S.zoo.animals.some((a) => a.species === id) || (R && (R.ward.some((a) => a.species === id) || R.book.some((p) => p.species === id)));
    const ward = R && R.ward.length ? `<p class="small">In the vet hut: ${R.ward.map((a) => a.name).join(', ')}.</p>` : '';
    const bookBtn = R ? `<button class="pill purple bookbtn" type="button" data-act="book">📖 Rescue story book · ${R.book.length} page${R.book.length === 1 ? '' : 's'}</button>${ward}` : '';
    const arrive = `<h4>Transfers <small>more of a species you have met, from another sanctuary. A new species comes by rescue first.</small></h4>
      <p class="small">Pick a species, then tap a closed habitat. Check its fence, water and food first.</p>
      <div class="arrive">${SPECIES_ORDER.map((id) => { const sp = SPECIES[id], fee = ECON.transfer[id], ok = met(id); return `<button type="button" data-arrive="${id}" class="${ok ? '' : 'locked'}" ${!ok || full || S.park.money < fee ? 'disabled' : ''}><canvas width="96" height="80" data-spic="${id}"></canvas><span>${sp.name}<small>${ok ? `${sp.arrive[0]} + ${sp.arrive[1]} ${sp.young} · ${sp.fence} fence` : 'Rescue one first'}</small><b class="fee">${ok ? money(fee) : '🔒'}</b></span></button>`; }).join('')}</div>
      ${full ? `<p class="small">The park holds ${MAX_ANIMALS} animals for now.</p>` : ''}`;
    return `<h3>Animals · ${total}</h3>${bookBtn}${groups || '<p>No animals yet.</p>'}${arrive}`;
  }
  if (tab === 'visitors') return visitorsHtml();
  if (tab === 'money') return moneyHtml();
  return '';
}
const stepper = (act, label, val) => `<div class="stepper"><span>${label}</span><button type="button" class="sbtn" data-act="${act}:-1" aria-label="Lower">−</button><b data-v="${act}">${val}</b><button type="button" class="sbtn" data-act="${act}:1" aria-label="Raise">+</button></div>`;
function visitorsHtml() {
  const e = S.econ;
  return `<h3>Visitors</h3>
    <div class="bigstat"><span class="stars" data-v="starrow"></span><b data-v="stars"></b><small data-v="starnote"></small></div>
    <div class="kv"><span>In the park</span><b data-v="inpark"></b><span>Today</span><b data-v="today"></b><span>Expected a day</span><b data-v="expect"></b><span>Mood</span><b data-v="mood"></b></div>
    ${stepper('ticket', 'Ticket', money(e.ticket))}
    <p class="small" data-v="fair"></p>
    <h4>What they're saying</h4><div class="wants" data-v="wants"></div>
    <h4>Reviews <small>the star rating averages the last ${ECON.reviews}, nudged by how well the animals are kept</small></h4>
    <div class="reviews" data-v="reviews"></div>`;
}
function moneyHtml() {
  const e = S.econ, by = {};
  for (const p of S.crew.list) by[p.kind] = (by[p.kind] || 0) + 1;
  const staff = STAFF_ORDER.map((k) => `<div class="staffrow"><canvas width="64" height="64" data-staffpic="${k}"></canvas><span><b>${STAFF[k].plural}</b><small>${STAFF[k].job} ${money(STAFF[k].wage)} a day.</small></span><div class="stepper mini"><button type="button" class="sbtn" data-act="fire:${k}" ${by[k] ? '' : 'disabled'} aria-label="Let one go">−</button><b>${by[k] || 0}</b><button type="button" class="sbtn" data-act="hire:${k}" ${S.crew.list.length >= MAX_STAFF ? 'disabled' : ''} aria-label="Hire one">+</button></div></div>`).join('');
  return `<h3>Money</h3>
    <div class="bigstat"><b data-v="balance"></b><small data-v="todaynet"></small></div>
    <h4>This season <small data-v="seasonname"></small></h4>
    <div class="ledger" data-v="ledger"></div>
    <h4>Bills at closing <small>paid every evening at 7pm</small></h4>
    <div class="ledger" data-v="bills"></div>
    <h4>Staff <small>they walk the trails; tap one to see what they are doing</small></h4>
    ${staff}
    <h4>Kiosk prices <small>stock costs ${money(SHOP.snack.price * SHOP.snack.cost)} a snack, ${money(SHOP.drink.price * SHOP.drink.cost)} a drink</small></h4>
    ${stepper('price:snack', 'Snack', money(e.prices.snack))}${stepper('price:drink', 'Drink', money(e.prices.drink))}
    <h4>Loans <small>${money(ECON.loan.size)} each at ${ECON.loan.rate * 100}% a season, up to ${ECON.loan.max}</small></h4>
    <div class="cbtns"><button class="pill green" type="button" data-act="loan:take" ${e.loans >= ECON.loan.max ? 'disabled' : ''}>Borrow ${money(ECON.loan.size)}</button><button class="pill cream" type="button" data-act="loan:repay" ${e.loans && S.park.money >= ECON.loan.size ? '' : 'disabled'}>Repay</button></div>
    <p class="small" data-v="loans"></p>
    <h4>Past seasons</h4><div class="ledger" data-v="past"></div>`;
}
const ledgerRows = (lines, all) => {
  const keys = Object.keys(LINES).filter((k) => k !== 'loan' && (all || Math.round(lines[k] || 0)));
  const rows = keys.map((k) => `<span>${LINES[k]}</span><b class="${(lines[k] || 0) >= 0 ? 'in' : 'out'}">${signed(lines[k] || 0)}</b>`).join('');
  const n = netOf(lines);
  return rows + `<span class="tot">Net</span><b class="tot ${n >= 0 ? 'in' : 'out'}">${signed(n)}</b>`;
};
// update the open Visitors or Money panel's numbers in place
let lastLog = -1;
export function refreshPanel() {
  const p = $('panel');
  if (!p.classList.contains('show') || !S.econ) return;
  const e = S.econ, set = (k, v, html) => { const el = p.querySelector(`[data-v="${k}"]`); if (!el) return; if (html) { if (el.innerHTML !== v) el.innerHTML = v; } else if (el.textContent !== v) el.textContent = v; };
  if (UI.tab === 'visitors') {
    const st = stars(e), m = moodSummary(S.crowd), fair = fairTicket(e);
    set('stars', st.toFixed(1)); set('starrow', starRow(st), true);
    set('starnote', e.rep > 0.05 ? 'The animals are doing well: reviews get a lift' : e.rep < -0.05 ? 'Unhappy animals are dragging the rating down' : '');
    set('inpark', `${inPark(S.crowd)} of ${capacity(S.park)}`);
    set('today', `${e.visitorsToday}${e.turnedToday ? ` · ${e.turnedToday} turned away` : ''}`);
    set('expect', `about ${Math.round(dailyArrivals(S.park, S.zoo, e, S.sky))}`);
    set('mood', m.count ? (m.happy > 0.7 ? 'Delighted' : m.happy > 0.55 ? 'Happy' : m.happy > 0.4 ? 'So-so' : 'Grumbling') : '–');
    set('ticket', money(e.ticket));
    set('fair', trailNet(S.park).gate < 0 ? 'The gate has no trail: lay one to it to let visitors in.' : `Visitors think about ${money(fair)} is fair at ${st.toFixed(1)} stars. Above that, some turn back at the gate.`);
    const L = m.lack, n = Math.max(1, m.count);
    const wants = [[L.loo, 'need a loo'], [L.food, 'are hungry or thirsty'], [L.seat, 'want somewhere to sit'], [L.queue, 'queued too long'], [L.pricey, 'think the kiosk is pricey'], [L.ticket, 'thought the ticket was steep'], [L.sad, 'saw an unhappy animal']].filter(([k]) => k);
    set('wants', wants.length ? wants.map(([k, t]) => `<span class="want">${Math.round((k / n) * 100)}% ${t}</span>`).join('') : `<span class="want good">${m.count ? 'Nothing to grumble about' : 'No one in the park'}</span>`, true);
    if (lastLog !== e.log.length + e.reviews.length * 1000 + (e.log[0]?.name?.length || 0)) {
      lastLog = e.log.length + e.reviews.length * 1000 + (e.log[0]?.name?.length || 0);
      set('reviews', e.log.length ? e.log.slice(0, 8).map((r) => `<div class="rev"><span class="stars">${starRow(r.stars)}</span><q>${r.text}</q><small>${r.name}</small></div>`).join('') : '<p class="small">No reviews yet.</p>', true);
    }
  } else if (UI.tab === 'money') {
    set('balance', money(S.park.money));
    set('todaynet', `Today so far: ${signed(netOf(e.day))}${e.lastDay ? ` · yesterday ${signed(netOf(e.lastDay.lines))}` : ''}`);
    set('seasonname', `${S.sky.seasonName}, day ${S.sky.dayOfSeason} of 12`);
    set('ledger', ledgerRows(e.season), true);
    const c = dailyCosts(S.park, S.zoo, S.crew, e, S.rescue.ward);
    set('bills', Object.entries(c).filter(([, v]) => v).map(([k, v]) => `<span>${LINES[k]}</span><b class="out">${money(-v)}</b>`).join('') + `<span class="tot">Each evening</span><b class="tot out">${money(-Object.values(c).reduce((a, b) => a + b, 0))}</b>`, true);
    set('price:snack', money(e.prices.snack)); set('price:drink', money(e.prices.drink));
    set('loans', e.loans ? `You owe ${money(e.loans * ECON.loan.size)} (${e.loans} loan${e.loans > 1 ? 's' : ''}).` : 'No loans.');
    set('past', e.seasons.length ? e.seasons.map((x) => `<span>${x.wet ? 'Wet' : 'Dry'} season ${Math.floor(x.no / 2) + 1}</span><b class="${x.net >= 0 ? 'in' : 'out'}">${signed(x.net)}</b>`).join('') : '<span>None closed yet</span><b></b>', true);
  }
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
  else if (id === 'bench') fit(34, 18, 1, -9, () => drawBench(c, o, 0));
  else if (id === 'sign') fit(32, 40, 0, 13, () => drawSign(c, o, 0));
  else if (id === 'deck') fit(68, 52, 2, 0, () => drawDeck(c, o, 0));
  else if (id === 'kiosk') fit(68, 44, 2, 12, () => drawKiosk(c, o, 0));
  else if (id === 'toilets') fit(68, 46, 2, 14, () => drawToilets(c, o, 0));
  else if (id === 'lodge') fit(124, 116, 14, 64, () => drawLodge(c, o, 0));
  else if (id === 'vet') fit(100, 72, 3, 6, () => { drawVet(c, o, 0, 'back'); drawVet(c, o, 0, 'front'); });
  else if (id === 'ranger') fit(72, 100, 4, 34, () => drawRanger(c, o, 0));
  else if (id === 'clear') fit(100, 56, 0, 0, () => drawClearIcon(c));
}
// the Clear land tool: a boulder and a bush, with a spade
function drawClearIcon(c) {
  c.lineWidth = 3; c.strokeStyle = '#2a1d14'; c.lineJoin = 'round';
  c.fillStyle = 'rgba(42,29,20,0.18)'; c.beginPath(); c.ellipse(50, 50, 44, 5, 0, 0, Math.PI * 2); c.fill();
  c.fillStyle = '#b9b2a6'; c.beginPath(); c.moveTo(14, 48); c.quadraticCurveTo(12, 26, 30, 24); c.quadraticCurveTo(46, 22, 48, 40); c.lineTo(46, 48); c.closePath(); c.fill(); c.stroke();
  c.fillStyle = 'rgba(255,255,255,0.35)'; c.beginPath(); c.ellipse(26, 31, 7, 3.5, -0.4, 0, Math.PI * 2); c.fill();
  c.fillStyle = '#6a9a3a';
  for (const [x, y, r] of [[58, 38, 10], [72, 32, 12], [84, 40, 9]]) { c.beginPath(); c.arc(x, y, r, 0, Math.PI * 2); c.fill(); c.stroke(); }
  c.fillStyle = '#c0392b'; for (const [x, y] of [[66, 30], [76, 38], [83, 34]]) { c.beginPath(); c.arc(x, y, 2.2, 0, Math.PI * 2); c.fill(); }
  c.save(); c.translate(52, 8); c.rotate(0.55);
  c.fillStyle = '#9a6a3a'; c.fillRect(-2.5, 0, 5, 30); c.strokeRect(-2.5, 0, 5, 30);
  c.fillStyle = '#d9dde0'; c.beginPath(); c.moveTo(-8, 30); c.lineTo(8, 30); c.lineTo(6, 44); c.quadraticCurveTo(0, 50, -6, 44); c.closePath(); c.fill(); c.stroke();
  c.restore();
}
function toolIcon(k, id) { const c = k.getContext('2d'); c.clearRect(0, 0, k.width, k.height); drawPiece(c, id, k.width, k.height); }
function buildTray() {
  const t = $('tray'), g = TOOL_GROUPS.find((x) => x.id === UI.page) || TOOL_GROUPS[0];
  t.innerHTML = `<div class="pages">${TOOL_GROUPS.map((x) => `<button type="button" data-page="${x.id}" class="${x.id === g.id ? 'on' : ''}">${x.name}</button>`).join('')}</div>`
    + `<div class="tools">${g.tools.map((id) => `<button type="button" class="tool" data-tool="${id}" title="${TOOLS[id].blurb}"><canvas width="174" height="96"></canvas><span>${TOOLS[id].name}</span><small>${TOOLS[id].clear ? 'from $10' : '$' + TOOLS[id].cost}</small></button>`).join('')}`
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

// a little landscape of a plot for its card
function drawPlotPic(c, id, w, h) {
  const look = PLOTS[id].look;
  const g = c.createLinearGradient(0, 0, 0, h); g.addColorStop(0, '#9fd3e6'); g.addColorStop(0.55, '#e9f1d0'); g.addColorStop(0.56, look === 'woods' ? '#b9c25a' : look === 'kopje' ? '#d99a62' : '#e8b955'); g.addColorStop(1, look === 'woods' ? '#8fa846' : look === 'kopje' ? '#c07a4a' : '#d9a548');
  c.fillStyle = g; c.fillRect(0, 0, w, h);
  const ink = '#2a0f2c';
  const blob = (x, y, r, col) => { c.beginPath(); c.arc(x, y, r, 0, Math.PI * 2); c.fillStyle = col; c.fill(); c.lineWidth = 2; c.strokeStyle = ink; c.stroke(); };
  if (look === 'woods') {
    for (const [x, s] of [[24, 0.8], [70, 1.1], [112, 0.9]]) { c.fillStyle = '#b4a690'; c.fillRect(x - 3, h * 0.62 - 30 * s, 6, 30 * s); c.strokeStyle = ink; c.lineWidth = 2; c.strokeRect(x - 3, h * 0.62 - 30 * s, 6, 30 * s); blob(x - 10 * s, h * 0.62 - 34 * s, 12 * s, '#3f6a24'); blob(x + 10 * s, h * 0.62 - 34 * s, 12 * s, '#3f6a24'); blob(x, h * 0.62 - 44 * s, 14 * s, '#4f7a2a'); }
    c.fillStyle = '#3fa7c9'; c.fillRect(0, h * 0.86, w, h * 0.14);
  } else if (look === 'kopje') {
    c.beginPath(); c.moveTo(16, h * 0.62); c.quadraticCurveTo(30, h * 0.2, 66, h * 0.28); c.quadraticCurveTo(100, h * 0.2, 120, h * 0.62); c.closePath(); c.fillStyle = '#a99a8c'; c.fill(); c.lineWidth = 2.4; c.strokeStyle = ink; c.stroke();
    c.beginPath(); c.moveTo(40, h * 0.36); c.quadraticCurveTo(62, h * 0.28, 86, h * 0.34); c.lineWidth = 3; c.strokeStyle = '#c9bcae'; c.stroke();
    blob(104, h * 0.7, 9, '#a99a8c'); blob(28, h * 0.74, 7, '#a99a8c');
  } else { blob(66, h * 0.5, 16, '#4f7a2a'); }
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
  } else if (sel.kind === 'plot') {
    drawPlotPic(k.getContext('2d'), sel.id, k.width, k.height);
  } else if (sel.kind === 'visitor' || sel.kind === 'staff') {
    drawPersonPortrait(k.getContext('2d'), sel.p, k.width, k.height, sel.kind === 'staff' ? sel.p.kind : undefined);
    c.querySelector('[data-act=follow]')?.addEventListener('click', () => UI.onFollow?.(sel.p));
  } else {
    if (k && TOOLS[sel.kind]) { const g = k.getContext('2d'); g.clearRect(0, 0, k.width, k.height); drawPiece(g, sel.kind, k.width, k.height); }
    c.querySelector('[data-act=remove]')?.addEventListener('click', () => UI.onRemove?.(sel));
    c.querySelector('[data-act=clear]')?.addEventListener('click', () => UI.onClear?.(sel));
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
    const badge = a.origin === 'founder' ? 'Founding herd' : a.origin === 'born' ? 'Born at the sanctuary' : a.origin === 'rescue' ? 'Rescued' : 'New arrival';
    const R = S.rescue, page = R && pageOf(R, a), free = R && a.origin === 'rescue' && !cannotRelease(a, R);
    return `${close}
      <div class="chead"><canvas class="pic" width="132" height="112"></canvas><div><h3>${a.name}</h3><div class="sub">${sp.name} · ${role} · ${age}</div><span class="badge">${badge}</span></div></div>
      <div class="bars">${bar('hunger', 'Hunger', PAL.ok)}${bar('thirst', 'Thirst', PAL.water)}${bar('shade', 'Shade', PAL.gold)}${bar('space', 'Space', PAL.brown)}${bar('company', 'Herd', PAL.pink)}${bar('health', 'Health', PAL.bad)}</div>
      <div class="moodline">Mood: <b data-mood-word></b> · <span data-doing></span></div>
      <div class="advice" data-advice></div>
      <div class="cbtns"><button class="pill" data-act="follow" type="button">Follow</button><button class="pill cream" data-act="move" type="button">Move</button><button class="pill purple" type="button" ${page ? `data-act="story:${page.id}"` : 'disabled'}>Story</button>${free ? `<button class="pill green" type="button" data-act="release:${a.id}">Release</button>` : ''}</div>`;
  }
  if (sel.kind === 'plot') {
    const P = PLOTS[sel.id], mine = S.park.land.has(sel.id);
    return `${close}<div class="chead"><canvas class="pic" width="132" height="112"></canvas><div><h3>${P.name}</h3><div class="sub">${mine ? 'Your land' : `For sale · ${money(P.cost)}`}</div></div></div>
      <p class="moodline">${P.blurb}</p>
      ${mine ? '' : `<div class="cbtns"><button class="pill green" type="button" data-act="buy:${sel.id}" ${S.park.money < P.cost ? 'disabled' : ''}>Buy for ${money(P.cost)}</button></div>${S.park.money < P.cost ? '<p class="small">Not enough money yet.</p>' : ''}`}`;
  }
  if (sel.kind === 'habitat') {
    return `${close}<div class="chead"><div><h3 data-hname></h3><div class="sub" data-hsub></div></div></div><div class="hlist" data-hinfo></div>`;
  }
  if (sel.kind === 'visitor') {
    const v = sel.p;
    return `${close}<div class="chead"><canvas class="pic" width="132" height="112"></canvas><div><h3>${v.name}</h3><div class="sub">${v.kid ? 'Young visitor' : 'Visitor'}${v.lead ? ' · in a group' : ''}</div><span class="badge" data-vstate></span></div></div>
      <div class="bars">${bar('happy', 'Happy', PAL.pink)}${bar('energy', 'Energy', PAL.gold)}${bar('hunger', 'Hunger', PAL.ok)}${bar('thirst', 'Thirst', PAL.water)}${bar('bladder', 'Loo', PAL.purple)}</div>
      <div class="moodline" data-vline></div><div class="hlist" data-vwish></div>`;
  }
  if (sel.kind === 'staff') {
    const p = sel.p, st = STAFF[p.kind];
    return `${close}<div class="chead"><canvas class="pic" width="132" height="112"></canvas><div><h3>${p.name}</h3><div class="sub">${st.name} · ${money(st.wage)} a day</div><span class="badge" data-sstate></span></div></div>
      <p class="moodline">${st.job}</p><div class="moodline" data-sdone></div>
      <div class="cbtns"><button class="pill" data-act="follow" type="button">Follow</button><button class="pill red" data-act="dismiss" type="button">Let go</button></div>`;
  }
  const name = TOOLS[sel.kind]?.name || NAMES[sel.kind] || 'Ground';
  const t = TOOLS[sel.kind], own = t && (!t.obj || sel.obj);
  const isFeeder = sel.obj && (sel.kind === 'hay' || sel.kind === 'browse');
  const isTree = sel.obj && sel.kind === 'tree';
  const wild = !sel.obj && ['tree', 'bush', 'rock'].includes(sel.kind) ? clearCost(S.park, sel.x, sel.y) : 0;
  const fenceTile = isFenceCode(TOOLS[sel.kind]?.code) && !sel.obj;
  if (sel.kind === 'vet' && sel.obj) return `${close}<div class="chead"><canvas class="pic" width="132" height="112"></canvas><div><h3>Vet hut</h3><div class="sub" data-wsub></div></div></div>
    <div class="ward" data-ward></div>
    <button class="pill purple bookbtn" type="button" data-act="book">📖 Rescue story book</button>
    <div class="cbtns"><button class="pill red" data-act="remove" type="button">Remove</button></div>`;
  if (sel.kind === 'lodge') return `${close}<div class="chead"><canvas class="pic" width="132" height="112"></canvas><div><h3>Lodge</h3><div class="sub">The gate and ticket office</div></div></div>
    ${stepper('ticket', 'Ticket', money(S.econ.ticket))}<p class="moodline" data-lodge></p>`;
  if (sel.kind === 'kiosk' && sel.obj) return `${close}<div class="chead"><canvas class="pic" width="132" height="112"></canvas><div><h3>Kiosk</h3><div class="sub">Cost $${t.cost} · removing gives back $${Math.round(t.cost / 2)}</div></div></div>
    ${stepper('price:snack', 'Snack', money(S.econ.prices.snack))}${stepper('price:drink', 'Drink', money(S.econ.prices.drink))}<p class="moodline" data-kiosk></p>
    <div class="cbtns"><button class="pill red" data-act="remove" type="button">Remove</button></div>`;
  return `${close}
    <div class="chead">${own ? '<canvas class="pic" width="132" height="112"></canvas>' : ''}<div><h3>${name}</h3>${own ? `<div class="sub">Cost $${t.cost} · removing gives back $${Math.round(t.cost / 2)}</div>` : ''}</div></div>
    <p class="moodline">${own ? t.blurb : BLURB[sel.kind] || ''}</p>
    ${isFeeder ? `<div class="bars">${bar('fill', 'Food', PAL.ok)}</div>` : ''}
    ${isTree ? `<div class="bars">${bar('grow', 'Grown', PAL.leafMid)}</div>` : ''}
    ${fenceTile ? `<div class="bars">${bar('wear', 'Wear', PAL.bad)}</div>` : ''}
    ${t && t.trail && sel.obj && !touchesTrail(S.park, sel.obj.x, sel.obj.y, sel.obj.w, sel.obj.h) ? '<div class="advice">Not beside a trail any more: visitors can\'t reach it.</div>' : ''}
    <div class="cbtns">${fenceTile ? '<button class="pill" data-act="repair" type="button">Repair</button>' : ''}${isFeeder ? `<button class="pill" data-act="refill" type="button">Refill $${FEEDER.refillCost[sel.kind]}</button>` : ''}${own ? '<button class="pill red" data-act="remove" type="button">Remove</button>' : ''}${wild ? `<button class="pill red" data-act="clear" type="button">Clear $${wild}</button>` : ''}</div>`;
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
  if (sel.kind === 'vet' && sel.obj) { wardCard(c); return; }
  if (sel.kind === 'visitor') { visitorCard(c, sel.p, setBar); return; }
  if (sel.kind === 'staff') { staffCard(c, sel.p); return; }
  if (sel.kind === 'lodge') {
    const e = S.econ, l = c.querySelector('[data-lodge]'), b = c.querySelector('[data-v="ticket"]');
    if (b) b.textContent = money(e.ticket);
    if (l) l.textContent = `Fair price at ${stars(e).toFixed(1)} stars: about ${money(fairTicket(e))}. Today ${e.visitorsToday} came in${e.turnedToday ? `, ${e.turnedToday} turned back at the price` : ''}. Tickets so far today: ${money(e.day.tickets)}.`;
    return;
  }
  if (sel.kind === 'kiosk' && sel.obj) {
    const e = S.econ, q = (S.crowd.queue.get(sel.obj.id) || []).length, l = c.querySelector('[data-kiosk]');
    for (const k of ['snack', 'drink']) { const b = c.querySelector(`[data-v="price:${k}"]`); if (b) b.textContent = money(e.prices[k]); }
    if (l) l.textContent = `${q ? `${q} in the queue. ` : ''}Sales today (all kiosks): ${money(e.day.kiosk)}. Above about ${money(SHOP.snack.price * 1.6)} a snack, people start to walk away.`;
    return;
  }
  if (isFenceCode(TOOLS[sel.kind]?.code) && !sel.obj) setBar('wear', S.park.wear[idx(S.park, sel.x, sel.y)]);
  if (sel.obj) {
    setBar('fill', sel.obj.fill ?? 1);
    setBar('grow', growth(sel.obj, S.time, DAY_SECONDS));
  }
}
// the vet hut's patients: how far each has come, and where it goes next
let wardKey = '';
function wardCard(c) {
  const R = S.rescue, list = R ? R.ward : [], vets = S.crew ? S.crew.list.filter((p) => p.kind === 'vet').length : 0;
  const sub = c.querySelector('[data-wsub]');
  if (sub) sub.textContent = `${list.length} of 6 patients · ${vets ? 'a vet on staff' : 'no vet on staff: slow recovery'}`;
  const box = c.querySelector('[data-ward]'); if (!box) return;
  const key = list.map((a) => `${a.id}:${a.ward.heal >= 1 ? 1 : 0}`).join(',');
  if (key !== wardKey || !box.children.length) {
    wardKey = key;
    box.innerHTML = list.length ? list.map((a) => {
      const sp = SPECIES[a.species], why = cannotRelease(a, R), well = a.ward.heal >= 1;
      return `<div class="pat"><canvas width="92" height="76" data-wpic="${a.id}"></canvas><span><b>${a.name}</b><small>${cap(a.calf ? sp.young : sp.name.split(' ').pop())} · <span data-wtxt="${a.id}"></span></small><div class="bar"><b data-wbar="${a.id}" style="--c:${PAL.ok}"></b></div></span>
        <span class="pbtns">${a.calf && a.mum && list.some((b) => b.id === a.mum) ? '<small>with mum</small>' : `<button class="pill" type="button" data-act="pmove:${a.id}" ${well ? '' : 'disabled'}>To a habitat</button>${!why || why === 'Still recovering.' ? `<button class="pill green" type="button" data-act="release:${a.id}" ${well ? '' : 'disabled'}>Release</button>` : ''}`}</span></div>`;
    }).join('') : '<p class="moodline">No patients. Answer a rescue call, and the animals you bring home recover here.</p>';
    box.querySelectorAll('canvas[data-wpic]').forEach((k) => { const a = list.find((b) => b.id === +k.dataset.wpic); if (a) drawPortrait(k.getContext('2d'), a, k.width, k.height); });
  }
  for (const a of list) {
    const b = box.querySelector(`[data-wbar="${a.id}"]`); if (b) b.style.width = Math.round(a.ward.heal * 100) + '%';
    const t = box.querySelector(`[data-wtxt="${a.id}"]`); if (t) t.textContent = a.ward.heal >= 1 ? (cannotRelease(a, R) && !a.calf ? 'well: needs a home here' : 'well again') : `recovering ${Math.round(a.ward.heal * 100)}%`;
  }
}
const VSTATE = { enter: 'Arriving', walk: 'Exploring', watch: 'Watching the animals', read: 'Reading a sign', queue: 'In the queue', go: 'Heading in', sit: 'Resting on a bench', use: 'At the loo', exit: 'Going home', balk: 'Turned back at the gate', wait: 'Waiting for the group' };
function visitorCard(c, v, setBar) {
  const lead = v.lead ? S.crowd.list.find((x) => x.id === v.lead) || v : v;
  setBar('happy', lead.happy); setBar('energy', lead.energy); setBar('hunger', lead.hunger); setBar('thirst', lead.thirst); setBar('bladder', lead.bladder);
  const st = c.querySelector('[data-vstate]'); if (st) st.textContent = v.leaving || lead.leaving ? 'Heading home' : VSTATE[v.state] || v.state;
  const line = c.querySelector('[data-vline]');
  if (line) line.textContent = `${lead.thought ? `“${lead.thought.text}” · ` : ''}Saw ${lead.species.size} species, ${lead.sightings} sightings · $${Math.round(lead.money)} left to spend`;
  const w = c.querySelector('[data-vwish]');
  if (w) { const html = lead.wishes.map((x) => `<span>${x.done ? '✔' : '○'}</span><span>${x.kind === 'species' ? `See the ${SPECIES[x.id].plural}` : x.kind === 'calf' ? 'See a baby animal' : 'See a feeding'}</span>`).join(''); if (w.innerHTML !== html) w.innerHTML = html; }
}
const JOB = { refill: 'Filling a feeder', visit: 'Keeping the animals company', treat: 'Treating an animal', mend: 'Mending a fence' };
function staffCard(c, p) {
  const st = c.querySelector('[data-sstate]');
  if (st) st.textContent = p.job ? (p.state === 'work' ? JOB[p.job.type] : `On the way: ${JOB[p.job.type].toLowerCase()}`) : p.kind === 'guide' ? 'Showing visitors round' : 'On patrol';
  const d = c.querySelector('[data-sdone]'); if (d) d.textContent = `Jobs done: ${p.done}`;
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
