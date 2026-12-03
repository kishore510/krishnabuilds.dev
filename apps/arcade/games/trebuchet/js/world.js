// Runs a siege on screen: keeps a "view" of the board that the rules' events
// animate step by step, draws the board with every foe's plan, and turns taps
// into orders.
import { V, OUT, ell, line, poly, roundRect, label, hexA } from './gfx.js';
import { COLS, ROWS, TILES, SQUADS, FOES, AMMO, REGIONS, HINTS, TREB_MIN } from './data.js';
import * as R from './rules.js';
import * as A from './audio.js';
import * as FX from './fx.js';
import { TS, drawGround, drawStanding, drawSquad, drawFoe, swordsIcon, hpPips, trebuchet } from './art.js';

export const S = {
  run: null, view: null, sel: null, ammo: 'stone', queue: [], cur: null, pv: null, region: REGIONS.meadow,
  time: 0, shots: [], banner: null, arm: 0, keepHit: 0, opts: null, ended: false,
  onHint: () => {}, onEnd: () => {}, onPanel: () => {},
};
const HUD_H = 46;
export function layout(H) {
  const T = Math.max(34, Math.min(48, Math.floor((H - HUD_H - 4 - 122) / ROWS)));
  V.T = T; V.bx = Math.round((V.W - COLS * T) / 2); V.by = HUD_H;
  return { panelTop: V.by + ROWS * T + 4 };
}
const center = (i) => { const [x, y] = R.xy(i); return [x * TS + 24, y * TS + 30]; };

// ---------- starting ----------
export function startSiege(id, opts) {
  S.opts = opts;
  S.run = R.newSiege(id, opts);
  S.region = REGIONS[R.siegeDef(id).region] || REGIONS.meadow;
  S.view = makeView(S.run, true);
  S.sel = null; S.ammo = 'stone'; S.queue = []; S.cur = null; S.shots = []; S.ended = false; S.keepHit = 0; S.arm = 0;
  FX.clearParts();
  const ev = S.run.events; S.run.events = [];
  playEvents(ev);
  S.queue.push({ dur: 0, start() { hint('start'); } });
  banner(R.siegeDef(id).name, 1.4);
  if (!A.AC) A.initAudio();
  A.setHost(false);
  A.startSong(S.region.song, 'game', () => danger());
  refresh();
}
function makeView(run, hidden) {
  const units = new Map();
  for (const u of run.units) units.set(u.id, viewUnit(u, hidden && u.side === 'foe'));
  return { units, tiles: run.tiles.map((t) => ({ ...t })) };
}
function viewUnit(u, hidden) {
  const [px, py] = center(u.at);
  return { id: u.id, k: u.k, side: u.side, at: u.at, hp: u.hp, max: u.max, px, py, lunge: 0, hurt: 0, alpha: hidden ? 0 : 1, face: 1, hop: 0, loaded: !!u.loaded, ph: Math.random() * 6 };
}
// bring the view in line with the rules after every animation
function resync() {
  const run = S.run, v = S.view;
  for (const id of [...v.units.keys()]) if (!R.unitById(run, id)) v.units.delete(id);
  for (const u of run.units) {
    let w = v.units.get(u.id);
    if (!w) { w = viewUnit(u, false); v.units.set(u.id, w); }
    Object.assign(w, { at: u.at, hp: u.hp, max: u.max, alpha: 1, loaded: !!u.loaded });
    [w.px, w.py] = center(u.at);
  }
  v.tiles = run.tiles.map((t) => ({ ...t }));
}

// ---------- what the player sees before ending the turn ----------
function refresh() {
  if (!S.run || S.run.result) { S.pv = null; panel(); return; }
  S.pv = R.preview(S.run);
  panel();
}
// what ending the turn now would cost you: tile -> damage, unit id -> damage
export function forecast() {
  const out = { tiles: new Map(), units: new Map(), dead: new Set(), keep: 0 };
  if (!S.pv) return out;
  const a = S.pv.after, run = S.run;
  run.tiles.forEach((t, i) => { if (t.hp) { const b = a.tiles[i]; const lost = t.hp - (b.hp || 0); if (lost > 0) out.tiles.set(i, lost); if (t.k === 'keep') out.keep = lost; } });
  for (const u of run.units) {
    const b = a.units.find((x) => x.id === u.id), lost = u.hp - (b ? b.hp : 0);
    if (lost > 0) out.units.set(u.id, lost);
    if (!b) out.dead.add(u.id);
  }
  return out;
}
// the music's danger level, 0-3
function danger() {
  if (!S.run) return 0;
  const f = forecast(); let d = 0;
  for (const [i, n] of f.tiles) d += n * (S.run.tiles[i].k === 'keep' ? 3 : 1);
  for (const [id, n] of f.units) { const u = R.unitById(S.run, id); if (u && u.side === 'us') d += n; }
  d += S.run.units.filter((u) => u.side === 'foe' && S.run.tiles[u.at].inside).length * 2;
  return d === 0 ? (S.run.turn > 1 ? 1 : 0) : d < 4 ? 2 : 3;
}

// ---------- the panel under the board ----------
function panel() {
  const run = S.run;
  if (!run) return;
  const sel = S.sel;
  let title = '', text = '', kind = 'none';
  if (run.result) { S.onPanel({ kind: 'over' }); return; }
  if (sel === 'treb') {
    kind = 'treb'; title = 'Trebuchet';
    text = run.lob ? `${AMMO[run.lob.ammo].name} aimed. It lands after the host moves.` : `Tap a tile ${TREB_MIN}+ away to aim. The stone lands after they move.`;
  } else if (sel != null) {
    const u = R.unitById(run, sel);
    if (u && u.side === 'us') {
      const D = SQUADS[u.k]; kind = 'squad'; title = `${D.name} ${'♥'.repeat(u.hp)}${'♡'.repeat(u.max - u.hp)}`;
      const left = [!u.moved && 'move', !u.acted && D.act.toLowerCase()].filter(Boolean);
      text = left.length ? `${D.text}` : 'Done for this turn.';
      if (u.k === 'mason' && !u.acted) text += ` Stakes left: ${run.stakes}.`;
    } else if (u) {
      const D = FOES[u.k]; kind = 'foe'; title = `${D.name} ${'♥'.repeat(u.hp)}`;
      text = R.describeIntent(run, u) + ' ' + D.text;
    }
  }
  if (kind === 'none') {
    const f = forecast(); const ready = run.units.filter((u) => u.side === 'us' && (!u.moved || !u.acted)).length;
    title = `Turn ${run.turn} of ${run.hold === Infinity ? '∞' : run.hold}`;
    text = f.keep ? `⚠ The keep will take ${f.keep} if you end the turn now.` : ready ? 'Tap a squad or the trebuchet to give orders.' : 'All orders given. End the turn.';
  }
  const canUndo = sel != null && sel !== 'treb' && (() => { const u = R.unitById(run, sel); return u && u.moved && !u.acted && u.from != null; })();
  S.onPanel({ kind, title, text, ammo: run.ammo, sel: S.ammo, aimed: !!run.lob, canUndo, busy: busy(), treb: R.trebReady(run) });
}
export const busy = () => !!(S.cur || S.queue.length);

// ---------- orders ----------
export function tapTile(i) {
  const run = S.run;
  if (!run || run.phase !== 'player' || busy()) return;
  const u = R.unitAt(run, i), sel = S.sel;
  if (sel === 'treb') {
    if (i === run.trebAt) { S.sel = null; A.sfx.ui(); panel(); return; }
    if (u && u.side === 'us') { select(u.id); return; }
    if (R.canAim(run, i)) {
      if (run.lob && run.lob.at === i) { R.clearAim(run); A.sfx.ui(); }
      else { if (!(run.ammo[S.ammo] > 0)) S.ammo = 'stone'; R.aim(run, i, S.ammo); A.sfx.creak(); hint('lob'); }
      refresh(); return;
    }
    A.sfx.no(); return;
  }
  if (sel != null) {
    const me = R.unitById(run, sel);
    if (me && me.side === 'us') {
      if (R.targets(run, me).some((t) => t.at === i)) { doAct(me, i); return; }
      if (R.reach(run, me).has(i)) { doMove(me, i); return; }
    }
  }
  if (u && u.side === 'us') { select(u.id); return; }
  if (i === run.trebAt && R.trebReady(run)) { S.sel = 'treb'; A.sfx.select('us'); panel(); return; }
  if (u) { S.sel = u.id; A.sfx.select('foe'); panel(); return; }
  S.sel = null; panel();
}
function select(id) { S.sel = S.sel === id ? null : id; A.sfx.select('us'); panel(); }
function doMove(u, to) { if (R.move(S.run, u.id, to)) { playEvents(S.run.events); after(); } }
function doAct(u, at) { if (R.act(S.run, u.id, at)) { playEvents(S.run.events); S.sel = null; after(); } }
export function undo() { if (S.sel != null && R.undo(S.run, S.sel)) { playEvents(S.run.events); after(); } }
export function setAmmo(a) {
  if (!S.run || !(S.run.ammo[a] > 0)) { A.sfx.no(); return; }
  S.ammo = a; A.sfx.ui();
  if (S.run.lob) R.aim(S.run, S.run.lob.at, a);
  refresh();
}
export function clearAim() { if (S.run) { R.clearAim(S.run); refresh(); } }
export function deselect() { S.sel = null; panel(); }
function after() { S.queue.push({ dur: 0, start() { resync(); refresh(); } }); }
export function endTurn() {
  const run = S.run;
  if (!run || run.phase !== 'player' || busy()) return;
  S.sel = null; S.pv = null;
  A.setHost(true); A.sfx.horn();
  banner('Their turn', 0.9);
  R.endTurn(run);
  const ev = run.events; run.events = [];
  S.queue.push({ dur: 0.7 });
  playEvents(ev);
  S.queue.push({ dur: 0, start() { A.setHost(false); resync(); refresh(); if (run.result) finish(); } });
}
function finish() {
  if (S.ended) return; S.ended = true;
  const win = S.run.result === 'win';
  if (win) { A.sfx.win(); FX.confetti(V.W); banner(S.run.routed ? 'Routed!' : 'Dawn! Relief!', 2); }
  else { A.sfx.lose(); banner('The keep falls', 2); }
  setTimeout(() => S.onEnd(S.run), 1900);
}

// ---------- events -> animation steps ----------
function playEvents(ev) {
  let group = null;
  const flush = () => { if (group) { S.queue.push(group); group = null; } };
  for (const e of ev) {
    if (e.e === 'march' || e.e === 'arrive') {
      if (!group) group = parallel();
      group.add(e);
      continue;
    }
    flush();
    S.queue.push(stepFor(e));
  }
  flush();
}
function parallel() {
  const items = [];
  return {
    dur: 0, add(e) { items.push(e); this.dur = Math.max(this.dur, e.e === 'march' ? 0.14 * (e.path.length - 1) + 0.05 : 0.3); },
    start() { if (items.some((e) => e.e === 'march')) A.sfx.march(); for (const e of items) if (e.e === 'arrive') { const u = R.unitById(S.run, e.id) || { id: e.id, k: e.k, side: 'foe', at: e.at, hp: FOES[e.k].hp, max: FOES[e.k].hp }; if (!S.view.units.has(e.id)) S.view.units.set(e.id, viewUnit({ ...u, at: e.at }, true)); } },
    tick(k) {
      for (const e of items) {
        const w = S.view.units.get(e.id); if (!w) continue;
        if (e.e === 'arrive') { w.alpha = Math.min(1, k * 1.5); const [px, py] = center(e.at); w.py = py - (1 - k) * 18; w.px = px; }
        else walk(w, e.path, k * this.dur / (0.14 * (e.path.length - 1) + 0.05));
      }
    },
    end() { for (const e of items) { const w = S.view.units.get(e.id); if (!w) continue; w.alpha = 1; const at = e.e === 'arrive' ? e.at : e.path[e.path.length - 1]; w.at = at; [w.px, w.py] = center(at); } },
  };
}
function walk(w, path, k) {
  k = Math.max(0, Math.min(1, k));
  const seg = (path.length - 1) * k, n = Math.min(path.length - 2, Math.floor(seg)), f = seg - n;
  const [ax, ay] = center(path[Math.max(0, n)]), [bx, by] = center(path[Math.max(0, n) + 1] ?? path[n]);
  w.px = ax + (bx - ax) * f; w.py = ay + (by - ay) * f - Math.abs(Math.sin(f * Math.PI)) * 3;
  if (bx !== ax) w.face = bx > ax ? 1 : -1;
}
const unitPos = (id) => { const w = S.view.units.get(id); return w ? [w.px, w.py] : null; };
function faceTo(w, at) { const [tx] = center(at); if (tx !== w.px) w.face = tx > w.px ? 1 : -1; }
function lungeStep(id, at, dur, onHit) {
  return { dur, start() { const w = S.view.units.get(id); if (w) faceTo(w, at); },
    tick(k) { const w = S.view.units.get(id); if (w) w.lunge = Math.sin(Math.min(1, k * 1.4) * Math.PI) * 9; },
    end() { const w = S.view.units.get(id); if (w) w.lunge = 0; if (onHit) onHit(); } };
}
function shot(from, to, dur, h, kind, onLand, onStart) {
  const s = { x0: from[0], y0: from[1], x1: to[0], y1: to[1], k: 0, h, kind };
  return { dur, start() { S.shots.push(s); if (onStart) onStart(); }, tick(k) { s.k = k; }, end() { S.shots.splice(S.shots.indexOf(s), 1); if (onLand) onLand(); } };
}
function stepFor(e) {
  const v = S.view, at = e.at;
  switch (e.e) {
    case 'move': { const w = v.units.get(e.id); const dur = 0.12 * (e.path.length - 1) + 0.04; return { dur, start() { A.sfx.step(); }, tick(k) { if (w) walk(w, e.path, k); }, end() { if (w) { w.at = e.path[e.path.length - 1]; [w.px, w.py] = center(w.at); } } }; }
    case 'shoot': { const w = v.units.get(e.id); if (w) faceTo(w, at); return shot(w ? [w.px, w.py - 14] : center(at), center(at), 0.28, 10, 'arrow', () => A.sfx.thunk(), () => A.sfx.bow()); }
    case 'arrow': { const w = v.units.get(e.id); return shot(w ? [w.px, w.py - 14] : center(at), center(at), 0.3, 12, 'redarrow', () => A.sfx.thunk(), () => A.sfx.bow()); }
    case 'thrust': return lungeStep(e.id, at, 0.22, () => { A.sfx.thrust(); const [x, y] = center(at); FX.sparks(x, y - 8, '#ffffff', 6); });
    case 'strike': {
      const f = v.units.get(e.id), k = f ? f.k : 'raider';
      return lungeStep(e.id, at, k === 'ram' ? 0.4 : 0.26, () => { const [x, y] = center(at); if (k === 'ram') { A.sfx.ram(); FX.quake(5, 0.3); FX.comic(x, y - 20, 'big'); } else A.sfx.hurtFoe(); FX.dust(x, y, 4); });
    }
    case 'rock': { const w = v.units.get(e.id); return { ...shot(w ? [w.px, w.py - 20] : center(at), center(at), 0.75, 90, 'rock', () => { A.sfx.impact(false); const [x, y] = center(at); FX.dust(x, y, 8); FX.quake(4, 0.25); }) }; }
    case 'lob': {
      const from = center(e.from), to = center(at), big = e.ammo === 'stone';
      return seq([
        { dur: 0.3, start() { A.sfx.launch(); }, tick(k) { S.arm = Math.min(1, k * 1.6); } },
        shot([from[0] + 10, from[1] - 40], to, 0.75, 170, e.ammo, () => {
          A.sfx.impact(big); FX.quake(big ? 7 : 5, 0.35); const [x, y] = to;
          FX.dust(x, y, big ? 12 : 8); FX.rubble(x, y, '#8d8a9c', big ? 6 : 3); FX.ring(x, y, '#ffffff', true);
          if (e.ammo === 'fire') A.sfx.fire();
          if (e.ammo !== 'stone') for (const j of R.nbrs(at)) { const [a, b] = center(j); FX.dust(a, b, 3); }
        }, () => A.sfx.whistle(0.75)),
        { dur: 0.5, tick(k) { S.arm = 1 - k; } },
      ]);
    }
    case 'hurt': {
      return { dur: 0.16, start() {
        const w = v.units.get(e.id); if (!w) return;
        w.hp = e.hp; w.hurt = 0.3;
        FX.popText(w.px, w.py - 30, '-' + e.n, w.side === 'us' ? '#ff4d6d' : '#ffd166', 15);
        if (w.side === 'us') { A.sfx.hurtUs(); FX.burst(w.px, w.py - 10, '#ff4d6d', 6); } else { A.sfx.hurtFoe(); FX.burst(w.px, w.py - 10, '#ffffff', 5); if (e.cause === 'pike' || e.cause === 'stone') FX.comic(w.px, w.py - 34, 'hit'); }
      } };
    }
    case 'die': return { dur: 0.32, start() { const w = v.units.get(e.id); if (!w) return; if (e.side === 'us') A.sfx.dieUs(); else A.sfx.dieFoe(); FX.dust(w.px, w.py, 8, e.side === 'us' ? '#bfe9ff' : '#e8dcc6'); FX.burst(w.px, w.py - 10, e.side === 'us' ? US_COL : '#d62839', 10); },
      tick(k) { const w = v.units.get(e.id); if (w) { w.alpha = 1 - k; w.hop = k * 6; } }, end() { v.units.delete(e.id); } };
    case 'crack': return { dur: 0.14, start() {
      const t = v.tiles[at]; t.hp = e.hp; const [x, y] = center(at);
      FX.popText(x, y - 36, '-' + e.n, '#ff4d6d', 15); FX.dust(x, y - 8, 5); A.sfx.crack(); FX.quake(3, 0.15);
      if (e.k === 'keep') { S.keepHit = 0.6; A.sfx.keepHit(); FX.quake(8, 0.4); }
    } };
    case 'break': return { dur: 0.35, start() { const t = v.tiles[at]; t.k = e.now; delete t.hp; delete t.max; const [x, y] = center(at); A.sfx.crumble(); FX.rubble(x, y - 10, S.region.stone, 12); FX.dust(x, y - 6, 12); FX.comic(x, y - 30, 'crack'); FX.quake(6, 0.3); } };
    case 'ignite': return { dur: 0.04, start() { v.tiles[at].fire = 2; } };
    case 'douse': return { dur: 0.04, start() { v.tiles[at].fire = 0; const [x, y] = center(at); FX.smoke(x, y); } };
    case 'push': { const w = v.units.get(e.id); return { dur: 0.18, start() { FX.comic(w ? w.px : 0, w ? w.py - 34 : 0, 'shove', '#2f9fd8'); }, tick(k) { if (w) walk(w, [e.from, e.to], k); }, end() { if (w) { w.at = e.to; [w.px, w.py] = center(e.to); } } }; }
    case 'bump': return { dur: 0.16, start() { A.sfx.bump(); const w = v.units.get(e.id); if (w) { FX.quake(3, 0.15); FX.comic(w.px, w.py - 34, 'hit'); } } };
    case 'drown': return { dur: 0.3, start() { const [x, y] = center(at); A.sfx.splash(); FX.splash(x, y); FX.comic(x, y - 30, 'drown', '#2b86d1'); } };
    case 'brace': return { dur: 0.2, start() { const w = v.units.get(e.id); if (w) FX.popText(w.px, w.py - 40, 'BRACED', '#ffffff', 12); A.sfx.block(); } };
    case 'block': return { dur: 0.2, start() { const [x, y] = center(at); FX.comic(x, y - 30, 'block', '#9aa3ad'); A.sfx.block(); FX.sparks(x, y - 12, '#ffffff', 5); } };
    case 'miss': return { dur: 0.1, start() { if (e.src === 'arrow' || e.src === 'rock' || e.src === 'blast') { const [x, y] = center(at); FX.popText(x, y - 24, 'miss', '#ffffff', 11); A.sfx.miss(); } } };
    case 'whiff': return { dur: 0.15, start() { const w = v.units.get(e.id); if (w) FX.popText(w.px, w.py - 36, 'blocked', '#ffffff', 11); A.sfx.miss(); } };
    case 'spoiled': return { dur: 0.25, start() { const w = v.units.get(e.id); if (w) FX.comic(w.px, w.py - 36, 'spoil', '#ffbe0b'); A.sfx.spoiled(); } };
    case 'climb': { const w = v.units.get(e.id); return { dur: 0.5, start() { A.sfx.climb(); }, tick(k) { if (!w) return; const [ax, ay] = center(e.from), [bx, by] = center(e.to); w.px = ax + (bx - ax) * k; w.py = ay + (by - ay) * k - Math.sin(k * Math.PI) * 30; }, end() { if (w) { w.at = e.to; [w.px, w.py] = center(e.to); } } }; }
    case 'unload': return { dur: 0.45, start() { A.sfx.climb(); const u = R.unitById(S.run, e.nid) || { id: e.nid, k: 'raider', side: 'foe', at: e.to, hp: FOES.raider.hp, max: FOES.raider.hp }; const w = viewUnit({ ...u, at: e.to }, false); S.view.units.set(e.nid, w); this.w = w; },
      tick(k) { const w = this.w; if (!w) return; const [ax, ay] = center(e.wall), [bx, by] = center(e.to); w.px = ax + (bx - ax) * k; w.py = ay + (by - ay) * k - Math.sin(k * Math.PI) * 30; }, end() { if (this.w) [this.w.px, this.w.py] = center(e.to); } };
    case 'load': return { dur: 0.4, start() { const w = v.units.get(e.id); if (w) { w.loaded = true; FX.popText(w.px, w.py - 50, 'LOADING…', '#ffbe0b', 13); } A.sfx.fuse(); } };
    case 'blast': return { dur: 0.6, start() { const w = v.units.get(e.id); if (w) w.loaded = false; A.sfx.blast(); FX.quake(12, 0.6); for (const i of e.tiles) { const [x, y] = center(i); FX.dust(x, y, 10, '#5a4a52'); FX.ring(x, y, '#ff6b3d', true); } const [x, y] = center(e.tiles[1]); FX.comic(x, y - 30, 'big'); } };
    case 'mend': case 'raise': case 'stake': return lungeStep(e.id, at, 0.35, () => { A.sfx.build(); const [x, y] = center(at); FX.dust(x, y - 6, 6); FX.popText(x, y - 34, e.e === 'mend' ? '+1' : e.e === 'raise' ? 'WALL' : 'STAKES', '#3ddc97', 13); const t = S.run.tiles[at]; S.view.tiles[at] = { ...t }; });
    case 'hint': return { dur: 0, start() { hint(e.k); } };
    case 'turn': return { dur: 0.1, start() { banner(`Turn ${e.turn}`, 1); A.sfx.bell(1); } };
    case 'dawn': case 'rout': case 'fall': return { dur: 0.1 };
    default: return { dur: 0 };
  }
}
const US_COL = '#2f9fd8';
// run steps one after another inside one queue slot
function seq(steps) {
  let i = 0, t = 0;
  const total = steps.reduce((n, s) => n + s.dur, 0);
  return {
    dur: total,
    start() { begin(steps[0]); },
    tick() {},
    _adv(dt) {
      t += dt;
      while (i < steps.length && t >= steps[i].dur) { t -= steps[i].dur; if (steps[i].end) steps[i].end(); i++; if (i < steps.length) begin(steps[i]); }
      if (i < steps.length && steps[i].tick) steps[i].tick(Math.min(1, t / (steps[i].dur || 1)));
    },
    end() { while (i < steps.length) { if (steps[i].end) steps[i].end(); i++; } },
  };
  function begin(s) { if (s.start) s.start(); }
}
function hint(k) { if (HINTS[k]) S.onHint(k); }
function banner(text, dur) { S.banner = { text, t: 0, dur }; }

// ---------- the frame ----------
export function update(dt) {
  S.time += dt;
  S.keepHit = Math.max(0, S.keepHit - dt);
  for (const w of S.view ? S.view.units.values() : []) { w.hurt = Math.max(0, w.hurt - dt); }
  if (S.banner) { S.banner.t += dt; if (S.banner.t > S.banner.dur) S.banner = null; }
  // the animation queue
  let budget = dt;
  while (budget > 0) {
    if (!S.cur) { if (!S.queue.length) break; S.cur = S.queue.shift(); S.cur.t = 0; if (S.cur.start) S.cur.start(); }
    const c = S.cur;
    if (c._adv) { const use = Math.min(budget, c.dur - c.t); c._adv(use); c.t += use; budget -= use; }
    else { const use = Math.min(budget, c.dur - c.t); c.t += use; budget -= use; if (c.tick && c.dur) c.tick(Math.min(1, c.t / c.dur)); }
    if (c.t >= c.dur - 1e-6) { if (c.end) c.end(); S.cur = null; if (!S.queue.length) panel(); }
  }
  // fire flickers
  if (S.view) S.view.tiles.forEach((t, i) => { if (t.fire && Math.random() < dt * 8) { const [x, y] = center(i); FX.flames(x, y); } });
  FX.updateParts(dt);
}

export function drawScene(dt) {
  const c = V.ctx, Rg = S.region, run = S.run, v = S.view;
  // backdrop
  const g = c.createLinearGradient(0, 0, 0, V.H);
  g.addColorStop(0, Rg.sky); g.addColorStop(1, Rg.grass2);
  c.fillStyle = g; c.fillRect(0, 0, V.W, V.H);
  if (!run || !v) return;
  const [sx, sy] = FX.shakeOffset();
  const sc = V.T / TS;
  c.save();
  c.translate(V.bx + sx, V.by + sy); c.scale(sc, sc);
  // board frame
  c.fillStyle = OUT; c.fillRect(-4, -4, COLS * TS + 8, ROWS * TS + 8);
  v.tiles.forEach((t, i) => { const [x, y] = R.xy(i); drawGround(t, i, x * TS, y * TS, Rg, S.time); });
  const idle = run.phase === 'player' && !busy();
  if (idle) drawUnderlays();
  // row by row: standing things, then the people in that row
  const pulse = A.pulse();
  const byRow = Array.from({ length: ROWS + 1 }, () => []);
  for (const w of v.units.values()) byRow[Math.max(0, Math.min(ROWS, Math.floor((w.py - 6) / TS)))].push(w);
  for (let y = 0; y < ROWS; y++) {
    for (let x = 0; x < COLS; x++) { const i = R.idx(x, y); drawStanding(v.tiles[i], i, x * TS, y * TS, Rg, S.time, { arm: S.arm, hit: S.keepHit, night: false }); }
    byRow[y].sort((a, b) => a.py - b.py).forEach((w) => drawUnit(w, pulse, idle));
  }
  byRow[ROWS].forEach((w) => drawUnit(w, pulse, idle));
  for (const w of v.units.values()) {
    const [x, y] = R.xy(w.at); if (y + 1 >= ROWS || w.alpha < 0.5) continue;
    const below = v.tiles[R.idx(x, y + 1)].k;
    if (below === 'keep' || below === 'tower' || below === 'house' || below === 'granary' || below === 'treb') drawUnit(w, pulse, false, 0.55);
  }
  if (idle) drawOverlays();
  if (S.cursor != null && S.cursor >= 0) tileRect(S.cursor, null, '#ffffff', 3);
  for (const s of S.shots) drawShot(s);
  FX.drawParts();
  c.restore();
  FX.weather(Rg.weather, dt, V.W, V.H);
  drawHud();
  if (S.banner) {
    const b = S.banner, k = Math.min(1, b.t / 0.15, (b.dur - b.t) / 0.25);
    c.save(); c.globalAlpha = Math.max(0, k); c.translate(V.W / 2, V.by + ROWS * V.T * 0.42); c.scale(0.8 + k * 0.2, 0.8 + k * 0.2);
    c.fillStyle = '#fff7e8'; roundRect(-120, -22, 240, 44, 14); c.fill(); c.lineWidth = 3.5; c.strokeStyle = OUT; c.stroke();
    label(b.text, 0, 1, 22, '#ffbe0b'); c.restore();
  }
}
function drawUnit(w, pulse, idle, ghost) {
  const run = S.run, u = R.unitById(run, w.id);
  const bob = (Math.sin(S.time * 4 + w.ph) * 0.5 + 0.5) * 0.4 + pulse * 0.6;
  const pose = { bob, lunge: w.lunge, face: w.face, hurt: w.hurt, alpha: w.alpha * (ghost || 1), blink: ((S.time + w.ph) % 3.2) < 0.12, loaded: w.loaded };
  const x = w.px, y = w.py - w.hop;
  if (w.side === 'us') {
    if (idle && u && (u.moved && u.acted)) pose.alpha = 0.75;
    if (S.sel === w.id) { ell(x, y + 12, 22, 8, hexA('#ffd166', 0.55)); }
    drawSquad(w.k, x, y, pose);
  } else {
    if (u && u.stag) pose.bob = 0;
    drawFoe(w.k, x, y, pose, S.time);
    if (u && u.stag && idle) { for (let n = 0; n < 3; n++) { const a = S.time * 4 + n * 2.1; ell(x + Math.cos(a) * 10, y - 30 + Math.sin(a) * 3, 2.2, 2.2, '#ffd166', 1); } }
  }
  if (w.alpha > 0.5) hpPips(x, y + 14, w.hp, w.max, w.side);
  V.ctx.globalAlpha = 1;
}
function tileRect(i, fill, stroke, lw) { const [x, y] = R.xy(i); const c = V.ctx; if (fill) { c.fillStyle = fill; c.fillRect(x * TS + 2, y * TS + 2, TS - 4, TS - 4); } if (stroke) { c.strokeStyle = stroke; c.lineWidth = lw || 2.5; c.strokeRect(x * TS + 3, y * TS + 3, TS - 6, TS - 6); } }
function drawUnderlays() {
  const run = S.run, c = V.ctx;
  const sel = S.sel != null && S.sel !== 'treb' ? R.unitById(run, S.sel) : null;
  if (S.sel === 'treb') for (let i = 0; i < R.N; i++) if (R.canAim(run, i)) { const [x, y] = R.xy(i); ell(x * TS + 24, y * TS + 24, 2.2, 2.2, 'rgba(255,209,102,0.7)'); }
  // foe paths
  for (const f of run.units) {
    if (f.side !== 'foe' || !f.intent || f.stag) continue;
    const I = f.intent, focus = S.sel === f.id;
    if (I.path.length) {
      const pts = [f.at, ...I.path].map(center);
      c.save(); c.setLineDash([5, 5]); c.lineDashOffset = -S.time * 18;
      c.strokeStyle = focus ? 'rgba(255,77,109,0.95)' : 'rgba(255,77,109,0.6)'; c.lineWidth = focus ? 4 : 3; c.lineCap = 'round';
      c.beginPath(); pts.forEach(([x, y], n) => (n ? c.lineTo(x, y + 6) : c.moveTo(x, y + 6))); c.stroke(); c.restore();
      const [ax, ay] = pts[pts.length - 2], [bx, by] = pts[pts.length - 1], a = Math.atan2(by - ay, bx - ax);
      poly([[bx + Math.cos(a) * 7, by + 6 + Math.sin(a) * 7], [bx + Math.cos(a + 2.5) * 7, by + 6 + Math.sin(a + 2.5) * 7], [bx + Math.cos(a - 2.5) * 7, by + 6 + Math.sin(a - 2.5) * 7]], '#ff4d6d', 1.5);
      ell(bx, by + 8, 14, 6, 'rgba(255,77,109,0.18)');
    }
  }
}
function drawOverlays() {
  const run = S.run, c = V.ctx, f = forecast();
  const sel = S.sel != null && S.sel !== 'treb' ? R.unitById(run, S.sel) : null;
  if (sel && sel.side === 'us') for (const i of R.reach(run, sel).keys()) { const [x, y] = R.xy(i), lift = TILES[run.tiles[i].k].perch ? 10 : 0; c.fillStyle = 'rgba(76,201,240,0.28)'; c.fillRect(x * TS + 4, y * TS + 4 - lift, TS - 8, TS - 8); c.strokeStyle = 'rgba(76,201,240,0.95)'; c.lineWidth = 2; c.strokeRect(x * TS + 4, y * TS + 4 - lift, TS - 8, TS - 8); }
  if (sel && sel.side === 'us') for (const t of R.targets(run, sel)) {
    const col = t.kind === 'mend' || t.kind === 'raise' || t.kind === 'stake' ? '#3ddc97' : '#ffd166';
    const [x, y] = center(t.at); c.save(); c.translate(x, y - 6); c.rotate(S.time * 1.5);
    c.strokeStyle = OUT; c.lineWidth = 5; c.beginPath(); c.arc(0, 0, 19, 0, Math.PI * 2); c.stroke();
    c.strokeStyle = col; c.lineWidth = 3; c.setLineDash([8, 5]); c.beginPath(); c.arc(0, 0, 19, 0, Math.PI * 2); c.stroke(); c.restore();
  }
  if (sel && sel.k === 'archer' && !sel.acted) { const [x, y] = center(sel.at); label(`range ${R.archerRange(run, sel)}`, x, y - 44, 10, '#ffffff'); }
  // what each foe will hit
  for (const u of run.units) {
    if (u.side !== 'foe' || !u.intent || u.stag) continue;
    const I = u.intent;
    if (I.tiles) {
      for (const i of I.tiles) { const [x, y] = R.xy(i); c.fillStyle = I.kind === 'blast' ? hexA('#ff4d6d', 0.35 + 0.15 * Math.sin(S.time * 8)) : 'rgba(255,190,11,0.22)'; c.fillRect(x * TS + 2, y * TS + 2, TS - 4, TS - 4); c.strokeStyle = I.kind === 'blast' ? '#ff4d6d' : '#ffbe0b'; c.lineWidth = 2.5; c.setLineDash([6, 4]); c.strokeRect(x * TS + 3, y * TS + 3, TS - 6, TS - 6); c.setLineDash([]); }
      const [x, y] = center(I.tiles[1]); label(I.kind === 'blast' ? `BOOM ${I.dmg}` : 'NEXT TURN', x, y - 30, 11, I.kind === 'blast' ? '#ff4d6d' : '#ffbe0b');
      continue;
    }
    if (I.strike == null) continue;
    const [x, y] = center(I.strike);
    const hitsUnit = R.unitAt(run, I.strike), n = hitsUnit ? I.dmg : (I.wreck ?? I.dmg);
    if (I.kind === 'lob' || I.kind === 'shoot') {
      const [fx, fy] = center(u.at);
      c.save(); c.setLineDash([3, 6]); c.strokeStyle = 'rgba(255,77,109,0.55)'; c.lineWidth = 2; c.beginPath(); c.moveTo(fx, fy - 16); c.quadraticCurveTo((fx + x) / 2, Math.min(fy, y) - (I.kind === 'lob' ? 70 : 20), x, y - 8); c.stroke(); c.restore();
      reticle(x, y - 6, '#ff4d6d', 15);
    } else if (I.kind === 'climb' || I.kind === 'dock') {
      // a ladder (or a drop-bridge) on the wall
      c.strokeStyle = I.kind === 'dock' ? '#9a6a3a' : '#b07a45'; c.lineWidth = 3; c.beginPath(); c.moveTo(x - 7, y + 4); c.lineTo(x - 7, y - 26); c.moveTo(x + 7, y + 4); c.lineTo(x + 7, y - 26); for (let k = 0; k < 4; k++) { c.moveTo(x - 7, y - k * 8); c.lineTo(x + 7, y - k * 8); } c.stroke();
    } else swordsIcon(x, y - 10, 8, '#ff4d6d');
    if (I.kind !== 'climb' && I.kind !== 'dock' && n) label(`-${n}`, x + 14, y - 24, 12, '#ff4d6d');
  }
  // your stone
  if (run.lob) {
    const tiles = R.lobTiles(run.lob.at, run.lob.ammo);
    for (const i of tiles) tileRect(i, run.lob.ammo === 'fire' ? 'rgba(255,107,61,0.25)' : 'rgba(255,209,102,0.25)', null);
    const [x, y] = center(run.lob.at), [tx, ty] = center(run.trebAt);
    c.save(); c.setLineDash([4, 6]); c.strokeStyle = 'rgba(255,209,102,0.85)'; c.lineWidth = 2.5; c.beginPath(); c.moveTo(tx, ty - 30); c.quadraticCurveTo((tx + x) / 2, Math.min(ty, y) - 140, x, y - 6); c.stroke(); c.restore();
    reticle(x, y - 6, '#ffd166', 18);
  }
  // what ending the turn would cost: red badges on your things
  for (const [i, n] of f.tiles) { const [x, y] = center(i); badge(x + 16, y - 30, `-${n}`); }
  for (const [id, n] of f.units) { const u = R.unitById(run, id); if (!u || u.side !== 'us') continue; const w = S.view.units.get(id); if (w) badge(w.px + 16, w.py - 34, f.dead.has(id) ? '✖' : `-${n}`); }
  for (const id of f.dead) { const u = R.unitById(run, id); if (u && u.side === 'foe') { const w = S.view.units.get(id); if (w) label('✝', w.px, w.py - 40, 14, '#ffd166'); } }
}
function badge(x, y, text) { const c = V.ctx; c.fillStyle = '#ff4d6d'; roundRect(x - 13, y - 9, 26, 18, 8); c.fill(); c.strokeStyle = OUT; c.lineWidth = 2; c.stroke(); label(text, x, y + 0.5, 11, '#fff7e8'); }
function reticle(x, y, col, r) {
  const c = V.ctx, k = 1 + Math.sin(S.time * 6) * 0.08;
  c.save(); c.translate(x, y); c.scale(k, k);
  c.strokeStyle = OUT; c.lineWidth = 5; c.beginPath(); c.arc(0, 0, r, 0, Math.PI * 2); c.stroke();
  c.strokeStyle = col; c.lineWidth = 2.5; c.beginPath(); c.arc(0, 0, r, 0, Math.PI * 2); c.stroke();
  for (let n = 0; n < 4; n++) { const a = n * Math.PI / 2; line(Math.cos(a) * (r - 6), Math.sin(a) * (r - 6), Math.cos(a) * (r + 6), Math.sin(a) * (r + 6), 2.5, col); }
  c.restore();
}
function drawShot(s) {
  const c = V.ctx, k = s.k;
  const x = s.x0 + (s.x1 - s.x0) * k, gy = s.y0 + (s.y1 - s.y0) * k, y = gy - 4 * s.h * k * (1 - k);
  ell(x, gy + 4, 5 * (0.5 + k * 0.5), 2, 'rgba(0,0,0,0.25)');
  if (s.kind === 'arrow' || s.kind === 'redarrow') {
    const dy = (s.y1 - s.y0) - 4 * s.h * (1 - 2 * k), dx = s.x1 - s.x0, a = Math.atan2(dy, dx);
    line(x - Math.cos(a) * 9, y - Math.sin(a) * 9, x, y, 2, s.kind === 'arrow' ? '#f4e3c1' : '#ff8fa3');
    return;
  }
  const r = s.kind === 'rock' ? 5 : 7;
  if (s.kind === 'fire') { ell(x, y, r + 3, r + 3, hexA('#ff6b3d', 0.5)); ell(x, y, r, r, '#ffd166', 2); FX.flames(x, y); }
  else if (s.kind === 'scatter') { for (let n = 0; n < 4; n++) ell(x + Math.cos(n * 1.6) * 5, y + Math.sin(n * 1.6) * 4, 3.2, 3.2, '#8d8a9c', 1.5); }
  else ell(x, y, r, r, '#8d8a9c', 2);
}
function drawHud() {
  const c = V.ctx, run = S.run;
  c.fillStyle = OUT; c.fillRect(0, 0, V.W, HUD_H - 4);
  const def = R.siegeDef(run.id);
  label(def.name, 10, 13, 12, '#fff7e8', 'left');
  // turns as a row of suns, filled as you hold
  const hold = run.hold === Infinity ? 0 : run.hold;
  if (hold) {
    for (let n = 0; n < hold; n++) {
      const x = 12 + n * 13, y = 31, done = n < run.turn - 1, now = n === run.turn - 1;
      ell(x, y, now ? 5.5 : 4.5, now ? 5.5 : 4.5, done ? '#ffd166' : now ? '#fff7e8' : 'rgba(255,247,232,0.25)', 1.5);
    }
  } else label(`Turn ${run.turn} · best ${S.opts && S.opts.best || 0}`, 10, 31, 11, '#ffd166', 'left');
  // keep
  const k = run.tiles[run.keepAt];
  const kx = V.W - 106;
  label('KEEP', kx - 34, 14, 10, '#fff7e8', 'right');
  for (let n = 0; n < k.max; n++) { c.fillStyle = n < k.hp ? '#3ddc97' : 'rgba(255,247,232,0.2)'; const xx = kx - 30 - k.max * 7 + n * 7 + 70 - 66; c.fillRect(xx, 24, 5, 12); }
  const lb = run.lob, am = run.ammo;
  label(`${am.scatter ? '◎' + am.scatter + ' ' : ''}${am.fire ? '🔥' + am.fire : ''}`, kx - 34, 31, 10, '#fff7e8', 'right');
}

// the title screen's backdrop: a little castle under siege at the bottom
export function drawMenuScene(dt) {
  const c = V.ctx; S.time += dt;
  const Rg = REGIONS.meadow;
  const g = c.createLinearGradient(0, 0, 0, V.H); g.addColorStop(0, '#ffd2a1'); g.addColorStop(0.55, '#9fe0ff'); g.addColorStop(1, Rg.grass);
  c.fillStyle = g; c.fillRect(0, 0, V.W, V.H);
  // hills
  c.fillStyle = Rg.grass2; c.beginPath(); c.moveTo(0, V.H * 0.72); for (let x = 0; x <= V.W; x += 20) c.lineTo(x, V.H * 0.7 - Math.sin(x / 50) * 16); c.lineTo(V.W, V.H); c.lineTo(0, V.H); c.fill();
  c.fillStyle = Rg.grass; c.fillRect(0, V.H * 0.8, V.W, V.H * 0.2);
  // the trebuchet swinging away
  const arm = (Math.sin(S.time * 1.4) * 0.5 + 0.5);
  c.save(); c.translate(V.W / 2 - 60, V.H * 0.8 - 72); c.scale(1.6, 1.6); trebuchet(0, 0, arm, null); c.restore();
  FX.updateParts(dt); FX.drawParts();
  FX.weather('petals', dt, V.W, V.H);
}
