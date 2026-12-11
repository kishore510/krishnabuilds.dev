// Everything you hear, synthesised with Web Audio: a landing for each cargo
// (wood knocks, iron clangs, wool thumps, a piano's plunk, a lamp's tinkle),
// the snug chime that climbs with the streak, creaks, splashes, the crash of
// a toppling tower, wind and gulls; and a dockside stomp that adds a layer
// as the snug streak grows and changes key and tempo with each band of sky.
export let AC = null;
const SFX_BOOST = 3.4, MUSIC_TRIM = 0.85; // effects sit above the music (peaks measured offline)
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
  // open air over the water: a short, bright tail
  const ir = AC.createBuffer(2, Math.floor(AC.sampleRate * 1.1), AC.sampleRate);
  for (let c = 0; c < 2; c++) { const d = ir.getChannelData(c); for (let i = 0; i < d.length; i++) d[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / d.length, 3.5); }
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
const PENTA = [0, 2, 4, 7, 9, 12, 14, 16, 19, 21, 24, 26, 28];

// ---------- effects ----------
function thump(t, v, low) { osc(t, 'sine', low ? 120 : 170, low ? 45 : 70, 0.09, v, 0.002, 0.14, sfxBus); noise(t, 'lowpass', low ? 500 : 900, 0.7, v * 0.55, 0.002, 0.09, sfxBus, 0.05); }
export const sfx = {
  hook() { if (!AC) return; const t = T(); for (let i = 0; i < 3; i++) noise(t + i * 0.035, 'bandpass', 4200 + i * 500, 6, 0.06, 0.001, 0.03, sfxBus); },
  drop() { if (!AC) return; const t = T(); osc(t, 'square', 900, 500, 0.04, 0.12, 0.001, 0.05, sfxBus, { lp: 2500 }); noise(t + 0.03, 'bandpass', 1400, 1, 0.08, 0.02, 0.16, sfxBus, 0, 500); },
  // a landing, by what the crate is made of; `n` (the tower's height) lifts a little tone
  land(sound, n, snug) {
    if (!AC) return; const t = T();
    if (sound === 'iron') { thump(t, 0.9, true); [330, 851, 1407, 2210].forEach((f, i) => osc(t, 'sine', f, 0, 0, 0.16 / (i + 1), 0.001, 0.5 - i * 0.08, sfxBus, { send: 0.3 })); }
    else if (sound === 'soft') { thump(t, 0.75, true); noise(t, 'lowpass', 300, 0.5, 0.35, 0.004, 0.18, sfxBus); }
    else if (sound === 'piano') { thump(t, 0.95, true); [0, 4, 7, 11].forEach((s, i) => osc(t + 0.02 + i * 0.012, 'triangle', hz(s - 12 + (n % 5)), 0, 0, 0.1, 0.002, 0.9, sfxBus, { lp: 2400, lp2: 500, send: 0.35 })); }
    else if (sound === 'glass') { thump(t, 0.6, false); [0, 7, 12].forEach((s, i) => bell(t + 0.03 + i * 0.03, hz(s + 31), 0.05, 0.3, sfxBus, 0.4)); }
    else { thump(t, 0.85, false); osc(t, 'triangle', 620, 380, 0.04, 0.22, 0.001, 0.07, sfxBus, { lp: 2000 }); }
    if (!snug) osc(t + 0.01, 'triangle', hz(-5 + Math.min(n, 40) * 0.5), 0, 0, 0.06, 0.003, 0.12, sfxBus);
  },
  // the snug chime climbs a step of the scale with every snug in a row
  snug(streak) {
    if (!AC) return; const t = T(), i = Math.min(PENTA.length - 1, Math.max(0, streak - 1));
    bell(t + 0.02, hz(PENTA[i] + 12), 0.2, 0.5, sfxBus, 0.35);
    if (streak >= 3) bell(t + 0.06, hz(PENTA[i] + 19), 0.1, 0.4, sfxBus, 0.4);
  },
  mult(m) { if (!AC) return; const t = T() + 0.1; [0, 4, 7, 12].slice(0, m + 1).forEach((s, i) => osc(t + i * 0.06, 'square', hz(s + 12 + m), 0, 0, 0.07, 0.003, 0.14, sfxBus, { lp: 3000, send: 0.3 })); },
  daring() { if (!AC) return; const t = T(); noise(t, 'bandpass', 600, 1.5, 0.2, 0.05, 0.2, sfxBus, 0.2, 3000); [0, 7, 12].forEach((s, i) => osc(t + 0.12 + i * 0.07, 'triangle', hz(s + 7), 0, 0, 0.16, 0.004, 0.2, sfxBus, { send: 0.4 })); },
  // wood straining: a rasp gliding down
  creak(hard) {
    if (!AC) return; const t = T();
    osc(t, 'sawtooth', hard ? 92 : 120, hard ? 62 : 90, 0.5, hard ? 0.9 : 0.65, 0.05, 0.45, sfxBus, { lp: 900, bp: true, q: 3, vib: true, vibF: 31, vibD: 0.08 });
    noise(t, 'bandpass', 700, 4, hard ? 0.25 : 0.16, 0.08, 0.4, sfxBus, 0, 350);
  },
  overboard() {
    if (!AC) return; const t = T(); duck(1.2);
    osc(t, 'sine', 600, 140, 0.4, 0.16, 0.01, 0.4, sfxBus);
    noise(t + 0.45, 'lowpass', 1600, 0.6, 0.3, 0.005, 0.5, sfxBus, 0.3, 300); osc(t + 0.45, 'sine', 160, 60, 0.15, 0.25, 0.002, 0.2, sfxBus);
    [3, 0].forEach((s, i) => osc(t + 0.75 + i * 0.16, 'triangle', hz(s), 0, 0, 0.12, 0.004, 0.22, sfxBus, { send: 0.3 }));
  },
  topple(n) {
    if (!AC) return; const t = T(); duck(3);
    sfx.creak(true);
    for (let i = 0; i < Math.min(9, 2 + n); i++) thump(t + 0.35 + i * 0.11 + Math.random() * 0.04, 0.32 - i * 0.02, true);
    noise(t + 0.9, 'lowpass', 1800, 0.5, 0.3, 0.01, 1, sfxBus, 0.4, 250);
    [7, 4, 0, -5].forEach((s, i) => osc(t + 1.3 + i * 0.17, 'triangle', hz(s), 0, 0, 0.16, 0.004, i === 3 ? 0.7 : 0.18, sfxBus, { send: 0.3 }));
  },
  band() { if (!AC) return; const t = T(); [0, 4, 7, 12, 16].forEach((s, i) => osc(t + i * 0.08, 'square', hz(s + 12), 0, 0, 0.08, 0.004, 0.3, sfxBus, { lp: 3500, send: 0.4 })); [0, 7].forEach((s) => osc(t + 0.4, 'triangle', hz(s), 0, 0, 0.12, 0.05, 0.9, sfxBus, { send: 0.4 })); },
  shape() { if (!AC) return; const t = T(); [0, 4, 7, 12, 16, 19, 24].forEach((s, i) => bell(t + i * 0.06, hz(s + 12), 0.14, 0.6, sfxBus, 0.5)); },
  windWarn() { if (!AC) return; const t = T(); noise(t, 'bandpass', 500, 4, 0.18, 0.6, 1.1, sfxBus, 0.2, 1400); },
  gust() { if (!AC) return; const t = T(); noise(t, 'bandpass', 900, 2, 0.28, 0.3, 2.4, sfxBus, 0.3, 380); },
  gull() { if (!AC) return; const t = T(); [0, 0.22].forEach((d, i) => osc(t + d, 'sine', 1900 - i * 150, 1250, 0.16, 0.05, 0.02, 0.18, sfxBus, { vib: true, vibF: 28, vibD: 0.03, send: 0.4 })); },
  lastLife() { if (!AC) return; const t = T(); [0, 0.18].forEach((d) => osc(t + d, 'square', 330, 0, 0, 0.07, 0.003, 0.1, sfxBus, { lp: 1800 })); },
  best() { if (!AC) return; const t = T() + 0.2; [0, 4, 7, 12, 16, 19].forEach((s, i) => osc(t + i * 0.08, 'triangle', hz(s + 14), 0, 0, 0.13, 0.004, 0.3, sfxBus, { send: 0.45 })); },
  ui() { if (!AC) return; const t = T(); bell(t, hz(19), 0.14, 0.12, sfxBus, 0.1); },
  no() { if (!AC) return; const t = T(); osc(t, 'square', 200, 150, 0.1, 0.08, 0.003, 0.12, sfxBus, { lp: 1200 }); },
};

// ---------- the song ----------
// A dockside stomp in 4/4 (sixteen sixteenths a bar, eight bars), its own
// tune. Layers follow how well you are stacking (`levelFn`, 0-4):
// 0 a plucked bass and a foot stomp; 1 + squeezebox chords on the off-beats;
// 2 + a whistle tune; 3 + steel bells answering it; 4 + a tambourine and
// the whistle an octave up. Each band of sky has its own key and tempo.
const MAJ = [0, 2, 4, 5, 7, 9, 11, 12, 14, 16, 17, 19, 21];
const maj = (r) => [r, r + 4, r + 7], min = (r) => [r, r + 3, r + 7];
const BASE = {
  chords: [maj(0), maj(5), maj(0), maj(7), maj(0), maj(5), min(9), maj(7)], scale: MAJ,
  // one char per eighth note, eight a bar
  tune: '4.4.5.7.' + '7.5.4.2.' + '0.2.4.0.' + '2.......' + '4.4.5.7.' + '9.7.5.4.' + '2.4.5.2.' + '0.......',
  bells: '....7...' + '....8...' + '....7...' + '....6...' + '....7...' + '....9...' + '....8...' + '....7...',
};
export const SONGS = {
  quay: { ...BASE, key: 2 },
  roofs: { ...BASE, key: 4 },
  cloud: { ...BASE, key: 7, chords: [min(9), maj(5), maj(0), maj(7), min(9), maj(5), maj(7), maj(7)] },
  stars: { ...BASE, key: 0, chords: [maj(0), min(4), maj(5), maj(7), maj(0), min(9), maj(5), maj(7)] },
};
SONGS.title = { ...BASE, key: 2 };
export const BAND_SONG = ['quay', 'roofs', 'cloud', 'stars'];
function parse(song, key) {
  const cache = '_' + key;
  if (song[cache]) return song[cache];
  const out = {}; let last = null, pos = 0;
  const toks = song[key].match(/\d+|[.\-]/g);
  for (const ch of toks) {
    const s = pos * 2; pos++;
    if (ch === '.') { if (last) last[1] += 2; continue; }
    if (ch === '-') { last = null; continue; }
    last = [song.scale[+ch], 2]; out[s] = last;
  }
  return (song[cache] = out);
}
const BAR = 16, LOOP = BAR * 8;
let nextT = 0, step = 0, schedTimer = null, song = null, songMode = 'none', levelFn = () => 0, bpmFn = () => 104, bpm = 104, pendingSong = null;
const beats = [];
export function getSongMode() { return songMode; }
export function startSong(id, mode, getLevel, getBpm) {
  if (!AC) return;
  song = SONGS[id] || SONGS.quay; songMode = mode || 'game'; levelFn = getLevel || (() => 0); bpmFn = getBpm || (() => 104);
  bpm = bpmFn(); nextT = AC.currentTime + 0.1; step = 0; beats.length = 0; pendingSong = null;
  clearInterval(schedTimer); schedTimer = setInterval(schedule, 25); schedule();
  musicBus.gain.cancelScheduledValues(0); musicBus.gain.value = musicVol * MUSIC_TRIM * (mode === 'menu' ? 0.7 : 1);
}
// change key at the start of the next bar
export function switchSong(id) { if (SONGS[id] && SONGS[id] !== song) pendingSong = SONGS[id]; }
export function stopSong() { clearInterval(schedTimer); schedTimer = null; songMode = 'none'; }
export function fadeSong(sec) { if (!musicBus) return; musicBus.gain.setTargetAtTime(0.0001, AC.currentTime, sec / 3); setTimeout(stopSong, sec * 1000); }
export function duck(sec) { if (!musicLP) return; const t = AC.currentTime; musicLP.frequency.cancelScheduledValues(t); musicLP.frequency.setTargetAtTime(700, t, 0.03); musicLP.frequency.setTargetAtTime(9000, t + sec, 0.3); }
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
    if (step % 4 === 0) bpm = bpmFn();
    if (step % BAR === 0 && pendingSong) { song = pendingSong; pendingSong = null; }
    playStep(step, nextT); nextT += 60 / bpm / 4; step++;
  }
}
function squeeze(t, f, v, d) { osc(t, 'square', f, 0, 0, v, 0.01, d, musicBus, { lp: 1500, q: 0.7, det: 7 }); osc(t, 'sawtooth', f, 0, 0, v * 0.7, 0.01, d, musicBus, { lp: 1200, det: -7, send: 0.15 }); }
function playStep(s, t) {
  if (songMode === 'none') return;
  const st = s % BAR, bar = Math.floor(s / BAR) % 8, menu = songMode === 'menu';
  if (st % 4 === 0) { beats.push(t); if (beats.length > 8) beats.shift(); }
  const L = menu ? 2 : levelFn(), S = song, key = S.key, ch = S.chords[bar], sp = 60 / bpm / 4;
  // plucked bass: root on one, fifth on three, a walk-up on the last eighth
  if (st === 0 || st === 8) { const f = hz(key + (st === 0 ? ch[0] : ch[2]) - 24); osc(t, 'triangle', f, 0, 0, 0.3, 0.003, sp * 3, musicBus, { lp: 700, q: 2 }); osc(t, 'sine', f / 2, 0, 0, 0.12, 0.003, sp * 3, musicBus); }
  if (st === 14 && L >= 1) osc(t, 'triangle', hz(key + ch[0] - 22), 0, 0, 0.18, 0.003, sp * 1.6, musicBus, { lp: 700 });
  // a stomp on one and three, a clap on two and four
  if (st === 0 || st === 8) { osc(t, 'sine', 120, 45, 0.12, 0.42, 0.002, 0.16, musicBus); noise(t, 'lowpass', 300, 0.6, 0.12, 0.002, 0.06, musicBus); }
  if (st === 4 || st === 12) noise(t, 'bandpass', 1600, 1.2, 0.13, 0.002, 0.08, musicBus, 0.15);
  // squeezebox chords on the off-beats
  if (L >= 1 && (st === 2 || st === 6 || st === 10 || st === 14)) ch.forEach((n) => squeeze(t, hz(key + n), 0.02, sp * 1.4));
  // tambourine
  if (L >= 4 && st % 2 === 0) noise(t, 'highpass', 7500, 0.9, st % 4 === 2 ? 0.06 : 0.03, 0.002, 0.05, musicBus);
  // the whistle tune
  if (L >= 2 || menu) {
    const n = parse(S, 'tune')[s % LOOP], up = L >= 4 ? 24 : 12;
    if (n) osc(t, 'sine', hz(key + n[0] + up), 0, 0, menu ? 0.05 : 0.07, 0.02, n[1] * sp * 0.9, musicBus, { vib: n[1] >= 4, vibF: 5.5, vibD: 0.01, send: 0.4 });
  }
  // steel bells answering
  if (L >= 3) { const n = parse(S, 'bells')[s % LOOP]; if (n) { bell(t, hz(key + n[0] + 12), 0.07, 0.6, musicBus, 0.4); bell(t + sp * 2, hz(key + n[0] + 7), 0.05, 0.5, musicBus, 0.4); } }
}

// For the offline level check only: schedule the song up to `sec` seconds.
export function scheduleTo(sec) { while (nextT < sec) { playStep(step, nextT); nextT += 60 / bpm / 4; step++; } }
