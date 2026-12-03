// Star Salvo's rules: one run through the sectors, waves, bosses, grazing,
// the salvo, chains and pods. Pure and DOM-free (tested by
// scripts/star-salvo.test.mjs). A fixed step: call step(run) once per DT, or
// advance(run, seconds). Read and clear run.events for what happened.
import {
  W, DT, SHIP, SALVO, CHAIN, WEAPONS, PODS, ETYPES, ATTACK, DIFF, EXTEND, FORM,
  SECTORS, DEEP, BOSSES, PERKS, WARP,
} from './data.js';

export function rng(seed) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
const clamp = (v, lo, hi) => (v < lo ? lo : v > hi ? hi : v);
const rad = (d) => (d * Math.PI) / 180;
function bez(p, t) {
  const u = 1 - t;
  return [
    u * u * u * p[0][0] + 3 * u * u * t * p[1][0] + 3 * u * t * t * p[2][0] + t * t * t * p[3][0],
    u * u * u * p[0][1] + 3 * u * u * t * p[1][1] + 3 * u * t * t * p[2][1] + t * t * t * p[3][1],
  ];
}
const ease = (t) => t * t * (3 - 2 * t);

export function newRun(opts = {}) {
  const H = clamp(opts.H || 640, 400, 1000);
  const diff = DIFF[opts.diff] ? opts.diff : 'cadet';
  const perk = PERKS[opts.perk] ? opts.perk : 'none';
  const sector = clamp(opts.sector | 0, 0, SECTORS.length - 1);
  const run = {
    H, seed: opts.seed >>> 0 || 1, rand: rng(opts.seed || 1), diff, perk, startSector: sector,
    t: 0, acc: 0, events: [],
    ship: {
      x: W / 2, y: H - 110, vx: 0, invuln: 2, shield: perk === 'shield' ? 1 : 0,
      weapon: 'pulse', level: WARP.weaponLevel[sector], cd: 0.3,
    },
    lives: DIFF[diff].lives + (perk === 'hull' ? 1 : 0),
    score: 0, chain: 0, lastKill: -9, mult: 1,
    meter: perk === 'static' ? 0.5 : 0,
    sector, heat: 0, wave: -1,
    phase: 'intro', phaseT: 0,
    enemies: [], shots: [], bullets: [], beams: [], pods: [],
    boss: null, actT: 2, carriersDue: [], nextId: 1, extendIdx: 0,
    input: { tx: null, ty: null, dx: 0, dy: 0, focus: false, salvo: false },
    stats: { kills: 0, grazes: 0, hits: 0, salvos: 0, dustBest: 0, maxMult: 1, sectorsCleared: 0, cleared: [], cleanBoss: 0, bossHits: 0, sectorHits: 0, waves: 0 },
    hinted: {},
  };
  if (perk === 'fanstart') { run.ship.weapon = 'fan'; run.ship.level = Math.max(2, run.ship.level); }
  if (perk === 'lancestart') { run.ship.weapon = 'lance'; run.ship.level = Math.max(2, run.ship.level); }
  ev(run, 'sector', { sector, name: sectorName(run) });
  return run;
}
function ev(run, type, data) { run.events.push(Object.assign({ type }, data)); }
function hint(run, id) { if (!run.hinted[id]) { run.hinted[id] = true; ev(run, 'hint', { id }); } }
export function sectorName(run) { return run.heat > 0 ? `${DEEP.name} ${run.heat}: ${SECTORS[run.sector].name}` : SECTORS[run.sector].name; }

// difficulty dials for this moment of the run
function shotMul(run) { return DIFF[run.diff].shotMul * (1 + DEEP.shotMul * Math.min(run.heat, DEEP.maxHeat)); }
function rateMul(run) { return DIFF[run.diff].rateMul * (1 + DEEP.rateMul * Math.min(run.heat, DEEP.maxHeat)); }
function shotV(run, v) { return Math.min(ATTACK.maxShotV, v * shotMul(run)); }
export function grazeR(run) { return SHIP.grazeR * (run.perk === 'wide' ? 1.3 : 1); }
export function shipTop(run) { return run.H * SHIP.top; }

export function advance(run, sec) {
  run.acc += sec;
  let n = 0;
  while (run.acc >= DT && n < 30) { step(run); run.acc -= DT; n++; }
  if (n >= 30) run.acc = 0;
}

export function step(run) {
  const dt = DT;
  run.t += dt; run.phaseT += dt;
  updatePhase(run, dt);
  if (run.phase === 'over') return;
  updateShip(run, dt);
  updateShots(run, dt);
  updateEnemies(run, dt);
  if (run.boss) updateBoss(run, dt);
  updateBullets(run, dt);
  updateBeams(run, dt);
  updatePods(run, dt);
  // the chain only runs out while there is something to shoot
  if (run.chain && (run.phase === 'wave' || run.phase === 'boss') && run.t - run.lastKill > CHAIN.window) {
    if (run.mult > 1) ev(run, 'chainBreak', { mult: run.mult });
    run.chain = 0; run.mult = 1;
  }
  while (run.extendIdx < EXTEND.length && run.score >= EXTEND[run.extendIdx]) {
    run.extendIdx++; run.lives = Math.min(7, run.lives + 1); ev(run, 'extend', {});
  }
}

// ---------- phases: intro > waves > warning > boss > clear > next sector ----------
function updatePhase(run, dt) {
  const p = run.phase, T = run.phaseT;
  if (p === 'intro' && T > 2.2) startWave(run, 0);
  else if (p === 'wave') {
    if (run.carriersDue.length && run.carriersDue[0] <= T) { run.carriersDue.shift(); spawnCarrier(run); }
    if (!run.carriersDue.length && run.enemies.length === 0) {
      run.stats.waves++;
      ev(run, 'waveClear', { wave: run.wave });
      setPhase(run, 'between');
    }
  } else if (p === 'between' && T > 1.5) {
    if (run.wave + 1 < SECTORS[run.sector].waves.length) startWave(run, run.wave + 1);
    else { setPhase(run, 'warning'); ev(run, 'warning', { boss: SECTORS[run.sector].boss }); }
  } else if (p === 'warning' && T > 2.4) { spawnBoss(run); setPhase(run, 'boss'); }
  else if (p === 'clear' && T > 3.6) nextSector(run);
  else if (p === 'dying' && T > 1.6) { setPhase(run, 'over'); ev(run, 'gameOver', { score: run.score }); }
}
function setPhase(run, p) { run.phase = p; run.phaseT = 0; }

function startWave(run, i) {
  run.wave = i; setPhase(run, 'wave');
  const w = SECTORS[run.sector].waves[i];
  const rows = w.rows.map((r) => { const [type, n] = r.split(':'); return { type, n: +n }; });
  rows.forEach((row, ri) => {
    const fromLeft = (ri + i) % 3 === 0, fromTop = (ri + i) % 3 === 2;
    for (let c = 0; c < row.n; c++) {
      const e = makeEnemy(run, row.type);
      e.col = c - (row.n - 1) / 2; e.row = ri;
      e.state = 'wait'; e.delay = 0.4 + ri * 0.85 + c * 0.12;
      e.from = fromTop ? 'top' : fromLeft ? 'left' : 'right';
      run.enemies.push(e);
    }
  });
  run.carriersDue = [];
  for (let k = 0; k < (w.carrier || 0); k++) run.carriersDue.push(5 + k * 6 + run.rand() * 2);
  run.actT = 3.2;
  ev(run, 'waveStart', { sector: run.sector, wave: i });
}
function nextSector(run) {
  run.sector++;
  if (run.sector >= SECTORS.length) { run.sector = 0; run.heat++; }
  run.stats.sectorHits = 0;
  if (run.perk === 'static') run.meter = Math.max(run.meter, 0.5);
  setPhase(run, 'intro');
  ev(run, 'sector', { sector: run.sector, heat: run.heat, name: sectorName(run) });
}

// ---------- enemies ----------
function makeEnemy(run, type) {
  const d = ETYPES[type];
  const hp = d.hp + (run.heat >= 2 && !d.carrier ? DEEP.hpAdd : 0);
  return { id: run.nextId++, type, hp, maxHp: hp, r: d.r, x: -99, y: -99, state: 'wait', t: 0, charge: 0, chargeFor: null, flash: 0, dive: null, beam: null, col: 0, row: 0, look: 0 };
}
function slotPos(run, e) {
  const drift = Math.sin((run.t / FORM.driftPeriod) * Math.PI * 2) * FORM.drift;
  const breathe = 1 + 0.04 * Math.sin(run.t * 1.7);
  return [W / 2 + e.col * FORM.colGap * breathe + drift, FORM.top + e.row * FORM.rowGap + (e.fixedY || 0)];
}
function entryPath(run, e) {
  const [sx, sy] = slotPos(run, e);
  if (e.from === 'top') return [[sx + (e.col < 0 ? -60 : 60), -30], [sx + (e.col < 0 ? 140 : -140), run.H * 0.35], [sx, sy + 120], [sx, sy]];
  const L = e.from === 'left';
  return [[L ? -30 : W + 30, run.H * 0.42], [L ? W * 0.8 : W * 0.2, run.H * 0.5], [L ? W * 0.75 : W * 0.25, sy - 40], [sx, sy]];
}
function spawnCarrier(run) {
  const e = makeEnemy(run, 'carrier');
  const L = run.rand() < 0.5;
  e.state = 'carrier'; e.dir = L ? 1 : -1; e.x = L ? -30 : W + 30; e.y0 = 120 + run.rand() * 90; e.y = e.y0;
  e.pod = SECTORS[run.sector].pods[Math.floor(run.rand() * SECTORS[run.sector].pods.length)];
  if (e.pod === 'repair' && run.lives >= 5) e.pod = 'shield';
  run.enemies.push(e);
  ev(run, 'carrier', { x: e.x, y: e.y }); hint(run, 'carrier');
}

function updateEnemies(run, dt) {
  const s = run.ship;
  let attacking = 0;
  for (const e of run.enemies) {
    e.t += dt; if (e.flash > 0) e.flash -= dt;
    e.look = clamp((s.x - e.x) / 120, -1, 1);
    if (e.state === 'dive' || e.state === 'beam' || e.charge > 0) attacking++;
    switch (e.state) {
      case 'wait':
        if (run.phaseT >= e.delay || run.phase === 'boss') { e.state = 'enter'; e.t = 0; e.path = entryPath(run, e); e.dur = 1.7; }
        break;
      case 'enter': case 'return': {
        const k = Math.min(1, e.t / e.dur);
        // the path's end follows the drifting slot
        const [sx, sy] = slotPos(run, e); e.path[3] = [sx, sy];
        [e.x, e.y] = bez(e.path, ease(k));
        if (k >= 1) { e.state = 'form'; e.t = 0; }
        break;
      }
      case 'form': [e.x, e.y] = slotPos(run, e); break;
      case 'dive': {
        const k = Math.min(1, e.t / e.dur);
        [e.x, e.y] = bez(e.dive, k);
        if (!e.fired && k >= 0.32) { e.fired = true; fireFan(run, e.x, e.y, ATTACK.diveFan.n, ATTACK.diveFan.spread, ATTACK.diveFan.v, true); }
        if (k >= 1) {
          const [sx, sy] = slotPos(run, e);
          e.state = 'return'; e.t = 0; e.dur = 1.5; e.path = [[sx, -40], [sx, 0], [sx, sy - 60], [sx, sy]];
        }
        break;
      }
      case 'beam': updateLancer(run, e, dt); break;
      case 'carrier':
        e.x += e.dir * (W + 60) / ETYPES.carrier.stay * dt;
        e.y = e.y0 + Math.sin(e.t * 2.4) * 18;
        if (e.x < -40 || e.x > W + 40) { e.dead = true; e.left = true; ev(run, 'carrierLeave', {}); }
        break;
    }
    // a charged attack goes off when the glow is done
    if (e.charge > 0) {
      e.charge -= dt;
      if (e.charge <= 0 && !e.dead) {
        e.charge = 0;
        if (e.chargeFor === 'drop') aimShot(run, e.x, e.y + e.r, shotV(run, ATTACK.shotV), 0.08);
        else if (e.chargeFor === 'ring') fireRing(run, e.x, e.y, ATTACK.ring.n, shotV(run, ATTACK.ring.v), run.rand() * 360);
        else if (e.chargeFor === 'dive') startDive(run, e);
        e.chargeFor = null;
      }
    }
    // body contact
    if (e.y > 0 && s.invuln <= 0 && run.phase !== 'dying' && Math.hypot(e.x - s.x, e.y - s.y) < e.r * 0.75 + SHIP.coreR + 2) {
      hurtShip(run); damageEnemy(run, e, 3);
    }
  }
  run.enemies = run.enemies.filter((e) => !e.dead);
  // the attack scheduler
  if (run.phase === 'wave' || run.phase === 'boss') {
    const w = run.phase === 'wave' ? SECTORS[run.sector].waves[run.wave] : { act: 1.5, max: 2 };
    const ready = run.enemies.filter((e) => e.state === 'form' && !e.charge);
    const few = run.enemies.length <= 3;
    run.actT -= dt * rateMul(run) * (few ? 1.7 : 1);
    if (run.actT <= 0 && ready.length) {
      run.actT = w.act * (0.75 + run.rand() * 0.5);
      if (attacking < w.max) attack(run, ready[Math.floor(run.rand() * ready.length)]);
    }
  }
}
function attack(run, e) {
  const d = ETYPES[e.type];
  let act = d.acts[Math.floor(run.rand() * d.acts.length)];
  if (!act) return;
  // later on, anyone may dive
  if (act === 'drop' && (run.sector >= 1 || run.heat) && run.rand() < 0.25) act = 'dive';
  if (act === 'beam') {
    e.state = 'beam'; e.t = 0; e.bstage = 'move';
    e.from0 = [e.x, e.y];
    e.to = [clamp(run.ship.x + (run.rand() - 0.5) * 50, 24, W - 24), run.H * (0.26 + run.rand() * 0.06)];
    return;
  }
  e.charge = act === 'ring' ? ATTACK.ring.charge : ATTACK.charge; e.chargeFor = act;
  ev(run, 'charge', { x: e.x, y: e.y, act });
  if (act === 'ring') hint(run, 'ring');
}
function startDive(run, e) {
  const s = run.ship, side = e.x < W / 2 ? 1 : -1;
  const tx = clamp(s.x + (run.rand() - 0.5) * 80, 30, W - 30);
  e.state = 'dive'; e.t = 0; e.fired = false;
  e.dur = (e.type === 'swoop' ? 1.9 : 2.3) / Math.min(1.5, rateMul(run));
  e.dive = [[e.x, e.y], [e.x + side * 90, e.y - 50], [tx - side * 120, run.H * 0.75], [tx + side * 40, run.H + 40]];
  ev(run, 'dive', { x: e.x, y: e.y });
}
function updateLancer(run, e, dt) {
  const B = ATTACK.beam;
  if (e.bstage === 'move') {
    const k = Math.min(1, e.t / 0.8);
    e.x = e.from0[0] + (e.to[0] - e.from0[0]) * ease(k); e.y = e.from0[1] + (e.to[1] - e.from0[1]) * ease(k);
    if (k >= 1) { e.bstage = 'fire'; e.t = 0; addBeam(run, e.x, e.y + e.r, B.w, B.charge, B.dur, e.id); }
  } else if (e.bstage === 'fire') {
    if (e.t > B.charge + B.dur + B.hold) { const [sx, sy] = slotPos(run, e); e.state = 'return'; e.t = 0; e.dur = 1.2; e.path = [[e.x, e.y], [e.x, e.y - 60], [sx, sy + 60], [sx, sy]]; }
  }
}

export function damageEnemy(run, e, dmg) {
  if (e.dead || e.y < -5) return false;
  e.hp -= dmg; e.flash = 0.08;
  if (e.hp > 0) { ev(run, 'hit', { x: e.x, y: e.y, armor: !!ETYPES[e.type].armor }); return false; }
  e.dead = true;
  run.stats.kills++;
  bumpChain(run, 1);
  const pts = Math.round(ETYPES[e.type].pts * run.mult * scoreMul(run));
  run.score += pts;
  run.meter = Math.min(1, run.meter + SALVO.killFill / SALVO.need * (run.perk === 'charge' ? 1.25 : 1));
  ev(run, 'kill', { x: e.x, y: e.y, kind: e.type, pts, mult: run.mult });
  if (e.beam) cancelBeams(run, e.id);
  if (e.pod) dropPod(run, e.pod, e.x, e.y);
  if (ETYPES[e.type].split && !e.summoned) {
    for (const dx of [-14, 14]) {
      const b = makeEnemy(run, ETYPES[e.type].split);
      b.x = e.x + dx; b.y = e.y; b.col = e.col + dx / FORM.colGap / 2; b.row = e.row;
      b.state = 'return'; b.t = 0; b.dur = 0.9; b.path = [[b.x, b.y], [b.x + dx * 3, b.y - 30], [b.x, b.y - 10], [0, 0]];
      run.enemies.push(b);
    }
    ev(run, 'split', { x: e.x, y: e.y });
  }
  return true;
}
function scoreMul(run) { return DIFF[run.diff].scoreMul * (run.perk === 'bounty' ? 1.15 : 1) * (1 + 0.25 * run.heat); }
function bumpChain(run, n) {
  run.chain = run.t - run.lastKill <= CHAIN.window ? run.chain + n : n;
  run.lastKill = run.t;
  const m = Math.min(CHAIN.max, 1 + Math.floor(run.chain / CHAIN.per));
  if (m > run.mult) { ev(run, 'chain', { mult: m }); if (m === 2) hint(run, 'chain'); }
  run.mult = m; run.stats.maxMult = Math.max(run.stats.maxMult, m);
}

// ---------- shots ----------
function aimShot(run, x, y, v, jitter) {
  const s = run.ship;
  const a = Math.atan2(s.y - y, s.x - x) + (run.rand() - 0.5) * 2 * (jitter || 0);
  addBullet(run, x, y, Math.cos(a) * v, Math.sin(a) * v, 4.5, 'dot');
}
function fireFan(run, x, y, n, spread, v, aim) {
  const s = run.ship;
  const base = aim ? Math.atan2(s.y - y, s.x - x) : Math.PI / 2;
  const vv = shotV(run, v);
  for (let i = 0; i < n; i++) {
    const a = base + rad(n > 1 ? -spread / 2 + (spread * i) / (n - 1) : 0);
    addBullet(run, x, y, Math.cos(a) * vv, Math.sin(a) * vv, 4.5, 'dart');
  }
  ev(run, 'fan', { x, y });
}
function fireRing(run, x, y, n, v, rot) {
  for (let i = 0; i < n; i++) { const a = rad(rot + (360 * i) / n); addBullet(run, x, y, Math.cos(a) * v, Math.sin(a) * v, 5.5, 'ring'); }
  ev(run, 'ring', { x, y });
}
function addBullet(run, x, y, vx, vy, r, kind) {
  if (run.bullets.length >= ATTACK.maxShots) return;
  run.bullets.push({ x, y, vx, vy, r, kind, g: false, t: 0 });
}
function addBeam(run, x, y0, w, charge, dur, owner) {
  run.beams.push({ x, y0, w, charge, dur, t: 0, owner, g: false, fired: false });
  const o = run.enemies.find((e) => e.id === owner); if (o) o.beam = true;
  ev(run, 'beamCharge', { x, y: y0 }); hint(run, 'beam');
}
function cancelBeams(run, owner) {
  run.beams = run.beams.filter((b) => b.owner !== owner || b.t >= b.charge);
}

function updateShots(run, dt) {
  const s = run.ship;
  const firing = run.phase !== 'dying' && run.phase !== 'clear';
  s.cd -= dt;
  if (firing && s.cd <= 0) {
    const W8 = WEAPONS[s.weapon], L = W8.levels[s.level - 1];
    s.cd = L.cd;
    for (const [dx, ang, v] of L.shots) {
      const a = rad(ang);
      run.shots.push({ x: s.x + dx, y: s.y - 14, vx: Math.sin(a) * v, vy: -Math.cos(a) * v, dmg: L.dmg, pierce: !!W8.pierce, hit: W8.pierce ? [] : null, w: s.weapon });
    }
    ev(run, 'shoot', { weapon: s.weapon });
  }
  const B = run.boss;
  for (const sh of run.shots) {
    sh.x += sh.vx * dt; sh.y += sh.vy * dt;
    if (sh.y < -20 || sh.x < -20 || sh.x > W + 20) { sh.gone = true; continue; }
    if (B && B.state === 'fight') {
      for (const p of B.parts) {
        if (!p.alive || (sh.hit && sh.hit.includes(p))) continue;
        if (Math.hypot(sh.x - p.x, sh.y - p.y) < p.r + 4) {
          damageBoss(run, p, sh.dmg);
          if (sh.pierce && p.kind === 'core') sh.gone = true; // a lance stops at a core, not at a moon
          else if (sh.pierce) sh.hit.push(p);
          else sh.gone = true;
          break;
        }
      }
      if (sh.gone) continue;
    }
    for (const e of run.enemies) {
      if (e.dead || e.y < 0 || (sh.hit && sh.hit.includes(e.id))) continue;
      if (Math.abs(sh.x - e.x) < e.r + 4 && Math.abs(sh.y - e.y) < e.r + 6) {
        damageEnemy(run, e, sh.dmg);
        if (sh.pierce) sh.hit.push(e.id); else { sh.gone = true; break; }
      }
    }
  }
  run.shots = run.shots.filter((x) => !x.gone);
}

function updateBullets(run, dt) {
  const s = run.ship, gR = grazeR(run);
  const live = run.phase !== 'dying';
  for (const b of run.bullets) {
    b.x += b.vx * dt; b.y += b.vy * dt; b.t += dt;
    if (b.y > run.H + 20 || b.y < -40 || b.x < -20 || b.x > W + 20) { b.gone = true; continue; }
    if (!live) continue;
    const d = Math.hypot(b.x - s.x, b.y - s.y);
    if (d < b.r + SHIP.coreR && s.invuln <= 0) { b.gone = true; hurtShip(run); continue; }
    if (!b.g && d < b.r + gR) { b.g = true; graze(run, b.x, b.y, 1); }
  }
  run.bullets = run.bullets.filter((b) => !b.gone);
}
function graze(run, x, y, n) {
  run.stats.grazes += n; run.score += 10 * n;
  const was = run.meter;
  run.meter = Math.min(1, run.meter + (n / SALVO.need) * (run.perk === 'charge' ? 1.25 : 1));
  ev(run, 'graze', { x, y, meter: run.meter });
  hint(run, 'graze');
  if (was < 1 && run.meter >= 1) { ev(run, 'salvoReady', {}); hint(run, 'salvo'); }
}

function updateBeams(run, dt) {
  const s = run.ship, gR = grazeR(run);
  for (const b of run.beams) {
    b.t += dt;
    if (!b.fired && b.t >= b.charge) { b.fired = true; ev(run, 'beamFire', { x: b.x }); }
    if (b.t >= b.charge + b.dur) { b.gone = true; const o = run.enemies.find((e) => e.id === b.owner); if (o) o.beam = false; continue; }
    if (b.fired && !b.lane && run.phase !== 'dying' && s.y > b.y0) {
      const dx = Math.abs(s.x - b.x);
      if (dx < b.w / 2 + SHIP.coreR - 1 && s.invuln <= 0) hurtShip(run);
      else if (!b.g && dx < b.w / 2 + gR) { b.g = true; graze(run, s.x, s.y - 10, 3); }
    }
  }
  run.beams = run.beams.filter((b) => !b.gone);
}

// ---------- the ship ----------
function updateShip(run, dt) {
  const s = run.ship, I = run.input;
  if (s.invuln > 0) s.invuln -= dt;
  if (run.phase === 'dying') return;
  const x0 = s.x;
  if (I.tx != null) {
    const dx = I.tx - s.x, dy = I.ty - s.y, d = Math.hypot(dx, dy), m = SHIP.maxV * dt;
    if (d <= m) { s.x = I.tx; s.y = I.ty; } else { s.x += (dx / d) * m; s.y += (dy / d) * m; }
  } else if (I.dx || I.dy) {
    const v = I.focus ? SHIP.focusV : SHIP.keyV, d = Math.hypot(I.dx, I.dy) || 1;
    s.x += (I.dx / d) * v * dt; s.y += (I.dy / d) * v * dt;
  }
  s.x = clamp(s.x, 12, W - 12); s.y = clamp(s.y, shipTop(run), run.H - SHIP.bottomPad);
  s.vx = (s.x - x0) / dt;
  if (I.salvo) { I.salvo = false; fireSalvo(run); }
}
export function fireSalvo(run) {
  if (run.meter < 1 || run.phase === 'dying' || run.phase === 'over') return false;
  run.meter = 0; run.stats.salvos++;
  const at = run.bullets.slice(0, 160).map((b) => [b.x, b.y]);
  const n = run.bullets.length;
  run.bullets = [];
  run.beams = run.beams.filter((b) => b.owner === 'boss-lunge');
  run.enemies.forEach((e) => { e.beam = false; });
  run.score += n * SALVO.dustPts;
  run.stats.dustBest = Math.max(run.stats.dustBest, n);
  run.ship.invuln = Math.max(run.ship.invuln, SALVO.invuln);
  ev(run, 'salvo', { x: run.ship.x, y: run.ship.y, n, pts: n * SALVO.dustPts, at });
  for (const e of run.enemies.slice()) if (e.y > 0 && e.y < run.H) damageEnemy(run, e, SALVO.damage);
  if (run.boss && run.boss.state === 'fight') run.boss.parts.forEach((p) => p.alive && damageBoss(run, p, SALVO.damage));
  return true;
}
function hurtShip(run) {
  const s = run.ship;
  if (s.invuln > 0 || run.phase === 'dying' || run.phase === 'over' || run.phase === 'clear') return;
  clearNear(run, s.x, s.y, SHIP.clearR);
  if (s.shield) { s.shield = 0; s.invuln = 1.2; ev(run, 'shieldPop', { x: s.x, y: s.y }); return; }
  run.lives--; run.stats.hits++; run.stats.bossHits++; run.stats.sectorHits++;
  s.level = Math.max(1, s.level - 1);
  if (run.mult > 1) ev(run, 'chainBreak', { mult: run.mult });
  run.chain = 0; run.mult = 1;
  s.invuln = SHIP.invuln;
  ev(run, 'hurt', { x: s.x, y: s.y, lives: run.lives });
  if (run.lives <= 0) { setPhase(run, 'dying'); ev(run, 'die', { x: s.x, y: s.y }); }
}
function clearNear(run, x, y, r) {
  run.bullets = run.bullets.filter((b) => Math.hypot(b.x - x, b.y - y) > r);
}

// ---------- pods ----------
function dropPod(run, kind, x, y) {
  run.pods.push({ kind, x: clamp(x, 20, W - 20), y, t: 0, x0: clamp(x, 30, W - 30) });
  ev(run, 'podDrop', { kind, x, y }); hint(run, 'pod');
}
function updatePods(run, dt) {
  const s = run.ship;
  for (const p of run.pods) {
    p.t += dt;
    p.y += 62 * dt; p.x = p.x0 + Math.sin(p.t * 2.2) * 16;
    if (run.perk === 'magnet' && Math.hypot(p.x - s.x, p.y - s.y) < 150) { p.x0 += (s.x - p.x) * 3 * dt; p.y += (s.y - p.y) * 2.5 * dt; }
    if (run.phase !== 'dying' && Math.hypot(p.x - s.x, p.y - s.y) < SHIP.bodyR + 12) { p.gone = true; takePod(run, p.kind, p.x, p.y); }
    else if (p.y > run.H + 20) p.gone = true;
  }
  run.pods = run.pods.filter((p) => !p.gone);
}
function takePod(run, kind, x, y) {
  const s = run.ship; let result = kind;
  if (WEAPONS[kind]) {
    if (s.weapon === kind) { if (s.level < 3) { s.level++; result = 'up'; } else { run.score += 1000; result = 'max'; } }
    else { s.weapon = kind; result = 'swap'; }
  } else if (kind === 'shield') { if (s.shield) { run.score += 1000; result = 'max'; } s.shield = 1; }
  else if (kind === 'repair') { run.lives = Math.min(7, run.lives + 1); }
  ev(run, 'pod', { kind, result, x, y, level: s.level, weapon: s.weapon });
}

// ---------- bosses ----------
function spawnBoss(run) {
  const id = SECTORS[run.sector].boss, d = BOSSES[id];
  const hpMul = 1 + 0.35 * run.heat;
  const B = { id, d, x: W / 2, y: -90, homeY: Math.min(150, run.H * 0.22), state: 'enter', t: 0, ph: 0, mi: -1, move: null, mt: 0, charge: 0, parts: [], spin: 0, lunge: null };
  if (d.twin) {
    for (const side of [-1, 1]) B.parts.push({ kind: 'core', side, x: W / 2 + side * 80, y: -90, r: d.r, hp: d.hp * hpMul, maxHp: d.hp * hpMul, alive: true, flash: 0 });
  } else {
    B.parts.push({ kind: 'core', side: 0, x: W / 2, y: -90, r: d.r, hp: d.hp * hpMul, maxHp: d.hp * hpMul, alive: true, flash: 0 });
  }
  if (d.orbs) addOrbs(run, B);
  run.boss = B; run.stats.bossHits = 0;
  ev(run, 'bossEnter', { id, name: d.name }); hint(run, 'boss');
}
function addOrbs(run, B) {
  const d = B.d;
  B.parts = B.parts.filter((p) => p.kind === 'core');
  for (let i = 0; i < d.orbs; i++) B.parts.unshift({ kind: 'orb', i, x: B.x, y: B.y, r: d.orbR, hp: d.orbHp * (1 + 0.35 * run.heat), maxHp: d.orbHp, alive: true, flash: 0 });
}
export function bossShare(B) {
  let hp = 0, max = 0;
  for (const p of B.parts) if (p.kind === 'core') { hp += Math.max(0, p.hp); max += p.maxHp; }
  return max ? hp / max : 0;
}
function damageBoss(run, p, dmg) {
  const B = run.boss;
  if (!p.alive || B.state !== 'fight') return;
  p.hp -= dmg; p.flash = 0.06;
  // landing hits on a boss keeps the chain alive
  run.lastKill = run.t; B.chainDmg = (B.chainDmg || 0) + dmg;
  if (B.chainDmg >= 12) { B.chainDmg -= 12; bumpChain(run, 1); }
  run.score += Math.round(dmg * 10 * run.mult);
  ev(run, 'bossHit', { x: p.x, y: p.y, orb: p.kind === 'orb' });
  if (p.hp <= 0) {
    p.alive = false;
    if (p.kind === 'orb') ev(run, 'orbBreak', { x: p.x, y: p.y });
    else if (B.parts.some((q) => q.kind === 'core' && q.alive)) { ev(run, 'twinDown', { x: p.x, y: p.y }); }
  }
  if (!B.parts.some((q) => q.kind === 'core' && q.alive)) killBoss(run);
  else {
    const share = bossShare(B), next = B.d.phases[B.ph + 1];
    if (next && share <= next.at) {
      B.ph++; B.mi = -1; B.move = null; B.mt = 0.6; B.charge = 0;
      if (B.d.orbs) addOrbs(run, B);
      if (B.ph === 1) dropPod(run, B.d.pod, B.x, B.y + 30);
      ev(run, 'bossPhase', { ph: B.ph, x: B.x, y: B.y });
    }
  }
}
function killBoss(run) {
  const B = run.boss;
  B.state = 'die'; B.t = 0;
  const pts = Math.round(B.d.pts * scoreMul(run));
  run.score += pts; run.stats.kills++;
  const clean = run.stats.bossHits === 0;
  if (clean) run.stats.cleanBoss++;
  const dust = run.bullets.length; run.score += dust * SALVO.dustPts;
  ev(run, 'bossDie', { x: B.x, y: B.y, pts, clean, dust: run.bullets.map((b) => [b.x, b.y]) });
  run.bullets = []; run.beams = [];
  run.enemies.forEach((e) => { e.dead = true; });
  run.enemies = [];
}
function updateBoss(run, dt) {
  const B = run.boss, d = B.d, s = run.ship;
  B.t += dt; B.spin += dt;
  for (const p of B.parts) if (p.flash > 0) p.flash -= dt;
  if (B.state === 'die') {
    if (B.t > 2.4) {
      run.boss = null;
      const sec = SECTORS[run.sector];
      run.stats.sectorsCleared++; run.stats.cleared.push(sec.id);
      const bonus = run.stats.sectorHits === 0 ? Math.round(5000 * (run.sector + 1) * scoreMul(run)) : 0;
      run.score += bonus;
      setPhase(run, 'clear');
      ev(run, 'sectorClear', { sector: run.sector, id: sec.id, bonus, heat: run.heat });
    }
    return;
  }
  if (B.state === 'enter') {
    const k = Math.min(1, B.t / 2.2);
    B.y = -90 + (B.homeY + 90) * ease(k);
    placeParts(run, B);
    if (k >= 1) { B.state = 'fight'; B.t = 0; B.mt = 1.0; }
    return;
  }
  // sway, unless lunging
  if (B.lunge) updateLunge(run, B, dt);
  else { B.x = W / 2 + Math.sin(B.t * 0.55) * (d.twin ? 30 : 70); B.y = B.homeY + Math.sin(B.t * 1.1) * 10; }
  placeParts(run, B);
  if (B.charge > 0) { B.charge -= dt; if (B.charge <= 0) doMove(run, B); return; }
  if (B.move && B.move.live) { liveMove(run, B, dt); return; }
  B.mt -= dt * (enraged(B) ? 1.3 : 1);
  if (B.mt > 0 || B.lunge) return;
  const moves = d.phases[B.ph].moves;
  B.mi = (B.mi + 1) % moves.length;
  const [name, p] = moves[B.mi];
  B.move = { name, p, t: 0, live: false, acc: 0 };
  if (name === 'rest') { B.mt = p.dur; return; }
  if (name === 'summon') { summon(run, B, p); B.mt = 0.4; return; }
  // everything else winds up first
  B.charge = name === 'beam' ? 0.25 : name === 'lunge' ? 0.05 : 0.5;
  ev(run, 'bossCharge', { x: B.x, y: B.y, move: name });
}
function enraged(B) { return B.d.twin && B.parts.filter((p) => p.kind === 'core' && p.alive).length === 1; }
function placeParts(run, B) {
  const d = B.d;
  for (const p of B.parts) {
    if (p.kind === 'core') {
      if (d.twin) { p.x = B.x + p.side * 78; p.y = B.y + Math.sin(B.t * 1.6 + p.side) * 14; }
      else { p.x = B.x; p.y = B.y; }
    } else {
      const a = B.spin * 1.1 + (p.i * Math.PI * 2) / d.orbs;
      p.x = B.x + Math.cos(a) * d.orbDist; p.y = B.y + Math.sin(a) * d.orbDist * 0.8;
    }
  }
}
function origins(B) { return B.parts.filter((p) => p.kind === 'core' && p.alive); }
function doMove(run, B) {
  const m = B.move, p = m.p;
  const k = enraged(B) ? 1.15 : 1;
  if (m.name === 'fan') origins(B).forEach((o) => fireFan(run, o.x, o.y + o.r * 0.6, p.n, p.spread, p.v * k, p.aim));
  else if (m.name === 'ring') origins(B).forEach((o) => fireRing(run, o.x, o.y, p.n, shotV(run, p.v * k), (p.rot || 0) + run.rand() * 20));
  else if (m.name === 'beam') {
    const c = clamp(run.ship.x, 30, W - 30);
    for (let i = 0; i < p.n; i++) addBeam(run, clamp(c + (i - (p.n - 1) / 2) * p.gap, 18, W - 18), B.y + 20, p.w, p.charge, p.dur, 'boss');
    B.mt = p.charge + 0.2;
  } else if (m.name === 'spiral' || m.name === 'rain') { m.live = true; m.t = 0; m.acc = 0; }
  else if (m.name === 'lunge') startLunge(run, B);
  if (!m.live && m.name !== 'beam') B.mt = 0.2;
}
function liveMove(run, B, dt) {
  const m = B.move, p = m.p;
  m.t += dt;
  if (m.name === 'spiral') {
    m.acc += dt * p.rate;
    while (m.acc >= 1) {
      m.acc -= 1;
      const base = 90 + p.turn * m.t;
      origins(B).forEach((o) => { for (let a = 0; a < p.arms; a++) { const ang = rad(base + (360 * a) / p.arms); const v = shotV(run, p.v); addBullet(run, o.x, o.y, Math.cos(ang) * v, Math.sin(ang) * v, 5, 'ring'); } });
    }
  } else if (m.name === 'rain') {
    m.acc += dt * (p.n / p.dur);
    while (m.acc >= 1) { m.acc -= 1; const v = shotV(run, p.v); const x = 14 + run.rand() * (W - 28); addBullet(run, x, -8, (run.rand() - 0.5) * 30, v, 4.5, 'drop'); }
  }
  if (m.t >= p.dur) { m.live = false; B.mt = 0.3; }
}
function summon(run, B, p) {
  const alive = run.enemies.length;
  for (let i = 0; i < p.n && alive + i < 6; i++) {
    const e = makeEnemy(run, p.type);
    e.summoned = true;
    e.col = (i - (p.n - 1) / 2) * 2.2; e.row = 0; e.fixedY = Math.min(run.H * 0.36, 230) - FORM.top;
    e.state = 'enter'; e.t = 0; e.dur = 1.3; e.x = B.x; e.y = B.y;
    e.path = [[B.x, B.y], [B.x + (i - 1) * 80, B.y + 80], [B.x, B.y + 120], [0, 0]];
    run.enemies.push(e);
  }
  run.actT = 1.5;
  ev(run, 'summon', { x: B.x, y: B.y });
}
// Hullmaw's lunge: marks its lane, then dives down it and floats back.
const LUNGE = { warn: 1.0, down: 0.45, hold: 0.25, back: 1.0 };
function startLunge(run, B) {
  const x = clamp(run.ship.x, 50, W - 50);
  B.lunge = { t: 0, x0: B.x, y0: B.y, x, y1: run.H * 0.66 };
  // the lane stays marked until the jaw is back up, and is wider than the jaw
  run.beams.push({ x, y0: B.y, w: B.d.r * 2.1, charge: LUNGE.warn, dur: LUNGE.down + LUNGE.hold, t: 0, owner: 'boss-lunge', g: true, fired: true, lane: true });
  ev(run, 'lungeWarn', { x });
}
function updateLunge(run, B, dt) {
  const L = B.lunge; L.t += dt;
  const t1 = LUNGE.warn, t2 = t1 + LUNGE.down, t3 = t2 + LUNGE.hold, t4 = t3 + LUNGE.back;
  if (L.t < t1) { B.x += (L.x - B.x) * Math.min(1, dt * 4); B.y = L.y0 - 14 * Math.sin((L.t / t1) * Math.PI); }
  else if (L.t < t2) { if (!L.went) { L.went = true; ev(run, 'lunge', { x: L.x }); } B.x = L.x; B.y = L.y0 + (L.y1 - L.y0) * ease((L.t - t1) / LUNGE.down); }
  else if (L.t < t3) { B.y = L.y1; }
  else if (L.t < t4) { const k = ease((L.t - t3) / LUNGE.back); B.y = L.y1 + (B.homeY - L.y1) * k; B.x = L.x + (W / 2 + Math.sin(B.t * 0.55) * 70 - L.x) * k; }
  else { B.lunge = null; B.mt = 0.5; return; }
  // the jaw hurts while it is coming down or holding
  const s = run.ship;
  if (L.t >= t1 && L.t < t3 && Math.hypot(s.x - B.x, s.y - B.y) < B.d.r * 0.85 + SHIP.coreR && s.invuln <= 0) hurtShip(run);
}

// Is this point inside a marked beam or lane? (for bots)
export function beamDanger(run, x, y) {
  for (const b of run.beams) if (y > b.y0 && Math.abs(x - b.x) < b.w / 2 + SHIP.coreR + 4) return true;
  return false;
}
export { PODS };
