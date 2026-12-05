// A bot that climbs Koala Climb through its rules (games/koala-climb/js/climb.js).
// It imports nothing, so a headless page can load it too: pass the rules'
// functions in `api` ({ switchTo, leap, possumOut, effSide }).
//
// Skills: `good` reacts fast, reads every telegraph and leaps when stuck;
// `mid` is slower; `sloppy` is slow, sometimes ignores warnings and never
// leaps; `idle` never moves.
const SKILL = {
  good: { lag: 0.12, miss: 0, leaf: 0.9, leaps: true },
  mid: { lag: 0.26, miss: 0.08, leaf: 0.6, leaps: true },
  sloppy: { lag: 0.46, miss: 0.3, leaf: 0.4, leaps: false },
  idle: { idle: true },
};

export function makeBot(skill, seed, api) {
  const k = SKILL[skill] || SKILL.mid;
  let a = (seed >>> 0) || 1;
  const rand = () => { a = (a * 1664525 + 1013904223) >>> 0; return a / 4294967296; };
  let pending = null; // { side, at } a swap decided but not yet made
  const ignored = new Set();

  return function bot(run) {
    if (k.idle || run.over) return;
    const v = run.v, horizon = v * 1.05;
    let threat = null, threatSide = -1;
    for (const o of run.objs) {
      if (o.done) continue;
      const dist = o.at - run.h;
      if (dist < -2) continue;
      if (ignored.has(o.id)) continue;
      if ((o.kind === 'nut' && o.state !== 'hang') || (o.kind === 'magpie' && o.state === 'warn')) {
        if (!o.seen) { o.seen = true; if (rand() < k.miss) { ignored.add(o.id); continue; } }
      }
      let side = -1;
      if (o.kind === 'branch' && dist <= horizon) side = o.side;
      else if (o.kind === 'hollow' && dist <= horizon) {
        // a careful climber passes on the possum's side when it will be ducked in
        const arrive = run.t + dist / v;
        side = api.possumOut(arrive, o.phase) || api.possumOut(arrive + 0.12, o.phase) || api.possumOut(arrive - 0.12, o.phase) ? o.side : -1;
      }
      else if (o.kind === 'nut' && o.state !== 'hang') side = o.side;
      else if (o.kind === 'magpie' && o.state === 'warn') side = o.target;
      if (side >= 0 && (!threat || dist < threat.at - run.h)) { threat = o; threatSide = side; }
    }
    const cur = run.side;
    let want = cur;
    if (threat) want = 1 - threatSide;
    else {
      // nothing dangerous close: go for leaves (until something shows up)
      let leaf = null;
      for (const o of run.objs) if (!o.done && (o.kind === 'leaf' || o.kind === 'blossom' || o.kind === 'critter') && o.at > run.h && o.at - run.h < v * 0.9 && (!leaf || o.at < leaf.at)) leaf = o;
      if (leaf && !leaf.botSkip) { if (leaf.botTry === undefined) leaf.botTry = rand() < k.leaf; if (leaf.botTry) want = leaf.side; }
    }
    // stuck: a branch on my side, too close to swap in time? leap it
    if (k.leaps && threat && threatSide === cur && (threat.kind === 'branch' || threat.kind === 'hollow')) {
      const dist = threat.at - run.h;
      if (dist < v * (0.08 + k.lag) && run.springs > 0 && run.air <= 0) { api.leap(run); return; }
    }
    if (want !== cur) {
      if (!pending || pending.side !== want) pending = { side: want, at: run.t + k.lag * (0.8 + rand() * 0.4) };
      if (run.t >= pending.at) { api.switchTo(run, want); pending = null; }
    } else pending = null;
  };
}
