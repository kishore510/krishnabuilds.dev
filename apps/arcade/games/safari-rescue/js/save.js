// The save: one versioned object in localStorage, checked and migrated on
// load. Pure apart from the storage passed in.
export const SAVE_KEY = 'safariSanctuarySave';
export const SAVE_VERSION = 5;

export const DEFAULT_SETTINGS = { calm: false, muted: false, music: true };

// Bring any older save up to the current shape. Each version adds a step.
export function migrate(raw) {
  if (!raw || typeof raw !== 'object') return null;
  let s = { ...raw };
  if (!Number.isInteger(s.v)) s.v = 1; // the preview's first saves had no version
  // v1 -> v2 (phase 2): the zebra-only `herd` becomes `animals`, each with a
  // species and the full set of needs; feeders and planted trees arrive.
  if (s.v === 1) {
    s.animals = Array.isArray(s.herd) ? s.herd.map((a) => ({ ...a, species: 'zebra', calf: !!a.foal, origin: a.foal ? 'born' : 'founder' })) : [];
    delete s.herd;
    s.v = 2;
  }
  // v2 -> v3 (phase 3): the books (`econ`), the staff and which start it
  // was (`mode`); fences get wear. A v2 park opens with fresh books, no
  // staff, and its money as it was.
  if (s.v === 2) {
    s.econ = null; s.staff = []; s.mode = 'park';
    if (s.park && typeof s.park === 'object') s.park = { ...s.park, wear: [] };
    s.v = 3;
  }
  // v3 -> v4 (phase 4): rescues (calls, the vet hut's patients, the story
  // book). A v3 park starts with none, and its first call comes soon.
  if (s.v === 3) { s.rescue = null; s.v = 4; }
  // v4 -> v5 (phase 5): the story, the seasons' events, the daily call and
  // land. A v4 park owns every plot (park.land is missing, which
  // parkFromSave reads as all of it) and starts the story with what it has
  // already done ticked off (story.js catchUp).
  if (s.v === 4) { s.story = null; s.seasons = null; s.daily = null; s.v = 5; }
  // (the next format change goes here: if (s.v === 5) { ...; s.v = 6; })
  if (s.v !== SAVE_VERSION) return null;
  return s;
}

export function validate(s) {
  if (!s) return null;
  const num = (v, d) => (Number.isFinite(v) ? v : d);
  const park = s.park;
  if (!park || !Number.isInteger(park.seed) || !Array.isArray(park.builds)) return null;
  return {
    v: SAVE_VERSION,
    park: { seed: park.seed, money: num(park.money, 0), ...(Array.isArray(park.land) ? { land: park.land.filter((x) => typeof x === 'string') } : {}), builds: park.builds.filter(Number.isInteger), wear: Array.isArray(park.wear) ? park.wear.filter(Number.isInteger) : [], cleared: Array.isArray(park.cleared) ? park.cleared.filter(Number.isInteger) : [], objects: Array.isArray(park.objects) ? park.objects.filter((o) => o && Number.isInteger(o.x) && Number.isInteger(o.y) && typeof o.kind === 'string') : [] },
    animals: Array.isArray(s.animals) ? s.animals.filter((a) => a && Number.isFinite(a.x) && Number.isFinite(a.y) && typeof a.name === 'string' && typeof a.species === 'string' && Number.isInteger(a.id))
      .map((a) => ({ ...a, ...Object.fromEntries(['hunger', 'thirst', 'shade', 'space', 'company', 'health'].map((k) => [k, Math.min(1, Math.max(0, num(a[k], 1)))])) })) : [],
    time: Math.max(0, num(s.time, 0)),
    cam: s.cam && Number.isFinite(s.cam.x) && Number.isFinite(s.cam.y) && Number.isFinite(s.cam.z) ? { x: s.cam.x, y: s.cam.y, z: s.cam.z } : null,
    settings: { ...DEFAULT_SETTINGS, ...(s.settings && typeof s.settings === 'object' ? { calm: !!s.settings.calm, muted: !!s.settings.muted, music: s.settings.music !== false } : {}) },
    hints: s.hints && typeof s.hints === 'object' ? { ...s.hints } : {},
    econ: s.econ && typeof s.econ === 'object' ? s.econ : null, // econFromSave checks every field
    staff: Array.isArray(s.staff) ? s.staff.filter((p) => p && typeof p.kind === 'string').map((p) => ({ kind: p.kind, name: String(p.name || '') })) : [],
    mode: s.mode === 'sandbox' ? 'sandbox' : 'park',
    rescue: s.rescue && typeof s.rescue === 'object' ? s.rescue : null, // rescueFromSave checks every field
    story: s.story && typeof s.story === 'object' ? s.story : null,       // storyFromSave checks every field
    seasons: s.seasons && typeof s.seasons === 'object' ? s.seasons : null,
    daily: s.daily && typeof s.daily === 'object' ? { last: String(s.daily.last || '').slice(0, 10), offered: String(s.daily.offered || '').slice(0, 10), streak: Math.max(0, num(s.daily.streak, 0) | 0), best: Math.max(0, num(s.daily.best, 0) | 0) } : null,
  };
}

export function load(storage) {
  try {
    const txt = storage.getItem(SAVE_KEY);
    if (!txt) return null;
    return validate(migrate(JSON.parse(txt)));
  } catch { return null; }
}

export function store(storage, data) {
  try { storage.setItem(SAVE_KEY, JSON.stringify({ ...data, v: SAVE_VERSION })); return true; } catch { return false; }
}
