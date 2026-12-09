// The DOM around the canvas: HUD chips, the inspect and seed cards, the
// row card in the plan view, the pull meter, toasts and the week card.
import { CROPS, CROP_ORDER, WEEDS, P, BEDS, WATER, TRAY, SEED_IDS, VARIETIES, seedCrop, KIT, KIT_ORDER, WILD, WILD_ORDER, COMPOST, FAMILIES, STRUCT } from './data.js';
import { partOfMonth, clampWeek } from './weather.js';
import { stageName, heightOf, weeksToNext, stageIndex, conditionWord, sowAdvice, windowText, indexOfStage } from './crops.js';
import { couchNear, pullSpan, weedsNear, weedStageName, weedStageIndex, weedHeight } from './weeds.js';
import { bedAt, bedState, crowdOf, trayStage, trayReady, trayLeggy } from './plot.js';
import { toneColor } from './week.js';
import { coverAt, flowersInBloom, hogAwake, bedPests } from './pests.js';
import { buttCap, isRaised } from './build.js';
import { kitchen, structures, harvestRow, harvestAct, harvestPages, yearPageHtml } from './ui-kitchen.js';
import { basketTotal } from './kitchen.js';
import { harvestable } from './harvest.js';
import { diarySite } from './ui-site.js';
import { heapWords, heapRatio, manureRotted, bedHistory, tired } from './soil.js';

export const $ = (id) => document.getElementById(id);
const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const DAYS = ['M', 'T', 'W', 'T', 'F', 'S', 'S'];

// ---------- HUD ----------
export function updateHud(S, mode, tool) {
  $('date').textContent = `Sat · Week ${S.week} · ${partOfMonth(S.week)}`;
  const t = S.last ? S.last.days[6].t : 5, wet = S.last && S.last.days.slice(4).some((d) => d.rain);
  $('wx').textContent = `${Math.round(t)}°C · soil ${S.soilT.toFixed(1)}°C · ${wet ? 'wet' : 'dry'}`;
  $('wxIcon').className = t < 5 ? 'cold' : wet ? 'wet' : '';
  const v = S.visit, dp = v.day / v.dayMax, ep = v.energy / 100;
  $('dayFill').style.width = `${Math.round(dp * 100)}%`; $('dayFill').classList.toggle('low', dp < 0.15);
  $('enFill').style.width = `${Math.round(ep * 100)}%`; $('enFill').classList.toggle('low', ep < 0.15);
  $('coins').textContent = S.coins.toFixed(2);
  const bt = basketTotal(S); $('basketN').textContent = bt > 0 ? (bt < 10 ? bt.toFixed(1).replace(/\.0$/, '') : Math.round(bt)) : ''; $('kitchenBtn').classList.toggle('full', bt > 0);
  $('canChip').classList.toggle('show', mode === 'side' && tool === 'can');
  $('canL').textContent = `${Math.round(S.can)} L`;
  if (S.sandbox) $('date').textContent += ' · sandbox';
  $('buttL').textContent = `butt ${Math.round(S.butt * buttCap(S))} L`;
  $('viewPlan').classList.toggle('on', mode === 'plan'); $('viewSide').classList.toggle('on', mode === 'side');
  $('goHome').classList.toggle('nudge', v.day <= 0 || v.energy <= 0);
}

let toastT = 0;
export function toast(msg, bad = false, ms = 2600) {
  const el = $('toast'); el.textContent = msg; el.classList.toggle('bad', bad); el.classList.add('show');
  clearTimeout(toastT); toastT = setTimeout(() => el.classList.remove('show'), ms);
}

// ---------- cards ----------
export function showCard(title, sub, body) {
  const el = $('card');
  el.innerHTML = `<div class="hd"><div style="flex:1"><b>${esc(title)}</b>${sub ? `<small>${esc(sub)}</small>` : ''}</div><button class="x" type="button" aria-label="Close">✕</button></div><div class="bd">${body}</div>`;
  el.classList.add('show');
  el.querySelector('.x').addEventListener('click', closeCard);
}
export function closeCard() { $('card').classList.remove('show'); $('card').dataset.kind = ''; }
const kv = (rows) => `<div class="kv">${rows.map(([k, v, c]) => `<span><i style="--c:${c || '#d8c9a2'}"></i>${esc(k)}</span><em>${esc(v)}</em>`).join('')}</div>`;
const moistWord = (m) => (m < 0.15 ? 'parched' : m < 0.3 ? 'dry' : m < 0.82 ? 'moist' : 'waterlogged');
const level = (v) => (v < 0.35 ? 'poor' : v < 0.6 ? 'fair' : 'good');

// what is wrong with a plant, worst first: [tone, text]
function troubles(S, p) {
  const out = [], k = CROPS[p.crop];
  if (p.blight > 0 && !p.cut) out.push(['bad', p.haulmDead ? 'Blight killed the tops' : `Blight: ${Math.round(p.blight * 100)}% of the leaves`]);
  if (p.tuberRot) out.push(['bad', 'Tubers rotting from blight']);
  if (p.club) out.push(['bad', 'Clubroot: swollen roots']);
  if (p.fly > 0.1) out.push(['bad', 'Carrot fly tunnels in the root']);
  if (p.hit > 0.15) out.push([p.hit > 0.45 ? 'bad' : 'warn', k.family === 'Brassicas' && p.hit > 0.4 ? 'Stripped to the ribs' : 'Holes in the leaves']);
  if (p.cats) out.push(['warn', `${p.cats} caterpillar${p.cats > 1 ? 's' : ''} on it`]);
  if (p.aph > 0.05) out.push([p.aph > 0.4 ? 'bad' : 'warn', p.aph > 0.4 ? 'Thick with blackfly' : 'Blackfly on the tips']);
  if (p.mildew > 0.1) out.push(['warn', 'Powdery mildew']);
  if (p.sup === 0 && k.support) out.push(['warn', `No ${k.support === 'poles' ? 'pole' : 'sticks'}: it sprawls`]);
  return out;
}
export function plantCard(S, p, h = {}) {
  const k = CROPS[p.crop], cell = S.cells[p.y * 50 + Math.floor(p.x)], si = stageIndex(p);
  const airT = S.last ? S.last.days.reduce((a, d) => a + d.t, 0) / 7 : 6;
  const next = weeksToNext(p, si <= 1 ? S.soilT : airT);
  const nextName = k.stages[si + 1]?.name.toLowerCase();
  const sown = p.sown < 0 ? 'Ada sowed it in November' : `Week ${clampWeek(p.sown)} (${partOfMonth(p.sown)})${p.moved ? ', planted out' : ''}`;
  const cond = conditionWord(p);
  const rows = [
    ['Stage', stageName(p), p.bolt ? P.bad : P.good],
    ['Height', si >= 2 ? `${Math.round(heightOf(p))} cm` : 'below ground', k.col],
    ['Sown', sown],
    ['Next', next ? `${nextName} in ~${next} wk` : '—'],
    ['Soil', `${moistWord(cell.moist)} · ${level(cell.fert)}`, cell.moist < WATER.wiltAt ? P.warn : P.water],
  ];
  if (cond && si >= 2) rows.push(['Doing', cond, p.q > 0.55 ? P.good : p.q > 0.35 ? P.warn : P.bad]);
  const hr = harvestRow(S, p); if (hr) rows.push(hr);
  let tip = '';
  const crowd = crowdOf(S, p), weeds = weedsNear(S, p.x, p.y);
  if (si <= 1 && S.soilT < k.minSoil) tip = `<div class="tip">Soil ${S.soilT.toFixed(1)}°C: it waits for ${k.minSoil}°C to come up</div>`;
  else if (p.bolt) tip = `<div class="tip bad">${k.bolt.length ? 'It has bolted: running to seed. Pull it and sow again.' : 'Going over: clear it for the next crop.'}</div>`;
  else if (cell.moist < WATER.parched) tip = '<div class="tip bad">Parched and wilting: water it today</div>';
  else if (cell.moist < WATER.wiltAt && si >= 2) tip = '<div class="tip">Drooping: the soil is dry. Water the row.</div>';
  else if (crowd > 1 && si <= indexOfStage(p.crop, 'young')) tip = `<div class="tip">Crowded: thin to one every ${Math.round(k.spacing * 50)} cm. Pull the extras.</div>`;
  else if (weeds > 0.4) tip = '<div class="tip bad">Weeds are crowding it: hoe or pull them</div>';
  else if (p.shock) tip = '<div class="tip">Just moved: it sulks a week before it grows on</div>';
  else if (p.nip) tip = '<div class="tip">Frost nipped the top; it will shoot again</div>';
  else if (si >= 3) tip = `<p>${esc(k.rootNote)}</p>`;
  const tr = troubles(S, p);
  if (tr.length) rows.push(['Trouble', tr.map((t) => t[1]).join('; '), tr[0][0] === 'bad' ? P.bad : P.warn]);
  const cv = coverAt(S, bedAt(Math.floor(p.x), p.y)?.id, p.y);
  if (cv || p.collar || p.earthed || p.pinched) rows.push(['Guarded', [cv ? (cv.kind === 'net' ? 'netted' : 'under fleece') : '', p.collar ? 'slug collar' : '', p.earthed ? `earthed up${p.earthed > 1 ? ' twice' : ''}` : '', p.pinched ? 'tip pinched' : ''].filter(Boolean).join(', '), P.good]);
  // the jobs this plant could do with, as buttons
  const acts = [];
  const ha = harvestAct(S, p);
  if (ha?.act) acts.push(ha.act);
  if (p.cats) acts.push(['cats', 'Pick off caterpillars']);
  if ((p.crop === 'bean' || p.crop === 'runner') && !p.pinched && si >= indexOfStage(p.crop, 'flowering') && p.stage !== 'over') acts.push(['pinch', 'Pinch out the tip']);
  if (p.crop === 'potato' && si >= 2 && !p.cut && p.stage !== 'over' && (p.earthed || 0) < 2) acts.push(['earth', 'Earth up the row']);
  if (p.crop === 'potato' && si >= indexOfStage('potato', 'growing') && !p.cut) acts.push(['haulm', 'Cut the haulm']);
  if (!p.collar && si >= 2 && p.stage !== 'over' && ['lettuce', 'cabbage', 'kale', 'courgette', 'runner', 'bean', 'pea', 'beet'].includes(p.crop)) acts.push(['collar', `Slug collar (${S.kit.collars || 0})`]);
  if (p.sup === 0 && k.support) acts.push(['support', `Give it ${k.support === 'poles' ? 'a pole' : 'sticks'}`]);
  let tail = '';
  if (p.blight > 0 && !p.cut && p.crop === 'potato') tail = '<div class="tip bad">Cut the haulm now and the tubers stay sound</div>';
  if (ha?.tip) tip = `<div class="tip ok">${esc(ha.tip)}</div>`;
  if (!tip && p.var) tip = `<p>${esc(VARIETIES[p.var].note)}</p>`;
  const btns = acts.length ? `<div class="acts wrap">${acts.map(([id, t]) => `<button class="pill sm" type="button" data-pa="${id}">${esc(t)}</button>`).join('')}</div>` : '';
  showCard(`${k.name} · ${p.var ? VARIETIES[p.var].variety : k.variety}`, k.family, kv(rows) + tail + tip + btns);
  $('card').dataset.kind = 'plant';
  $('card').querySelectorAll('[data-pa]').forEach((b) => b.addEventListener('click', () => h.act?.(b.dataset.pa, p)));
}

export function weedCard(S, w) {
  const K = WEEDS[w.kind], cell = S.cells[w.y * 50 + Math.floor(w.x)];
  const rows = [
    ['Stage', weedStageName(w), w.stage === 'seeding' ? P.bad : P.couch],
    ['Height', w.top ? `${Math.round(weedHeight(w))} cm` : '—'],
  ];
  if (!K.annual) rows.push(['Root', `${Math.round(w.root || K.root)} cm${w.kind === 'bindweed' ? `, vigour ${Math.round(w.vigor * 100)}%` : ''}`, P.root]);
  rows.push(['Soil here', cell.loose > 0 ? 'loosened' : 'firm', cell.loose > 0 ? P.good : P.warn]);
  const warn = w.stage === 'seeding' ? (K.pops ? 'Ripe pods: pulling it now flings seed' : 'Seeding now: get it out before it spreads more') : w.stage === 'flowering' ? 'In flower: it seeds soon' : '';
  showCard(K.name, K.kind, kv(rows) + (warn ? `<div class="tip bad">${esc(warn)}</div>` : '') + `<div class="tip">${esc(K.tip)}</div>`);
  $('card').dataset.kind = 'weed';
}

export function couchCard(S, kk, sx) {
  const W = WEEDS.couch, sp = pullSpan(S, kk, sx ?? (kk.x0 + kk.x1) / 2);
  const rows = [
    ['Root run', `${Math.round((kk.x1 - kk.x0) * 50)} cm`, P.root],
    ['Depth', `${Math.round(kk.depth)} cm`],
    ['Shoots', kk.shoots.length ? `${kk.shoots.length}` : 'none yet', P.couch],
    ['Soil here', sp.loose ? 'loosened: it will come out whole' : 'firm: it will snap', sp.loose ? P.good : P.bad],
  ];
  const tip = kk.snapped ? `<div class="tip bad">Snapped root: shoots again in ${kk.snapped} wk</div>` : `<div class="tip">${W.tip}</div>`;
  showCard(W.name, W.kind, kv(rows) + tip);
  $('card').dataset.kind = 'couch';
}

export function soilCard(S, x, y) {
  const cell = S.cells[y * 50 + x], b = bedAt(x, y);
  if (!b) { showCard(cell.kind === 'grass' ? 'Grass path' : cell.kind[0].toUpperCase() + cell.kind.slice(1), 'Not for digging', '<p>Keep the paths mown and the edges cut: the committee notices.</p>'); return; }
  const state = { turf: 'Turf: dig it over first', rough: 'Rough: fork it again', dug: cell.loose > 0 ? 'Dug and loose' : 'Dug' }[cell.state];
  const rows = [
    ['Ground', state, cell.state === 'dug' ? P.good : P.warn],
    ['Moisture', moistWord(cell.moist), P.water],
    ['Fertility', level(cell.fert), P.good],
    ['Crumb', level(cell.struct), P.soil],
    ['Soil temp', `${S.soilT.toFixed(1)}°C`, P.accent],
  ];
  if (cell.club > 0.05) rows.push(['Clubroot', cell.club > 0.3 ? 'spores thick in it' : 'a few spores', P.bad]);
  if (cell.lime > 0) rows.push(['Limed', `${Math.ceil(cell.lime / 52)} yr left`, P.good]);
  if (cell.fresh > 0) rows.push(['Manure', 'fresh: forks carrots', P.warn]);
  const hist = bedHistory(S, b.id).filter((e) => e.year < S.year).slice(0, 2);
  if (hist.length) rows.push(['Grew here', hist.map((e) => `${e.family} (${e.year === 0 ? 'before you' : e.year === S.year - 1 ? 'last year' : `year ${e.year}`})`).join(', ')]);
  const bad = cell.moist > 0.85 ? '<div class="tip bad">Too wet to dig well: it spoils the crumb</div>' : cell.club > 0.2 ? '<div class="tip bad">Keep brassicas out of this bed, or lime it</div>' : '';
  showCard(`Bed ${b.id} · row ${y - b.y0 + 1}`, `${Math.round((x - b.x0) * 50)}–${Math.round((x - b.x0 + 1) * 50)} cm along`, kv(rows) + bad);
  $('card').dataset.kind = 'soil';
}

// the sow tool's card: pick a seed from the tin, see if now is a good time
const seedName = (id) => (VARIETIES[id] ? `${CROPS[seedCrop(id)].name} ${VARIETIES[id].variety}` : CROPS[id].name);
export function seedCard(S, id, h, bed) {
  const crop = seedCrop(id), k = CROPS[crop], adv = sowAdvice(crop, S.week, S.soilT, false);
  const have = SEED_IDS.filter((c) => (S.inv[c] || 0) > 0 || c === id);
  const chips = have.map((c) => `<button type="button" class="seedChip${c === id ? ' on' : ''}" data-crop="${c}"><i style="--c:${CROPS[seedCrop(c)].col}"></i>${esc(seedName(c))}</button>`).join('');
  const rows = [
    ['Sow', windowText(k.sow), toneColor(adv.tone)],
    ['Soil temp', `${S.soilT.toFixed(1)}°C, needs ${k.minSoil}°C`, S.soilT >= k.minSoil ? P.good : P.warn],
    ['Comes up', k.up],
    ['Crop', k.crop],
    ['Family', k.cover ? 'covers the soil' : bed && tired(S, bed.id, k.family) ? `${k.family}: here last year!` : `${k.family}: rotate`, bed && tired(S, bed.id, k.family) ? P.bad : undefined],
    ['Seeds left', `${S.inv[id] || 0}`, k.col],
  ];
  if (k.support) { const need = k.support === 'poles' ? 'poles' : 'sticks'; rows.push([k.support === 'poles' ? 'Poles' : 'Pea sticks', `${S.kit[need] || 0} in the shed`, (S.kit[need] || 0) > 0 ? P.good : P.bad]); }
  let body = `<div class="seeds">${chips}</div>` + kv(rows) + `<div class="tip ${adv.tone === 'good' ? 'ok' : adv.tone === 'bad' ? 'bad' : ''}">${esc(adv.text)}</div>`;
  body += `<p class="note">${esc(VARIETIES[id] ? VARIETIES[id].note : k.sowNote)}</p>`;
  if (k.tray) {
    const ta = sowAdvice(crop, S.week, S.soilT, true);
    body += `<div class="acts"><button class="pill" type="button" id="trayBtn">Sow a tray in the shed</button></div><p class="note">${esc(ta.text)} (shed: ${windowText(k.tray)})</p>`;
  }
  showCard(`${k.name} · ${VARIETIES[id] ? VARIETIES[id].variety : k.variety}`, `Drag along a dug row for a ${k.depth} cm drill, then again to sow`, body);
  $('card').dataset.kind = 'seed';
  $('card').querySelectorAll('.seedChip').forEach((b) => b.addEventListener('click', () => h.pick(b.dataset.crop)));
  $('trayBtn')?.addEventListener('click', () => h.tray(crop));
  void CROP_ORDER;
}

// ---------- the side panel: the seed tin and the diary ----------
export function openPanel(S, tab, h) {
  const el = $('panel');
  const t = (id, name) => `<button type="button" role="tab" data-tab="${id}" class="${tab === id ? 'on' : ''}">${name}</button>`;
  const tabs = `<div class="tabs" role="tablist">${t('seeds', 'Seeds')}${t('kitchen', 'Kitchen')}${t('shed', 'Shed')}${t('diary', 'Diary')}<button class="x" type="button" aria-label="Close">✕</button></div>`;
  el.innerHTML = tabs + `<div class="bd">${tab === 'seeds' ? seedTin(S) : tab === 'kitchen' ? kitchen(S) : tab === 'shed' ? shed(S) : diary(S)}</div>`;
  el.classList.add('show'); el.dataset.tab = tab;
  el.querySelector('.x').addEventListener('click', closePanel);
  el.querySelectorAll('[data-tab]').forEach((b) => b.addEventListener('click', () => openPanel(S, b.dataset.tab, h)));
  el.querySelectorAll('[data-buy]').forEach((b) => b.addEventListener('click', () => { h.buy(b.dataset.buy); openPanel(S, 'seeds', h); }));
  el.querySelectorAll('[data-sow]').forEach((b) => b.addEventListener('click', () => h.sow(b.dataset.sow)));
  el.querySelectorAll('[data-out]').forEach((b) => b.addEventListener('click', () => h.plantOut(+b.dataset.out)));
  el.querySelectorAll('[data-kit]').forEach((b) => b.addEventListener('click', () => { h.kit(b.dataset.kit); openPanel(S, 'shed', h); }));
  el.querySelectorAll('[data-heap]').forEach((b) => b.addEventListener('click', () => { h.heap(b.dataset.heap); openPanel(S, 'shed', h); }));
  el.querySelectorAll('[data-wild]').forEach((b) => b.addEventListener('click', () => h.wild(b.dataset.wild)));
  const k = (sel, fn) => el.querySelectorAll(sel).forEach((b) => b.addEventListener('click', () => { fn(b); openPanel(S, tab, h); })) ;
  k('[data-put]', (b) => h.kitchen('put', b.dataset.put)); k('[data-back]', (b) => h.kitchen('back', b.dataset.back));
  k('[data-store]', (b) => h.kitchen('store', b.dataset.store)); k('[data-sort]', () => h.kitchen('sort'));
  k('[data-build]', (b) => h.build(b.dataset.build));
}
export function closePanel() { $('panel').classList.remove('show'); }
function seedTin(S) {
  let html = `<p class="note">£${S.coins.toFixed(2)} to spend · ${S.mulch} barrow${S.mulch === 1 ? '' : 's'} of mulch</p>`;
  if (S.trays.length) {
    html += '<h4>In the shed</h4>';
    for (const t of S.trays) {
      const k = CROPS[t.crop], ready = trayReady(t), leggy = trayLeggy(t), st = k.stages[trayStage(t)].name.toLowerCase();
      html += `<div class="tin"><i style="--c:${k.col}"></i><span><b>${esc(k.name)}</b> tray · ${t.n} plants<small>${leggy ? 'Leggy: plant them out now' : ready ? 'Ready to plant out' : `${esc(st)}: not ready yet`}</small></span>${ready ? `<button class="pill go sm" type="button" data-out="${t.id}">Plant out</button>` : ''}</div>`;
    }
  }
  html += '<h4>Packets</h4>';
  for (const c of SEED_IDS) {
    if (VARIETIES[c]?.saved && !(S.inv[c] > 0)) continue;
    const crop = seedCrop(c), k = CROPS[crop], V_ = VARIETIES[c], price = V_ ? V_.price : k.price, adv = sowAdvice(crop, S.week, S.soilT, false), n = S.inv[c] || 0;
    const tone = adv.tone === 'good' ? 'Sow now' : adv.text.startsWith('Late') ? 'Late' : adv.text.startsWith('Frost') ? 'After frost' : 'Not yet';
    html += `<div class="tin"><i style="--c:${k.col}"></i><span><b>${esc(seedName(c))}</b> · ${n}<small>${V_ ? `<em class="t good">${V_.saved ? 'Your own seed' : V_.resist === 'blight' ? 'Blight-resistant' : 'Resists carrot fly'}</em> ` : ''}<em class="t ${adv.tone}">${tone}</em> ${windowText(k.sow)}${k.tray && !V_ ? ` · tray ${windowText(k.tray)}` : ''}</small></span>`
      + (n > 0 ? `<button class="pill sm" type="button" data-sow="${c}">Sow</button>` : '')
      + (V_?.saved ? '' : `<button class="pill sm" type="button" data-buy="${c}" ${S.coins < price ? 'disabled' : ''}>£${price.toFixed(2)}</button>`) + '</div>';
  }
  return html;
}
// ---------- the shed: kit, the compost bays, the manure heap, the wild corners ----------
function shed(S) {
  const inUse = { net: S.covers.filter((c) => c.kind === 'net').length, fleece: S.covers.filter((c) => c.kind === 'fleece').length, collars: S.plants.filter((p) => p.collar).length, traps: S.traps.length, poles: S.plants.filter((p) => p.crop === 'runner' && p.sup !== 0 && stageIndex(p) >= 0).length, sticks: S.plants.filter((p) => p.crop === 'pea' && p.sup !== 0).length };
  let html = `<p class="note">£${S.coins.toFixed(2)} to spend · fork, trowel, hoe, rake and can on the hooks</p>`;
  // the compost bays
  const hp = S.heap, ratio = heapRatio(hp.g, hp.b), filling = hp.g + hp.b;
  html += '<h4>Compost bays</h4>';
  html += `<div class="tin"><i style="--c:#7d8a42"></i><span><b>Bay 1</b> · filling<small>${filling < 0.05 ? 'Empty: weeds and thinnings go in here' : `${filling.toFixed(1)} barrows: ${Math.round(ratio * 100)}% greens${ratio > COMPOST.bestRatio[1] ? ', add browns' : ratio < COMPOST.bestRatio[0] ? ', add greens' : ', a good mix'}`}</small></span><button class="pill sm" type="button" data-heap="straw" ${(S.kit.straw || 0) < 1 ? 'disabled' : ''}>Straw (${S.kit.straw || 0})</button></div>`;
  html += `<div class="tin"><i style="--c:#6a4a2a"></i><span><b>Bay 2</b> · rotting<small>${esc(heapWords(hp))}</small></span><button class="pill sm" type="button" data-heap="turn" ${hp.vol > 0.1 ? (hp.turned < 2 ? 'disabled' : '') : filling < COMPOST.minTurn ? 'disabled' : ''}>${hp.vol > 0.1 ? 'Turn it' : 'Fork bay 1 in'}</button></div>`;
  html += `<div class="tin"><i style="--c:#4a3020"></i><span><b>Bay 3</b> · ready<small>${S.mulch} barrow${S.mulch === 1 ? '' : 's'} of compost: mulch a row from the plan view</small></span></div>`;
  const wk = clampWeek(S.week);
  if (wk >= COMPOST.leaves[0] && wk <= COMPOST.leaves[1]) html += `<div class="acts"><button class="pill sm" type="button" data-heap="leaves" ${S.visit.leaves ? 'disabled' : ''}>Rake up autumn leaves (browns)</button></div>`;
  if (S.manure.n) html += `<div class="tin"><i style="--c:#7a5a2a"></i><span><b>Manure heap</b> · ${S.manure.n} barrow${S.manure.n === 1 ? '' : 's'}<small>${manureRotted(S) ? 'Well rotted: dig it into an empty row' : `Fresh: ${COMPOST.manureAge - S.manure.age} more weeks to rot`}</small></span></div>`;
  // kit
  html += '<h4>Kit</h4>';
  for (const id of KIT_ORDER) {
    const k = KIT[id], n = id === 'manure' ? null : S.kit[id] || 0, used = inUse[id];
    html += `<div class="tin"><i style="--c:${{ net: '#4f7a5a', fleece: '#efe0bd', collars: '#c9a46a', traps: '#c98a2a', poles: '#c9a46a', sticks: '#7a4f2a', lime: '#f3f0e6', straw: '#e8c86a', manure: '#7a5a2a' }[id]}"></i><span><b>${esc(k.name)}</b>${n != null ? ` · ${n}${used ? ` (+${used} in use)` : ''}` : ''}<small>${esc(k.note)}</small></span><button class="pill sm" type="button" data-kit="${id}" ${S.coins < k.price ? 'disabled' : ''}>${k.pack > 1 ? `${k.pack} · ` : ''}£${k.price.toFixed(2)}</button></div>`;
  }
  html += structures(S);
  // wild corners
  html += '<h4>Wild corners</h4>';
  for (const id of WILD_ORDER) html += `<div class="tin"><i style="--c:${id === 'pond' ? '#5f9ab0' : id === 'logs' ? '#a8743f' : '#f0a030'}"></i><span><b>${WILD[id].name}</b>${S.wild[id] ? ` · ${wildStatus(S, id)}` : ''}<small>${esc(WILD[id].note)}</small></span>${S.wild[id] ? '' : `<button class="pill sm" type="button" data-wild="${id}">Make one</button>`}</div>`;
  void FAMILIES;
  return html;
}
export function wildStatus(S, id) {
  if (id === 'pond') return S.wild.frogs ? `${S.wild.frogs} frog${S.wild.frogs > 1 ? 's' : ''} living in it` : 'waiting for frogs (they come in spring)';
  if (id === 'logs') return S.wild.hog ? (hogAwake(S) ? 'a hedgehog lives here' : 'the hedgehog is hibernating') : 'waiting for a hedgehog';
  return flowersInBloom(S) ? 'in bloom: hoverflies and ladybirds' : 'growing; blooms from June';
}
function diary(S) {
  if (!S.log.length) return diarySite(S) + '<p class="note">Nothing written yet. Go home at the end of a visit and the week goes in here.</p>';
  return diarySite(S) + harvestPages(S) + S.log.slice().reverse().map((e) => {
    const sp = e.spell === 'dry' ? ' · dry spell' : e.spell === 'wet' ? ' · wet spell' : '';
    const lines = e.lines.length ? e.lines.map((l) => `<li>${esc(l)}</li>`).join('') : '<li>A quiet week</li>';
    return `<div class="entry"><b>Week ${e.week} · ${esc(partOfMonth(e.week))}${e.year > 1 ? ` · year ${e.year}` : ''}</b><small>${e.t}°C · ${Math.round(e.rain)} mm rain${sp}</small><ul>${lines}</ul></div>`;
  }).join('');
}

// ---------- the row card (plan view) ----------
export function rowCard(S, sel, h) {
  const el = $('rowCard');
  if (!sel) { el.classList.remove('show'); return; }
  const b = sel.bed, row = sel.y - b.y0 + 1, st = bedState(S, b);
  const plants = S.plants.filter((p) => p.y === sel.y && p.x >= b.x0 && p.x < b.x1 + 1);
  const couch = S.couch.filter((k) => k.y === sel.y && k.x1 > b.x0 && k.x0 < b.x1 + 1);
  const weeds = S.weeds.filter((w) => w.y === sel.y && w.top && w.x >= b.x0 && w.x < b.x1 + 1);
  const cells = []; for (let x = b.x0; x <= b.x1; x++) cells.push(S.cells[sel.y * 50 + x]);
  const dug = cells.filter((c) => c.state === 'dug').length / cells.length, moist = cells.reduce((a, c) => a + c.moist, 0) / cells.length;
  const kinds = [...new Set(plants.map((p) => p.crop))];
  let what = plants.length ? kinds.map((c) => { const n = plants.filter((p) => p.crop === c); return `${n.length} ${CROPS[c].name.toLowerCase()} · ${stageName(n[0]).toLowerCase()}`; }).join(', ') : dug >= 0.99 ? 'Dug, ready to sow' : dug > 0 ? 'Part dug' : 'Uncleared turf';
  const bits = [];
  if (couch.length) bits.push(`couch in ${couch.length} place${couch.length > 1 ? 's' : ''}`);
  if (weeds.length) bits.push(`${weeds.length} weed${weeds.length > 1 ? 's' : ''}`);
  if (dug > 0) bits.push(moistWord(moist));
  if (cells.some((c) => c.mulch > 0)) bits.push('mulched');
  const cv = coverAt(S, b.id, sel.y);
  if (cv) bits.push(cv.kind === 'net' ? 'netted' : 'under fleece');
  const bp = bedPests(S, b);
  if (bp.out >= 3) bits.push(`${bp.out} slugs out`);
  const hist = bedHistory(S, b.id).filter((e) => e.year < S.year).slice(0, 2);
  const rot = hist.length ? `<p class="rot">Grew here: ${hist.map((e) => `${esc(e.family)} (${e.year === 0 ? 'before you' : e.year === S.year - 1 ? 'last year' : `year ${e.year}`})`).join(', ')}</p>` : '';
  const worked = dug > 0, potatoes = plants.some((p) => p.crop === 'potato' && stageIndex(p) >= 2 && !p.cut && p.stage !== 'over' && (p.earthed || 0) < 2);
  const empty = !plants.some((p) => !CROPS[p.crop].cover);
  const pickable = plants.some((p) => { const hv = harvestable(S, p); return hv.ok && (hv.how === 'pick' || hv.how === 'cut') && !hv.young; });
  const lift = !pickable && plants.some((p) => { const hv = harvestable(S, p); return hv.ok && (hv.how === 'pull' || hv.how === 'fork'); });
  if (isRaised(S, b.id)) bits.push('raised bed');
  el.innerHTML = `<div class="bd"><h3>Bed ${b.id} · row ${row}</h3><p>${esc(what)}${bits.length ? ` · ${esc(bits.join(' · '))}` : ''}</p>${rot}${lift ? '<p class="rot">Ready to lift: use the Harvest tool in Side view.</p>' : ''}<div class="acts">`
    + (pickable ? '<button class="pill sm go" type="button" data-q="pick">Pick row</button>' : '')
    + (worked ? `<button class="pill sm" type="button" data-q="water">Water</button><button class="pill sm" type="button" data-q="hoe">Hoe</button><button class="pill sm" type="button" data-q="mulch" ${S.mulch < 1 ? 'disabled' : ''}>Mulch</button>` : '')
    + (potatoes ? '<button class="pill sm" type="button" data-q="earth">Earth up</button>' : '')
    + (worked && empty && S.manure.n > 0 ? '<button class="pill sm" type="button" data-q="manure">Manure</button>' : '')
    + (worked && (S.kit.lime || 0) > 0 ? '<button class="pill sm" type="button" data-q="lime">Lime</button>' : '')
    + (cv ? '<button class="pill sm" type="button" data-q="uncover">Uncover</button>' : worked ? `<button class="pill sm" type="button" data-q="net" ${(S.kit.net || 0) < 1 ? 'disabled' : ''}>Net</button><button class="pill sm" type="button" data-q="fleece" ${(S.kit.fleece || 0) < 1 ? 'disabled' : ''}>Fleece</button>` : '')
    + (!isRaised(S, b.id) && dug >= 0.99 && empty ? `<button class="pill sm" type="button" data-q="raise" ${S.coins < STRUCT.raised.price ? 'disabled' : ''}>Raise bed £${STRUCT.raised.price}</button>` : '')
    + `<button class="pill go" type="button" id="toSide">Side view ▸</button></div></div>`;
  el.classList.add('show');
  $('toSide').addEventListener('click', h.side);
  el.querySelectorAll('[data-q]').forEach((q) => q.addEventListener('click', () => h.quick(q.dataset.q)));
  void st;
}

// ---------- the kit tool's card: choose what to put out ----------
const KIT_TOOL = [
  ['net', 'Netting', 'Drag along a row to unroll a net over hoops. Drag along it again to take it off.'],
  ['fleece', 'Fleece', 'Drag along a row to lay fleece over it. Drag again to lift it.'],
  ['collars', 'Slug collar', 'Tap a plant to put a wool collar round its stem.'],
  ['traps', 'Beer trap', 'Tap the soil to sink a pot of beer. Tap a trap to top it up.'],
];
export function kitCard(S, pick, h) {
  const chips = KIT_TOOL.map(([id, name]) => `<button type="button" class="seedChip${id === pick ? ' on' : ''}" data-k="${id}"><i style="--c:${{ net: '#4f7a5a', fleece: '#efe0bd', collars: '#c9a46a', traps: '#c98a2a' }[id]}"></i>${name} · ${S.kit[id] || 0}</button>`).join('');
  const t = KIT_TOOL.find((k) => k[0] === pick);
  const none = (S.kit[pick] || 0) < 1;
  showCard('Protect', 'Kit from the shed', `<div class="seeds">${chips}</div><p>${esc(t[2])}</p><p class="note">${esc(KIT[pick].note)}</p>` + (none ? `<div class="tip bad">None left in the shed: buy more in the Shed tab</div><div class="acts"><button class="pill sm" type="button" id="kitBuy" ${S.coins < KIT[pick].price ? 'disabled' : ''}>Buy ${KIT[pick].pack > 1 ? `${KIT[pick].pack} ` : ''}for £${KIT[pick].price.toFixed(2)}</button></div>` : ''));
  $('card').dataset.kind = 'kit';
  $('card').querySelectorAll('[data-k]').forEach((b) => b.addEventListener('click', () => h.pick(b.dataset.k)));
  $('kitBuy')?.addEventListener('click', () => h.buy(pick));
}
export function compostCard(S, h) {
  const hp = S.heap, filling = hp.g + hp.b, ratio = heapRatio(hp.g, hp.b);
  const rows = [
    ['Bay 1', filling < 0.05 ? 'empty' : `${filling.toFixed(1)} barrows, ${Math.round(ratio * 100)}% greens`, '#7d8a42'],
    ['Bay 2', heapWords(hp), '#6a4a2a'],
    ['Bay 3', `${S.mulch} barrow${S.mulch === 1 ? '' : 's'} ready`, '#4a3020'],
  ];
  if (S.manure.n) rows.push(['Manure', `${S.manure.n} barrows, ${manureRotted(S) ? 'rotted' : 'fresh'}`, '#7a5a2a']);
  const wk = clampWeek(S.week), leaves = wk >= COMPOST.leaves[0] && wk <= COMPOST.leaves[1];
  const tip = ratio > COMPOST.bestRatio[1] && filling > 0.5 ? '<div class="tip">Too many greens: it will go slimy. Add straw or leaves.</div>' : ratio < COMPOST.bestRatio[0] && filling > 0.5 ? '<div class="tip">Too many browns: it sits dry. Weeds and thinnings will help.</div>' : '<p class="note">Weeds without seed, thinnings and spent crops go in bay 1. Fork it into bay 2 to rot; turn it for speed.</p>';
  const acts = `<div class="acts wrap"><button class="pill sm" type="button" data-heap="turn" ${hp.vol > 0.1 ? (hp.turned < 2 ? 'disabled' : '') : filling < COMPOST.minTurn ? 'disabled' : ''}>${hp.vol > 0.1 ? 'Turn bay 2' : 'Fork bay 1 into bay 2'}</button><button class="pill sm" type="button" data-heap="straw" ${(S.kit.straw || 0) < 1 ? 'disabled' : ''}>Add straw (${S.kit.straw || 0})</button>${leaves ? `<button class="pill sm" type="button" data-heap="leaves" ${S.visit.leaves ? 'disabled' : ''}>Rake leaves</button>` : ''}</div>`;
  showCard('Compost bays', 'Greens and browns, months to rot', kv(rows) + tip + acts);
  $('card').dataset.kind = 'compost';
  $('card').querySelectorAll('[data-heap]').forEach((b) => b.addEventListener('click', () => { h.heap(b.dataset.heap); compostCard(S, h); }));
}
export function wildCard(S, id, h) {
  const w = WILD[id], built = S.wild[id];
  const rows = built ? [['Made', `week ${built.week}${built.year !== S.year ? `, year ${built.year}` : ''}`], ['Now', wildStatus(S, id), P.good]] : [['Cost', w.price ? `£${w.price}` : 'free: old wood from the shed'], ['Work', `${w.day} min, ${w.energy} energy`]];
  const acts = built ? '' : `<div class="acts"><button class="pill go sm" type="button" id="wildGo" ${S.coins < w.price ? 'disabled' : ''}>${id === 'pond' ? 'Dig the pond' : id === 'logs' ? 'Stack the logs' : 'Sow the strip'}</button></div>`;
  showCard(w.name, built ? 'A wild corner' : 'A corner you could leave wild', kv(rows) + `<p>${esc(w.note)}</p>` + acts);
  $('card').dataset.kind = 'wild';
  $('wildGo')?.addEventListener('click', () => h.build(id));
}

// ---------- the pull meter ----------
export function meter(show, prog = 0, tension = 0) {
  const el = $('meter');
  el.classList.toggle('show', show);
  if (!show) return;
  el.querySelector('.mtrack i').style.width = `${Math.round(prog * 100)}%`;
  $('mNeedle').style.left = `${Math.min(100, tension * 80)}%`;
  $('mPct').textContent = `${Math.round(prog * 100)}%`;
  $('mPct').style.color = tension > 0.8 ? P.bad : P.good;
}

// ---------- the week card ----------
function dayIcon(d) {
  const k = document.createElement('canvas'), s = 2; k.width = 26 * s; k.height = 22 * s;
  const c = k.getContext('2d'); c.scale(s, s); c.lineWidth = 1.6; c.strokeStyle = P.ink; c.lineJoin = 'round';
  const cloud = (x, y) => { c.beginPath(); c.ellipse(x, y, 9, 5.5, 0, 0, Math.PI * 2); c.fillStyle = '#fff'; c.fill(); c.stroke(); };
  if (d.sym === 'sun') { c.beginPath(); c.arc(13, 11, 7, 0, Math.PI * 2); c.fillStyle = '#f6c64a'; c.fill(); c.stroke(); }
  else if (d.sym === 'cloud') { c.beginPath(); c.arc(9, 9, 5, 0, Math.PI * 2); c.fillStyle = '#f6c64a'; c.fill(); c.stroke(); cloud(15, 13); }
  else if (d.sym === 'rain') { cloud(13, 8); c.strokeStyle = P.water; c.lineWidth = 1.8; for (let i = 0; i < 3; i++) { c.beginPath(); c.moveTo(8 + i * 5, 15); c.lineTo(6 + i * 5, 20); c.stroke(); } }
  else { c.strokeStyle = P.water; c.lineWidth = 2; for (let i = 0; i < 3; i++) { const a = (i * Math.PI) / 3; c.beginPath(); c.moveTo(13 - Math.cos(a) * 8, 11 - Math.sin(a) * 8); c.lineTo(13 + Math.cos(a) * 8, 11 + Math.sin(a) * 8); c.stroke(); } }
  return k;
}
export function showWeek(r, onGo) {
  $('toast').classList.remove('show');
  $('wkWeeks').textContent = `Week ${r.from} → ${r.to}`;
  const days = $('wkDays'); days.innerHTML = '';
  r.days.forEach((d, i) => {
    const el = document.createElement('div'); el.className = `day${d.sym === 'frost' ? ' frost' : ''}`;
    el.innerHTML = `<span>${DAYS[i]}</span>`; el.appendChild(dayIcon(d));
    const t = document.createElement('span'); t.textContent = `${Math.round(d.t)}°`; el.appendChild(t);
    days.appendChild(el);
  });
  const lines = r.lines.length ? r.lines : [{ tone: 'info', who: 'A quiet week', what: 'nothing much changed' }];
  $('wkLines').innerHTML = lines.map((l) => `<div class="ln"><i class="${l.tone}" style="--c:${toneColor(l.tone)}"></i><b>${esc(l.who)}</b><span>${esc(l.what)}</span></div>`).join('');
  const c = r.committee, wk = c.weeks === 0 ? 'this week' : `in ${c.weeks} week${c.weeks > 1 ? 's' : ''}`;
  $('wkCommittee').innerHTML = c.head ? `${esc(c.head)}<small>${esc(c.sub)}</small>` : `Committee walk-round ${wk}<small>${c.beds >= c.need ? `${c.beds} of ${c.of} beds worked: Gwen will nod` : `${c.beds} of ${c.of} beds worked: year one asks for ${c.need}`}</small>`;
  $('wkCommittee').className = c.tone || '';
  $('week').classList.add('show');
  $('wkGo').onclick = () => { $('week').classList.remove('show'); onGo(); };
}
export function showYear(pg, onGo) {
  $('yrBody').innerHTML = yearPageHtml(pg, true);
  $('yrTitle').textContent = `Year ${pg.year} in the harvest diary`;
  $('year').classList.add('show');
  $('yrGo').onclick = () => { $('year').classList.remove('show'); onGo(); };
}
export const bedsList = BEDS;
