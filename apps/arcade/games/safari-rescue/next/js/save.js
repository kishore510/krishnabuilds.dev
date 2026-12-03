// The save: one versioned object in localStorage, checked and migrated on
// load. Pure apart from the storage passed in.
export const SAVE_KEY = 'safariSanctuarySave';
export const SAVE_VERSION = 2;

export const DEFAULT_SETTINGS = { calm: false, muted: false };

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
  // (the next format change goes here: if (s.v === 2) { ...; s.v = 3; })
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
    park: { seed: park.seed, money: num(park.money, 0), builds: park.builds.filter(Number.isInteger), objects: Array.isArray(park.objects) ? park.objects.filter((o) => o && Number.isInteger(o.x) && Number.isInteger(o.y) && typeof o.kind === 'string') : [] },
    animals: Array.isArray(s.animals) ? s.animals.filter((a) => a && Number.isFinite(a.x) && Number.isFinite(a.y) && typeof a.name === 'string' && typeof a.species === 'string' && Number.isInteger(a.id))
      .map((a) => ({ ...a, ...Object.fromEntries(['hunger', 'thirst', 'shade', 'space', 'company', 'health'].map((k) => [k, Math.min(1, Math.max(0, num(a[k], 1)))])) })) : [],
    time: Math.max(0, num(s.time, 0)),
    cam: s.cam && Number.isFinite(s.cam.x) && Number.isFinite(s.cam.y) && Number.isFinite(s.cam.z) ? { x: s.cam.x, y: s.cam.y, z: s.cam.z } : null,
    settings: { ...DEFAULT_SETTINGS, ...(s.settings && typeof s.settings === 'object' ? { calm: !!s.settings.calm, muted: !!s.settings.muted } : {}) },
    hints: s.hints && typeof s.hints === 'object' ? { ...s.hints } : {},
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
