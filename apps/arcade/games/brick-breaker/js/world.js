// Runs a night: steps the rules, turns their events into sound, pictures and
// hints, and draws the town, the wall of crates, Wick and the board, the
// embers, gifts, fireworks and the HUD. The title screen shows the harbour
// with rockets going up.
import { V, OUT, ell, line, roundRect, label, glow, hexA, clamp, star4 } from './gfx.js';
import { W, DT, HUD_H, FRAME, TOWNS, WALLS, GIFTS, HINTS, LAST, HEAT, heatLevel, CRATES, BOARD, EMBER, MAX_LIVES } from './data.js';
import * as Rules from './rules.js';
import * as A from './audio.js';
import * as FX from './fx.js';
import { SAVE, persist, keepNight } from './save.js';
import { crate, fuseCords, board, ember, gift, spark } from './art.js';
import { drawBackdrop, bunting, crowd, rails } from './scenery.js';

export const S = { r: null, onEnd: null, onClear: null, acc: 0, shake: 0, flash: 0, flashCol: '#ffffff', sq: 0, mood: 'idle', moodT: 0, blink: 0, blinkT: 3, run: 0, vx: 0, lastX: W / 2, beat: 0, lastPulse: 0, cheer: 0, banner: null, clearT: -1, clearEv: null, endT: -1, railT: 0, menuT: 0, menuTown: 0, held: false, wickTick: 0 };
const $ = (id) => document.getElementById(id);
const fmt = (n) => Number(n).toLocaleString('en-GB');
const TOWN_SONG = (i) => TOWNS[i].song;

// ---------- hints and toasts ----------
let hintTimer = 0, toastTimer = 0;
export function hint(key, delay) {
  if (SAVE.hintsSeen[key] || !HINTS[key]) return;
  SAVE.hintsSeen[key] = true; persist();
  setTimeout(() => { const el = $('hint'); if (!el || !S.r || !document.body.classList.contains('playing')) return; el.textContent = HINTS[key]; el.classList.add('show'); clearTimeout(hintTimer); hintTimer = setTimeout(() => el.classList.remove('show'), 4200); }, delay || 0);
}
export function toast(text) { const el = $('toast'); if (!el) return; el.textContent = text; el.classList.add('show'); clearTimeout(toastTimer); toastTimer = setTimeout(() => el.classList.remove('show'), 1700); }

// how many layers of music: your heat, plus one for three or more embers
export function levelOf(r) { if (!r) return 0; return Math.min(3, heatLevel(r.heat) + (r.embers.length >= 3 ? 1 : 0)); }

// a new night, or one carried on from the save
export function startGame(opts) {
  const o = opts || {}, n = o.resume;
  const r = n ? Rules.newRun({ seed: n.seed, H: V.H, encore: n.encore, wall: n.wall, charms: n.charms }) : Rules.newRun({ seed: (Math.random() * 2 ** 31) >>> 0 || 1, H: V.H, encore: !!o.encore });
  if (n) { r.lives = n.lives; r.score = n.score; Object.assign(r.stats, n.stats); }
  Object.assign(S, { r, acc: 0, shake: 0, flash: 0, sq: 0, mood: 'idle', moodT: 0, banner: null, clearT: -1, clearEv: null, endT: -1, cheer: 0, held: false });
  r.board.x = r.board.tx = W / 2;
  FX.clearParts();
  A.startSong(TOWN_SONG(townNow()), 'game', () => levelOf(S.r), () => 138 + Math.min(24, (S.r ? S.r.wall % WALLS.length : 0) * 1.2));
  handle(r.events); r.events.length = 0;
  keepNight(SAVE, r); persist();
  hint('first', 500);
}
const townNow = () => Math.floor((S.r.wall % WALLS.length) / 5);
// after the stall or the banner: on to the next wall
export function goNextWall() {
  const r = S.r; if (!r) return;
  Rules.nextWall(r);
  handle(r.events); r.events.length = 0;
  if (!r.over) { keepNight(SAVE, r); persist(); }
}

// ---------- input from main.js ----------
export function aim(x) { if (S.r && !S.r.over) Rules.setBoard(S.r, x); }
export function letGo() { const r = S.r; if (!r || r.over || r.state === 'clear') return; Rules.launch(r); handle(r.events); r.events.length = 0; }
export function setHeld(on) { S.held = on; }

function crateColour(b) { const T = TOWNS[townNow()]; return T.wraps[b.row % T.wraps.length]; }
function handle(evs) {
  const r = S.r;
  for (const e of evs) {
    switch (e.type) {
      case 'wall': {
        const T = TOWNS[e.town], n = (e.i % WALLS.length) + 1;
        S.banner = { t: 0, title: e.name, sub: `${T.name} · wall ${n} of ${WALLS.length}${e.encore ? ' · Encore' : ''}` };
        A.switchSong(TOWN_SONG(e.town));
        const rows = Rules.layout(e.i).join('');
        if (rows.includes('f')) hint('fuse', 2400); else if (rows.includes('k') || rows.includes('d')) hint('pot', 2400);
        if (rows.includes('#')) hint('iron', 2600);
        break;
      }
      case 'launch': A.sfx.launch(); break;
      case 'rail': if (S.railT <= 0) { A.sfx.rail(); S.railT = 0.05; } break;
      case 'board': A.sfx.board(r.heat, e.edge); S.sq = 1; FX.sparks(e.x, e.y + 4, '#ffe9a8', e.edge ? 7 : 4, 0.6); break;
      case 'hit': A.sfx.hit(e.k); FX.burst(e.x, e.y, e.k === 'k' ? '#e88a56' : '#fff1d0', 5, 0.6); break;
      case 'clank': A.sfx.clank(); FX.sparks(e.x, e.y, '#e8f0ff', 5); hint('iron'); break;
      case 'break': {
        const col = e.k === 'k' ? '#c8643b' : e.k === '#' ? '#7b8699' : e.k === 'f' ? '#ff3d5a' : e.k === 'g' ? '#ffe066' : TOWNS[townNow()].wraps[e.row % 5];
        A.sfx.brk(e.k, r.heat, e.cause);
        if (e.k === 'k' || e.k === '#') { FX.shards(e.x, e.y, col, 7); S.shake = Math.max(S.shake, 2); }
        else FX.scraps(e.x, e.y, col, 7);
        FX.shell(e.x, e.y, col, e.cause === 'blast' ? 10 : 12, false);
        FX.popText(e.x, e.y - 6, `+${e.pts}`, e.mult === 3 ? '#8fd8ff' : e.mult === 2 ? '#ffb347' : '#ffffff', e.mult > 1 ? 14 : 12);
        if (e.cause === 'wick') FX.smoke(e.x, e.y, 3);
        break;
      }
      case 'fuse': A.sfx.fuse(e.n); FX.sparks(e.x, e.y, '#ffd166', 6); break;
      case 'blast': {
        A.sfx.blast(e.n); FX.shell(e.x, e.y, '#ffd166', 18, true); FX.ring(e.x, e.y, '#ffe9a8', true); FX.smoke(e.x, e.y, 4);
        S.shake = Math.max(S.shake, 3 + Math.min(4, e.n * 0.6)); S.flash = Math.max(S.flash, 0.12); S.flashCol = '#ffe9a8';
        if (e.n === 3) FX.comic(clamp(e.x, 70, W - 70), e.y + 26, 'BOOM!', '#e63946', false);
        if (e.n >= 5 && e.n % 2 === 1) FX.comic(clamp(e.x, 70, W - 70), e.y + 26, `CHAIN x${e.n}`, '#e63946', true);
        break;
      }
      case 'drop': A.sfx.drop(); hint('gift', 200); break;
      case 'gift': {
        const G = GIFTS[e.kind];
        A.sfx.gift(e.kind); FX.ring(e.x, e.y, G.col, true); FX.sparks(e.x, e.y, G.col, 10);
        toast(e.kind === 'life' ? 'Spare ember!' : G.name + '!'); S.mood = 'joy'; S.moodT = 0.8;
        if (e.kind === 'catch') hint('catch', 300);
        if (e.kind === 'life') A.sfx.life();
        break;
      }
      case 'candle': A.sfx.candle(); break;
      case 'stick': A.sfx.stick(); break;
      case 'powerEnd': A.sfx.powerEnd(); break;
      case 'lost': {
        A.sfx.fall(e.lives <= 1); S.mood = 'sad'; S.moodT = 1.4; S.shake = Math.max(S.shake, 5); S.flash = 0.25; S.flashCol = '#ff4d6d';
        if (e.lives > 0) { toast(e.lives === 1 ? 'Last ember!' : `${e.lives} embers left`); if (e.lives === 1) hint('last', 900); }
        break;
      }
      case 'heat': {
        A.sfx.heat(e.level);
        const x = r.board.x, y = r.board.y - 60;
        if (e.level === 1 && e.prev === 0) { FX.comic(clamp(x, 70, W - 70), y, 'HOT! x2', '#ff6b1a', true); hint('hot', 400); }
        if (e.level === 2) { FX.comic(clamp(x, 70, W - 70), y, 'BLAZE! x3', '#3aa0ff', true); hint('blaze', 400); S.flash = 0.15; S.flashCol = '#bfe6ff'; }
        break;
      }
      case 'net': A.sfx.net(); FX.comic(clamp(e.x, 70, W - 70), r.H - 60, 'NET!', '#2a9d8f', true); break;
      case 'wick': A.sfx.wick(); hint('wick', 200); toast('The wick is lit!'); break;
      case 'charm': A.sfx.charm(); break;
      case 'clear': {
        A.sfx.clear(e.last); S.mood = 'joy'; S.moodT = 3; S.cheer = 1;
        const T = TOWNS[townNow()];
        for (let i = 0; i < (e.last ? 9 : 5); i++) setTimeout(() => FX.rocket(40 + Math.random() * (W - 80), r.H - 40, HUD_H + 40 + Math.random() * 180, T.wraps[i % 5], e.last || i % 2 === 0), i * 260);
        FX.comic(W / 2, r.H * 0.42, e.flawless ? 'FLAWLESS!' : 'CLEARED!', '#2a9d8f', true);
        FX.popText(W / 2, r.H * 0.42 + 36, `+${fmt(e.bonus)}`, '#ffe066', 18);
        if (e.last) FX.confetti(W);
        S.clearT = 0; S.clearEv = e;
        break;
      }
      case 'end': S.endT = 0; S.banner = null; if (e.won) { S.cheer = 1; S.mood = 'joy'; S.moodT = 4; } A.fadeSong(e.won ? 4 : 2); break;
    }
  }
}

// ---------- the frame ----------
export function update(dt) {
  const r = S.r; if (!r) return;
  S.railT -= dt;
  if (!S.banner || S.banner.t > 0.6) {
    S.acc += dt; let n = 0;
    while (S.acc >= DT && n < 12) { Rules.step(r); handle(r.events); r.events.length = 0; S.acc -= DT; n++; }
  }
  // the ember trails
  for (const e of r.embers) { e.trail = e.trail || []; e.trail.push([e.x, e.y]); if (e.trail.length > 9) e.trail.shift(); }
  // Wick's moods
  S.moodT -= dt;
  if (S.moodT <= 0) {
    S.mood = 'idle';
    for (const e of r.embers) if (!e.held && e.vy > 0 && e.y > r.board.y - 140 && Math.abs(e.x - r.board.x) > r.board.w / 2 + 12) S.mood = 'worry';
  }
  S.vx = (r.board.x - S.lastX) / Math.max(dt, 1e-3); S.lastX = r.board.x; S.run += Math.abs(S.vx) * dt * 0.06;
  S.sq = Math.max(0, S.sq - dt * 6); S.cheer = Math.max(0, S.cheer - dt * 0.3);
  S.blinkT -= dt; if (S.blinkT <= 0) { S.blink = 0.12; S.blinkT = 2.5 + Math.random() * 3; } S.blink = Math.max(0, S.blink - dt);
  if (S.banner) { S.banner.t += dt; if (S.banner.t > 2) S.banner = null; }
  if (r.wick > 0 && r.state === 'play') { S.wickTick -= dt; if (S.wickTick <= 0) { A.sfx.tick(); S.wickTick = r.wick > LAST.t - 3 ? 0.25 : 0.5; } }
  if (S.clearT >= 0) { S.clearT += dt; if (S.clearT > 2.3) { S.clearT = -1; const e = S.clearEv; S.clearEv = null; if (S.onClear) S.onClear(e); } }
  if (S.endT >= 0) { S.endT += dt; if (S.endT > (r.won ? 3 : 1.6)) { S.endT = -1; if (S.onEnd) S.onEnd(r); } }
  for (const row of r.grid) for (const b of row) if (b && b.hitT > 0) b.hitT -= dt;
}

export function drawScene(dt) {
  const r = S.r, c = V.ctx, H = V.H;
  V.clock += dt; FX.updateParts(dt);
  const p = A.pulse(); if (p > S.lastPulse + 0.5) S.beat++; S.lastPulse = p;
  const ti = townNow(), lvl = heatLevel(r.heat);
  c.save();
  if (S.shake > 0 && !V.reduced) { c.translate((Math.random() - 0.5) * S.shake, (Math.random() - 0.5) * S.shake); }
  S.shake = Math.max(0, S.shake - dt * 30);
  drawBackdrop(ti, H, V.k, p);
  bunting(ti, r.board.y - 150, p);
  crowd(ti, H, p, S.cheer);
  rails(H, S.beat, lvl);
  // the wick for the last crates, along the top rail
  if (r.wick > 0 && r.state === 'play') {
    const left = 1 - r.wick / LAST.t, x1 = FRAME + (W - FRAME * 2) * left;
    line(FRAME, HUD_H + 8, x1, HUD_H + 8, 2.5, '#3a2416');
    star4(x1, HUD_H + 8, 6 + Math.sin(V.clock * 30) * 2, '#ffd166', V.clock * 8); glow(x1, HUD_H + 8, 14, '#ffb347', 0.6);
  }
  fuseCords(r.grid);
  for (const row of r.grid) for (const b of row) if (b) crate(b, crateColour(b), V.clock);
  for (const bl of r.blasts) { const k = 1 - Math.max(0, bl.at - r.t) / 0.2; glow(bl.x, bl.y, 10 + k * 16, '#ffd166', 0.8); star4(bl.x, bl.y, 5 + k * 6, '#ffffff', V.clock * 12); }
  for (const g of r.gifts) gift(g, V.clock);
  for (const s of r.sparks) spark(s);
  if (r.charms.net && !r.netUsed) { c.save(); c.setLineDash([4, 4]); line(FRAME, H - 8, W - FRAME, H - 8, 2, '#7ae582'); c.restore(); }
  const lowest = r.embers.reduce((a, e) => (!a || e.y > a.y ? e : a), null);
  board(r.board.x, r.board.y, r.board.w, { vx: S.vx, sq: S.sq, look: lowest ? lowest.x : r.board.x, mood: S.mood, blink: S.blink > 0, run: S.run, candle: r.powers.candle > 0, sticky: r.powers.catch > 0 });
  for (const e of r.embers) ember(e.x, e.y, lvl, e.held ? null : e.trail, V.clock);
  // serving: tell them how
  if (r.state === 'serve' && !S.banner && r.embers.length) {
    const a = 0.6 + 0.4 * Math.sin(V.clock * 5);
    c.globalAlpha = a; label(S.held ? 'Let go to launch' : 'Drag to aim, let go to launch', W / 2, r.board.y - 46, 13, '#fff7e8'); c.globalAlpha = 1;
  }
  FX.drawParts();
  c.restore();
  drawHud(r, lvl);
  if (S.banner) drawBanner(S.banner);
  if (S.flash > 0) { c.globalAlpha = (V.reduced ? 0.3 : 1) * Math.min(0.45, S.flash * 2); c.fillStyle = S.flashCol; c.fillRect(0, 0, W, H); c.globalAlpha = 1; S.flash = Math.max(0, S.flash - dt); }
}
function drawHud(r, lvl) {
  const c = V.ctx;
  const g = c.createLinearGradient(0, 0, 0, HUD_H); g.addColorStop(0, '#1c0a24'); g.addColorStop(1, '#2a0f2c');
  c.fillStyle = g; c.fillRect(0, 0, W, HUD_H);
  label(fmt(r.score), 12, 19, 19, '#ffd166', 'left');
  // embers left
  for (let i = 0; i < MAX_LIVES; i++) { const x = 18 + i * 17, y = 42; if (i < r.lives) { glow(x, y, 9, '#ffb347', 0.45); ell(x, y, 5.5, 5.5, '#ffcf5a', 1.8); } else if (i < 3) ell(x, y, 4, 4, '#4a2a5e'); }
  const n = (r.wall % WALLS.length) + 1;
  label(WALLS[r.wall % WALLS.length].name, 188, 18, 14, '#fff7e8');
  label(`${TOWNS[townNow()].name} · ${n}/${WALLS.length}${r.encore ? ' · Encore' : ''}`, 188, 36, 10, '#c9b8d8', 'center', 800);
  // heat: a fuse-like bar with marks at Hot and Blaze
  const x0 = 106, x1 = 270, y = 50, k = Math.min(1, r.heat / HEAT.max);
  roundRect(x0, y - 3, x1 - x0, 6, 3); c.fillStyle = '#12061a'; c.fill();
  if (k > 0) { roundRect(x0, y - 3, (x1 - x0) * k, 6, 3); c.fillStyle = lvl === 2 ? '#6ec8ff' : lvl ? '#ff6b1a' : '#ffcf5a'; c.fill(); }
  for (const t of [HEAT.hot, HEAT.blaze]) { const xx = x0 + (x1 - x0) * (t / HEAT.max); line(xx, y - 4, xx, y + 4, 1.5, '#fff7e8'); }
  if (lvl) label(lvl === 2 ? 'x3' : 'x2', x1 + 4, y, 10, lvl === 2 ? '#8fd8ff' : '#ffb347', 'left');
  // gifts still running: a little bar each over the board, blinking as it runs out
  const pw = r.powers, run = [['wide', pw.wide], ['slow', pw.slow], ['candle', pw.candle]].filter((q) => q[1] > 0);
  run.forEach(([k2, v], i) => {
    const G = GIFTS[k2], bx = r.board.x - 20 + (i - (run.length - 1) / 2) * 0, by = r.board.y + BOARD.h + 50 + i * 6;
    c.globalAlpha = v < 2 ? 0.5 + 0.5 * Math.sin(V.clock * 14) : 0.9;
    roundRect(bx, by, 40 * Math.min(1, v / (G.t || 1)), 3.5, 2); c.fillStyle = G.col; c.fill(); c.globalAlpha = 1;
  });
}
function drawBanner(b) {
  const c = V.ctx, t = b.t, a = t < 0.25 ? t / 0.25 : t > 1.6 ? Math.max(0, (2 - t) / 0.4) : 1, y = V.H * 0.47;
  c.save(); c.globalAlpha = a; c.translate(W / 2, y); const s = t < 0.25 && !V.reduced ? 0.8 + 0.2 * (t / 0.25) : 1; c.scale(s, s);
  roundRect(-130, -32, 260, 64, 16); c.fillStyle = '#fff7e8'; c.fill(); c.lineWidth = 3.5; c.strokeStyle = OUT; c.stroke();
  label(b.title, 0, -8, 22, '#ff6b3d');
  c.font = `800 12px system-ui, sans-serif`; c.fillStyle = OUT; c.textAlign = 'center'; c.fillText(b.sub, 0, 17);
  c.restore();
}

// ---------- the title screen: the harbour, rockets going up ----------
export function drawMenuScene(dt) {
  const c = V.ctx, H = V.H;
  V.clock += dt; FX.updateParts(dt); S.menuT -= dt;
  const p = A.pulse(); if (p > S.lastPulse + 0.5) S.beat++; S.lastPulse = p;
  if (S.menuT <= 0) { S.menuT = V.reduced ? 2.2 : 0.9 + Math.random() * 0.8; FX.rocket(40 + Math.random() * (W - 80), H - 60, HUD_H + 20 + Math.random() * 200, TOWNS[S.menuTown].wraps[Math.floor(Math.random() * 5)], Math.random() < 0.4); }
  drawBackdrop(S.menuTown, H, V.k, p);
  bunting(S.menuTown, H * 0.36, p);
  crowd(S.menuTown, H, p, 0.4);
  FX.drawParts();
  // Wick keeps an ember up on the board, in the open sky under the logo
  const by = H * 0.5, ph = (V.clock * 0.9) % 1, ex = W / 2 + Math.sin(V.clock * 0.9 * Math.PI) * 26, ey = by - 8 - 4 * 120 * ph * (1 - ph);
  const sq = ph < 0.08 ? 1 - ph / 0.08 : 0;
  board(W / 2 + Math.sin(V.clock * 0.9 * Math.PI) * 26 * 0.6, by, 66, { vx: Math.cos(V.clock * 0.9 * Math.PI) * 60, sq, look: ex, mood: 'joy', blink: Math.sin(V.clock * 0.7) > 0.985, run: V.clock * 3 });
  ember(ex, ey, 0, null, V.clock);
}
