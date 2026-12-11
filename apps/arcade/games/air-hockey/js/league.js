// The league, pure (no DOM): six sides (you and the five rivals), five
// rounds, everyone plays everyone once. You meet the rivals in fixture order
// on their home tables; the other two games each round are played out by
// `simulate` from the rivals' power and the tier. Three points for a win,
// one for a draw; ties split on goal difference, then goals scored.
import { RIVALS, PTS } from './data.js';
import { rng } from './rules.js';

export const SIDES = ['you', ...RIVALS.map((r) => r.id)];

// a round-robin by the circle method, ordered so you meet rival n in round n
export function fixtures() {
  const n = SIDES.length, rot = SIDES.slice(1), rounds = [];
  for (let r = 0; r < n - 1; r++) {
    const line = [SIDES[0], ...rot], games = [];
    for (let k = 0; k < n / 2; k++) games.push([line[k], line[n - 1 - k]]);
    rounds.push(games);
    rot.unshift(rot.pop());
  }
  const order = RIVALS.map((rv) => rounds.find((g) => g.some(([a, b]) => (a === 'you' && b === rv.id) || (b === 'you' && a === rv.id))));
  return order.map((games) => games.map(([a, b]) => (b === 'you' ? [b, a] : [a, b])));
}
export function newSeason(tier, seed) {
  const table = Object.fromEntries(SIDES.map((s) => [s, { p: 0, w: 0, d: 0, l: 0, gf: 0, ga: 0, pts: 0 }]));
  return { tier, seed: seed >>> 0 || 1, round: 0, table, results: [] };
}
export function opponent(season) { return RIVALS[season.round] ? RIVALS[season.round].id : null; }
function record(t, a, b, ga, gb) {
  const A = t[a], B = t[b];
  A.p++; B.p++; A.gf += ga; A.ga += gb; B.gf += gb; B.ga += ga;
  if (ga > gb) { A.w++; B.l++; A.pts += PTS.win; }
  else if (gb > ga) { B.w++; A.l++; B.pts += PTS.win; }
  else { A.d++; B.d++; A.pts += PTS.draw; B.pts += PTS.draw; }
}
const POWER = Object.fromEntries(RIVALS.map((r) => [r.id, r.power]));
// a rivals' game: each side's goals drawn from its power against the other's
export function simulate(a, b, rand) {
  const goals = (x, y) => {
    const mean = Math.max(0.3, 1.3 + (POWER[x] - POWER[y]) * 0.25);
    let g = 0; // Poisson by multiplication
    const L = Math.exp(-mean); let p = 1;
    for (;;) { p *= rand(); if (p < L) break; g++; }
    return Math.min(9, g);
  };
  return [goals(a, b), goals(b, a)];
}
// play out a round: your result plus the other two games
export function playRound(season, gf, ga) {
  const games = fixtures()[season.round];
  if (!games) return season;
  const rand = rng(season.seed * 31 + season.round * 977 + 7);
  const out = [];
  for (const [a, b] of games) {
    let sa, sb;
    if (a === 'you') { sa = gf; sb = ga; } else [sa, sb] = simulate(a, b, rand);
    record(season.table, a, b, sa, sb);
    out.push([a, b, sa, sb]);
  }
  season.results.push(out);
  season.round++;
  return season;
}
export function standings(season) {
  return SIDES.map((id) => ({ id, ...season.table[id] })).sort((x, y) => y.pts - x.pts || (y.gf - y.ga) - (x.gf - x.ga) || y.gf - x.gf || (x.id === 'you' ? -1 : y.id === 'you' ? 1 : 0));
}
export function position(season) { return standings(season).findIndex((r) => r.id === 'you') + 1; }
export function finished(season) { return season.round >= RIVALS.length; }
// the most points you can still reach, and whether the title is already yours or gone
export function outlook(season) {
  const left = RIVALS.length - season.round, st = standings(season);
  const you = season.table.you, maxYou = you.pts + left * PTS.win;
  const others = st.filter((r) => r.id !== 'you');
  const bestOther = Math.max(...others.map((r) => r.pts));
  // rivals also play each other, so a rival's ceiling is its points plus three a game left
  const ceiling = Math.max(...others.map((r) => r.pts + (RIVALS.length - r.p) * PTS.win));
  return { left, clinched: you.pts > ceiling, gone: maxYou < bestOther };
}
