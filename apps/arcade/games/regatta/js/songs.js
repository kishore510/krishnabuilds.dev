// A song for each venue, with a sea-shanty lilt. `bpm` is the tempo;
// melodies are strings of 8th notes over four bars: a digit is an index
// into `scale`, '.' holds, '-' rests. Keys are semitones from D.
// perc: tamb | shaker | wood | drum. arp: marimba | kalimba | bell | pluck.
// lead: whistle | reed (accordion) | fiddle | glass | flute.
const MINOR = [0, 3, 5, 7, 10, 12, 15, 17, 19, 22];
const MAJOR = [0, 2, 4, 7, 9, 12, 14, 16, 19, 21];
const MIXO = [0, 2, 4, 5, 7, 9, 10, 12, 14, 16];
const DORIAN = [0, 2, 3, 5, 7, 9, 10, 12, 14, 15];
const MIN_CH = (r) => [r, r + 3, r + 7];
const MAJ_CH = (r) => [r, r + 4, r + 7];
const SUS = (r) => [r, r + 5, r + 7];

export const SONGS = {
  harbour: { bpm: 112, key: 0, roots: [0, 5, 7, 0], chords: [MAJ_CH(0), MAJ_CH(5), MAJ_CH(7), MAJ_CH(0)], scale: MAJOR, perc: 'tamb', arp: 'marimba', lead: 'whistle',
    bass: { 0: [12, 3], 4: [19, 2], 8: [12, 3], 12: [19, 2] },
    melody: '2.4.5.4.' + '5.7.5.4.' + '3.4.2.1.' + '0...----' },
  gull: { bpm: 118, key: 2, roots: [0, -2, 3, -2], chords: [MAJ_CH(0), MAJ_CH(-2), MAJ_CH(3), MAJ_CH(-2)], scale: MIXO, perc: 'wood', arp: 'kalimba', lead: 'reed',
    bass: { 0: [12, 2], 3: [19, 1], 6: [12, 2], 8: [12, 2], 11: [17, 1], 14: [19, 2] },
    melody: '4.4.5.7.' + '6.5.4...' + '2.4.5.4.' + '2...0...' },
  turtle: { bpm: 104, key: -3, roots: [0, 5, -3, 7], chords: [MAJ_CH(0), MAJ_CH(5), MIN_CH(-3), SUS(7)], scale: MAJOR, perc: 'shaker', arp: 'bell', lead: 'flute',
    bass: { 0: [12, 3], 3: [19, 1], 6: [24, 2], 8: [12, 2], 11: [16, 1], 14: [19, 2] },
    melody: '4.5.7...' + '5.4.2...' + '4.5.7.8.' + '7...4...' },
  lighthouse: { bpm: 110, key: 0, roots: [0, -4, -2, 0], chords: [MIN_CH(0), MAJ_CH(-4), MAJ_CH(-2), MIN_CH(0)], scale: DORIAN, perc: 'wood', arp: 'pluck', lead: 'fiddle',
    bass: { 0: [12, 2], 3: [12, 1], 4: [24, 1], 6: [19, 2], 8: [12, 2], 11: [19, 1], 12: [15, 2], 14: [17, 2] },
    melody: '0.2.3.4.' + '5.4.3...' + '0.2.3.5.' + '4.3.2...' },
  whale: { bpm: 96, key: -5, roots: [0, -4, -7, -2], chords: [MIN_CH(0), MAJ_CH(-4), MIN_CH(-7), MAJ_CH(-2)], scale: MINOR, perc: 'drum', arp: 'bell', lead: 'glass',
    bass: { 0: [12, 6], 8: [12, 3], 11: [19, 1], 12: [17, 4] },
    melody: '4...3.2.' + '0...--2.' + '3.4.5...' + '4.3.2...' },
  storm: { bpm: 126, key: -1, roots: [0, -2, -4, -5], chords: [MIN_CH(0), MAJ_CH(-2), MAJ_CH(-4), MAJ_CH(-5)], scale: MINOR, perc: 'drum', arp: 'pluck', lead: 'fiddle',
    bass: { 0: [12, 2], 2: [12, 1], 3: [19, 1], 6: [12, 2], 8: [12, 2], 10: [12, 1], 11: [19, 1], 14: [22, 2] },
    melody: '0.0.3.4.' + '5.4.3.2.' + '0.0.3.4.' + '3.2.0...' },
};
SONGS.title = Object.assign({}, SONGS.harbour, { bpm: 100, perc: 'tamb', lead: 'reed', arp: 'kalimba' });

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
