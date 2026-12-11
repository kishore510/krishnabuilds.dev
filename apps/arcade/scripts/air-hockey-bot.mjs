// Headless bots for Air Hockey: they play whole league seasons through the
// pure rules, as the bottom side, with the rivals' own AI. A bot is that
// same AI with a player's skill: how late it sees the puck, how far off its
// aim is, how fast its thumb moves, how many rails it can read.
// `node --no-warnings scripts/air-hockey-bot.mjs [seasons] [bots]`, e.g.
// `node --no-warnings scripts/air-hockey-bot.mjs 2 sharp,good,fair,sloppy`.
// `play(bot, tier, seed)` is exported for the test.
import * as R from '../games/air-hockey/js/rules.js';
import * as Lg from '../games/air-hockey/js/league.js';
import { RIVALS, TIERS, aiFor } from '../games/air-hockey/js/data.js';

const BASE = { home: 56, reach: 0.8, cover: 0.75, style: { straight: 0.55, bank: 0.3, curl: 0.15 }, wait: 0, predict: 0.3 };
export const BOTS = {
  sharp: { ...BASE, react: 0.14, jitter: 12, speed: 2000, strike: 1500, banks: 2 },
  good: { ...BASE, react: 0.2, jitter: 22, speed: 1800, strike: 1400, banks: 1 },
  fair: { ...BASE, react: 0.26, jitter: 34, speed: 1500, strike: 1200, banks: 1 },
  sloppy: { ...BASE, react: 0.33, jitter: 48, speed: 1200, strike: 1000, banks: 0, style: { straight: 1 } },
};
export function match(bot, rival, tier, seed) {
  const m = R.newMatch({ table: RIVALS.find((r) => r.id === rival).table, seed, ai: [BOTS[bot], aiFor(rival, tier)] });
  while (!m.over) { R.step(m); m.events.length = 0; }
  return m;
}
// a whole season in one tier: where the bot finishes and on how many points
export function play(bot, tier, seed) {
  const se = Lg.newSeason(tier, seed);
  const games = [];
  for (const r of RIVALS) { const m = match(bot, r.id, tier, seed * 101 + games.length); Lg.playRound(se, m.score[0], m.score[1]); games.push(`${r.id} ${m.score[0]}-${m.score[1]}`); }
  return { pos: Lg.position(se), pts: se.table.you.pts, games };
}

if (import.meta.url === `file://${process.argv[1]}`) {
  const n = +(process.argv[2] || 2), bots = (process.argv[3] || 'sharp,good,fair,sloppy').split(',');
  for (const b of bots) for (let t = 0; t < TIERS.length; t++) {
    const rows = [];
    for (let s = 1; s <= n; s++) { const r = play(b, t, s); rows.push(`${r.pos}${['st', 'nd', 'rd'][r.pos - 1] || 'th'} ${r.pts}pts [${r.games.join(', ')}]`); }
    console.log(`${b.padEnd(6)} ${TIERS[t].name.padEnd(15)} ${rows.join('  |  ')}`);
  }
}
