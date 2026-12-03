// Everything you hear, synthesised with Web Audio. The region song layers up
// with danger (how close the host is to your keep) and the war drums come in
// while the host takes its turn.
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
  musicLP = AC.createBiquadFilter(); musicLP.type = 'lowpass'; musicLP.frequency.value = 8000; musicLP.Q.value = 0.5; musicLP.connect(outGain);
  musicBus = AC.createGain(); musicBus.gain.value = musicVol; musicBus.connect(musicLP);
  sfxBus = AC.createGain(); sfxBus.gain.value = sfxVol; sfxBus.connect(outGain);
  noiseBuf = AC.createBuffer(1, AC.sampleRate, AC.sampleRate);
  const nd = noiseBuf.getChannelData(0);
  for (let i = 0; i < nd.length; i++) nd[i] = Math.random() * 2 - 1;
  // a stone hall
  const ir = AC.createBuffer(2, Math.floor(AC.sampleRate * 1.6), AC.sampleRate);
  for (let c = 0; c < 2; c++) { const d = ir.getChannelData(c); for (let i = 0; i < d.length; i++) d[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / d.length, 2.6); }
  const verb = AC.createConvolver(); verb.buffer = ir;
  verbIn = AC.createGain(); verbIn.gain.value = 0.35; verbIn.connect(verb); verb.connect(outGain);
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
  if (opts.vib) { const l = AC.createOscillator(), lg = AC.createGain(); l.frequency.value = opts.vibF || 5.5; lg.gain.value = f * (opts.vibD || 0.012); l.connect(lg); lg.connect(o.frequency); l.start(t + 0.08); l.stop(t + a + d + 0.05); }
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
// instruments
function pluck(t, f, v, bus, d) { osc(t, 'sawtooth', f, 0, 0, v, 0.002, d || 0.5, bus, { lp: 3200, lp2: 500, q: 2, send: 0.2 }); osc(t, 'triangle', f * 2, 0, 0, v * 0.3, 0.002, (d || 0.5) * 0.5, bus); }
function fife(t, f, v, d, bus) { osc(t, 'triangle', f, 0, 0, v, 0.03, d, bus, { vib: d > 0.3, vibF: 5.5, vibD: 0.01, send: 0.35 }); noise(t, 'bandpass', f * 2, 6, v * 0.25, 0.02, Math.min(0.12, d), bus); }
function tom(t, f, v, bus) { osc(t, 'sine', f, f * 0.55, 0.22, v, 0.003, 0.32, bus); noise(t, 'lowpass', 700, 0.8, v * 0.4, 0.002, 0.08, bus); }
function horn(t, f, v, d, bus) { osc(t, 'sawtooth', f, 0, 0, v, 0.08, d, bus, { lp: 900, lp2: 1600, q: 1.5, send: 0.4 }); osc(t, 'sawtooth', f * 1.003, 0, 0, v * 0.6, 0.08, d, bus, { lp: 800, send: 0.3 }); }

// ---------- effects ----------
let lastStep = 0;
export const sfx = {
  ui() { if (!AC) return; const t = T(); osc(t, 'triangle', 900, 1200, 0.04, 0.08, 0.002, 0.06, sfxBus); },
  no() { if (!AC) return; const t = T(); osc(t, 'square', 180, 130, 0.12, 0.07, 0.003, 0.14, sfxBus, { lp: 1200 }); },
  select(side) { if (!AC) return; const t = T(); noise(t, 'bandpass', side === 'foe' ? 900 : 1800, 4, 0.25, 0.001, 0.05, sfxBus); osc(t, 'sine', side === 'foe' ? 330 : 660, 0, 0, 0.08, 0.002, 0.08, sfxBus); },
  step() { if (!AC) return; const t = T(); if (t - lastStep < 0.06) return; lastStep = t; noise(t, 'bandpass', 500 + Math.random() * 300, 3, 0.18, 0.002, 0.05, sfxBus); },
  march() { if (!AC) return; const t = T(); for (let i = 0; i < 4; i++) noise(t + i * 0.09, 'bandpass', 380 + (i % 2) * 120, 3, 0.16, 0.002, 0.06, sfxBus); },
  bow() { if (!AC) return; const t = T(); osc(t, 'triangle', 220, 150, 0.08, 0.22, 0.002, 0.12, sfxBus); noise(t + 0.02, 'highpass', 2500, 0.8, 0.16, 0.01, 0.18, sfxBus, 0, 6000); },
  thunk() { if (!AC) return; const t = T(); noise(t, 'bandpass', 600, 2, 0.35, 0.001, 0.07, sfxBus); osc(t, 'sine', 180, 90, 0.08, 0.2, 0.002, 0.09, sfxBus); },
  thrust() { if (!AC) return; const t = T(); noise(t, 'highpass', 3000, 1, 0.22, 0.004, 0.09, sfxBus, 0, 9000); osc(t + 0.05, 'square', 1800, 1400, 0.05, 0.05, 0.001, 0.08, sfxBus, { lp: 5000, send: 0.2 }); },
  bump() { if (!AC) return; const t = T(); osc(t, 'sine', 120, 50, 0.15, 0.55, 0.002, 0.2, sfxBus); noise(t, 'lowpass', 900, 0.7, 0.4, 0.002, 0.12, sfxBus); },
  build() { if (!AC) return; const t = T(); for (let i = 0; i < 3; i++) { noise(t + i * 0.12, 'bandpass', 2200, 5, 0.3, 0.001, 0.05, sfxBus, 0.2); osc(t + i * 0.12, 'square', 1200, 900, 0.03, 0.04, 0.001, 0.05, sfxBus, { lp: 4000 }); } },
  creak() { if (!AC) return; const t = T(); osc(t, 'sawtooth', 90, 140, 0.25, 0.07, 0.04, 0.25, sfxBus, { lp: 700, q: 8 }); },
  launch() { if (!AC) return; const t = T(); noise(t, 'bandpass', 300, 1, 0.35, 0.02, 0.4, sfxBus, 0.2, 1800); osc(t, 'sawtooth', 70, 45, 0.3, 0.18, 0.01, 0.3, sfxBus, { lp: 500 }); },
  whistle(dur) { if (!AC) return; const t = T(); osc(t, 'sine', 1400, 500, dur, 0.04, 0.05, dur, sfxBus); },
  impact(big) {
    if (!AC) return; const t = T(); duck(0.5);
    noise(t, 'lowpass', 2600, 0.7, big ? 0.9 : 0.7, 0.002, big ? 0.7 : 0.45, sfxBus, 0.35, 180);
    osc(t, 'sine', 140, 38, 0.35, big ? 0.9 : 0.7, 0.002, 0.45, sfxBus);
  },
  crack() { if (!AC) return; const t = T(); noise(t, 'bandpass', 1400, 1.5, 0.45, 0.001, 0.12, sfxBus, 0.2); noise(t + 0.03, 'lowpass', 900, 0.8, 0.35, 0.002, 0.25, sfxBus); },
  crumble() { if (!AC) return; const t = T(); for (let i = 0; i < 7; i++) noise(t + i * 0.05 + Math.random() * 0.03, 'bandpass', 500 + Math.random() * 900, 2, 0.35, 0.002, 0.12, sfxBus, 0.25); osc(t, 'sine', 90, 40, 0.5, 0.4, 0.01, 0.5, sfxBus); },
  ram() { if (!AC) return; const t = T(); duck(0.6); osc(t, 'sine', 80, 40, 0.3, 1.0, 0.002, 0.4, sfxBus); noise(t, 'lowpass', 600, 0.8, 0.6, 0.002, 0.3, sfxBus, 0.4); },
  thwump() { if (!AC) return; const t = T(); osc(t, 'sine', 160, 70, 0.2, 0.4, 0.002, 0.25, sfxBus); noise(t, 'bandpass', 400, 1, 0.3, 0.01, 0.25, sfxBus); },
  blast() { if (!AC) return; const t = T(); duck(1.5); noise(t, 'lowpass', 4000, 0.6, 1.0, 0.002, 1.2, sfxBus, 0.5, 120); osc(t, 'sine', 90, 28, 0.8, 1.0, 0.002, 0.9, sfxBus); osc(t, 'sawtooth', 60, 30, 0.6, 0.3, 0.002, 0.6, sfxBus, { lp: 500 }); },
  fuse() { if (!AC) return; const t = T(); noise(t, 'highpass', 4000, 0.8, 0.18, 0.05, 0.9, sfxBus); },
  fire() { if (!AC) return; const t = T(); noise(t, 'bandpass', 800, 0.6, 0.45, 0.03, 0.6, sfxBus, 0.2, 2500); for (let i = 0; i < 5; i++) noise(t + 0.1 + i * 0.07, 'highpass', 3000, 1, 0.15, 0.001, 0.02, sfxBus); },
  hurtUs() { if (!AC) return; const t = T(); noise(t, 'bandpass', 1200, 2, 0.35, 0.001, 0.08, sfxBus); osc(t, 'triangle', 420, 300, 0.12, 0.18, 0.002, 0.14, sfxBus); },
  hurtFoe() { if (!AC) return; const t = T(); noise(t, 'bandpass', 900, 2, 0.4, 0.001, 0.08, sfxBus); osc(t, 'square', 200, 120, 0.1, 0.08, 0.002, 0.1, sfxBus, { lp: 1500 }); },
  dieFoe() { if (!AC) return; const t = T(); noise(t, 'lowpass', 2000, 0.8, 0.45, 0.002, 0.22, sfxBus, 0.2, 300); [0, 4, 7].forEach((s, i) => osc(t + 0.05 + i * 0.05, 'triangle', hz(s + 12), 0, 0, 0.12, 0.002, 0.14, sfxBus, { send: 0.3 })); },
  dieUs() { if (!AC) return; const t = T(); duck(1); horn(t, hz(-5), 0.2, 0.5, sfxBus); horn(t + 0.4, hz(-8), 0.2, 0.7, sfxBus); },
  block() { if (!AC) return; const t = T(); osc(t, 'square', 2400, 1900, 0.04, 0.08, 0.001, 0.12, sfxBus, { lp: 6000, send: 0.3 }); noise(t, 'bandpass', 3000, 4, 0.25, 0.001, 0.08, sfxBus); },
  miss() { if (!AC) return; const t = T(); noise(t, 'bandpass', 1500, 1, 0.12, 0.005, 0.1, sfxBus); },
  splash() { if (!AC) return; const t = T(); noise(t, 'bandpass', 1200, 0.7, 0.5, 0.005, 0.4, sfxBus, 0.3, 300); osc(t, 'sine', 500, 150, 0.2, 0.15, 0.002, 0.2, sfxBus); },
  horn() { if (!AC) return; const t = T(); horn(t, hz(-12), 0.22, 0.9, sfxBus); horn(t + 0.05, hz(-5), 0.12, 0.85, sfxBus); },
  climb() { if (!AC) return; const t = T(); for (let i = 0; i < 4; i++) noise(t + i * 0.07, 'bandpass', 1500 + i * 200, 4, 0.2, 0.001, 0.04, sfxBus); },
  spoiled() { if (!AC) return; const t = T(); osc(t, 'sawtooth', 300, 120, 0.3, 0.12, 0.005, 0.3, sfxBus, { lp: 1500 }); },
  bell(n) { if (!AC) return; const t = T(); for (let i = 0; i < (n || 1); i++) { osc(t + i * 0.5, 'sine', hz(-5), 0, 0, 0.22, 0.002, 1.4, sfxBus, { send: 0.5 }); osc(t + i * 0.5, 'sine', hz(-5) * 2.76, 0, 0, 0.06, 0.002, 0.6, sfxBus, { send: 0.4 }); } },
  keepHit() { if (!AC) return; const t = T(); duck(1); osc(t, 'sine', hz(-17), 0, 0, 0.5, 0.002, 1.2, sfxBus, { send: 0.5 }); osc(t, 'sine', hz(-17) * 2.4, 0, 0, 0.18, 0.002, 0.6, sfxBus); },
  seal() { if (!AC) return; const t = T(); [0, 4, 7, 12].forEach((s, i) => osc(t + i * 0.07, 'triangle', hz(s + 12), 0, 0, 0.16, 0.003, 0.35, sfxBus, { send: 0.4 })); },
  win() { if (!AC) return; const t = T() + 0.1; duck(3); [0, 0, 4, 7, 12, 7, 12, 16].forEach((s, i) => { horn(t + i * 0.16, hz(s - 12), 0.14, i === 7 ? 1.2 : 0.2, sfxBus); }); for (let i = 0; i < 6; i++) tom(t + i * 0.16, 110, 0.3, sfxBus); },
  lose() { if (!AC) return; const t = T() + 0.2; duck(3); [7, 5, 3, 0, -5].forEach((s, i) => horn(t + i * 0.3, hz(s - 12), 0.14, 0.45, sfxBus)); },
};

// ---------- songs ----------
// level 0: drone and a sparse lute      1: + frame drum
// level 2: + bass and lute arpeggio      3: + fife melody, double drums
// host mode (the host's turn): war toms on every beat, whatever the level
let nextT = 0, step = 0, schedTimer = null, song = null, songMode = 'none', levelFn = () => 0, bpm = 100, host = false;
const beats = [];
export function getSongMode() { return songMode; }
export function songId() { return song ? song.id : null; }
export function setHost(on) { host = !!on; }
export function startSong(id, mode, getLevel) {
  if (!AC) return;
  song = SONGS[id] || SONGS.meadow; song.id = id; songMode = mode || 'game'; levelFn = getLevel || (() => 0);
  bpm = song.bpm;
  nextT = AC.currentTime + 0.1; step = 0; beats.length = 0;
  clearInterval(schedTimer); schedTimer = setInterval(schedule, 25); schedule();
  musicBus.gain.cancelScheduledValues(0); musicBus.gain.value = musicVol * (mode === 'menu' ? 0.7 : 1);
}
export function stopSong() { clearInterval(schedTimer); schedTimer = null; songMode = 'none'; }
export function fadeSong(sec) { if (!musicBus) return; musicBus.gain.setTargetAtTime(0.0001, AC.currentTime, sec / 3); setTimeout(stopSong, sec * 1000); }
export function duck(sec) { if (!musicLP) return; const t = AC.currentTime; musicLP.frequency.cancelScheduledValues(t); musicLP.frequency.setTargetAtTime(500, t, 0.03); musicLP.frequency.setTargetAtTime(8000, t + sec, 0.3); }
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
  const menu = songMode === 'menu';
  const L = menu ? 1 : Math.max(0, Math.min(3, levelFn()));
  const S = song, key = S.key, root = key + S.roots[bar], sp = 60 / bpm / 4;
  // drone: root and fifth, all bar
  if (st === 0) { osc(t, 'sawtooth', hz(root - 24), 0, 0, 0.05, 0.4, sp * 15, musicBus, { lp: 600, send: 0.2 }); osc(t, 'sawtooth', hz(root - 17), 0, 0, 0.03, 0.4, sp * 15, musicBus, { lp: 600, det: 5 }); }
  // lute
  const ch = S.chords[bar];
  if (L >= 2 ? st % 2 === 0 : st % 4 === 0) { const idx = [0, 1, 2, 1, 0, 2, 1, 2][(st / 2) | 0]; pluck(t, hz(key + ch[idx % 3] + (st >= 8 && L >= 2 ? 12 : 0)), L >= 2 ? 0.07 : 0.06, musicBus, 0.45); }
  // frame drum
  if (L >= 1 || host) {
    if (st === 0 || st === 10) tom(t, 95, 0.3, musicBus);
    if (st === 4 || st === 12) noise(t, 'bandpass', 1800, 1.2, 0.18, 0.002, 0.06, musicBus, 0.15);
    if (L >= 3 && (st === 6 || st === 14)) tom(t, 120, 0.18, musicBus);
  }
  // war toms in the host's turn
  if (host && st % 4 === 0) { tom(t, st === 0 ? 70 : 82, 0.42, musicBus); if (st === 12) tom(t + sp * 2, 82, 0.3, musicBus); }
  // bass
  if ((L >= 2 || host) && (st === 0 || st === 6 || st === 8 || st === 14)) pluck(t, hz(root - 24 + (st === 6 ? 7 : st === 14 ? 12 : 0)), 0.16, musicBus, 0.5);
  // fife
  if (L >= 3 || menu) {
    const ln = parseMelody(S)[s % 64];
    if (ln) fife(t, hz(key + ln[0]), menu ? 0.07 : 0.1, ln[1] * sp * 0.95, musicBus);
  }
}
