// Balance run for Salvo: player bots of three skills against each admiral,
// with the loadout they would have opened by then. Prints win rates.
// node --no-warnings scripts/salvo-bot.mjs [battles] [skills]
import { ADMIRALS } from '../games/salvo/js/data.js';
import * as R from '../games/salvo/js/battle.js';

export const SKILLS = {
  sharp: { hunt: 'density', follow: 1, jitter: 0.03, orders: true },
  fair: { hunt: 'parity', follow: 0.85, jitter: 0.2, orders: true },
  sloppy: { hunt: 'random', follow: 0.5, jitter: 0.6, orders: false },
};
export function loadoutFor(ai) {
  const beaten = {}; ADMIRALS.slice(0, ai).forEach((a) => (beaten[a.id] = true));
  const u = R.unlocks(beaten);
  const pref = ['mortar', 'torpedo', 'twin', 'broadside', 'sonar'].filter((o) => u.orders.includes(o));
  return pref.slice(0, u.slots);
}
export function fight(seed, ai, skill) {
  const r = R.rng(seed * 7919 + 13);
  const B = R.newBattle({ seed, admiral: ai, fleet: R.randomFleet(r, 'spread'), loadout: loadoutFor(ai) });
  let guard = 0;
  while (!B.over && guard++ < 400) {
    const who = B.turn, mv = R.choose(B, who, who === 'p' ? SKILLS[skill] : null);
    if (!R.play(B, who, mv)) throw new Error('illegal move ' + JSON.stringify(mv));
  }
  return B;
}
if (import.meta.url === `file://${process.argv[1]}`) {
  const n = +process.argv[2] || 40, skills = (process.argv[3] || 'sharp,fair,sloppy').split(',');
  for (const sk of skills) {
    const row = ADMIRALS.map((a, ai) => {
      let wins = 0, turns = 0, dares = 0;
      for (let s = 1; s <= n; s++) { const B = fight(s, ai, sk); if (B.winner === 'p') { wins++; if (R.dareMet(B)) dares++; } turns += B.p.stats.turns; }
      return `${a.id} ${Math.round((100 * wins) / n)}% (${(turns / n).toFixed(0)}t, dare ${dares})`;
    });
    console.log(sk.padEnd(7), row.join(' | '));
  }
}
