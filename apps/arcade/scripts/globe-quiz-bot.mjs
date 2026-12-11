// Headless players for Globe Quiz, for balance checks.
// `node --no-warnings scripts/globe-quiz-bot.mjs [flights]` plays each deck
// with four players on the rules alone. `--page [url]` instead flies real
// flights in headless Chromium through the game's test handle (window.globeQuiz),
// answering, missing and letting the clock run out, and reports any errors.
// Profiles: how likely each player knows a country of tier 1 / 2 / 3, how
// often they guess right among the rest (a near guess is harder: the wrong
// answers are neighbours) and how much of the clock they use.
import * as R from '../games/globe-quiz/js/rules.js';
import { BY_CODE, COUNTRIES } from '../games/globe-quiz/js/countries.js';
import { createRequire } from 'node:module';
const require = createRequire(import.meta.url);

export const PROFILES = {
  expert: { know: [1, 0.97, 0.85], left: 0.75 },
  traveller: { know: [0.97, 0.8, 0.45], left: 0.55 },
  beginner: { know: [0.85, 0.45, 0.15], left: 0.35 },
  guesser: { know: [0, 0, 0], left: 0.2 },
};
// rough centres for the rules (the game takes them from the map)
for (const c of COUNTRIES) if (c.dot) R.CENTRES[c.code] = [c.lon, c.lat];

export function fly(deck, prof, seed) {
  const run = R.newRun(deck, seed), rand = R.rng(seed ^ 0x9e3779b9);
  while (!run.over && run.n < 400) {
    const q = R.nextQuestion(run), t = BY_CODE[q.code].tier;
    let pick;
    if (rand() < prof.know[t - 1]) pick = q.answer;
    else pick = q.options[Math.floor(rand() * 4)]; // a blind guess among four
    R.answer(run, pick, prof.left * (0.6 + rand() * 0.8));
  }
  return run;
}

async function page(url) {
  const { chromium } = require('playwright');
  const b = await chromium.launch(), p = await b.newPage({ viewport: { width: 390, height: 844 } });
  const errs = []; p.on('pageerror', (e) => errs.push(String(e))); p.on('console', (m) => { if (m.type() === 'error' && !/play|501/.test(m.text())) errs.push(m.text()); });
  await p.goto(url); await p.waitForTimeout(600);
  for (const deck of ['capitals', 'flags', 'places', 'tour']) {
    await p.evaluate((d) => { const g = window.globeQuiz; for (let i = 0; i < 30; i++) g.SAVE.stamps[['fr', 'de', 'it', 'es', 'pt', 'gb', 'ie', 'nl', 'be', 'ch', 'at', 'pl', 'se', 'no', 'fi', 'dk', 'is', 'gr', 'tr', 'eg', 'ma', 'za', 'ke', 'ng', 'in', 'cn', 'jp', 'kr', 'au', 'nz'][i]] = 2; g.startFlight(d, 42); }, deck);
    let answered = 0, timeouts = 0;
    for (let i = 0; i < 400; i++) {
      const st = await p.evaluate(() => { const g = window.globeQuiz; return { phase: g.S.phase, screen: g.app.screen, n: g.S.run && g.S.run.n, over: g.S.run && g.S.run.over }; });
      if (st.screen === 'result') break;
      if (st.phase === 'ask') {
        // right for 14 questions, then one clock run out, then misses
        if (answered === 14 && !timeouts) { timeouts++; await p.waitForTimeout(12500); continue; }
        await p.evaluate((wrong) => { const g = window.globeQuiz; g.choose(wrong ? (g.right() + 1) % 4 : g.right()); }, answered >= 14);
        answered++;
      } else await p.evaluate(() => window.globeQuiz.skip());
      await p.waitForTimeout(150);
    }
    const r = await p.evaluate(() => { const g = window.globeQuiz; return { screen: g.app.screen, right: g.S.run.right, score: g.S.run.score, km: g.S.run.km, lives: g.S.run.lives, best: g.SAVE.best }; });
    console.log(deck.padEnd(9), JSON.stringify({ screen: r.screen, right: r.right, score: r.score, km: r.km, lives: r.lives }));
    await p.evaluate(() => window.globeQuiz.openTitle());
  }
  console.log('errors:', errs.length ? errs : 'none');
  await b.close();
}

if (process.argv[1] && process.argv[1].endsWith('globe-quiz-bot.mjs')) {
  if (process.argv[2] === '--page') await page(process.argv[3] || 'http://localhost:8080/games/globe-quiz/');
  else {
    const N = +process.argv[2] || 400;
    for (const deck of R.DECK_ORDER) {
      for (const [name, prof] of Object.entries(PROFILES)) {
        let stops = 0, score = 0, max = 0;
        for (let s = 0; s < N; s++) { const run = fly(deck, prof, s * 7919 + 1); stops += run.right; score += run.score; max = Math.max(max, run.right); }
        console.log(`${deck.padEnd(9)} ${name.padEnd(10)} stops ${(stops / N).toFixed(1).padStart(5)}  max ${String(max).padStart(3)}  score ${Math.round(score / N).toString().padStart(6)}`);
      }
    }
  }
}
