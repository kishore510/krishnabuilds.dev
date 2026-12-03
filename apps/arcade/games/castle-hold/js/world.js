// Runs a night of the siege (siege.js), turns its events into sound and
// pictures, and draws the scene: sky, castle, defenders, the host, shots,
// effects and the HUD on the earth strip. Also the day scene between nights.
import { V, OUT, ell, label, line, roundRect, coin, hexA, clamp } from './gfx.js';
import { FIELD, FOES, POSTS, POST_KINDS, NIGHTS, SEASONS, UNITS, VOLLEY, OIL, MAX_LVL, HINTS } from './data.js';
import * as G from './siege.js';
import * as A from './audio.js';
import * as F from './fx.js';
import { drawSky, weather, view, layout } from './scenery.js';
import { drawArcher, drawGunner, drawCannon, drawSpear, drawRider, drawFoe, drawShot, drawShell, drawCastleBack, drawCastleFront, ladderShape, warnMark } from './art.js';
import { SAVE, persist } from './save.js';

export const S = {
  s: null, run: null, mode: 'menu', t: 0, acc: 0, slow: 1, slowUntil: 0, shake: 0, flash: 0, flashC: '#ff3b3b',
  banner: null, aim: false, aimX: null, killT: [], lastWall: -99, aims: {}, pick: null, goldPos: { x: 120, y: 420 },
  onEnd: null, onHint: null, hintsNow: [], lastChop: 0, lastClash: 0, lastThunk: 0, music: 0, pulse: 0, coach: 0,
};
export function setSiege(s) { S.s = s; S.run = null; S.mode = 'day'; }

// ---------- a night ----------
export function startNight(onEnd) {
  const s = S.s;
  S.run = G.beginNight(s); S.mode = 'night'; S.t = 0; S.acc = 0; S.killT = []; S.lastWall = -99; S.aim = false; S.onEnd = onEnd; S.hintsNow = [];
  F.clearParts();
  const N = NIGHTS[s.night];
  S.banner = { text: `NIGHT ${s.night + 1}`, sub: N.name.toUpperCase(), t: 0, life: 3 };
  A.startSong(SEASONS[s.season].song, 'game', () => S.music);
  A.sfx.warn();
  // the first nights teach the tricks
  if (!SAVE.hintsSeen.volley) S.hintsNow.push({ at: 9, key: 'volley' });
  if (s.tree.walls >= 2 && !SAVE.hintsSeen.oil) S.hintsNow.push({ at: 4, key: 'oil' });
}
export function showDay() { S.mode = 'day'; S.run = null; S.aim = false; S.banner = null; }

function musicLevel(run) {
  const recent = S.killT.filter((t) => run.t - t < 8).length;
  let L = 0;
  if (recent >= 2) L++;
  if (recent >= 6) L++;
  if (run.t - S.lastWall > 9 && run.t > 8) L++;
  return Math.min(3, L);
}

export function update(dt) {
  S.t += dt;
  F.updateParts(dt);
  if (S.shake > 0) S.shake = Math.max(0, S.shake - dt * 2.4);
  if (S.flash > 0) S.flash = Math.max(0, S.flash - dt * 2);
  if (S.banner) { S.banner.t += dt; if (S.banner.t > S.banner.life) S.banner = null; }
  const run = S.run;
  if (S.mode !== 'night' || !run || (run.done && !S.onEnd)) return;
  // slow motion while a hint card or the pick menu is up
  const slow = S.pick ? 0.35 : S.slowUntil > S.t ? 0.12 : 1;
  S.acc += dt * slow;
  let n = 0;
  while (!run.done && S.acc >= FIELD.dt && n++ < 10) {
    S.acc -= FIELD.dt; G.step(run);
    handle(run);
    if (run.done) break;
  }
  if (S.acc > FIELD.dt * 4) S.acc = 0;
  S.music = musicLevel(run);
  // Ironjaw brings his own song
  if (run.enemies.some((e) => e.type === 'warlord') && A.getSong() !== null && A.getSongMode() === 'game' && !S.bossSong) { S.bossSong = true; A.startSong('boss', 'game', () => S.music); }
  for (const h of S.hintsNow) if (!h.done && run.t >= h.at) { h.done = true; hint(h.key); }
  if (run.done && S.onEnd) {
    S.bossSong = false;
    if (run.done === 'fall') { S.shake = V.reduced ? 0 : 1; A.fadeSong(1.5); A.sfx.lose(); }
    else { A.fadeSong(1.2); A.sfx.dawn(); if (S.s.won) F.confetti(V.W); }
    const cb = S.onEnd; S.onEnd = null;
    setTimeout(() => cb && cb(run), run.done === 'fall' ? 1600 : 1300);
  }
}
function hint(key) {
  if (SAVE.hintsSeen[key] || !HINTS[key]) return;
  SAVE.hintsSeen[key] = true; persist();
  S.slowUntil = S.t + 2.2;
  S.onHint && S.onHint(key);
}

function shake(v) { if (!V.reduced) S.shake = Math.max(S.shake, v); }
function flash(v, c) { if (!V.reduced) { S.flash = Math.max(S.flash, v); S.flashC = c || '#ff3b3b'; } }
const HOST_C = ['#c0392b', '#f4b33d', '#7a4a2a'];

function handle(run) {
  for (const e of run.events) {
    switch (e.e) {
      case 'shoot': {
        const p = POSTS.find((q) => q.id === e.id);
        S.aims[e.id] = Math.atan2(e.ty - (p.y - 21), e.tx - p.x);
        if (e.type === 'archer') A.sfx.bow();
        else if (e.type === 'gunner') { A.sfx.gun(); F.smoke(p.x + 34, p.y - 22, 3); }
        else { A.sfx.cannon(); F.smoke(p.x + 30, p.y - 16, 6, true); shake(0.12); }
        break;
      }
      case 'hit':
        if (S.t - S.lastThunk > 0.05) { S.lastThunk = S.t; A.sfx.thunk(); }
        F.sparks(e.x, e.y, e.weak ? '#c9d0d8' : e.strong ? '#ff9f1c' : '#ffe066', e.weak ? 3 : 5);
        if (e.weak && Math.random() < 0.3) F.popText(e.x, e.y - 10, 'TINK', '#c9d0d8', 12);
        break;
      case 'kill': {
        S.killT.push(run.t); if (S.killT.length > 30) S.killT.shift();
        A.sfx.kill(); A.sfx.coin();
        F.burst(e.x, e.y, HOST_C[e.id % 3], 10, 1);
        F.popText(e.x, e.y - 16, '+' + e.gold, '#ffd23f', 15);
        const sp = toScreenPt(e.x, e.y); F.flyCoin(sp.x, sp.y, S.goldPos.x, S.goldPos.y);
        if (e.type === 'ram' || e.type === 'tower' || e.type === 'warlord' || e.type === 'bombard') { F.comic(e.x, e.y - 30, 'kill'); F.chips(e.x, e.y, '#8a5a2a', 12); F.smoke(e.x, e.y, 8, true); shake(0.3); A.sfx.blast(); }
        if (e.type === 'warlord') { flash(0.6, '#ffe066'); S.banner = { text: 'IRONJAW FALLS!', sub: 'THE HOST WAVERS', t: 0, life: 2.5 }; }
        break;
      }
      case 'blast': A.sfx.blast(); F.smoke(e.x, e.y, 6, true); F.ring(e.x, e.y, '#ffd166'); F.chips(e.x, e.y, SEASONS[S.s.season].earth, 6); if (e.any) F.comic(e.x, e.y - 40, 'blast'); shake(0.14); break;
      case 'wall': {
        S.lastWall = run.t;
        const big = e.kind !== 'chop';
        if (e.kind === 'chop') { if (S.t - S.lastChop > 0.12) { S.lastChop = S.t; A.sfx.chop(); } F.chips(e.x + 4, e.y, '#bdb6ca', 2); }
        else { A.sfx.wall(true); F.chips(e.x, e.y, '#bdb6ca', 10); F.smoke(e.x, e.y, 5, true); shake(e.kind === 'shell' ? 0.25 : 0.4); flash(0.35); }
        if (e.kind === 'ram') F.comic(e.x + 20, e.y - 30, 'ram');
        if (e.kind === 'smash') F.comic(e.x + 30, e.y - 50, 'smash');
        if (e.kind === 'shell') F.ring(e.x, e.y, '#ff9f1c');
        if (big) F.popText(e.x + 20, e.y - 20, '-' + Math.round(e.dmg), '#ff4d4d', 16);
        break;
      }
      case 'ladder': A.sfx.ladder(); S.coach = 3; break;
      case 'ladderUp': A.sfx.ladder(); break;
      case 'ladderDrop': A.sfx.topple(); break;
      case 'shove': { A.sfx.shove(); const p = G.ladderPoint(e.i, 0.85); F.comic(p.x + 30, p.y - 10, 'shove'); break; }
      case 'topple': { A.sfx.topple(); const p = G.ladderPoint(e.i, 0); F.chips(p.x + 30, FIELD.ground - 4, '#c08a4a', 8); shake(0.15); break; }
      case 'over': A.sfx.over(); F.comic(e.x + 10, e.y - 20, 'over'); flash(0.3); break;
      case 'volley': A.sfx.volley(); F.arrowRain(e.x, VOLLEY.radius, VOLLEY.delay); S.aim = false; break;
      case 'volleyLand': A.sfx.volleyLand(e.n); F.smoke(e.x, FIELD.ground - 4, 4); if (e.n) F.comic(e.x, FIELD.ground - 90, 'volley'); break;
      case 'pour': A.sfx.pour(); F.oilSplash(OIL.from, OIL.to, FIELD.ground - 2); break;
      case 'oil': A.sfx.oil(); F.smoke(250, FIELD.ground - 10, 10, true); if (e.n) F.comic(260, FIELD.ground - 110, 'oil'); break;
      case 'charge': A.sfx.charge(); break;
      case 'chargeGo': A.sfx.gallop(); break;
      case 'impact': A.sfx.impact(e.braced); F.sparks(e.x, e.y, '#ffffff', 8); if (e.braced) F.comic(e.x, e.y - 40, 'brace'); shake(0.12); break;
      case 'clash': if (S.t - S.lastClash > 0.08) { S.lastClash = S.t; A.sfx.clang(); } F.sparks(e.x, e.y, '#ffffff', 4); break;
      case 'hurtUnit': F.burst(e.x, e.y, '#ff6b6b', 4, 0.6); break;
      case 'unitFall': A.sfx.unitFall(); F.smoke(e.x, FIELD.ground - 10, 6); F.popText(e.x, FIELD.ground - 60, UNITS[e.type].name + ' fell', '#ff9f9f', 14); break;
      case 'fuse': A.sfx.fuse(); break;
      case 'boom': A.sfx.boom(); F.smoke(e.x, e.y, 8, true); break;
      case 'ramWind': if (!e.after) A.sfx.ramWind(); break;
      case 'bridge': A.sfx.warn(); break;
      case 'unload': A.sfx.blast(); F.smoke(e.x, FIELD.ground - 150, 8, true); S.banner = { text: 'THE BRIDGE DROPS!', sub: 'RAIDERS AT THE WALL', t: 0, life: 2 }; break;
      case 'hornWind': A.sfx.hornWind(); break;
      case 'horn': A.sfx.horn(); A.duck(1.4); flash(0.4, '#c77dff'); S.banner = { text: 'THE HOST CHARGES!', sub: 'IRONJAW SOUNDS HIS HORN', t: 0, life: 2 }; shake(0.2); break;
      case 'warn': S.banner = { text: e.text, sub: '', t: 0, life: 2.2 }; A.sfx.warn(); break;
      case 'newFoe': if (HINTS[e.type] && !SAVE.hintsSeen[e.type]) S.hintsNow.push({ at: run.t + (e.type === 'ladder' ? 3.5 : 1.2), key: e.type }); break;
      case 'place': A.sfx.place(); { const p = POSTS.find((q) => q.id === e.id); F.burst(p.x, p.y - 20, '#ffd23f', 10); F.ring(p.x, p.y - 20, '#ffd23f'); } break;
      case 'upgrade': A.sfx.upgrade(); { const p = POSTS.find((q) => q.id === e.id); F.sparks(p.x, p.y - 30, '#ffd23f', 10); F.popText(p.x, p.y - 56, 'LEVEL ' + e.lvl, '#ffd23f', 15); } break;
      case 'sell': A.sfx.coin(); break;
      case 'broke': A.sfx.no(); { const p = POSTS.find((q) => q.id === e.id); F.popText(p.x, p.y - 50, 'Not enough gold', '#ff9f9f', 13); } break;
    }
  }
  run.events.length = 0;
}

// ---------- input helpers (world coordinates) ----------
export function toScreenPt(x, y) { return { x: x * view.Z, y: y * view.Z + view.oy }; }
export function hitTest(wx, wy) {
  const run = S.run, s = S.s;
  if (run) for (let i = 0; i < 3; i++) {
    const L = run.ladders[i];
    if (!L || (L.state !== 'rise' && L.state !== 'up')) continue;
    // distance to the ladder's line, generous
    const a = G.ladderPoint(i, 0), b = G.ladderPoint(i, 1);
    const k = clamp(((wx - a.x) * (b.x - a.x) + (wy - a.y) * (b.y - a.y)) / ((b.x - a.x) ** 2 + (b.y - a.y) ** 2), 0, 1);
    const px = a.x + (b.x - a.x) * k, py = a.y + (b.y - a.y) * k;
    if (Math.hypot(wx - px, wy - py) < 34) return { kind: 'ladder', i };
  }
  let best = null, bd = 34;
  for (const p of G.activePosts(s)) {
    const r = run && run.units[p.id], px = r && r.kind === 'melee' ? r.ux : p.x;
    const d = Math.hypot(wx - px, wy - (p.y - 22));
    if (d < bd) { bd = d; best = p; }
  }
  if (best) return { kind: 'post', post: best };
  if (wy < FIELD.ground + 10 && wx > FIELD.wallX + 10) return { kind: 'field', x: wx };
  return null;
}

// ---------- drawing ----------
export function drawScene(dt) {
  const c = V.ctx, s = S.s, run = S.run, t = S.t;
  layout();
  S.pulse = A.pulse();
  const night = S.mode === 'night';
  const moonK = run ? clamp(run.t / Math.max(40, (run.queue.length ? run.queue[run.queue.length - 1].t : 60) + 15), 0, 1) : 0.2;
  drawSky(s ? s.season : 0, !night && S.mode !== 'menu', V.dpr || 1, t, moonK, S.pulse);
  c.save();
  if (S.shake > 0) { const m = S.shake * 9; c.translate((Math.random() * 2 - 1) * m, (Math.random() * 2 - 1) * m); }
  c.save(); c.translate(0, view.oy); c.scale(view.Z, view.Z);
  if (s) drawWorld(s, run, t, dt);
  c.restore();
  weather(s ? s.season : 0, dt, t);
  c.restore();
  if (S.flash > 0) { c.fillStyle = hexA(S.flashC, S.flash * 0.35); c.fillRect(0, 0, V.W, V.H); }
  if (run && run.rally > 0) { c.fillStyle = `rgba(199,125,255,${0.08 + 0.05 * Math.sin(t * 10)})`; c.fillRect(0, 0, V.W, V.H); }
  if (s && (S.mode === 'night' || S.mode === 'day')) drawHud(s, run, t);
  F.drawParts(true);
  if (S.banner) drawBanner(S.banner);
}

function unitArgs(id, t, dt) { return { id: id.charCodeAt(0) * 7 + id.charCodeAt(1), t, dt, pulse: S.pulse }; }
function drawWorld(s, run, t, dt) {
  const wallFrac = s.wall / G.wallMax(s);
  drawCastleBack(s, t, S.pulse, wallFrac);
  // the battlement: archers and gunners stand behind the parapet
  for (const p of G.activePosts(s)) if (p.kind === 'bat') drawPostUnit(s, run, p, t, dt);
  drawCastleFront(s);
  for (const p of G.activePosts(s)) if (p.kind === 'gal') drawPostUnit(s, run, p, t, dt);
  // empty posts glow (brighter in the day, or with gold to spend)
  for (const p of G.activePosts(s)) if (!s.posts[p.id]) drawEmptyPost(s, p, t);
  // ladders, then everything on the ground in depth order
  if (run) run.ladders.forEach((L, i) => L && drawLadder(L, i, t));
  const ground = [];
  if (run) for (const e of run.enemies) ground.push({ z: e.type === 'climber' ? 2 : e.z, e });
  for (const p of G.activePosts(s)) if (p.kind === 'yard' && s.posts[p.id]) ground.push({ z: 0.5, p });
  ground.sort((a, b) => a.z - b.z);
  for (const g of ground) {
    if (g.e) {
      const e = g.e, oy = e.type === 'climber' || e.state === 'raise' ? 0 : (e.z - 0.5) * 8;
      V.ctx.save(); V.ctx.translate(0, oy);
      drawFoe(e, t, dt, S.pulse);
      foeBar(e);
      V.ctx.restore();
    } else drawYard(s, run, g.p, t, dt);
  }
  if (run) {
    for (const sh of run.shots) drawShot(sh, t);
    for (const sh of run.shells) { const p = drawShell(sh); if (Math.random() < 0.5) F.smoke(p.x, p.y, 1); }
    // the volley target ring while aiming
    if (S.aim && S.aimX != null) aimRing(S.aimX, t);
    for (const pd of run.pending) if (pd.kind === 'volley') { V.ctx.globalAlpha = 0.6; aimRing(pd.x, t, true); V.ctx.globalAlpha = 1; }
  }
  F.drawParts(false);
}
function aimRing(x, t, locked) {
  const c = V.ctx, y = FIELD.ground - 4, r = VOLLEY.radius;
  c.save(); c.setLineDash([8, 6]); c.lineDashOffset = -t * 30;
  c.beginPath(); c.ellipse(x, y, r, r * 0.22, 0, 0, Math.PI * 2); c.lineWidth = 3; c.strokeStyle = locked ? '#ffd23f' : '#ffffff'; c.stroke();
  c.restore();
  if (!locked) { line(x, y - 30, x, y - 8, 3, '#ffffff'); label('VOLLEY HERE', x, y - 42, 13, '#fff7e8'); }
}
function drawEmptyPost(s, p, t) {
  const c = V.ctx, y = p.y - 18, can = POST_KINDS[p.kind].some((ty) => G.unlocked(s, ty) && s.gold >= UNITS[ty].cost);
  const day = S.mode === 'day', k = 0.5 + 0.5 * Math.sin(t * 4 + p.x);
  const r = 13 + (can ? k * 2 + S.pulse * 2 : 0);
  ell(p.x, y, r + 6, r + 6, `rgba(255,210,63,${can ? (day ? 0.35 : 0.22) : 0.08})`);
  ell(p.x, y, r, r, can ? '#fff7e8' : 'rgba(255,247,232,.45)', 2.4);
  label('+', p.x, y + 1, 18, can ? '#1fa3a0' : '#a99ab0');
}
function drawPostUnit(s, run, p, t, dt) {
  const u = s.posts[p.id];
  if (!u) return;
  const r = run && run.units[p.id];
  const a = Object.assign(unitArgs(p.id, t, dt), { anim: r ? r.anim : 0, lvl: u.lvl, fire: s.tree.archery >= 2 });
  const aim = S.aims[p.id] != null ? S.aims[p.id] : 0.1;
  if (u.type === 'archer') drawArcher(p.x, p.y, a, aim);
  else if (u.type === 'gunner') drawGunner(p.x, p.y, a, aim);
  else drawCannon(p.x, p.y, a, aim);
  if (S.pick && S.pick.id === p.id) selRing(p.x, p.y - 22, t);
}
function drawYard(s, run, p, t, dt) {
  const u = s.posts[p.id], r = run && run.units[p.id];
  const x = r ? r.ux : p.x, moving = r && (r.state === 'advancing' || r.state === 'returning' || (r.state === 'fighting' && r.target && Math.abs(r.target.x - r.ux) > 22));
  const a = Object.assign(unitArgs(p.id, t, dt), { anim: r ? r.anim : 0, lvl: u.lvl, dir: r && (r.state === 'returning' ? x > p.x : r.target && r.target.x < x) ? -1 : 1, walk: moving ? (t * (u.type === 'rider' ? 2.4 : 1.6)) % 1 : null, hunting: r && r.hunting });
  if (u.type === 'spear') drawSpear(x, FIELD.ground, a); else drawRider(x, FIELD.ground, a);
  const hp = u.hp != null ? u.hp / G.stats(s, u.type, u.lvl).hp : 1;
  if (hp < 0.999) bar(x, FIELD.ground - (u.type === 'rider' ? 86 : 62), 30, hp, '#3ddc97');
  if (S.pick && S.pick.id === p.id) selRing(x, FIELD.ground - 22, t);
}
function selRing(x, y, t) { const c = V.ctx; c.save(); c.setLineDash([6, 5]); c.lineDashOffset = -t * 20; c.beginPath(); c.arc(x, y, 30, 0, Math.PI * 2); c.lineWidth = 3; c.strokeStyle = '#ffd23f'; c.stroke(); c.restore(); }
function bar(x, y, w, k, color) {
  roundRect(x - w / 2 - 1.5, y - 1.5, w + 3, 7, 3); V.ctx.fillStyle = OUT; V.ctx.fill();
  roundRect(x - w / 2, y, Math.max(0, w * k), 4, 2); V.ctx.fillStyle = color; V.ctx.fill();
}
function foeBar(e) {
  if (e.type === 'warlord' || e.dead || e.spent || e.hp >= e.max) return;
  const r = FOES[e.type].r;
  bar(e.x, e.y - r * 2 - (e.type === 'tower' ? 170 : e.type === 'outrider' ? 50 : e.type === 'ram' ? 10 : 26), Math.max(22, r * 1.6), e.hp / e.max, '#ff6b6b');
}
function drawLadder(L, i, t) {
  const c = V.ctx, ft = G.LADDERS[i];
  let k = 1, tip = 0;
  if (L.state === 'rise') k = clamp(L.t / L.rise, 0, 1);
  if (L.state === 'shove') tip = clamp(L.t / 0.35, 0, 1) * 0.25;
  if (L.state === 'fall') tip = 0.25 + clamp(L.t / 0.8, 0, 1) * 1.2;
  // the ladder pivots on its foot: lying flat (k=0) → against the wall (k=1) → pushed back and down
  const full = Math.atan2(ft.top - FIELD.ground, FIELD.wallX - ft.foot), len = Math.hypot(FIELD.wallX - ft.foot, ft.top - FIELD.ground) + 8;
  const ang = Math.PI + (full - Math.PI) * k + tip; // lying → standing; tips away from the wall when shoved
  c.save(); c.globalAlpha = L.state === 'fall' ? clamp(1 - (L.t - 0.5) / 0.3, 0, 1) : 1;
  ladderShape(ft.foot, FIELD.ground, ft.foot + Math.cos(ang) * len, FIELD.ground + Math.sin(ang) * len, 12);
  c.restore();
  if (L.state === 'rise' || L.state === 'up') {
    // the coach: a bouncing TAP marker; the ring shows how long the rise has left
    const p = G.ladderPoint(i, 0.62), b = Math.abs(Math.sin(t * 7)) * 6;
    if (L.state === 'rise') warnMark(p.x + 46, p.y - 34 - b, k, t, '#ffd23f');
    else { roundRect(p.x + 26, p.y - 48 - b, 44, 22, 8); c.fillStyle = '#ffd23f'; c.fill(); c.lineWidth = 2.4; c.strokeStyle = OUT; c.stroke(); label('TAP!', p.x + 48, p.y - 37 - b, 13, '#2a0f2c'); }
  }
}

// ---------- HUD (screen space) ----------
function drawHud(s, run, t) {
  const c = V.ctx, gy = FIELD.ground * view.Z + view.oy + 8, h = V.H - gy;
  const y = gy + Math.max(4, (h - 40) / 2);
  // the wall
  const wm = G.wallMax(s), wk = clamp(s.wall / wm, 0, 1);
  card(10, y, 176, 38);
  label('WALL', 40, y + 19, 14, '#fff7e8');
  roundRect(66, y + 11, 110, 16, 6); c.fillStyle = '#3a2a3a'; c.fill();
  const col = wk > 0.5 ? '#3ddc97' : wk > 0.25 ? '#ffd23f' : '#ff4d4d';
  roundRect(66, y + 11, Math.max(6, 110 * wk), 16, 6); c.fillStyle = col; c.fill();
  if (run && run.t - S.lastWall < 0.25) { roundRect(66, y + 11, 110, 16, 6); c.fillStyle = 'rgba(255,255,255,.5)'; c.fill(); }
  roundRect(66, y + 11, 110, 16, 6); c.lineWidth = 2.4; c.strokeStyle = OUT; c.stroke();
  label(String(Math.ceil(s.wall)), 121, y + 19, 12, '#fff7e8');
  // gold
  card(194, y, 100, 38);
  coin(216, y + 19, 10);
  label(String(s.gold), 260, y + 19, 17, '#ffd23f');
  S.goldPos = { x: 216, y: y + 19 };
  // the night and what is left of the host
  const N = NIGHTS[Math.min(s.night, NIGHTS.length - 1)];
  const cx = Math.max(400, V.W * 0.5);
  if (run) {
    const left = G.left(run), tot = run.total || 1;
    label(`NIGHT ${s.night + 1} · ${N.name.toUpperCase()}`, cx, y + 10, 13, '#fff7e8');
    roundRect(cx - 80, y + 22, 160, 10, 4); c.fillStyle = '#3a2a3a'; c.fill();
    roundRect(cx - 80, y + 22, 160 * clamp(1 - left / tot, 0, 1), 10, 4); c.fillStyle = SEASONS[s.season].accent; c.fill();
    roundRect(cx - 80, y + 22, 160, 10, 4); c.lineWidth = 2; c.strokeStyle = OUT; c.stroke();
  } else if (S.mode === 'day') {
    label(s.night === 0 ? 'THE HOST IS COMING' : `DAY ${s.night} · ${SEASONS[s.season].name.toUpperCase()}`, cx, y + 19, 14, '#fff7e8');
  }
  // Ironjaw's health along the top
  const boss = run && run.enemies.find((e) => e.type === 'warlord' && !e.dead);
  if (boss) {
    const bw = Math.min(360, V.W * 0.4), bx = V.W / 2 - bw / 2;
    label('IRONJAW', V.W / 2, 22, 15, '#ff9f9f');
    roundRect(bx, 34, bw, 12, 5); c.fillStyle = '#3a2a3a'; c.fill();
    roundRect(bx, 34, bw * clamp(boss.hp / boss.max, 0, 1), 12, 5); c.fillStyle = run.rally > 0 ? '#c77dff' : '#ff4d4d'; c.fill();
    roundRect(bx, 34, bw, 12, 5); c.lineWidth = 2.4; c.strokeStyle = OUT; c.stroke();
  }
}
function card(x, y, w, h) {
  const c = V.ctx;
  roundRect(x, y + 3, w, h, 12); c.fillStyle = OUT; c.fill();
  roundRect(x, y, w, h, 12); c.fillStyle = '#4a2a4a'; c.fill(); c.lineWidth = 2.6; c.strokeStyle = OUT; c.stroke();
}
function drawBanner(b) {
  const c = V.ctx, k = b.t < 0.25 ? b.t / 0.25 : b.t > b.life - 0.3 ? (b.life - b.t) / 0.3 : 1;
  c.save(); c.globalAlpha = clamp(k, 0, 1);
  const y = V.H * 0.3, s = 0.8 + 0.2 * Math.min(1, b.t / 0.25);
  c.translate(V.W / 2, y); c.scale(s, s);
  const w = Math.max(260, b.text.length * 20 + 40);
  roundRect(-w / 2, -30, w, b.sub ? 64 : 48, 14); c.fillStyle = '#fff7e8'; c.fill(); c.lineWidth = 3.5; c.strokeStyle = OUT; c.stroke();
  label(b.text, 0, -6, 28, '#c0392b');
  if (b.sub) label(b.sub, 0, 22, 14, '#2a0f2c', 'center', 800);
  c.restore();
}

// the title / keep backdrop: the castle at dusk with a few defenders, no battle
let menuS = null, menuKey = '';
export function drawMenuScene(dt, season, keep) {
  S.t += dt; F.updateParts(dt);
  const key = season + JSON.stringify(keep);
  if (key !== menuKey) {
    menuKey = key; menuS = G.newSiege({ season, keep, seed: 1 });
    const show = { b0: 'archer', b1: 'archer', b2: 'archer', b3: 'archer', g0: 'cannon', g1: 'gunner', y0: 'spear', y1: 'rider' };
    for (const id in show) if (id in menuS.posts) menuS.posts[id] = { type: show[id], lvl: id === 'b2' ? 3 : 1, spent: 0 };
  }
  const ps = S.s, pm = S.mode, pr = S.run;
  S.s = menuS; S.mode = 'menu'; S.run = null;
  drawScene(dt);
  S.s = ps; S.mode = pm; S.run = pr;
}
