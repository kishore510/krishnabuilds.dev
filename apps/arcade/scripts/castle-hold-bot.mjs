// A commander bot for Castle Hold's rules (games/castle-hold/js/siege.js),
// used by scripts/castle-hold.test.mjs and by headless browser checks. It
// plays like a person would through the same calls the page makes: place,
// upgrade, buyTree, repair, shove, volley, pour. `skill` sets how quickly it
// notices a ladder (react, seconds), whether it aims volleys and pours oil,
// how it spends gold, and how often it looks (every, seconds).
import { FIELD, FOES, POSTS, NIGHTS, UNITS, VOLLEY } from '../games/castle-hold/js/data.js';
import * as G from '../games/castle-hold/js/siege.js';

export const SKILLS = {
  good: { react: 0.5, volley: true, oil: true, tree: true, upgrade: true, repair: true, every: 0.2 },
  mid: { react: 1.2, volley: true, oil: false, tree: true, upgrade: false, repair: true, every: 0.4 },
  sloppy: { react: 3.5, volley: false, oil: false, tree: false, upgrade: false, repair: false, every: 0.6, archersOnly: true },
};

// what to build, in order: [post, defender]
const BUILD = [['b0', 'archer'], ['b1', 'archer'], ['y0', 'spear'], ['b2', 'archer'], ['g0', 'cannon'], ['y1', 'spear'], ['b3', 'archer'], ['g1', 'gunner'], ['y2', 'rider']];
const TREE_ORDER = ['archery', 'walls', 'garrison', 'walls', 'archery', 'garrison', 'archery', 'walls', 'garrison'];

export function spend(s, run, S) {
  // build, then (good) upgrade the walls, then the tree in the day
  for (const [id, type] of BUILD) {
    if (!(id in s.posts) || s.posts[id]) continue;
    if (S.archersOnly && type !== 'archer') continue;
    let t = type;
    if (t === 'rider' && !G.unlocked(s, 'rider')) t = 'spear';
    if (s.gold < UNITS[t].cost) return;
    G.place(s, run, id, t);
  }
  if (S.upgrade) for (const id of ['b2', 'b1', 'b0', 'g0', 'y0', 'b3', 'g1']) { const u = s.posts[id]; if (u && u.lvl < 3 && s.gold >= G.upgradeCost(u.type, u.lvl) + 40) G.upgrade(s, run, id); }
}
export function day(s, S) {
  S = SKILLS[S] || S;
  if (S.repair) while (G.repairCost(s) && s.gold >= G.repairCost(s) && s.wall < G.wallMax(s) * 0.7) G.repair(s);
  if (S.tree) for (const b of TREE_ORDER) { const n = G.treeNext(s, b); if (n && s.gold >= n.cost + 30) G.buyTree(s, b); }
  spend(s, null, S);
  if (S.repair) while (G.repairCost(s) && s.gold >= G.repairCost(s) + 60 && s.wall < G.wallMax(s)) G.repair(s);
}

export function makeBot(name) {
  const S = SKILLS[name] || SKILLS.good;
  let next = 0;
  const seenLadder = new Map();
  return function drive(run) {
    if (run.t < next) return;
    next = run.t + S.every;
    const s = run.s;
    spend(s, run, S);
    // ladders: shove once noticed (react seconds after it appears)
    run.ladders.forEach((L, i) => {
      if (!L) { seenLadder.delete(i); return; }
      if (!seenLadder.has(i)) seenLadder.set(i, run.t);
      if (run.t - seenLadder.get(i) >= S.react) G.shove(run, i);
    });
    if (S.oil && G.oilReady(run)) {
      const atGate = run.enemies.filter((e) => !e.dead && !e.spent && e.x < 300);
      if (atGate.some((e) => e.type === 'ram' || e.type === 'tower') || atGate.length >= 4) G.pour(run);
    }
    if (S.volley && run.volley.cd <= 0) {
      // aim at bombards first, then the thickest crowd
      const live = run.enemies.filter((e) => !e.dead && !e.spent && e.type !== 'climber' && e.x < FIELD.W - 10);
      const gun = live.find((e) => e.type === 'bombard' && e.state !== 'walk');
      if (gun) { G.volley(run, gun.x); return; }
      let bx = 0, bn = 0;
      for (const e of live) {
        const lead = e.state === 'walk' ? e.speed * VOLLEY.delay : 0;
        const x = e.x - lead;
        const n = live.filter((o) => Math.abs((o.x - (o.state === 'walk' ? o.speed * VOLLEY.delay : 0)) - x) < VOLLEY.radius).reduce((a, o) => a + (o.type === 'warlord' ? 4 : 1), 0);
        if (n > bn) { bn = n; bx = x; }
      }
      if (bn >= 3) G.volley(run, bx);
    }
  };
}

// play a whole siege; returns the siege and a few numbers
export function playSiege(skill, { season = 0, keep = {}, seed = 1, maxNights = NIGHTS.length } = {}) {
  const s = G.newSiege({ season, keep, seed });
  const nights = [];
  while (!s.over && s.night < maxNights) {
    day(s, skill);
    const run = G.beginNight(s);
    const bot = makeBot(skill);
    let ladderOver = 0;
    while (!run.done && run.t < 600) {
      bot(run); G.step(run);
      for (const e of run.events) if (e.e === 'over') ladderOver++;
      run.events.length = 0;
    }
    nights.push({ night: s.night - (run.done === 'dawn' ? 1 : 0), done: run.done, t: Math.round(run.t), wall: Math.round(s.wall), ladderOver, kills: run.killsNight, gold: s.gold });
    if (run.t >= 600) break;
  }
  return { s, nights, renown: G.renownFor(s) };
}
