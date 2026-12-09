// The save: one versioned object in localStorage, checked and migrated on
// load. Pure apart from the storage passed in. The old game's
// sessionStorage keys (losingThePlot*) are ignored.
import { GRID, MAIN_H, ALL_BEDS, PERENNIALS, PER_SLOTS, FOLK, TOMATO, CROPS, WEEDS, MULCH, TRAY, BEDS, KIT, COVERS, SEED_IDS, VARIETIES, FAMILIES, WILD_ORDER, PRODUCE, STRUCT, SAVED_ID } from './data.js';
import { kitchenFields, newYearStats } from './kitchen.js';
import { newCell, kindAt } from './plot.js';
import { newCom } from './site.js';
import { STEPS } from './tutorial.js';
import { pestFields } from './pests.js';
import { newHeap } from './soil.js';
import { stageOf } from './crops.js';
import { weedStage } from './weeds.js';

export const SAVE_KEY = 'losingThePlotSave';
export const SAVE_VERSION = 5;
export const SANDBOX_KEY = 'losingThePlotSandbox';
export const DEFAULT_SETTINGS = { calm: false, muted: false, music: true, tips: true };

// Bring any older save up to the current shape. Each version adds a step.
export function migrate(raw) {
  if (!raw || typeof raw !== 'object') return null;
  const s = { ...raw };
  if (!Number.isInteger(s.v)) return null;
  // 1 -> 2 (phase 2): the other weeds, trays, the can, mulch, spells and
  // packets of every crop. Phase 1's plot carries on as it was.
  if (s.v === 1) {
    s.weeds = []; s.trays = []; s.can = 0; s.mulch = MULCH.barrows; s.spell = null; s.notes = [];
    s.inv = { ...Object.fromEntries(Object.keys(CROPS).map((k) => [k, 0])), ...(s.inv || {}) };
    s.v = 2;
  }
  // 2 -> 3 (phase 3): pests, kit and covers, wildlife, the compost bays,
  // manure and the rotation memory. Plants already in the ground keep any
  // poles and sticks the art showed them with.
  if (s.v === 2) {
    if (Array.isArray(s.cells) && (s.cells.length === GRID.W * MAIN_H || s.cells.length === GRID.W * GRID.H)) {
      pestFields(s);
      s.heap = newHeap(); s.heap.vol = 0; s.heap.p = 0;
      s.manure = { n: 0, age: 0 };
      s.inv = { ...Object.fromEntries(SEED_IDS.map((k) => [k, 0])), ...(s.inv || {}) };
      delete s.mulchT;
    }
    s.v = 3;
  }
  // 3 -> 4 (phase 4): the basket, kitchen, store and swap table, the year's
  // harvest stats and pages, structures and raised beds. Saved-seed packets.
  if (s.v === 3) {
    kitchenFields(s); s.raised = [];
    s.inv = { ...Object.fromEntries(SEED_IDS.map((k) => [k, 0])), ...(s.inv || {}) };
    s.v = 4;
  }
  // 4 -> 5 (phase 5): the half plot's rows under the grid (wild ground),
  // the committee's file, the year goals, the neighbours, the tutorial
  // (ticked off for a plot already under way), perennials and the greenhouse.
  if (s.v === 4) {
    if (Array.isArray(s.cells) && s.cells.length === GRID.W * MAIN_H) {
      s.cells = [...s.cells];
      for (let y = MAIN_H; y < GRID.H; y++) for (let x = 0; x < GRID.W; x++) s.cells.push(newCell(kindAt(x, y, false)));
    }
    s.com = newCom(); s.goals = {}; s.per = []; s.gh = null; s.half = 0; s.brief = 0;
    s.folk = { fired: { ada_hi: 1 }, chat: [], favour: null, bees: 0, owe: {}, half: 0 };
    const going = Array.isArray(s.log) && s.log.length >= 3;
    s.tut = { done: going ? Object.fromEntries(STEPS.map((st) => [st.id, 1])) : {} };
    s.v = 5;
  }
  // (the next format change goes here: if (s.v === 5) { ...; s.v = 6; })
  if (s.v !== SAVE_VERSION) return null;
  return s;
}

const num = (v, d, lo = -Infinity, hi = Infinity) => (Number.isFinite(v) ? Math.min(hi, Math.max(lo, v)) : d);
const STATES = ['turf', 'rough', 'dug'];

// Check every field; return a game state or null.
export function validate(s) {
  if (!s || !Array.isArray(s.cells) || s.cells.length !== GRID.W * GRID.H) return null;
  const half = s.half && typeof s.half === 'object' ? { year: Math.floor(num(s.half.year, 1, 1, 999)), week: Math.floor(num(s.half.week, 1, 1, 52)) } : 0;
  const cells = s.cells.map((c, i) => {
    const kind = kindAt(i % GRID.W, Math.floor(i / GRID.W), !!half), n = newCell(kind);
    if (!c || typeof c !== 'object') return n;
    const o = { ...n, state: kind === 'bed' ? (STATES.includes(c.state) ? c.state : 'turf') : kind, moist: num(c.moist, n.moist, 0, 1), fert: num(c.fert, n.fert, 0, 1), struct: num(c.struct, n.struct, 0, 1), loose: num(c.loose, 0, 0, 9), seed: num(c.seed, n.seed, 0, 1), mulch: Math.floor(num(c.mulch, 0, 0, 30)) };
    if (c.scent) o.scent = Math.floor(num(c.scent, 0, 0, 9));
    for (const f of ['club']) if (c[f]) o[f] = num(c[f], 0, 0, 1);
    for (const f of ['lime', 'fresh']) if (c[f]) o[f] = Math.floor(num(c[f], 0, 0, 200));
    if (c.vol) o.vol = Math.floor(num(c.vol, 0, 0, 3));
    if (c.raised && kind === 'bed') o.raised = 1;
    return o;
  });
  const inX = (x) => Number.isFinite(x) && x >= 0 && x <= GRID.W, inY = (y) => Number.isInteger(y) && y >= 0 && y < GRID.H;
  const plants = (Array.isArray(s.plants) ? s.plants : []).filter((p) => p && CROPS[p.crop] && inX(p.x) && inY(p.y) && Number.isInteger(p.id))
    .map((p) => {
      const q = { id: p.id, crop: p.crop, x: p.x, y: p.y, gdd: num(p.gdd, 0, 0, 9000), sown: num(p.sown, 0), rot: num(p.rot, 0, 0, 9), nip: num(p.nip, 0, 0, 9), v: Math.floor(num(p.v, 0, 0, 99999)) };
      for (const f of ['dry', 'vern', 'shock']) if (p[f]) q[f] = Math.floor(num(p[f], 0, 0, 20));
      if (p.bolt) q.bolt = 1;
      if (p.q != null) q.q = num(p.q, 0.5, 0, 1);
      if (p.moved) q.moved = 1;
      for (const f of ['hit', 'fly', 'aph', 'blight', 'mildew']) if (p[f]) q[f] = num(p[f], 0, 0, 1);
      if (p.cats) q.cats = Math.floor(num(p.cats, 0, 0, 40));
      if (p.earthed) q.earthed = Math.floor(num(p.earthed, 0, 0, 2));
      for (const f of ['club', 'collar', 'pinched', 'cut', 'haulmDead', 'tuberRot']) if (p[f]) q[f] = 1;
      if (p.sup === 0) q.sup = 0;
      for (const f of ['lastPick', 'readyWk']) if (p[f]) q[f] = Math.floor(num(p[f], 0, 0, 99999));
      for (const f of ['picks', 'overWk']) if (p[f]) q[f] = Math.floor(num(p[f], 0, 0, 99));
      for (const f of ['marrow', 'vol', 'bare']) if (p[f]) q[f] = 1;
      if (VARIETIES[p.var] && VARIETIES[p.var].crop === p.crop) q.var = p.var;
      q.stage = stageOf(q); return q;
    });
  const weeds = (Array.isArray(s.weeds) ? s.weeds : []).filter((w) => w && WEEDS[w.kind] && w.kind !== 'couch' && Number.isInteger(w.id) && inX(w.x) && inY(w.y))
    .map((w) => { const q = { id: w.id, kind: w.kind, x: w.x, y: w.y, gdd: num(w.gdd, 0, 0, 5000), root: num(w.root, 3, 0, 60), vigor: num(w.vigor, 1, 0, 1), regrow: num(w.regrow, 0, 0, 9), top: w.top !== false, v: Math.floor(num(w.v, 0, 0, 99999)) }; q.stage = weedStage(q); return q; });
  const trays = (Array.isArray(s.trays) ? s.trays : []).filter((t) => t && CROPS[t.crop]?.tray && Number.isInteger(t.id)).slice(0, TRAY.max + 2)
    .map((t) => ({ id: t.id, crop: t.crop, n: Math.floor(num(t.n, 0, 0, TRAY.cells)), gdd: num(t.gdd, 0, 0, 5000), week: num(t.week, 0), v: Math.floor(num(t.v, 0, 0, 99999)) })).filter((t) => t.n > 0);
  const drills = (Array.isArray(s.drills) ? s.drills : []).filter((d) => d && inY(d.y) && inX(d.x0) && inX(d.x1) && d.x1 > d.x0)
    .map((d) => ({ y: d.y, x0: d.x0, x1: d.x1, crop: CROPS[d.crop] ? d.crop : 'bean', week: num(d.week, 0) }));
  const couch = (Array.isArray(s.couch) ? s.couch : []).filter((k) => k && Number.isInteger(k.id) && inY(k.y) && inX(k.x0) && inX(k.x1) && k.x1 > k.x0)
    .map((k) => ({ id: k.id, y: k.y, x0: k.x0, x1: k.x1, depth: num(k.depth, 8, 3, 20), shoots: (Array.isArray(k.shoots) ? k.shoots : []).filter(inX), snapped: num(k.snapped, 0, 0, 9), snapEnd: k.snapEnd === 'a' || k.snapEnd === 'b' ? k.snapEnd : null }));
  const covers = (Array.isArray(s.covers) ? s.covers : []).filter((c) => c && COVERS.includes(c.kind) && Number.isInteger(c.id) && ALL_BEDS.some((b) => b.id === c.bed && c.y >= b.y0 && c.y <= b.y1))
    .map((c) => ({ id: c.id, kind: c.kind, bed: c.bed, y: c.y })).filter((c, i, a) => a.findIndex((o) => o.bed === c.bed && o.y === c.y) === i);
  const traps = (Array.isArray(s.traps) ? s.traps : []).filter((t) => t && Number.isInteger(t.id) && inX(t.x) && inY(t.y)).slice(0, 30)
    .map((t) => ({ id: t.id, x: t.x, y: t.y, beer: Math.floor(num(t.beer, 0, 0, 2)), caught: Math.floor(num(t.caught, 0, 0, 9999)) }));
  const slugsOut = (Array.isArray(s.slugsOut) ? s.slugsOut : []).filter((o) => o && Number.isInteger(o.id) && inX(o.x) && inY(o.y)).slice(0, 80)
    .map((o) => ({ id: o.id, x: o.x, y: o.y, snail: o.snail ? 1 : 0, v: Math.floor(num(o.v, 0, 0, 99999)) }));
  const ids = [...plants, ...couch, ...weeds, ...trays, ...covers, ...traps, ...slugsOut].map((o) => o.id);
  const inv = {};
  for (const c of SEED_IDS) inv[c] = Math.floor(num(s.inv?.[c], 0, 0, 999));
  const kit = {};
  for (const k of Object.keys(KIT)) if (k !== 'manure') kit[k] = Math.floor(num(s.kit?.[k], KIT[k].start, 0, 999));
  const wild = { frogs: Math.floor(num(s.wild?.frogs, 0, 0, 9)), hog: Math.floor(num(s.wild?.hog, 0, 0, 1)) };
  for (const w of WILD_ORDER) { const v = s.wild?.[w]; wild[w] = v && typeof v === 'object' ? { week: Math.floor(num(v.week, 1, 1, 52)), year: Math.floor(num(v.year, 1, 1, 999)) } : 0; }
  const hist = {};
  for (const b of ALL_BEDS) { const h = s.hist?.[b.id]; if (h && typeof h === 'object') { const o = {}; for (const f of FAMILIES) if (Number.isInteger(h[f])) o[f] = Math.max(0, Math.min(999, h[f])); if (Object.keys(o).length) hist[b.id] = o; } }
  const h = s.heap && typeof s.heap === 'object' ? s.heap : newHeap();
  const heap = { g: num(h.g, 0, 0, 12), b: num(h.b, 0, 0, 12), vol: num(h.vol, 0, 0, 24), p: num(h.p, 0, 0, 1), r: num(h.r, 0.5, 0, 1), turned: Math.floor(num(h.turned, 9, 0, 20)) };
  const v = s.visit && typeof s.visit === 'object' ? s.visit : null;
  const lots = (a, n = 60) => (Array.isArray(a) ? a : []).filter((l) => l && PRODUCE[l.p] && Number.isFinite(l.n) && l.n > 0).slice(0, n).map((l) => {
    const o = { p: l.p, n: num(l.n, 0, 0, 999), age: Math.floor(num(l.age, 0, 0, 99)) };
    if (l.rot > 0) o.rot = num(l.rot, 0, 0, o.n);
    if (l.ns && PRODUCE[l.p].store) o.ns = 1;
    if (l.cure > 0) o.cure = Math.floor(num(l.cure, 0, 0, 9));
    return o;
  });
  const statMap = (m, keys) => Object.fromEntries(Object.entries(m && typeof m === 'object' ? m : {}).filter(([k, n]) => keys(k) && Number.isFinite(n)).map(([k, n]) => [k, num(n, 0, 0, 99999)]));
  const yrOf = (y) => {
    const n = newYearStats();
    if (!y || typeof y !== 'object') return n;
    return { picked: statMap(y.picked, (k) => PRODUCE[k]), meals: Math.floor(num(y.meals, 0, 0, 9999)), coins: num(y.coins, 0, 0, 99999), sold: Math.floor(num(y.sold, 0, 0, 99999)), spoiled: num(y.spoiled, 0, 0, 99999), firsts: statMap(y.firsts, (k) => CROPS[k]), seed: statMap(y.seed, (k) => VARIETIES[k]?.saved) };
  };
  const built = {};
  for (const id of Object.keys(STRUCT)) { const b = s.built?.[id]; if (!STRUCT[id].perBed && b && typeof b === 'object') built[id] = { week: Math.floor(num(b.week, 1, 1, 52)), year: Math.floor(num(b.year, 1, 1, 999)) }; }
  const raised = (Array.isArray(s.raised) ? s.raised : []).filter((id, i, a) => (half ? ALL_BEDS : BEDS).some((b) => b.id === id) && a.indexOf(id) === i);
  for (const id of raised) { const b = ALL_BEDS[id - 1]; for (let y = b.y0; y <= b.y1; y++) for (let x = b.x0; x <= b.x1; x++) cells[y * GRID.W + x].raised = 1; }
  const pages = (Array.isArray(s.pages) ? s.pages : []).filter((pg) => pg && typeof pg === 'object' && Number.isInteger(pg.year)).slice(-12).map((pg) => {
    const y = yrOf({ ...pg, picked: pg.picked, firsts: Object.fromEntries((Array.isArray(pg.firsts) ? pg.firsts : []).filter((f) => f && CROPS[f.crop]).map((f) => [f.crop, f.week])) });
    const goals = pg.goals && typeof pg.goals === 'object' ? { title: String(pg.goals.title || '').slice(0, 60), done: Math.floor(num(pg.goals.done, 0, 0, 9)), of: Math.floor(num(pg.goals.of, 4, 0, 9)), list: (Array.isArray(pg.goals.list) ? pg.goals.list : []).filter((t) => typeof t === 'string').slice(0, 9).map((t) => t.slice(0, 90)) } : null;
    return { ...(goals ? { goals } : {}), year: pg.year, picked: y.picked, best: PRODUCE[pg.best] ? pg.best : null, kinds: Math.floor(num(pg.kinds, 0, 0, 99)), meals: y.meals, coins: y.coins, sold: y.sold, spoiled: y.spoiled, firsts: Object.entries(y.firsts).map(([crop, week]) => ({ crop, week: Math.floor(week) })).sort((a, b) => a.week - b.week), seed: statMap(pg.seed, (k) => VARIETIES[k]?.saved), worth: num(pg.worth, 0, 0, 99999) };
  });
  void SAVED_ID;
  // ---- phase 5: the committee, goals, neighbours, tutorial, perennials, greenhouse ----
  const c0 = s.com && typeof s.com === 'object' ? s.com : {}, cn = newCom();
  const LETTERS = ['nod', 'cleared', 'note', 'warning', 'withdrawn', 'notice', 'lost', 'rent'];
  const com = {
    step: Math.floor(num(c0.step, 0, 0, 4)), due: Math.floor(num(c0.due, 0, 0, 99999)), waived: Math.floor(num(c0.waived, 0, 0, 999)), owed: num(c0.owed, 0, 0, 999),
    walks: Math.floor(num(c0.walks, 0, 0, 9999)), best: num(c0.best, 0, 0, 1), bad: Math.floor(num(c0.bad, 0, 0, 99)),
    letters: (Array.isArray(c0.letters) ? c0.letters : cn.letters).filter((l) => l && LETTERS.includes(l.kind) && typeof l.text === 'string').slice(-12)
      .map((l) => ({ kind: l.kind, year: Math.floor(num(l.year, 1, 1, 999)), week: Math.floor(num(l.week, 1, 1, 52)), text: l.text.slice(0, 400), ...(Number.isFinite(l.score) ? { score: num(l.score, 0, 0, 1), bar: num(l.bar, 0, 0, 1) } : {}) })),
  };
  if (com.step < 2) com.due = 0;
  const goals = {};
  for (const [k, w] of Object.entries(s.goals && typeof s.goals === 'object' ? s.goals : {})) if (/^\d{1,3}:[a-zA-Z0-9]{2,12}$/.test(k) && Number.isFinite(w)) goals[k] = Math.floor(num(w, 1, 1, 52));
  const f0 = s.folk && typeof s.folk === 'object' ? s.folk : {};
  const ACTS = ['yes', 'no', 'water', 'later'];
  const folk = {
    fired: Object.fromEntries(Object.entries(f0.fired && typeof f0.fired === 'object' ? f0.fired : {}).filter(([k]) => /^[a-z_]{2,20}(:\d{1,3})?$/.test(k)).slice(0, 300).map(([k]) => [k, 1])),
    chat: (Array.isArray(f0.chat) ? f0.chat : []).filter((c) => c && FOLK[c.who] && typeof c.id === 'string' && typeof c.text === 'string').slice(-6)
      .map((c) => ({ id: c.id.slice(0, 24), who: c.who, text: c.text.slice(0, 400), ...(Array.isArray(c.acts) ? { acts: c.acts.filter((a) => Array.isArray(a) && ACTS.includes(a[0]) && typeof a[1] === 'string').slice(0, 2).map((a) => [a[0], a[1].slice(0, 40)]) } : {}) })),
    favour: f0.favour && typeof f0.favour === 'object' ? { left: Math.floor(num(f0.favour.left, 0, 0, 5)), done: Math.floor(num(f0.favour.done, 0, 0, 5)) } : null,
    bees: Math.floor(num(f0.bees, 0, 0, 999)), half: Math.floor(num(f0.half, 0, 0, 9)),
    owe: { tomasz: Math.floor(num(f0.owe?.tomasz, 0, 0, 9)) },
  };
  if (f0.swap && PRODUCE[f0.swap.give] && CROPS[f0.swap.get]) folk.swap = { give: f0.swap.give, get: f0.swap.get };
  const tut = { done: Object.fromEntries(STEPS.filter((st) => s.tut?.done?.[st.id]).map((st) => [st.id, 1])) };
  const per = (Array.isArray(s.per) ? s.per : []).filter((p, i, a) => p && PER_SLOTS.some((sl) => sl.id === p.slot && sl.kind === p.kind) && a.findIndex((q) => q?.slot === p.slot) === i)
    .map((p) => ({ slot: p.slot, kind: p.kind, year: Math.floor(num(p.year, 1, 1, 999)), week: Math.floor(num(p.week, 1, 1, 52)), from: Math.floor(num(p.from, 1, 1, 1000)), weeds: num(p.weeds, 0, 0, 1), health: num(p.health, 0.8, 0.2, 1), picks: Math.floor(num(p.picks, 0, 0, 99)), lastPick: Math.floor(num(p.lastPick, 0, 0, 99999)), mulch: Math.floor(num(p.mulch, 0, 0, 30)) }));
  void PERENNIALS;
  const g0 = s.gh && typeof s.gh === 'object' ? s.gh : null;
  const gh = g0 || s.built?.greenhouse ? {
    plants: (Array.isArray(g0?.plants) ? g0.plants : []).filter((t) => t && typeof t === 'object').slice(0, TOMATO.plants)
      .map((t) => ({ gdd: num(t.gdd, 0, 0, 5000), picks: Math.floor(num(t.picks, 0, 0, 99)), lastPick: Math.floor(num(t.lastPick, 0, 0, 99999)), dry: Math.floor(num(t.dry, 0, 0, 3)), own: t.own ? 1 : 0, ...(t.dead ? { dead: 1 } : {}) })),
    water: num(g0?.water, 1, 0, 1), seed: Math.floor(num(g0?.seed, 0, 0, 99)), saved: Math.floor(num(g0?.saved, 0, 0, 999)),
  } : null;
  return {
    v: SAVE_VERSION,
    seed: Math.floor(num(s.seed, 1)), rs: Math.floor(num(s.rs, 1, 0, 4294967295)) || 1,
    year: Math.floor(num(s.year, 1, 1, 999)), week: Math.floor(num(s.week, 8, 1, 52)),
    nextId: Math.max(Math.floor(num(s.nextId, 1)), ids.length ? Math.max(...ids) + 1 : 1),
    cells, plants, drills, couch, weeds, trays, covers, traps, slugsOut, kit, wild, hist, heap,
    basket: lots(s.basket), larder: lots(s.larder), table: lots(s.table), store: lots(s.store, 80), yr: yrOf(s.yr), pages, built, raised,
    slugs: ALL_BEDS.map((b, i) => num(s.slugs?.[i], 0.3, 0.02, 1)),
    com, goals, folk, tut, per, gh, half, brief: Math.floor(num(s.brief, 0, 0, 999)),
    manure: { n: Math.floor(num(s.manure?.n, 0, 0, 60)), age: Math.floor(num(s.manure?.age, 0, 0, 99)) },
    bloomSeen: Math.floor(num(s.bloomSeen, 0, 0, 999)),
    sandbox: s.sandbox ? 1 : 0,
    soilT: num(s.soilT, 5, -5, 30), butt: num(s.butt, 0.5, 0, 1), can: num(s.can, 0, 0, 10), mulch: Math.floor(num(s.mulch, MULCH.barrows, 0, 20)),
    coins: Math.round(num(s.coins, 24, 0, 99999) * 100) / 100, inv,
    spell: s.spell && (s.spell.kind === 'dry' || s.spell.kind === 'wet') ? { kind: s.spell.kind, left: Math.floor(num(s.spell.left, 1, 1, 9)) } : null,
    notes: Array.isArray(s.notes) ? s.notes.filter((n) => typeof n === 'string').slice(-30) : [],
    visit: v ? { day: num(v.day, 180, 0, 400), dayMax: num(v.dayMax, 180, 60, 400), energy: num(v.energy, 100, 0, 100), jobs: Math.floor(num(v.jobs, 0, 0)), x: num(v.x, 4.5, 0, GRID.W), ...(v.leaves ? { leaves: 1 } : {}) } : null,
    last: s.last && typeof s.last === 'object' && Array.isArray(s.last.lines) ? s.last : null,
    log: Array.isArray(s.log) ? s.log.slice(-60) : [],
    view: s.view && typeof s.view === 'object' ? { mode: s.view.mode === 'side' ? 'side' : 'plan', row: inY(s.view.row) ? s.view.row : 4, x: num(s.view.x, 12, 0, GRID.W), seed: SEED_IDS.includes(s.view.seed) ? s.view.seed : 'bean', kit: KIT[s.view.kit] || s.view.kit === 'trap' ? s.view.kit : 'net' } : null,
    settings: { ...DEFAULT_SETTINGS, ...(s.settings && typeof s.settings === 'object' ? { calm: !!s.settings.calm, muted: !!s.settings.muted, music: s.settings.music !== false, tips: s.settings.tips !== false } : {}) },
    hints: s.hints && typeof s.hints === 'object' ? { ...s.hints } : {},
  };
}

export function load(storage, key = SAVE_KEY) {
  try { const raw = storage.getItem(key); return raw ? validate(migrate(JSON.parse(raw))) : null; } catch { return null; }
}
export function store(storage, S, extra = {}, key = SAVE_KEY) {
  try { storage.setItem(key, JSON.stringify({ ...S, ...extra, v: SAVE_VERSION })); return true; } catch { return false; }
}
