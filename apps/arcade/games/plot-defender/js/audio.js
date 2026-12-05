// Everything you hear, synthesised with Web Audio: effects, and a folk song per
// season (songs.js) that adds layers as a wave builds and when you're keeping
// every veg safe (the level callback). Music ducks under big moments.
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
// a plucked string: a bright triangle that darkens fast
function pluck(t, f, v, d, bus, send) {
  osc(t, 'triangle', f, 0, 0, v, 0.002, d, bus, { lp: 3200, lp2: 500, send });
  osc(t, 'sawtooth', f, 0, 0, v * 0.18, 0.002, d * 0.4, bus, { lp: 2400, lp2: 400 });
}
function block(t, v, bus) { osc(t, 'sine', 1250, 900, 0.03, v, 0.001, 0.05, bus); noise(t, 'bandpass', 1800, 8, v * 0.4, 0.001, 0.03, bus); }

// ---------- effects ----------
let popN = 0, lastPop = 0;
export const sfx = {
  ui() { if (!AC) return; const t = T(); pluck(t, hz(19), 0.25, 0.2, sfxBus, 0.1); },
  no() { if (!AC) return; const t = T(); osc(t, 'square', 200, 150, 0.1, 0.08, 0.003, 0.12, sfxBus, { lp: 1200 }); },
  dig() { if (!AC) return; const t = T(); noise(t, 'lowpass', 900, 0.8, 0.5, 0.004, 0.12, sfxBus); noise(t + 0.08, 'lowpass', 700, 0.8, 0.4, 0.004, 0.1, sfxBus); },
  place(kind) {
    if (!AC) return; const t = T();
    noise(t, 'lowpass', 800, 0.8, 0.45, 0.003, 0.1, sfxBus);
    const n = { sprinkler: [0, 7, 12], hedgehog: [0, 4, 7], scarecrow: [0, 5, 9], tomcat: [0, 3, 7], bees: [0, 4, 11] }[kind] || [0, 4, 7];
    n.forEach((s, i) => mallet(t + 0.06 + i * 0.06, hz(s + 12), 0.3, 0.25, sfxBus, 0.3));
  },
  upgrade(lv) { if (!AC) return; const t = T(); [0, 4, 7, 12, 16].slice(0, 3 + lv).forEach((s, i) => mallet(t + i * 0.05, hz(s + 12 + lv * 2), 0.28, 0.3, sfxBus, 0.35)); },
  sell() { if (!AC) return; const t = T(); [12, 7, 4].forEach((s, i) => pluck(t + i * 0.06, hz(s + 7), 0.25, 0.2, sfxBus, 0.2)); noise(t, 'lowpass', 700, 0.8, 0.3, 0.004, 0.12, sfxBus); },
  spray() { if (!AC) return; const t = T(); noise(t, 'highpass', 3000, 0.7, 0.35, 0.02, 0.28, sfxBus, 0.1); noise(t, 'bandpass', 5500, 2, 0.15, 0.01, 0.18, sfxBus); },
  flap() { if (!AC) return; const t = T(); for (let i = 0; i < 3; i++) noise(t + i * 0.06, 'bandpass', 900, 1.2, 0.6, 0.004, 0.06, sfxBus); },
  nibble() { if (!AC) return; const t = T(); noise(t, 'bandpass', 2800, 5, 0.3, 0.001, 0.04, sfxBus); osc(t, 'square', 700, 500, 0.03, 0.05, 0.001, 0.03, sfxBus, { lp: 2500 }); },
  pounce() { if (!AC) return; const t = T(); osc(t, 'sawtooth', 500, 900, 0.12, 0.08, 0.01, 0.14, sfxBus, { lp: 2000, vib: true, vibF: 20, vibD: 0.06 }); noise(t + 0.15, 'lowpass', 1200, 0.8, 0.5, 0.002, 0.09, sfxBus); },
  sting() { if (!AC) return; const t = T(); osc(t, 'sawtooth', 600 + Math.random() * 200, 0, 0, 0.2, 0.005, 0.07, sfxBus, { lp: 2400, vib: true, vibF: 40, vibD: 0.05 }); },
  hit() { if (!AC) return; const t = T(); noise(t, 'bandpass', 1400, 2, 0.4, 0.001, 0.04, sfxBus); },
  pop(type) {
    if (!AC) return; const t = T();
    if (t - lastPop > 1.5) popN = 0; lastPop = t; popN = Math.min(10, popN + 1);
    const base = { rabbit: 7, pigeon: 12, slug: 0, mouse: 16, mole: 2, badger: -5 }[type] || 7;
    noise(t, 'bandpass', 2000, 1.5, 0.6, 0.002, 0.08, sfxBus);
    osc(t, 'sine', hz(base + 12 + popN), hz(base + 24 + popN), 0.08, 0.95, 0.003, 0.14, sfxBus, { send: 0.15 });
    if (type === 'pigeon') for (let i = 0; i < 4; i++) noise(t + 0.04 + i * 0.05, 'bandpass', 1100, 1.5, 0.25, 0.003, 0.05, sfxBus);
  },
  munch() { if (!AC) return; const t = T(); for (let i = 0; i < 3; i++) noise(t + i * 0.09, 'bandpass', 2400, 3, 0.5, 0.002, 0.05, sfxBus); },
  grab() { if (!AC) return; const t = T(); osc(t, 'square', 600, 300, 0.18, 0.8, 0.004, 0.2, sfxBus, { lp: 1600 }); noise(t, 'bandpass', 1500, 2, 1.4, 0.002, 0.1, sfxBus); },
  saved() { if (!AC) return; const t = T(); [0, 4, 7, 12, 16].forEach((s, i) => mallet(t + i * 0.045, hz(s + 19), 0.32, 0.3, sfxBus, 0.4)); },
  lost() { if (!AC) return; const t = T(); duck(0.6); [5, 3, 0].forEach((s, i) => osc(t + i * 0.1, 'triangle', hz(s + 7), 0, 0, 0.3, 0.005, 0.16, sfxBus, { lp: 1800 })); },
  coo() { if (!AC) return; const t = T(); osc(t, 'sine', 420, 360, 0.25, 0.12, 0.03, 0.26, sfxBus, { vib: true, vibF: 9, vibD: 0.04, send: 0.2 }); osc(t + 0.32, 'sine', 400, 330, 0.35, 0.1, 0.03, 0.34, sfxBus, { vib: true, vibF: 9, vibD: 0.04, send: 0.2 }); },
  molehill() { if (!AC) return; const t = T(); noise(t, 'lowpass', 400, 0.8, 0.35, 0.01, 0.18, sfxBus); },
  squeak() { if (!AC) return; const t = T(); osc(t, 'sine', 2200, 2900, 0.06, 0.08, 0.003, 0.07, sfxBus); },
  badger() { if (!AC) return; const t = T(); duck(2); osc(t, 'sawtooth', 110, 70, 0.8, 0.22, 0.05, 0.9, sfxBus, { lp: 600, vib: true, vibF: 6, vibD: 0.05 }); noise(t, 'lowpass', 300, 0.8, 0.5, 0.05, 0.8, sfxBus, 0.3); },
  wave(boss) { if (!AC) return; const t = T(); duck(1); [0, 7, 12].forEach((s, i) => { block(t + i * 0.12, 0.22, sfxBus); pluck(t + i * 0.12, hz(s + (boss ? 0 : 7)), 0.24, 0.3, sfxBus, 0.3); }); },
  cleared() { if (!AC) return; const t = T(); duck(1.4); [0, 4, 7, 12, 7, 12, 16].forEach((s, i) => mallet(t + i * 0.08, hz(s + 12), 0.28, i === 6 ? 0.8 : 0.25, sfxBus, 0.4)); },
  early() { if (!AC) return; const t = T(); [0, 7, 12, 19].forEach((s, i) => mallet(t + i * 0.04, hz(s + 14), 0.22, 0.2, sfxBus, 0.3)); },
  regrow() { if (!AC) return; const t = T(); [0, 4, 7, 11, 14].forEach((s, i) => osc(t + i * 0.05, 'sine', hz(s + 24), 0, 0, 0.1, 0.002, 0.4, sfxBus, { send: 0.5 })); },
  win() { if (!AC) return; const t = T() + 0.1; duck(3); [0, 4, 7, 12, 16, 19, 24].forEach((s, i) => mallet(t + i * 0.09, hz(s + 12), 0.3, 0.5, sfxBus, 0.5)); [0, 4, 7].forEach((s) => osc(t + 0.7, 'triangle', hz(s + 12), 0, 0, 0.08, 0.05, 1.2, sfxBus, { send: 0.5 })); },
  stripped() { if (!AC) return; const t = T() + 0.1; duck(2.5); [7, 5, 3, 0, -5].forEach((s, i) => osc(t + i * 0.2, 'triangle', hz(s + 12), 0, 0, 0.2, 0.01, 0.4, sfxBus, { lp: 1600, send: 0.3 })); },
};

// ---------- songs ----------
// level 0 (between waves): pad, a sparse bass and plucks on the beat
// level 1 (a wave is on): + kick, shaker, woodblock, full bass
// level 2 (busy: lots of pests, or Old Brock): + pluck arpeggio
// level 3 (every veg safe this wave, and knocking them out): + the whistle tune
let nextT = 0, step = 0, schedTimer = null, song = null, songMode = 'none', levelFn = () => 0, bpm = 100, pendingSong = null;
const beats = [];
export function getSongMode() { return songMode; }
export function songId() { return song ? song.id : null; }
export function startSong(id, mode, getLevel) {
  if (!AC) return;
  song = SONGS[id] || SONGS.spring; song.id = id; songMode = mode || 'game'; levelFn = getLevel || (() => 0);
  bpm = song.bpm; pendingSong = null;
  nextT = AC.currentTime + 0.1; step = 0; beats.length = 0;
  clearInterval(schedTimer); schedTimer = setInterval(schedule, 25); schedule();
  musicBus.gain.cancelScheduledValues(0); musicBus.gain.value = musicVol * (mode === 'menu' ? 0.7 : 1);
}
export function switchSong(id) { if (!song || song.id === id || !SONGS[id]) return; pendingSong = id; }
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
  // kick and woodblock
  if (L >= 1 && (st === 0 || st === 8 || (S.perc === 'jig' && st === 10))) osc(t, 'sine', 115, 45, 0.12, 0.42, 0.003, 0.22, musicBus);
  if (L >= 1 && (st === 4 || st === 12)) block(t, 0.16, musicBus);
  if (L >= 1 && S.perc === 'jig' && (st === 6 || st === 14)) block(t, 0.08, musicBus);
  // shaker
  if (L >= 1 && st % 2 === 0) noise(t, 'highpass', 7000, 0.8, st % 4 === 2 ? 0.07 : 0.03, 0.004, 0.04, musicBus);
  if (S.perc === 'rain' && st % 4 === 3) noise(t, 'highpass', 9000, 0.7, 0.03, 0.01, 0.12, musicBus, 0.3);
  // bass
  const b = S.bass[st];
  if (b && (L >= 1 || st === 0 || st === 8 || menu)) {
    const f = hz(root - 24 + b[0]);
    osc(t, 'triangle', f, 0, 0, 0.3, 0.004, b[1] * sp * 0.9, musicBus, { lp: 800, q: 2 });
    osc(t, 'sine', f / 2, 0, 0, 0.16, 0.004, b[1] * sp * 0.9, musicBus);
  }
  // pad: a soft reed organ
  if (st === 0) S.chords[bar].forEach((n) => { osc(t, 'sawtooth', hz(key + n), 0, 0, 0.012, 0.3, sp * 15, musicBus, { lp: 900, send: 0.35, det: -5 }); osc(t, 'triangle', hz(key + n), 0, 0, 0.03, 0.3, sp * 15, musicBus, { lp: 1400, send: 0.35, det: 5 }); });
  // strum on the beats
  if (st % 4 === 0 || (L >= 1 && st % 4 === 2 && S.perc === 'jig')) S.chords[bar].forEach((n, i) => pluck(t + i * 0.012, hz(key + n + 12), st % 4 ? 0.05 : 0.08, 0.3, musicBus, 0.2));
  // pluck arpeggio
  if (L >= 2 && st % 2 === 0) {
    const ch = S.chords[bar], idx = S.arp[st / 2];
    pluck(t, hz(key + ch[idx % 3] + (idx >= 3 ? 12 : 0) + 12), 0.1, 0.22, musicBus, 0.25);
  }
  // lead: a tin whistle
  if (L >= 3 || menu) {
    const ln = parseMelody(S)[s % 64];
    if (ln) {
      const f = hz(key + ln[0]), d = ln[1] * sp * 0.95, v = menu ? 0.05 : 0.08;
      osc(t, 'sine', f * 2, 0, 0, v, 0.02, d, musicBus, { vib: ln[1] >= 4, vibF: 6, vibD: 0.012, send: 0.4 });
      osc(t, 'triangle', f * 4, 0, 0, v * 0.12, 0.02, d, musicBus, { lp: 4000 });
      noise(t, 'bandpass', f * 2, 10, v * 0.3, 0.02, Math.min(d, 0.08), musicBus);
    }
  }
}
