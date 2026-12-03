// Runs a game of the rules (sim.js) and turns its events into sound,
// particles, banners and medals; draws the scene and the HUD.
import { V, OUT, ell, label, roundRect, hexA, glow, line } from './gfx.js';
import { W, SECTORS, BOSSES, ETYPES, WEAPONS, PODS, MEDALS, HINTS, PERKS } from './data.js';
import * as R from './sim.js';
import * as A from './audio.js';
import { parts, updateParts, drawParts, burst, sparks, shards, comic, popText, ring, dust, confetti, clearParts } from './fx.js';
import { makeRig, rigUpdate, rigKick, drawShip, drawEnemy, drawBoss, drawBullet, drawShots, drawBeams, drawPod } from './art.js';
import { drawSky, warm } from './scenery.js';
import { SAVE, persist } from './save.js';

export const S = {
  run: null, rig: makeRig(), shake: 0, flash: 0, flashCol: '#ffffff', banner: null, hint: null, slow: 0,
  sky: 'cinder', skyPrev: null, skyFade: 0, warp: 0, medalsNew: [], onEnd: null, onHint: null, onMedal: null, ended: false, idleT: 0,
};
const shipPos = () => [S.run.ship.x, S.run.ship.y];

export function musicLevel() {
  const r = S.run; if (!r) return 0;
  return r.mult >= 6 ? 3 : r.mult >= 4 ? 2 : r.mult >= 2 ? 1 : 0;
}
export function startRun(opts) {
  clearParts();
  const seed = (opts.seed || (Date.now() & 0xffffff)) >>> 0;
  S.run = R.newRun({ H: V.H, seed, diff: opts.diff, perk: opts.perk, sector: opts.sector });
  S.rig = makeRig(); S.shake = 0; S.flash = 0; S.banner = null; S.slow = 0; S.ended = false; S.medalsNew = [];
  S.sky = SECTORS[S.run.sector].id; S.skyPrev = null; S.warp = 1;
  warm([S.sky]);
  A.initAudio(); A.startSong(SECTORS[S.run.sector].song, 'game', musicLevel);
  handleEvents();
}

// ---------- the frame ----------
export function update(dt) {
  const r = S.run; if (!r) return;
  if (S.slow > 0) S.slow -= dt;
  const scale = S.slow > 0 ? 0.3 : 1;
  R.advance(r, dt * scale);
  handleEvents();
  rigUpdate(S.rig, dt, r.ship.vx);
  updateParts(dt * scale);
  S.shake = Math.max(0, S.shake - dt * 30);
  S.flash = Math.max(0, S.flash - dt * 2.5);
  if (S.banner) { S.banner.t += dt; if (S.banner.t > S.banner.dur) S.banner = null; }
  if (S.skyPrev) { S.skyFade -= dt * 0.6; if (S.skyFade <= 0) S.skyPrev = null; }
  // warp in during the intro, out at the end of a sector
  const target = r.phase === 'intro' ? Math.max(0, 1 - r.phaseT / 1.6) : r.phase === 'clear' && r.phaseT > 2.2 ? Math.min(1, (r.phaseT - 2.2) / 1.2) : 0;
  S.warp += (target - S.warp) * Math.min(1, dt * 5);
}

function shake(n) { if (!V.reduced) S.shake = Math.max(S.shake, n); }
function flash(a, col) { if (!V.reduced) { S.flash = Math.max(S.flash, a); S.flashCol = col || '#ffffff'; } }
function banner(big, small, dur, col) { S.banner = { big, small, t: 0, dur: dur || 2, col: col || '#ffd166' }; }
function showHint(id) {
  if (SAVE.hintsSeen[id]) return;
  SAVE.hintsSeen[id] = true; persist();
  if (S.onHint) S.onHint(HINTS[id]);
  if (['graze', 'salvo', 'ring', 'beam', 'boss', 'carrier'].includes(id)) S.slow = 1.3;
}
function award(id) {
  if (SAVE.medals[id]) return;
  SAVE.medals[id] = true; persist();
  const m = MEDALS.find((x) => x.id === id);
  S.medalsNew.push(id); A.sfx.medal();
  if (S.onMedal) S.onMedal(m, PERKS[m.perk]);
}
function checkMedals() {
  const st = S.run.stats;
  if (st.grazes >= 120) award('graze');
  if (st.maxMult >= 8) award('chain');
  if (st.dustBest >= 40) award('dust');
  if (S.run.score >= 100000) award('score');
}

function handleEvents() {
  const r = S.run, evs = r.events;
  for (const e of evs) {
    switch (e.type) {
      case 'sector': {
        const sec = SECTORS[r.sector];
        if (S.sky !== sec.id) { S.skyPrev = S.sky; S.skyFade = 1; S.sky = sec.id; warm([S.sky]); }
        banner(e.name.toUpperCase(), r.heat ? `Heat ${r.heat}: faster fire` : `Sector ${r.sector + 1} of ${SECTORS.length}`, 2.2, '#ffd166');
        if (A.songId() !== sec.song) A.startSong(sec.song, 'game', musicLevel);
        A.sfx.warp();
        if (r.sector > SAVE.reached && r.heat === 0) { SAVE.reached = r.sector; persist(); }
        if (r.heat > 0 && SAVE.reached < SECTORS.length - 1) { SAVE.reached = SECTORS.length - 1; persist(); }
        break;
      }
      case 'waveStart': if (e.wave > 0) banner(`WAVE ${e.wave + 1}`, null, 1.2, '#7af0ff'); break;
      case 'waveClear': A.sfx.waveClear(); popText(W / 2, V.H * 0.4, 'WAVE CLEAR', '#7af0ff', 18); break;
      case 'shoot': A.sfx.shoot(e.weapon); rigKick(S.rig, 'shoot'); break;
      case 'hit': A.sfx.hit(e.armor); sparks(e.x, e.y + 6, e.armor ? '#ffe3c2' : '#ffffff', 3, -Math.PI / 2); break;
      case 'kill': {
        const d = ETYPES[e.kind];
        A.sfx.kill(e.kind, e.mult);
        burst(e.x, e.y, d.body, 14); shards(e.x, e.y, d.rim, 5); ring(e.x, e.y, d.body);
        if (e.kind === 'carrier' || e.kind === 'shell' || e.kind === 'lancer') comic(e.x, e.y - 14, e.kind === 'shell' ? 'crack' : 'pop', d.body);
        popText(e.x, e.y - 10, String(e.pts), e.mult > 1 ? '#ffd166' : '#ffffff', e.mult > 1 ? 14 : 12);
        if (e.kind === 'carrier') shake(4);
        break;
      }
      case 'split': sparks(e.x, e.y, '#7ee081', 6); break;
      case 'graze': A.sfx.graze(e.meter); sparks(e.x, e.y, '#fff3b0', 2); break;
      case 'salvoReady': A.sfx.salvoReady(); popText(r.ship.x, r.ship.y - 34, 'SALVO READY', '#ffd166', 14); break;
      case 'salvo': {
        A.sfx.salvo(); if (e.n) A.sfx.dust();
        rigKick(S.rig, 'salvo'); flash(0.55, '#fff3b0'); shake(6);
        ring(e.x, e.y, '#ffd166', true); ring(e.x, e.y, '#ffffff', true);
        comic(e.x, e.y - 50, 'salvo', '#ff9f1c');
        for (const [x, y] of e.at.slice(0, V.reduced ? 20 : 160)) dust(x, y, shipPos);
        if (e.n) popText(e.x, e.y - 80, `${e.n} SHOTS → STARDUST +${e.pts}`, '#fff3b0', 13);
        break;
      }
      case 'hurt': A.sfx.hurt(); rigKick(S.rig, 'hurt'); shake(10); flash(0.5, '#ff4d6d'); burst(e.x, e.y, '#ff4d6d', 22, 1.3); comic(e.x, e.y - 30, 'big', '#ff4d6d'); break;
      case 'shieldPop': A.sfx.shield(); ring(e.x, e.y, '#9dff8a', true); comic(e.x, e.y - 30, 'shield', '#3ddc97'); shake(4); break;
      case 'die': burst(e.x, e.y, '#ffffff', 40, 1.6); shards(e.x, e.y, '#fff7e8', 14); ring(e.x, e.y, '#ff4d6d', true); shake(16); A.fadeSong(1.2); break;
      case 'charge': A.sfx.charge(e.act); break;
      case 'ring': A.sfx.ring(); break;
      case 'fan': A.sfx.fan(); break;
      case 'dive': A.sfx.dive(); break;
      case 'beamCharge': A.sfx.beamCharge(); break;
      case 'beamFire': A.sfx.beamFire(); shake(3); break;
      case 'carrier': A.sfx.carrier(); break;
      case 'carrierLeave': popText(W / 2, 120, 'carrier got away', '#ffd166', 12); break;
      case 'podDrop': A.sfx.podDrop(); break;
      case 'pod': {
        A.sfx.pod(e.result); rigKick(S.rig, 'pod'); ring(e.x, e.y, PODS[e.kind].color, false); sparks(e.x, e.y, PODS[e.kind].color, 8);
        const txt = e.result === 'up' ? `${WEAPONS[e.weapon].name.toUpperCase()} LV ${e.level}` : e.result === 'swap' ? `${WEAPONS[e.weapon].name.toUpperCase()}!` : e.result === 'max' ? '+1000' : PODS[e.kind].text.toUpperCase() + '!';
        popText(e.x, e.y - 24, txt, PODS[e.kind].color, 15);
        break;
      }
      case 'extend': A.sfx.extend(); popText(r.ship.x, r.ship.y - 40, 'EXTRA SHIP!', '#9dff8a', 16); break;
      case 'chain': A.sfx.chain(e.mult); popText(W / 2, 96, `x${e.mult} CHAIN`, '#ffd166', 16 + e.mult); break;
      case 'chainBreak': A.sfx.chainBreak(); break;
      case 'warning': A.sfx.warning(); A.startSong('boss', 'game', musicLevel); banner('WARNING', BOSSES[e.boss].name.toUpperCase() + ' APPROACHES', 2.4, '#ff4d6d'); break;
      case 'bossEnter': shake(5); popText(W / 2, V.H * 0.45, BOSSES[e.id].intro, '#fff7e8', 11); break;
      case 'bossHit': A.sfx.bossHit(e.orb); sparks(e.x, e.y + 10, '#ffffff', 2, -Math.PI / 2); break;
      case 'bossCharge': A.sfx.bossCharge(e.move); break;
      case 'lungeWarn': popText(e.x, V.H * 0.55, 'MOVE!', '#ff9f1c', 18); break;
      case 'lunge': A.sfx.lunge(); shake(8); break;
      case 'orbBreak': A.sfx.orbBreak(); burst(e.x, e.y, '#dfe7ff', 16); shards(e.x, e.y, '#9aa7c7', 8); comic(e.x, e.y, 'crack', '#4cc9f0'); break;
      case 'twinDown': A.sfx.orbBreak(); burst(e.x, e.y, '#c77dff', 30, 1.4); comic(e.x, e.y, 'big', '#c77dff'); shake(8); popText(W / 2, V.H * 0.45, 'The other one is furious!', '#ff7ad9', 13); break;
      case 'bossPhase': A.sfx.bossPhase(); shake(6); flash(0.3); break;
      case 'summon': break;
      case 'bossDie': {
        A.sfx.bossDie(); shake(18); flash(0.8);
        for (let i = 0; i < 5; i++) setTimeout(() => { if (S.run === r) { const x = e.x + (Math.random() - 0.5) * 90, y = e.y + (Math.random() - 0.5) * 70; burst(x, y, '#ffd166', 20, 1.4); ring(x, y, '#ffffff', true); } }, i * 260);
        comic(e.x, e.y, 'big', '#ff9f1c');
        popText(e.x, e.y + 60, `+${e.pts}`, '#ffd166', 20);
        if (e.clean) { popText(W / 2, e.y + 90, 'UNTOUCHED!', '#9dff8a', 18); award('clean'); }
        for (const [x, y] of e.dust) dust(x, y, shipPos);
        break;
      }
      case 'sectorClear': {
        A.sfx.sectorClear(); confetti(W);
        banner(`${SECTORS[e.sector].name.toUpperCase()} CLEAR`, e.bonus ? `Flawless +${e.bonus}` : 'Onward', 2.6, '#9dff8a');
        award(SECTORS[e.sector].id === 'corona' ? 'deep' : SECTORS[e.sector].id);
        break;
      }
      case 'hint': showHint(e.id); break;
      case 'gameOver': endRun(); break;
    }
  }
  evs.length = 0;
  checkMedals();
}
function endRun() {
  if (S.ended) return; S.ended = true;
  const r = S.run; A.sfx.lose();
  SAVE.runs++;
  const fresh = r.startSector === 0;
  const best = SAVE.best[r.diff] || 0, isBest = fresh && r.score > best;
  if (isBest) SAVE.best[r.diff] = r.score;
  const reachedNum = r.heat * SECTORS.length + r.sector + 1;
  if (fresh && reachedNum > (SAVE.bestSector[r.diff] || 0)) SAVE.bestSector[r.diff] = reachedNum;
  persist();
  if (S.onEnd) setTimeout(() => S.onEnd({ score: r.score, isBest, fresh, best: SAVE.best[r.diff], stats: r.stats, sector: R.sectorName(r), medals: S.medalsNew.slice(), diff: r.diff }), 700);
}

// ---------- drawing ----------
export function drawScene(dt) {
  const c = V.ctx, r = S.run, T = performance.now() / 1000, pulse = A.pulse();
  drawSky(S.sky, dt, pulse, S.warp);
  if (S.skyPrev) drawSky(S.skyPrev, 0, 0, 0, S.skyFade);
  c.save();
  if (S.shake > 0) c.translate((Math.random() - 0.5) * S.shake, (Math.random() - 0.5) * S.shake);
  drawBeams(r.beams, V.H, T);
  for (const p of r.pods) drawPod(p, T);
  if (r.boss) drawBoss(r.boss, T, pulse);
  for (const e of r.enemies) if (e.y > -30) drawEnemy(e, T, pulse);
  drawShots(r.shots);
  if (r.phase !== 'over' && (r.phase !== 'dying' || r.phaseT < 0.05)) drawShip(S.rig, r.ship.x, r.ship.y, { weapon: r.ship.weapon, level: r.ship.level, shield: r.ship.shield, invuln: r.ship.invuln, pulse, meterFull: r.meter >= 1 });
  // the graze ring: faint, brighter as the meter fills
  if (r.phase !== 'dying' && r.phase !== 'over') { c.strokeStyle = hexA('#fff3b0', 0.12 + r.meter * 0.25); c.lineWidth = 1.5; c.setLineDash([3, 5]); c.beginPath(); c.arc(r.ship.x, r.ship.y, R.grazeR(r), 0, Math.PI * 2); c.stroke(); c.setLineDash([]); }
  for (const b of r.bullets) drawBullet(b);
  drawParts();
  c.restore();
  if (S.flash > 0) { c.globalAlpha = S.flash * 0.5; c.fillStyle = S.flashCol; c.fillRect(0, 0, W, V.H); c.globalAlpha = 1; }
  drawHud(r, T);
}

function drawHud(r, T) {
  const c = V.ctx;
  // the dark top strip the HUD sits on: score, weapon and chain on top,
  // spare ships below (the pause and sound buttons sit at its right end)
  c.fillStyle = hexA('#140726', 0.82); c.fillRect(0, 0, W, 48);
  c.fillStyle = OUT; c.fillRect(0, 48, W, 3);
  label(r.score.toLocaleString('en-GB'), 10, 16, 17, '#fff7e8', 'left');
  for (let i = 0; i < Math.min(r.lives - 1, 6); i++) miniShip(16 + i * 14, 37);
  const Wp = WEAPONS[r.ship.weapon], wl = `${Wp.name.toUpperCase()} ${'I'.repeat(r.ship.level)}`;
  roundRect(W / 2 - 54, 6, 62, 21, 8); c.fillStyle = Wp.color; c.fill(); c.lineWidth = 2; c.strokeStyle = OUT; c.stroke();
  c.fillStyle = OUT; c.font = '900 10px system-ui, sans-serif'; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText(wl, W / 2 - 23, 17);
  if (r.mult > 1) {
    const k = Math.max(0, 1 - (r.t - r.lastKill) / 1.6);
    label(`x${r.mult}`, W / 2 + 40, 16, 15 + r.mult, '#ffd166');
    c.fillStyle = OUT; c.fillRect(W / 2 + 14, 33, 54, 5); c.fillStyle = '#ffd166'; c.fillRect(W / 2 + 15, 34, 52 * k, 3);
  }
  // the boss bar
  const B = r.boss;
  if (B && B.state !== 'die') {
    const k = R.bossShare(B);
    roundRect(30, 58, W - 60, 12, 6); c.fillStyle = hexA('#140726', 0.8); c.fill();
    roundRect(30, 58, (W - 60) * k, 12, 6); c.fillStyle = B.d.color; c.fill();
    roundRect(30, 58, W - 60, 12, 6); c.lineWidth = 2.4; c.strokeStyle = OUT; c.stroke();
    B.d.phases.forEach((p, i) => { if (i) line(30 + (W - 60) * p.at, 58, 30 + (W - 60) * p.at, 70, 2, OUT); });
    label(B.d.name.toUpperCase(), W / 2, 80, 10, '#fff7e8');
  }
  // banners
  if (S.banner) {
    const b = S.banner, k = Math.min(1, b.t / 0.25), out = Math.max(0, (b.t - (b.dur - 0.3)) / 0.3);
    const y = V.H * 0.38;
    c.globalAlpha = 1 - out;
    c.save(); c.translate(W / 2, y); c.scale(0.6 + 0.4 * k, 0.6 + 0.4 * k);
    c.fillStyle = hexA('#140726', 0.7); c.fillRect(-W / 2, -26, W, b.small ? 52 : 40);
    c.fillStyle = b.col; c.fillRect(-W / 2, -28, W, 3); c.fillRect(-W / 2, b.small ? 25 : 13, W, 3);
    label(b.big, 0, b.small ? -8 : -6, b.big.length > 16 ? 19 : 24, b.col);
    if (b.small) label(b.small, 0, 14, 11, '#fff7e8');
    c.restore(); c.globalAlpha = 1;
  }
  if (r.phase === 'warning') { c.strokeStyle = hexA('#ff4d6d', 0.5 + 0.5 * Math.sin(T * 12)); c.lineWidth = 6; c.strokeRect(3, 54, W - 6, V.H - 57); }
}
function miniShip(x, y) {
  const c = V.ctx;
  c.beginPath(); c.moveTo(x, y - 6); c.lineTo(x + 5, y + 5); c.lineTo(x, y + 2.5); c.lineTo(x - 5, y + 5); c.closePath();
  c.fillStyle = '#fff7e8'; c.fill(); c.lineWidth = 2; c.strokeStyle = OUT; c.stroke();
}

// the title screen's backdrop: a sector sky with creatures drifting by
const idle = [];
export function drawMenuScene(id, dt) {
  const c = V.ctx, T = performance.now() / 1000, pulse = A.pulse();
  drawSky(id, dt, pulse, 0);
  if (!idle.length) ['bloop', 'swoop', 'spindle', 'shell', 'lancer', 'splitter', 'carrier'].forEach((type, i) => idle.push({ id: i + 1, type, x: 40 + ((i * 97) % 280), y: 0, ph: i * 1.3, look: 0, charge: 0, state: 'form', flash: 0, hp: 5, maxHp: 5, pod: 'fan' }));
  for (const e of idle) {
    e.y = ((T * 22 + e.ph * 140) % (V.H + 120)) - 60; e.x += Math.sin(T + e.ph) * 0.3;
    e.look = Math.sin(T * 0.7 + e.ph);
    c.globalAlpha = 0.85; drawEnemy(e, T, pulse); c.globalAlpha = 1;
  }
  S.idleT += dt;
  const sx = W / 2 + Math.sin(T * 0.9) * 50, sy = V.H * 0.8 + Math.sin(T * 1.7) * 8;
  rigUpdate(S.rig, dt, Math.cos(T * 0.9) * 45 * 2);
  drawShip(S.rig, sx, sy, { weapon: 'pulse', level: 2, shield: 0, invuln: 0, pulse, meterFull: false });
}
