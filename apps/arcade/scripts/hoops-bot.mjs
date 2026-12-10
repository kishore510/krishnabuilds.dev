// A bot for Hoops that shoots through the rules' trial(): it searches flicks
// on a copy of the game and takes the best one it finds, then (for the
// sloppy skill) smudges it the way a hurried thumb would. Used by the tests
// and the balance run: node scripts/hoops-bot.mjs
import * as R from '../games/hoops/js/shot.js';
import { COURTS } from '../games/hoops/js/data.js';

// skill: 'sharp' (finds a make and takes the call when it can), 'good'
// (a small wobble), 'sloppy' (a big wobble, ignores calls)
const WOBBLE = { sharp: [0, 0], good: [6, 5], fair: [12, 10], sloppy: [22, 18] };
function mulberry(seed) { let a = seed | 0; return () => { a = (a + 0x6d2b79f5) | 0; let t = Math.imul(a ^ (a >>> 15), a | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }

function value(g, dx, dy, skill) {
  const e = R.trial(g, dx, dy);
  if (!e || e.type !== 'make') return 0;
  return 1 + (e.swish ? 1 : 0) + (skill !== 'sloppy' && e.called ? 3 : 0);
}
// a coarse sweep of flicks, then a finer look around the best
export function pickFlick(g, skill = 'sharp') {
  let best = null, bestV = 0;
  const look = (dx, dy) => { const v = value(g, dx, dy, skill); if (v > bestV) { bestV = v; best = { dx, dy }; } };
  for (let dy = -92; dy >= -208; dy -= 14) for (let dx = -256; dx <= 256; dx += 16) look(dx, dy);
  if (best) { const b = best; for (let dy = b.dy + 10; dy >= b.dy - 10; dy -= 5) for (let dx = b.dx - 12; dx <= b.dx + 12; dx += 4) look(dx, dy); }
  return best || { dx: 0, dy: -140 };
}

// How much of the wind and the hoop's motion each skill allows for: a
// careless thumb aims at where the hoop is now and ignores the flag.
const AWARE = { sharp: 1, good: 1, fair: 0.5, sloppy: 0 };
function naive(g) {
  const c = structuredClone(g); c.court = Object.assign({}, g.court, { move: null }); c.wind = 0;
  return c;
}
export function planFlick(g, skill) {
  const a = AWARE[skill];
  if (a === 1 || (!g.court.move && !g.wind)) return pickFlick(g, skill);
  const n = pickFlick(naive(g), skill);
  if (a === 0) return n;
  const r = pickFlick(g, skill);
  return { dx: n.dx + (r.dx - n.dx) * a, dy: n.dy + (r.dy - n.dy) * a };
}

export function makeBot(skill, seed) {
  const rnd = mulberry(seed * 7 + 3), [wx, wy] = WOBBLE[skill];
  const gauss = () => (rnd() + rnd() + rnd() - 1.5) / 0.5;
  let wait = 0;
  return (g) => {
    if (!R.canShoot(g)) { wait = 0.6 + rnd() * 0.6; return; } // a person's pace: look, then swipe
    if ((wait -= 1 / 120) > 0) return;
    const f = planFlick(g, skill);
    R.flick(g, f.dx + gauss() * wx, f.dy + gauss() * wy);
  };
}

export function play(ci, skill, seed, have = {}) {
  const g = R.newGame({ ci, seed, have });
  const bot = makeBot(skill, seed);
  while (!g.over && g.t < 400) { bot(g); R.step(g); g.events.length = 0; }
  return g;
}

if (import.meta.url === `file://${process.argv[1]}`) {
  const n = +(process.argv[2] || 4);
  for (let ci = 0; ci < COURTS.length; ci++) {
    for (const skill of (process.argv[3] || 'good,fair,sloppy').split(',')) {
      const scores = [], pct = [];
      for (let s = 1; s <= n; s++) { const g = play(ci, skill, s * 13); scores.push(g.score); pct.push(Math.round((100 * g.stats.makes) / Math.max(1, g.stats.shots))); }
      console.log(COURTS[ci].name.padEnd(11), skill.padEnd(6), 'key', String(COURTS[ci].key).padStart(2), 'scores', scores.join(' '), ' make%', pct.join(' '));
    }
  }
}
