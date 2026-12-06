// The kitchen: the day's basket, the household's weekly meals, the gate's
// swap table and its honesty box, the store (sacks, plaits, boxes of sand,
// marrows curing) and the year's harvest page. Produce comes in lots:
// { p: produce id, n: units, age: weeks, rot: units rotting, ns: 1 if it
// will not keep (snapped, tunnelled, sprouting) }. Pure: no DOM.
import { PRODUCE, PRODUCE_ORDER, HOUSE, SWAP, STORE, HARVEST_JOBS, CROPS } from './data.js';
import { spend } from './plot.js';
import { rnd } from './weather.js';

const r2 = (v) => Math.round(v * 100) / 100;
export const newYearStats = () => ({ picked: {}, meals: 0, coins: 0, sold: 0, spoiled: 0, firsts: {}, seed: {} });
export function kitchenFields(S) {
  S.basket = []; S.larder = []; S.table = []; S.store = []; S.pages = []; S.yr = newYearStats();
  S.built = {};
  return S;
}

function merge(list, lot) {
  const m = list.find((l) => l.p === lot.p && !!l.ns === !!lot.ns && l.age === (lot.age || 0) && !(l.cure > 0) === !(lot.cure > 0));
  if (m) { m.n = r2(m.n + lot.n); m.rot = r2((m.rot || 0) + (lot.rot || 0)); return m; }
  const l = { p: lot.p, n: r2(lot.n), age: lot.age || 0 };
  if (lot.rot) l.rot = r2(lot.rot);
  if (lot.ns) l.ns = 1;
  if (lot.cure) l.cure = lot.cure;
  list.push(l);
  return l;
}
export function addToBasket(S, p, n, rot = 0, ns = false) {
  if (!S.basket || !(n > 0)) return null;
  return merge(S.basket, { p, n, rot, ns: ns && PRODUCE[p].store ? 1 : 0 });
}
const sum = (list, p) => r2(list.filter((l) => !p || l.p === p).reduce((a, l) => a + l.n, 0));
export const basketTotal = (S) => sum(S.basket || []);
export const tableTotal = (S) => sum(S.table || []);
export const storeUsed = (S) => sum(S.store || []);
export const storeCap = (S) => STORE.shed + (S.built?.leanto ? STORE.leanto : 0);
export const canKeep = (l) => !!PRODUCE[l.p].store && !l.ns;
// everything at home or in the basket, by produce: { p: { basket, larder, store, table } }
export function pantry(S) {
  const o = {};
  for (const [k, list] of [['basket', S.basket], ['larder', S.larder], ['store', S.store], ['table', S.table]]) {
    for (const l of list || []) { o[l.p] = o[l.p] || { basket: 0, larder: 0, store: 0, table: 0, rot: 0, keep: 0 }; o[l.p][k] = r2(o[l.p][k] + l.n); o[l.p].rot = r2(o[l.p].rot + (l.rot || 0)); if (k !== 'store' && k !== 'table' && canKeep(l)) o[l.p].keep = r2(o[l.p].keep + l.n); }
  }
  return PRODUCE_ORDER.filter((p) => o[p]).map((p) => ({ p, ...o[p] }));
}

// Put the whole units of one thing out on the swap table (basket first).
export function putOut(S, p) {
  let moved = 0;
  for (const list of [S.basket, S.larder]) for (const l of list) {
    if (l.p !== p) continue;
    const n = Math.floor(l.n - (l.rot || 0) + 1e-6);
    if (n < 1) continue;
    l.n = r2(l.n - n); moved += n;
    merge(S.table, { p, n });
  }
  S.basket = S.basket.filter((l) => l.n > 0.009); S.larder = S.larder.filter((l) => l.n > 0.009);
  if (!moved) return { ok: false, why: 'none' };
  return { ok: true, n: moved };
}
export function takeBack(S, p) {
  const ls = S.table.filter((l) => l.p === p);
  if (!ls.length) return { ok: false, why: 'none' };
  for (const l of ls) merge(S.larder, { p, n: l.n });
  S.table = S.table.filter((l) => l.p !== p);
  return { ok: true };
}
// Into the store: the produce that keeps, while there is room.
export function toStore(S, p) {
  const K = PRODUCE[p];
  if (!K.store) return { ok: false, why: 'keep' };
  let room = storeCap(S) - storeUsed(S), moved = 0;
  if (room < 0.5) return { ok: false, why: 'full' };
  for (const list of [S.basket, S.larder]) for (const l of list) {
    if (l.p !== p || l.ns || room <= 0) continue;
    const n = Math.min(l.n, room), share = n / l.n;
    merge(S.store, { p, n, rot: (l.rot || 0) * share, cure: K.cure || 0 });
    l.rot = r2((l.rot || 0) * (1 - share)); l.n = r2(l.n - n);
    room -= n; moved += n;
  }
  S.basket = S.basket.filter((l) => l.n > 0.009); S.larder = S.larder.filter((l) => l.n > 0.009);
  if (!moved) return { ok: false, why: 'none' };
  spend(S, HARVEST_JOBS.store);
  return { ok: true, n: r2(moved) };
}
// Go through the sacks and throw out anything rotting before it spreads.
export function sortStore(S) {
  const rot = r2(S.store.reduce((a, l) => a + (l.rot || 0), 0));
  if (rot < 0.05) return { ok: false, why: 'clean' };
  for (const l of S.store) { l.n = r2(l.n - (l.rot || 0)); delete l.rot; }
  S.store = S.store.filter((l) => l.n > 0.009);
  spend(S, STORE.sort);
  return { ok: true, n: rot };
}

// ---------- going home: the week in the kitchen ----------
export function kitchenWeek(S) {
  const out = { sold: {}, coins: 0, glut: [], meals: 0, want: HOUSE.want, eaten: {}, spoiled: {}, storeGone: {}, rotting: 0, unsold: 0 };
  // 1. the swap table: whatever plot-holders fancy, coins in the honesty box
  for (const l of S.table) {
    const K = PRODUCE[l.p], n = Math.floor(l.n + 1e-6);
    const demand = SWAP.demand[0] + Math.floor(rnd(S) * (SWAP.demand[1] - SWAP.demand[0] + 1));
    const sold = Math.min(n, demand);
    const coins = Math.min(sold, SWAP.glut) * K.price + Math.max(0, sold - SWAP.glut) * K.price * SWAP.glutF;
    if (sold > SWAP.glut) out.glut.push(l.p);
    if (sold) { out.sold[l.p] = (out.sold[l.p] || 0) + sold; out.coins += coins; }
    const left = r2(l.n - sold);
    if (left > 0.009) { merge(S.larder, { p: l.p, n: left }); out.unsold += left; }
  }
  out.coins = r2(out.coins);
  S.coins = r2(S.coins + out.coins);
  S.table = [];
  // 2. the basket goes home
  for (const l of S.basket) merge(S.larder, l);
  S.basket = [];
  // 3. the household's meals: the soonest to spoil first, then the store
  const life = (l, store) => (store ? (PRODUCE[l.p].keeps || 0) - l.age + 100 : PRODUCE[l.p].fresh - l.age);
  const order = [...S.larder.map((l) => [l, false]), ...S.store.map((l) => [l, true])].sort((a, b) => life(a[0], a[1]) - life(b[0], b[1]));
  for (const [l] of order) {
    while (out.meals < HOUSE.want && (out.eaten[l.p] || 0) < HOUSE.same && l.n - (l.rot || 0) >= 0.5) {
      const e = Math.min(1, l.n - (l.rot || 0));
      l.n = r2(l.n - e); out.meals++; out.eaten[l.p] = (out.eaten[l.p] || 0) + 1;
    }
  }
  // 4. the kitchen: what was not eaten in time goes on the compost
  for (const l of S.larder) {
    l.age++;
    if (l.age > PRODUCE[l.p].fresh && l.n > 0.009) { out.spoiled[l.p] = r2((out.spoiled[l.p] || 0) + l.n); if (S.heap) S.heap.g = r2(Math.min(12, S.heap.g + l.n * 0.04)); l.n = 0; }
  }
  S.larder = S.larder.filter((l) => l.n > 0.009);
  // 5. the store: curing, rot spreading through a sack, the end of its keeping
  for (const l of S.store) {
    l.age++;
    if (l.cure > 0) l.cure--;
    if (l.rot > 0) { l.rot = r2(Math.min(l.n, l.rot * (1 + STORE.rot) + 0.05)); out.rotting = r2(out.rotting + l.rot); }
    if (l.age > (PRODUCE[l.p].keeps || 0) && l.n > 0.009) { out.storeGone[l.p] = r2((out.storeGone[l.p] || 0) + l.n); l.n = 0; }
    if (l.rot >= l.n && l.n > 0) { out.storeGone[l.p] = r2((out.storeGone[l.p] || 0) + l.n); l.n = 0; }
  }
  S.store = S.store.filter((l) => l.n > 0.009);
  if (S.yr) {
    S.yr.meals += out.meals; S.yr.coins = r2(S.yr.coins + out.coins);
    S.yr.sold += Object.values(out.sold).reduce((a, v) => a + v, 0);
    S.yr.spoiled = r2(S.yr.spoiled + Object.values(out.spoiled).reduce((a, v) => a + v, 0));
  }
  return out;
}

// ---------- the year's page in the harvest diary ----------
export function yearPage(S) {
  const y = S.yr || newYearStats();
  const picked = Object.entries(y.picked).filter(([, n]) => n > 0.05).sort((a, b) => b[1] * PRODUCE[b[0]].price - a[1] * PRODUCE[a[0]].price);
  const firsts = Object.entries(y.firsts).sort((a, b) => a[1] - b[1]).map(([crop, week]) => ({ crop, week }));
  return {
    year: S.year, picked: Object.fromEntries(picked), best: picked[0]?.[0] || null, kinds: firsts.length,
    meals: y.meals, coins: r2(y.coins), sold: y.sold, spoiled: r2(y.spoiled), firsts, seed: { ...y.seed },
    worth: r2(picked.reduce((a, [p, n]) => a + n * PRODUCE[p].price, 0)),
  };
}
export function closeYear(S) {
  const page = yearPage(S);
  S.pages = [...(S.pages || []), page].slice(-12);
  S.yr = newYearStats();
  return page;
}
export const cropName = (c) => CROPS[c]?.name || c;
