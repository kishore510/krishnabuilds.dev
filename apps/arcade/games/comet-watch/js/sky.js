// The calendar and the moon: which night it is on the player's own clock,
// how old the real moon is that night, and what sky that gives. Pure, no
// DOM, tested by scripts/comet-watch.test.mjs.
//
// Tonight's sky follows the real moon. A dark night (new moon) shows the most
// comets on the widest field; a moonlit night (full moon) washes the faint
// ones out, so the field is small. Everyone gets the same sky on the same date.

// Night 1 is 1 January 2024 on the player's own calendar. Built from UTC
// midnights of the local date, so a clock change never moves a night.
const EPOCH = Date.UTC(2024, 0, 1);
export function dayNumber(d) {
  d = d || new Date();
  return Math.floor((Date.UTC(d.getFullYear(), d.getMonth(), d.getDate()) - EPOCH) / 864e5) + 1;
}
export function dateOf(day) { return new Date(EPOCH + (day - 1) * 864e5); } // a UTC date: read with getUTC*
const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
export function dayLabel(day) { const d = dateOf(day); return `${d.getUTCDate()} ${MONTHS[d.getUTCMonth()]} ${d.getUTCFullYear()}`; }

// The synodic month, and a known new moon (6 Jan 2000, 18:14 UTC), counted
// in our nights. A night is read at 22:00 UTC, about when people look up.
export const SYNODIC = 29.530588853;
const REF_NEW = (Date.UTC(2000, 0, 6, 18, 14) - EPOCH) / 864e5 + 1; // as a (negative) night number
const at = (day) => day + 22 / 24;
// days since the last new moon, 0 to 29.53
export function moonAge(day) { const a = (at(day) - REF_NEW) % SYNODIC; return a < 0 ? a + SYNODIC : a; }
// how much of the moon is lit, 0 (new) to 1 (full)
export function illumination(day) { return (1 - Math.cos((2 * Math.PI * moonAge(day)) / SYNODIC)) / 2; }
// which moon cycle (lunation) a night belongs to; nights of one cycle share it
export function lunation(day) { return Math.floor((at(day) - REF_NEW) / SYNODIC); }
export function lunationNights(day) {
  const L = lunation(day), out = [];
  let d = day; while (lunation(d - 1) === L) d--;
  for (; lunation(d) === L; d++) out.push(d);
  return out;
}
const PHASES = ['New moon', 'Waxing crescent', 'First quarter', 'Waxing gibbous', 'Full moon', 'Waning gibbous', 'Last quarter', 'Waning crescent'];
export function phaseName(day) { return PHASES[Math.floor((moonAge(day) / SYNODIC) * 8 + 0.5) % 8]; }
export const waxing = (day) => moonAge(day) < SYNODIC / 2;

// The four skies, darkest first. A field's density rises as the sky darkens.
export const FIELDS = {
  dark: { id: 'dark', name: 'Dark sky', cols: 11, rows: 16, comets: 36, song: 'dark' },
  deep: { id: 'deep', name: 'Deep field', cols: 10, rows: 14, comets: 26, song: 'deep' },
  half: { id: 'half', name: 'Half-moon sky', cols: 9, rows: 12, comets: 18, song: 'half' },
  moon: { id: 'moon', name: 'Moonlit sky', cols: 8, rows: 10, comets: 12, song: 'moon' },
};
export function fieldFor(day) {
  const k = illumination(day);
  return k < 0.15 ? FIELDS.dark : k < 0.5 ? FIELDS.deep : k < 0.85 ? FIELDS.half : FIELDS.moon;
}
// Free watch: any of the four, any time, with best times.
export const FREE = ['moon', 'half', 'deep', 'dark'];

// tonight's seed: the same sky for everyone on the same date
export function nightSeed(day) { return (Math.imul(day, 2654435761) ^ 0x5bd1e995) >>> 0; }

// Every sky you clear has one great comet, named for it. The name and look
// follow from the sky's seed, so they never need saving.
const A = ['Ves', 'Or', 'Ila', 'Tam', 'Kes', 'Mir', 'Al', 'Sor', 'Une', 'Pel', 'Dra', 'Cor', 'Hal', 'Ny', 'Ari', 'Zel', 'Bru', 'Lio', 'Fen', 'Oss'];
const B = ['an', 'el', 'ir', 'o', 'u', 'ae', 'is', 'en', 'ar', 'ith'];
const C = ['dra', 'mor', 'vel', 'thys', 'nor', 'lis', 'gant', 'ry', 'wen', 'sca', 'dor', 'phe'];
function mix32(s) { s = Math.imul(s ^ (s >>> 16), 0x45d9f3b); s = Math.imul(s ^ (s >>> 16), 0x45d9f3b); return (s ^ (s >>> 16)) >>> 0; }
export function cometOf(seed) {
  const h = mix32(seed >>> 0), h2 = mix32(h + 1), h3 = mix32(h2 + 7);
  const name = A[h % A.length] + B[(h >>> 8) % B.length] + C[(h >>> 16) % C.length];
  return {
    name,
    hue: h2 % 360, // the tail's colour
    tail: 0.6 + ((h2 >>> 10) % 100) / 250, // 0.6 - 1
    twin: (h3 % 5) === 0, // a split tail, one in five
    mark: `${String.fromCharCode(65 + (h3 >>> 4) % 26)}${1 + ((h3 >>> 12) % 24)}`,
  };
}
