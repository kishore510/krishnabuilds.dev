// Zone songs. `bpm` is the tempo at the start of a dive; it rises a little
// with the swim speed. Melodies are strings of 8th notes over four bars: a
// digit is an index into `scale`, '.' holds, '-' rests. Keys are semitones
// from D. `lp` is how open the under-water filter is (darker deeper down).
const MINOR = [0, 3, 5, 7, 10, 12, 15, 17, 19, 22];
const MAJOR = [0, 2, 4, 7, 9, 12, 14, 16, 19, 21];
const LYDIAN = [0, 2, 4, 6, 7, 9, 11, 12, 14, 16];
const DORIAN = [0, 2, 3, 7, 9, 12, 14, 15, 19, 21];
const MIN_CH = (r) => [r, r + 3, r + 7];
const MAJ_CH = (r) => [r, r + 4, r + 7];
const SUS = (r) => [r, r + 5, r + 7];

export const SONGS = {
  shallows: { bpm: 100, lp: 6000, key: 2, roots: [0, 5, -3, 5], chords: [MAJ_CH(0), MAJ_CH(5), MIN_CH(-3), SUS(5)], scale: MAJOR, perc: 'bubbles', arp: 'marimba', lead: 'whistle',
    bass: { 0: [12, 3], 3: [19, 1], 6: [12, 2], 8: [12, 3], 11: [16, 1], 14: [19, 2] },
    melody: '4.2.4.5.' + '7...5.4.' + '2.0.2.4.' + '2...--0.' },
  kelp: { bpm: 96, lp: 4600, key: -3, roots: [0, -2, 3, -2], chords: [MIN_CH(0), MAJ_CH(-2), MAJ_CH(3), MAJ_CH(-2)], scale: DORIAN, perc: 'wood', arp: 'kalimba', lead: 'flute',
    bass: { 0: [12, 4], 6: [19, 2], 8: [12, 2], 10: [15, 2], 14: [17, 2] },
    melody: '2.3.4...' + '3.2.0...' + '2.3.4.6.' + '5...4.3.' },
  coral: { bpm: 106, lp: 6500, key: 0, roots: [0, 4, 5, 7], chords: [MAJ_CH(0), MIN_CH(4), MAJ_CH(5), MAJ_CH(7)], scale: LYDIAN, perc: 'shaker', arp: 'bell', lead: 'glass',
    bass: { 0: [12, 2], 2: [12, 1], 3: [19, 1], 6: [24, 2], 8: [12, 2], 11: [19, 1], 12: [22, 2], 14: [24, 2] },
    melody: '7.5.4.5.' + '7.9.7...' + '5.4.3.4.' + '5...2.4.' },
  wreck: { bpm: 98, lp: 3800, key: -5, roots: [0, -4, -2, 0], chords: [MIN_CH(0), MAJ_CH(-4), MAJ_CH(-2), MIN_CH(0)], scale: MINOR, perc: 'wood', arp: 'pluck', lead: 'reed',
    bass: { 0: [12, 2], 3: [12, 1], 4: [24, 1], 6: [22, 2], 8: [12, 2], 11: [19, 1], 12: [15, 2], 14: [17, 2] },
    melody: '0.3.4.3.' + '5.4.3...' + '0.3.4.5.' + '4.3.2...' },
  trench: { bpm: 92, lp: 3000, key: -1, roots: [0, -4, -7, -2], chords: [MIN_CH(0), MAJ_CH(-4), MIN_CH(-7), MAJ_CH(-2)], scale: MINOR, perc: 'deep', arp: 'bell', lead: 'glass',
    bass: { 0: [12, 6], 8: [12, 3], 11: [19, 1], 12: [17, 4] },
    melody: '4...3.2.' + '0...--2.' + '3.4.5...' + '4.3.2...' },
};
SONGS.title = Object.assign({}, SONGS.shallows, { bpm: 94, perc: 'bubbles', lead: 'glass', arp: 'kalimba' });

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
