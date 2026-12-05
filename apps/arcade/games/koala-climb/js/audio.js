// Everything you hear, synthesised with Web Audio: effects and a song per
// band of the tree (songs.js). The music adds layers as your munch streak
// grows (the level callback) and ducks under slips and big moments.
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

// a wooden mallet: a sine with a quick bright overtone
function mallet(t, f, v, d, bus, send) {
  osc(t, 'sine', f, 0, 0, v, 0.002, d, bus, { send });
  osc(t, 'sine', f * 3.98, 0, 0, v * 0.22, 0.001, d * 0.25, bus);
}
function sticks(t, v, bus) { noise(t, 'bandpass', 2600, 6, v, 0.001, 0.05, bus, 0.08); osc(t, 'square', 1800, 1500, 0.02, v * 0.18, 0.001, 0.025, bus, { lp: 5000 }); }

// ---------- effects ----------
let leafN = 0, lastLeaf = 0;
export const sfx = {
  swap(side) { if (!AC) return; const t = T(); noise(t, 'bandpass', side ? 1500 : 1100, 1.2, 1.4, 0.004, 0.08, sfxBus, 0, side ? 2600 : 2000); osc(t, 'triangle', side ? 520 : 440, side ? 700 : 600, 0.06, 0.85, 0.003, 0.07, sfxBus); },
  leap() { if (!AC) return; const t = T(); osc(t, 'sine', 300, 900, 0.22, 0.95, 0.005, 0.26, sfxBus, { send: 0.2 }); osc(t, 'triangle', 600, 1500, 0.2, 0.25, 0.005, 0.2, sfxBus); noise(t, 'highpass', 3000, 0.7, 0.12, 0.01, 0.15, sfxBus); },
  land() { if (!AC) return; const t = T(); noise(t, 'lowpass', 900, 0.8, 0.25, 0.002, 0.08, sfxBus); osc(t, 'sine', 160, 80, 0.08, 0.25, 0.002, 0.09, sfxBus); },
  noSpring() { if (!AC) return; const t = T(); osc(t, 'square', 220, 160, 0.1, 0.07, 0.003, 0.12, sfxBus, { lp: 1200 }); },
  leaf(mult) {
    if (!AC) return; const t = T();
    if (t - lastLeaf > 2.5) leafN = 0; lastLeaf = t; leafN = Math.min(14, leafN + 1);
    const n = [0, 2, 4, 7, 9, 12, 14, 16, 19, 21, 24, 26, 28, 31][leafN - 1];
    noise(t, 'bandpass', 4000, 3, 0.3, 0.002, 0.05, sfxBus);
    mallet(t + 0.01, hz(n + 12 + (mult > 1 ? 5 : 0)), 0.75, 0.22, sfxBus, 0.25);
  },
  mult(m) { if (!AC) return; const t = T(); [0, 4, 7, 12].forEach((s, i) => mallet(t + i * 0.05, hz(s + 12 + m * 2), 0.22, 0.25, sfxBus, 0.3)); },
  streakEnd() { if (!AC) return; const t = T(); [7, 4, 0].forEach((s, i) => mallet(t + i * 0.07, hz(s + 12), 0.15, 0.2, sfxBus, 0.2)); },
  spring() { if (!AC) return; const t = T(); osc(t, 'sine', 400, 1600, 0.3, 0.18, 0.005, 0.32, sfxBus, { vib: true, vibF: 18, vibD: 0.05, send: 0.3 }); [0, 7, 12].forEach((s, i) => mallet(t + 0.18 + i * 0.06, hz(s + 19), 0.2, 0.3, sfxBus, 0.3)); },
  blossom() { if (!AC) return; const t = T(); [0, 4, 7, 11, 14].forEach((s, i) => osc(t + i * 0.04, 'sine', hz(s + 24), 0, 0, 0.1, 0.002, 0.4, sfxBus, { send: 0.5 })); },
  whoosh(near) { if (!AC) return; const t = T(); noise(t, 'bandpass', 700, 1, near ? 0.5 : 0.2, 0.03, 0.18, sfxBus, 0.1, 2500); if (near) mallet(t + 0.05, hz(31), 0.12, 0.2, sfxBus, 0.3); },
  hop() { if (!AC) return; const t = T(); [0, 5, 9].forEach((s, i) => mallet(t + i * 0.04, hz(s + 19), 0.2, 0.18, sfxBus, 0.25)); },
  sneak() { if (!AC) return; const t = T(); [12, 7, 12, 19].forEach((s, i) => osc(t + i * 0.06, 'triangle', hz(s + 7), 0, 0, 0.09, 0.003, 0.08, sfxBus)); },
  slip(cause) {
    if (!AC) return; const t = T(); duck(1.2);
    noise(t, 'lowpass', 2400, 0.7, 0.6, 0.002, 0.35, sfxBus, 0.25, 300);
    osc(t, 'sine', 210, 55, 0.35, 0.55, 0.002, 0.35, sfxBus);
    osc(t + 0.05, 'triangle', 700, 180, 0.45, 0.22, 0.004, 0.45, sfxBus, { vib: true, vibF: 11, vibD: 0.04 });
    if (cause === 'magpie') osc(t, 'sawtooth', 1400, 900, 0.12, 0.12, 0.002, 0.14, sfxBus, { lp: 3000 });
    if (cause === 'hollow') osc(t, 'square', 300, 500, 0.1, 0.1, 0.003, 0.18, sfxBus, { lp: 1400 });
  },
  nutShake() { if (!AC) return; const t = T(); for (let i = 0; i < 5; i++) { noise(t + i * 0.08, 'bandpass', 2200, 3, 0.9, 0.002, 0.05, sfxBus); osc(t + i * 0.08, 'square', 900, 700, 0.03, 0.06, 0.001, 0.03, sfxBus, { lp: 3000 }); } },
  nutFall() { if (!AC) return; const t = T(); osc(t, 'sine', 1400, 400, 0.6, 0.08, 0.02, 0.6, sfxBus); },
  nutThunk() { if (!AC) return; const t = T(); osc(t, 'sine', 300, 120, 0.08, 0.25, 0.002, 0.1, sfxBus); noise(t, 'bandpass', 900, 2, 0.15, 0.002, 0.06, sfxBus); },
  possum() { if (!AC) return; const t = T(); osc(t, 'sawtooth', 300, 200, 0.2, 0.08, 0.01, 0.2, sfxBus, { lp: 900, vib: true, vibF: 30, vibD: 0.08 }); },
  magpieWarn() {
    if (!AC) return; const t = T();
    // a warbling call: two rising chirps and a gargle
    [0, 0.16].forEach((d) => osc(t + d, 'sine', 900, 1700, 0.12, 0.3, 0.005, 0.12, sfxBus, { send: 0.3 }));
    osc(t + 0.34, 'triangle', 1300, 800, 0.3, 0.12, 0.01, 0.3, sfxBus, { vib: true, vibF: 26, vibD: 0.06, send: 0.3 });
  },
  swoop() { if (!AC) return; const t = T(); noise(t, 'bandpass', 500, 1.2, 0.3, 0.05, 0.3, sfxBus, 0.1, 3000); },
  gustWarn() { if (!AC) return; const t = T(); noise(t, 'bandpass', 300, 0.8, 0.5, 0.6, 0.6, sfxBus, 0.3, 1200); },
  gust(pushed) { if (!AC) return; const t = T(); noise(t, 'bandpass', 900, 0.7, pushed ? 1.1 : 0.6, 0.03, 0.5, sfxBus, 0.3, 300); },
  critter() { if (!AC) return; const t = T(); duck(1.2); [0, 4, 7, 12, 16, 19, 24].forEach((s, i) => mallet(t + i * 0.07, hz(s + 12), 0.24, 0.45, sfxBus, 0.45)); },
  band() { if (!AC) return; const t = T() + 0.05; duck(1.6); [0, 4, 7, 12, 7, 12, 16, 19].forEach((s, i) => mallet(t + i * 0.1, hz(s + 7), 0.28, i === 7 ? 0.9 : 0.25, sfxBus, 0.4)); },
  mile() { if (!AC) return; const t = T(); [0, 7, 12].forEach((s, i) => mallet(t + i * 0.08, hz(s + 12), 0.22, 0.3, sfxBus, 0.35)); },
  best() { if (!AC) return; const t = T(); [0, 4, 7, 12, 16].forEach((s, i) => osc(t + i * 0.09, 'triangle', hz(s + 19), 0, 0, 0.14, 0.004, 0.3, sfxBus, { send: 0.45 })); },
  fall() { if (!AC) return; const t = T() + 0.1; duck(2); osc(t, 'sine', 900, 120, 1.1, 0.25, 0.01, 1.1, sfxBus, { vib: true, vibF: 7, vibD: 0.03 }); [7, 5, 3, 0, -5].forEach((s, i) => mallet(t + 0.6 + i * 0.2, hz(s + 12), 0.2, 0.4, sfxBus, 0.4)); },
  buy() { if (!AC) return; const t = T(); [0, 4, 7, 12, 16, 19].forEach((s, i) => mallet(t + i * 0.05, hz(s + 12), 0.2, 0.3, sfxBus, 0.3)); },
  thunder() { if (!AC) return; const t = T() + 0.25; noise(t, 'lowpass', 400, 0.7, 0.6, 0.05, 1.6, sfxBus, 0.4, 80); osc(t, 'sine', 60, 35, 1.2, 0.3, 0.05, 1.2, sfxBus); },
  ui() { if (!AC) return; const t = T(); mallet(t, hz(19), 0.18, 0.12, sfxBus, 0.1); },
  no() { if (!AC) return; const t = T(); osc(t, 'square', 200, 150, 0.1, 0.08, 0.003, 0.12, sfxBus, { lp: 1200 }); },
};

// ---------- songs ----------
// level 0: clapsticks, a soft kick and a sparse bass (always)
// level 1: + shaker, full bass, pad        2 (munch x2): + marimba arpeggio
// level 3 (munch x3): + the lead tune and extra sticks
let nextT = 0, step = 0, schedTimer = null, song = null, songMode = 'none', levelFn = () => 0, bpm = 100;
const beats = [];
export function getSongMode() { return songMode; }
export function songId() { return song ? song.id : null; }
export function startSong(id, mode, getLevel) {
  if (!AC) return;
  song = SONGS[id] || SONGS.gully; song.id = id; songMode = mode || 'game'; levelFn = getLevel || (() => 0);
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
  // war-drum toms in the storm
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
  // marimba arpeggio
  if (L >= 2 && st % 2 === 0) {
    const ch = S.chords[bar], idx = S.arp[st / 2];
    const f = hz(key + ch[idx % 3] + (idx >= 3 ? 12 : 0) + 12);
    if (S.voice === 'bell') { osc(t, 'sine', f * 2, 0, 0, 0.06, 0.001, 0.45, musicBus, { send: 0.45 }); osc(t, 'sine', f * 5.4, 0, 0, 0.015, 0.001, 0.15, musicBus, { send: 0.3 }); }
    else mallet(t, f, 0.11, 0.2, musicBus, 0.25);
  }
  // lead: a breathy flute
  if (L >= 3 || menu) {
    const ln = parseMelody(S)[s % 64];
    if (ln) {
      const f = hz(key + ln[0]), d = ln[1] * sp * 0.95, v = menu ? 0.06 : 0.1;
      osc(t, 'sine', f * 2, 0, 0, v, 0.03, d, musicBus, { vib: ln[1] >= 4, vibF: 5, vibD: 0.01, send: 0.45 });
      osc(t, 'triangle', f * 2, 0, 0, v * 0.25, 0.03, d, musicBus, { lp: 2500 });
      noise(t, 'bandpass', f * 2, 8, v * 0.25, 0.03, Math.min(d, 0.12), musicBus);
    }
  }
}
