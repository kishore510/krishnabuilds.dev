// Everything you hear, synthesised with Web Audio: nibbles and crunches,
// barks, whistles, hisses and caws, bins, bangs and drainpipes, and a
// sneaky swung groove per block that adds layers as the munch chain grows
// (hats, keys at x2, a lead at x3), a tense layer while you're chased, and
// goes muffled while you hide in a bin.
export let AC = null;
const SFX_BOOST = 2.4, MUSIC_TRIM = 0.55; // effects sit above the music (peaks measured offline)
let outGain, musicBus, musicLP, sfxBus, verbIn, noiseBuf, hiddenNow = false;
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
  // a small brick yard
  const ir = AC.createBuffer(2, Math.floor(AC.sampleRate * 0.9), AC.sampleRate);
  for (let c = 0; c < 2; c++) { const d = ir.getChannelData(c); for (let i = 0; i < d.length; i++) d[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / d.length, 4); }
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
  s.start(t, Math.random() * 1.2); s.stop(t + a + d + 0.05);
}
const hz = (semi) => 261.63 * Math.pow(2, semi / 12); // semitones from C4
const T = () => AC.currentTime;
function bell(t, f, v, d, bus, send) { osc(t, 'sine', f, 0, 0, v, 0.002, d, bus, { send }); osc(t, 'sine', f * 2.01, 0, 0, v * 0.3, 0.001, d * 0.4, bus); }

// ---------- effects ----------
let nib = 0;
export const sfx = {
  // a crumb: a soft pluck, climbing with the chain
  crumb(chain) {
    if (!AC) return; const t = T(); nib = (nib + 1) % 2;
    const k = Math.min(chain, 40), f = hz(12 + (nib ? 7 : 0) + Math.floor(k / 4));
    osc(t, 'triangle', f, f * 0.8, 0.05, 0.16, 0.002, 0.06, sfxBus, { lp: 3000 });
  },
  chainUp(m) { if (!AC) return; const t = T() + 0.02; [0, 4, 7, 12].forEach((s, i) => bell(t + i * 0.05, hz(s + 12 + m * 2), 0.2, 0.3, sfxBus, 0.3)); },
  snack() { if (!AC) return; const t = T(); for (let i = 0; i < 4; i++) noise(t + i * 0.045, 'bandpass', 1800 + Math.random() * 1500, 1.4, 0.9 - i * 0.15, 0.002, 0.05, sfxBus); osc(t, 'sine', 300, 150, 0.08, 0.5, 0.002, 0.1, sfxBus); bell(t + 0.18, hz(24), 0.2, 0.25, sfxBus, 0.3); },
  item() { if (!AC) return; const t = T(); [0, 7, 12, 19].forEach((s, i) => bell(t + i * 0.045, hz(s + 14), 0.2, 0.25, sfxBus, 0.35)); },
  itemShow() { if (!AC) return; const t = T(); bell(t, hz(26), 0.1, 0.4, sfxBus, 0.5); bell(t + 0.08, hz(31), 0.08, 0.4, sfxBus, 0.5); },
  use() { if (!AC) return; const t = T(); osc(t, 'sine', 500, 900, 0.08, 0.25, 0.002, 0.1, sfxBus); },
  fuse() { if (!AC) return; const t = T(); noise(t, 'highpass', 5000, 0.7, 0.35, 0.01, 0.32, sfxBus); },
  bang() {
    if (!AC) return; const t = T(); duck(0.8);
    osc(t, 'sine', 120, 35, 0.35, 1.4, 0.002, 0.45, sfxBus, { send: 0.4 });
    noise(t, 'lowpass', 3000, 0.7, 1.4, 0.002, 0.4, sfxBus, 0.4, 300);
    for (let i = 0; i < 6; i++) noise(t + 0.15 + Math.random() * 0.4, 'bandpass', 3000 + Math.random() * 3000, 3, 0.35, 0.001, 0.03, sfxBus, 0.3);
  },
  stun() { if (!AC) return; const t = T() + 0.3; for (let i = 0; i < 4; i++) osc(t + i * 0.12, 'sine', 2400 + (i % 2) * 400, 3000, 0.06, 0.07, 0.003, 0.08, sfxBus, { send: 0.3 }); },
  pinch(i) { if (!AC) return; const t = T(); osc(t, 'square', 300, 900, 0.12, 0.12, 0.002, 0.14, sfxBus, { lp: 2500 }); [0, 4, 7, 12].forEach((s, j) => bell(t + 0.06 + j * 0.04, hz(s + 12 + i * 3), 0.2, 0.25, sfxBus, 0.35)); },
  bark() { if (!AC) return; const t = T(); for (const d of [0, 0.16]) { osc(t + d, 'sawtooth', 420, 220, 0.09, 0.35, 0.004, 0.1, sfxBus, { lp: 1400, q: 4 }); noise(t + d, 'bandpass', 900, 2, 0.35, 0.002, 0.08, sfxBus); } },
  whistle() { if (!AC) return; const t = T(); osc(t, 'sine', 2600, 0, 0, 0.3, 0.01, 0.12, sfxBus, { vib: true, vibF: 30, vibD: 0.03 }); osc(t + 0.18, 'sine', 2600, 0, 0, 0.3, 0.01, 0.35, sfxBus, { vib: true, vibF: 30, vibD: 0.03 }); },
  hiss() { if (!AC) return; const t = T(); noise(t, 'highpass', 3500, 0.8, 0.6, 0.02, 0.45, sfxBus); osc(t + 0.05, 'sawtooth', 700, 500, 0.3, 0.06, 0.02, 0.3, sfxBus, { lp: 1800 }); },
  meow() { if (!AC) return; const t = T(); osc(t, 'sawtooth', 600, 900, 0.15, 0.12, 0.03, 0.3, sfxBus, { lp: 2000, q: 6, lp2: 900 }); },
  caw() { if (!AC) return; const t = T(); for (const d of [0, 0.22]) osc(t + d, 'sawtooth', 900, 600, 0.15, 0.2, 0.01, 0.16, sfxBus, { lp: 2200, q: 8 }); },
  swoop() { if (!AC) return; const t = T(); noise(t, 'bandpass', 600, 2, 0.6, 0.15, 0.25, sfxBus, 0.2, 2500); },
  land() { if (!AC) return; const t = T(); noise(t, 'lowpass', 900, 1, 0.5, 0.002, 0.12, sfxBus); for (let i = 0; i < 3; i++) noise(t + 0.05 + i * 0.07, 'bandpass', 1200, 2, 0.25, 0.01, 0.05, sfxBus); },
  huh() { if (!AC) return; const t = T(); osc(t, 'triangle', 330, 440, 0.2, 0.12, 0.02, 0.22, sfxBus, { lp: 1600 }); },
  hide() { if (!AC) return; const t = T(); [1, 2.7, 5.1].forEach((m, i) => osc(t, 'sine', 380 * m, 0, 0, 0.35 / (i + 1), 0.001, 0.4 / (i + 1), sfxBus, { send: 0.3 })); noise(t, 'highpass', 2500, 0.8, 0.3, 0.001, 0.05, sfxBus); },
  unhide(pew) { if (!AC) return; const t = T(); sfx.hide(); if (pew) osc(t + 0.12, 'sawtooth', 160, 90, 0.35, 0.18, 0.01, 0.4, sfxBus, { lp: 700, vib: true, vibF: 18, vibD: 0.06 }); },
  pipe() { if (!AC) return; const t = T(); osc(t, 'sine', 200, 900, 0.18, 0.4, 0.004, 0.22, sfxBus, { send: 0.5 }); for (let i = 0; i < 4; i++) osc(t + 0.12 + i * 0.05, 'sine', 600 + Math.random() * 600, 300, 0.04, 0.1, 0.002, 0.05, sfxBus); },
  pounce() { if (!AC) return; const t = T(); noise(t, 'bandpass', 2000, 1, 0.6, 0.01, 0.18, sfxBus, 0, 600); sfx.hiss(); },
  caught() {
    if (!AC) return; const t = T(); duck(1.4);
    osc(t, 'sawtooth', 700, 120, 0.7, 0.3, 0.01, 0.75, sfxBus, { lp: 1500, vib: true, vibF: 9, vibD: 0.04 });
    osc(t + 0.75, 'sine', 140, 50, 0.2, 0.9, 0.002, 0.3, sfxBus, { send: 0.2 });
  },
  gate() { if (!AC) return; const t = T(); duck(1); osc(t, 'sawtooth', 110, 160, 0.6, 0.12, 0.1, 0.5, sfxBus, { lp: 800, q: 8, vib: true, vibF: 12, vibD: 0.05 }); [0, 4, 7, 12, 16].forEach((s, i) => osc(t + 0.5 + i * 0.07, 'square', hz(s + 12), 0, 0, 0.12, 0.004, 0.2, sfxBus, { lp: 3500, send: 0.3 })); },
  clear() { if (!AC) return; const t = T() + 0.05; duck(2.2); [0, 4, 7, 12, 7, 12, 16, 19, 24].forEach((s, i) => bell(t + i * 0.08, hz(s + 7), 0.22, i === 8 ? 1 : 0.3, sfxBus, 0.4)); },
  keepsake() { if (!AC) return; const t = T() + 0.05; [0, 4, 7, 11, 14, 19, 23].forEach((s, i) => osc(t + i * 0.05, 'sine', hz(s + 24), 0, 0, 0.13, 0.002, 0.5, sfxBus, { send: 0.5 })); },
  keepsakeShow() { if (!AC) return; const t = T(); for (let i = 0; i < 5; i++) bell(t + i * 0.06, hz(31 + (i % 2) * 5), 0.06, 0.4, sfxBus, 0.6); },
  feast() { if (!AC) return; const t = T() + 0.02; duck(0.6); [0, 7, 12, 16, 19, 24].forEach((s, i) => osc(t + i * 0.06, 'square', hz(s + 12), 0, 0, 0.13, 0.004, 0.22, sfxBus, { lp: 3200, send: 0.3 })); osc(t, 'sawtooth', 120, 480, 0.35, 0.12, 0.01, 0.35, sfxBus, { lp: 1500 }); },
  feastEnd() { if (!AC) return; const t = T(); [12, 7, 3].forEach((s, i) => osc(t + i * 0.09, 'triangle', hz(s + 12), 0, 0, 0.14, 0.004, 0.16, sfxBus, { send: 0.2 })); },
  pepper() { if (!AC) return; const t = T(); noise(t, 'bandpass', 2500, 1, 0.5, 0.05, 0.5, sfxBus, 0.2, 5000); osc(t, 'sawtooth', 200, 600, 0.4, 0.08, 0.02, 0.4, sfxBus, { lp: 2000 }); },
  brolly() { if (!AC) return; const t = T(); noise(t, 'bandpass', 1500, 1, 0.5, 0.01, 0.15, sfxBus, 0.2, 400); bell(t + 0.1, hz(19), 0.15, 0.3, sfxBus, 0.3); },
  brollyPop() { if (!AC) return; const t = T(); noise(t, 'lowpass', 4000, 0.7, 1, 0.001, 0.12, sfxBus, 0.3); osc(t, 'sine', 600, 200, 0.1, 0.4, 0.002, 0.12, sfxBus); },
  bait() { if (!AC) return; const t = T(); osc(t, 'sine', 300, 120, 0.12, 0.35, 0.004, 0.14, sfxBus); noise(t, 'lowpass', 900, 1, 0.3, 0.004, 0.1, sfxBus); },
  munch() { if (!AC) return; const t = T(); for (let i = 0; i < 3; i++) noise(t + i * 0.12, 'bandpass', 900, 1.5, 0.35, 0.004, 0.06, sfxBus); },
  ready() { if (!AC) return; const t = T(); bell(t, hz(12), 0.18, 0.2, sfxBus, 0.2); },
  go() { if (!AC) return; const t = T(); bell(t, hz(19), 0.22, 0.3, sfxBus, 0.3); bell(t + 0.06, hz(24), 0.18, 0.3, sfxBus, 0.3); },
  over() { if (!AC) return; const t = T() + 0.1; [12, 11, 10, 9, 7, 4, 0].forEach((s, i) => osc(t + i * 0.14, 'triangle', hz(s + 7), 0, 0, 0.18, 0.004, i === 6 ? 0.8 : 0.16, sfxBus, { send: 0.3 })); },
  best() { if (!AC) return; const t = T() + 0.2; [0, 4, 7, 12, 16].forEach((s, i) => osc(t + i * 0.09, 'triangle', hz(s + 19), 0, 0, 0.14, 0.004, 0.3, sfxBus, { send: 0.45 })); },
  ui() { if (!AC) return; const t = T(); bell(t, hz(19), 0.16, 0.12, sfxBus, 0.1); },
  no() { if (!AC) return; const t = T(); osc(t, 'square', 200, 150, 0.1, 0.08, 0.003, 0.12, sfxBus, { lp: 1200 }); },
};

// muffled while Nib is in a bin
export function setHidden(on) {
  if (!musicLP || on === hiddenNow) return; hiddenNow = on;
  const t = AC.currentTime; musicLP.frequency.cancelScheduledValues(t); musicLP.frequency.setTargetAtTime(on ? 520 : 9000, t, 0.12);
}

// ---------- songs ----------
// A swung groove per block. Each bar has a chord (semitones from the key);
// the bass walks `bass` (step: [semitone, length]); `lead` is a 64-step
// tune ('.' holds, '-' rests, digits index the scale).
// level 0: brushes and a sparse bass   1 (chain 5+): + hats, the full walk
// level 2 (x2): + keys                 3 (x3): + the lead
// chase: a tense string stab and a tom under everything
const MINP = [0, 3, 5, 7, 10, 12, 15, 17, 19, 22];
const DOR = [0, 2, 3, 5, 7, 9, 10, 12, 14, 15];
const BLUES = [0, 3, 5, 6, 7, 10, 12, 15, 17, 18];
const HARM = [0, 2, 3, 5, 7, 8, 11, 12, 14, 15];
const m7 = (r) => [r, r + 3, r + 7, r + 10], m6 = (r) => [r, r + 3, r + 7, r + 9], D7 = (r) => [r, r + 4, r + 7, r + 10], M7 = (r) => [r, r + 4, r + 7, r + 11], dim = (r) => [r, r + 3, r + 6, r + 9];
const WALK = { 0: [0, 3], 4: [7, 3], 8: [10, 3], 12: [11, 3] };
export const SONGS = {
  fish: { bpm: 104, key: 2, chords: [m7(0), m7(5), m7(0), D7(7)], scale: MINP, swing: 0.16, keys: 'vibes', bass: WALK, lead: '4.3.2.-4' + '3...----' + '2.3.4.6.' + '5.4.2...' },
  bakery: { bpm: 98, key: 7, chords: [m6(0), m6(5), D7(7), m6(0)], scale: DOR, swing: 0.18, keys: 'rhodes', bass: { 0: [0, 2], 3: [3, 1], 4: [7, 3], 8: [5, 2], 11: [6, 1], 12: [7, 3] }, lead: '2.3.4.3.' + '2...0...' + '4.5.6.5.' + '4...----' },
  market: { bpm: 110, key: 9, chords: [m7(0), M7(8), m7(5), D7(7)], scale: HARM, swing: 0.1, keys: 'pluck', bass: { 0: [0, 2], 2: [12, 1], 4: [7, 2], 7: [0, 1], 8: [10, 2], 10: [7, 1], 12: [5, 2], 14: [7, 2] }, lead: '4.5.6.7.' + '6.5.4...' + '2.4.5.4.' + '2...----' },
  roofs: { bpm: 96, key: 4, chords: [m7(0), m7(10), m7(8), D7(7)], scale: BLUES, swing: 0.2, keys: 'vibes', bass: { 0: [0, 3], 4: [3, 3], 8: [5, 2], 10: [6, 2], 12: [7, 3] }, lead: '7...6.4.' + '3.4.----' + '2.3.4.5.' + '4...2...' },
  lot: { bpm: 118, key: 0, chords: [m7(0), dim(1), m7(2), D7(7)], scale: DOR, swing: 0.08, keys: 'organ', bass: { 0: [0, 1], 2: [7, 1], 4: [12, 1], 6: [7, 1], 8: [0, 1], 10: [7, 1], 12: [10, 1], 14: [11, 1] }, lead: '5.6.7.6.' + '5.4.3.4.' + '5...2...' + '3.4.5...' },
};
SONGS.title = Object.assign({}, SONGS.fish, { bpm: 92 });
function parseLead(song) {
  if (song._lead) return song._lead;
  const out = {}; let last = null;
  [...song.lead].forEach((ch, i) => {
    const s = i * 2;
    if (ch === '.') { if (last) last[1] += 2; return; }
    if (ch === '-') { last = null; return; }
    last = [song.scale[+ch], 2]; out[s] = last;
  });
  return (song._lead = out);
}

let nextT = 0, step = 0, schedTimer = null, song = null, songMode = 'none', levelFn = () => ({ L: 0, chase: 0 }), bpm = 100;
const beats = [];
export function getSongMode() { return songMode; }
export function startSong(id, mode, getLevel) {
  if (!AC) return;
  song = SONGS[id] || SONGS.fish; song.id = id; songMode = mode || 'game'; levelFn = getLevel || (() => ({ L: 0, chase: 0 }));
  bpm = song.bpm; nextT = AC.currentTime + 0.1; step = 0; beats.length = 0;
  clearInterval(schedTimer); schedTimer = setInterval(schedule, 25); schedule();
  musicBus.gain.cancelScheduledValues(0); musicBus.gain.value = musicVol * MUSIC_TRIM * (mode === 'menu' ? 0.7 : 1);
}
export function stopSong() { clearInterval(schedTimer); schedTimer = null; songMode = 'none'; }
export function fadeSong(sec) { if (!musicBus) return; musicBus.gain.setTargetAtTime(0.0001, AC.currentTime, sec / 3); setTimeout(stopSong, sec * 1000); }
export function duck(sec) { if (!musicLP) return; const t = AC.currentTime; musicLP.frequency.cancelScheduledValues(t); musicLP.frequency.setTargetAtTime(700, t, 0.03); musicLP.frequency.setTargetAtTime(hiddenNow ? 520 : 9000, t + sec, 0.3); }
// 1 on the beat, falling to 0 before the next one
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
    const sp = 60 / bpm / 4, sw = step % 2 ? sp * (song.swing || 0) : 0;
    playStep(step, nextT + sw); nextT += sp; step++;
  }
}
function playStep(s, t) {
  if (songMode === 'none') return;
  const st = s % 16, bar = Math.floor(s / 16) % 4, menu = songMode === 'menu';
  if (st % 4 === 0) { beats.push(t); if (beats.length > 8) beats.shift(); }
  const lv = menu ? { L: 2, chase: 0 } : levelFn(), L = lv.L, S = song, key = S.key, ch = S.chords[bar], sp = 60 / bpm / 4;
  // kick, soft
  if (st === 0 || st === 8 || (L >= 3 && st === 14)) { osc(t, 'sine', 110, 45, 0.12, 0.45, 0.002, 0.22, musicBus); }
  // brushes: a swish on 2 and 4, a tap on every beat
  if (st === 4 || st === 12) noise(t, 'bandpass', 3500, 0.6, 0.12, 0.02, 0.16, musicBus, 0.2, 6000);
  if (st % 4 === 0) noise(t, 'highpass', 6000, 0.8, 0.03, 0.002, 0.04, musicBus);
  // snapped fingers on 2 and 4 from level 1
  if (L >= 1 && (st === 4 || st === 12)) noise(t, 'bandpass', 2200, 3, 0.18, 0.001, 0.05, musicBus, 0.3);
  // ride hats (swung)
  if (L >= 1 && st % 2 === 0) noise(t, 'highpass', 8000, 0.8, st % 4 === 2 ? 0.06 : 0.035, 0.002, st % 8 === 6 ? 0.12 : 0.03, musicBus);
  // the walking bass: plucked
  const b = S.bass[st];
  if (b && (L >= 1 || st === 0 || st === 8 || menu)) {
    const f = hz(key + ch[0] + b[0] - 24);
    osc(t, 'triangle', f, 0, 0, 0.36, 0.003, b[1] * sp * 0.85, musicBus, { lp: 700, q: 2 });
    osc(t, 'sine', f / 2, 0, 0, 0.22, 0.003, b[1] * sp * 0.85, musicBus);
  }
  // keys
  if (L >= 2 && (st === 2 || st === 7 || st === 10)) ch.forEach((n) => {
    const f = hz(key + n);
    if (S.keys === 'organ') { osc(t, 'square', f, 0, 0, 0.016, 0.005, sp * 1.6, musicBus, { lp: 2000 }); osc(t, 'sine', f * 2, 0, 0, 0.02, 0.005, sp * 1.6, musicBus); }
    else if (S.keys === 'pluck') { osc(t, 'sawtooth', f * 2, 0, 0, 0.03, 0.002, 0.18, musicBus, { lp: 3000, lp2: 500, send: 0.3 }); }
    else if (S.keys === 'vibes') { osc(t, 'sine', f * 2, 0, 0, 0.04, 0.002, 0.6, musicBus, { send: 0.4, vib: true, vibF: 6, vibD: 0.006 }); }
    else { osc(t, 'sine', f, 0, 0, 0.045, 0.004, 0.4, musicBus, { send: 0.3 }); osc(t, 'triangle', f * 2, 0, 0, 0.01, 0.002, 0.12, musicBus); }
  });
  // lead
  if (L >= 3 || (menu && bar >= 2)) {
    const ln = parseLead(S)[s % 64];
    if (ln) {
      const f = hz(key + ln[0] + 12), d = ln[1] * sp * 0.92, v = menu ? 0.05 : 0.075;
      osc(t, 'triangle', f, 0, 0, v, 0.01, d, musicBus, { vib: ln[1] >= 4, vibF: 5.5, vibD: 0.012, send: 0.4 });
      osc(t, 'square', f, 0, 0, v * 0.15, 0.01, d, musicBus, { lp: 2400 });
    }
  }
  // the chase: tense stabs on the off-sixteenths and a low tom
  if (lv.chase > 0) {
    if (st % 2 === 1) { const f = hz(key + ch[0] + (st % 4 === 1 ? 12 : 13)); osc(t, 'sawtooth', f, 0, 0, 0.035 * lv.chase, 0.002, sp * 0.5, musicBus, { lp: 2200 }); }
    if (st === 6 || st === 14) osc(t, 'sine', 160, 80, 0.15, 0.3 * lv.chase, 0.002, 0.18, musicBus);
  }
}

// For the offline level check only: schedule the song up to `sec` seconds.
export function scheduleTo(sec) { while (nextT < sec) { playStep(step, nextT); nextT += 60 / bpm / 4; step++; } }
