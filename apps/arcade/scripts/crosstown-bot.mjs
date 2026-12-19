// Crosstown bots, for balance: play neighbourhoods through the pure rules in
// games/crosstown/js/cross.js the way three kinds of player would.
//   sharp:  knows 85% of the answers; works out the rest from crossings once
//           half their letters are in
//   steady: knows 65%; needs 60% of the letters; a typo now and then
//   sloppy: knows 40%; needs 75% of the letters; plenty of typos
// When stuck, a bot lights the lantern on the street with the most letters
// in. It names the landmark once it has enough circled letters and knows
// the word (or after every street is lit, from all of them).
// `node scripts/crosstown-bot.mjs` prints a table for each quarter.
import * as X from '../games/crosstown/js/cross.js';
import { QUARTERS, NB } from '../games/crosstown/js/data.js';

export const BOTS = {
  sharp: { know: 0.85, need: 0.5, typo: 0, lm: 0.6 },
  steady: { know: 0.65, need: 0.6, typo: 0.03, lm: 0.75 },
  sloppy: { know: 0.4, need: 0.75, typo: 0.1, lm: 1 },
};
// Plays one puzzle; returns { gold, total, lanterns, wrongs, lm, crossings }.
export function play(puz, bot, seed = 1) {
  const R = X.rng(seed), B = typeof bot === 'string' ? BOTS[bot] : bot;
  const p = X.newPlay(puz), knows = puz.words.map(() => R() < B.know), knowsLm = R() < B.know;
  let lanterns = 0, guard = 0;
  const known = (wi) => puz.words[wi].cells.filter((i) => X.locked(p, i)).length / puz.words[wi].cells.length;
  const tryLm = (final) => {
    if (p.mys.solved) return;
    const have = X.knownCircles(p).length / puz.mys.ans.length;
    if ((knowsLm && have >= B.lm) || (final && R() < 0.85)) X.guessMystery(p, puz.mys.ans);
  };
  while (!p.allLit && guard++ < 500) {
    let moved = false;
    for (let wi = 0; wi < puz.words.length; wi++) {
      if (p.solved.has(wi) || !(knows[wi] || known(wi) >= B.need)) continue;
      for (const i of puz.words[wi].cells) {
        if (X.locked(p, i)) continue;
        const typo = R() < B.typo;
        X.setLetter(p, i, typo ? String.fromCharCode(65 + ((puz.cells[i].charCodeAt(0) - 64) % 26)) : puz.cells[i]);
      }
      if (!p.solved.has(wi)) for (const i of puz.words[wi].cells) if (!X.locked(p, i) && p.fill[i] !== puz.cells[i]) X.setLetter(p, i, puz.cells[i]); // spots the typo and fixes it
      moved = true; tryLm(false);
    }
    if (!moved) {
      let best = -1, bs = -1;
      puz.words.forEach((_, wi) => { if (!p.solved.has(wi) && known(wi) > bs) { bs = known(wi); best = wi; } });
      const cell = puz.words[best].cells.find((i) => !X.locked(p, i) && p.fill[i] !== puz.cells[i]);
      X.lantern(p, cell); lanterns++;
      tryLm(false);
    }
  }
  tryLm(true);
  while (!p.mys.solved) { X.mysteryLantern(p); lanterns++; }
  return { gold: X.goldCount(p), total: puz.words.length, lanterns, wrongs: p.wrongs, lm: X.landmarkGrade(p), crossings: p.crossings, done: X.isDone(p) };
}
export function table() {
  const out = {};
  QUARTERS.forEach((q, qi) => {
    out[q.id] = {};
    for (const b of Object.keys(BOTS)) {
      let gold = 0, total = 0, lan = 0, early = 0, done = 0, runs = 0;
      for (let n = 0; n < NB; n++) for (let s = 1; s <= 25; s++) {
        const r = play(X.neighbourhood(qi, n), b, s * 7919 + n);
        gold += r.gold; total += r.total; lan += r.lanterns; early += r.lm === 3; done += r.done; runs++;
      }
      out[q.id][b] = { gold: Math.round((gold / total) * 100) + '%', lanterns: +(lan / runs).toFixed(1), early: Math.round((early / runs) * 100) + '%', done: done / runs };
    }
  });
  return out;
}
if (import.meta.url === `file://${process.argv[1]}`) {
  const t = table();
  for (const [q, rows] of Object.entries(t)) { console.log(q); console.table(rows); }
}
