// A song per band of the tree. Melodies are strings of 8th notes over four
// bars: a digit is an index into `scale`, '.' holds, '-' rests. Keys are
// semitones from C. `arp` is the marimba's pattern of chord tones (3+ is an
// octave up), `perc` the kit (sticks, drums, hush), `voice` mallet or bell.
const MAJOR = [0, 2, 4, 7, 9, 12, 14, 16, 19, 21];   // pentatonic
const LYD = [0, 2, 4, 6, 7, 9, 11, 12, 14, 16];
const DORIAN = [0, 2, 3, 5, 7, 9, 10, 12, 14, 15];
const MINOR = [0, 2, 3, 5, 7, 8, 10, 12, 14, 15];
const MA = (r) => [r, r + 4, r + 7], MI = (r) => [r, r + 3, r + 7], SUS = (r) => [r, r + 5, r + 7], ADD = (r) => [r, r + 2, r + 7];

export const SONGS = {
  gully: { bpm: 100, key: 7, roots: [0, 5, -3, 2], chords: [MA(0), MA(5), MI(-3), SUS(2)], scale: MAJOR, perc: 'sticks', voice: 'mallet', arp: [0, 1, 2, 3, 2, 1, 0, 4],
    bass: { 0: [12, 3], 3: [19, 1], 6: [12, 2], 8: [12, 2], 11: [17, 1], 14: [19, 2] },
    melody: '2.3.4...' + '5.4.2.3.' + '1...2.1.' + '0...--3.' },
  canopy: { bpm: 112, key: 2, roots: [0, 7, 9, 5], chords: [ADD(0), MA(7), MI(9), MA(5)], scale: LYD, perc: 'sticks', voice: 'bell', arp: [0, 2, 1, 3, 0, 4, 2, 3],
    bass: { 0: [12, 2], 2: [19, 1], 4: [12, 1], 6: [24, 1], 8: [12, 2], 10: [19, 1], 12: [17, 2], 14: [14, 2] },
    melody: '4.5.7.5.' + '4...2.4.' + '5.7.8.7.' + '5...--4.' },
  mist: { bpm: 92, key: 4, roots: [0, 5, 3, -2], chords: [MI(0), SUS(5), MA(3), MA(-2)], scale: DORIAN, perc: 'hush', voice: 'bell', arp: [0, 1, 2, 4, 2, 1, 3, 1],
    bass: { 0: [12, 4], 6: [19, 2], 8: [12, 4], 14: [15, 2] },
    melody: '4...3.2.' + '3...--1.' + '2.3.4.5.' + '4.......' },
  storm: { bpm: 124, key: 9, roots: [0, -4, -2, -5], chords: [MI(0), MA(-4), MA(-2), SUS(-5)], scale: MINOR, perc: 'drums', voice: 'mallet', arp: [0, 1, 2, 1, 3, 1, 2, 4],
    bass: { 0: [12, 1], 2: [12, 1], 3: [24, 1], 6: [12, 1], 8: [12, 1], 10: [19, 1], 11: [22, 1], 14: [19, 2] },
    melody: '4.3.4.6.' + '5...4.2.' + '3.4.5.3.' + '2...--0.' },
  stars: { bpm: 104, key: 5, roots: [0, 9, 5, 7], chords: [MA(0), MI(9), MA(5), SUS(7)], scale: MAJOR, perc: 'hush', voice: 'bell', arp: [0, 2, 4, 2, 1, 3, 2, 3],
    bass: { 0: [12, 3], 4: [19, 2], 8: [12, 3], 12: [17, 2], 14: [19, 2] },
    melody: '5.6.7...' + '6.5.3...' + '4.5.6.5.' + '3.......' },
};
SONGS.title = Object.assign({}, SONGS.gully, { bpm: 92 });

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
