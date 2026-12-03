// Sector songs. Melodies are strings of 8th notes over four bars: a digit
// is an index into `scale`, '.' holds, '-' rests. Keys are semitones from D.
// `perc` picks the drum kit, `arp` and `lead` the voices.
const MINOR = [0, 3, 5, 7, 10, 12, 15, 17, 19, 22];
const MAJOR = [0, 2, 4, 7, 9, 12, 14, 16, 19, 21];
const DORIAN = [0, 2, 3, 7, 9, 12, 14, 15, 19, 21];
const PHRYG = [0, 1, 3, 7, 8, 12, 13, 15, 19, 20];
const MIN_CH = (r) => [r, r + 3, r + 7];
const MAJ_CH = (r) => [r, r + 4, r + 7];
const SUS = (r) => [r, r + 5, r + 7];

export const SONGS = {
  cinder: { bpm: 124, key: 0, roots: [0, -4, -2, -5], chords: [MIN_CH(0), MAJ_CH(-4), MAJ_CH(-2), SUS(-5)], scale: MINOR, perc: 'synth', arp: 'pluck', lead: 'saw',
    bass: { 0: [12, 2], 3: [12, 1], 6: [24, 1], 8: [12, 2], 10: [19, 1], 11: [12, 1], 14: [22, 2] },
    melody: '4.3.4.6.' + '5...4.3.' + '2.3.4.2.' + '1...--0.' },
  glass: { bpm: 128, key: 5, roots: [0, 3, -2, 5], chords: [MAJ_CH(0), MIN_CH(3), MAJ_CH(-2), SUS(5)], scale: MAJOR, perc: 'glitch', arp: 'bell', lead: 'glass',
    bass: { 0: [12, 3], 3: [19, 1], 6: [12, 2], 8: [12, 1], 10: [24, 1], 12: [19, 2], 14: [17, 2] },
    melody: '7.5.4.2.' + '4...5.7.' + '9.7.5.4.' + '5...--4.' },
  violet: { bpm: 132, key: -3, roots: [0, -2, -4, -2], chords: [MIN_CH(0), MAJ_CH(-2), MAJ_CH(-4), MAJ_CH(-2)], scale: DORIAN, perc: 'synth', arp: 'square', lead: 'square',
    bass: { 0: [12, 1], 2: [12, 1], 3: [24, 1], 6: [12, 1], 8: [12, 1], 10: [22, 1], 11: [19, 1], 14: [15, 2] },
    melody: '0.2.3.4.' + '3.2.0...' + '4.5.6.5.' + '4...3.2.' },
  corona: { bpm: 136, key: 2, roots: [0, 1, -2, 0], chords: [MIN_CH(0), MAJ_CH(1), MIN_CH(-2), MIN_CH(0)], scale: PHRYG, perc: 'taiko', arp: 'pluck', lead: 'saw',
    bass: { 0: [12, 1], 1: [12, 1], 3: [12, 1], 6: [13, 2], 8: [12, 1], 9: [12, 1], 11: [19, 1], 14: [15, 2] },
    melody: '4.3.1.0.' + '1...3.4.' + '6.4.3.1.' + '3...--0.' },
  boss: { bpm: 140, key: -1, roots: [0, 0, 1, -2], chords: [MIN_CH(0), MIN_CH(0), MAJ_CH(1), MAJ_CH(-2)], scale: PHRYG, perc: 'taiko', arp: 'square', lead: 'saw', boss: true,
    bass: { 0: [12, 1], 2: [12, 1], 4: [24, 1], 6: [12, 1], 8: [13, 1], 10: [12, 1], 12: [24, 1], 14: [19, 1] },
    melody: '0.1.0.3.' + '4...3.1.' + '0.1.3.4.' + '6...4.3.' },
};
SONGS.title = Object.assign({}, SONGS.glass, { bpm: 112, perc: 'soft', lead: 'glass', arp: 'bell', key: 0 });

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
