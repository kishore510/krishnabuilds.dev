// Pests, diseases and what you do about them: slugs and snails, pigeons,
// cabbage whites, carrot fly, blackfly, potato blight, powdery mildew, mice
// and clubroot; nets, fleece, collars, beer traps, picking off, pinching
// out, earthing up and cutting the haulm; and the wildlife that helps (frogs
// in a pond, a hedgehog in a log pile, hoverflies and ladybirds on a flower
// strip). Pure: no DOM.
import { BEDS, ALL_BEDS, GRID, CROPS, PESTS, SLUG_TASTE, KIT, COVERS, JOBS, WILD, WILDLIFE, SUPPORT, VARIETIES } from './data.js';
import { rnd, clampWeek } from './weather.js';
import { stageIndex, indexOfStage, stageAt, stageOf } from './crops.js';
import { spend, bedsOf } from './plot.js';

const cellOf = (S, x, y) => S.cells[y * GRID.W + Math.max(0, Math.min(GRID.W - 1, Math.floor(x)))];
export const bedIndex = (x, y) => ALL_BEDS.findIndex((b) => x >= b.x0 && x < b.x1 + 1 && y >= b.y0 && y <= b.y1);
const inWeeks = (wk, ranges) => ranges.some(([a, b]) => wk >= a && wk <= b);
const brassica = (p) => CROPS[p.crop].family === 'Brassicas';
const plantsIn = (S, b) => S.plants.filter((p) => p.x >= b.x0 && p.x < b.x1 + 1 && p.y >= b.y0 && p.y <= b.y1);
const r2 = (v) => Math.round(v * 100) / 100;

// ---------- the new fields a phase 3 plot carries ----------
export function pestFields(S) {
  S.slugs = ALL_BEDS.map(() => PESTS.slug.start);
  S.slugsOut = [];
  S.kit = Object.fromEntries(Object.entries(KIT).map(([k, v]) => [k, v.start]));
  S.covers = []; S.traps = [];
  S.wild = { pond: 0, logs: 0, flowers: 0, frogs: 0, hog: 0 };
  S.hist = {};
  // the last holder grew cabbages in bed 9 for years: clubroot is in the soil
  const b9 = BEDS[8];
  S.hist[b9.id] = { Brassicas: S.year - 1 };
  for (let y = b9.y0; y <= b9.y1; y++) for (let x = b9.x0; x <= b9.x1; x++) S.cells[y * GRID.W + x].club = PESTS.club.start;
  return S;
}

// ---------- covers: netting and fleece over a whole row of a bed ----------
export const coverAt = (S, bedId, y) => S.covers.find((c) => c.bed === bedId && c.y === y) || null;
export function coverOf(S, p) {
  const b = ALL_BEDS[bedIndex(p.x, p.y)];
  return b ? coverAt(S, b.id, p.y)?.kind || null : null;
}
export function putCover(S, b, y, kind) {
  if (!COVERS.includes(kind)) return { ok: false, why: 'kind' };
  const have = coverAt(S, b.id, y);
  if (have && have.kind === kind) return { ok: false, why: 'already' };
  if ((S.kit[kind] || 0) < 1) return { ok: false, why: 'none' };
  if (have) takeCover(S, have);
  S.kit[kind]--;
  const c = { id: S.nextId++, kind, bed: b.id, y };
  S.covers.push(c);
  spend(S, JOBS[kind]);
  return { ok: true, cover: c, swapped: !!have };
}
export function takeCover(S, cv) {
  S.covers = S.covers.filter((c) => c !== cv);
  S.kit[cv.kind] = (S.kit[cv.kind] || 0) + 1;
  spend(S, JOBS.uncover);
  return { ok: true };
}
// a slug collar round one plant's stem
export function collar(S, p) {
  if (p.collar) return { ok: false, why: 'already' };
  if (stageIndex(p) < 2) return { ok: false, why: 'seed' };
  if ((S.kit.collars || 0) < 1) return { ok: false, why: 'none' };
  S.kit.collars--; p.collar = 1;
  spend(S, JOBS.collar);
  return { ok: true };
}
// a beer trap sunk in a bed; it stays baited for two weeks
export function setTrap(S, x, y) {
  const bi = bedIndex(x, y);
  if (bi < 0) return { ok: false, why: 'bed' };
  const near = S.traps.find((t) => t.y === y && Math.abs(t.x - x) < 0.6);
  if (near) { near.beer = 2; spend(S, JOBS.pickSlug); return { ok: true, refilled: true, trap: near }; }
  if ((S.kit.traps || 0) < 1) return { ok: false, why: 'none' };
  if (S.traps.filter((t) => bedIndex(t.x, t.y) === bi).length >= 3) return { ok: false, why: 'many' };
  S.kit.traps--;
  const t = { id: S.nextId++, x: r2(x), y, beer: 2, caught: 0 };
  S.traps.push(t);
  spend(S, JOBS.trap);
  return { ok: true, trap: t };
}
export function liftTrap(S, t) { S.traps = S.traps.filter((q) => q !== t); S.kit.traps = (S.kit.traps || 0) + 1; return { ok: true }; }

// ---------- hand jobs: picking off, pinching out, earthing up, cutting the haulm ----------
export function pickSlug(S, s) {
  S.slugsOut = S.slugsOut.filter((o) => o !== s);
  const bi = bedIndex(s.x, s.y);
  if (bi >= 0) S.slugs[bi] = Math.max(0.02, S.slugs[bi] - PESTS.slug.pick);
  spend(S, JOBS.pickSlug);
  return { ok: true, snail: !!s.snail };
}
export function pickCats(S, p) {
  if (!p.cats) return { ok: false, why: 'none' };
  const n = p.cats; p.cats = 0;
  spend(S, JOBS.pickCats);
  return { ok: true, n };
}
// Pinch out a broad bean's soft tip once it is in flower: blackfly lose
// their favourite food, and the pods fill.
export function pinch(S, p) {
  if (p.crop !== 'bean' && p.crop !== 'runner') return { ok: false, why: 'crop' };
  if (p.pinched) return { ok: false, why: 'already' };
  if (stageIndex(p) < indexOfStage(p.crop, 'flowering')) return { ok: false, why: 'early' };
  p.pinched = 1;
  const had = (p.aph || 0) > 0.05;
  p.aph = r2((p.aph || 0) * 0.2);
  spend(S, JOBS.pinch);
  return { ok: true, had };
}
// squash a colony with finger and thumb (less thorough than pinching)
export function squash(S, p) {
  if (!(p.aph > 0.05)) return { ok: false, why: 'none' };
  p.aph = r2(p.aph * 0.4);
  spend(S, JOBS.pinch);
  return { ok: true };
}
// Draw soil up round a potato's stems: it guards the tubers from blight
// spores washing down and from frost, and gives more tubers.
export function earthUp(S, p) {
  if (p.crop !== 'potato') return { ok: false, why: 'crop' };
  const si = stageIndex(p);
  if (si < 2) return { ok: false, why: 'early' };
  if (p.stage === 'over' || p.cut) return { ok: false, why: 'late' };
  if ((p.earthed || 0) >= 2) return { ok: false, why: 'already' };
  p.earthed = (p.earthed || 0) + 1;
  spend(S, JOBS.earthUp);
  return { ok: true, n: p.earthed };
}
export function earthUpRow(S, b, y) {
  let n = 0;
  for (const p of S.plants) if (p.y === y && p.x >= b.x0 && p.x < b.x1 + 1 && earthUp(S, p).ok) n++;
  return n;
}
// Cut the potato haulm down to the ground: blight cannot reach the tubers
// through the stems. The plant stops growing; lift them in a fortnight.
export function cutHaulm(S, p) {
  if (p.crop !== 'potato') return { ok: false, why: 'crop' };
  if (stageIndex(p) < indexOfStage('potato', 'growing')) return { ok: false, why: 'early' };
  if (p.cut) return { ok: false, why: 'already' };
  p.cut = 1; p.gdd = Math.max(p.gdd, stageAt('potato', 'over')); p.stage = stageOf(p);
  spend(S, JOBS.cutHaulm);
  return { ok: true, blight: p.blight || 0 };
}
export function cutHaulmRow(S, b, y) {
  let n = 0, blighted = 0;
  for (const p of S.plants) if (p.y === y && p.x >= b.x0 && p.x < b.x1 + 1) { const r = cutHaulm(S, p); if (r.ok) { n++; if (r.blight > 0) blighted++; } }
  return { n, blighted };
}

// ---------- the shed: buying kit ----------
export function buyKit(S, id) {
  const k = KIT[id];
  if (!k) return { ok: false, why: 'kit' };
  if (S.coins < k.price) return { ok: false, why: 'coins' };
  S.coins = Math.round((S.coins - k.price) * 100) / 100;
  if (id === 'manure') { const was = S.manure.n; S.manure.n += k.pack; S.manure.age = was ? Math.floor(S.manure.age * was / S.manure.n) : 0; }
  else S.kit[id] = (S.kit[id] || 0) + k.pack;
  return { ok: true };
}

// ---------- wildlife corners ----------
export function buildWild(S, id) {
  const w = WILD[id];
  if (!w) return { ok: false, why: 'what' };
  if (S.wild[id]) return { ok: false, why: 'already' };
  if (S.coins < w.price) return { ok: false, why: 'coins' };
  if (S.visit.day < w.day * 0.5 || S.visit.energy < w.energy * 0.5) return { ok: false, why: 'tired' };
  if (id === 'flowers' && !(clampWeek(S.week) >= WILDLIFE.flowersSow[0] && clampWeek(S.week) <= WILDLIFE.flowersSow[1])) return { ok: false, why: 'season' };
  S.coins = Math.round((S.coins - w.price) * 100) / 100;
  S.wild[id] = { week: S.week, year: S.year };
  spend(S, { day: w.day, energy: w.energy });
  return { ok: true };
}
export const flowersInBloom = (S) => {
  const f = S.wild.flowers;
  if (!f) return false;
  const wk = clampWeek(S.week), age = (S.year - f.year) * 52 + S.week - f.week;
  return age >= WILDLIFE.bloom[0] && wk >= 22 && wk <= WILDLIFE.bloom[1];
};
export const hogAwake = (S) => { const wk = clampWeek(S.week); return S.wild.hog > 0 && wk >= WILDLIFE.hogAwake[0] && wk <= WILDLIFE.hogAwake[1]; };

// ---------- each plant's troubles as a growth factor ----------
// leaf damage, tunnelled roots, a blackfly colony, clubroot, mildew and a
// climber with nothing to climb
export function troubleFactor(p) {
  let f = 1;
  if (p.hit) f *= 1 - 0.55 * Math.min(1, p.hit);
  if (p.fly) f *= 1 - 0.35 * Math.min(1, p.fly);
  if (p.aph > 0.3) f *= 1 - 0.5 * Math.min(1, p.aph);
  if (p.club) f *= 0.45;
  if (p.mildew) f *= 1 - 0.4 * Math.min(1, p.mildew);
  if (p.sup === 0 && SUPPORT.without[p.crop]) f *= SUPPORT.without[p.crop];
  if (p.blight) f *= 1 - 0.6 * Math.min(1, p.blight);
  return f;
}

// ---------- a week of pests ----------
// Runs after growth. `days` the week's weather, `wk` the new week. Returns
// what happened, for the report.
export function pestsWeek(S, days, wk) {
  const P_ = PESTS, out = { eaten: {}, eatenBeds: [], holes: 0, pigeons: 0, pigeonBeds: [], cats: 0, catBeds: [], fly: 0, blackfly: 0, blight: 0, blightNew: 0, haulmDead: 0, tubers: 0, mildew: 0, mice: 0, club: 0, frogs: false, hog: false, bloom: false, trapsDry: 0, caught: 0 };
  const wet = days.filter((d) => d.rain > 0).length, meanT = days.reduce((a, d) => a + d.t, 0) / 7, frosts = days.filter((d) => d.min <= 0).length;
  const m = Math.min(11, Math.floor((clampWeek(wk) - 1) / 4.34));
  const bloom = flowersInBloom(S), awake = hogAwake(S);
  // ---- wildlife arrives ----
  if (S.wild.pond && !S.wild.frogs && wk >= WILDLIFE.frogsFrom && wk <= WILDLIFE.frogsTo && (S.year - S.wild.pond.year) * 52 + wk - S.wild.pond.week >= 2 && rnd(S) < WILDLIFE.frogs) { S.wild.frogs = 1; out.frogs = true; }
  else if (S.wild.frogs && S.wild.frogs < 4 && wk >= WILDLIFE.frogsFrom && wk <= WILDLIFE.frogsTo && rnd(S) < 0.15) S.wild.frogs++;
  if (S.wild.logs && !S.wild.hog && wk >= WILDLIFE.hogFrom && wk <= WILDLIFE.hogTo && (S.year - S.wild.logs.year) * 52 + wk - S.wild.logs.week >= 3 && rnd(S) < WILDLIFE.hog) { S.wild.hog = 1; out.hog = true; }
  if (bloom && !S.bloomSeen) { out.bloom = true; S.bloomSeen = S.year; }
  if (S.bloomSeen && S.bloomSeen !== S.year && !bloom) S.bloomSeen = 0;
  // ---- slugs: a population in each bed ----
  bedsOf(S).forEach((b, i) => {
    let s = S.slugs[i];
    const cells = [];
    for (let y = b.y0; y <= b.y1; y++) for (let x = b.x0; x <= b.x1; x++) cells.push(S.cells[y * GRID.W + x]);
    const mulched = cells.filter((c) => c.mulch > 0).length / cells.length;
    const weedy = S.weeds.filter((w) => w.top && bedIndex(w.x, w.y) === i).length + S.couch.filter((k) => bedIndex((k.x0 + k.x1) / 2, k.y) === i).reduce((a, k) => a + k.shoots.length, 0);
    const turf = cells.filter((c) => c.state === 'turf').length / cells.length;
    const cover = Math.min(1, mulched * 0.6 + weedy / 30 + turf * 0.8);
    // the bed's slugs drift towards what this week's weather and cover can feed
    if (meanT > 5) {
      const target = wet === 0 ? 0.08 : Math.min(1, P_.slug.base + P_.slug.perWet * wet + P_.slug.cover * cover);
      s += (target - s) * (target > s ? P_.slug.rise : P_.slug.fall);
    } else s *= 0.97;
    s -= P_.slug.frostLoss * frosts;
    // the log pile shelters slugs as well as the hedgehog: the nearest beds get a few more
    if (S.wild.logs && (b.id === 6 || b.id === 7)) s += P_.slug.logsNear;
    if (S.wild.frogs && wet) s -= P_.slug.frogs * s * Math.min(1, 0.6 + S.wild.frogs * 0.15);
    if (awake) s -= P_.slug.hog * s;
    for (const t of S.traps) if (bedIndex(t.x, t.y) === i && t.beer > 0) { const c = P_.slug.trap * s; s -= c; t.caught = (t.caught || 0) + Math.round(c * 40); out.caught += Math.round(c * 40); }
    S.slugs[i] = r2(Math.max(0.02, Math.min(1, s)));
  });
  for (const t of S.traps) if (t.beer > 0) { t.beer--; if (!t.beer) out.trapsDry++; }
  // ---- each plant ----
  const pigeonGo = bedsOf(S).map(() => rnd(S) < P_.pigeon.chance * P_.pigeon.months[m]);
  const fliesOut = inWeeks(wk, P_.fly.flights);
  const blightWeek = wk >= P_.blight.from && wk <= P_.blight.to && ((wet >= P_.blight.wet && meanT >= P_.blight.warm) || (wet >= 2 && meanT >= P_.blight.warm - 1 && rnd(S) < 0.15));
  for (const p of S.plants) {
    if (p.dead) continue;
    const k = CROPS[p.crop], si = stageIndex(p), bi = bedIndex(p.x, p.y), cov = bi >= 0 ? coverAt(S, ALL_BEDS[bi].id, p.y)?.kind : null;
    const cell = cellOf(S, p.x, p.y), over = p.stage === 'over';
    // slugs: seedlings eaten whole on a wet week; holes in older leaves
    if (bi >= 0 && si >= 2 && !over && meanT > 5) {
      const taste = SLUG_TASTE[p.crop] ?? 0.6, guard = p.collar ? P_.slug.collar : 1, s = S.slugs[bi], wetF = Math.min(1.4, wet / 2.5);
      if (si <= 3 && rnd(S) < s * P_.slug.eat * taste * guard * wetF) { p.dead = 'slugs'; out.eaten[p.crop] = (out.eaten[p.crop] || 0) + 1; out.eatenBeds.push(ALL_BEDS[bi].id); continue; }
      if (si >= 3 && rnd(S) < s * taste * wetF) { p.hit = r2(Math.min(1, (p.hit || 0) + P_.slug.holes * s * guard * (1 + rnd(S)))); if (p.hit > 0.1) out.holes++; }
    }
    // pigeons strip brassicas that are not netted
    if (brassica(p) && si >= 3 && !over && cov !== 'net' && bi >= 0 && pigeonGo[bi] && rnd(S) < 0.6) {
      p.hit = r2(Math.min(1, (p.hit || 0) + P_.pigeon.hit[0] + rnd(S) * (P_.pigeon.hit[1] - P_.pigeon.hit[0])));
      out.pigeons++; out.pigeonBeds.push(ALL_BEDS[bi].id);
    }
    // cabbage white caterpillars
    if (brassica(p)) {
      if (p.cats) { p.hit = r2(Math.min(1, (p.hit || 0) + P_.whites.hit * p.cats)); p.cats = Math.floor(p.cats * (1 - P_.whites.leave)); if (bloom) p.cats = Math.floor(p.cats * 0.85); }
      if (wk >= P_.whites.from && wk <= P_.whites.to && si >= 3 && !over && cov !== 'net' && rnd(S) < P_.whites.chance) {
        p.cats = (p.cats || 0) + P_.whites.eggs[0] + Math.floor(rnd(S) * (P_.whites.eggs[1] - P_.whites.eggs[0] + 1));
        out.cats++; if (bi >= 0) out.catBeds.push(ALL_BEDS[bi].id);
      }
    }
    // carrot fly: a low-flying fly that follows the scent of bruised leaves
    if ((p.crop === 'carrot' || p.crop === 'parsnip') && fliesOut && si >= 2 && cov !== 'fleece') {
      const res = VARIETIES[p.var]?.resist === 'fly' ? P_.fly.resist : 1;
      if (rnd(S) < (P_.fly.base + (cell.scent > 0 ? P_.fly.scent : 0)) * res) { p.fly = r2(Math.min(1, (p.fly || 0) + P_.fly.hit[0] + rnd(S) * P_.fly.hit[1])); out.fly++; }
    }
    // blackfly on beans: a colony at the soft tip that grows fast
    const bf = P_.blackfly[p.crop];
    if (bf && si >= indexOfStage(p.crop, 'growing') && !over) {
      if (p.aph > 0) {
        p.aph = Math.min(1, p.aph * P_.blackfly.grow) * P_.blackfly.natural * (bloom ? P_.blackfly.ladybirds : 1) * (p.pinched ? 0.6 : 1);
        p.aph = p.aph < 0.04 ? 0 : r2(p.aph);
        if (p.aph > 0.3) out.blackfly++;
      } else if (wk >= bf[0] && wk <= bf[1] && rnd(S) < (p.pinched ? P_.blackfly.pinched : P_.blackfly.chance)) p.aph = 0.12;
    }
    // potato blight: warm, wet weeks from July
    if (p.crop === 'potato' && si >= 3 && !p.cut) {
      if (p.blight > 0 && p.blight < 1) { p.blight = r2(Math.min(1, p.blight + P_.blight.spread * (wet >= 2 ? 1.3 : 0.7))); out.blight++; }
      else if (!p.blight && blightWeek && rnd(S) < (VARIETIES[p.var]?.resist === 'blight' ? P_.blight.resist : P_.blight.chance)) { p.blight = 0.3; out.blightNew++; }
      if (p.blight >= 1 && !p.haulmDead) {
        p.haulmDead = 1; p.gdd = Math.max(p.gdd, stageAt('potato', 'over')); p.stage = stageOf(p); out.haulmDead++;
        if (rnd(S) < P_.blight.tubers * ((p.earthed || 0) >= 1 ? P_.blight.earthed / P_.blight.tubers * (p.earthed >= 2 ? 0.6 : 1) : 1)) { p.tuberRot = 1; out.tubers++; }
      }
    }
    // powdery mildew: courgettes and peas in a dry late summer
    if ((p.crop === 'courgette' || p.crop === 'pea') && si >= indexOfStage(p.crop, 'growing') && wk >= P_.mildew.from && wk <= P_.mildew.to) {
      if (p.mildew) { p.mildew = r2(Math.min(1, p.mildew + P_.mildew.grow * (cell.moist < P_.mildew.dry ? 1.5 : 0.6))); if (p.mildew >= 0.9 && !over) { p.gdd = Math.max(p.gdd, stageAt(p.crop, 'over')); p.stage = stageOf(p); } }
      else if (rnd(S) < P_.mildew.base + (cell.moist < P_.mildew.dry ? 0.35 : 0)) { p.mildew = P_.mildew.step; out.mildew++; }
    }
    // mice dig up sown peas and beans through the cold months
    if ((p.crop === 'bean' || p.crop === 'pea') && si <= 1 && inWeeks(clampWeek(wk), P_.mice.weeks) && rnd(S) < P_.mice.chance) { p.dead = 'mice'; out.mice++; continue; }
    // clubroot: spores in the soil swell brassica roots
    if (brassica(p) && si >= 2 && !p.club && (cell.club || 0) > 0.05) {
      const ch = cell.club * P_.club.chance * (cell.lime > 0 ? P_.club.lime : 1) * (p.moved ? P_.club.tray : 1);
      if (rnd(S) < ch) { p.club = 1; out.club++; }
    }
    if (p.club) cell.club = r2(Math.min(1, (cell.club || 0) + 0.02));
    // leaves grow back over the damage when it stops
    if (p.hit && !over) p.hit = r2(Math.max(0, p.hit - 0.04));
  }
  return out;
}

// ---------- slugs and snails out on the visit ----------
// After a wet week they are out on the soil in the morning; in a dry one
// a few hide under leaves. Each can be picked off by hand.
export function slugsOut(S, days) {
  const damp = days.slice(4).some((d) => d.rain > 0), meanT = days.reduce((a, d) => a + d.t, 0) / 7;
  S.slugsOut = [];
  if (meanT < 4) return 0;
  bedsOf(S).forEach((b, i) => {
    const ps = plantsIn(S, b).filter((p) => stageIndex(p) >= 2);
    if (!ps.length) return;
    const n = Math.min(6, Math.round(S.slugs[i] * (damp ? 5 : 1.6) + (rnd(S) - 0.5)));
    for (let j = 0; j < n; j++) {
      const near = ps.length && rnd(S) < 0.75 ? ps[Math.floor(rnd(S) * ps.length)] : null;
      const y = near ? near.y : b.y0 + Math.floor(rnd(S) * 7), x = near ? Math.max(b.x0 + 0.05, Math.min(b.x1 + 0.95, near.x + (rnd(S) - 0.5) * 0.4)) : b.x0 + 0.1 + rnd(S) * 5.8;
      S.slugsOut.push({ id: S.nextId++, x: r2(x), y, snail: rnd(S) < 0.25 ? 1 : 0, v: Math.floor(rnd(S) * 1000) });
    }
  });
  return S.slugsOut.length;
}
export function nearestSlug(S, x, y, reach = 0.3) {
  let best = null, bd = reach;
  for (const s of S.slugsOut) if (s.y === y) { const d = Math.abs(s.x - x); if (d < bd) { bd = d; best = s; } }
  return best;
}

// how a bed is doing for pests, for the plan view's pins and the row card
export function bedPests(S, b) {
  const i = ALL_BEDS.indexOf(b), ps = plantsIn(S, b).filter((p) => !p.dead);
  return {
    slugs: S.slugs[i] || 0,
    out: S.slugsOut.filter((s) => bedIndex(s.x, s.y) === i).length,
    cats: ps.filter((p) => p.cats > 0).length,
    aph: ps.filter((p) => p.aph > 0.3 && !p.pinched).length,
    fly: ps.filter((p) => p.fly > 0.2).length,
    blight: ps.filter((p) => p.blight > 0 && !p.cut).length,
    mildew: ps.filter((p) => p.mildew > 0.2).length,
    club: ps.filter((p) => p.club).length,
    stripped: ps.filter((p) => p.hit > 0.4).length,
  };
}
