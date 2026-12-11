// Everything you hear, synthesised with Web Audio: charges set down and
// fizzing, blasts, stones, boulders rolling, critters popping, gear and ore,
// the crew's cheers, the bosses, the lift's bell; and a miners' work song in
// 4/4 that adds a layer as you get going (critters, gear), with a key and a
// tempo per seam and its own darker song for the bosses.
export let AC = null;
const SFX_BOOST = 3.2, MUSIC_TRIM = 0.85; // effects sit above the music (peaks measured offline)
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
  musicBus = AC.createGain(); musicBus.gain.value = musicVol * MUSIC_TRIM; musicBus.connect(musicLP);
  sfxBus = AC.createGain(); sfxBus.gain.value = sfxVol * SFX_BOOST; sfxBus.connect(outGain);
  noiseBuf = AC.createBuffer(1, AC.sampleRate * 2, AC.sampleRate);
  const nd = noiseBuf.getChannelData(0);
  for (let i = 0; i < nd.length; i++) nd[i] = Math.random() * 2 - 1;
  // a mine gallery: a longer, darker tail
  const ir = AC.createBuffer(2, Math.floor(AC.sampleRate * 1.8), AC.sampleRate);
  for (let c = 0; c < 2; c++) { const d = ir.getChannelData(c); for (let i = 0; i < d.length; i++) d[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / d.length, 3); }
  const verb = AC.createConvolver(); verb.buffer = ir;
  verbIn = AC.createGain(); verbIn.gain.value = 0.3; verbIn.connect(verb); verb.connect(outGain);
  if (!ctx) { const s = AC.createBufferSource(); s.buffer = AC.createBuffer(1, 1, 22050); s.connect(AC.destination); s.start(0); } // older iOS unlock
  return AC;
}
export function suspend() { suspendedByGame = true; if (AC && AC.suspend) AC.suspend(); }
export function resume() { suspendedByGame = false; if (AC && AC.resume) AC.resume(); }
export function setMuted(m) { muted = m; if (outGain) outGain.gain.value = m ? 0 : 0.9; }
export function setVolumes(m, s) {
  musicVol = m; sfxVol = s;
  if (musicBus) { musicBus.gain.cancelScheduledValues(0); musicBus.gain.value = m * MUSIC_TRIM; sfxBus.gain.value = s * SFX_BOOST; }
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
  if (opts.lp) { const fl = AC.createBiquadFilter(); fl.type = opts.bp ? 'bandpass' : 'lowpass'; fl.frequency.setValueAtTime(opts.lp, t); if (opts.lp2) fl.frequency.exponentialRampToValueAtTime(opts.lp2, t + a + d); fl.Q.value = opts.q || 1; o.connect(fl); node = fl; }
  if (opts.vib) { const l = AC.createOscillator(), lg = AC.createGain(); l.frequency.value = opts.vibF || 5.5; lg.gain.value = f * (opts.vibD || 0.012); l.connect(lg); lg.connect(o.frequency); l.start(t + 0.05); l.stop(t + a + d + 0.05); }
  node.connect(g); g.connect(bus); env(g, t, v, a, d); sendVerb(g, opts.send);
  o.start(t); o.stop(t + a + d + 0.05);
}
function noise(t, type, freq, q, v, a, d, bus, send, freq2) {
  const s = AC.createBufferSource(); s.buffer = noiseBuf;
  const f = AC.createBiquadFilter(); f.type = type; f.frequency.setValueAtTime(freq, t); f.Q.value = q;
  if (freq2) f.frequency.exponentialRampToValueAtTime(freq2, t + a + d);
  const g = AC.createGain(); s.connect(f); f.connect(g); g.connect(bus); env(g, t, v, a, d); sendVerb(g, send);
  s.start(t, Math.random() * 1.2); s.stop(t + a + d + 0.05);
}
const hz = (semi) => 261.63 * Math.pow(2, semi / 12); // semitones from C4
const T = () => AC.currentTime;
function bell(t, f, v, d, bus, send) { osc(t, 'sine', f, 0, 0, v, 0.002, d, bus, { send }); osc(t, 'sine', f * 2.01, 0, 0, v * 0.3, 0.001, d * 0.4, bus); }
const PENTA = [0, 2, 4, 7, 9, 12, 14, 16, 19, 21, 24, 26, 28, 31];
// grit: a scatter of tiny stone ticks after a blast or a fall
function grit(t, n, v, spread) { for (let i = 0; i < n; i++) noise(t + Math.random() * spread, 'bandpass', 1800 + Math.random() * 2500, 2, v * (0.5 + Math.random() * 0.5), 0.001, 0.02 + Math.random() * 0.03, sfxBus); }
// a boom: a falling sine thump and dull noise (no noise into the reverb: its onset spikes)
function boom(t, v, big) { osc(t, 'sine', big ? 120 : 165, 36, 0.32, v, 0.002, big ? 0.55 : 0.4, sfxBus, { send: 0.2 }); osc(t, 'triangle', 80, 30, 0.25, v * 0.5, 0.002, 0.3, sfxBus); noise(t, 'lowpass', 1100, 0.7, v * 0.7, 0.003, big ? 0.5 : 0.38, sfxBus, 0, 160); }

const throttle = {};
const once = (k, gap) => { const t = AC.currentTime; if (throttle[k] && t - throttle[k] < gap) return false; throttle[k] = t; return true; };

// ---------- effects ----------
export const sfx = {
  // a charge set down: a wooden clunk and the cord catching
  place(held) {
    if (!AC) return; const t = T();
    osc(t, 'sine', 240, 110, 0.06, 0.45, 0.002, 0.1, sfxBus); noise(t, 'bandpass', 900, 3, 0.2, 0.002, 0.05, sfxBus);
    if (held) [12, 19].forEach((s, i) => bell(t + 0.04 + i * 0.05, hz(s + 12), 0.06, 0.12, sfxBus, 0.1));
    else noise(t + 0.03, 'highpass', 4000, 1, 0.12, 0.02, 0.25, sfxBus, 0, 8000);
  },
  fizz(urgent) { if (!AC || !once('fizz', 0.12)) return; const t = T(); noise(t, 'highpass', 5000 + urgent * 2000, 1, 0.05 + urgent * 0.06, 0.004, 0.05, sfxBus); },
  blast(range, n) {
    if (!AC || !once('blast', 0.05)) return; const t = T(); duck(0.35);
    boom(t, Math.min(0.6, 0.38 + range * 0.04 + n * 0.01), range >= 4);
    grit(t + 0.1, 6 + range * 2, 0.05, 0.45);
  },
  rubble() { if (!AC || !once('rubble', 0.04)) return; const t = T(); noise(t, 'bandpass', 700, 1.2, 0.3, 0.003, 0.14, sfxBus, 0, 300); osc(t, 'sine', 180, 70, 0.1, 0.25, 0.002, 0.12, sfxBus); grit(t + 0.05, 5, 0.05, 0.2); },
  roll() { if (!AC) return; const t = T(); for (let i = 0; i < 6; i++) noise(t + i * 0.07, 'lowpass', 260, 1, 0.3 - i * 0.03, 0.02, 0.09, sfxBus); osc(t, 'sine', 60, 48, 0.4, 0.3, 0.02, 0.4, sfxBus); },
  thud() { if (!AC || !once('thud', 0.06)) return; const t = T(); osc(t, 'sine', 120, 45, 0.12, 0.5, 0.002, 0.2, sfxBus); noise(t, 'lowpass', 500, 1, 0.25, 0.002, 0.12, sfxBus); },
  shove() { if (!AC) return; const t = T(); noise(t, 'bandpass', 1500, 1.5, 0.2, 0.01, 0.16, sfxBus, 0, 600); osc(t, 'triangle', 300, 200, 0.1, 0.15, 0.003, 0.1, sfxBus); },
  // critters: each pops its own way
  kill(k, mult) {
    if (!AC) return; const t = T();
    if (k === 'g') { osc(t, 'sine', 520, 140, 0.16, 0.4, 0.002, 0.18, sfxBus); noise(t, 'lowpass', 1200, 2, 0.15, 0.002, 0.08, sfxBus); }
    else if (k === 's') { noise(t, 'bandpass', 3000, 4, 0.3, 0.001, 0.05, sfxBus); osc(t, 'square', 700, 220, 0.12, 0.12, 0.002, 0.12, sfxBus, { lp: 2500 }); }
    else if (k === 'b') { osc(t, 'triangle', 900, 300, 0.2, 0.25, 0.002, 0.2, sfxBus); [0, 1, 2].forEach((i) => osc(t + i * 0.04, 'square', 1400 - i * 200, 0, 0, 0.05, 0.001, 0.03, sfxBus, { lp: 3000 })); }
    else if (k === 'm') { [24, 28, 31].forEach((s, i) => bell(t + i * 0.04, hz(s), 0.12, 0.3, sfxBus, 0.5)); }
    else if (k === 'f') { noise(t, 'highpass', 2500, 1, 0.25, 0.005, 0.3, sfxBus, 0, 8000); osc(t, 'sawtooth', 400, 90, 0.25, 0.12, 0.003, 0.25, sfxBus, { lp: 1600 }); }
    if (mult > 1) [0, 4, 7, 12].slice(0, Math.min(4, mult + 1)).forEach((s, i) => osc(t + 0.08 + i * 0.05, 'triangle', hz(s + 12 + mult * 2), 0, 0, 0.12, 0.003, 0.14, sfxBus, { send: 0.3 }));
  },
  crush() { if (!AC) return; const t = T(); osc(t, 'sine', 200, 40, 0.18, 0.6, 0.002, 0.25, sfxBus); noise(t, 'lowpass', 700, 1, 0.35, 0.002, 0.18, sfxBus); [0, 7, 12].forEach((s, i) => osc(t + 0.12 + i * 0.06, 'square', hz(s + 7), 0, 0, 0.07, 0.003, 0.14, sfxBus, { lp: 2400, send: 0.3 })); },
  gear(kind) {
    if (!AC) return; const t = T();
    const ch = { charge: [0, 4, 7, 12], range: [0, 7, 12, 19], boots: [0, 4, 7, 11, 14], shove: [0, 5, 9], plunger: [12, 7, 12, 19], hat: [0, 4, 7, 12, 16] }[kind] || [0, 4, 7];
    ch.forEach((s, i) => osc(t + i * 0.055, 'triangle', hz(s + 12), 0, 0, 0.2, 0.003, 0.22, sfxBus, { send: 0.35 }));
  },
  ore(v) { if (!AC || !once('ore', 0.03)) return; const t = T(); bell(t, hz(v >= 100 ? 31 : v >= 50 ? 28 : 24), 0.14, 0.25, sfxBus, 0.3); bell(t + 0.05, hz(v >= 100 ? 36 : 31), 0.08, 0.2, sfxBus, 0.3); },
  burn() { if (!AC) return; const t = T(); noise(t, 'highpass', 3000, 1, 0.15, 0.01, 0.3, sfxBus, 0, 9000); osc(t, 'triangle', 600, 200, 0.3, 0.08, 0.004, 0.3, sfxBus); },
  free() { if (!AC) return; const t = T(); [0, 5, 0, 5].forEach((s, i) => osc(t + i * 0.12, 'sine', hz(s + 26), 0, 0, 0.1, 0.01, 0.1, sfxBus, { vib: true, vibF: 9, vibD: 0.02 })); },
  saved() { if (!AC) return; const t = T(); duck(1); [0, 4, 7, 12, 16, 19, 24].forEach((s, i) => osc(t + i * 0.06, 'square', hz(s + 7), 0, 0, 0.08, 0.004, i === 6 ? 0.5 : 0.15, sfxBus, { lp: 3000, send: 0.4 })); },
  hurt(last) { if (!AC) return; const t = T(); duck(1.4); osc(t, 'square', 520, 90, 0.6, 0.14, 0.005, 0.6, sfxBus, { lp: 1800 }); noise(t, 'lowpass', 900, 1, 0.3, 0.003, 0.25, sfxBus); if (last) [3, 0, -4].forEach((s, i) => osc(t + 0.7 + i * 0.22, 'triangle', hz(s), 0, 0, 0.12, 0.004, i === 2 ? 0.7 : 0.2, sfxBus, { send: 0.3 })); },
  hat() { if (!AC) return; const t = T(); [520, 1240, 2010].forEach((f, i) => osc(t, 'sine', f, 0, 0, 0.18 / (i + 1), 0.001, 0.35 - i * 0.07, sfxBus, { send: 0.25 })); },
  respawn() { if (!AC) return; const t = T(); [0, 7, 12].forEach((s, i) => bell(t + i * 0.08, hz(s + 12), 0.1, 0.3, sfxBus, 0.3)); },
  rear() { if (!AC || !once('rear', 0.2)) return; const t = T(); for (let i = 0; i < 5; i++) noise(t + i * 0.06, 'bandpass', 3500, 6, 0.14, 0.002, 0.03, sfxBus); osc(t, 'square', 330, 0, 0, 0.05, 0.005, 0.3, sfxBus, { lp: 1400, vib: true, vibF: 30, vibD: 0.06 }); },
  dash() { if (!AC) return; const t = T(); noise(t, 'bandpass', 600, 1.5, 0.25, 0.02, 0.25, sfxBus, 0, 2400); },
  bonk() { if (!AC) return; const t = T(); osc(t, 'sine', 300, 150, 0.1, 0.3, 0.002, 0.12, sfxBus); },
  spark() { if (!AC) return; const t = T(); noise(t, 'highpass', 3500, 1, 0.16, 0.005, 0.2, sfxBus, 0, 7000); osc(t, 'square', 880, 1320, 0.08, 0.05, 0.003, 0.08, sfxBus, { lp: 3000 }); },
  // bosses
  growl() { if (!AC || !once('growl', 0.3)) return; const t = T(); osc(t, 'sawtooth', 70, 55, 0.6, 0.18, 0.05, 0.6, sfxBus, { lp: 400, vib: true, vibF: 11, vibD: 0.05 }); noise(t, 'lowpass', 200, 1, 0.25, 0.1, 0.6, sfxBus); },
  erupt() { if (!AC) return; const t = T(); duck(0.6); boom(t, 0.55, true); grit(t + 0.05, 14, 0.06, 0.5); },
  bossHit() { if (!AC) return; const t = T(); osc(t, 'square', 300, 120, 0.2, 0.18, 0.002, 0.22, sfxBus, { lp: 2000 }); [0, 3].forEach((s, i) => osc(t + 0.05 + i * 0.06, 'triangle', hz(s + 19), 0, 0, 0.12, 0.003, 0.12, sfxBus)); },
  clank() { if (!AC || !once('clank', 0.15)) return; const t = T(); [620, 1450, 2380].forEach((f, i) => osc(t, 'sine', f, 0, 0, 0.14 / (i + 1), 0.001, 0.3 - i * 0.06, sfxBus, { send: 0.2 })); },
  engine() { if (!AC) return; const t = T(); osc(t, 'sawtooth', 70, 220, 0.9, 0.12, 0.05, 0.9, sfxBus, { lp: 900 }); noise(t, 'bandpass', 300, 2, 0.15, 0.05, 0.8, sfxBus, 0, 1200); },
  crash() { if (!AC) return; const t = T(); duck(0.8); boom(t, 0.55, true); [400, 980, 1630].forEach((f, i) => osc(t, 'sine', f, f * 0.8, 0.4, 0.12 / (i + 1), 0.001, 0.5, sfxBus)); noise(t + 0.1, 'highpass', 2500, 1, 0.12, 0.05, 0.8, sfxBus, 0, 6000); },
  eggs() { if (!AC) return; const t = T(); [19, 23, 26].forEach((s, i) => bell(t + i * 0.1, hz(s + 12), 0.1, 0.25, sfxBus, 0.5)); },
  stomp() { if (!AC) return; const t = T(); duck(0.5); osc(t, 'sine', 90, 30, 0.3, 0.7, 0.002, 0.4, sfxBus); noise(t, 'lowpass', 300, 1, 0.4, 0.003, 0.3, sfxBus); },
  rockWhistle() { if (!AC || !once('whistle', 0.3)) return; const t = T(); osc(t, 'sine', 1800, 500, 1.0, 0.06, 0.05, 1.0, sfxBus); },
  rock() { if (!AC || !once('rock', 0.05)) return; const t = T(); osc(t, 'sine', 140, 50, 0.15, 0.45, 0.002, 0.2, sfxBus); noise(t, 'lowpass', 800, 1, 0.3, 0.002, 0.15, sfxBus); grit(t + 0.04, 5, 0.05, 0.2); },
  bossDie() {
    if (!AC) return; const t = T(); duck(3);
    for (let i = 0; i < 4; i++) boom(t + i * 0.38, 0.22, i % 2);
    [0, 4, 7, 12, 16, 19, 24].forEach((s, i) => osc(t + 1.2 + i * 0.08, 'sawtooth', hz(s), 0, 0, 0.03, 0.004, i === 6 ? 1 : 0.2, sfxBus, { lp: 2600, send: 0.4 }));
  },
  // the lift
  liftOpen() { if (!AC) return; const t = T(); [0, 0.35].forEach((d) => { bell(t + d, hz(28), 0.22, 0.8, sfxBus, 0.4); bell(t + d, hz(35), 0.08, 0.5, sfxBus, 0.3); }); },
  ride(flawless) {
    if (!AC) return; const t = T(); duck(2);
    for (let i = 0; i < 10; i++) noise(t + i * 0.09, 'bandpass', 2400, 5, 0.06, 0.002, 0.04, sfxBus);
    [12, 7, 4, 0].forEach((s, i) => osc(t + 0.2 + i * 0.12, 'triangle', hz(s + 7), 0, 0, 0.12, 0.004, 0.2, sfxBus, { send: 0.3 }));
    if (flawless) [0, 4, 7, 12].forEach((s, i) => bell(t + 0.8 + i * 0.07, hz(s + 24), 0.08, 0.4, sfxBus, 0.5));
  },
  seam() { if (!AC) return; const t = T(); [0, 7, 12, 16, 19].forEach((s, i) => osc(t + i * 0.1, 'triangle', hz(s), 0, 0, 0.12, 0.01, 0.5, sfxBus, { send: 0.5 })); },
  won() { if (!AC) return; const t = T() + 0.3; [0, 4, 7, 12, 16, 19, 24, 28].forEach((s, i) => osc(t + i * 0.09, 'square', hz(s), 0, 0, 0.08, 0.004, i === 7 ? 1.2 : 0.2, sfxBus, { lp: 3200, send: 0.5 })); },
  best() { if (!AC) return; const t = T() + 0.2; [0, 4, 7, 12, 16, 19].forEach((s, i) => osc(t + i * 0.08, 'triangle', hz(s + 14), 0, 0, 0.13, 0.004, 0.3, sfxBus, { send: 0.45 })); },
  ui() { if (!AC) return; const t = T(); bell(t, hz(19), 0.14, 0.12, sfxBus, 0.1); },
  no() { if (!AC) return; const t = T(); osc(t, 'square', 200, 150, 0.1, 0.08, 0.003, 0.12, sfxBus, { lp: 1200 }); },
};

// ---------- the song ----------
// A miners' work song in 4/4, eight steps (eighths) a bar, eight bars, its
// own tune. Layers (`levelFn`, 0-3): 0 a plucked bass, a foot stomp and the
// pick's clink on two and four; 1 + banjo chords rolled on the off-beats;
// 2 + the harmonica tune and a shaker; 3 + the tune an octave up and a
// tambourine. Each seam has its own key, mode and tempo; the bosses share a
// darker, driving song in a minor key.
const MAJ = [0, 2, 4, 5, 7, 9, 11, 12, 14, 16, 17, 19, 21];
const MIX = [0, 2, 4, 5, 7, 9, 10, 12, 14, 16, 17, 19, 21];
const DOR = [0, 2, 3, 5, 7, 9, 10, 12, 14, 15, 17, 19, 21];
const LYD = [0, 2, 4, 6, 7, 9, 11, 12, 14, 16, 18, 19, 21];
const MIN = [0, 2, 3, 5, 7, 8, 10, 12, 14, 15, 17, 19, 20];
const maj = (r) => [r, r + 4, r + 7], min = (r) => [r, r + 3, r + 7];
// one char per eighth note: digits index the scale
const TUNE = '4.5.6...' + '7...6.5.' + '4.2.4...' + '2.......' + '4.5.6...' + '7.8.9...' + '8.7.6.5.' + '4.......';
const BOSS_TUNE = '7.7.6.4.' + '3...4...' + '7.7.8.9.' + '8...7...' + '4.4.3.2.' + '0...2...' + '3.4.6.4.' + '3.......';
export const SONGS = {
  chalk: { key: 0, scale: MAJ, bpm: 112, tune: TUNE, chords: [maj(0), maj(0), maj(5), maj(7), maj(0), min(9), maj(5), maj(7)] },
  copper: { key: 2, scale: MIX, bpm: 116, tune: TUNE, chords: [maj(0), maj(10), maj(5), maj(0), maj(0), maj(10), maj(5), maj(7)] },
  crystal: { key: 3, scale: LYD, bpm: 104, tune: TUNE, chords: [maj(0), maj(2), maj(0), maj(2), min(9), maj(7), maj(2), maj(0)], bells: true },
  ember: { key: -3, scale: MIN, bpm: 124, tune: TUNE, chords: [min(0), min(0), maj(8), maj(10), min(0), min(5), maj(7), maj(7)] },
  deep: { key: -6, scale: DOR, bpm: 120, tune: TUNE, chords: [min(0), maj(5), min(0), maj(5), maj(10), maj(5), min(7), min(0)] },
  boss: { key: -5, scale: MIN, bpm: 138, tune: BOSS_TUNE, chords: [min(0), min(0), maj(8), maj(7), min(0), min(5), maj(7), maj(7)], boss: true },
};
SONGS.title = { ...SONGS.chalk, bpm: 100 };
function parse(song) {
  if (song._tune) return song._tune;
  const out = {}; let last = null, pos = 0;
  for (const ch of song.tune) { const s = pos; pos++; if (ch === '.') { if (last) last[1] += 1; continue; } last = [song.scale[+ch], 1]; out[s] = last; }
  return (song._tune = out);
}
const BAR = 8, LOOP = BAR * 8;
let nextT = 0, step = 0, schedTimer = null, song = null, songMode = 'none', levelFn = () => 0, bpm = 112, pendingSong = null;
const beats = [];
export function getSongMode() { return songMode; }
export function getSong() { return song; }
export function startSong(id, mode, getLevel) {
  if (!AC) return;
  song = SONGS[id] || SONGS.chalk; songMode = mode || 'game'; levelFn = getLevel || (() => 0);
  bpm = song.bpm; nextT = AC.currentTime + 0.1; step = 0; beats.length = 0; pendingSong = null;
  clearInterval(schedTimer); schedTimer = setInterval(schedule, 25); schedule();
  musicBus.gain.cancelScheduledValues(0); musicBus.gain.value = musicVol * MUSIC_TRIM * (mode === 'menu' ? 0.7 : 1);
}
// change song at the start of the next bar
export function switchSong(id) { if (SONGS[id] && SONGS[id] !== song) pendingSong = SONGS[id]; }
export function stopSong() { clearInterval(schedTimer); schedTimer = null; songMode = 'none'; }
export function fadeSong(sec) { if (!musicBus) return; musicBus.gain.setTargetAtTime(0.0001, AC.currentTime, sec / 3); setTimeout(stopSong, sec * 1000); }
export function duck(sec) { if (!musicLP) return; const t = AC.currentTime; musicLP.frequency.cancelScheduledValues(t); musicLP.frequency.setTargetAtTime(700, t, 0.03); musicLP.frequency.setTargetAtTime(9000, t + sec, 0.3); }
// 1 on the beat (a quarter note), falling to 0 before the next one
export function pulse() {
  if (!AC || songMode === 'none' || beats.length < 2) return 0;
  const now = AC.currentTime - (AC.outputLatency || 0);
  for (let i = beats.length - 1; i >= 0; i--) if (beats[i] <= now) return Math.max(0, 1 - (now - beats[i]) / (60 / bpm));
  return 0;
}
function schedule() {
  if (!AC || suspendedByGame) return;
  const ahead = AC.currentTime + 0.15;
  while (nextT < ahead) {
    if (step % BAR === 0 && pendingSong) { song = pendingSong; pendingSong = null; bpm = song.bpm; }
    playStep(step, nextT); nextT += 60 / bpm / 2; step++;
  }
}
function pluck(t, f, v, d, bus, bright) { osc(t, 'triangle', f, 0, 0, v, 0.002, d, bus, { lp: bright || 2600, lp2: 600 }); osc(t, 'square', f, 0, 0, v * 0.3, 0.002, d * 0.5, bus, { lp: 1800, det: 4 }); }
function harmonica(t, f, v, d, bus) { osc(t, 'sawtooth', f, 0, 0, v, 0.03, d, bus, { lp: 1700, q: 2, vib: true, vibF: 5.5, vibD: 0.01, send: 0.25 }); osc(t, 'square', f * 1.003, 0, 0, v * 0.5, 0.03, d, bus, { lp: 1300 }); }
function playStep(s, t) {
  if (songMode === 'none') return;
  const st = s % BAR, bar = Math.floor(s / BAR) % 8, menu = songMode === 'menu';
  if (st % 2 === 0) { beats.push(t); if (beats.length > 8) beats.shift(); }
  const L = menu ? 1 : levelFn(), S = song, key = S.key, ch = S.chords[bar], e = 60 / bpm / 2;
  // a plucked bass: root on one, fifth on three, a walk on the last beat
  if (st === 0 || st === 4 || (S.boss && st % 2 === 0)) {
    const n = st === 4 ? ch[2] - 12 : st === 6 ? ch[1] - 12 : ch[0];
    const f = hz(key + n - 24);
    osc(t, 'sawtooth', f, 0, 0, 0.13, 0.005, e * 1.5, musicBus, { lp: 420, q: 2 }); osc(t, 'sine', f, 0, 0, 0.2, 0.003, e * 1.7, musicBus);
  }
  if (st === 7 && bar % 2 === 1) { const f = hz(key + ch[0] - 22); osc(t, 'sine', f, 0, 0, 0.14, 0.003, e, musicBus); }
  // a foot stomp on one and three (every beat for the bosses), the pick's clink on two and four
  if (st === 0 || st === 4 || (S.boss && st % 2 === 0)) osc(t, 'sine', 120, 42, 0.1, S.boss ? 0.34 : 0.28, 0.002, 0.14, musicBus);
  if (st === 2 || st === 6) { osc(t, 'square', 2200, 0, 0, 0.025, 0.001, 0.05, musicBus, { lp: 6000 }); osc(t, 'sine', 3300, 0, 0, 0.03, 0.001, 0.12, musicBus); noise(t, 'bandpass', 2600, 3, 0.03, 0.001, 0.04, musicBus); }
  // banjo (or bells in the grotto): chords rolled on the off-beats
  if (L >= 1 && st % 2 === 1) {
    const n = ch[(st >> 1) % 3];
    if (S.bells) bell(t, hz(key + n + 12), 0.035, 0.4, musicBus, 0.4);
    else pluck(t, hz(key + n + 12), 0.045, e * 1.2, musicBus);
  }
  // the harmonica tune and a shaker
  if (L >= 2) {
    const n = parse(S)[s % LOOP], up = L >= 3 ? 12 : 0;
    if (n) harmonica(t, hz(key + n[0] + 12 + up), menu ? 0.03 : 0.04, n[1] * e * 0.95, musicBus);
    noise(t, 'highpass', 7000, 0.8, st % 2 ? 0.02 : 0.035, 0.002, 0.04, musicBus);
  }
  // a tambourine at the top layer
  if (L >= 3 && (st === 2 || st === 6)) noise(t, 'highpass', 6000, 0.6, 0.05, 0.003, 0.18, musicBus, 0.1);
}

// For the offline level check only: schedule the song up to `sec` seconds.
export function scheduleTo(sec) { while (nextT < sec) { playStep(step, nextT); nextT += 60 / bpm / 2; step++; } }
