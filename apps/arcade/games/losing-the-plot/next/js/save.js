// The save: one versioned object in localStorage, checked and migrated on
// load. Pure apart from the storage passed in. The old game's
// sessionStorage keys (losingThePlot*) are ignored.
import { GRID, CROPS } from './data.js';
import { newCell, kindAt } from './plot.js';
import { stageOf } from './crops.js';

export const SAVE_KEY = 'losingThePlotSave';
export const SAVE_VERSION = 1;
export const DEFAULT_SETTINGS = { calm: false, muted: false };

// Bring any older save up to the current shape. Each version adds a step.
export function migrate(raw) {
  if (!raw || typeof raw !== 'object') return null;
  const s = { ...raw };
  if (!Number.isInteger(s.v)) return null;
  // (the next format change goes here: if (s.v === 1) { ...; s.v = 2; })
  if (s.v !== SAVE_VERSION) return null;
  return s;
}

const num = (v, d, lo = -Infinity, hi = Infinity) => (Number.isFinite(v) ? Math.min(hi, Math.max(lo, v)) : d);
const STATES = ['turf', 'rough', 'dug'];

// Check every field; return a game state or null.
export function validate(s) {
  if (!s || !Array.isArray(s.cells) || s.cells.length !== GRID.W * GRID.H) return null;
  const cells = s.cells.map((c, i) => {
    const kind = kindAt(i % GRID.W, Math.floor(i / GRID.W)), n = newCell(kind);
    if (!c || typeof c !== 'object') return n;
    return { ...n, state: kind === 'bed' ? (STATES.includes(c.state) ? c.state : 'turf') : kind, moist: num(c.moist, n.moist, 0, 1), fert: num(c.fert, n.fert, 0, 1), struct: num(c.struct, n.struct, 0, 1), loose: num(c.loose, 0, 0, 9), seed: num(c.seed, n.seed, 0, 1) };
  });
  const inX = (x) => Number.isFinite(x) && x >= 0 && x <= GRID.W, inY = (y) => Number.isInteger(y) && y >= 0 && y < GRID.H;
  const plants = (Array.isArray(s.plants) ? s.plants : []).filter((p) => p && CROPS[p.crop] && inX(p.x) && inY(p.y) && Number.isInteger(p.id))
    .map((p) => { const q = { id: p.id, crop: p.crop, x: p.x, y: p.y, gdd: num(p.gdd, 0, 0, 5000), sown: num(p.sown, 0), rot: num(p.rot, 0, 0, 9), nip: num(p.nip, 0, 0, 9), v: num(p.v, 0) }; q.stage = stageOf(q); return q; });
  const drills = (Array.isArray(s.drills) ? s.drills : []).filter((d) => d && inY(d.y) && inX(d.x0) && inX(d.x1) && d.x1 > d.x0)
    .map((d) => ({ y: d.y, x0: d.x0, x1: d.x1, crop: CROPS[d.crop] ? d.crop : 'bean', week: num(d.week, 0) }));
  const couch = (Array.isArray(s.couch) ? s.couch : []).filter((k) => k && Number.isInteger(k.id) && inY(k.y) && inX(k.x0) && inX(k.x1) && k.x1 > k.x0)
    .map((k) => ({ id: k.id, y: k.y, x0: k.x0, x1: k.x1, depth: num(k.depth, 8, 3, 20), shoots: (Array.isArray(k.shoots) ? k.shoots : []).filter(inX), snapped: num(k.snapped, 0, 0, 9), snapEnd: k.snapEnd === 'a' || k.snapEnd === 'b' ? k.snapEnd : null }));
  const ids = [...plants, ...couch].map((o) => o.id);
  const inv = {};
  for (const c of Object.keys(CROPS)) inv[c] = Math.floor(num(s.inv?.[c], 0, 0, 999));
  const v = s.visit && typeof s.visit === 'object' ? s.visit : null;
  return {
    v: SAVE_VERSION,
    seed: Math.floor(num(s.seed, 1)), rs: Math.floor(num(s.rs, 1, 0, 4294967295)) || 1,
    year: Math.floor(num(s.year, 1, 1, 999)), week: Math.floor(num(s.week, 8, 1, 52)),
    nextId: Math.max(Math.floor(num(s.nextId, 1)), ids.length ? Math.max(...ids) + 1 : 1),
    cells, plants, drills, couch,
    soilT: num(s.soilT, 5, -5, 30), butt: num(s.butt, 0.5, 0, 1), coins: Math.floor(num(s.coins, 24, 0, 99999)), inv,
    visit: v ? { day: num(v.day, 180, 0, 400), dayMax: num(v.dayMax, 180, 60, 400), energy: num(v.energy, 100, 0, 100), jobs: Math.floor(num(v.jobs, 0, 0)), x: num(v.x, 4.5, 0, GRID.W) } : null,
    last: s.last && typeof s.last === 'object' && Array.isArray(s.last.lines) ? s.last : null,
    log: Array.isArray(s.log) ? s.log.slice(-60) : [],
    view: s.view && typeof s.view === 'object' ? { mode: s.view.mode === 'side' ? 'side' : 'plan', row: inY(s.view.row) ? s.view.row : 4, x: num(s.view.x, 12, 0, GRID.W) } : null,
    settings: { ...DEFAULT_SETTINGS, ...(s.settings && typeof s.settings === 'object' ? { calm: !!s.settings.calm, muted: !!s.settings.muted } : {}) },
    hints: s.hints && typeof s.hints === 'object' ? { ...s.hints } : {},
  };
}

export function load(storage) {
  try { const raw = storage.getItem(SAVE_KEY); return raw ? validate(migrate(JSON.parse(raw))) : null; } catch { return null; }
}
export function store(storage, S, extra = {}) {
  try { storage.setItem(SAVE_KEY, JSON.stringify({ ...S, ...extra, v: SAVE_VERSION })); return true; } catch { return false; }
}
