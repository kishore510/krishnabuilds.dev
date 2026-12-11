// Headless bots for Brick Breaker: they play whole nights through the pure
// rules and report how far they get. `node --no-warnings
// scripts/brick-breaker-bot.mjs [nights]`. Each bot predicts where the
// lowest falling ember meets the board (rails reflected, crates ignored),
// then sets the board so the ember comes off it towards the crates that are
// left; skill is how often it looks again, how far off its guess is (normally distributed) and how
// much it bothers to aim. They catch gifts when it is safe and take a charm
// at random. `play(r, skill)` is exported for the test.
import * as R from '../games/brick-breaker/js/rules.js';
import { W, FRAME, EMBER, DT, WALLS, CHARMS } from '../games/brick-breaker/js/data.js';

export const SKILLS = {
  sharp: { look: 0.04, err: 5, aim: 1, gifts: true, lapse: 0.002 },
  good: { look: 0.08, err: 8, aim: 0.7, gifts: true, lapse: 0.008 },
  fair: { look: 0.12, err: 11, aim: 0.4, gifts: false, lapse: 0.015 },
  sloppy: { look: 0.18, err: 15, aim: 0, gifts: false, lapse: 0.03 },
};
// where an ember reaches the board's height, bouncing off the rails
export function landingX(r, e) {
  if (e.vy <= 0) return null;
  const t = (r.board.y - EMBER.r - e.y) / e.vy;
  if (t < 0) return e.x;
  const lo = FRAME + EMBER.r, hi = W - FRAME - EMBER.r, span = hi - lo;
  let x = e.x + e.vx * t - lo;
  x = ((x % (2 * span)) + 2 * span) % (2 * span);
  return lo + (x > span ? 2 * span - x : x);
}
const gauss = (rand) => Math.sqrt(-2 * Math.log(rand() || 1e-9)) * Math.cos(2 * Math.PI * rand());
function aimRel(r) {
  // send the ember towards the middle of what is left
  let sx = 0, n = 0;
  for (const row of r.grid) for (const b of row) if (b && b.k !== '#') { sx += b.x + b.w / 2; n++; }
  if (!n) return 0;
  return Math.max(-0.7, Math.min(0.7, (sx / n - r.board.x) / 160));
}
export function play(r, skill, rand, maxT = 600, oneWall = false) {
  const S = SKILLS[skill];
  let next = 0, target = W / 2, wallStart = r.t;
  const unlocked = Object.fromEntries(CHARMS.map((c) => [c.id, true]));
  while (!r.over && r.t < maxT) {
    if (r.state === 'clear') {
      if (oneWall) break;
      if (R.stallAfter(r.wall)) { const o = R.charmsOffered(r, unlocked); if (o.length) R.pickCharm(r, o[Math.floor(rand() * o.length)]); }
      R.nextWall(r); wallStart = r.t;
      continue;
    }
    if (r.t - wallStart > 240) return { stuck: r.wall };
    if (r.t >= next) {
      // now and then a player looks away (more often with several embers in play)
      next = r.t + S.look + (rand() < S.lapse * r.embers.length ? 0.45 : 0);
      let best = null, bt = 1e9;
      for (const e of r.embers) if (!e.held && e.vy > 0) { const t = (r.board.y - e.y) / e.vy; if (t < bt) { bt = t; best = e; } }
      if (best) {
        // a guess is worse the faster and the more sideways the ember moves
        const k = 1 + Math.abs(best.vx) / 400 + Math.max(0, R.speedOf(r) - 300) / 400;
        const lx = landingX(r, best) + gauss(rand) * S.err * k;
        target = lx - aimRel(r) * S.aim * (r.board.w / 2) * 0.9;
      } else if (S.gifts && r.gifts.length) {
        target = r.gifts.reduce((a, g) => (g.y > a.y ? g : a)).x;
      } else if (r.embers.some((e) => e.held)) {
        target = r.board.x + (rand() - 0.5) * 30;
      }
      // a gift close above the board, and time to spare: catch it
      if (S.gifts && best && bt > 0.6) { const g = r.gifts.find((g) => r.board.y - g.y < 90); if (g) target = g.x; }
    }
    R.setBoard(r, target);
    if (r.embers.some((e) => e.held && (e.serve ? r.t - wallStart > 0.4 || r.wt > 0.4 : e.heldT > 0.3))) R.launch(r);
    R.step(r);
    r.events.length = 0;
  }
  return { wall: r.wall + (r.won ? 1 : 0), won: r.won, score: r.score, t: r.t, stats: r.stats };
}
// every wall on its own with the sharp bot: how long it takes to clear
export function wallTimes(seeds = 4) {
  const out = [];
  for (let w = 0; w < WALLS.length; w++) {
    const ts = [];
    for (let i = 0; i < seeds; i++) {
      const r = R.newRun({ seed: 31 + i * 7 + w, H: 640, wall: w }); r.lives = 99;
      const rand = R.rng(5 + i);
      play(r, 'sharp', rand, 400, true);
      ts.push(r.state === 'clear' ? r.wt : Infinity);
    }
    out.push({ w, name: WALLS[w].name, mean: ts.reduce((a, b) => a + b, 0) / seeds, max: Math.max(...ts) });
  }
  return out;
}
if (import.meta.url === `file://${process.argv[1]}`) {
  const N = +process.argv[2] || 8;
  if (process.argv[3] === 'walls') { for (const x of wallTimes()) console.log(String(x.w).padStart(2), x.name.padEnd(16), 'mean', x.mean.toFixed(0) + 's', 'max', x.max.toFixed(0) + 's'); process.exit(0); }
  for (const enc of [false, true]) for (const sk of Object.keys(SKILLS)) {
    const res = [];
    for (let i = 0; i < N; i++) {
      const rand = R.rng(1000 + i), r = R.newRun({ seed: 77 + i * 13, H: 640, encore: enc });
      res.push(play(r, sk, rand, 2400));
    }
    const walls = res.map((x) => (x.stuck !== undefined ? `stuck@${x.stuck}` : x.won ? 'WON' : x.wall - (enc ? WALLS.length : 0))).join(' ');
    const avg = res.reduce((a, x) => a + ((x.wall || 0) - (enc ? WALLS.length : 0)), 0) / N;
    console.log(`${(sk + (enc ? '+enc' : '')).padEnd(11)} walls cleared: ${walls}  (avg ${avg.toFixed(1)} of ${WALLS.length}, ${res.filter((x) => x.won).length}/${N} won)  night ${(res.reduce((a, x) => a + x.t, 0) / N / 60).toFixed(1)} min`);
  }
}
