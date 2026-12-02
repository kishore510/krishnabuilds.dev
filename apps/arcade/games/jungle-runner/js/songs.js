// Biome songs. `bpm` is the tempo at the start of a run; it rises with the
// runner's speed. Melodies are strings of 8th notes over four bars: a digit
// is an index into `scale`, '.' holds, '-' rests. Keys are semitones from D.
const MINOR = [0, 3, 5, 7, 10, 12, 15, 17, 19, 22];
const MAJOR = [0, 2, 4, 7, 9, 12, 14, 16, 19, 21];
const DORIAN = [0, 2, 3, 7, 9, 12, 14, 15, 19, 21];
const MIN_CH = (r) => [r, r + 3, r + 7];
const MAJ_CH = (r) => [r, r + 4, r + 7];

export const SONGS = {
  canopy: { bpm: 112, key: 0, roots: [0, 5, 7, 5], chords: [MAJ_CH(0), MAJ_CH(5), MAJ_CH(7), MAJ_CH(5)], scale: MAJOR, perc: 'shaker', arp: 'marimba', lead: 'whistle',
    bass: { 0: [12, 2], 3: [12, 1], 6: [19, 2], 8: [12, 2], 11: [16, 1], 12: [19, 2], 14: [21, 2] },
    melody: '4.5.4.2.' + '0.2.4...' + '5.4.5.7.' + '6.5.4...' },
  mangrove: { bpm: 108, key: -5, roots: [0, -2, -4, -2], chords: [MIN_CH(0), MAJ_CH(-2), MAJ_CH(-4), MAJ_CH(-2)], scale: DORIAN, perc: 'clave', arp: 'kalimba', lead: 'flute',
    bass: { 0: [12, 3], 3: [19, 1], 6: [12, 2], 8: [12, 3], 11: [22, 1], 14: [19, 2] },
    melody: '2.-23.4.' + '3.2.0...' + '2.-23.4.' + '5...4.3.' },
  ruins: { bpm: 116, key: 2, roots: [0, 0, -4, -2], chords: [MIN_CH(0), MIN_CH(0), MAJ_CH(-4), MAJ_CH(-2)], scale: MINOR, perc: 'taiko', arp: 'pluck', lead: 'reed',
    bass: { 0: [12, 1], 2: [12, 1], 3: [24, 1], 6: [22, 1], 8: [12, 1], 10: [12, 1], 11: [19, 1], 14: [22, 2] },
    melody: '0.3.4.3.' + '5.4.3.2.' + '0.3.4.5.' + '7.6.5...' },
  falls: { bpm: 114, key: -3, roots: [0, -3, 5, 7], chords: [MAJ_CH(0), MIN_CH(-3), MAJ_CH(5), MAJ_CH(7)], scale: MAJOR, perc: 'shaker', arp: 'kalimba', lead: 'flute',
    bass: { 0: [12, 3], 3: [19, 1], 6: [24, 2], 8: [12, 3], 11: [19, 1], 14: [24, 2] },
    melody: '7.5.4.5.' + '7...9.7.' + '5.4.2.4.' + '5...--4.' },
  ember: { bpm: 118, key: -2, roots: [0, -4, -2, 0], chords: [MIN_CH(0), MAJ_CH(-4), MAJ_CH(-2), MIN_CH(0)], scale: MINOR, perc: 'taiko', arp: 'pluck', lead: 'reed',
    bass: { 0: [12, 1], 1: [12, 1], 3: [24, 1], 4: [12, 1], 6: [22, 1], 8: [12, 1], 9: [12, 1], 11: [19, 1], 12: [15, 1], 14: [17, 1] },
    melody: '5.4.5.7.' + '5.4.3...' + '3.4.5.3.' + '2.1.0...' },
};
SONGS.title = Object.assign({}, SONGS.canopy, { perc: 'clave', lead: 'flute', bpm: 104 });

// melody string -> { step: [semitone, lengthInSteps] } over 64 sixteenth steps
export function parseMelody(song) {
  if (song._mel) return song._mel;
  const out = {};
  let last = null;
  [...song.melody].forEach((ch, i) => {
    const step = i * 2;
    if (ch === '.') { if (last) last[1] += 2; return; }
    if (ch === '-') { last = null; return; }
    last = [song.scale[+ch] + 12, 2]; out[step] = last;
  });
  song._mel = out;
  return out;
}
