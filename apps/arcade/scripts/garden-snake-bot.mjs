// A headless player for Garden Snake's rules, for balance checks and tests.
// `node --no-warnings scripts/garden-snake-bot.mjs [lives] [profiles]`
// Profiles: sharp (careful, waits for Grand wings), good (Fine wings),
// fair (sometimes slow to see the robin, pupates as soon as it can),
// sloppy (greedy, ignores the robin, now and then turns late).
import { newLife, step, turn, stepTime, underRobin } from '../games/garden-snake/js/rules.js';
import { COLS, ROWS, PLANTS, TWIG_AT } from '../games/garden-snake/js/data.js';

export const PROFILES = {
  sharp: { robin: 1, flood: true, wantLen: 37, pure: 0.62, slip: 0, others: true },
  good: { robin: 1, flood: true, wantLen: 29, pure: 0.6, slip: 0.01, others: true },
  fair: { robin: 0.6, flood: true, wantLen: 0, pure: 0.55, slip: 0.04, others: false },
  sloppy: { robin: 0, flood: false, wantLen: 0, pure: 0, slip: 0.08, others: true },
};
const DIRS = [[1, 0], [-1, 0], [0, 1], [0, -1]];
const key = (x, y) => y * COLS + x;

function blocked(R, sees) {
  const b = new Uint8Array(COLS * ROWS);
  const B = R.body, keepTail = R.grow > 0;
  B.forEach((s, i) => { if (i < B.length - 1 || keepTail) b[key(s.x, s.y)] = 1; });
  if (sees && R.robin && R.robin.s === 'shadow') for (let dx = -1; dx <= 1; dx++) for (let dy = -1; dy <= 1; dy++) { const x = R.robin.x + dx, y = R.robin.y + dy; if (x >= 0 && y >= 0 && x < COLS && y < ROWS) b[key(x, y)] = 2; }
  return b;
}
function bfs(R, b, goal) {
  const h = R.body[0], prev = new Int32Array(COLS * ROWS).fill(-1), q = [key(h.x, h.y)]; prev[q[0]] = q[0];
  for (let qi = 0; qi < q.length; qi++) {
    const k = q[qi], x = k % COLS, y = (k / COLS) | 0;
    if (qi && goal(x, y)) { let c = k; while (prev[c] !== q[0]) c = prev[c]; return { first: c, dist: 0 }; }
    for (const [dx, dy] of DIRS) {
      const nx = x + dx, ny = y + dy; if (nx < 0 || ny < 0 || nx >= COLS || ny >= ROWS) continue;
      const nk = key(nx, ny); if (prev[nk] >= 0 || b[nk]) continue;
      if (qi === 0 && dx === -R.dir.x && dy === -R.dir.y) continue;
      prev[nk] = k; q.push(nk);
    }
  }
  return null;
}
function room(b, x, y, cap) {
  const seen = new Uint8Array(COLS * ROWS), q = [key(x, y)]; seen[q[0]] = 1;
  for (let qi = 0; qi < q.length && q.length < cap; qi++) {
    const k = q[qi], cx = k % COLS, cy = (k / COLS) | 0;
    for (const [dx, dy] of DIRS) { const nx = cx + dx, ny = cy + dy; if (nx < 0 || ny < 0 || nx >= COLS || ny >= ROWS) continue; const nk = key(nx, ny); if (seen[nk] || b[nk]) continue; seen[nk] = 1; q.push(nk); }
  }
  return q.length;
}

export function choose(R, P, rand) {
  const sees = P.robin >= 1 || (P.robin > 0 && rand() < P.robin);
  const b = blocked(R, sees), h = R.body[0];
  const host = R.diet[R.plant] || 0;
  const leafOk = (l) => l.kind === R.plant || (P.others && (host + 0.0) / (R.eaten + 1) >= P.pure);
  const twigNow = R.twig && R.body.length >= P.wantLen;
  const goals = [];
  if (twigNow) goals.push((x, y) => x === R.twig.x && y === R.twig.y);
  goals.push((x, y) => R.leaves.some((l) => l.x === x && l.y === y && leafOk(l)));
  goals.push((x, y) => R.leaves.some((l) => l.x === x && l.y === y));
  // the twig is a wall unless we're going to it
  if (R.twig && !twigNow) b[key(R.twig.x, R.twig.y)] = 1;
  const safe = (k) => !P.flood || room(b, k % COLS, (k / COLS) | 0, R.body.length + 4) >= Math.min(R.body.length + 4, 60);
  for (const g of goals) {
    const p = bfs(R, b, g);
    if (p && safe(p.first)) return [p.first % COLS - h.x, ((p.first / COLS) | 0) - h.y];
  }
  // no safe path: take the move with the most room
  let best = null, bestRoom = -1;
  for (const [dx, dy] of DIRS) {
    if (dx === -R.dir.x && dy === -R.dir.y) continue;
    const nx = h.x + dx, ny = h.y + dy;
    if (nx < 0 || ny < 0 || nx >= COLS || ny >= ROWS || b[key(nx, ny)] === 1) continue;
    const r = room(b, nx, ny, 400); if (r > bestRoom) { bestRoom = r; best = [dx, dy]; }
  }
  return best || [R.dir.x, R.dir.y];
}

export function playLife(seed, profile, opts) {
  const P = PROFILES[profile], rand = (() => { let a = seed * 7 + 3; return () => ((a = (a * 1103515245 + 12345) >>> 0) / 4294967296); })();
  const plant = (opts && opts.plant) || 'nettle';
  const open = (opts && opts.open) || PLANTS.slice(0, 3).map((p) => p.id);
  const R = newLife({ seed, plant, open });
  let guard = 0;
  while (!R.over && guard++ < 20000) {
    if (R.waiting) turn(R, 0, -1);
    if (rand() >= P.slip) { const [dx, dy] = choose(R, P, rand); R.queue.length = 0; turn(R, dx, dy); }
    step(R, stepTime(R) + 1e-9);
  }
  return { score: R.score, why: R.why, len: R.body.length, instar: R.instar, result: R.result || null, stats: R.stats, t: R.t, twig: R.instar >= TWIG_AT };
}

if (typeof process !== 'undefined' && import.meta.url === `file://${process.argv[1]}`) {
  const n = +process.argv[2] || 30, profs = (process.argv[3] || 'sharp,good,fair,sloppy').split(',');
  for (const p of profs) {
    const rs = []; for (let s = 1; s <= n; s++) rs.push(playLife(s, p));
    const avg = (f) => (rs.reduce((a, r) => a + f(r), 0) / rs.length);
    const why = {}; rs.forEach((r) => (why[r.why] = (why[r.why] || 0) + 1));
    const wings = [0, 0, 0, 0]; rs.forEach((r) => r.result && wings[r.result.wings]++);
    const moth = rs.filter((r) => r.result && r.result.moth).length;
    console.log(`${p.padEnd(7)} score ${Math.round(avg((r) => r.score))}  len ${avg((r) => r.len).toFixed(1)}  time ${avg((r) => r.t).toFixed(0)}s  pecks ${avg((r) => r.stats.pecks).toFixed(1)}  ends ${JSON.stringify(why)}  wings S/F/G ${wings.slice(1).join('/')}  moths ${moth}`);
  }
}
