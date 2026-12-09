// The harvest's DOM: the Kitchen tab (basket, larder, store, swap table),
// the Shed's structures, a plant's harvest line and button, the harvest
// diary pages and the year-end card.
import { PRODUCE, STORE_HOW, HOUSE, SWAP, STRUCT, STRUCT_ORDER, CROPS, HARVEST, VARIETIES, SAVED_ID } from './data.js';
import { pantry, basketTotal, storeUsed, storeCap, cropName } from './kitchen.js';
import { harvestable } from './harvest.js';

const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const r1 = (v) => (Math.round(v * 10) / 10).toString();
// "2 bags", "1.4 kg", "3 courgettes"
export function amount(p, n) {
  const K = PRODUCE[p], u = K.unit;
  if (u === 'kg') return `${r1(n)} kg`;
  const k = Math.round(n * 10) / 10, one = Math.abs(k - 1) < 0.05;
  return `${r1(k)} ${one ? u : u === 'bunch' ? 'bunches' : `${u}s`}`;
}
export const produceName = (p) => PRODUCE[p].name;
// "2 bags of broad beans", "3 courgettes"
export const qty = (p, n) => (['courgette', 'marrow'].includes(p) ? amount(p, n) : `${amount(p, n)} of ${PRODUCE[p].name.toLowerCase()}`);

// ---------- a plant's harvest line, and its button ----------
const WHY = { early: 'Not ready yet', picked: 'Picked today: more next week', over: 'Gone over', seedling: 'Gone over: leave it two weeks to set seed', crop: '' };
export function harvestRow(S, p) {
  const h = harvestable(S, p), H = HARVEST[p.crop];
  if (!H) return null;
  if (!h.ok) {
    if (h.why === 'early' && H.young) return null;
    return h.why === 'early' ? null : ['Harvest', WHY[h.why] || '', h.why === 'over' ? '#d0573a' : '#d8c9a2'];
  }
  if (h.how === 'seed') return ['Harvest', `Seed ripe: about ${h.n} to save`, '#5d8a3c'];
  const what = h.young ? (H.young === 'pods' ? 'Young pods: tender now' : 'Young: small but sweet') : h.over ? 'Past its best: pick it anyway' : 'Ready';
  return ['Harvest', `${what}${p.picks ? ` · picked ${p.picks}×` : ''}${p.marrow ? ' · a marrow!' : ''}`, h.over ? '#c98a2a' : '#5d8a3c'];
}
// [id, label] for the plant card, or a tip when it needs the Harvest tool's hands
export function harvestAct(S, p) {
  const h = harvestable(S, p);
  if (!h.ok) return null;
  if (h.how === 'seed') return { act: ['seed', `Save the seed (~${h.n})`] };
  if (h.how === 'pick') return { act: ['harvest', p.crop === 'courgette' ? 'Pick it' : p.crop === 'kale' ? 'Pick leaves' : h.young ? 'Pick young' : 'Pick'] };
  if (h.how === 'cut') return { act: ['harvest', h.young ? 'Cut it young' : 'Cut it'] };
  if (h.how === 'pull') return { tip: `Ready to lift: with the Harvest tool, hold it and pull up${HARVEST[p.crop].snaps ? ' slowly. A long root snaps in firm soil: fork alongside first' : ''}.` };
  return { tip: 'Ready to lift: with the Harvest tool, push the fork in a hand\'s width from the plant, then lever up. Too close spears them; too far leaves some in.' };
}

// ---------- the Kitchen tab ----------
export function kitchen(S) {
  const rows = pantry(S);
  let html = `<p class="note">The household wants ${HOUSE.want} meals a week from the plot, no more than ${HOUSE.same} of one thing. Going home takes the basket to the kitchen.</p>`;
  const bt = basketTotal(S);
  if (S.basket.length) html += `<h4>Today's basket</h4><p class="note">${S.basket.map((l) => esc(qty(l.p, l.n))).join(', ')}</p>`;
  else html += '<h4>Today\'s basket</h4><p class="note">Empty. Pick with the Harvest tool, or Pick from a row card.</p>';
  if (rows.length) {
    html += '<h4>Kitchen and gate</h4>';
    for (const r of rows) {
      const K = PRODUCE[r.p], home = r.basket + r.larder, bits = [];
      if (r.basket) bits.push(`${amount(r.p, r.basket)} picked today`);
      if (r.larder) bits.push(`${amount(r.p, r.larder)} in the kitchen`);
      if (r.store) bits.push(`${amount(r.p, r.store)} stored`);
      if (r.table) bits.push(`${amount(r.p, r.table)} on the swap table`);
      const keep = K.store ? `Keeps ${K.keeps} wk ${STORE_HOW[K.store]}${K.cure ? `, after ${K.cure} wk curing` : ''}` : `Eat within ${K.fresh} wk`;
      html += `<div class="tin"><i style="--c:${K.col}"></i><span><b>${esc(K.name)}</b><small>${esc(bits.join(' · '))}</small><small>${esc(keep)} · £${K.price.toFixed(2)} a ${esc(K.unit)} at the gate</small></span><span class="btns">`
        + (Math.floor(home - r.rot + 1e-6) >= 1 ? `<button class="pill sm" type="button" data-put="${r.p}">To gate</button>` : '')
        + (r.table ? `<button class="pill sm" type="button" data-back="${r.p}">Take back</button>` : '')
        + (r.keep >= 0.1 ? `<button class="pill sm" type="button" data-store="${r.p}" ${storeUsed(S) >= storeCap(S) - 0.4 ? 'disabled' : ''}>Store</button>` : '')
        + '</span></div>';
    }
  }
  const used = storeUsed(S), cap = storeCap(S), rot = S.store.reduce((a, l) => a + (l.rot || 0), 0);
  html += `<h4>The store · ${r1(used)} of ${cap}</h4>`;
  if (!S.store.length) html += `<p class="note">Room in the shed for ${cap} lots of sacks, plaits and boxes. Onions, potatoes, roots and marrows keep for months.</p>`;
  else {
    html += `<p class="note">${S.store.map((l) => esc(`${qty(l.p, l.n)}${l.cure > 0 ? ' (curing)' : ''}${l.rot > 0.05 ? ' (some rotting)' : ''}`)).join(', ')}</p>`;
    if (rot > 0.05) html += `<div class="tip bad">Rot is spreading in the store: sort through it before it takes the rest.</div><div class="acts"><button class="pill sm" type="button" data-sort="1">Sort the store</button></div>`;
  }
  html += `<p class="note">The swap table at the gate: plot-holders take what they fancy and leave coins in the honesty box. More than ${SWAP.glut} of one thing is a glut and fetches half.</p>`;
  const y = S.yr;
  if (y && (Object.keys(y.picked).length || y.meals)) html += `<h4>This year so far</h4><p class="note">${y.meals} meal${y.meals === 1 ? '' : 's'} from the plot · £${y.coins.toFixed(2)} from the gate · ${Object.keys(y.firsts).length} crop${Object.keys(y.firsts).length === 1 ? '' : 's'} picked</p>`;
  void bt;
  return html;
}

// ---------- the Shed's structures ----------
export function structures(S) {
  let html = '<h4>Build</h4>';
  for (const id of STRUCT_ORDER) {
    const k = STRUCT[id], b = S.built?.[id];
    if (k.perBed) {
      const n = S.raised?.length || 0;
      html += `<div class="tin"><i style="--c:#a8743f"></i><span><b>${esc(k.name)}</b> · £${k.price} a bed${n ? ` · ${n} raised` : ''}<small>${esc(k.note)} Raise a bed from its row card.</small></span></div>`;
      continue;
    }
    html += `<div class="tin"><i style="--c:${{ butt2: '#4f6f7a', leanto: '#8a6a4a', frame: '#9fc6c9', greenhouse: '#cfe6ea' }[id]}"></i><span><b>${esc(k.name)}</b>${b ? ` · built week ${b.week}${b.year !== S.year ? `, year ${b.year}` : ''}` : ''}<small>${esc(k.note)}</small></span>${b ? '' : `<button class="pill sm" type="button" data-build="${id}" ${S.coins < k.price ? 'disabled' : ''}>£${k.price}</button>`}</div>`;
  }
  return html;
}

// ---------- the harvest diary: a page a year ----------
export function yearPageHtml(pg, big = false) {
  const picked = Object.entries(pg.picked || {});
  const list = picked.length ? picked.map(([p, n]) => `<li><i style="--c:${PRODUCE[p].col}"></i>${esc(qty(p, n))}</li>`).join('') : '<li>Nothing picked this year</li>';
  const firsts = (pg.firsts || []).slice(0, big ? 8 : 4).map((f) => `${esc(cropName(f.crop))} week ${f.week}`).join(' · ');
  const seed = Object.entries(pg.seed || {}).map(([id, n]) => `${n} ${esc(VARIETIES[id].variety)}`).join(', ');
  return `<div class="page"><b>Year ${pg.year}</b>${pg.best ? `<small>Best of the year: ${esc(PRODUCE[pg.best].name.toLowerCase())}</small>` : ''}`
    + `<ul class="crops">${list}</ul>`
    + `<p class="note">${pg.meals} meals from the plot · £${pg.coins.toFixed(2)} from the gate (${pg.sold} sold) · worth about £${pg.worth.toFixed(0)} in the shops${pg.spoiled > 0.5 ? ` · ${r1(pg.spoiled)} went on the compost` : ''}</p>`
    + (firsts ? `<p class="note">First picked: ${firsts}</p>` : '') + (seed ? `<p class="note">Seed saved: ${seed}</p>` : '') + '</div>';
}
export function harvestPages(S) {
  if (!S.pages?.length) return '';
  return '<h4>Harvest pages</h4>' + S.pages.slice().reverse().map((pg) => yearPageHtml(pg)).join('') + '<h4>Every week</h4>';
}
export const savedName = (crop) => VARIETIES[SAVED_ID[crop]]?.variety;
void CROPS;
