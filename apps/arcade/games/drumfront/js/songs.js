// Region songs. All share 120 BPM (the rhythm windows assume it) but differ in
// key, chords, groove, instruments and melody. Melodies are strings of 8th
// notes over four bars: a digit is an index into `scale`, '.' holds, '-' rests.
const MINOR = [0, 3, 5, 7, 10, 12, 15, 17, 19, 22];
const MAJOR = [0, 2, 4, 7, 9, 12, 14, 16, 19, 21];
const MIN_CH = (r) => [r, r + 3, r + 7];
const MAJ_CH = (r) => [r, r + 4, r + 7];

export const SONGS = {
  savanna: { key: 0, roots: [0, -2, -4, -2], chords: [MIN_CH(0), MAJ_CH(-2), MAJ_CH(-4), MAJ_CH(-2)], scale: MINOR, perc: 'shaker', arp: 'marimba', lead: 'flute',
    bass: { 0: [0, 3], 3: [12, 1], 6: [0, 2], 8: [0, 2], 10: [7, 1], 11: [12, 1], 14: [7, 2] },
    melody: '33432.12' + '22321..0' + '11310.12' + '234.5..4' },
  meadow: { key: -7, roots: [0, 5, 7, 5], chords: [MAJ_CH(0), MAJ_CH(5), MAJ_CH(7), MAJ_CH(5)], scale: MAJOR, perc: 'clave', arp: 'kalimba', lead: 'whistle',
    bass: { 0: [0, 2], 2: [7, 1], 4: [12, 2], 6: [7, 1], 8: [0, 2], 11: [7, 1], 12: [12, 2], 14: [9, 2] },
    melody: '024.4542' + '3.202.--' + '024.5754' + '342.0.--' },
  hollow: { key: -5, roots: [0, 5, 0, -2], chords: [MIN_CH(0), MAJ_CH(5), MIN_CH(0), MAJ_CH(-2)], scale: MINOR, perc: 'shaker', arp: 'pluck', lead: 'reed',
    bass: { 0: [0, 1], 2: [0, 1], 3: [12, 1], 6: [10, 1], 8: [0, 1], 10: [0, 1], 11: [7, 1], 14: [10, 2] },
    melody: '5-43-2-3' + '4-32-1-0' + '5-43-2-3' + '5.6.5.4.' },
  boss: { key: -2, roots: [0, -4, -2, 0], chords: [MIN_CH(0), MAJ_CH(-4), MAJ_CH(-2), MIN_CH(0)], scale: MINOR, perc: 'taiko', arp: 'pluck', lead: 'reed',
    bass: { 0: [0, 2], 2: [0, 1], 3: [0, 1], 6: [12, 2], 8: [0, 2], 10: [0, 1], 11: [3, 1], 14: [10, 2] },
    melody: '0.0.3.2.' + '1.0.--0.' + '0.0.3.4.' + '5.4.3.2.' },
  ridge: { key: 2, roots: [0, -4, 3, -2], chords: [MIN_CH(0), MAJ_CH(-4), MAJ_CH(3), MAJ_CH(-2)], scale: MINOR, perc: 'shaker', arp: 'marimba', lead: 'flute',
    bass: { 0: [0, 4], 6: [7, 2], 8: [0, 3], 12: [12, 2], 14: [7, 2] },
    melody: '4...3.2.' + '1...0...' + '2...3.4.' + '5...4...' },
  cliffs: { key: -4, roots: [0, -3, 5, 7], chords: [MAJ_CH(0), MIN_CH(-3), MAJ_CH(5), MAJ_CH(7)], scale: MAJOR, perc: 'clave', arp: 'kalimba', lead: 'flute',
    bass: { 0: [0, 3], 3: [7, 1], 6: [12, 2], 8: [0, 3], 11: [7, 1], 14: [12, 2] },
    melody: '7.6.5.4.' + '5...2...' + '4.5.7.9.' + '7...5...' },
  plain: { key: -9, roots: [0, 5, -4, -5], chords: [MIN_CH(0), MIN_CH(5), MAJ_CH(-4), MAJ_CH(-5)], scale: MINOR, perc: 'taiko', arp: 'marimba', lead: 'reed',
    bass: { 0: [0, 2], 3: [0, 1], 4: [12, 1], 6: [0, 2], 8: [0, 2], 11: [7, 1], 12: [12, 1], 14: [10, 2] },
    melody: '5.6.7.6.' + '5...--5.' + '8.7.6.7.' + '6.5.--6.' },
  storm: { key: -3, roots: [0, -2, -4, -2], chords: [MIN_CH(0), MAJ_CH(-2), MAJ_CH(-4), MAJ_CH(-2)], scale: MINOR, perc: 'taiko', arp: 'pluck', lead: 'reed',
    bass: { 0: [0, 1], 1: [0, 1], 2: [12, 1], 4: [0, 1], 6: [10, 1], 8: [0, 1], 9: [0, 1], 10: [12, 1], 12: [7, 1], 14: [10, 1] },
    melody: '5.4.5.6.' + '5.4.3...' + '3.4.5.6.' + '7.6.5.4.' },
};
SONGS.title = Object.assign({}, SONGS.savanna, { perc: 'clave', lead: 'whistle' });

// melody string -> { step: [semitone, lengthInSteps] } over 64 sixteenth steps
export function parseMelody(song) {
  if (song._mel) return song._mel;
  const out = {};
  let last = null;
  [...song.melody].forEach((ch, i) => {
    const step = i * 2;
    if (ch === '.') { if (last) last[1] += 2; return; }
    if (ch === '-') { last = null; return; }
    last = [song.scale[+ch], 2]; out[step] = last;
  });
  song._mel = out;
  return out;
}
