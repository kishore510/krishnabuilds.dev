// Everything you hear is synthesised here with Web Audio: the effects, the
// shouts, and the season songs (songs.js). Music adds layers as the line
// holds (the level callback, 0-3), and ducks under big moments.
import { SONGS, parseMelody } from './songs.js';

export let AC = null;
let outGain, musicBus, sfxBus, verbIn, noiseBuf;
let musicVol = 0.6, sfxVol = 0.85, muted = false, suspendedByGame = false;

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
  musicBus = AC.createGain(); musicBus.gain.value = musicVol; musicBus.connect(outGain);
  sfxBus = AC.createGain(); sfxBus.gain.value = sfxVol; sfxBus.connect(outGain);
  noiseBuf = AC.createBuffer(1, AC.sampleRate, AC.sampleRate);
  const nd = noiseBuf.getChannelData(0);
  for (let i = 0; i < nd.length; i++) nd[i] = Math.random() * 2 - 1;
  // stone walls: a short, bright room
  const ir = AC.createBuffer(2, Math.floor(AC.sampleRate * 1.2), AC.sampleRate);
  for (let c = 0; c < 2; c++) { const d = ir.getChannelData(c); for (let i = 0; i < d.length; i++) d[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / d.length, 3.2); }
  const verb = AC.createConvolver(); verb.buffer = ir;
  verbIn = AC.createGain(); verbIn.gain.value = 0.4; verbIn.connect(verb); verb.connect(outGain);
  if (!ctx) { const s = AC.createBufferSource(); s.buffer = AC.createBuffer(1, 1, 22050); s.connect(AC.destination); s.start(0); } // older iOS unlock
  return AC;
}
export function suspend() { suspendedByGame = true; if (AC && AC.suspend) AC.suspend(); }
export function resume() { suspendedByGame = false; if (AC && AC.resume) AC.resume(); }
export function setMuted(m) { muted = m; if (outGain) outGain.gain.value = m ? 0 : 0.9; }
export function setVolumes(m, s) { musicVol = m; sfxVol = s; if (musicBus) { musicBus.gain.cancelScheduledValues(0); musicBus.gain.value = m; sfxBus.gain.value = s; } }

// ---------- building blocks ----------
function env(g, t, v, a, d) { g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(Math.max(0.0002, v), t + a); g.gain.exponentialRampToValueAtTime(0.0001, t + a + d); }
function sendVerb(node, amt) { if (!amt) return; const s = AC.createGain(); s.gain.value = amt; node.connect(s); s.connect(verbIn); }
function osc(t, type, f, f2, glide, v, a, d, bus, opts) {
  opts = opts || {};
  const o = AC.createOscillator(), g = AC.createGain();
  o.type = type; o.frequency.setValueAtTime(f, t);
  if (f2) o.frequency.exponentialRampToValueAtTime(f2, t + glide);
  let node = o;
  if (opts.lp) { const fl = AC.createBiquadFilter(); fl.type = opts.bp ? 'bandpass' : 'lowpass'; fl.frequency.setValueAtTime(opts.lp, t); if (opts.lp2) fl.frequency.exponentialRampToValueAtTime(opts.lp2, t + a + d); fl.Q.value = opts.q || 1; o.connect(fl); node = fl; }
  if (opts.vib) { const l = AC.createOscillator(), lg = AC.createGain(); l.frequency.value = opts.vibF || 5.5; lg.gain.value = f * (opts.vibD || 0.012); l.connect(lg); lg.connect(o.frequency); l.start(t + 0.05); l.stop(t + a + d + 0.05); }
  if (opts.detune) o.detune.value = opts.detune;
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
// a brass call: saws through a filter that opens
function brass(t, f, v, d, bus, send) { osc(t, 'sawtooth', f, 0, 0, v, 0.04, d, bus, { lp: 500, lp2: 2400, q: 2, vib: d > 0.4, vibD: 0.006, send }); osc(t, 'sawtooth', f * 1.005, 0, 0, v * 0.6, 0.05, d, bus, { lp: 400, lp2: 1800, send }); }
function drumHit(t, f, v, bus) { osc(t, 'sine', f * 1.8, f, 0.08, v, 0.003, 0.35, bus); noise(t, 'lowpass', 300, 1, v * 0.4, 0.002, 0.12, bus); }

// ---------- effects ----------
let shootGate = 0;
export const sfx = {
  bow() { if (!AC || T() - shootGate < 0.04) return; shootGate = T(); const t = T(); osc(t, 'triangle', 420 + Math.random() * 60, 180, 0.08, 0.16, 0.002, 0.1, sfxBus); noise(t + 0.02, 'bandpass', 2600, 2, 0.12, 0.004, 0.12, sfxBus, 0, 900); },
  gun() { if (!AC) return; const t = T(); noise(t, 'lowpass', 3000, 0.7, 0.55, 0.001, 0.16, sfxBus, 0.25, 500); osc(t, 'square', 180, 60, 0.08, 0.22, 0.001, 0.08, sfxBus, { lp: 1600 }); },
  cannon() { if (!AC) return; const t = T(); osc(t, 'sine', 120, 38, 0.3, 0.75, 0.002, 0.45, sfxBus); noise(t, 'lowpass', 1400, 0.7, 0.6, 0.002, 0.5, sfxBus, 0.35, 200); },
  thunk() { if (!AC) return; const t = T(); osc(t, 'square', 260 + Math.random() * 80, 120, 0.05, 0.12, 0.001, 0.05, sfxBus, { lp: 1400 }); noise(t, 'bandpass', 1200, 1.5, 0.12, 0.001, 0.04, sfxBus); },
  clang() { if (!AC) return; const t = T(); const f = 900 + Math.random() * 400; osc(t, 'square', f, 0, 0, 0.08, 0.001, 0.12, sfxBus, { lp: 4000, send: 0.2 }); osc(t, 'sine', f * 2.76, 0, 0, 0.06, 0.001, 0.2, sfxBus, { send: 0.3 }); noise(t, 'highpass', 4000, 0.8, 0.12, 0.001, 0.05, sfxBus); },
  blast() { if (!AC) return; const t = T(); osc(t, 'sine', 90, 30, 0.35, 0.7, 0.002, 0.5, sfxBus); noise(t, 'lowpass', 2000, 0.6, 0.6, 0.002, 0.55, sfxBus, 0.3, 150); },
  chop() { if (!AC) return; const t = T(); noise(t, 'bandpass', 900, 2, 0.16, 0.001, 0.05, sfxBus); osc(t, 'square', 140, 80, 0.04, 0.08, 0.001, 0.05, sfxBus, { lp: 900 }); },
  wall(big) { if (!AC) return; const t = T(); osc(t, 'sine', big ? 70 : 110, 35, 0.25, big ? 0.8 : 0.4, 0.002, big ? 0.5 : 0.25, sfxBus); noise(t, 'lowpass', big ? 900 : 1400, 0.7, big ? 0.55 : 0.3, 0.002, big ? 0.4 : 0.18, sfxBus, 0.3); if (big) for (let i = 0; i < 4; i++) noise(t + 0.08 + i * 0.05, 'bandpass', 2000 + i * 500, 3, 0.1, 0.001, 0.04, sfxBus); },
  ramWind() { if (!AC) return; const t = T(); osc(t, 'sawtooth', 70, 55, 0.6, 0.08, 0.2, 0.5, sfxBus, { lp: 300 }); [0, 0.25, 0.5].forEach((d) => noise(t + d, 'bandpass', 500, 2, 0.08, 0.01, 0.08, sfxBus)); },
  fuse() { if (!AC) return; const t = T(); noise(t, 'highpass', 5000, 0.8, 0.12, 0.05, 1.1, sfxBus, 0, 9000); },
  boom() { if (!AC) return; const t = T(); osc(t, 'sine', 70, 28, 0.4, 0.45, 0.002, 0.5, sfxBus, { send: 0.4 }); noise(t, 'lowpass', 700, 0.6, 0.35, 0.002, 0.5, sfxBus, 0.5, 120); osc(t + 0.15, 'sine', 1400, 600, 1.2, 0.04, 0.2, 1.1, sfxBus); },
  ladder() { if (!AC) return; const t = T(); for (let i = 0; i < 4; i++) osc(t + i * 0.12, 'square', 300 + i * 40, 200, 0.04, 0.06, 0.002, 0.05, sfxBus, { lp: 1600 }); },
  shove() { if (!AC) return; const t = T(); noise(t, 'bandpass', 600, 1.2, 0.3, 0.01, 0.15, sfxBus, 0.2, 1500); vox(t, 380, 0.25, 0.16, 0.8); },
  topple() { if (!AC) return; const t = T(); for (let i = 0; i < 6; i++) osc(t + i * 0.05, 'square', 420 - i * 40, 0, 0, 0.07, 0.002, 0.05, sfxBus, { lp: 1800 }); osc(t + 0.35, 'sine', 140, 50, 0.2, 0.4, 0.002, 0.3, sfxBus); noise(t + 0.35, 'lowpass', 900, 0.7, 0.3, 0.002, 0.2, sfxBus, 0.2); vox(t + 0.05, 700, 0.5, 0.12, 0.5); },
  over() { if (!AC) return; const t = T(); vox(t, 260, 0.3, 0.2, 1.2); noise(t, 'bandpass', 1200, 2, 0.2, 0.002, 0.08, sfxBus); },
  volley() { if (!AC) return; const t = T(); brass(t, hz(7), 0.16, 0.18, sfxBus, 0.3); brass(t + 0.2, hz(12), 0.18, 0.4, sfxBus, 0.3); for (let i = 0; i < 6; i++) noise(t + 0.3 + i * 0.03, 'bandpass', 3000, 2, 0.08, 0.005, 0.25, sfxBus, 0, 1200); },
  volleyLand(n) { if (!AC) return; const t = T(); for (let i = 0; i < 10; i++) osc(t + Math.random() * 0.25, 'square', 200 + Math.random() * 200, 90, 0.04, 0.07, 0.001, 0.04, sfxBus, { lp: 1200 }); if (n) noise(t, 'lowpass', 1600, 0.8, 0.2, 0.002, 0.2, sfxBus); },
  pour() { if (!AC) return; const t = T(); noise(t, 'lowpass', 600, 1, 0.2, 0.1, 0.5, sfxBus, 0.2, 2000); },
  oil() { if (!AC) return; const t = T(); noise(t, 'highpass', 3000, 0.6, 0.35, 0.01, 0.9, sfxBus, 0.3, 7000); vox(t + 0.05, 520, 0.4, 0.14, 1.4); },
  charge() { if (!AC) return; const t = T(); osc(t, 'sawtooth', 520, 700, 0.3, 0.08, 0.02, 0.35, sfxBus, { lp: 1600, vib: true, vibF: 9 }); },
  gallop() { if (!AC) return; const t = T(); [0, 0.07, 0.18, 0.25].forEach((d) => osc(t + d, 'sine', 160, 90, 0.05, 0.12, 0.002, 0.06, sfxBus)); },
  impact(braced) { if (!AC) return; const t = T(); sfx.clang(); osc(t, 'sine', 120, 50, 0.15, 0.4, 0.002, 0.2, sfxBus); if (braced) osc(t + 0.05, 'triangle', hz(19), 0, 0, 0.12, 0.002, 0.25, sfxBus, { send: 0.3 }); },
  fall() { if (!AC) return; const t = T(); vox(t, 300, 0.4, 0.12, 0.6); },
  unitFall() { if (!AC) return; const t = T(); osc(t, 'triangle', hz(7), hz(0), 0.5, 0.14, 0.01, 0.5, sfxBus, { send: 0.3 }); },
  kill() { if (!AC) return; const t = T(); osc(t, 'square', 330, 160, 0.08, 0.08, 0.002, 0.08, sfxBus, { lp: 1800 }); },
  coin() { if (!AC) return; const t = T(); osc(t, 'square', hz(24), 0, 0, 0.05, 0.001, 0.06, sfxBus, { lp: 4000 }); osc(t + 0.06, 'square', hz(31), 0, 0, 0.05, 0.001, 0.12, sfxBus, { lp: 4000, send: 0.2 }); },
  place() { if (!AC) return; const t = T(); [0, 0.1].forEach((d) => { osc(t + d, 'square', 600, 300, 0.03, 0.1, 0.001, 0.05, sfxBus, { lp: 2400 }); noise(t + d, 'bandpass', 2500, 2, 0.12, 0.001, 0.04, sfxBus); }); osc(t + 0.2, 'triangle', hz(12), 0, 0, 0.12, 0.003, 0.2, sfxBus, { send: 0.2 }); },
  upgrade() { if (!AC) return; const t = T(); [0, 4, 7, 12].forEach((s, i) => osc(t + i * 0.06, 'triangle', hz(s + 12), 0, 0, 0.12, 0.002, 0.2, sfxBus, { send: 0.3 })); osc(t, 'sine', 1800, 0, 0, 0.06, 0.001, 0.5, sfxBus, { send: 0.3 }); },
  horn() { if (!AC) return; const t = T(); brass(t, hz(-12), 0.3, 0.3, sfxBus, 0.5); brass(t + 0.35, hz(-11), 0.32, 1.2, sfxBus, 0.5); osc(t, 'sawtooth', hz(-24), 0, 0, 0.12, 0.1, 1.5, sfxBus, { lp: 300 }); },
  hornWind() { if (!AC) return; const t = T(); vox(t, 160, 0.6, 0.2, 1.1); },
  smash() { if (!AC) return; sfx.wall(true); },
  warn() { if (!AC) return; const t = T(); [0, 0.25].forEach((d) => brass(t + d, hz(-5), 0.16, 0.18, sfxBus, 0.4)); },
  dawn() { if (!AC) return; const t = T() + 0.05; [0, 4, 7, 12, 16].forEach((s, i) => brass(t + i * 0.14, hz(s), 0.13, i === 4 ? 0.9 : 0.22, sfxBus, 0.4)); [0, 0.5, 1].forEach((d) => osc(t + d, 'sine', hz(24), 0, 0, 0.1, 0.002, 1.2, sfxBus, { send: 0.5 })); },
  lose() { if (!AC) return; const t = T() + 0.2; [7, 5, 3, 0].forEach((s, i) => brass(t + i * 0.3, hz(s - 12), 0.15, 0.32, sfxBus, 0.4)); },
  win() { if (!AC) return; const t = T() + 0.05; [0, 4, 7, 12, 7, 12, 16, 19].forEach((s, i) => brass(t + i * 0.13, hz(s), 0.14, i === 7 ? 1.2 : 0.16, sfxBus, 0.4)); },
  buy() { if (!AC) return; const t = T(); [0, 7, 12].forEach((s, i) => osc(t + i * 0.06, 'square', hz(s + 12), 0, 0, 0.08, 0.002, 0.12, sfxBus, { lp: 3500, send: 0.2 })); },
  ui() { if (!AC) return; const t = T(); osc(t, 'triangle', 660, 0, 0, 0.1, 0.002, 0.06, sfxBus); },
  no() { if (!AC) return; const t = T(); osc(t, 'square', 200, 150, 0.1, 0.08, 0.003, 0.12, sfxBus, { lp: 1200 }); },
};
// a short shout: a saw through two vowel formants
function vox(t, f0, dur, v, bend) {
  const g = AC.createGain(); g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(v, t + 0.02); g.gain.setValueAtTime(v, t + dur * 0.5); g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  g.connect(sfxBus); sendVerb(g, 0.2);
  const fs = [[700, 3], [1200, 2]].map(([ff, gg]) => { const b = AC.createBiquadFilter(); b.type = 'bandpass'; b.frequency.value = ff; b.Q.value = 6; const bg = AC.createGain(); bg.gain.value = gg; b.connect(bg); bg.connect(g); return b; });
  const o = AC.createOscillator(); o.type = 'sawtooth'; o.frequency.setValueAtTime(f0, t); if (bend) o.frequency.exponentialRampToValueAtTime(f0 * bend, t + dur);
  fs.forEach((b) => o.connect(b)); o.start(t); o.stop(t + dur + 0.05);
}

// ---------- songs ----------
// level 0: war drum and drone        1: + bass, frame drum, pad
// level 2: + plucked arpeggio        3: + the lead and a brass swell
let nextT = 0, step = 0, schedTimer = null, song = null, songMode = 'none', levelFn = () => 0, bpm = 110;
const beats = [];
export function getSongMode() { return songMode; }
export function getSong() { return song; }
export function startSong(id, mode, getLevel) {
  if (!AC) return;
  song = SONGS[id] || SONGS.spring; songMode = mode || 'game'; levelFn = getLevel || (() => 0);
  bpm = song.bpm; nextT = AC.currentTime + 0.12; step = 0; beats.length = 0;
  clearInterval(schedTimer); schedTimer = setInterval(schedule, 25); schedule();
  musicBus.gain.cancelScheduledValues(0); musicBus.gain.value = musicVol * (mode === 'menu' ? 0.75 : 1);
}
export function stopSong() { clearInterval(schedTimer); schedTimer = null; songMode = 'none'; }
export function fadeSong(sec) { if (!musicBus) return; musicBus.gain.setTargetAtTime(0.0001, AC.currentTime, sec / 3); setTimeout(stopSong, sec * 1000); }
export function duck(sec) { if (!musicBus) return; const t = AC.currentTime, v = musicVol; musicBus.gain.cancelScheduledValues(t); musicBus.gain.setTargetAtTime(v * 0.35, t, 0.03); musicBus.gain.setTargetAtTime(v, t + sec, 0.3); }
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
  // war drums
  const D = S.drum;
  if (D === 'march') { if (st === 0 || st === 8) drumHit(t, 70, 0.6, musicBus); if (L >= 1 && (st === 4 || st === 12)) drumHit(t, 110, 0.35, musicBus); if (L >= 2 && (st === 14 || st === 15)) drumHit(t, 140, 0.18, musicBus); }
  else if (D === 'gallop') { if (st % 4 === 0) drumHit(t, 70, 0.55, musicBus); if (L >= 1 && (st % 4 === 3 || st % 4 === 2)) drumHit(t, 130, st % 4 === 3 ? 0.22 : 0.14, musicBus); }
  else if (D === 'slow') { if (st === 0) drumHit(t, 60, 0.6, musicBus); if (L >= 1 && st === 10) drumHit(t, 90, 0.35, musicBus); }
  else if (D === 'boss') { if (st % 4 === 0) drumHit(t, 62, 0.65, musicBus); if ([3, 6, 10, 11, 14].includes(st)) drumHit(t, 120, 0.28, musicBus); }
  // a frame drum / tambourine jingle
  if (L >= 1 && D !== 'none' && st % 4 === 2) noise(t, 'highpass', 6500, 0.8, 0.09, 0.003, 0.08, musicBus);
  if (D === 'none' && st % 8 === 4) noise(t, 'highpass', 7000, 0.8, 0.05, 0.003, 0.06, musicBus);
  // the drone: a hurdy-gurdy fifth, always there
  if (st === 0 && bar % 2 === 0) { osc(t, 'sawtooth', hz(key - 24), 0, 0, 0.045, 0.2, sp * 31, musicBus, { lp: 700, q: 2 }); osc(t, 'sawtooth', hz(key - 17), 0, 0, 0.03, 0.2, sp * 31, musicBus, { lp: 900, q: 2, detune: 5 }); }
  // bass
  const b = S.bass[st];
  if (b && (L >= 1 || st === 0 || songMode === 'menu')) {
    const f = hz(root - 24 + b[0]);
    osc(t, 'triangle', f, 0, 0, 0.3, 0.006, b[1] * sp * 0.95, musicBus);
    osc(t, 'sawtooth', f, 0, 0, 0.1, 0.006, b[1] * sp * 0.8, musicBus, { lp: 700, lp2: 200, q: 2 });
  }
  // pad (soft strings)
  if (L >= 1 && st === 0) S.chords[bar].forEach((n) => osc(t, 'sawtooth', hz(key + n - 12), 0, 0, 0.018, 0.4, sp * 15, musicBus, { lp: 1100, send: 0.3, detune: (n % 3) * 4 }));
  // arpeggio: lute or harp
  if (L >= 2 && st % 2 === 0) {
    const ch = S.chords[bar], idx = [0, 1, 2, 1, 0, 2, 1, 2][st / 2];
    const f = hz(key + ch[idx] + (st >= 8 && st < 12 ? 12 : 0));
    if (S.arp === 'harp') { osc(t, 'triangle', f * 2, 0, 0, 0.1, 0.001, 0.45, musicBus, { send: 0.35 }); osc(t, 'sine', f * 4, 0, 0, 0.02, 0.001, 0.1, musicBus); }
    else osc(t, 'sawtooth', f, 0, 0, 0.09, 0.002, 0.2, musicBus, { lp: 2600, lp2: 500, q: 2, send: 0.2 });
  }
  // lead
  if (L >= 3 || songMode === 'menu') {
    const ln = parseMelody(S)[s % 64];
    if (ln) {
      const f = hz(key + ln[0]), d = ln[1] * sp * 0.95, v = songMode === 'menu' ? 0.08 : 0.12;
      if (S.lead === 'horn') brass(t, f / 2, v * 0.9, d, musicBus, 0.3);
      else if (S.lead === 'fiddle') { osc(t, 'sawtooth', f, 0, 0, v * 0.5, 0.04, d, musicBus, { lp: 2400, vib: true, vibF: 6, send: 0.3 }); }
      else { osc(t, 'sine', f * 2, 0, 0, v * 0.8, 0.03, d, musicBus, { vib: ln[1] >= 4, send: 0.35 }); noise(t, 'bandpass', f * 4, 6, v * 0.12, 0.02, Math.min(d, 0.08), musicBus); }
    }
  }
  if (L >= 3 && st === 0 && bar === 0) brass(t, hz(key - 12), 0.06, sp * 12, musicBus, 0.4);
}
