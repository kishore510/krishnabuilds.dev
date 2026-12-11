// Everything you hear, synthesised with Web Audio: the board's knock (it
// climbs with your heat), paper ripping, twine thumping, pots cracking, iron
// ringing, fuses fizzing into a bang, gifts, the roman candle, the ember's
// whistle as it falls; and a fairground waltz in 3/4 that adds a layer as
// you heat up and with every extra ember, in a key per town.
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
  // a town square at night: a medium tail
  const ir = AC.createBuffer(2, Math.floor(AC.sampleRate * 1.4), AC.sampleRate);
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
// crackle: a scatter of tiny pops, the tail of every firework
function crackle(t, n, v, spread) { for (let i = 0; i < n; i++) noise(t + Math.random() * spread, 'highpass', 3000 + Math.random() * 4000, 1, v * (0.5 + Math.random() * 0.5), 0.001, 0.02 + Math.random() * 0.03, sfxBus); }
function boom(t, v, low) { osc(t, 'sine', low ? 110 : 160, 38, 0.3, v, 0.002, 0.4, sfxBus); noise(t, 'lowpass', 900, 0.7, v * 0.7, 0.003, 0.45, sfxBus, 0.4, 200); }

// ---------- effects ----------
let lastBreak = -1;
export const sfx = {
  // the board: a wooden knock that climbs with your heat; the edges twang
  board(heat, edge) {
    if (!AC) return; const t = T(), p = Math.min(12, Math.floor(heat));
    osc(t, 'sine', 210 + p * 12, 120, 0.06, 0.5, 0.002, 0.09, sfxBus);
    osc(t, 'triangle', 640 + p * 30, 420, 0.03, 0.18, 0.001, 0.05, sfxBus, { lp: 2400 });
    if (edge) osc(t + 0.005, 'triangle', 300, 520, 0.12, 0.12, 0.004, 0.16, sfxBus, { vib: true, vibF: 18, vibD: 0.05 });
  },
  rail() { if (!AC) return; const t = T(); osc(t, 'triangle', 1500, 900, 0.02, 0.06, 0.001, 0.03, sfxBus); },
  // a crate takes a knock but holds
  hit(k) {
    if (!AC) return; const t = T();
    if (k === 'k') { osc(t, 'sine', 380, 200, 0.05, 0.4, 0.001, 0.09, sfxBus); noise(t, 'bandpass', 2200, 3, 0.25, 0.001, 0.05, sfxBus); }
    else { osc(t, 'sine', 240, 140, 0.05, 0.4, 0.002, 0.08, sfxBus); osc(t + 0.01, 'triangle', 180, 150, 0.1, 0.1, 0.004, 0.14, sfxBus, { vib: true, vibF: 22, vibD: 0.03 }); }
  },
  clank() { if (!AC) return; const t = T(); [520, 1310, 2140].forEach((f, i) => osc(t, 'sine', f, 0, 0, 0.16 / (i + 1), 0.001, 0.3 - i * 0.06, sfxBus, { send: 0.25 })); noise(t, 'highpass', 4000, 1, 0.12, 0.001, 0.03, sfxBus); },
  // a crate breaks: a rip and a pop, pitched up the scale with your heat
  brk(k, heat, cause) {
    if (!AC) return; const t = T();
    if (t - lastBreak < 0.025) return; lastBreak = t;
    const i = Math.min(PENTA.length - 1, Math.floor(heat));
    noise(t, 'bandpass', k === 'k' ? 900 : 2600, 1.2, 0.45, 0.002, k === 'k' ? 0.12 : 0.07, sfxBus, 0.1, k === 'k' ? 400 : 5000);
    if (k === 'k') osc(t, 'sine', 300, 90, 0.12, 0.35, 0.002, 0.14, sfxBus);
    else osc(t, 'sine', 420, 160, 0.05, 0.3, 0.002, 0.06, sfxBus);
    osc(t + 0.01, 'square', hz(PENTA[i] + 7), 0, 0, 0.18, 0.002, 0.1, sfxBus, { lp: 3200, send: 0.2 });
    if (cause !== 'blast') crackle(t + 0.06, 4, 0.06, 0.18);
  },
  fuse(n) { if (!AC) return; const t = T(); noise(t, 'highpass', 2500, 1.5, 0.22, 0.01, 0.18, sfxBus, 0.1, 7000); if (n > 1) osc(t, 'triangle', hz(PENTA[Math.min(12, n)] + 12), 0, 0, 0.05, 0.003, 0.1, sfxBus); },
  blast(n) { if (!AC) return; const t = T(); duck(0.4); boom(t, 0.55 + Math.min(0.3, n * 0.03), n > 3); crackle(t + 0.12, 10, 0.08, 0.5); },
  drop() { if (!AC) return; const t = T(); [19, 24].forEach((s, i) => bell(t + i * 0.05, hz(s + 12), 0.05, 0.18, sfxBus, 0.2)); },
  gift(kind) {
    if (!AC) return; const t = T();
    const ch = { wide: [0, 4, 7, 12], twin: [0, 7, 12, 19], catch: [0, 3, 7, 10], candle: [0, 5, 9, 12], slow: [12, 7, 4, 0], life: [0, 4, 7, 11, 14] }[kind] || [0, 4, 7];
    ch.forEach((s, i) => osc(t + i * 0.05, 'triangle', hz(s + 12), 0, 0, 0.16, 0.003, 0.2, sfxBus, { send: 0.35 }));
    if (kind === 'slow') osc(t, 'sine', 600, 200, 0.5, 0.12, 0.01, 0.5, sfxBus);
  },
  candle() { if (!AC) return; const t = T(); osc(t, 'square', 700, 1800, 0.06, 0.2, 0.001, 0.07, sfxBus, { lp: 3500 }); noise(t, 'highpass', 5000, 1, 0.05, 0.001, 0.05, sfxBus); },
  stick() { if (!AC) return; const t = T(); osc(t, 'sine', 500, 260, 0.08, 0.3, 0.002, 0.1, sfxBus); noise(t, 'lowpass', 900, 2, 0.15, 0.002, 0.06, sfxBus); },
  launch() { if (!AC) return; const t = T(); noise(t, 'bandpass', 700, 2, 0.3, 0.02, 0.18, sfxBus, 0.1, 3200); osc(t, 'triangle', 330, 660, 0.12, 0.22, 0.003, 0.14, sfxBus); },
  // the ember drops past the board: a falling whistle and a fizzle
  fall(last) {
    if (!AC) return; const t = T(); duck(1);
    osc(t, 'sine', 1500, 220, 0.6, 0.18, 0.01, 0.6, sfxBus, { vib: true, vibF: 9, vibD: 0.02 });
    noise(t + 0.55, 'bandpass', 2400, 0.8, 0.16, 0.03, 0.32, sfxBus, 0, 900);
    if (last) [3, 0, -4].forEach((s, i) => osc(t + 0.9 + i * 0.2, 'triangle', hz(s), 0, 0, 0.07, 0.004, i === 2 ? 0.6 : 0.2, sfxBus, { send: 0.3 }));
  },
  heat(level) {
    if (!AC) return; const t = T();
    if (level === 2) { noise(t, 'bandpass', 400, 1.2, 0.35, 0.15, 0.5, sfxBus, 0.3, 4000); [0, 4, 7, 12, 16].forEach((s, i) => osc(t + 0.1 + i * 0.05, 'sawtooth', hz(s + 12), 0, 0, 0.06, 0.003, 0.2, sfxBus, { lp: 2800, send: 0.3 })); }
    else if (level === 1) [0, 7, 12].forEach((s, i) => osc(t + i * 0.06, 'square', hz(s + 14), 0, 0, 0.07, 0.003, 0.15, sfxBus, { lp: 3000, send: 0.3 }));
    else osc(t, 'sine', 500, 250, 0.3, 0.08, 0.01, 0.3, sfxBus);
  },
  net() { if (!AC) return; const t = T(); osc(t, 'triangle', 200, 420, 0.2, 0.3, 0.003, 0.3, sfxBus, { vib: true, vibF: 14, vibD: 0.06 }); },
  wick() { if (!AC) return; const t = T(); noise(t, 'highpass', 3000, 2, 0.1, 0.02, 0.5, sfxBus, 0.1, 6000); },
  tick() { if (!AC) return; const t = T(); osc(t, 'square', 1800, 0, 0, 0.03, 0.001, 0.02, sfxBus, { lp: 4000 }); },
  powerEnd() { if (!AC) return; const t = T(); [7, 0].forEach((s, i) => osc(t + i * 0.08, 'triangle', hz(s + 12), 0, 0, 0.08, 0.003, 0.12, sfxBus)); },
  // a wall cleared: rockets up, bangs and a brass flourish
  clear(big) {
    if (!AC) return; const t = T(); duck(2.5);
    const n = big ? 7 : 4;
    for (let i = 0; i < n; i++) { const tt = t + i * 0.32; noise(tt, 'bandpass', 800, 2, 0.09, 0.02, 0.3, sfxBus, 0.1, 4000); boom(tt + 0.35, 0.26, i % 2); crackle(tt + 0.45, 8, 0.045, 0.5); }
    [0, 4, 7, 12, 16, 19, 24].forEach((s, i) => osc(t + 0.2 + i * 0.07, 'sawtooth', hz(s), 0, 0, 0.045, 0.004, i === 6 ? 0.8 : 0.18, sfxBus, { lp: 2600, send: 0.4 }));
  },
  charm() { if (!AC) return; const t = T(); [0, 4, 7, 11, 14, 19, 23].forEach((s, i) => bell(t + i * 0.05, hz(s + 12), 0.08, 0.5, sfxBus, 0.5)); },
  life() { if (!AC) return; const t = T(); [0, 4, 7, 12].forEach((s, i) => bell(t + i * 0.07, hz(s + 7), 0.14, 0.4, sfxBus, 0.4)); },
  best() { if (!AC) return; const t = T() + 0.2; [0, 4, 7, 12, 16, 19].forEach((s, i) => osc(t + i * 0.08, 'triangle', hz(s + 14), 0, 0, 0.13, 0.004, 0.3, sfxBus, { send: 0.45 })); },
  ui() { if (!AC) return; const t = T(); bell(t, hz(19), 0.14, 0.12, sfxBus, 0.1); },
  no() { if (!AC) return; const t = T(); osc(t, 'square', 200, 150, 0.1, 0.08, 0.003, 0.12, sfxBus, { lp: 1200 }); },
};

// ---------- the song ----------
// A fairground waltz in 3/4 (six eighths a bar, eight bars), its own tune.
// Layers (`levelFn`, 0-3): 0 the oom-pah-pah (bass on one, organ chords on
// two and three) and a soft drum; 1 + the glockenspiel tune; 2 + a calliope
// counter-line and a tambourine; 3 + the tune an octave up and a twinkle.
// Each town has its own key and chords.
const MAJ = [0, 2, 4, 5, 7, 9, 11, 12, 14, 16, 17, 19, 21];
const maj = (r) => [r, r + 4, r + 7], min = (r) => [r, r + 3, r + 7];
const BASE = {
  chords: [maj(0), maj(0), maj(5), maj(7), maj(0), min(9), maj(7), maj(0)], scale: MAJ,
  // one char per eighth note, six a bar: digits index the scale
  tune: '4..2.4' + '7..4..' + '5..3.5' + '8..6..' + '9..8.7' + '5..7..' + '4.5.6.' + '7.....',
  counter: '..2..4' + '..4..2' + '..3..5' + '..4..6' + '..4..2' + '..0..2' + '..1..4' + '..2...',
};
export const SONGS = {
  harbour: { ...BASE, key: 0 },
  lane: { ...BASE, key: -3, chords: [min(9), min(9), maj(5), maj(7), min(9), min(4), maj(5), min(9)] },
  fort: { ...BASE, key: 2 },
  park: { ...BASE, key: 5, chords: [maj(0), min(4), maj(5), maj(7), maj(0), min(9), maj(5), maj(0)] },
};
SONGS.title = { ...BASE, key: 0 };
function parse(song, key) {
  const cache = '_' + key;
  if (song[cache]) return song[cache];
  const out = {}; let last = null, pos = 0;
  for (const ch of song[key]) {
    const s = pos; pos++;
    if (ch === '.') { if (last) last[1] += 1; continue; }
    if (ch === '-') { last = null; continue; }
    last = [song.scale[+ch], 1]; out[s] = last;
  }
  return (song[cache] = out);
}
const BAR = 6, LOOP = BAR * 8;
let nextT = 0, step = 0, schedTimer = null, song = null, songMode = 'none', levelFn = () => 0, bpmFn = () => 150, bpm = 150, pendingSong = null;
const beats = [];
export function getSongMode() { return songMode; }
export function startSong(id, mode, getLevel, getBpm) {
  if (!AC) return;
  song = SONGS[id] || SONGS.harbour; songMode = mode || 'game'; levelFn = getLevel || (() => 0); bpmFn = getBpm || (() => 150);
  bpm = bpmFn(); nextT = AC.currentTime + 0.1; step = 0; beats.length = 0; pendingSong = null;
  clearInterval(schedTimer); schedTimer = setInterval(schedule, 25); schedule();
  musicBus.gain.cancelScheduledValues(0); musicBus.gain.value = musicVol * MUSIC_TRIM * (mode === 'menu' ? 0.7 : 1);
}
// change key at the start of the next bar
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
    if (step % BAR === 0) { bpm = bpmFn(); if (pendingSong) { song = pendingSong; pendingSong = null; } }
    playStep(step, nextT); nextT += 60 / bpm / 2; step++;
  }
}
function organ(t, f, v, d) { osc(t, 'triangle', f, 0, 0, v, 0.01, d, musicBus, { lp: 2200 }); osc(t, 'square', f * 2, 0, 0, v * 0.25, 0.01, d, musicBus, { lp: 1600, det: 6 }); }
function playStep(s, t) {
  if (songMode === 'none') return;
  const st = s % BAR, bar = Math.floor(s / BAR) % 8, menu = songMode === 'menu';
  if (st % 2 === 0) { beats.push(t); if (beats.length > 8) beats.shift(); }
  const L = menu ? 1 : levelFn(), S = song, key = S.key, ch = S.chords[bar], e = 60 / bpm / 2;
  // oom: a tuba-ish bass on one, root then fifth on alternate bars
  if (st === 0) { const f = hz(key + (bar % 2 ? ch[2] - 12 : ch[0]) - 24); osc(t, 'sawtooth', f, 0, 0, 0.16, 0.01, e * 1.6, musicBus, { lp: 500, q: 1.5 }); osc(t, 'sine', f, 0, 0, 0.22, 0.004, e * 1.8, musicBus); }
  // pah-pah: organ chords on two and three
  if (st === 2 || st === 4) ch.forEach((n) => organ(t, hz(key + n), 0.028, e * 0.9));
  // a soft bass drum on one, a brush on two and three
  if (st === 0) { osc(t, 'sine', 110, 45, 0.1, 0.3, 0.002, 0.14, musicBus); }
  if (st === 2 || st === 4) noise(t, 'bandpass', 3000, 0.8, 0.04, 0.003, 0.06, musicBus);
  // the glockenspiel tune
  if (L >= 1) {
    const n = parse(S, 'tune')[s % LOOP], up = L >= 3 ? 24 : 12;
    if (n) { bell(t, hz(key + n[0] + up), menu ? 0.06 : 0.08, n[1] * e * 1.4, musicBus, 0.35); }
  }
  // the calliope counter-line and a tambourine
  if (L >= 2) {
    const n = parse(S, 'counter')[s % LOOP];
    if (n) osc(t, 'square', hz(key + n[0] + 7), 0, 0, 0.03, 0.01, e * 1.8, musicBus, { lp: 2400, vib: true, vibF: 6, vibD: 0.008, send: 0.3 });
    noise(t, 'highpass', 7500, 0.9, st % 2 ? 0.03 : 0.05, 0.002, 0.05, musicBus);
    if (st === 0 && bar % 4 === 0) noise(t, 'highpass', 5000, 0.5, 0.06, 0.004, 0.6, musicBus, 0.2);
  }
  // a twinkle up the chord at the top layer
  if (L >= 3) bell(t + e * 0.5, hz(key + ch[st % 3] + 24), 0.025, 0.2, musicBus, 0.3);
}

// For the offline level check only: schedule the song up to `sec` seconds.
export function scheduleTo(sec) { while (nextT < sec) { playStep(step, nextT); nextT += 60 / bpm / 2; step++; } }
