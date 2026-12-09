// Losing the Plot: a headless gardener that plays a year through the pure
// rules (the same calls the hand jobs make). A good gardener clears a bed
// at a time, sows in season, thins, hoes, waters in a dry spell and pulls
// weeds before they seed; a careless one digs and sows in spring, then turns
// up one week in three, never waters and yanks weeds so they snap.
//
//   node scripts/losing-the-plot-bot.mjs [seeds=5]
//
// Prints, per style, the crops that reached harvest, the losses and the
// weeds left. Since phase 3 the good gardener also fights pests: nets the
// brassicas, fleeces the carrots, picks off slugs and caterpillars, earths
// up and cuts blighted haulm, gives runners poles, makes a pond and a log
// pile and turns the compost. The careless one does none of it.
// Since phase 4 the good gardener picks every week, pulls roots steadily,
// lifts potatoes a hand's width out, stores what keeps, puts the surplus on
// the swap table and builds a second butt and the lean-to; the careless one
// harvests when it turns up, yanks roots, forks too close and sells nothing.
// Exported for the tests.
const base = '../games/losing-the-plot/js/';
const D = await import(base + 'data.js');
const PL = await import(base + 'plot.js');
const C = await import(base + 'crops.js');
const K = await import(base + 'weeds.js');
const WK = await import(base + 'week.js');
const PE = await import(base + 'pests.js');
const SO = await import(base + 'soil.js');
const HV = await import(base + 'harvest.js');
const KI = await import(base + 'kitchen.js');
const BU = await import(base + 'build.js');
const PR = await import(base + 'perennials.js');
const GH = await import(base + 'greenhouse.js');
const FO = await import(base + 'folk.js');

const { BEDS, CROPS, GRID } = D;
const cellAt = (S, x, y) => S.cells[y * GRID.W + x];
// which bed grows what in year one, and in which rows (every other row for wide crops)
const PLAN = [
  { bed: 1, crop: 'pea', rows: [1, 7] }, { bed: 1, crop: 'lettuce', rows: [2] },
  { bed: 2, crop: 'potato', rows: [12, 14, 16, 18] },
  { bed: 3, crop: 'onion', rows: [1, 2, 3] }, { bed: 3, crop: 'carrot', rows: [5, 6, 7] },
  { bed: 4, crop: 'beet', rows: [1, 2, 3] }, { bed: 4, crop: 'lettuce', rows: [5, 6, 7] },
  { bed: 5, crop: 'parsnip', rows: [1, 2, 3] }, { bed: 5, crop: 'flyaway', rows: [5, 6] },
  { bed: 6, crop: 'cabbage', rows: [12, 14], tray: true }, { bed: 6, crop: 'kale', rows: [16, 18], tray: true },
  { bed: 7, crop: 'runner', rows: [13, 15, 17] },
  { bed: 8, crop: 'courgette', rows: [13, 16], tray: true },
];
// From year two the careful gardener works all ten beds in a rotation: each
// bed moves on one group a year (rows are relative to the bed's top row).
const GROUPS = [
  [{ crop: 'pea', rows: [0, 6] }, { crop: 'bean', rows: [2, 4] }],
  [{ crop: 'runner', rows: [1, 3, 5] }],
  [{ crop: 'cabbage', rows: [0, 2], tray: true }, { crop: 'kale', rows: [4, 6], tray: true }],
  [{ crop: 'carrot', rows: [0, 1, 2] }, { crop: 'beet', rows: [4, 5, 6] }],
  [{ crop: 'parsnip', rows: [0, 1, 2] }, { crop: 'flyaway', rows: [4, 5] }],
  [{ crop: 'onion', rows: [0, 1, 2] }, { crop: 'lettuce', rows: [4, 5, 6] }],
  [{ crop: 'potato', rows: [0, 2, 4, 6] }],
  [{ crop: 'courgette', rows: [1, 4], tray: true }],
  [{ crop: 'lettuce', rows: [0, 1] }, { crop: 'beet', rows: [3, 4] }, { crop: 'pea', rows: [6] }],
  [{ crop: 'potato', rows: [1, 3, 5] }],
];
function planFor(S) {
  if (S.year === 1) return PLAN;
  const out = [];
  BEDS.forEach((b, i) => { for (const g of GROUPS[(i + S.year) % GROUPS.length]) out.push({ bed: b.id, crop: g.crop, rows: g.rows.map((r) => b.y0 + r), tray: g.tray }); });
  return out;
}
const BUY = ['potato', 'onion', 'carrot', 'pea', 'beet', 'lettuce', 'cabbage', 'runner', 'courgette', 'parsnip', 'kale'];
// the careful gardener's shopping in the shed, and when
const KIT_BUY = [[10, 'traps'], [12, 'sticks'], [18, 'poles'], [18, 'poles']];

function bedRowEmpty(S, b, y) { return !S.plants.some((p) => p.y === y && p.x >= b.x0 && p.x < b.x1 + 1); }
function rowDug(S, b, y) { for (let x = b.x0; x <= b.x1; x++) if (cellAt(S, x, y).state !== 'dug') return false; return true; }

// Clear a row: fork every cell, then pull each couch shoot and perennial weed slowly.
function clearRow(S, b, y, careless) {
  for (let x = b.x0; x <= b.x1 && !PL.visitOver(S); x++) {
    const c = cellAt(S, x, y);
    if (c.state !== 'dug' || (!careless && c.loose <= 0 && K.couchInCell(S, x, y).length)) PL.forkCell(S, x, y, 1);
  }
  pullRow(S, b, y, careless);
}
function pullRow(S, b, y, careless) {
  const q = careless ? 0.55 : 1;
  for (let guard = 0; guard < 40 && !PL.visitOver(S); guard++) {
    const k = S.couch.find((kk) => kk.y === y && kk.shoots.some((s) => s >= b.x0 && s < b.x1 + 1));
    if (!k) break;
    const sx = k.shoots.find((s) => s >= b.x0 && s < b.x1 + 1);
    const r = K.pullCouch(S, k, sx, q);
    PL.spend(S, { day: D.JOBS.pull.day + (r.cm / 10) * D.JOBS.pullPer10cm.day, energy: D.JOBS.pull.energy + (r.cm / 10) * D.JOBS.pullPer10cm.energy });
  }
  for (const w of S.weeds.filter((ww) => ww.y === y && ww.top && ww.x >= b.x0 && ww.x < b.x1 + 1 && !D.WEEDS[ww.kind].annual)) {
    if (PL.visitOver(S)) break;
    K.pullWeed(S, w, q); PL.spend(S, D.JOBS.pull);
  }
}
// Ready a row for this year's crop: spent plants pulled, green manure dug in.
function readyRow(S, b, y) {
  for (const p of S.plants.filter((q) => q.y === y && q.x >= b.x0 && q.x < b.x1 + 1 && !CROPS[q.crop].cover && (q.stage === 'over' || q.bolt || q.sown < S.week - 40 || (q.year && q.year < S.year)))) { if (PL.visitOver(S)) return; PL.pullCrop(S, p); }
  if (S.plants.some((p) => p.y === y && p.x >= b.x0 && p.x < b.x1 + 1 && CROPS[p.crop].cover)) for (let x = b.x0; x <= b.x1 && !PL.visitOver(S); x++) PL.forkCell(S, x, y, 1);
}
function sowRow(S, b, y, crop) {
  const k = CROPS[D.seedCrop(crop)];
  if (!rowDug(S, b, y) || !bedRowEmpty(S, b, y) || (S.inv[crop] || 0) <= 0) return 0;
  const r = PL.drawDrill(S, y, b.x0 + 0.05, b.x1 + 0.95);
  if (!r.ok) return 0;
  let n = 0;
  for (let x = r.drill.x0 + k.gap / 2; x < r.drill.x1; x += k.gap) if (PL.sowSeed(S, crop, x, y).ok) n++;
  return n;
}
function plantRow(S, b, y, tray) {
  const k = CROPS[tray.crop];
  if (!rowDug(S, b, y) || !bedRowEmpty(S, b, y)) return 0;
  let n = 0;
  for (let x = b.x0 + k.spacing / 2; x < b.x1 + 1 && tray.n > 0; x += k.spacing) if (PL.plantOut(S, tray, x, y).ok) n++;
  return n;
}
function thinRow(S, b, y) {
  const ps = S.plants.filter((p) => p.y === y && p.x >= b.x0 && p.x < b.x1 + 1 && C.stageIndex(p) >= 2 && C.stageIndex(p) <= 3).sort((a, c) => a.x - c.x);
  let last = -9, n = 0;
  for (const p of ps) {
    if (p.x - last < CROPS[p.crop].spacing * 0.85) { PL.pullCrop(S, p); n++; } else last = p.x;
  }
  return n;
}

// The harvest: everything ready, by the right hand; then the kitchen.
function harvest(S, careless) {
  for (const p of [...S.plants]) {
    if (PL.visitOver(S)) break;
    const h = HV.harvestable(S, p);
    if (!h.ok || h.how === 'seed') continue;
    // the careful gardener waits for a crop to be ready, but has new potatoes in June
    if (h.young && !(p.crop === 'potato' && !careless && S.week >= 25 && S.week < 30 && p.x < BEDS[1].x0 + 2)) continue;
    // maincrop potatoes wait for the skins to set
    if (h.how === 'fork' && !h.young && !(p.stage === 'over' || p.cut || p.haulmDead) && !careless) continue;
    HV.harvestPlant(S, p, { q: careless ? 0.55 : 1, dx: careless ? 0.1 : 0.35 });
  }
  if (careless) return;
  // the kitchen: keep what keeps, the surplus to the gate, a sort when it rots
  for (const r of KI.pantry(S)) {
    if (r.keep >= 1 && KI.storeUsed(S) < KI.storeCap(S) - 1) KI.toStore(S, r.p);
  }
  for (const r of KI.pantry(S)) if (r.basket + r.larder - r.rot >= 3 && !(r.keep >= 1)) KI.putOut(S, r.p);
  if (S.store.some((l) => l.rot > 0.3)) KI.sortStore(S);
  // building: a second butt once there is money spare, then the lean-to
  if (!S.built.butt2 && S.coins >= 38) BU.build(S, 'butt2');
  else if (!S.built.leanto && S.coins >= 60 && KI.storeUsed(S) > KI.storeCap(S) - 4) BU.build(S, 'leanto');
}

// One visit by a gardener of the given style.
function visit(S, style) {
  const careless = style === 'careless';
  const wk = S.week, PLAN = planFor(S);
  // the seed tin: buy what the plan needs, once
  // a careful gardener budgets for a couple of nets and fleeces before seed
  if (!S.bought) { if (!careless) for (const id of ['net', 'net', 'fleece', 'fleece']) PE.buyKit(S, id); for (const c of BUY) PL.buySeed(S, c); if (!careless) PL.buySeed(S, 'flyaway'); S.bought = 1; }
  // a new year's seed, bought in late winter for what has run out
  else if (!careless && S.year > 1 && S.bought < S.year && wk >= 6) { S.bought = S.year; for (const c of [...BUY, 'flyaway']) if ((S.inv[c] || 0) < 6) PL.buySeed(S, c); }
  if (careless) {
    // spring enthusiasm: dig and sow; after that, a weed pulled here and there
    if (wk < 22) {
      for (const pl of PLAN.slice(0, 6)) {
        const b = BEDS[pl.bed - 1];
        for (const y of pl.rows) {
          if (PL.visitOver(S)) return;
          if (!rowDug(S, b, y)) clearRow(S, b, y, true);
          if (!pl.tray && C.inWindow(CROPS[pl.crop].sow, wk)) sowRow(S, b, y, pl.crop);
        }
      }
    }
    harvest(S, true);
    for (const b of BEDS) for (let y = b.y0; y <= b.y1 && !PL.visitOver(S); y++) pullRow(S, b, y, true);
    return;
  }
  harvest(S, false);
  // ---- the good gardener ----
  // 0. the neighbours: say yes to Tomasz, Ada's swaps and gifts; water plot 15 when away
  for (const c of [...S.folk.chat]) FO.answer(S, c.id, ['gwen_half', 'ada_sets'].includes(c.id) ? 'no' : c.acts ? (c.acts[0][0]) : 'ok');
  perennials(S);
  // 1. water any row of growing plants that is drying out
  for (const pl of PLAN) for (const y of pl.rows) {
    const b = BEDS[pl.bed - 1];
    if (PL.visitOver(S)) return;
    const ps = S.plants.filter((p) => p.y === y && p.x >= b.x0 && p.x < b.x1 + 1);
    let dry = false;
    for (let x = b.x0; x <= b.x1; x++) if (cellAt(S, x, y).moist < 0.38) dry = true;
    if (ps.length && dry) PL.waterRow(S, b, y, 0.7);
  }
  // from year two, with every bed in work, the hoe comes first: it is cheap
  if (S.year > 1) for (const b of BEDS) for (let y = b.y0; y <= b.y1; y++) {
    if (PL.visitOver(S)) return;
    if (S.weeds.some((w) => w.y === y && w.top && w.x >= b.x0 && w.x < b.x1 + 1 && D.WEEDS[w.kind].annual)) PL.hoeRange(S, y, b.x0, b.x1 + 0.99, 0.4);
  }
  pests(S);
  // 2. weeds about to seed, and perennials, in the worked beds
  for (const w of [...S.weeds]) {
    if (PL.visitOver(S)) return;
    if (!w.top) continue;
    const st = K.weedStageIndex(w), b = PL.bedAt(Math.floor(w.x), w.y);
    if (!b || cellAt(S, Math.floor(w.x), w.y).state === 'turf') continue;
    if (D.WEEDS[w.kind].annual ? st >= 2 : true) { if (!D.WEEDS[w.kind].annual && cellAt(S, Math.floor(w.x), w.y).loose <= 0) PL.forkCell(S, Math.floor(w.x), w.y, 1); K.pullWeed(S, w, 1); PL.spend(S, D.WEEDS[w.kind].annual ? D.JOBS.pullAnnual : D.JOBS.pull); }
  }
  // 3. hoe rows with seedling weeds; thin crowded rows
  for (const b of BEDS) for (let y = b.y0; y <= b.y1; y++) {
    if (PL.visitOver(S)) return;
    if (S.weeds.some((w) => w.y === y && w.top && w.x >= b.x0 && w.x < b.x1 + 1 && D.WEEDS[w.kind].annual)) PL.hoeRange(S, y, b.x0, b.x1 + 0.99, 0.4);
    thinRow(S, b, y);
  }
  // 4. trays: sow what the plan raises in trays, plant out what is ready
  for (const pl of PLAN.filter((p) => p.tray)) {
    if (PL.visitOver(S)) return;
    const k = CROPS[pl.crop];
    const have = S.trays.find((t) => t.crop === pl.crop);
    if (!have && C.inWindow(k.tray, wk) && !S.plants.some((p) => p.crop === pl.crop)) PL.sowTray(S, pl.crop);
    const t = S.trays.find((tt) => tt.crop === pl.crop);
    if (t && PL.trayReady(t) && !(k.tender && wk < 22)) {
      const b = BEDS[pl.bed - 1];
      for (const y of pl.rows) {
        if (!rowDug(S, b, y)) clearRow(S, b, y);
        if (S.year > 1) readyRow(S, b, y);
        if (t.n > 0) plantRow(S, b, y, t);
      }
    }
  }
  // 5. clear and sow the plan's rows, in season
  for (const pl of PLAN) {
    const b = BEDS[pl.bed - 1], k = CROPS[D.seedCrop(pl.crop)];
    for (const y of pl.rows) {
      if (PL.visitOver(S)) return;
      const due = pl.tray ? C.inWindow(k.tray, wk + 3) : C.inWindow(k.sow, wk + 2);
      if (!rowDug(S, b, y) && (due || wk < 20)) clearRow(S, b, y);
      // last year's spent plants are cleared, and green manure dug in, when the crop is due
      if (due && S.year > 1) readyRow(S, b, y);
      if (!pl.tray && C.inWindow(k.sow, wk) && !(k.tender && wk < 21) && S.soilT >= k.minSoil - 1.5) sowRow(S, b, y, pl.crop);
    }
  }
  // 6. autumn (and from year two all season): dig over any bed not yet worked, pull couch
  if (wk >= 36 || S.year > 1) for (const b of BEDS) for (let y = b.y0; y <= b.y1; y++) {
    if (PL.visitOver(S) || S.visit.day < 40) break;
    if (S.year > 1 || !PLAN.some((pl) => pl.bed === b.id && pl.rows.includes(y)) || wk >= 36) {
      if (!rowDug(S, b, y) && bedRowEmpty(S, b, y)) clearRow(S, b, y);
      else pullRow(S, b, y);
    }
  }
  // 7. mulch rows of established crops while there is mulch to spare
  for (const pl of PLAN) for (const y of pl.rows) {
    if (PL.visitOver(S) || S.mulch < 2) return;
    const b = BEDS[pl.bed - 1];
    if (S.plants.some((p) => p.y === y && p.x >= b.x0 && p.x < b.x1 + 1 && C.stageIndex(p) >= 3) && cellAt(S, b.x0, y).mulch <= 0) PL.mulchRow(S, b, y);
  }
}

// The perennials and the greenhouse, from the first autumn on.
function perennials(S) {
  const wk = S.week;
  if (PR.canPlantNow(S)) for (const sl of D.PER_SLOTS) {
    if (PR.perIn(S, sl.id) || S.coins < D.PERENNIALS[sl.kind].price + 25) continue;
    if (PR.plantPerennial(S, sl.id).ok) break;
  }
  for (const p of S.per) {
    if (PR.perPickable(S, p).ok) PR.pickPerennial(S, p);
    if (p.weeds > 0.4) PR.weedPerennial(S, p);
    if (p.weeds < 0.1 && !p.mulch && S.mulch > 2 && wk > 12 && wk < 40) PR.mulchPerennial(S, p);
  }
  if (!S.built.greenhouse && S.year >= 2 && S.coins >= D.STRUCT.greenhouse.price + 15) BU.build(S, 'greenhouse');
  if (GH.canPlantTomatoes(S)) GH.plantTomatoes(S, (S.gh?.seed || 0) >= 4);
  if (S.gh?.plants.length) { GH.waterGreenhouse(S); GH.pickTomatoes(S); if (S.gh.saved !== S.year) GH.saveTomatoSeed(S); }
}

// The careful gardener's rounds against pests, and the shed and heap jobs.
function pests(S) {
  const wk = S.week, PLAN = planFor(S);
  for (const [w, id] of KIT_BUY) if (wk >= w && !(S.botKit = S.botKit || {})[`${id}${w}${KIT_BUY.filter((q) => q[1] === id && q[0] <= w).length}`] && S.coins >= D.KIT[id].price + 4) { S.botKit[`${id}${w}${KIT_BUY.filter((q) => q[1] === id && q[0] <= w).length}`] = 1; PE.buyKit(S, id); }
  if (!S.wild.logs) PE.buildWild(S, 'logs');
  if (!S.wild.pond && wk >= 8 && S.coins >= D.WILD.pond.price + 6) PE.buildWild(S, 'pond');
  // slugs out on the soil: pick them off
  for (const sl of [...S.slugsOut]) { if (PL.visitOver(S)) return; PE.pickSlug(S, sl); }
  for (const p of [...S.plants]) {
    if (PL.visitOver(S)) return;
    if (p.cats) PE.pickCats(S, p);
    if ((p.crop === 'bean' || p.crop === 'runner') && !p.pinched && C.stageIndex(p) >= C.indexOfStage(p.crop, 'flowering')) PE.pinch(S, p);
    if (p.aph > 0.3) PE.squash(S, p);
    if (p.sup === 0) { const b = PL.bedAt(Math.floor(p.x), p.y); if (b) PL.supportRow(S, b, p.y); }
  }
  // covers on the rows that need them; potatoes earthed up, blighted haulm cut
  for (const pl of PLAN) for (const y of pl.rows) {
    if (PL.visitOver(S)) return;
    const b = BEDS[pl.bed - 1], ps = S.plants.filter((p) => p.y === y && p.x >= b.x0 && p.x < b.x1 + 1 && !p.dead);
    const fam = CROPS[D.seedCrop(pl.crop)].family, cv = PE.coverAt(S, b.id, y);
    if (ps.length && !cv) {
      if (fam === 'Brassicas') PE.putCover(S, b, y, 'net');
      else if (pl.crop === 'carrot') PE.putCover(S, b, y, 'fleece');
      else if (pl.crop === 'lettuce' && !S.traps.some((t) => t.y === y)) PE.setTrap(S, b.x0 + 3, y);
    }
    if (!ps.length && cv) PE.takeCover(S, cv);
    if (pl.crop === 'potato') {
      if (ps.some((p) => C.stageIndex(p) >= 2 && (p.earthed || 0) < 2)) PE.earthUpRow(S, b, y);
      if (ps.some((p) => p.blight > 0.15 && !p.cut)) PE.cutHaulmRow(S, b, y);
    }
  }
  // top up traps that have run dry
  for (const t of S.traps) if (t.beer <= 0 && !PL.visitOver(S)) PE.setTrap(S, t.x, t.y);
  // the compost: browns when it is all greens, turn it when it can be
  if (S.heap.g > 1 && SO.heapRatio(S.heap.g, S.heap.b) > 0.7 && S.kit.straw > 0) SO.addBrowns(S);
  SO.collectLeaves(S);
  if (S.heap.vol > 0.1 ? S.heap.turned >= 4 : S.heap.g + S.heap.b >= D.COMPOST.minTurn) SO.turnHeap(S);
}

// Play from the start of year one to the end of `weeks` weeks.
export function playYear(seed = 1, style = 'good', weeks = 44) {
  const S = PL.newGame(seed);
  const pest = {};
  const ready = new Map(), sown = {}, lost = { frost: 0, drought: 0, rot: 0, bolt: 0 }, cult = [];
  for (let i = 0; i < weeks; i++) {
    const careless = style === 'careless';
    if (S.com.step >= 4) break;
    if (!careless || S.week < 22 || S.week % 3 === 0) visit(S, style);
    const before = new Set(S.plants.map((p) => p.id));
    const r = WK.passWeek(S);
    for (const p of S.plants) { if (!sown[p.crop]) sown[p.crop] = new Set(); sown[p.crop].add(p.id); if ((p.stage === 'ready' || (p.stage === 'over' && !p.bolt)) && !ready.has(p.id)) ready.set(p.id, { crop: p.crop, q: p.q ?? 0.5 }); }
    const gone = [...before].filter((id) => !S.plants.some((p) => p.id === id)).length;
    for (const l of r.lines) {
      if (l.tone === 'bad' && /^(Slugs|Pigeons|Caterpillars|Carrot fly|Blackfly|Blight|Mildew|Mice|Clubroot)/.test(l.who)) { const n = parseInt(l.what.match(/\d+/)?.[0] || 1, 10); pest[l.who] = (pest[l.who] || 0) + n; }
      if (/frost$/.test(l.who) && /killed/.test(l.what)) lost.frost += parseInt(l.what.match(/\d+/)?.[0] || 1, 10);
      if (/died of thirst/.test(l.what)) lost.drought += parseInt(l.what, 10) || 1;
      if (/rotted/.test(l.what)) lost.rot += parseInt(l.what, 10) || 1;
      if (/bolted/.test(l.what)) lost.bolt += parseInt(l.what, 10) || 1;
    }
    void gone;
    if (D.WALKROUNDS.includes(S.week)) cult.push(PL.cultivation(S).beds);
  }
  const weeds = S.weeds.filter((w) => w.top).length + S.couch.reduce((a, k) => a + k.shoots.length, 0);
  const crops = {};
  let yieldSum = 0;
  for (const r of ready.values()) { crops[r.crop] = (crops[r.crop] || 0) + 1; yieldSum += r.q; }
  const sownN = Object.fromEntries(Object.entries(sown).map(([k, v]) => [k, v.size]));
  const bank = S.cells.filter((c) => c.kind === 'bed').reduce((a, c) => a + c.seed, 0) / 420;
  const y = S.yr, picked = Object.entries(y.picked);
  const letters = S.com.letters.filter((l) => l.kind !== 'rent').map((l) => l.kind);
  const kitchen = { meals: y.meals, coins: Math.round(y.coins * 100) / 100, sold: y.sold, spoiled: Math.round(y.spoiled), worth: Math.round(picked.reduce((a, [p, n]) => a + n * D.PRODUCE[p].price, 0)), store: Math.round(KI.storeUsed(S)), built: Object.keys(S.built) };
  return { letters, step: S.com.step, goals: Object.keys(S.goals), pest, harvest: ready.size, yield: Math.round(yieldSum), sown: sownN, crops, lost, weeds, cult, bank: Math.round(bank * 100) / 100, kinds: Object.keys(crops).length, kitchen, S };
}

if (typeof process !== 'undefined' && import.meta.url === `file://${process.argv[1]}`) {
  const n = Number(process.argv[2] || 5);
  for (const style of ['good', 'careless']) {
    const rs = [];
    for (let s = 1; s <= n; s++) rs.push(playYear(s * 7919, style));
    const avg = (f) => Math.round(rs.reduce((a, r) => a + f(r), 0) / rs.length);
    console.log(`\n${style.toUpperCase()} (${n} years)`);
    console.log(`  harvest: ${avg((r) => r.harvest)} plants, worth ${avg((r) => r.yield)} good ones, ${avg((r) => r.kinds)} crops`, rs.map((r) => r.yield).join(' / '));
    console.log(`  lost: frost ${avg((r) => r.lost.frost)}, drought ${avg((r) => r.lost.drought)}, rot ${avg((r) => r.lost.rot)}, bolted ${avg((r) => r.lost.bolt)}`);
    console.log(`  weeds left: ${avg((r) => r.weeds)}, seed bank ${(rs.reduce((a, r) => a + r.bank, 0) / n).toFixed(2)}, beds worked at walk-rounds: ${rs[0].cult.join(', ')}`);
    console.log(`  kitchen: ${avg((r) => r.kitchen.meals)} meals, £${avg((r) => r.kitchen.coins)} from the gate (${avg((r) => r.kitchen.sold)} sold), worth £${avg((r) => r.kitchen.worth)}, ${avg((r) => r.kitchen.spoiled)} spoiled, ${avg((r) => r.kitchen.store)} in store`, rs.map((r) => `£${Math.round(r.kitchen.coins)}`).join(' / '), JSON.stringify(rs[0].kitchen.built));
    console.log('  crops:', JSON.stringify(rs[0].crops));
    console.log('  pests (bad lines, summed numbers):', JSON.stringify(rs[0].pest));
    console.log('  sown:', JSON.stringify(rs[0].sown));
    console.log('  committee:', rs.map((r) => r.letters.join(' ')).join(' / '));
  }
}
