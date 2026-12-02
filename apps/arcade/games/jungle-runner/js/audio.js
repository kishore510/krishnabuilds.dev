// Everything you hear is synthesised here with Web Audio: effects, the
// runner's little voice, and the biome songs (songs.js). Songs speed up with
// the run (setTempo) and add layers as your flow builds (the level callback).
import { SONGS, parseMelody } from './songs.js';

export let AC = null;
let outGain, musicBus, sfxBus, voxBus, verbIn, noiseBuf;
let musicVol = 0.6, sfxVol = 0.85, muted = false, suspendedByGame = false;

// `ctx` lets a test render into an OfflineAudioContext.
export function initAudio(ctx) {
  if (AC && !ctx) { if (AC.state === 'suspended' && !suspendedByGame) AC.resume(); return AC; }
  const C = window.AudioContext || window.webkitAudioContext;
  if (!ctx && !C) return null;
  AC = ctx || new C({ latencyHint: 'interactive' });
  const comp = AC.createDynamicsCompressor();
  comp.threshold.value = -12; comp.ratio.value = 4; comp.attack.value = 0.003; comp.release.value = 0.2;
  outGain = AC.createGain(); outGain.gain.value = muted ? 0 : 0.9;
  outGain.connect(comp); comp.connect(AC.destination);
  musicBus = AC.createGain(); musicBus.gain.value = musicVol; musicBus.connect(outGain);
  sfxBus = AC.createGain(); sfxBus.gain.value = sfxVol; sfxBus.connect(outGain);
  voxBus = AC.createGain(); voxBus.gain.value = 0.7 * (sfxVol / 0.85); voxBus.connect(outGain);
  noiseBuf = AC.createBuffer(1, AC.sampleRate, AC.sampleRate);
  const nd = noiseBuf.getChannelData(0);
  for (let i = 0; i < nd.length; i++) nd[i] = Math.random() * 2 - 1;
  const ir = AC.createBuffer(2, Math.floor(AC.sampleRate * 1.4), AC.sampleRate);
  for (let c = 0; c < 2; c++) { const d = ir.getChannelData(c); for (let i = 0; i < d.length; i++) d[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / d.length, 3); }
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
  if (musicBus) { musicBus.gain.cancelScheduledValues(0); musicBus.gain.value = m; sfxBus.gain.value = s; voxBus.gain.value = 0.7 * (s / 0.85); }
}

// ---------- building blocks ----------
function env(g, t, v, a, d) { g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(Math.max(0.0002, v), t + a); g.gain.exponentialRampToValueAtTime(0.0001, t + a + d); }
function sendVerb(node, amt) { if (!amt) return; const s = AC.createGain(); s.gain.value = amt; node.connect(s); s.connect(verbIn); }
function osc(t, type, f, f2, glide, v, a, d, bus, opts) {
  opts = opts || {};
  const o = AC.createOscillator(), g = AC.createGain();
  o.type = type; o.frequency.setValueAtTime(f, t);
  if (f2) o.frequency.exponentialRampToValueAtTime(f2, t + glide);
  let node = o;
  if (opts.lp) { const fl = AC.createBiquadFilter(); fl.type = 'lowpass'; fl.frequency.setValueAtTime(opts.lp, t); if (opts.lp2) fl.frequency.exponentialRampToValueAtTime(opts.lp2, t + a + d); fl.Q.value = opts.q || 1; o.connect(fl); node = fl; }
  if (opts.vib) { const l = AC.createOscillator(), lg = AC.createGain(); l.frequency.value = 5.5; lg.gain.value = f * 0.012; l.connect(lg); lg.connect(o.frequency); l.start(t + 0.08); l.stop(t + a + d + 0.05); }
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

// ---------- the runner's voice: saws through vowel formants ----------
const VOWELS = { a: [800, 1150, 2900], e: [530, 1840, 2480], i: [300, 2250, 3000], o: [470, 820, 2800], u: [340, 700, 2500] };
function voice(t, vowel, f0, dur, v, bend) {
  const F = VOWELS[vowel], g = AC.createGain();
  g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(v, t + 0.02);
  g.gain.setValueAtTime(v, t + dur * 0.5); g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  g.connect(voxBus); sendVerb(g, 0.15);
  const filt = F.map((ff, i) => { const b = AC.createBiquadFilter(); b.type = 'bandpass'; b.frequency.value = ff * 1.15; b.Q.value = 7; const bg = AC.createGain(); bg.gain.value = [3, 2, 0.9][i]; b.connect(bg); bg.connect(g); return b; });
  [-8, 7].forEach((dt) => {
    const o = AC.createOscillator(); o.type = 'sawtooth';
    o.frequency.setValueAtTime(f0 * 0.95, t); o.frequency.exponentialRampToValueAtTime(f0, t + 0.03);
    if (bend) o.frequency.exponentialRampToValueAtTime(f0 * bend, t + dur);
    o.detune.value = dt; filt.forEach((b) => o.connect(b)); o.start(t); o.stop(t + dur + 0.05);
  });
}

// ---------- effects ----------
let fruitChain = 0, lastFruit = 0;
export const sfx = {
  jump() { if (!AC) return; const t = T(); osc(t, 'square', 330, 700, 0.12, 0.12, 0.003, 0.12, sfxBus, { lp: 2600 }); osc(t, 'sine', 520, 1040, 0.1, 0.18, 0.002, 0.1, sfxBus); if (Math.random() < 0.5) voice(t + 0.01, 'u', 420, 0.09, 0.12, 1.25); },
  double() { if (!AC) return; const t = T(); osc(t, 'sine', 700, 1500, 0.12, 0.2, 0.002, 0.14, sfxBus, { send: 0.2 }); noise(t, 'highpass', 5000, 0.7, 0.12, 0.01, 0.12, sfxBus); voice(t, 'i', 560, 0.12, 0.13, 1.3); },
  land(impact) { if (!AC) return; const t = T(), k = Math.min(1, (impact || 600) / 1200); osc(t, 'sine', 140, 60, 0.08, 0.25 + 0.35 * k, 0.002, 0.1, sfxBus); noise(t, 'lowpass', 900, 0.8, 0.12 + 0.2 * k, 0.002, 0.06, sfxBus); },
  slide() { if (!AC) return; const t = T(); noise(t, 'bandpass', 1800, 1.2, 0.3, 0.01, 0.32, sfxBus, 0, 600); },
  dive() { if (!AC) return; const t = T(); osc(t, 'sine', 900, 250, 0.15, 0.14, 0.003, 0.15, sfxBus); },
  fruit(v) {
    if (!AC) return; const t = T();
    if (t - lastFruit > 0.6) fruitChain = 0; lastFruit = t; fruitChain = Math.min(14, fruitChain + 1);
    const n = [0, 2, 4, 7, 9, 12, 14, 16, 19, 21, 24, 26, 28, 31][fruitChain - 1] + 12;
    if (v > 1) { [0, 4, 7, 12].forEach((s, i) => osc(t + i * 0.05, 'triangle', hz(s + 19), 0, 0, 0.2, 0.002, 0.25, sfxBus, { send: 0.35 })); return; }
    osc(t, 'sine', hz(n), 0, 0, 0.16, 0.001, 0.14, sfxBus, { send: 0.2 }); osc(t, 'sine', hz(n) * 3, 0, 0, 0.03, 0.001, 0.05, sfxBus);
  },
  hit() { if (!AC) return; const t = T(); osc(t, 'square', 180, 55, 0.16, 0.35, 0.002, 0.18, sfxBus, { lp: 1500 }); noise(t, 'lowpass', 2200, 0.8, 0.55, 0.002, 0.12, sfxBus); osc(t + 0.02, 'sine', 600, 300, 0.12, 0.25, 0.002, 0.14, sfxBus); voice(t + 0.05, 'o', 380, 0.18, 0.22, 0.7); },
  fall() { if (!AC) return; const t = T(); osc(t, 'sine', 1200, 200, 0.55, 0.22, 0.01, 0.55, sfxBus); noise(t + 0.5, 'lowpass', 1400, 0.7, 0.5, 0.005, 0.35, sfxBus, 0.3, 300); voice(t, 'a', 520, 0.45, 0.16, 0.6); },
  smash() { if (!AC) return; const t = T(); noise(t, 'lowpass', 3000, 0.7, 0.6, 0.002, 0.22, sfxBus, 0.2, 500); osc(t, 'sine', 120, 40, 0.2, 0.6, 0.002, 0.22, sfxBus); },
  power() { if (!AC) return; const t = T(); [0, 4, 7, 12, 16].forEach((s, i) => osc(t + i * 0.05, 'square', hz(s + 7), 0, 0, 0.07, 0.003, 0.14, sfxBus, { lp: 3000, send: 0.25 })); },
  powerEnd() { if (!AC) return; const t = T(); osc(t, 'triangle', 660, 330, 0.25, 0.15, 0.005, 0.25, sfxBus); },
  heart() { if (!AC) return; const t = T(); [12, 16, 19, 24].forEach((s, i) => osc(t + i * 0.07, 'sine', hz(s), 0, 0, 0.14, 0.005, 0.3, sfxBus, { send: 0.4 })); },
  grab() { if (!AC) return; const t = T(); noise(t, 'bandpass', 600, 4, 0.25, 0.01, 0.2, sfxBus); osc(t, 'triangle', 200, 140, 0.2, 0.15, 0.01, 0.2, sfxBus); },
  release() { if (!AC) return; const t = T(); voice(t, 'i', 480, 0.4, 0.2, 1.5); noise(t, 'bandpass', 900, 1, 0.2, 0.05, 0.3, sfxBus, 0, 2400); },
  warn(kind) { if (!AC) return; const t = T(); if (kind === 'bird') { [0, 0.09].forEach((d) => osc(t + d, 'sine', 2400, 3400, 0.05, 0.12, 0.002, 0.06, sfxBus)); } else { noise(t, 'lowpass', 200, 1, 0.5, 0.05, 0.5, sfxBus); } },
  near() { if (!AC) return; const t = T(); noise(t, 'bandpass', 3000, 2, 0.18, 0.005, 0.12, sfxBus, 0, 6000); osc(t + 0.03, 'sine', hz(31), 0, 0, 0.1, 0.002, 0.18, sfxBus, { send: 0.4 }); },
  milestone() { if (!AC) return; const t = T(); osc(t, 'triangle', hz(19), 0, 0, 0.15, 0.003, 0.15, sfxBus, { send: 0.3 }); osc(t + 0.1, 'triangle', hz(26), 0, 0, 0.15, 0.003, 0.3, sfxBus, { send: 0.3 }); },
  flow(level) { if (!AC) return; const t = T(); noise(t, 'bandpass', 800, 1, 0.22, 0.25, 0.1, sfxBus, 0.3, 5000); [0, 4, 7].forEach((s, i) => osc(t + 0.3 + i * 0.04, 'triangle', hz(s + 12 + level * 2), 0, 0, 0.12, 0.003, 0.3, sfxBus, { send: 0.35 })); },
  biome() { if (!AC) return; const t = T(); noise(t, 'bandpass', 400, 0.8, 0.25, 0.6, 0.6, sfxBus, 0.5, 3000); },
  finish() { if (!AC) return; const t = T() + 0.05; [0, 4, 7, 12, 7, 12, 16].forEach((s, i) => osc(t + i * 0.12, 'triangle', hz(s + 12), 0, 0, 0.2, 0.005, i === 6 ? 0.8 : 0.18, sfxBus, { vib: i === 6, send: 0.35 })); voice(t + 0.7, 'e', 520, 0.35, 0.18, 1.3); },
  lose() { if (!AC) return; const t = T() + 0.2; [7, 5, 3, 0].forEach((s, i) => osc(t + i * 0.2, 'triangle', hz(s), 0, 0, 0.18, 0.01, 0.3, sfxBus, { send: 0.3 })); },
  star(i) { if (!AC) return; const t = T(); osc(t, 'sine', hz(19 + i * 4), 0, 0, 0.2, 0.002, 0.35, sfxBus, { send: 0.4 }); osc(t, 'sine', hz(31 + i * 4), 0, 0, 0.06, 0.002, 0.2, sfxBus); },
  buy() { if (!AC) return; const t = T(); [0, 7, 12].forEach((s, i) => osc(t + i * 0.06, 'square', hz(s + 12), 0, 0, 0.08, 0.002, 0.12, sfxBus, { lp: 3500, send: 0.2 })); },
  ui() { if (!AC) return; const t = T(); osc(t, 'sine', 880, 1320, 0.05, 0.1, 0.002, 0.08, sfxBus); },
  no() { if (!AC) return; const t = T(); osc(t, 'square', 200, 150, 0.1, 0.08, 0.003, 0.12, sfxBus, { lp: 1200 }); },
};

// ---------- songs ----------
// level 0: kick, hats and a sparse bass   1: + claps, full bass, pad
// level 2: + marimba arpeggio, bongos     3 (in the flow): + lead melody, crash
let nextT = 0, step = 0, schedTimer = null, song = null, songMode = 'none', levelFn = () => 0, bpm = 112;
const beats = [];          // recent beat times, for the scenery's pulse
export function getSongMode() { return songMode; }
export function setTempo(b) { bpm = Math.max(80, Math.min(170, b)); }
export function startSong(id, mode, getLevel) {
  if (!AC) return;
  song = SONGS[id] || SONGS.canopy; songMode = mode || 'game'; levelFn = getLevel || (() => 0);
  if (mode === 'menu') bpm = song.bpm;
  nextT = AC.currentTime + 0.12; step = 0; beats.length = 0;
  clearInterval(schedTimer); schedTimer = setInterval(schedule, 25); schedule();
  musicBus.gain.cancelScheduledValues(0); musicBus.gain.value = musicVol * (mode === 'menu' ? 0.7 : 1);
}
export function stopSong() { clearInterval(schedTimer); schedTimer = null; songMode = 'none'; }
export function fadeSong(sec) { if (!musicBus) return; musicBus.gain.setTargetAtTime(0.0001, AC.currentTime, sec / 3); setTimeout(stopSong, sec * 1000); }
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
  const L = songMode === 'menu' ? 2 : levelFn();
  const S = song, key = S.key, root = key + S.roots[bar], sp = 60 / bpm / 4;
  // kick: a driving four on the floor once you're moving
  if (st % 4 === 0 && (L >= 1 || st % 8 === 0 || songMode === 'menu')) osc(t, 'sine', 150, 45, 0.12, 0.8, 0.002, 0.26, musicBus);
  if (L >= 3 && st === 14) osc(t, 'sine', 150, 45, 0.12, 0.5, 0.002, 0.2, musicBus);
  // hats / shaker
  if (S.perc === 'shaker') noise(t, 'highpass', 6500, 0.8, st % 4 === 2 ? 0.14 : st % 2 ? 0.04 : 0.08, 0.004, 0.04, musicBus);
  else if (st % 2 === 0) noise(t, 'highpass', 8000, 0.7, st % 4 === 2 ? 0.12 : 0.06, 0.002, 0.03, musicBus);
  if (S.perc === 'clave' && [0, 3, 6, 10, 12].includes(st)) osc(t, 'sine', 2300, 0, 0, L >= 1 ? 0.14 : 0.08, 0.001, 0.04, musicBus);
  if (S.perc === 'taiko' && (st === 0 || st === 6 || (L >= 2 && st === 11))) { osc(t, 'sine', 95, 55, 0.22, 0.45, 0.004, 0.35, musicBus); noise(t, 'lowpass', 700, 1, 0.25, 0.003, 0.1, musicBus); }
  // claps on 2 and 4
  if (L >= 1 && (st === 4 || st === 12)) [0, 0.012, 0.025].forEach((o) => noise(t + o, 'bandpass', 1400, 0.9, 0.3, 0.002, 0.06, musicBus, 0.25));
  if (L >= 3 && st === 0 && bar === 0) noise(t, 'highpass', 5000, 0.6, 0.18, 0.004, 0.9, musicBus, 0.3);
  // bass
  const b = S.bass[st];
  if (b && (L >= 1 || st === 0 || st === 8 || songMode === 'menu')) {
    const f = hz(root - 24 + b[0]);
    osc(t, 'sawtooth', f, 0, 0, L >= 1 ? 0.26 : 0.18, 0.004, b[1] * sp * 0.9, musicBus, { lp: 1000, lp2: 240, q: 3 });
    osc(t, 'sine', f, 0, 0, 0.3, 0.004, b[1] * sp, musicBus);
  }
  // bongos
  if (L >= 2 && [3, 7, 10, 11, 15].includes(st)) osc(t, 'sine', st === 10 || st === 11 ? 330 : 240, 160, 0.08, 0.22, 0.002, 0.1, musicBus);
  // arpeggio
  if (L >= 2 && st % 2 === 0) {
    const ch = S.chords[bar], idx = [0, 1, 2, 1, 0, 2, 1, 2][st / 2];
    const f = hz(key + ch[idx] + (st >= 8 && st < 12 ? 12 : 0));
    if (S.arp === 'kalimba') { osc(t, 'sine', f * 2, 0, 0, 0.12, 0.001, 0.22, musicBus, { send: 0.3 }); osc(t, 'sine', f * 6, 0, 0, 0.025, 0.001, 0.04, musicBus); }
    else if (S.arp === 'pluck') osc(t, 'sawtooth', f, 0, 0, 0.09, 0.002, 0.16, musicBus, { lp: 2600, lp2: 400, send: 0.2 });
    else { osc(t, 'sine', f, 0, 0, 0.18, 0.002, 0.26, musicBus, { send: 0.25 }); osc(t, 'sine', f * 4, 0, 0, 0.04, 0.001, 0.04, musicBus); }
  }
  // pad
  if (L >= 1 && st === 0) S.chords[bar].forEach((n) => osc(t, 'triangle', hz(key + n - 12), 0, 0, 0.035, 0.2, sp * 15, musicBus, { lp: 1500, send: 0.3 }));
  // lead: in the flow (and softly on menus)
  if (L >= 3 || songMode === 'menu') {
    const ln = parseMelody(S)[s % 64];
    if (ln) {
      const f = hz(key + ln[0]), d = ln[1] * sp * 0.95, v = songMode === 'menu' ? 0.08 : 0.13;
      if (S.lead === 'reed') { osc(t, 'square', f, 0, 0, v * 0.5, 0.02, d, musicBus, { lp: 2200, vib: ln[1] >= 4, send: 0.3 }); osc(t, 'triangle', f / 2, 0, 0, v * 0.5, 0.02, d, musicBus); }
      else if (S.lead === 'whistle') osc(t, 'sine', f * 2, 0, 0, v * 0.8, 0.02, d, musicBus, { vib: true, send: 0.35 });
      else { osc(t, 'triangle', f, 0, 0, v, 0.03, d, musicBus, { vib: ln[1] >= 4, send: 0.35 }); noise(t, 'bandpass', f * 2, 4, v * 0.2, 0.03, Math.min(d, 0.1), musicBus); }
    }
  }
}
