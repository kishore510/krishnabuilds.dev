// Songs: one per season, a calm day song, Ironjaw's song and the title.
// Melodies are strings of 8th notes over four bars: a digit indexes `scale`,
// '.' holds, '-' rests. Keys are semitones from D. `drum` picks the war-drum
// pattern, `arp` the plucked instrument, `lead` the melody voice.
const DORIAN = [0, 2, 3, 5, 7, 9, 10, 12, 14, 15];
const MIXO = [0, 2, 4, 5, 7, 9, 10, 12, 14, 16];
const AEOL = [0, 2, 3, 5, 7, 8, 10, 12, 14, 15];
const PHRYG = [0, 1, 3, 5, 7, 8, 10, 12, 13, 15];
const MAJOR = [0, 2, 4, 5, 7, 9, 11, 12, 14, 16];
const MIN = (r) => [r, r + 3, r + 7];
const MAJ = (r) => [r, r + 4, r + 7];
const SUS = (r) => [r, r + 5, r + 7];

export const SONGS = {
  spring: { bpm: 112, key: 0, roots: [0, -2, 3, -2], chords: [MIN(0), MAJ(-2), MAJ(3), MAJ(-2)], scale: DORIAN, drum: 'march', arp: 'lute', lead: 'recorder',
    bass: { 0: [12, 3], 4: [19, 2], 6: [17, 2], 8: [12, 3], 12: [15, 2], 14: [17, 2] },
    melody: '4.3.2.4.' + '5...4.2.' + '4.5.6.5.' + '4.2.3...' },
  summer: { bpm: 118, key: 2, roots: [0, 5, -2, 0], chords: [MAJ(0), MAJ(5), MAJ(-2), SUS(0)], scale: MIXO, drum: 'gallop', arp: 'lute', lead: 'fiddle',
    bass: { 0: [12, 2], 3: [19, 1], 4: [12, 2], 6: [17, 2], 8: [12, 2], 11: [19, 1], 12: [22, 2], 14: [19, 2] },
    melody: '4.5.6.7.' + '6.4.5...' + '4.2.4.5.' + '6...4...' },
  autumn: { bpm: 108, key: -3, roots: [0, -4, -2, -5], chords: [MIN(0), MAJ(-4), MAJ(-2), MIN(-5)], scale: AEOL, drum: 'march', arp: 'harp', lead: 'recorder',
    bass: { 0: [12, 4], 6: [19, 2], 8: [12, 2], 10: [15, 2], 14: [14, 2] },
    melody: '2.3.4...' + '3.2.0...' + '2.3.4.6.' + '5...4.3.' },
  winter: { bpm: 100, key: -5, roots: [0, -4, -7, -2], chords: [MIN(0), MAJ(-4), MIN(-7), MAJ(-2)], scale: AEOL, drum: 'slow', arp: 'harp', lead: 'horn',
    bass: { 0: [12, 6], 8: [12, 3], 11: [19, 1], 12: [17, 4] },
    melody: '4...3.2.' + '0...--2.' + '3.4.5...' + '4.3.2...' },
  blood: { bpm: 124, key: 1, roots: [0, 1, 0, -2], chords: [MIN(0), MAJ(1), MIN(0), MAJ(-2)], scale: PHRYG, drum: 'gallop', arp: 'lute', lead: 'horn',
    bass: { 0: [12, 2], 2: [12, 1], 3: [19, 1], 6: [13, 2], 8: [12, 2], 11: [19, 1], 12: [15, 2], 14: [13, 2] },
    melody: '0.1.3...' + '1.0.-0..' + '3.4.5.4.' + '3.1.0...' },
  boss: { bpm: 126, key: -2, roots: [0, -4, -2, -5], chords: [MIN(0), MAJ(-4), MAJ(-2), MAJ(-5)], scale: AEOL, drum: 'boss', arp: 'lute', lead: 'horn',
    bass: { 0: [12, 2], 2: [12, 1], 3: [12, 1], 4: [19, 2], 6: [17, 2], 8: [12, 2], 10: [12, 1], 11: [15, 1], 12: [17, 2], 14: [19, 2] },
    melody: '0.2.3.4.' + '5...3.2.' + '0.2.3.5.' + '4...2...' },
  day: { bpm: 90, key: 4, roots: [0, 5, 7, 5], chords: [MAJ(0), MAJ(5), MAJ(7), MAJ(5)], scale: MAJOR, drum: 'none', arp: 'harp', lead: 'recorder',
    bass: { 0: [12, 4], 8: [19, 4] },
    melody: '4.5.6...' + '5.4.2...' + '4.5.6.7.' + '6...5...' },
};
SONGS.title = Object.assign({}, SONGS.spring, { bpm: 104, lead: 'horn', drum: 'slow' });

const cache = new Map();
export function parseMelody(S) {
  if (cache.has(S)) return cache.get(S);
  const out = new Array(64).fill(null), m = S.melody;
  for (let i = 0; i < m.length && i < 32; i++) {
    const ch = m[i];
    if (ch >= '0' && ch <= '9') { let len = 1; while (m[i + len] === '.') len++; out[i * 2] = [S.scale[+ch] + 12, len * 2]; }
  }
  cache.set(S, out);
  return out;
}
