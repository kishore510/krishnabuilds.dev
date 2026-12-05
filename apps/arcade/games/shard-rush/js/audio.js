// Everything you hear, synthesised with Web Audio: glassy effects and a song
// per hall (songs.js). The music adds layers as the window fills (or, in
// Rush, as the multiplier climbs) and ducks under big moments.
import { SONGS, parseMelody } from './songs.js';


export let AC = null;
const SFX_BOOST = 2.4; // effects sit above the music (peaks measured offline)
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
  sfxBus = AC.createGain(); sfxBus.gain.value = sfxVol * SFX_BOOST; sfxBus.connect(outGain);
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
  if (musicBus) { musicBus.gain.cancelScheduledValues(0); musicBus.gain.value = m; sfxBus.gain.value = s * SFX_BOOST; }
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

const hz = (semi) => 261.63 * Math.pow(2, semi / 12); // semitones from C4
const T = () => AC.currentTime;

// a glass bell: a sine with inharmonic overtones
function bell(t, f, v, d, bus, send) {
  osc(t, 'sine', f, 0, 0, v, 0.002, d, bus, { send });
  osc(t, 'sine', f * 2.76, 0, 0, v * 0.28, 0.001, d * 0.45, bus, { send });
  osc(t, 'sine', f * 5.4, 0, 0, v * 0.1, 0.001, d * 0.2, bus);
}
// a wooden mallet: a sine with a quick bright overtone
function mallet(t, f, v, d, bus, send) {
  osc(t, 'sine', f, 0, 0, v, 0.002, d, bus, { send });
  osc(t, 'sine', f * 3.98, 0, 0, v * 0.22, 0.001, d * 0.25, bus);
}
function sticks(t, v, bus) { noise(t, 'bandpass', 2600, 6, v, 0.001, 0.05, bus, 0.08); osc(t, 'square', 1800, 1500, 0.02, v * 0.18, 0.001, 0.025, bus, { lp: 5000 }); }

// ---------- effects ----------
// a run of chimes climbs a scale as a cascade goes on
const SCALE = [0, 2, 4, 7, 9, 12, 14, 16, 19, 21, 24, 26, 28, 31];
let paneN = 0, lastPane = 0;
export const sfx = {
  pick() { if (!AC) return; const t = T(); bell(t, hz(24), 0.1, 0.08, sfxBus, 0.1); },
  swap() { if (!AC) return; const t = T(); noise(t, 'bandpass', 1800, 1.4, 1.3, 0.004, 0.07, sfxBus, 0, 3200); osc(t, 'triangle', 600, 900, 0.07, 0.9, 0.003, 0.07, sfxBus); },
  nope() { if (!AC) return; const t = T(); osc(t, 'square', 190, 150, 0.12, 0.3, 0.003, 0.13, sfxBus, { lp: 900 }); osc(t + 0.09, 'square', 160, 120, 0.1, 0.25, 0.003, 0.12, sfxBus, { lp: 800 }); },
  match(k, n) {
    if (!AC) return; const t = T();
    const s = SCALE[Math.min(SCALE.length - 1, k * 2)];
    noise(t, 'highpass', 5000, 0.8, 0.35 + Math.min(0.3, n * 0.02), 0.002, 0.12, sfxBus, 0.2); // glass tinkle
    bell(t, hz(s + 12), 0.5, 0.45, sfxBus, 0.35);
    bell(t + 0.045, hz(s + 19), 0.32, 0.4, sfxBus, 0.35);
    if (k >= 2) bell(t + 0.09, hz(s + 24), 0.25, 0.5, sfxBus, 0.4);
  },
  made(sp) { if (!AC) return; const t = T(); const r = sp === 'prism' ? [0, 4, 7, 11, 14, 19] : sp === 'nova' ? [0, 7, 12, 19] : [0, 7, 12]; r.forEach((s, i) => bell(t + i * 0.045, hz(s + 19), 0.22, 0.5, sfxBus, 0.5)); osc(t, 'sine', 600, 2400, 0.3, 0.12, 0.01, 0.3, sfxBus, { send: 0.4 }); },
  beam() { if (!AC) return; const t = T(); osc(t, 'sawtooth', 1800, 300, 0.25, 0.6, 0.003, 0.28, sfxBus, { lp: 4000, lp2: 600 }); noise(t, 'bandpass', 3000, 1, 1.3, 0.004, 0.25, sfxBus, 0.25, 600); },
  nova() { if (!AC) return; const t = T(); duck(0.5); osc(t, 'sine', 140, 40, 0.3, 0.6, 0.003, 0.35, sfxBus); noise(t, 'lowpass', 3000, 0.7, 0.6, 0.003, 0.4, sfxBus, 0.3, 300); noise(t + 0.03, 'highpass', 4000, 0.8, 0.5, 0.002, 0.3, sfxBus, 0.3); },
  prism() { if (!AC) return; const t = T(); duck(1); osc(t, 'sine', 300, 2400, 0.6, 0.25, 0.02, 0.7, sfxBus, { vib: true, vibF: 9, vibD: 0.03, send: 0.5 }); [0, 4, 7, 12, 16, 19, 24].forEach((s, i) => bell(t + 0.05 + i * 0.05, hz(s + 12), 0.18, 0.6, sfxBus, 0.5)); },
  all() { if (!AC) return; const t = T(); duck(1.5); noise(t, 'lowpass', 6000, 0.6, 0.6, 0.01, 1.1, sfxBus, 0.5, 200); osc(t, 'sine', 80, 30, 0.8, 0.5, 0.01, 0.9, sfxBus); [0, 7, 12, 19, 24, 31].forEach((s, i) => bell(t + 0.1 + i * 0.06, hz(s + 7), 0.13, 0.8, sfxBus, 0.6)); },
  melt() { if (!AC) return; const t = T(); noise(t, 'highpass', 6000, 1, 1.1, 0.002, 0.08, sfxBus); noise(t + 0.03, 'bandpass', 2500, 4, 0.8, 0.002, 0.06, sfxBus); },
  crumble() { if (!AC) return; const t = T(); for (let i = 0; i < 4; i++) noise(t + i * 0.03, 'lowpass', 900 - i * 120, 0.8, 1.1, 0.002, 0.07, sfxBus); osc(t, 'sine', 120, 60, 0.15, 0.9, 0.003, 0.16, sfxBus); },
  pane(lit) {
    if (!AC) return; const t = T();
    if (t - lastPane > 1.6) paneN = 0; lastPane = t; paneN = Math.min(SCALE.length - 1, paneN + 1);
    if (lit) bell(t, hz(SCALE[paneN] + 24), 0.38, 0.35, sfxBus, 0.45);
    else osc(t, 'sine', hz(SCALE[paneN] + 31), 0, 0, 0.14, 0.002, 0.08, sfxBus, { send: 0.3 });
  },
  shuffle() { if (!AC) return; const t = T(); for (let i = 0; i < 8; i++) bell(t + i * 0.04, hz(SCALE[(i * 3) % 10] + 19), 0.1, 0.2, sfxBus, 0.3); noise(t, 'bandpass', 1500, 0.8, 0.4, 0.05, 0.35, sfxBus, 0.2, 4000); },
  hint() { if (!AC) return; const t = T(); bell(t, hz(28), 0.06, 0.2, sfxBus, 0.4); },
  chisel() { if (!AC) return; const t = T(); osc(t, 'square', 2400, 1400, 0.03, 0.3, 0.001, 0.05, sfxBus, { lp: 6000 }); noise(t, 'highpass', 5000, 1, 0.7, 0.001, 0.1, sfxBus, 0.2); },
  sun() { if (!AC) return; const t = T(); duck(0.8); osc(t, 'sine', 400, 1600, 0.4, 0.2, 0.01, 0.5, sfxBus, { send: 0.5 }); [0, 4, 7, 12].forEach((s, i) => bell(t + i * 0.06, hz(s + 19), 0.18, 0.5, sfxBus, 0.5)); },
  boost() { if (!AC) return; const t = T(); [0, 7, 12].forEach((s, i) => mallet(t + i * 0.05, hz(s + 19), 0.2, 0.2, sfxBus, 0.25)); },
  mult(m) { if (!AC) return; const t = T(); [0, 4, 7, 12].forEach((s, i) => bell(t + i * 0.04, hz(s + 12 + m * 2), 0.14, 0.3, sfxBus, 0.35)); },
  time() { if (!AC) return; const t = T(); bell(t, hz(31), 0.14, 0.3, sfxBus, 0.3); bell(t + 0.07, hz(36), 0.12, 0.3, sfxBus, 0.3); },
  tick(u) { if (!AC) return; const t = T(); osc(t, 'sine', 1200 + u * 600, 0, 0, 0.05 + u * 0.12, 0.001, 0.04, sfxBus); },
  win() { if (!AC) return; const t = T() + 0.05; duck(2.5); [0, 4, 7, 12, 7, 12, 16, 19, 24].forEach((s, i) => bell(t + i * 0.09, hz(s + 12), 0.26, i === 8 ? 1.4 : 0.4, sfxBus, 0.5)); osc(t, 'sine', 200, 1600, 0.8, 0.12, 0.05, 1.2, sfxBus, { send: 0.6 }); },
  radiant() { if (!AC) return; const t = T() + 0.9; [12, 16, 19, 24, 28, 31].forEach((s, i) => bell(t + i * 0.07, hz(s + 12), 0.16, 0.9, sfxBus, 0.6)); },
  lose() { if (!AC) return; const t = T() + 0.05; duck(2); [7, 3, 0, -5].forEach((s, i) => bell(t + i * 0.22, hz(s + 12), 0.22, 0.7, sfxBus, 0.5)); },
  burst() { if (!AC) return; const t = T(); osc(t, 'sawtooth', 2400, 600, 0.15, 0.1, 0.002, 0.16, sfxBus, { lp: 5000 }); },
  best() { if (!AC) return; const t = T(); [0, 4, 7, 12, 16].forEach((s, i) => osc(t + i * 0.09, 'triangle', hz(s + 19), 0, 0, 0.14, 0.004, 0.3, sfxBus, { send: 0.45 })); },
  ui() { if (!AC) return; const t = T(); bell(t, hz(19), 0.14, 0.15, sfxBus, 0.15); },
  no() { if (!AC) return; const t = T(); osc(t, 'square', 200, 150, 0.1, 0.08, 0.003, 0.12, sfxBus, { lp: 1200 }); },
};

// ---------- songs ----------
// level 0: a soft kick, rim clicks and a sparse bass (always)
// level 1: + shaker, full bass, pad   2: + bell arpeggio   3: + the lead tune
let nextT = 0, step = 0, schedTimer = null, song = null, songMode = 'none', levelFn = () => 0, bpm = 100;
const beats = [];
export function getSongMode() { return songMode; }
export function songId() { return song ? song.id : null; }
export function startSong(id, mode, getLevel) {
  if (!AC) return;
  song = SONGS[id] || SONGS.dawn; song.id = id; songMode = mode || 'game'; levelFn = getLevel || (() => 0);
  bpm = song.bpm;
  nextT = AC.currentTime + 0.1; step = 0; beats.length = 0;
  clearInterval(schedTimer); schedTimer = setInterval(schedule, 25); schedule();
  musicBus.gain.cancelScheduledValues(0); musicBus.gain.value = musicVol * (mode === 'menu' ? 0.7 : 1);
}
// change song on the next bar, keeping time
export function switchSong(id) { if (!song || song.id === id || !SONGS[id]) return; pendingSong = id; }
let pendingSong = null;
export function stopSong() { clearInterval(schedTimer); schedTimer = null; songMode = 'none'; }
export function fadeSong(sec) { if (!musicBus) return; musicBus.gain.setTargetAtTime(0.0001, AC.currentTime, sec / 3); setTimeout(stopSong, sec * 1000); }
export function duck(sec) { if (!musicLP) return; const t = AC.currentTime; musicLP.frequency.cancelScheduledValues(t); musicLP.frequency.setTargetAtTime(700, t, 0.03); musicLP.frequency.setTargetAtTime(9000, t + sec, 0.3); }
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
  while (nextT < ahead) {
    if (pendingSong && step % 16 === 0) { song = SONGS[pendingSong]; song.id = pendingSong; bpm = song.bpm; pendingSong = null; step = 0; }
    playStep(step, nextT); nextT += 60 / bpm / 4; step++;
  }
}
function playStep(s, t) {
  if (songMode === 'none') return;
  const st = s % 16, bar = Math.floor(s / 16) % 4, menu = songMode === 'menu';
  if (st % 4 === 0) { beats.push(t); if (beats.length > 8) beats.shift(); }
  const L = menu ? 1 : levelFn();
  const S = song, key = S.key, root = key + S.roots[bar], sp = 60 / bpm / 4;
  // soft kick
  if (st === 0 || st === 8 || (S.perc === 'drums' && (st === 6 || (L >= 2 && st === 14)))) osc(t, 'sine', 120, 45, 0.12, S.perc === 'drums' ? 0.5 : 0.38, 0.003, 0.24, musicBus);
  // clapsticks
  if (S.perc !== 'hush' && (st === 4 || st === 12 || (L >= 3 && (st === 7 || st === 15)))) sticks(t, 0.22, musicBus);
  if (S.perc === 'hush' && (st === 4 || st === 12)) noise(t, 'highpass', 5000, 0.7, 0.06, 0.01, 0.08, musicBus, 0.2);
  // shaker
  if (L >= 1 && st % 2 === 0) noise(t, 'highpass', S.perc === 'drums' ? 6000 : 8000, 0.8, st % 4 === 2 ? 0.08 : 0.035, 0.004, 0.04, musicBus);
  // toms when the song drives
  if (S.perc === 'drums' && L >= 1 && (st === 3 || st === 10 || st === 11)) { osc(t, 'sine', 150, 90, 0.15, 0.25, 0.003, 0.2, musicBus); noise(t, 'lowpass', 600, 0.8, 0.12, 0.002, 0.08, musicBus); }
  // bass
  const b = S.bass[st];
  if (b && (L >= 1 || st === 0 || st === 8 || menu)) {
    const f = hz(root - 24 + b[0]);
    osc(t, 'triangle', f, 0, 0, 0.32, 0.004, b[1] * sp * 0.9, musicBus, { lp: 900, q: 2 });
    osc(t, 'sine', f / 2, 0, 0, 0.18, 0.004, b[1] * sp * 0.9, musicBus);
  }
  // pad
  if ((L >= 1 || menu) && st === 0) S.chords[bar].forEach((n) => { osc(t, 'triangle', hz(key + n), 0, 0, 0.03, 0.4, sp * 15, musicBus, { lp: 1400, send: 0.4, det: -6 }); osc(t, 'triangle', hz(key + n), 0, 0, 0.03, 0.4, sp * 15, musicBus, { lp: 1400, send: 0.4, det: 6 }); });
  // bell arpeggio
  if (L >= 2 && st % 2 === 0) {
    const ch = S.chords[bar], idx = S.arp[st / 2];
    const f = hz(key + ch[idx % 3] + (idx >= 3 ? 12 : 0) + 12);
    if (S.voice === 'bell') { osc(t, 'sine', f * 2, 0, 0, 0.06, 0.001, 0.45, musicBus, { send: 0.45 }); osc(t, 'sine', f * 5.4, 0, 0, 0.015, 0.001, 0.15, musicBus, { send: 0.3 }); }
    else mallet(t, f, 0.11, 0.2, musicBus, 0.25);
  }
  // lead: a glass-harmonica tune
  if (L >= 3 || menu) {
    const ln = parseMelody(S)[s % 64];
    if (ln) {
      const f = hz(key + ln[0]), d = ln[1] * sp * 0.95, v = menu ? 0.06 : 0.1;
      osc(t, 'sine', f * 2, 0, 0, v, 0.05, d, musicBus, { vib: ln[1] >= 4, vibF: 4.5, vibD: 0.008, send: 0.55 });
      osc(t, 'sine', f * 4, 0, 0, v * 0.18, 0.05, d * 0.6, musicBus, { send: 0.5 });
    }
  }
}
