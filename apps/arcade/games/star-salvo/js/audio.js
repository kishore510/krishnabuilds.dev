// Everything you hear, synthesised with Web Audio: effects and the sector
// songs (songs.js). The music adds layers as your chain multiplier climbs
// (the level callback) and ducks under big moments.
import { SONGS, parseMelody } from './songs.js';

export let AC = null;
let outGain, musicBus, musicLP, sfxBus, verbIn, noiseBuf;
let musicVol = 0.5, sfxVol = 0.85, muted = false, suspendedByGame = false;

// `ctx` lets a test render into an OfflineAudioContext.
export function initAudio(ctx) {
  if (AC && !ctx) { if (AC.state === 'suspended' && !suspendedByGame) AC.resume(); return AC; }
  const C = typeof window !== 'undefined' && (window.AudioContext || window.webkitAudioContext);
  if (!ctx && !C) return null;
  AC = ctx || new C({ latencyHint: 'interactive' });
  const comp = AC.createDynamicsCompressor();
  comp.threshold.value = -12; comp.ratio.value = 4; comp.attack.value = 0.003; comp.release.value = 0.2;
  outGain = AC.createGain(); outGain.gain.value = muted ? 0 : 0.9;
  outGain.connect(comp); comp.connect(AC.destination);
  musicLP = AC.createBiquadFilter(); musicLP.type = 'lowpass'; musicLP.frequency.value = 9000; musicLP.Q.value = 0.5; musicLP.connect(outGain);
  musicBus = AC.createGain(); musicBus.gain.value = musicVol; musicBus.connect(musicLP);
  sfxBus = AC.createGain(); sfxBus.gain.value = sfxVol; sfxBus.connect(outGain);
  noiseBuf = AC.createBuffer(1, AC.sampleRate, AC.sampleRate);
  const nd = noiseBuf.getChannelData(0);
  for (let i = 0; i < nd.length; i++) nd[i] = Math.random() * 2 - 1;
  // a short bright space echo
  const ir = AC.createBuffer(2, Math.floor(AC.sampleRate * 1.2), AC.sampleRate);
  for (let c = 0; c < 2; c++) { const d = ir.getChannelData(c); for (let i = 0; i < d.length; i++) d[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / d.length, 3.2); }
  const verb = AC.createConvolver(); verb.buffer = ir;
  verbIn = AC.createGain(); verbIn.gain.value = 0.45; verbIn.connect(verb); verb.connect(outGain);
  if (!ctx) { const s = AC.createBufferSource(); s.buffer = AC.createBuffer(1, 1, 22050); s.connect(AC.destination); s.start(0); } // older iOS unlock
  return AC;
}
export function suspend() { suspendedByGame = true; if (AC && AC.suspend) AC.suspend(); }
export function resume() { suspendedByGame = false; if (AC && AC.resume) AC.resume(); }
export function setMuted(m) { muted = m; if (outGain) outGain.gain.value = m ? 0 : 0.9; }
export function setVolumes(m, s) {
  musicVol = m; sfxVol = s;
  if (musicBus) { musicBus.gain.cancelScheduledValues(0); musicBus.gain.value = m; sfxBus.gain.value = s; }
}

// ---------- building blocks ----------
function env(g, t, v, a, d) { g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(Math.max(0.0002, v), t + a); g.gain.exponentialRampToValueAtTime(0.0001, t + a + d); }
function sendVerb(node, amt) { if (!amt) return; const s = AC.createGain(); s.gain.value = amt; node.connect(s); s.connect(verbIn); }
function osc(t, type, f, f2, glide, v, a, d, bus, opts) {
  opts = opts || {};
  const o = AC.createOscillator(), g = AC.createGain();
  o.type = type; o.frequency.setValueAtTime(f, t);
  if (f2) o.frequency.exponentialRampToValueAtTime(f2, t + glide);
  if (opts.det) o.detune.value = opts.det;
  let node = o;
  if (opts.lp) { const fl = AC.createBiquadFilter(); fl.type = 'lowpass'; fl.frequency.setValueAtTime(opts.lp, t); if (opts.lp2) fl.frequency.exponentialRampToValueAtTime(opts.lp2, t + a + d); fl.Q.value = opts.q || 1; o.connect(fl); node = fl; }
  if (opts.vib) { const l = AC.createOscillator(), lg = AC.createGain(); l.frequency.value = opts.vibF || 5.5; lg.gain.value = f * (opts.vibD || 0.012); l.connect(lg); lg.connect(o.frequency); l.start(t + 0.05); l.stop(t + a + d + 0.05); }
  node.connect(g); g.connect(bus); env(g, t, v, a, d); sendVerb(g, opts.send);
  o.start(t); o.stop(t + a + d + 0.05);
}
function noise(t, type, freq, q, v, a, d, bus, send, freq2) {
  const s = AC.createBufferSource(); s.buffer = noiseBuf;
  const f = AC.createBiquadFilter(); f.type = type; f.frequency.setValueAtTime(freq, t); f.Q.value = q;
  if (freq2) f.frequency.exponentialRampToValueAtTime(freq2, t + a + d);
  const g = AC.createGain(); s.connect(f); f.connect(g); g.connect(bus); env(g, t, v, a, d); sendVerb(g, send);
  s.start(t, Math.random() * 0.5); s.stop(t + a + d + 0.05);
}
const hz = (semi) => 293.66 * Math.pow(2, semi / 12); // semitones from D4
const T = () => AC.currentTime;

// ---------- effects ----------
let grazeN = 0, lastGraze = 0, killN = 0, lastKill = 0, shotAlt = 0, lastShot = 0;
export const sfx = {
  // your guns are quiet: they never stop
  shoot(w) {
    if (!AC) return; const t = T(); if (t - lastShot < 0.07) return; lastShot = t; shotAlt ^= 1;
    if (w === 'lance') { osc(t, 'sawtooth', 1400, 500, 0.08, 0.05, 0.002, 0.08, sfxBus, { lp: 3500 }); return; }
    osc(t, 'square', w === 'fan' ? 1300 : 1700 + shotAlt * 150, 700, 0.05, 0.03, 0.001, 0.05, sfxBus, { lp: 4000 });
  },
  hit(armor) { if (!AC) return; const t = T(); if (armor) osc(t, 'square', 2200, 1800, 0.03, 0.06, 0.001, 0.04, sfxBus, { lp: 6000 }); else noise(t, 'bandpass', 2500, 2, 0.12, 0.001, 0.03, sfxBus); },
  kill(kind, mult) {
    if (!AC) return; const t = T();
    if (t - lastKill > 0.9) killN = 0; lastKill = t; killN = Math.min(12, killN + 1);
    const n = [0, 2, 4, 7, 9, 12, 14, 16, 19, 21, 24, 26][killN - 1];
    noise(t, 'lowpass', 3200, 0.7, 0.4, 0.002, 0.16, sfxBus, 0.15, 500);
    osc(t, 'sine', 220, 60, 0.15, 0.4, 0.002, 0.16, sfxBus);
    osc(t + 0.01, 'triangle', hz(n + 12 + (mult > 1 ? 5 : 0)), 0, 0, 0.12, 0.002, 0.14, sfxBus, { send: 0.25 });
    if (kind === 'shell') noise(t, 'bandpass', 1200, 1.5, 0.3, 0.002, 0.2, sfxBus);
  },
  graze(meter) {
    if (!AC) return; const t = T(); if (t - lastGraze < 0.035) return;
    if (t - lastGraze > 0.5) grazeN = 0; lastGraze = t; grazeN = Math.min(16, grazeN + 1);
    osc(t, 'sine', hz(24 + grazeN + meter * 10), 0, 0, 0.16, 0.001, 0.07, sfxBus, { send: 0.3 });
    noise(t, 'highpass', 7000, 0.7, 0.1, 0.001, 0.04, sfxBus);
  },
  salvoReady() { if (!AC) return; const t = T(); [0, 7, 12, 19].forEach((s, i) => osc(t + i * 0.06, 'square', hz(s + 12), 0, 0, 0.08, 0.003, 0.18, sfxBus, { lp: 3500, send: 0.4 })); },
  salvo() {
    if (!AC) return; const t = T(); duck(0.8);
    noise(t, 'bandpass', 300, 0.7, 1.0, 0.02, 0.9, sfxBus, 0.5, 6000);
    osc(t, 'sawtooth', 80, 800, 0.5, 0.45, 0.01, 0.6, sfxBus, { lp: 3000, send: 0.4 });
    osc(t, 'sine', 120, 40, 0.5, 0.6, 0.005, 0.5, sfxBus);
    [0, 4, 7, 12, 16, 19].forEach((s, i) => osc(t + 0.15 + i * 0.04, 'triangle', hz(s + 12), 0, 0, 0.22, 0.003, 0.5, sfxBus, { send: 0.5 }));
  },
  dust() { if (!AC) return; const t = T(); for (let i = 0; i < 6; i++) osc(t + 0.4 + i * 0.05, 'sine', hz(24 + i * 3), 0, 0, 0.06, 0.001, 0.12, sfxBus, { send: 0.4 }); },
  hurt() {
    if (!AC) return; const t = T(); duck(1);
    noise(t, 'lowpass', 2500, 0.7, 0.7, 0.002, 0.5, sfxBus, 0.3, 200);
    osc(t, 'sawtooth', 300, 40, 0.5, 0.4, 0.002, 0.5, sfxBus, { lp: 1600 });
    osc(t + 0.05, 'square', 600, 150, 0.3, 0.12, 0.002, 0.3, sfxBus, { lp: 2000 });
  },
  shield() { if (!AC) return; const t = T(); osc(t, 'sine', 900, 300, 0.25, 0.35, 0.002, 0.3, sfxBus, { send: 0.4 }); noise(t, 'highpass', 3000, 0.7, 0.3, 0.002, 0.2, sfxBus, 0.3); },
  charge(act) { if (!AC) return; const t = T(); osc(t, 'sine', act === 'ring' ? 300 : 500, act === 'ring' ? 900 : 900, act === 'ring' ? 0.8 : 0.4, 0.05, 0.05, act === 'ring' ? 0.75 : 0.35, sfxBus); },
  ring() { if (!AC) return; const t = T(); osc(t, 'square', 700, 200, 0.15, 0.08, 0.002, 0.16, sfxBus, { lp: 2400 }); noise(t, 'bandpass', 1500, 2, 0.12, 0.002, 0.12, sfxBus); },
  fan() { if (!AC) return; const t = T(); osc(t, 'sawtooth', 500, 250, 0.08, 0.06, 0.002, 0.1, sfxBus, { lp: 2000 }); },
  dive() { if (!AC) return; const t = T(); osc(t, 'sine', 1200, 300, 0.5, 0.07, 0.02, 0.5, sfxBus, { vib: true, vibF: 14, vibD: 0.03 }); },
  beamCharge() { if (!AC) return; const t = T(); osc(t, 'sawtooth', 120, 900, 1.0, 0.07, 0.05, 1.0, sfxBus, { lp: 1800 }); osc(t, 'sine', 240, 1800, 1.0, 0.05, 0.05, 1.0, sfxBus); },
  beamFire() { if (!AC) return; const t = T(); noise(t, 'bandpass', 900, 0.8, 0.3, 0.005, 0.55, sfxBus, 0.2); osc(t, 'sawtooth', 110, 0, 0, 0.18, 0.005, 0.55, sfxBus, { lp: 1200 }); osc(t, 'square', 55, 0, 0, 0.12, 0.005, 0.55, sfxBus, { lp: 600 }); },
  carrier() { if (!AC) return; const t = T(); [0, 4, 0, 4].forEach((s, i) => osc(t + i * 0.1, 'sine', hz(s + 19), 0, 0, 0.08, 0.003, 0.08, sfxBus)); },
  podDrop() { if (!AC) return; const t = T(); osc(t, 'triangle', hz(19), hz(26), 0.15, 0.12, 0.003, 0.25, sfxBus, { send: 0.3 }); },
  pod(result) {
    if (!AC) return; const t = T();
    const notes = result === 'up' ? [0, 4, 7, 12, 16, 19] : [0, 7, 12, 16];
    notes.forEach((s, i) => osc(t + i * 0.05, 'square', hz(s + 7), 0, 0, 0.08, 0.003, 0.14, sfxBus, { lp: 3500, send: 0.3 }));
  },
  extend() { if (!AC) return; const t = T(); [0, 4, 7, 12, 7, 12, 16, 19].forEach((s, i) => osc(t + i * 0.07, 'triangle', hz(s + 12), 0, 0, 0.15, 0.003, 0.2, sfxBus, { send: 0.4 })); },
  chain(m) { if (!AC) return; const t = T(); osc(t, 'square', hz(12 + m * 2), hz(19 + m * 2), 0.08, 0.07, 0.003, 0.14, sfxBus, { lp: 3000, send: 0.3 }); },
  chainBreak() { if (!AC) return; const t = T(); osc(t, 'triangle', 500, 200, 0.25, 0.1, 0.003, 0.25, sfxBus); },
  warning() {
    if (!AC) return; const t = T(); duck(2.2);
    for (let i = 0; i < 3; i++) { osc(t + i * 0.7, 'sawtooth', 440, 330, 0.5, 0.3, 0.02, 0.55, sfxBus, { lp: 2200 }); osc(t + i * 0.7, 'square', 220, 165, 0.5, 0.14, 0.02, 0.55, sfxBus, { lp: 1200 }); }
  },
  bossHit(orb) { if (!AC) return; const t = T(); if (orb) osc(t, 'square', 1800, 1500, 0.03, 0.04, 0.001, 0.03, sfxBus, { lp: 5000 }); else noise(t, 'bandpass', 1800, 2, 0.08, 0.001, 0.03, sfxBus); },
  bossCharge(move) { if (!AC) return; const t = T(); osc(t, 'sawtooth', 80, 200, 0.5, 0.12, 0.05, 0.45, sfxBus, { lp: 900 }); if (move === 'lunge') osc(t, 'sine', 600, 200, 0.9, 0.1, 0.02, 0.9, sfxBus, { vib: true, vibF: 9, vibD: 0.05 }); },
  lunge() { if (!AC) return; const t = T(); noise(t, 'lowpass', 1200, 0.8, 0.5, 0.01, 0.5, sfxBus, 0.3, 200); osc(t, 'sine', 160, 40, 0.5, 0.5, 0.005, 0.5, sfxBus); },
  orbBreak() { if (!AC) return; const t = T(); noise(t, 'bandpass', 2000, 1, 0.4, 0.002, 0.3, sfxBus, 0.3); [12, 7, 3].forEach((s, i) => osc(t + i * 0.05, 'square', hz(s + 12), 0, 0, 0.07, 0.002, 0.1, sfxBus, { lp: 3000 })); },
  bossPhase() { if (!AC) return; const t = T(); osc(t, 'sawtooth', 60, 30, 0.6, 0.3, 0.01, 0.7, sfxBus, { lp: 600 }); noise(t, 'lowpass', 800, 0.7, 0.3, 0.05, 0.7, sfxBus, 0.3); },
  bossDie() {
    if (!AC) return; const t = T(); duck(2.5);
    for (let i = 0; i < 6; i++) { noise(t + i * 0.28, 'lowpass', 3000 - i * 300, 0.7, 0.55, 0.003, 0.5, sfxBus, 0.4, 150); osc(t + i * 0.28, 'sine', 180, 35, 0.4, 0.5, 0.003, 0.45, sfxBus); }
  },
  waveClear() { if (!AC) return; const t = T(); [0, 4, 7, 12].forEach((s, i) => osc(t + i * 0.08, 'triangle', hz(s + 12), 0, 0, 0.13, 0.003, 0.2, sfxBus, { send: 0.35 })); },
  sectorClear() { if (!AC) return; const t = T() + 0.1; [0, 4, 7, 12, 7, 12, 16, 19, 24].forEach((s, i) => osc(t + i * 0.11, 'square', hz(s + 7), 0, 0, 0.1, 0.004, i === 8 ? 0.9 : 0.16, sfxBus, { lp: 3500, vib: i === 8, send: 0.4 })); },
  warp() { if (!AC) return; const t = T(); noise(t, 'bandpass', 200, 0.6, 0.35, 0.8, 0.8, sfxBus, 0.5, 5000); osc(t, 'sawtooth', 60, 600, 1.4, 0.12, 0.6, 0.8, sfxBus, { lp: 2000 }); },
  lose() { if (!AC) return; const t = T() + 0.3; [7, 5, 3, 0, -5].forEach((s, i) => osc(t + i * 0.22, 'triangle', hz(s + 12), 0, 0, 0.16, 0.01, 0.35, sfxBus, { send: 0.4 })); },
  medal() { if (!AC) return; const t = T(); [0, 7, 12, 16, 19, 24].forEach((s, i) => osc(t + i * 0.06, 'sine', hz(s + 19), 0, 0, 0.12, 0.002, 0.4, sfxBus, { send: 0.5 })); },
  best() { if (!AC) return; const t = T(); [0, 4, 7, 12, 16].forEach((s, i) => osc(t + i * 0.09, 'triangle', hz(s + 19), 0, 0, 0.14, 0.004, 0.3, sfxBus, { send: 0.45 })); },
  ui() { if (!AC) return; const t = T(); osc(t, 'square', 880, 1320, 0.04, 0.06, 0.002, 0.06, sfxBus, { lp: 4000 }); },
  no() { if (!AC) return; const t = T(); osc(t, 'square', 200, 150, 0.1, 0.08, 0.003, 0.12, sfxBus, { lp: 1200 }); },
};

// ---------- songs ----------
// level 0: kick, hats and a sparse bass (always)
// level 1 (x2): + snare, full bass, pad      2 (x4): + arpeggio
// level 3 (x6 and up, and bosses): + lead, extra kicks
let nextT = 0, step = 0, schedTimer = null, song = null, songMode = 'none', levelFn = () => 0, bpm = 120;
const beats = [];
export function getSongMode() { return songMode; }
export function songId() { return song ? song.id : null; }
export function startSong(id, mode, getLevel) {
  if (!AC) return;
  song = SONGS[id] || SONGS.cinder; song.id = id; songMode = mode || 'game'; levelFn = getLevel || (() => 0);
  bpm = song.bpm;
  nextT = AC.currentTime + 0.1; step = 0; beats.length = 0;
  clearInterval(schedTimer); schedTimer = setInterval(schedule, 25); schedule();
  musicBus.gain.cancelScheduledValues(0); musicBus.gain.value = musicVol * (mode === 'menu' ? 0.7 : 1);
}
export function stopSong() { clearInterval(schedTimer); schedTimer = null; songMode = 'none'; }
export function fadeSong(sec) { if (!musicBus) return; musicBus.gain.setTargetAtTime(0.0001, AC.currentTime, sec / 3); setTimeout(stopSong, sec * 1000); }
export function duck(sec) { if (!musicLP) return; const t = AC.currentTime; musicLP.frequency.cancelScheduledValues(t); musicLP.frequency.setTargetAtTime(600, t, 0.03); musicLP.frequency.setTargetAtTime(9000, t + sec, 0.3); }
// 1 on the beat, falling to 0 before the next one
export function pulse() {
  if (!AC || songMode === 'none' || beats.length < 2) return 0;
  const now = AC.currentTime - (AC.outputLatency || 0);
  for (let i = beats.length - 1; i >= 0; i--) if (beats[i] <= now) { const d = 60 / bpm; return Math.max(0, 1 - (now - beats[i]) / d); }
  return 0;
}
function schedule() {
  if (!AC || suspendedByGame) return;
  const ahead = AC.currentTime + 0.15;
  while (nextT < ahead) { playStep(step, nextT); nextT += 60 / bpm / 4; step++; }
}
function playStep(s, t) {
  if (songMode === 'none') return;
  const st = s % 16, bar = Math.floor(s / 16) % 4;
  if (st % 4 === 0) { beats.push(t); if (beats.length > 8) beats.shift(); }
  let L = songMode === 'menu' ? 1 : levelFn();
  if (song.boss) L = Math.max(L, 2);
  const S = song, key = S.key, root = key + S.roots[bar], sp = 60 / bpm / 4;
  // kick
  if (S.perc === 'soft') { if (st === 0 || st === 10) osc(t, 'sine', 110, 45, 0.12, 0.45, 0.003, 0.25, musicBus); }
  else if (st % 4 === 0 || (L >= 3 && (st === 6 || st === 14))) osc(t, 'sine', 140, 42, 0.12, 0.48, 0.002, 0.26, musicBus);
  // hats
  if (S.perc !== 'soft' && st % 2 === 0) noise(t, 'highpass', 8000, 0.8, st % 4 === 2 ? 0.1 : 0.04, 0.002, st % 4 === 2 ? 0.05 : 0.025, musicBus);
  if (S.perc === 'glitch' && L >= 1 && (st === 3 || st === 11 || st === 13)) osc(t, 'square', 3000, 1500, 0.02, 0.03, 0.001, 0.02, musicBus, { lp: 6000 });
  if (S.perc === 'taiko' && (st === 0 || st === 3 || st === 6 || (L >= 2 && st === 11))) { osc(t, 'sine', 90, 55, 0.2, 0.32, 0.004, 0.3, musicBus); noise(t, 'lowpass', 500, 0.8, 0.2, 0.002, 0.12, musicBus); }
  if (S.perc === 'soft' && st % 4 === 2) noise(t, 'highpass', 6000, 0.7, 0.05, 0.003, 0.04, musicBus);
  // snare
  if (L >= 1 && S.perc !== 'soft' && (st === 4 || st === 12)) { noise(t, 'bandpass', 1900, 0.9, 0.3, 0.002, 0.12, musicBus, 0.25); osc(t, 'triangle', 220, 160, 0.05, 0.12, 0.002, 0.08, musicBus); }
  if (L >= 3 && st === 0 && bar === 0) noise(t, 'highpass', 4000, 0.5, 0.15, 0.01, 0.9, musicBus, 0.4);
  // bass
  const b = S.bass[st];
  if (b && (L >= 1 || st === 0 || st === 8 || songMode === 'menu')) {
    const f = hz(root - 24 + b[0]);
    osc(t, 'sawtooth', f, 0, 0, L >= 1 ? 0.2 : 0.14, 0.004, b[1] * sp * 0.85, musicBus, { lp: 1100, lp2: 260, q: 4 });
    osc(t, 'square', f / 2, 0, 0, 0.08, 0.004, b[1] * sp * 0.85, musicBus, { lp: 400 });
  }
  // arpeggio
  if (L >= 2 && st % 2 === 0) {
    const ch = S.chords[bar], idx = [0, 1, 2, 1, 0, 2, 1, 2][st / 2];
    const f = hz(key + ch[idx] + (st >= 8 ? 12 : 0));
    if (S.arp === 'bell') { osc(t, 'sine', f * 2, 0, 0, 0.07, 0.001, 0.4, musicBus, { send: 0.4 }); osc(t, 'sine', f * 5.4, 0, 0, 0.02, 0.001, 0.15, musicBus, { send: 0.3 }); }
    else if (S.arp === 'square') osc(t, 'square', f * 2, 0, 0, 0.045, 0.002, 0.12, musicBus, { lp: 3200, send: 0.2 });
    else osc(t, 'sawtooth', f * 2, 0, 0, 0.07, 0.002, 0.14, musicBus, { lp: 3000, lp2: 600, send: 0.25 });
  }
  // pad
  if ((L >= 1 || songMode === 'menu') && st === 0) S.chords[bar].forEach((n) => { osc(t, 'sawtooth', hz(key + n - 12), 0, 0, 0.022, 0.3, sp * 15, musicBus, { lp: 1500, send: 0.35, det: -7 }); osc(t, 'sawtooth', hz(key + n - 12), 0, 0, 0.022, 0.3, sp * 15, musicBus, { lp: 1500, send: 0.35, det: 7 }); });
  // lead
  if (L >= 3 || songMode === 'menu') {
    const ln = parseMelody(S)[s % 64];
    if (ln) {
      const f = hz(key + ln[0]), d = ln[1] * sp * 0.95, v = songMode === 'menu' ? 0.07 : 0.11;
      if (S.lead === 'glass') { osc(t, 'sine', f * 2, 0, 0, v * 0.9, 0.01, d, musicBus, { vib: ln[1] >= 4, send: 0.45 }); osc(t, 'sine', f * 4, 0, 0, v * 0.15, 0.005, d * 0.5, musicBus, { send: 0.3 }); }
      else if (S.lead === 'square') osc(t, 'square', f * 2, 0, 0, v * 0.45, 0.01, d, musicBus, { lp: 3500, vib: ln[1] >= 4, send: 0.3 });
      else { osc(t, 'sawtooth', f * 2, 0, 0, v * 0.5, 0.01, d, musicBus, { lp: 3000, vib: ln[1] >= 4, send: 0.35, det: -5 }); osc(t, 'sawtooth', f * 2, 0, 0, v * 0.35, 0.01, d, musicBus, { lp: 3000, det: 6 }); }
    }
  }
}
