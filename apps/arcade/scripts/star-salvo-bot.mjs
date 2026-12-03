// A pilot bot for Star Salvo's rules (games/star-salvo/js/sim.js), used by
// scripts/star-salvo.test.mjs and by headless browser checks. It steers by
// setting run.input like a finger would. `skill` sets how often it looks
// (react, in steps), how much room it leaves (margin), how far ahead it
// reads shots (look, s), whether it heeds beam telegraphs, and when it
// fires the salvo.
import { W, SHIP } from '../games/star-salvo/js/data.js';
import { shipTop } from '../games/star-salvo/js/sim.js';

export const SKILLS = {
  good: { react: 3, margin: 7, look: 0.42, beams: true, salvoAt: 10, jitter: 0 },
  mid: { react: 9, margin: 3, look: 0.25, beams: true, salvoAt: 18, jitter: 6 },
  sloppy: { react: 16, margin: 0, look: 0.12, beams: false, salvoAt: 99, jitter: 14 },
};

export function makeBot(name, seed = 7) {
  const S = SKILLS[name] || SKILLS.good;
  let n = 0, a = seed >>> 0;
  const rand = () => { a = (a * 1664525 + 1013904223) >>> 0; return a / 4294967296; };
  const prev = new Map();
  return function drive(run) {
    if (n++ % S.react) return;
    const s = run.ship, I = run.input;
    const top = shipTop(run), bot = run.H - SHIP.bottomPad;
    // enemy velocities from the last look
    const evel = new Map();
    for (const e of run.enemies) { const p = prev.get(e.id); if (p) evel.set(e.id, [(e.x - p[0]) / (S.react / 120), (e.y - p[1]) / (S.react / 120)]); }
    prev.clear(); for (const e of run.enemies) prev.set(e.id, [e.x, e.y]);
    const near = run.bullets.filter((b) => Math.abs(b.x - s.x) < 150 && Math.abs(b.y - s.y) < 170);
    const target = pickTarget(run);
    const cands = [[s.x, s.y]];
    for (let k = 0; k < 16; k++) for (const d of [10, 24, 44]) {
      const ang = (k / 16) * Math.PI * 2;
      cands.push([Math.max(12, Math.min(W - 12, s.x + Math.cos(ang) * d)), Math.max(top, Math.min(bot, s.y + Math.sin(ang) * d))]);
    }
    let best = null, bestScore = Infinity;
    for (const [cx, cy] of cands) {
      const dist = Math.hypot(cx - s.x, cy - s.y);
      let score = 0;
      for (const tau of [0.04, 0.1, 0.18, 0.28, 0.4]) {
        if (tau > S.look) break;
        const reach = Math.min(1, (SHIP.maxV * tau) / (dist || 1));
        const px = s.x + (cx - s.x) * reach, py = s.y + (cy - s.y) * reach;
        const w = 1 / (0.3 + tau * 6);
        for (const b of near) {
          const d = Math.hypot(b.x + b.vx * tau - px, b.y + b.vy * tau - py) - b.r - SHIP.coreR;
          if (d < S.margin) score += (S.margin + 1 - d) * 60 * w;
        }
        for (const e of run.enemies) {
          const v = evel.get(e.id) || [0, 0];
          const d = Math.hypot(e.x + v[0] * tau - px, e.y + v[1] * tau - py) - e.r - SHIP.coreR;
          if (d < S.margin + 10) score += (S.margin + 11 - d) * 50 * w;
        }
        if (run.boss) for (const p of run.boss.parts) {
          if (!p.alive) continue;
          const d = Math.hypot(p.x - px, p.y - py) - p.r;
          if (d < 30) score += (30 - d) * 40 * w;
        }
      }
      for (const b of run.beams) {
        const live = b.t >= b.charge, soon = b.charge - b.t < 0.7;
        if (!S.beams && !live) continue;
        if (b.lane ? true : (live || soon)) {
          if (cy > b.y0 && Math.abs(cx - b.x) < b.w / 2 + SHIP.coreR + S.margin + 4) score += live ? 5000 : 900;
        }
      }
      // where it would like to be: under its target, low on the screen
      score += Math.abs(cx - target.x) * 0.25 + Math.abs(cy - (run.H - 120)) * 0.12;
      for (const p of run.pods) if (p.y < cy + 10) score -= Math.max(0, 120 - Math.hypot(p.x - cx, p.y - cy)) * 0.3;
      if (score < bestScore) { bestScore = score; best = [cx, cy]; }
    }
    I.tx = best[0] + (S.jitter ? (rand() - 0.5) * S.jitter : 0);
    I.ty = best[1];
    if (run.meter >= 1 && (near.length >= S.salvoAt || bestScore > 2500)) I.salvo = true;
  };
}
function pickTarget(run) {
  const s = run.ship;
  if (run.boss && run.boss.state === 'fight') {
    const parts = run.boss.parts.filter((p) => p.alive);
    const p = parts.sort((a, b) => Math.abs(a.x - s.x) - Math.abs(b.x - s.x))[0];
    if (p) return p;
  }
  let best = null, bd = Infinity;
  for (const e of run.enemies) {
    if (e.y < 0) continue;
    const d = Math.abs(e.x - s.x) + (e.type === 'carrier' ? -200 : 0);
    if (d < bd) { bd = d; best = e; }
  }
  return best || { x: W / 2, y: 0 };
}
