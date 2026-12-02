// The game itself: the squad, enemies, commands, combat, missions, the Drum
// Trial, and drawing the play scene and HUD. One audio clock drives it all:
// `pos` is the beat position heard right now.
import { BEAT, GROUND as G, START_X, CMDS, CLASSES, ETYPES, BOSS_MOVES, MISSIONS, TRIAL, TRIAL_THEMES, TRIAL_SONGS, THEMES, DRUMS, FRENZY_AT, VETERAN } from './data.js';
import { createRhythm, resetRhythm, hit as rhythmHit, tick as rhythmTick } from './rhythm.js';
import * as A from './audio.js';
import { V, OUT, ell, label, roundRect, hexA, line } from './gfx.js';
import { poseFor, drawWarrior, drawChief, springStep, ACT_LEN } from './rig.js';
import { drawFoe, drawTele, drawBossBar } from './foes.js';
import { drawSky, drawLayers, drawGround, drawForeground, weather, vignette } from './scenery.js';
import { parts, popText, burst, dust, feathers, comic, ring, confetti, thorns, boulders, bolt, updateParts, drawParts, edgePulse } from './fx.js';
import { SAVE, slots } from './save.js';

export const R = createRhythm();
export const S = {
  active: false, mission: null, trial: false, vet: false, theme: 'dawn',
  squad: [], chief: null, enemies: [], shots: [], ambers: [], decals: [],
  squadX: START_X, squadMove: null, camX: 0, shake: 0, frenzyFlash: 0, flash: 0,
  banner: null, judge: null, hint: null, outcome: null, endAt: 0, lastBeat: -99,
  rally: false, dodgeUntil: -1, amber: 0, loot: { hide: 0, bone: 0, ember: 0 }, lost: 0, preyTotal: 0, preyCaught: 0,
  kills: 0, trialSpawnX: 0, trialWave: 0, heardNow: 0, pos: 0, onFinish: null, victoryT: 0,
};
let hintsShown = new Set();

// ---------- setup ----------
function gearMult(cls) { return CLASSES[cls].gear[SAVE.gear[cls] || 0][1]; }
function makeUnit(cls) {
  const C = CLASSES[cls], gm = gearMult(cls), tanky = cls === 'shield' || cls === 'brute';
  const hp = Math.round(C.hp * (tanky ? gm : 1));
  const dmg = C.dmg * (tanky ? 1 : gm) * (1 + 0.1 * SAVE.perks.whet) * (cls === 'shield' || cls === 'brute' ? 1 + 0.15 * (SAVE.gear[cls] || 0) : 1);
  return { cls, tier: SAVE.gear[cls] || 0, hp, max: hp, dmg, heal: 5 * (cls === 'mender' ? gm : 1), off: 0, alive: true, flash: 0, huh: 0, lunge: 0, lungeTo: 0, act: null, actT: 9, phase: Math.random() * 6, hurtT: 0, braceT: 9, blink: Math.random() * 4, deadT: 0, fire: false };
}
export function buildSquad(list) {
  const order = ['shield', 'brute', 'spear', 'archer', 'mender'];
  const units = order.flatMap((c) => list.filter((x) => x === c).map(makeUnit));
  let x = 0, prev = null;
  for (const u of units) { if (prev && prev !== u.cls) x += 12; u.off = -x; x += u.cls === 'brute' ? 30 : 23; prev = u.cls; }
  return { units, chief: { off: -x - 24, hitT: 9, hitDrum: 'dum', arm: 0 } };
}
function makeEnemy(type, x) {
  const T = ETYPES[type], vet = S.vet ? VETERAN.hp : 1, trial = S.trial ? 1 + S.trialWave * 0.07 : 1;
  const hp = Math.round(T.hp * vet * trial);
  return { type, x, hp, max: hp, alive: true, flash: 0, tele: null, cd: T.every || 0, hopT: 1, hopFrom: x, hopTo: x, deadT: 0, rage: false, act: null, actT: 9, shakeT: 0, fleeing: 0, phase: 0, atkName: null, armorBroken: false };
}

export function startRun(idx, opts) {
  const m = opts.trial ? TRIAL : MISSIONS[idx];
  S.mission = m; S.trial = !!opts.trial; S.vet = !!opts.vet;
  S.theme = S.trial ? TRIAL_THEMES[Math.floor(Math.random() * 3)] : m.theme;
  const sq = buildSquad(SAVE.squad.slice(0, slots())); S.squad = sq.units; S.chief = sq.chief;
  S.enemies = S.trial ? [] : m.ents.map(([t, x]) => makeEnemy(t, x));
  S.enemies.sort((a, b) => a.x - b.x);
  S.preyTotal = S.enemies.filter((e) => ETYPES[e.type].prey).length; S.preyCaught = 0;
  S.shots = []; S.ambers = []; S.decals = []; parts.length = 0;
  S.squadX = START_X; S.squadMove = null; S.camX = START_X - (V.W / V.Z) * 0.4; S.shake = 0; S.frenzyFlash = 0; S.flash = 0;
  S.banner = null; S.judge = null; S.hint = null; S.outcome = null; S.endAt = 0; S.lastBeat = -99; S.victoryT = 0;
  S.rally = false; S.dodgeUntil = -1; S.amber = 0; S.loot = { hide: 0, bone: 0, ember: 0 }; S.lost = 0; S.kills = 0;
  S.trialSpawnX = 700; S.trialWave = 0;
  resetRhythm(R); hintsShown = new Set();
  A.initAudio();
  const song = S.trial ? TRIAL_SONGS[Math.floor(Math.random() * TRIAL_SONGS.length)] : m.song;
  A.startSong(song, 'game', musicLevel);
  S.active = true;
  hintEvent('start');
}
export function musicLevel() { return R.frenzy ? 3 : R.combo >= 3 ? 2 : R.combo >= 1 ? 1 : 0; }
const unlocked = () => S.mission.cmds;
const beatPos = (t) => (t - A.songTime()) / BEAT;
const frenzyAt = () => FRENZY_AT - SAVE.perks.drum;

// ---------- input ----------
export function onDrum(d, stamp) {
  if (!S.active || S.outcome) return;
  if (d === 'ring' && !unlocked().some((c) => CMDS[c].seq.includes('ring'))) return;
  A.drum(d);
  const ch = S.chief; ch.hitT = 0; ch.hitDrum = d; ch.arm = 1 - ch.arm;
  const pos = beatPos(A.heard(stamp) - SAVE.offset / 1000);
  handle(rhythmHit(R, d, pos, { unlocked: unlocked(), frenzyAt: frenzyAt() }));
}
function handle(events) {
  for (const e of events) {
    if (e.type === 'judge') S.judge = { text: e.text, color: e.q === 2 ? '#7ae582' : e.q === 1 ? '#ffe066' : '#ff4d6d', t: 0 };
    else if (e.type === 'huh') A.huh();
    else if (e.type === 'confused') S.squad.forEach((u) => { if (u.alive) u.huh = 0.9; });
    else if (e.type === 'comboLost') popText(V.W / 2, 128, 'combo lost', '#fff7e8', 16, true);
    else if (e.type === 'brace') S.squad.forEach((u) => (u.braceT = 0));
    else if (e.type === 'leap') leap(e.until);
    else if (e.type === 'execute') execute(e);
  }
}
function execute(e) {
  const t0 = A.songTime() + e.respStart * BEAT;
  A.chant(e.cmd, t0, R.frenzy);
  A.duck(t0, BEAT * 3.6);
  if (e.frenzyStart) { A.sfx.frenzy(t0); S.frenzyFlash = 1; hintEvent('frenzy'); }
  S.banner = { text: CMDS[e.cmd].name + '!', color: CMDS[e.cmd].color };
  for (let k = 0; k < 4; k++) queue(e.respStart + k, () => ACTIONS[e.cmd](k));
  SAVE.bestCombo = Math.max(SAVE.bestCombo, R.combo);
  hintEvent('cmd:' + e.cmd);
}
const actQ = [];
function queue(beat, fn) { actQ.push({ beat, fn }); actQ.sort((a, b) => a.beat - b.beat); }

// ---------- tribe actions (k = beat 0..3 of the chant) ----------
function frontX() { const f = S.squad.find((u) => u.alive); return S.squadX + (f ? f.off : 0); }
const enemyLeft = (e) => e.x - ETYPES[e.type].w / 2;
function blockLimit() { let lim = Infinity; for (const e of S.enemies) { const T = ETYPES[e.type]; if (e.alive && !T.prey && !T.hidden && !T.air) lim = Math.min(lim, enemyLeft(e) - 34); } return lim; }
function windAt(pos) { return S.mission.wind ? S.mission.wind * Math.sin(pos / 12) : 0; }
function moveSquad(to, dur, kind) { S.squadMove = { from: S.squadX, to, t0: S.heardNow, dur, kind }; }

const ACTIONS = {
  march(k) {
    const lim = blockLimit() - (frontX() - S.squadX);
    const to = Math.min(S.squadX + (R.frenzy ? 52 : 42), lim);
    if (to > S.squadX + 1) { moveSquad(to, BEAT * 0.85, 'march'); for (const u of S.squad) if (u.alive && Math.random() < 0.35) dust(S.squadX + u.off, G, 2); }
    else if (k === 0) { popText(frontX() + 20, G - 100, 'blocked!', '#fff7e8', 16); hintEvent('blocked'); }
  },
  strike(k) {
    const mult = (0.8 + 0.1 * R.quality) * (R.frenzy ? 1.5 : 1) * (S.rally ? 2 : 1);
    const fire = S.rally;
    for (const u of S.squad) {
      if (!u.alive) continue;
      u.fire = fire;
      const ux = S.squadX + u.off;
      if (u.cls === 'shield' || u.cls === 'brute') {
        const hitBeat = u.cls === 'shield' ? (k === 0 || (R.frenzy && k === 2)) : (k === 1 || (R.frenzy && k === 3));
        if (hitBeat) {
          const tgt = targetFor(ux, CLASSES[u.cls].range, false);
          u.lungeTo = tgt ? Math.max(0, enemyLeft(tgt) - ux - 14) : 16; u.act = 'swing'; u.actT = 0;
          if (tgt) queue(R.respStart + k + 0.5, () => { if (tgt.alive) { damageEnemy(tgt, u.dmg * mult, { fire, pierce: u.cls === 'brute' }); A.sfx.hit(u.cls === 'brute'); if (u.cls === 'brute') { comic(tgt.x, G - 70, true); S.shake = Math.max(S.shake, 0.25); } } });
        } else if (k === 1 || k === 3) u.lungeTo = 0;
        if (u.cls === 'brute' && (k === 2 || k === 0)) u.lungeTo = 0;
      }
      if (u.cls === 'spear' && (k === 1 || (R.frenzy && k === 3))) { u.act = 'throw'; u.actT = 0; queue(R.respStart + k + 0.55, () => launch(u, 'spear', mult, fire)); }
      if (u.cls === 'archer' && (k === 2 || (R.frenzy && k === 0))) { u.act = 'shoot'; u.actT = 0; queue(R.respStart + k + 0.5, () => launch(u, 'arrow', mult, fire)); }
      if (u.cls === 'mender' && k === 2) { u.act = 'cast'; u.actT = 0; queue(R.respStart + k + 0.4, () => launch(u, 'orb', mult, fire)); }
    }
    if (k === 1) A.sfx.throwSpear();
    if (k === 3) { S.rally = false; queue(R.respStart + 4, () => S.squad.forEach((u) => (u.fire = false))); }
  },
  guard(k) { if (k === 3) mend(0.5); },
  retreat(k) {
    if (k === 0) S.dodgeUntil = Math.max(S.dodgeUntil, R.respStart + 2);
    if (k === 2) for (const u of S.squad) if (u.alive && u.cls === 'archer') { u.act = 'shoot'; u.actT = 0; queue(R.respStart + 2.5, () => launch(u, 'arrow', 0.8, false)); }
    if (k === 3) moveSquad(Math.min(S.squadX + 70, blockLimit() - (frontX() - S.squadX)), BEAT * 0.8, 'march');
  },
  rally(k) {
    for (const u of S.squad) if (u.alive) { u.act = u.cls === 'mender' && (k === 1 || k === 3) ? 'cast' : 'cheer'; u.actT = 0; }
    if (k === 0) A.cheer();
    if (k === 1) mend(1);
    if (k === 3) {
      S.rally = true;
      const pct = 0.15 + 0.1 * SAVE.perks.herbs;
      for (const u of S.squad) if (u.alive) { u.hp = Math.min(u.max, u.hp + Math.round(u.max * pct)); burst(S.squadX + u.off, G - 30, '#ffbe0b', 4); }
      mend(1); A.sfx.heal(); A.sfx.fire();
      popText(frontX() - 40, G - 110, 'next STRIKE: fire x2', '#ffbe0b', 16);
    }
  },
};
// RETREAT's leap starts on its second drum, so it can dodge a hit landing mid-turn.
function leap(until) {
  S.dodgeUntil = until;
  moveSquad(Math.max(START_X - 160, S.squadX - 110), BEAT * 0.9, 'retreat'); A.sfx.whoosh();
  for (const u of S.squad) if (u.alive) dust(S.squadX + u.off, G, 2);
}
function mend(scale) {
  const menders = S.squad.filter((u) => u.alive && u.cls === 'mender');
  if (!menders.length) return;
  const hurt = S.squad.filter((u) => u.alive && u.hp < u.max).sort((a, b) => a.hp / a.max - b.hp / b.max);
  for (const m of menders) for (const u of hurt.slice(0, 2)) { const h = Math.round(m.heal * scale * 2); u.hp = Math.min(u.max, u.hp + h); popText(S.squadX + u.off, G - 70, '+' + h, '#7ae582', 14); ring(S.squadX + u.off, G - 25, '#7ae582'); }
  if (hurt.length) A.sfx.heal();
}
function targetFor(ux, range, canAir) {
  let best = null;
  for (const e of S.enemies) {
    const T = ETYPES[e.type];
    if (!e.alive || T.hidden || (T.air && !canAir)) continue;
    const d = enemyLeft(e) - ux;
    if (d > -30 && d <= range && (!best || e.x < best.x)) best = e;
  }
  return best;
}
function launch(u, kind, mult, fire) {
  if (!u.alive) return;
  const ux = S.squadX + u.off, wind = windAt(S.pos);
  const range = CLASSES[u.cls].range * (kind === 'orb' ? 1 : 1 + wind);
  const tgt = targetFor(ux, range, true);
  const T = tgt && ETYPES[tgt.type];
  const x1 = tgt ? tgt.x - T.w * 0.15 + (Math.random() * 16 - 8) : ux + range * (0.55 + Math.random() * 0.2);
  const y1 = tgt ? G - (T.air || 0) - Math.min(T.h * 0.55, 60) : G - 2;
  const n = kind === 'arrow' ? 2 : 1;
  for (let i = 0; i < n; i++) S.shots.push({ kind, x0: ux + 10, y0: G - 40, x1: x1 + i * 10, y1: y1 + i * 4, t0: S.heardNow + i * 0.06, dur: kind === 'arrow' ? BEAT * 0.7 : kind === 'orb' ? BEAT * 0.6 : BEAT * 0.8, tgt, dmg: (u.dmg * mult) / n, fire, tier: u.tier });
  if (kind === 'arrow') A.sfx.bow();
}
function damageEnemy(e, dmg, o) {
  if (!e.alive) return;
  const T = ETYPES[e.type];
  if (T.armor && !e.armorBroken) {
    if (o.fire || o.pierce) { e.armorBroken = true; popText(e.x, G - T.h - 40, 'ARMOUR BROKEN', '#ff9f1c', 16); A.sfx.clang(); burst(e.x, G - 30, '#9a8c98', 12); }
    else { dmg *= T.armor; A.sfx.armor(); burst(e.x - 20, G - 30, '#fff3b0', 4, 0.6); }
  }
  e.hp -= dmg; e.flash = 1; e.shakeT = 0.25;
  popText(e.x + Math.random() * 20 - 10, G - (T.air || 0) - Math.min(T.h, 120) - 14, String(Math.round(dmg)), o.fire ? '#ffbe0b' : '#fff7e8', o.fire ? 22 : 18);
  burst(e.x - 10, G - (T.air || 0) - Math.min(T.h, 120) * 0.5, o.fire ? '#ff9f1c' : '#fff7e8', o.fire ? 10 : 5);
  if (T.prey && !e.fleeing && (e.bolts || 0) < 3) { e.fleeing = 2; e.bolts = (e.bolts || 0) + 1; }
  if (T.boss) {
    const f = e.hp / e.max;
    if (e.type === 'bramble' && !e.rage && f < 0.5) enrage(e);
    if (e.type === 'stormmaw') { if (e.phase === 0 && f < 0.66) { e.phase = 1; popText(V.W / 2, 190, 'THE STORM GROWS', '#7bdff2', 24, true); A.sfx.thunder(); S.flash = 0.6; } if (!e.rage && f < 0.33) enrage(e); }
  }
  if (e.hp <= 0) killEnemy(e);
}
function enrage(e) { e.rage = true; A.sfx.roar(); popText(V.W / 2, 190, 'ENRAGED!', '#ff4d6d', 28, true); S.shake = 0.6; }
function killEnemy(e) {
  e.alive = false; e.deadT = 0; e.tele = null; A.sfx.poof(); S.kills++;
  const T = ETYPES[e.type];
  burst(e.x, G - (T.air || 0) - Math.min(T.h, 120) * 0.5, e.type === 'barricade' || e.type === 'tower' ? '#c9844a' : T.prey ? '#e9c46a' : '#b5179e', 18);
  if (!T.hidden) comic(e.x, G - (T.air || 0) - Math.min(T.h, 100) - 20, T.boss);
  const amt = (T.amber || 0) * (S.vet ? VETERAN.loot : 1);
  for (let i = 0; i < amt; i++) S.ambers.push({ x: e.x + Math.random() * 30 - 15, y: G - 30 - (T.air || 0), vx: Math.random() * 160 - 80, vy: -160 - Math.random() * 140, t: 0, delay: 0.7 + i * 0.04 });
  if (T.loot) {
    let line = [];
    for (const [m, [lo, hi]] of Object.entries(T.loot)) { const n = (lo + Math.floor(Math.random() * (hi - lo + 1))) * (S.vet ? VETERAN.loot : 1); S.loot[m] += n; line.push('+' + n + ' ' + m); }
    popText(e.x, G - T.h - 50, line.join('  '), '#c9ffe6', 18); A.sfx.loot();
  }
  if (T.prey) S.preyCaught++;
  if (T.boss) { S.shake = 1.2; endRun('win', 3); A.sfx.fanfare(); hintEvent('bossdown'); }
}
function hurtSquad(dmg, kind, atk) {
  const alive = S.squad.filter((u) => u.alive);
  if (!alive.length || kind === 'none') return;
  dmg *= S.vet ? VETERAN.dmg : 1;
  if (S.dodgeUntil >= Math.floor(S.pos)) { popText(frontX() - 30, G - 110, 'DODGED!', '#c77dff', 22); A.sfx.whoosh(); return; }
  const pick = (n) => alive.slice().sort(() => Math.random() - 0.5).slice(0, n);
  const targets = kind === 'front' ? [alive[0]] : kind === 'front3' ? alive.slice(0, 3) : kind === 'all' ? alive : kind === 'random3' ? pick(3) : pick(1);
  const crush = atk && atk.crush;
  for (const u of targets) {
    const d = R.braced ? dmg * (crush ? 0.5 : u.cls === 'shield' ? 0.1 : 0.3) : dmg;
    u.hp -= d; u.flash = 1; u.hurtT = 0.4; u.act = 'hurt'; u.actT = 0;
    popText(S.squadX + u.off, G - 64, '-' + Math.max(1, Math.round(d)), R.braced ? '#4cc9f0' : '#ff4d6d', 15);
    if (u.hp <= 0) { u.alive = false; u.deadT = 0; S.lost++; burst(S.squadX + u.off, G - 25, CLASSES[u.cls].color, 14); feathers(S.squadX + u.off, G - 40, [CLASSES[u.cls].color, '#fff7e8', CLASSES[u.cls].dark]); A.sfx.poof(); }
  }
  if (R.braced && !crush) { A.sfx.clang(); burst(frontX() + 14, G - 30, '#4cc9f0', 10); popText(frontX() + 10, G - 120, 'BLOCKED', '#4cc9f0', 22); }
  else { A.sfx.hit(dmg > 10); A.ouch(); S.shake = Math.max(S.shake, dmg > 10 ? 0.6 : 0.3); if (crush && R.braced) popText(frontX() + 10, G - 120, 'CRUSHED', '#c77dff', 20); }
  if (!S.squad.some((u) => u.alive)) endRun('lose', 2);
}
function endRun(result, delay) {
  if (S.outcome) return;
  S.outcome = result; S.endAt = S.heardNow + delay;
  if (result === 'lose') A.sfx.lose();
}

// ---------- enemies act on the beat ----------
function enemyBeat(b) {
  const fx = frontX();
  let prevX = -Infinity;
  for (const e of S.enemies) {
    if (!e.alive) continue;
    const T = ETYPES[e.type];
    const px = prevX; if (!T.air && !T.prey && !T.hidden) prevX = e.x;
    if (e.tele) {
      const left = e.tele.land - b;
      if (left > 0) A.sfx.warn(A.songTime() + b * BEAT, left === 1);
      if (left === 1 && e.tele.atk.shot) S.shots.push({ kind: e.tele.atk.shot, foe: true, x0: e.x - 10, y0: G - (e.type === 'tower' ? 120 : 30), x1: fx - 50 - Math.random() * 80, y1: G - 24, t0: S.heardNow, dur: BEAT, dmg: 0 });
      if (e.type === 'slide' && left === 2) A.sfx.rumble(A.songTime() + b * BEAT);
      if (left <= 0) { resolveAttack(e); e.tele = null; e.cd = Math.round((e.rage ? 0.7 : e.phase ? 0.8 : 1) * T.every); if (T.once) e.alive = false; }
      continue;
    }
    const gap = enemyLeft(e) - fx;
    if (T.prey) {
      // prey bolt when you get close, but tire after two bolts
      e.cool = Math.max(0, (e.cool || 0) - 1);
      if (!e.fleeing && T.spook && gap < T.spook && !e.cool && (e.bolts || 0) < 2) { e.fleeing = 3; e.bolts = (e.bolts || 0) + 1; e.cool = 8; }
      if (e.fleeing > 0) { e.fleeing--; hop(e, e.x + T.flee); }
      else if ((e.bolts || 0) >= 2 && T.spook && gap < T.spook && b % 4 === 0) popText(e.x, G - T.h - 30, 'pant', '#fff7e8', 12);
      if (T.atk && gap <= T.reach + 4) { e.cd -= 1; if (e.cd <= 0) tryTelegraph(e, b); }
      continue;
    }
    if (T.speed && gap < T.aggro && b % 2 === 0) {
      const stop = T.keep ? fx + T.keep : fx + T.w / 2 + T.reach - 6;
      if (gap > (T.keep || T.reach)) { const to = Math.max(e.x - T.speed * 2, stop, T.air ? -Infinity : px + 34); if (to < e.x - 0.5) hop(e, to); }
    }
    const ready = (T.reach && gap <= T.reach + 4) || (T.range && gap <= T.range);
    if (ready) { e.cd -= 1; if (e.cd <= 0) tryTelegraph(e, b); }
  }
}
function hop(e, to) { e.hopFrom = e.x; e.hopTo = to; e.hopT = 0; }
function tryTelegraph(e, b) {
  let atk = ETYPES[e.type].atk;
  if (ETYPES[e.type].boss) {
    const moves = BOSS_MOVES[e.type], names = Object.keys(moves);
    const bag = names.flatMap((n) => Array(moves[n].weight).fill(n)).filter((n) => n !== e.lastMove || names.length < 3);
    const pick = bag[Math.floor(Math.random() * bag.length)];
    atk = moves[pick];
    if (e.rage) atk = Object.assign({}, atk, { dmg: Math.round(atk.dmg * 1.3) });
  }
  // A heavy attack during a combo only starts as the tribe begins its chant, so
  // the player always gets one whole drumming turn to answer it.
  if (atk.heavy && R.combo > 0 && !(R.mode === 'resp' && b === R.respStart)) return;
  e.tele = { land: b + atk.tele, start: b, atk }; e.lastMove = atk.name;
  if (atk.heavy) hintEvent(atk.crush ? 'crush' : 'heavy');
  if (e.type === 'bramble' && atk.name === 'charge') A.sfx.roar(A.songTime() + b * BEAT);
  if (e.type === 'stormmaw') { if (atk.name === 'croak') A.sfx.croak(A.songTime() + b * BEAT); if (atk.name === 'flop') A.sfx.croak(A.songTime() + (b + 2) * BEAT); }
  if (ETYPES[e.type].atk && ETYPES[e.type].atk.dive) e.diveWX = S.squadX - 40 - Math.random() * 120;
}
function resolveAttack(e) {
  const a = e.tele.atk, fx = frontX();
  e.act = 'atk'; e.actT = 0; e.atkName = a.name;
  if (e.type === 'bramble' && a.name === 'thorns') thorns(fx);
  if (e.type === 'slide') { boulders(fx); A.sfx.thud(); S.shake = 0.8; }
  if (e.type === 'stormmaw') {
    if (a.name === 'flop') { S.shake = 1.1; A.sfx.thud(); dust(e.x - 60, G, 10); }
    if (a.name === 'croak') { for (let i = 0; i < 3; i++) bolt(S.squadX - 40 - i * 60 + Math.random() * 30); A.sfx.thunder(); S.flash = 0.8; }
    if (a.name === 'summon') { for (const dx of [-140, -200]) { const m = makeEnemy('burrling', e.x + dx); m.hopT = 0; m.hopFrom = e.x; m.hopTo = e.x + dx; S.enemies.push(m); } S.enemies.sort((p, q) => p.x - q.x); A.sfx.croak(); }
  }
  hurtSquad(a.dmg, a.kind, a);
  if (e.type === 'bramble' && a.name === 'charge' && !R.braced && S.dodgeUntil < Math.floor(S.pos)) moveSquad(S.squadX - 50, 0.3, null);
}

// ---------- the Drum Trial: endless waves ----------
const WAVES = [
  [['burrling', 0], ['burrling', 60]],
  [['spitter', 0], ['burrling', -60]],
  [['barricade', 0], ['burrling', 60], ['burrling', 110]],
  [['thornback', 0]],
  [['glider', 0], ['burrling', 40]],
  [['tower', 0], ['burrling', -50]],
  [['hornshell', 0], ['spitter', 90]],
  [['slide', 0], ['thornback', 200]],
  [['glider', 0], ['glider', 80], ['spitter', 40]],
];
function trialSpawn() {
  while (S.trialSpawnX < S.squadX + 1400) {
    const n = S.trialWave++, pool = WAVES.slice(0, Math.min(WAVES.length, 3 + Math.floor(n / 2)));
    const w = pool[Math.floor(Math.random() * pool.length)];
    for (const [t, dx] of w) S.enemies.push(makeEnemy(t, S.trialSpawnX + dx));
    if (n % 6 === 5) S.enemies.push(makeEnemy(Math.random() < 0.5 ? 'thornback' : 'hornshell', S.trialSpawnX + 260));
    S.enemies.sort((a, b) => a.x - b.x);
    S.trialSpawnX += 560 + Math.random() * 280;
  }
  const th = TRIAL_THEMES[Math.floor((S.squadX - START_X) / 1800) % TRIAL_THEMES.length];
  if (th !== S.theme) { S.theme = th; popText(V.W / 2, 200, 'NEW LANDS', '#fff7e8', 26, true); }
  S.enemies = S.enemies.filter((e) => e.alive || e.deadT < 2);
}
export function trialScore() { return Math.round((S.squadX - START_X) / 10 + S.kills * 5); }

// ---------- hints (once each per run; the first few are remembered) ----------
function hintEvent(ev) {
  if (!S.mission) return;
  const id = S.mission.id;
  const show = (key, text) => { if (hintsShown.has(key) || (SAVE.hintsSeen[key] && key !== 'm1')) return; hintsShown.add(key); SAVE.hintsSeen[key] = true; S.hint = { text, t: 0 }; };
  if (ev === 'start' && id === 'sunrise') show('m1', 'Play  DUM · TAK · DUM · TAK  on the beat to MARCH');
  if (ev === 'start' && id === 'tusk') show('hunt', 'Tuskhogs bolt when you get close: march up and STRIKE fast');
  if (ev === 'start' && id === 'ridge') show('ret', 'New:  DUM · DUM · RING · RING  is RETREAT: a leap that dodges everything');
  if (ev === 'start' && id === 'cliffs') show('ral', 'New:  TAK · RING · TAK · RING  is RALLY: heal, then a fire STRIKE');
  if (ev === 'start' && id === 'plain') show('arm', 'Hornshell armour: brutes or a fire STRIKE break it');
  if (ev === 'cmd:march' && id === 'sunrise') show('combo', 'Drum your next command right after their chant for a COMBO');
  if (ev === 'blocked') show('blk', 'Something is in the way!  TAK · TAK · DUM · DUM  to STRIKE');
  if (ev === 'heavy' && unlocked().includes('guard')) show('grd', 'Big attack coming!  RING · DUM · RING · DUM  to GUARD');
  if (ev === 'crush' && unlocked().includes('retreat')) show('crush', 'Purple !! means GUARD only halves it: RETREAT to dodge');
  if (ev === 'frenzy') show('frz', 'FRENZY! Keep the chain going: everything hits harder');
}

// ---------- update ----------
export function update(dt) {
  if (!S.active) return;
  S.heardNow = A.heard();
  const pos = beatPos(S.heardNow); S.pos = pos;
  const b = Math.floor(pos);
  if (b !== S.lastBeat) {
    for (let x = Math.max(S.lastBeat + 1, 0); x <= b; x++) if (!S.outcome) enemyBeat(x);
    S.lastBeat = b;
    if (R.frenzy && !V.reduced) confetti(V.W);
    if (THEMES[S.theme].weather === 'rain' && Math.random() < 0.06 && !V.reduced) { S.flash = 0.5; A.sfx.thunder(); }
  }
  if (!S.outcome) { handle(rhythmTick(R, pos)); while (actQ.length && pos >= actQ[0].beat) actQ.shift().fn(); }
  else actQ.length = 0;
  if (S.squadMove) {
    const m = S.squadMove, p = Math.min(1, (S.heardNow - m.t0) / m.dur);
    S.squadX = m.from + (m.to - m.from) * (1 - Math.pow(1 - p, 2));
    if (p >= 1) { if (m.kind === 'retreat') for (const u of S.squad) if (u.alive) dust(S.squadX + u.off, G, 3); S.squadMove = null; }
  }
  if (S.trial) trialSpawn();
  else if (S.mission.goal && S.squadX >= S.mission.goal - 40 && !S.outcome) { endRun('win', 2.6); A.sfx.fanfare(); burst(S.mission.goal, G - 140, '#ffe066', 30); }
  S.camX += (S.squadX - (V.W / V.Z) * 0.4 - S.camX) * Math.min(1, dt * 4);
  for (const u of S.squad) {
    u.flash = Math.max(0, u.flash - dt * 5); u.huh = Math.max(0, u.huh - dt); u.actT += dt; u.braceT += dt; u.hurtT = Math.max(0, u.hurtT - dt);
    u.lunge += (u.lungeTo - u.lunge) * Math.min(1, dt * 14); u.blink -= dt; if (u.blink < 0) u.blink = 2 + Math.random() * 4;
    if (!u.alive) u.deadT += dt;
  }
  S.chief.hitT += dt;
  for (const e of S.enemies) {
    e.flash = Math.max(0, e.flash - dt * 5); e.shakeT = Math.max(0, e.shakeT - dt); e.actT += dt;
    if (e.hopT < 1) { e.hopT = Math.min(1, e.hopT + dt / (BEAT * 0.8)); e.x = e.hopFrom + (e.hopTo - e.hopFrom) * e.hopT; }
    if (!e.alive) e.deadT += dt;
  }
  for (let i = S.shots.length - 1; i >= 0; i--) {
    const s = S.shots[i];
    if ((S.heardNow - s.t0) / s.dur < 1) continue;
    S.shots.splice(i, 1);
    if (s.foe) { burst(s.x1, s.y1, s.kind === 'spit' ? '#80ed99' : '#8d6e63', 8); continue; }
    if (s.tgt && s.tgt.alive && Math.abs(s.tgt.x - s.x1) < ETYPES[s.tgt.type].w) { damageEnemy(s.tgt, s.dmg, { fire: s.fire }); A.sfx.hit(false); }
    else S.decals.push({ kind: s.kind, x: s.x1, y: G + 2, t: 0 });
  }
  updateParts(dt);
  for (let i = S.decals.length - 1; i >= 0; i--) { S.decals[i].t += dt; if (S.decals[i].t > 3) S.decals.splice(i, 1); }
  for (let i = S.ambers.length - 1; i >= 0; i--) {
    const a = S.ambers[i]; a.t += dt;
    if (a.t < a.delay) { a.x += a.vx * dt; a.vy += 600 * dt; a.y += a.vy * dt; if (a.y > G - 6) { a.y = G - 6; a.vy *= -0.4; a.vx *= 0.6; } }
    else {
      const tx = S.squadX + S.chief.off, ty = G - 60, k = Math.min(1, dt * 7);
      a.x += (tx - a.x) * k; a.y += (ty - a.y) * k;
      if (Math.abs(a.x - tx) < 12) { S.ambers.splice(i, 1); S.amber++; if (i % 2 === 0) A.sfx.amber(); }
    }
  }
  S.shake = Math.max(0, S.shake - dt * 2); S.frenzyFlash = Math.max(0, S.frenzyFlash - dt * 1.2); S.flash = Math.max(0, S.flash - dt * 3);
  if (S.judge) { S.judge.t += dt; if (S.judge.t > 0.6) S.judge = null; }
  if (S.hint) { S.hint.t += dt; if (S.hint.t > 7) S.hint = null; }
  if (S.outcome === 'win') S.victoryT += dt;
  const sState = sceneState(pos);
  for (const u of S.squad) springStep(u, poseFor(u, sState).y, dt);
  springStep(S.chief, -sState.pulse * 2, dt);
  if (S.outcome && S.heardNow >= S.endAt) { S.active = false; S.amber += S.ambers.length; S.ambers = []; if (S.onFinish) S.onFinish(); }
}

// ---------- draw ----------
function sceneState(pos) {
  const frac = ((pos % 1) + 1) % 1;
  const m = S.squadMove;
  return {
    t: S.heardNow, pos, beatPhase: frac, pulse: Math.exp(-frac * 6),
    move: m && m.kind && (m.kind === 'retreat' || m.to > m.from) ? m.kind : null, moveP: m ? Math.min(1, (S.heardNow - m.t0) / m.dur) : 0,
    chant: R.mode === 'resp' && pos >= R.respStart ? Math.floor(pos) - R.respStart : -1,
    braced: R.braced, frenzy: R.frenzy, victory: S.outcome === 'win' && S.victoryT > 0.3,
  };
}
function zoomed(fn) { const c = V.ctx; c.save(); c.translate(0, G); c.scale(V.Z, V.Z); c.translate(0, -G); fn(); c.restore(); }
export function drawScene(dt) {
  const c = V.ctx, s = sceneState(S.pos), cam = S.camX, view = V.W / V.Z;
  const sk = S.shake > 0 && !V.reduced ? (Math.random() - 0.5) * S.shake * 14 : 0;
  c.save(); c.translate(sk, sk * 0.5);
  drawSky(S.theme, s.t, s.pulse, cam * V.Z, R.frenzy && !S.outcome);
  drawLayers(S.theme, cam * V.Z, s.pulse);
  drawGround(S.theme, cam * V.Z, s.pulse);
  zoomed(() => {
    for (const d of S.decals) { const x = d.x - cam; c.globalAlpha = Math.max(0, 1 - d.t / 3); line(x, d.y, x - 16, d.y - (d.kind === 'arrow' ? 10 : 22), 3, '#8a5a2b'); c.globalAlpha = 1; }
    if (S.mission.goal && S.mission.goal - cam < view + 80) drawGoal(S.mission.goal - cam, s);
    for (const e of S.enemies) { const T = ETYPES[e.type]; if (T.air) continue; const x = e.x - cam; if (x > -260 && x < view + 260) drawFoe(e, x, s); }
    for (let i = S.squad.length - 1; i >= 0; i--) { const u = S.squad[i]; drawWarrior(u, S.squadX + u.off - cam, s, poseFor(u, s)); }
    drawChief(S.chief, S.squadX + S.chief.off - cam, s);
    for (const e of S.enemies) { const T = ETYPES[e.type]; if (!T.air) continue; const x = e.x - cam; e.diveX = e.diveWX != null ? e.diveWX - cam : null; if (x > -200 && x < view + 200) drawFoe(e, x, s); }
    for (const sh of S.shots) drawShot(sh, cam);
    for (const a of S.ambers) { ell(a.x - cam, a.y, 6, 6, '#ff9f1c', 2); ell(a.x - cam - 2, a.y - 2, 2, 2, '#ffe066'); }
    drawParts(cam, false);
    if (!S.outcome) for (const e of S.enemies) if (e.alive && e.tele) { const x = e.x - cam; drawTele(e, x, s, frontX() - cam); }
  });
  drawForeground(S.theme, cam * V.Z, s.pulse);
  weather(S.theme, s.t, dt, cam, 1);
  drawParts(0, true);
  if (R.frenzy) { c.fillStyle = `hsla(${(s.t * 200) % 360},100%,60%,0.08)`; c.fillRect(0, 0, V.W, 450); }
  if (S.flash > 0) { c.fillStyle = `rgba(255,255,255,${S.flash * 0.5})`; c.fillRect(0, 0, V.W, 450); }
  vignette();
  c.restore();
  if (!S.outcome) { edgePulse(s.pulse, R.mode === 'resp' && R.cmd ? CMDS[R.cmd].color : '#ffffff'); drawHUD(s); }
  else drawOutcome(s);
}
function drawGoal(x, s) {
  const c = V.ctx;
  ell(x, G + 3, 26, 5, 'rgba(0,0,0,.25)');
  c.lineCap = 'round'; c.beginPath(); c.moveTo(x, G); c.lineTo(x, G - 150);
  c.strokeStyle = OUT; c.lineWidth = 8; c.stroke(); c.strokeStyle = '#a8662f'; c.lineWidth = 4; c.stroke();
  ['#ff4d6d', '#ffbe0b', '#3ddc97', '#4cc9f0'].forEach((col, i) => { const wv = Math.sin(s.t * 4 + i) * 4, y = G - 146 + i * 18; c.fillStyle = col; c.strokeStyle = OUT; c.lineWidth = 2.5; c.beginPath(); c.moveTo(x, y); c.quadraticCurveTo(x + 22, y + wv, x + 44, y + 6); c.lineTo(x, y + 14); c.fill(); c.stroke(); });
  ell(x, G - 156, 12 + s.pulse * 3, 12 + s.pulse * 3, '#ffe066', 3);
}
function drawShot(sh, cam) {
  if (S.heardNow < sh.t0) return;
  const c = V.ctx, p = Math.min(1, (S.heardNow - sh.t0) / sh.dur);
  const arc = sh.kind === 'arrow' ? 50 : sh.kind === 'rock' ? 90 : sh.kind === 'orb' ? 30 : 70;
  const x = sh.x0 + (sh.x1 - sh.x0) * p - cam, y = sh.y0 + (sh.y1 - sh.y0) * p - arc * Math.sin(Math.PI * p);
  if (sh.kind === 'rock') { ell(x, y, 7, 7, '#8d6e63', 2.5); return; }
  if (sh.kind === 'spit') { ell(x, y, 6, 5, '#80ed99', 2); ell(x + 6, y - 2, 3, 3, hexA('#80ed99', 0.6)); return; }
  if (sh.kind === 'orb') { ell(x, y, 9, 9, hexA('#fff1a8', 0.35)); ell(x, y, 5, 5, sh.fire ? '#ff9f1c' : '#c3b8ff', 2); return; }
  const a = Math.atan2(sh.y1 - sh.y0 - arc * Math.PI * Math.cos(Math.PI * p), sh.x1 - sh.x0);
  c.save(); c.translate(x, y); c.rotate(a);
  if (sh.fire) ell(-12, 0, 16, 6, 'rgba(255,159,28,.7)');
  const len = sh.kind === 'arrow' ? 22 : 40;
  line(-len, 0, 0, 0, sh.kind === 'arrow' ? 2 : 3, sh.fire ? '#ff9f1c' : '#8a5a2b');
  c.fillStyle = sh.tier ? ['#e9ecef', '#9aa5b1', '#f1e3c6', '#ff7b00'][sh.tier] : '#e9ecef'; c.strokeStyle = OUT; c.lineWidth = 1.5; c.beginPath(); c.moveTo(0, -3.5); c.lineTo(9, 0); c.lineTo(0, 3.5); c.closePath(); c.fill(); c.stroke();
  if (sh.kind === 'arrow') { c.fillStyle = '#ff4d6d'; c.fillRect(-len, -3, 6, 6); }
  c.restore();
}

function drawHUD(s) {
  const c = V.ctx, W = V.W, cx = W / 2, cy = 34, pos = s.pos;
  const inResp = R.mode === 'resp', curBeat = Math.floor(pos + 0.5);
  for (let i = 0; i < 4; i++) {
    const x = cx - 130 + i * 50;
    let fill = 'rgba(255,247,232,.4)', r = 17;
    const h = R.mode === 'call' ? R.hits[i] : null;
    if (h) fill = DRUMS[h.d].color;
    if (inResp) fill = hexA(CMDS[R.cmd].color, 0.55);
    const waiting = R.mode === 'idle' ? ((curBeat % 4) + 4) % 4 === i : R.mode === 'call' && R.hits.length === i && curBeat === R.callStart + i;
    if (waiting) r += s.pulse * 5;
    ell(x, cy, r, r, fill, 3);
    if (h) { label(DRUMS[h.d].name, x, cy + 1, 10, '#2a0f2c'); if (h.q === 2) ell(x + 12, cy - 12, 4, 4, '#fff', 1.5); }
  }
  for (let i = 0; i < 4; i++) {
    const x = cx + 82 + i * 20, k = Math.floor(pos) - R.respStart, on = inResp && k >= i, now = inResp && k === i;
    const r = on ? 7 + (now ? s.pulse * 4 : 0) : 5;
    ell(x, cy, r, r, on ? CMDS[R.cmd].color : 'rgba(255,247,232,.4)', 2.5);
  }
  label('YOU', cx - 55, cy + 29, 10, '#fff7e8'); label('TRIBE', cx + 112, cy + 22, 10, '#fff7e8');
  if (inResp && S.banner) { const k = pos - R.respStart, sc = k < 0.2 ? 0.6 + k * 2 : 1 + s.pulse * 0.06; c.save(); c.translate(cx, 96); c.scale(sc, sc); label(S.banner.text, 0, 0, 34, S.banner.color); c.restore(); }
  // combo and frenzy, under the buttons
  const rx = W - 16, need = frenzyAt();
  if (R.combo > 0) label('COMBO ' + R.combo, rx, 64, 20, R.frenzy ? '#ffbe0b' : '#fff7e8', 'right');
  const mw = 110, mx = rx - mw, my = 82;
  c.fillStyle = OUT; roundRect(mx - 3, my - 3, mw + 6, 14, 7); c.fill();
  const fill = R.frenzy ? 1 : Math.min(1, R.combo / need);
  if (fill > 0) { c.fillStyle = R.frenzy ? `hsl(${(s.t * 300) % 360},100%,62%)` : '#ffbe0b'; roundRect(mx, my, mw * fill, 8, 4); c.fill(); }
  label('FRENZY', mx - 8, my + 4, 10, '#fff7e8', 'right');
  // left: amber, mission, progress, loot
  ell(24, 24, 9, 9, '#ff9f1c', 2.5); ell(22, 21, 3, 3, '#ffe066');
  label(String(S.amber), 40, 25, 16, '#fff7e8', 'left');
  let lx = 40 + String(S.amber).length * 10 + 16;
  for (const [m, col] of [['hide', '#c97b63'], ['bone', '#f1e3c6'], ['ember', '#ff7b00']]) if (S.loot[m]) { ell(lx, 24, 7, 7, col, 2); label(String(S.loot[m]), lx + 12, 25, 14, '#fff7e8', 'left'); lx += 40; }
  label(S.trial ? 'Drum Trial  ·  ' + trialScore() : S.mission.name + (S.vet ? '  ★ veteran' : ''), 16, 50, 12, '#fff7e8', 'left');
  if (S.mission.goal) {
    const pw = 120, px = 16, py = 64;
    c.fillStyle = OUT; roundRect(px - 2, py - 2, pw + 4, 9, 4.5); c.fill();
    c.fillStyle = '#7ae582'; roundRect(px, py, pw * Math.min(1, Math.max(0.02, (S.squadX - START_X) / (S.mission.goal - 40 - START_X))), 5, 2.5); c.fill();
  }
  if (S.mission.type === 'hunt') label('prey ' + S.preyCaught + '/' + S.preyTotal, 16, 82, 11, '#c9ffe6', 'left');
  const w = windAt(pos);
  if (S.mission.wind) { const dir = w >= 0 ? 1 : -1, st = Math.round(Math.abs(w) * 40); label('WIND ' + (dir > 0 ? '→' : '←') + ' ' + st, 16, 98, 11, dir > 0 ? '#c9ffe6' : '#ffc2cc', 'left'); }
  const boss = S.enemies.find((e) => ETYPES[e.type].boss);
  if (boss && boss.alive && (boss.x - S.camX) * V.Z < W + 80) drawBossBar(boss, W);
  if (S.dodgeUntil >= Math.floor(pos)) label('DODGING', (frontX() - S.camX) * V.Z, G - 140 * V.Z, 14, '#c77dff');
  if (S.judge) { c.globalAlpha = Math.max(0, 1 - S.judge.t / 0.6); label(S.judge.text, (S.squadX + S.chief.off - S.camX + 10) * V.Z, G - (100 + S.judge.t * 30) * V.Z, 16, S.judge.color); c.globalAlpha = 1; }
  if (S.frenzyFlash > 0) { c.save(); c.globalAlpha = Math.min(1, S.frenzyFlash * 2); c.translate(W / 2, 178); c.rotate(-0.05); const sc = 1 + (1 - S.frenzyFlash) * 0.3; c.scale(sc, sc); label('FRENZY!', 0, 0, 58, `hsl(${(s.t * 400) % 360},100%,62%)`); c.restore(); }
  drawSongbook();
  if (S.hint) {
    c.globalAlpha = Math.max(0, Math.min(1, S.hint.t * 4, (7 - S.hint.t) * 2));
    c.font = '800 15px system-ui, -apple-system, sans-serif'; const tw = c.measureText(S.hint.text).width + 32;
    c.fillStyle = '#fff7e8'; c.strokeStyle = OUT; c.lineWidth = 3; roundRect(W / 2 - tw / 2, 136, tw, 32, 16); c.fill(); c.stroke();
    c.fillStyle = OUT; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText(S.hint.text, W / 2, 153);
    c.globalAlpha = 1;
  }
}
function drawSongbook() {
  const c = V.ctx, cmds = unlocked(), rowH = cmds.length > 4 ? 15 : 18, y0 = G + 16, x0 = V.W / 2 - 108;
  const prefix = R.mode === 'call' ? R.hits.map((h) => h.d) : [];
  cmds.forEach((cmd, r) => {
    const y = y0 + r * rowH;
    const match = prefix.length > 0 && CMDS[cmd].seq.slice(0, prefix.length).every((d, i) => d === prefix[i]);
    c.globalAlpha = prefix.length && !match ? 0.35 : 1;
    label(CMDS[cmd].name, x0 + 54, y, 11, match ? CMDS[cmd].color : '#fff7e8', 'right');
    CMDS[cmd].seq.forEach((d, i) => {
      const x = x0 + 64 + i * 38, done = match && i < prefix.length;
      c.fillStyle = done ? '#fff7e8' : DRUMS[d].color; c.strokeStyle = OUT; c.lineWidth = 2;
      roundRect(x, y - 6, 34, 12, 6); c.fill(); c.stroke();
      c.fillStyle = OUT; c.font = '900 8px system-ui, sans-serif'; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText(DRUMS[d].name, x + 17, y + 0.5);
    });
    c.globalAlpha = 1;
  });
}
function drawOutcome(s) {
  const W = V.W;
  if (S.outcome === 'win') { const k = Math.min(1, S.victoryT * 3); V.ctx.save(); V.ctx.translate(W / 2, 140); V.ctx.scale(k, k); label(S.trial ? 'WELL DRUMMED' : 'VICTORY!', 0, 0, 56, '#ffe066'); V.ctx.restore(); }
  else label('THE TRIBE FALLS', W / 2, 140, 44, '#ff4d6d');
}

// ---------- menu backdrop: the tribe marching on the spot ----------
let menuTribe = null, menuKey = '';
export function drawMenuScene(themeKey, t, dt) {
  const key = SAVE.squad.join() + JSON.stringify(SAVE.gear) + SAVE.perks.banner;
  if (!menuTribe || key !== menuKey) { menuTribe = buildSquad(SAVE.squad.slice(0, slots())); menuKey = key; }
  const pos = t / BEAT, frac = ((pos % 1) + 1) % 1, pulse = Math.exp(-frac * 6);
  const s = { t, pos, beatPhase: frac, pulse, move: 'march', moveP: 0, chant: -1, braced: false, frenzy: false, victory: false };
  const cam = t * 40;
  drawSky(themeKey, t, pulse, cam, false);
  drawLayers(themeKey, cam, pulse);
  drawGround(themeKey, cam, pulse);
  const sx = (V.W / V.Z) * 0.5 + 70;
  zoomed(() => {
    for (let i = menuTribe.units.length - 1; i >= 0; i--) { const u = menuTribe.units[i]; u.actT += dt; drawWarrior(u, sx + u.off, s, poseFor(u, s)); }
    drawChief(menuTribe.chief, sx + menuTribe.chief.off, s);
  });
  drawForeground(themeKey, cam, pulse);
  weather(themeKey, t, dt, cam, 1);
  vignette();
}
export function nudgeMenuTribe() { if (menuTribe) for (const u of menuTribe.units) { u.act = 'cheer'; u.actT = -Math.random() * 0.2; } }
