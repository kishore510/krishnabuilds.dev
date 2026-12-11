// Balance check for Willow: bots of different skill play every fixture of
// the summer (and a run of daily Super Overs) many times and report how
// often they win the chase, with the share of balls caught, bowled, dotted
// and hit for four or six.
//   node --no-warnings scripts/willow-bot.mjs [games] [skills]
// e.g. node --no-warnings scripts/willow-bot.mjs 200 sharp,good,fair,sloppy
import { FIXTURES } from '../games/willow/js/data.js';
import { newMatch, nextBall, playShot, botInput, rng, dailyFixture } from '../games/willow/js/rules.js';

// sd: timing spread (s); read: how well it reads line and length; aim: thumb wobble (rad)
export const SKILLS = {
  sharp: { sd: 0.03, read: 1, aim: 0.12 },
  good: { sd: 0.045, read: 0.9, aim: 0.2 },
  fair: { sd: 0.065, read: 0.6, aim: 0.3 },
  sloppy: { sd: 0.1, read: 0.3, aim: 0.5 },
};

export function playMatch(fixture, skill, seed) {
  const m = newMatch({ fixture, seed });
  const r = rng(seed * 7 + 3);
  const tally = { caught: 0, bowled: 0, dots: 0, fours: 0, sixes: 0 };
  while (!m.done) {
    nextBall(m);
    const o = playShot(m, botInput(m, skill, r));
    if (o.out === 'caught') tally.caught++;
    else if (o.out) tally.bowled++;
    else if (!o.runs) tally.dots++;
    if (o.runs === 4) tally.fours++;
    if (o.runs === 6) tally.sixes++;
  }
  return { won: m.done === 'won', runs: m.runs, balls: m.balls, tally, stamps: m.stamps };
}

export function table(games, names) {
  const rows = [];
  const fixtures = [...FIXTURES.map((f, i) => ({ label: f.club, fx: i })), { label: 'Super Over (30 days)', daily: true }];
  for (const f of fixtures) {
    const row = { fixture: f.label };
    for (const n of names) {
      let w = 0;
      for (let g = 0; g < games; g++) {
        const fx = f.daily ? dailyFixture(`2026-12-${String((g % 30) + 1).padStart(2, '0')}`) : f.fx;
        if (playMatch(fx, SKILLS[n], 1000 + g).won) w++;
      }
      row[n] = Math.round((100 * w) / games) + '%';
    }
    rows.push(row);
  }
  return rows;
}

if (import.meta.url === `file://${process.argv[1]}`) {
  const games = +(process.argv[2] || 200);
  const names = (process.argv[3] || 'sharp,good,fair,sloppy').split(',');
  console.table(table(games, names));
  // what a match looks like for a good player
  const t = { caught: 0, bowled: 0, dots: 0, fours: 0, sixes: 0 }; let balls = 0;
  for (let g = 0; g < games; g++) for (let i = 0; i < FIXTURES.length; i++) { const r = playMatch(i, SKILLS.good, 500 + g); balls += r.balls; for (const k in t) t[k] += r.tally[k]; }
  console.log('good bot, share of balls:', Object.fromEntries(Object.entries(t).map(([k, v]) => [k, (100 * v / balls).toFixed(1) + '%'])));
}
