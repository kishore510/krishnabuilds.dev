// Plays whole nights of Chop Stall headless, through the pure rules, to check
// the balance. A bot swipes at things near the top of their arc; `gap` is
// how long it needs between swipes, `aim` how far off the middle it cuts,
// `misread` how often it chops something without checking the tickets, and
// `zig` how many extra swipes it manages on something being diced.
//   node --no-warnings scripts/chop-stall-bot.mjs [nights] [bots] [menu]
import * as R from '../games/chop-stall/js/rules.js';
import { DT, DISHES, menuFor } from '../games/chop-stall/js/data.js';

export const BOTS = {
  sharp:  { gap: 0.14, aim: 4,  misread: 0.02, zig: 3, eggs: 0.98 },
  good:   { gap: 0.25, aim: 8,  misread: 0.06, zig: 2, eggs: 0.9 },
  fair:   { gap: 0.4,  aim: 12, misread: 0.14, zig: 2, eggs: 0.75 },
  sloppy: { gap: 0.6,  aim: 18, misread: 0.35, zig: 1, eggs: 0.5 },
};
export function play(bot, { menu, seed = 1, H = 700 } = {}) {
  const s = R.newNight({ menu, seed, H });
  const rnd = R.rng(seed * 7 + 3);
  let cd = 0, dicing = null, zigs = 0;
  const swipeAt = (p) => {
    const a = (rnd() - 0.5) * 1.2, ox = (rnd() - 0.5) * 2 * bot.aim, oy = (rnd() - 0.5) * 2 * bot.aim;
    const dx = Math.cos(a) * 38, dy = Math.sin(a) * 38, x = p.x + ox, y = p.y + oy;
    R.beginSwipe(s);
    for (let i = 0; i < 6; i++) R.cutSegment(s, x - dx + (2 * dx * i) / 6, y - dy + (2 * dy * i) / 6, x - dx + (2 * dx * (i + 1)) / 6, y - dy + (2 * dy * (i + 1)) / 6, 0.004);
  };
  while (!s.over) {
    R.step(s); s.events.length = 0; cd -= DT;
    if (cd > 0) continue;
    const H0 = s.H - 140, air = s.items.filter((p) => p.mode === 'air' && p.cool <= 0 && p.y < H0 && p.y > 200);
    // keep at something being diced while the bot can still manage it
    if (dicing && !dicing.served && zigs < bot.zig) {
      const p = air.find((q) => q.lot === dicing && q.frac > 0.1);
      if (p) { swipeAt(p); zigs++; cd = bot.gap * 0.6; continue; }
    }
    dicing = null;
    const ripe = air.filter((p) => p.lot.cuts === 0 && p.vy > -260);
    const eggs = ripe.filter((p) => p.ing === 'egg' && R.openLine(s, 'egg', true));
    if (eggs.length && rnd() < bot.eggs) { const p = eggs[0]; R.beginSwipe(s); R.tap(s, p.x, p.y); cd = bot.gap; continue; }
    const want = ripe.filter((p) => p.ing !== 'egg' && R.openLine(s, p.ing, false));
    const any = ripe.filter((p) => p.ing !== 'egg' || rnd() < 0.2);
    if (!ripe.length) continue;
    // a misread is a decision, made once per look at what's in the air
    const tgt = rnd() < bot.misread ? any[0] : want[0];
    if (!tgt) { cd = bot.gap * 0.5; continue; }
    swipeAt(tgt);
    if (tgt.lot.target && tgt.lot.target.l.cut === 'dice' && !tgt.lot.served) { dicing = tgt.lot; zigs = 0; }
    cd = bot.gap;
  }
  return { coins: s.coins, tickets: s.servedTickets, walks: s.walks, waste: s.waste, chain: s.bestChain, why: s.why, t: Math.round(s.t) };
}
if (import.meta.url === `file://${process.argv[1]}`) {
  const nights = +process.argv[2] || 6, bots = (process.argv[3] || 'sharp,good,fair,sloppy').split(',');
  for (const fame of [0, 800, 4600]) {
    const menu = menuFor(fame);
    console.log(`menu at fame ${fame}: ${menu.length} dishes`);
    for (const b of bots) {
      const rs = Array.from({ length: nights }, (_, i) => play(BOTS[b], { menu, seed: i + 1 }));
      const avg = (k) => Math.round(rs.reduce((a, r) => a + r[k], 0) / rs.length);
      console.log(`  ${b.padEnd(7)} takings ${avg('coins')} tickets ${avg('tickets')} walks ${avg('walks')} waste ${avg('waste')} chain ${Math.max(...rs.map((r) => r.chain))} shut early ${rs.filter((r) => r.why === 'walked').length}/${nights}`);
    }
  }
}
