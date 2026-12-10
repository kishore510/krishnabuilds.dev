// Plays Burrow Bash rounds headless through the pure rules, at a few skill
// levels, to check the day's difficulty and the Shed's prices.
// node --no-warnings scripts/burrow-bash-bot.mjs [rounds] [skills]
import { newRound, step, bash } from '../games/burrow-bash/js/rules.js';
import { CRITTERS, turnipsFor, MALLETS, ORNAMENTS } from '../games/burrow-bash/js/data.js';

// react: seconds from the pop until the thumb sets off; travel: the thumb's
// flight; gap: least time between taps; prickle: chance of bonking Prickle anyway
export const SKILLS = {
  sharp: { react: 0.24, travel: 0.08, gap: 0.3, prickle: 0.02, wobble: 0.04 },
  good: { react: 0.31, travel: 0.1, gap: 0.36, prickle: 0.06, wobble: 0.06 },
  fair: { react: 0.38, travel: 0.12, gap: 0.44, prickle: 0.15, wobble: 0.08 },
  sloppy: { react: 0.48, travel: 0.15, gap: 0.55, prickle: 0.35, wobble: 0.1 },
};

export function playRound(seed, skill) {
  const sk = SKILLS[skill], R = newRound({ seed }), dt = 1 / 60;
  let ready = 0; const seen = {}, decided = {}; let pending = null;
  let r = seed * 7 + 3; const rand = () => { r = (r * 16807) % 2147483647; return r / 2147483647; };
  while (!R.over) {
    const ev = step(R, dt);
    for (const e of ev) if (e.type === 'pop' || e.type === 'land') { seen[e.i] = R.t + sk.react + (rand() - 0.5) * sk.wobble * 2; decided[e.i] = rand() < sk.prickle; }
    if (pending && R.t >= pending.at) { bash(R, pending.i); pending = null; }
    if (!pending && R.t >= ready) {
      // the critter leaving soonest that the bot has noticed
      let best = -1, left = Infinity;
      R.holes.forEach((h, i) => {
        if (h.s !== 'up' || seen[i] == null || R.t < seen[i]) return;
        if (CRITTERS[h.k].bad && !decided[i]) return;
        const l = (h.k === 'gilt' ? -1 : 0) + h.dur - h.t;
        if (l < left) { left = l; best = i; }
      });
      if (best >= 0) { pending = { i: best, at: R.t + sk.travel }; ready = R.t + sk.gap; }
    }
  }
  return R;
}

if (import.meta.url === `file://${process.argv[1]}`) {
  const n = +(process.argv[2] || 40), skills = (process.argv[3] || 'sharp,good,fair,sloppy').split(',');
  for (const s of skills) {
    const scores = [], st = { bonks: 0, whiffs: 0, escapes: 0, ouches: 0, best: 0 };
    for (let i = 1; i <= n; i++) { const R = playRound(i * 9973, s); scores.push(R.score); for (const k of ['bonks', 'whiffs', 'escapes', 'ouches']) st[k] += R.stats[k]; st.best += R.stats.bestCombo; }
    scores.sort((a, b) => a - b);
    const avg = scores.reduce((a, b) => a + b, 0) / n;
    console.log(`${s.padEnd(7)} avg ${avg.toFixed(0).padStart(5)}  p10 ${scores[Math.floor(n * 0.1)]}  p90 ${scores[Math.floor(n * 0.9)]}  turnips ${turnipsFor(avg)}  bonks ${(st.bonks / n).toFixed(1)} whiffs ${(st.whiffs / n).toFixed(1)} escapes ${(st.escapes / n).toFixed(1)} ouches ${(st.ouches / n).toFixed(1)} bestCombo ${(st.best / n).toFixed(1)}`);
  }
  const all = [...MALLETS, ...ORNAMENTS].reduce((a, b) => a + b.cost, 0);
  console.log(`the Shed costs ${all} turnips in all`);
}
