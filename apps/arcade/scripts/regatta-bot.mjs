// Regatta balance bot: sails whole seasons with the player's boat on
// autopilot at a given skill and prints the season standings.
//   node --no-warnings scripts/regatta-bot.mjs [skill,skill,...] [seeds]
// Skill 1 sails like a sharp player; 0.75 a decent one; 0.5 a sloppy one.
import { newRace, step, seasonSpec, autopilot, progressOf } from '../games/regatta/js/race.js';
import { SEASONS, POINTS } from '../games/regatta/js/data.js';

// one race; returns { places: [place per boat], t (yours), dnf, aground,
// stall (the longest time, in seconds, any boat went without gaining 40 px of
// progress round the course), race }
export function sail(spec, skill) {
  const race = newRace(spec);
  if (skill != null) autopilot(race, skill);
  let n = 0, aground = 0, stall = 0;
  const best = race.boats.map(() => ({ p: -Infinity, t: 0 }));
  while (!race.over && n < 60 * 600) {
    step(race); n++;
    for (const e of race.events) if (e.type === 'aground') aground++;
    race.events.length = 0;
    if (race.phase !== 'race') continue;
    race.boats.forEach((b, i) => {
      const p = progressOf(race, b), k = best[i];
      if (b.done || p > k.p + 40) { k.p = Math.max(k.p, p); k.t = race.t; }
      if (race.t - k.t > stall) { stall = race.t - k.t; race.stallBoat = i; }
    });
  }
  const places = [];
  for (const r of race.results) places[r.i] = r.place;
  return { places, t: race.results.find((r) => r.i === 0).t, dnf: race.results.filter((r) => !r.t).length, aground, stall, race };
}

// a whole season; returns the player's final standing (1-4) and race places
export function season(si, skill, seed) {
  const pts = [0, 0, 0, 0], mine = [];
  SEASONS[si].races.forEach((_, ri) => {
    const { places } = sail(seasonSpec(si, ri, seed * 1000 + ri * 17), skill);
    places.forEach((p, i) => { pts[i] += POINTS[p - 1] || 0; });
    mine.push(places[0]);
  });
  const rank = 1 + pts.filter((p, i) => i && p > pts[0]).length;
  return { rank, mine, pts };
}

if (import.meta.url === `file://${process.argv[1]}`) {
  const skills = (process.argv[2] || '1,0.75,0.5').split(',').map(Number);
  const seeds = +(process.argv[3] || 8);
  for (const sk of skills) {
    for (let si = 0; si < SEASONS.length; si++) {
      const ranks = [], wins = [0, 0, 0, 0];
      for (let s = 1; s <= seeds; s++) { const r = season(si, sk, s); ranks.push(r.rank); r.mine.forEach((p) => wins[p - 1]++); }
      const podium = ranks.filter((r) => r <= 3).length;
      console.log(`skill ${sk.toFixed(2)}  ${SEASONS[si].id.padEnd(7)} season ranks ${ranks.join(' ')}  podium ${podium}/${seeds}  race places 1st-4th ${wins.join('/')}`);
    }
  }
}
