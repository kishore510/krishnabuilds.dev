// Bots that play Trebuchet sieges through the pure rules, for tests and balance.
//   good:   tries every move and action for each squad and every aim for the
//           trebuchet, and keeps whichever leaves the best board after the
//           host's turn (a one-turn look-ahead through preview()).
//   mid:    the same, but a third of its choices are random.
//   sloppy: mostly random, and aims the trebuchet where foes stand now
//           rather than where they are going.
// Run directly for a balance table:  node scripts/trebuchet-bot.mjs
import * as R from '../games/trebuchet/js/rules.js';
import { SIEGES, TILES, FOES, WORKS } from '../games/trebuchet/js/data.js';

export const SKILLS = { good: 0, mid: 0.33, sloppy: 0.75, random: 1 };

export function score(s) {
  if (s.result === 'loss') return -1e6;
  let v = 0;
  for (const t of s.tiles) {
    if (!t.hp) continue;
    if (t.k === 'keep') v += t.hp * 140;
    else if (t.k === 'treb') v += 50 + t.hp * 10;
    else if (t.k === 'granary' || t.k === 'house') v += t.hp * 18;
    else v += t.hp * 7;
  }
  for (const u of s.units) {
    if (u.side === 'us') v += 45 + u.hp * 16;
    else {
      v -= 12 + u.hp * 9 + (FOES[u.k].engine ? 10 : 0);
      if (s.tiles[u.at].inside) v -= 35;
      v -= Math.max(0, 9 - R.dist(u.at, s.keepAt)) * 2;
    }
  }
  return v;
}
const after = (s) => score(R.preview(s).after);

function options(s, u) {
  const out = [{ to: null, act: null }];
  for (const to of [u.at, ...R.reach(s, u).keys()]) {
    const c = R.clone(s), cu = R.unitById(c, u.id);
    if (to !== u.at) R.move(c, u.id, to);
    if (to !== u.at) out.push({ to, act: null });
    for (const t of R.targets(c, cu)) out.push({ to: to === u.at ? null : to, act: t.at });
  }
  return out;
}
function apply(s, id, o) { if (o.to != null) R.move(s, id, o.to); if (o.act != null) R.act(s, id, o.act); }

export function makeBot(skill, seed = 1) {
  const p = SKILLS[skill] ?? skill, rnd = R.rng(seed);
  return function turn(s) {
    if (skill === 'idle') return;
    const order = { pike: 0, archer: 1, mason: 2 };
    const squads = s.units.filter((u) => u.side === 'us').sort((a, b) => order[a.k] - order[b.k] || a.id - b.id);
    for (const u of squads) {
      if (!R.unitById(s, u.id)) continue;
      const opts = options(s, u);
      let pick;
      if (rnd() < p) pick = opts[Math.floor(rnd() * opts.length)];
      else {
        let bv = -Infinity;
        for (const o of opts) { const c = R.clone(s); apply(c, u.id, o); const v = after(c); if (v > bv) { bv = v; pick = o; } }
      }
      apply(s, u.id, pick);
    }
    if (!R.trebReady(s)) return;
    if (rnd() < p) {
      // sloppy aim: at a foe where it stands now
      const foes = s.units.filter((f) => f.side === 'foe' && R.canAim(s, f.at));
      if (foes.length) R.aim(s, foes[Math.floor(rnd() * foes.length)].at, 'stone');
      return;
    }
    let best = null, bv = after(s);
    for (let i = 0; i < R.N; i++) {
      if (!R.canAim(s, i)) continue;
      for (const ammo of ['stone', 'scatter', 'fire']) {
        if (!(s.ammo[ammo] > 0)) continue;
        const c = R.clone(s); R.aim(c, i, ammo);
        const v = after(c) - (ammo === 'stone' ? 0 : 14);
        if (v > bv) { bv = v; best = [i, ammo]; }
      }
    }
    if (best) R.aim(s, best[0], best[1]);
  };
}

export function playSiege(id, skill, { works, seed = 1, maxTurns = 40, onTurn } = {}) {
  const s = R.newSiege(id, { works, seed }), bot = makeBot(skill, seed);
  while (!s.result && s.turn <= maxTurns) { bot(s); if (onTurn) onTurn(s); R.endTurn(s); }
  return s;
}

// works you'd have by the time you reach siege i if you'd kept about `rate` of the seals
export function worksAt(i, rate = 0.67) {
  const seals = Math.floor(i * 3 * rate);
  return Object.fromEntries(WORKS.filter((w) => w.seals <= seals).map((w) => [w.id, true]));
}

if (typeof process !== 'undefined' && import.meta.url === `file://${process.argv[1]}`) {
  const seeds = Array.from({ length: +(process.env.SEEDS || 3) }, (_, i) => i + 1);
  console.log('siege'.padEnd(14), 'skill'.padEnd(7), 'wins', 'keep', 'seals');
  for (const [i, def] of SIEGES.entries()) {
    for (const skill of (process.argv[2] || 'good,mid,sloppy,idle').split(',')) {
      let wins = 0, keep = 0, seals = 0;
      for (const seed of seeds) {
        const s = playSiege(def.id, skill, { seed, works: process.env.NOWORKS ? {} : worksAt(i) });
        if (s.result === 'win') wins++;
        keep += s.tiles[s.keepAt].hp;
        seals += R.sealsEarned(s).filter(Boolean).length;
      }
      console.log(def.id.padEnd(14), skill.padEnd(7), `${wins}/${seeds.length}`.padEnd(4), (keep / seeds.length).toFixed(1).padEnd(4), (seals / seeds.length).toFixed(1));
    }
  }
}
