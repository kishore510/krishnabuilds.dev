// Region songs for Trebuchet: a drone, a plucked lute, frame drums and a fife.
// Melodies are strings of 8th notes over four bars: a digit is an index into
// `scale`, '.' holds, '-' rests. Keys are semitones from D.
const DORIAN = [0, 2, 3, 5, 7, 9, 10, 12, 14, 15];
const MIXO = [0, 2, 4, 5, 7, 9, 10, 12, 14, 16];
const AEOL = [0, 2, 3, 5, 7, 8, 10, 12, 14, 15];
const PHRYG = [0, 1, 3, 5, 7, 8, 10, 12, 13, 15];
const MAJ = (r) => [r, r + 4, r + 7];
const MIN = (r) => [r, r + 3, r + 7];

export const SONGS = {
  meadow: { bpm: 100, key: 0, scale: MIXO, roots: [0, 0, -2, 5], chords: [MAJ(0), MAJ(0), MAJ(-2), MAJ(5)],
    melody: '4.5.4.2.' + '0...2.4.' + '5.4.2.1.' + '2...--0.' },
  autumn: { bpm: 96, key: 2, scale: DORIAN, roots: [0, 3, 5, 0], chords: [MIN(0), MAJ(3), MAJ(5), MIN(0)],
    melody: '0.2.3.4.' + '5...4.3.' + '4.3.2.0.' + '1...--0.' },
  marsh: { bpm: 88, key: -3, scale: AEOL, roots: [0, -4, -2, 0], chords: [MIN(0), MAJ(-4), MAJ(-2), MIN(0)],
    melody: '4...3.2.' + '0...2.3.' + '4.5.4.2.' + '3...--2.' },
  coast: { bpm: 104, key: 5, scale: MIXO, roots: [0, 5, -2, 0], chords: [MAJ(0), MAJ(5), MAJ(-2), MAJ(0)],
    melody: '0.2.4.5.' + '4...2.0.' + '2.4.5.6.' + '4...--4.' },
  snow: { bpm: 92, key: -5, scale: DORIAN, roots: [0, -2, 3, -2], chords: [MIN(0), MAJ(-2), MAJ(3), MAJ(-2)],
    melody: '7...5.4.' + '3...4.5.' + '4.3.2.0.' + '2...--3.' },
  ember: { bpm: 108, key: 1, scale: PHRYG, roots: [0, 1, 0, -2], chords: [MIN(0), MAJ(1), MIN(0), MAJ(-2)],
    melody: '0.1.0.3.' + '4...3.1.' + '0.1.3.4.' + '5...4.3.' },
};
SONGS.title = Object.assign({}, SONGS.meadow, { bpm: 92 });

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
