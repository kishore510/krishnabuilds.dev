// A folk song per season, plus Open Day's fair tune and the title. Melodies are
// strings of 8th notes over four bars: a digit is an index into `scale`, '.'
// holds, '-' rests. Keys are semitones from C. `arp` is the pluck's pattern of
// chord tones (3+ is an octave up), `perc` the kit (plain, jig, rain).
const MAJOR = [0, 2, 4, 7, 9, 12, 14, 16, 19, 21];   // pentatonic
const MIXO = [0, 2, 4, 5, 7, 9, 10, 12, 14, 16];
const DORIAN = [0, 2, 3, 5, 7, 9, 10, 12, 14, 15];
const IONIAN = [0, 2, 4, 5, 7, 9, 11, 12, 14, 16];
const MA = (r) => [r, r + 4, r + 7], MI = (r) => [r, r + 3, r + 7], SUS = (r) => [r, r + 5, r + 7];

export const SONGS = {
  spring: { bpm: 104, key: 2, roots: [0, 5, 7, 0], chords: [MA(0), MA(5), MA(7), MA(0)], scale: MAJOR, perc: 'plain', arp: [0, 1, 2, 3, 2, 1, 0, 4],
    bass: { 0: [12, 3], 4: [19, 2], 8: [12, 3], 12: [19, 2] },
    melody: '2.3.4.2.' + '3.5.4...' + '4.3.2.1.' + '2...--0.' },
  rain: { bpm: 96, key: 9, roots: [0, -2, 3, -5], chords: [MI(0), MA(-2), MA(3), SUS(-5)], scale: DORIAN, perc: 'rain', arp: [0, 2, 1, 3, 0, 4, 2, 1],
    bass: { 0: [12, 4], 6: [19, 2], 8: [12, 4], 14: [17, 2] },
    melody: '4...3.2.' + '3.4.5...' + '4.3.2.0.' + '1.......' },
  summer: { bpm: 118, key: 7, roots: [0, 5, 0, 7], chords: [MA(0), MA(5), MA(0), MA(7)], scale: MIXO, perc: 'jig', arp: [0, 1, 2, 4, 2, 1, 3, 2],
    bass: { 0: [12, 2], 3: [19, 1], 4: [12, 2], 8: [12, 2], 11: [17, 1], 12: [19, 2] },
    melody: '4.5.6.4.' + '5.4.2...' + '4.5.6.7.' + '6.4.5...' },
  autumn: { bpm: 100, key: 4, roots: [0, -4, -2, -5], chords: [MI(0), MA(-4), MA(-2), MA(-5)], scale: DORIAN, perc: 'plain', arp: [0, 1, 2, 1, 3, 1, 2, 4],
    bass: { 0: [12, 3], 4: [19, 1], 6: [12, 2], 8: [12, 3], 12: [15, 2], 14: [17, 2] },
    melody: '4.3.4.5.' + '4...2.0.' + '2.3.4.2.' + '1...--0.' },
  show: { bpm: 126, key: 0, roots: [0, 5, 7, 0], chords: [MA(0), MA(5), MA(7), MA(0)], scale: IONIAN, perc: 'jig', arp: [0, 2, 1, 3, 0, 4, 2, 3],
    bass: { 0: [12, 2], 2: [19, 1], 4: [12, 2], 6: [19, 1], 8: [12, 2], 10: [19, 1], 12: [12, 2], 14: [19, 1] },
    melody: '4.4.5.6.' + '7.6.5.4.' + '3.4.5.3.' + '4...--4.' },
};
SONGS.title = Object.assign({}, SONGS.spring, { bpm: 96 });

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
