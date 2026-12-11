// Everything you hear, synthesised with Web Audio: munches pitched by plant,
// molts, the robin's chirp and peck, the twig's chime, the chrysalis and the
// butterfly's flourish, and a garden waltz that adds a layer with each instar.
export let AC = null;
const SFX_BOOST = 2.4, MUSIC_TRIM = 0.9; // effects sit above the music (peaks measured offline)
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
  // a small garden: a short, soft tail
  const ir = AC.createBuffer(2, Math.floor(AC.sampleRate * 0.9), AC.sampleRate);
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
// a munch: two crunchy bites and a pitched note (a scale step per leaf in a row)
const PLANT_NOTE = { nettle: 0, cabbage: -5, grass: 4, trefoil: 7, garlic: 2, holly: 9, thistle: 5, buckthorn: 11, carrot: 12 };
export const sfx = {
  munch(kind, n, fresh) {
    if (!AC) return; const t = T();
    noise(t, 'bandpass', 2600, 1.4, 0.8, 0.002, 0.04, sfxBus); noise(t + 0.07, 'bandpass', 2000, 1.4, 0.65, 0.002, 0.05, sfxBus);
    osc(t, 'sine', 180, 90, 0.06, 0.85, 0.002, 0.07, sfxBus);
    const s = PLANT_NOTE[kind] || 0, step = [0, 2, 4, 7, 9, 12, 14, 16][Math.min(7, n % 8)];
    osc(t + 0.03, 'triangle', hz(s + step + 12), 0, 0, 0.22, 0.003, 0.14, sfxBus, { send: 0.2 });
    if (fresh) [0, 7, 12].forEach((d, i) => bell(t + 0.08 + i * 0.04, hz(s + d + 24), 0.1, 0.25, sfxBus, 0.35));
  },
  sprout() { if (!AC) return; const t = T(); osc(t, 'sine', 500, 900, 0.08, 0.08, 0.004, 0.1, sfxBus, { send: 0.2 }); },
  wilt() { if (!AC) return; const t = T(); noise(t, 'highpass', 3500, 0.7, 0.1, 0.02, 0.2, sfxBus, 0, 1500); },
  molt(n) {
    if (!AC) return; const t = T(); duck(0.8);
    noise(t, 'bandpass', 900, 0.8, 0.3, 0.08, 0.3, sfxBus, 0.3, 4000);
    [0, 4, 7, 12, 16].forEach((s, i) => bell(t + 0.1 + i * 0.06, hz(s + 12 + n * 2), 0.16, 0.4, sfxBus, 0.45));
  },
  // the robin: a sharp "tic tic" as its shadow falls
  shadow() { if (!AC) return; const t = T(); [0, 0.13, 0.26].forEach((d) => osc(t + d, 'sine', 3800, 2900, 0.03, 0.19, 0.002, 0.05, sfxBus, { send: 0.3 })); osc(t + 0.4, 'sine', 2600, 4200, 0.12, 0.12, 0.01, 0.12, sfxBus, { send: 0.3 }); },
  peck(lost) {
    if (!AC) return; const t = T();
    noise(t, 'lowpass', 1800, 0.8, 0.35, 0.005, 0.18, sfxBus, 0.1, 400); // wings
    osc(t + 0.05, 'square', 1400, 700, 0.03, 0.14, 0.001, 0.04, sfxBus, { lp: 3000 }); osc(t + 0.05, 'sine', 300, 120, 0.05, 0.42, 0.002, 0.08, sfxBus);
    if (lost) [5, 3, 0].forEach((s, i) => osc(t + 0.14 + i * 0.07, 'triangle', hz(s + 7), 0, 0, 0.14, 0.004, 0.12, sfxBus));
  },
  flyoff() { if (!AC) return; const t = T(); noise(t, 'bandpass', 1200, 1, 0.22, 0.01, 0.3, sfxBus, 0.1, 3000); osc(t + 0.1, 'sine', 3000, 4400, 0.1, 0.06, 0.01, 0.1, sfxBus, { send: 0.3 }); },
  twig() { if (!AC) return; const t = T(); [0, 7, 12, 19].forEach((s, i) => osc(t + i * 0.09, 'sine', hz(s + 12), 0, 0, 0.18, 0.002, 0.5, sfxBus, { send: 0.5 })); osc(t, 'sine', 160, 120, 0.1, 0.4, 0.002, 0.12, sfxBus); },
  turn() { if (!AC) return; const t = T(); osc(t, 'sine', 900, 700, 0.03, 0.05, 0.002, 0.03, sfxBus); },
  // the end of a life
  bump() { if (!AC) return; const t = T(); duck(2); osc(t, 'sine', 140, 50, 0.2, 1, 0.002, 0.3, sfxBus, { send: 0.2 }); noise(t, 'lowpass', 600, 0.8, 0.5, 0.002, 0.15, sfxBus); [7, 4, 0, -5].forEach((s, i) => osc(t + 0.25 + i * 0.16, 'triangle', hz(s), 0, 0, 0.16, 0.004, i === 3 ? 0.6 : 0.16, sfxBus, { send: 0.3 })); },
  knot() { if (!AC) return; const t = T(); duck(2); osc(t, 'sawtooth', 300, 900, 0.15, 0.14, 0.004, 0.2, sfxBus, { lp: 2200, vib: true, vibF: 22, vibD: 0.05 }); [7, 4, 0, -5].forEach((s, i) => osc(t + 0.25 + i * 0.16, 'triangle', hz(s), 0, 0, 0.16, 0.004, i === 3 ? 0.6 : 0.16, sfxBus, { send: 0.3 })); },
  snatched() { if (!AC) return; const t = T(); duck(2); sfx.peck(0); osc(t + 0.15, 'sine', 3000, 4800, 0.2, 0.1, 0.01, 0.2, sfxBus, { send: 0.4 }); [7, 4, 0, -5].forEach((s, i) => osc(t + 0.35 + i * 0.16, 'triangle', hz(s), 0, 0, 0.16, 0.004, i === 3 ? 0.6 : 0.16, sfxBus, { send: 0.3 })); },
  // spinning the chrysalis, then the butterfly
  pupate() { if (!AC) return; const t = T(); duck(3); for (let i = 0; i < 10; i++) osc(t + i * 0.07, 'sine', hz(12 + i * 2), 0, 0, 0.08, 0.004, 0.25, sfxBus, { send: 0.5 }); noise(t, 'bandpass', 3000, 2, 0.15, 0.3, 0.5, sfxBus, 0.4, 6000); },
  wiggle() { if (!AC) return; const t = T(); osc(t, 'sine', 220, 260, 0.05, 0.2, 0.004, 0.08, sfxBus); noise(t, 'bandpass', 1500, 2, 0.12, 0.003, 0.06, sfxBus); },
  emerge() {
    if (!AC) return; const t = T();
    noise(t, 'highpass', 2500, 0.7, 0.3, 0.004, 0.25, sfxBus, 0.3);
    [0, 4, 7, 12, 16, 19, 24].forEach((s, i) => bell(t + 0.1 + i * 0.07, hz(s + 12), 0.2, 0.8, sfxBus, 0.6));
    [0, 4, 7].forEach((s) => osc(t + 0.6, 'triangle', hz(s), 0, 0, 0.1, 0.2, 1.4, sfxBus, { send: 0.5, vib: true }));
  },
  best() { if (!AC) return; const t = T() + 0.2; [0, 4, 7, 12, 16, 19].forEach((s, i) => osc(t + i * 0.08, 'triangle', hz(s + 14), 0, 0, 0.13, 0.004, 0.3, sfxBus, { send: 0.45 })); },
  ui() { if (!AC) return; const t = T(); bell(t, hz(19), 0.14, 0.12, sfxBus, 0.1); },
  pick() { if (!AC) return; const t = T(); [0, 7].forEach((s, i) => bell(t + i * 0.05, hz(s + 19), 0.14, 0.2, sfxBus, 0.2)); },
  no() { if (!AC) return; const t = T(); osc(t, 'square', 200, 150, 0.1, 0.08, 0.003, 0.12, sfxBus, { lp: 1200 }); },
};

// ---------- the song ----------
// A garden waltz in 3/4 (twelve sixteenths a bar). Layers follow the instar:
// 0 a plucked bass and a soft brush; 1 + harp chords; 2 + a glockenspiel tune;
// 3 + a flute; 4 + strings under it all and a shaker. It speeds up a little
// with each instar (`bpmFn`). The robin's shadow muffles it (`duck`).
const MAJ = [0, 2, 4, 5, 7, 9, 11, 12, 14, 16, 17, 19];
const maj = (r) => [r, r + 4, r + 7], min = (r) => [r, r + 3, r + 7];
export const SONGS = {
  garden: { key: 5, chords: [maj(0), min(9), maj(5), maj(7), maj(0), min(4), maj(5), maj(7)], scale: MAJ,
    // one char per eighth note, six a bar, eight bars
    tune: '4.5.7.' + '5...4.' + '2.4.5.' + '4.....' + '4.5.7.' + '9.7.5.' + '4.2.1.' + '0.....',
    flute: '7.....' + '9...7.' + '5.....' + '6...4.' + '7.....' + '11...9.' + '7...8.' + '7.....' },
};
SONGS.title = SONGS.garden;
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
const BAR = 12, LOOP = BAR * 8;
let nextT = 0, step = 0, schedTimer = null, song = null, songMode = 'none', levelFn = () => 0, bpmFn = () => 96, bpm = 96;
const beats = [];
export function getSongMode() { return songMode; }
export function startSong(id, mode, getLevel, getBpm) {
  if (!AC) return;
  song = SONGS[id] || SONGS.garden; songMode = mode || 'game'; levelFn = getLevel || (() => 0); bpmFn = getBpm || (() => 96);
  bpm = bpmFn(); nextT = AC.currentTime + 0.1; step = 0; beats.length = 0;
  clearInterval(schedTimer); schedTimer = setInterval(schedule, 25); schedule();
  musicBus.gain.cancelScheduledValues(0); musicBus.gain.value = musicVol * MUSIC_TRIM * (mode === 'menu' ? 0.7 : 1);
}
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
    playStep(step, nextT); nextT += 60 / bpm / 4; step++;
  }
}
function harp(t, f, v, d) { osc(t, 'triangle', f, 0, 0, v, 0.002, d, musicBus, { lp: 4200, lp2: 900, q: 1, send: 0.3 }); }
function glock(t, f, v) { osc(t, 'sine', f, 0, 0, v, 0.002, 0.5, musicBus, { send: 0.35 }); osc(t, 'sine', f * 2.76, 0, 0, v * 0.25, 0.001, 0.12, musicBus); }
function playStep(s, t) {
  if (songMode === 'none') return;
  const st = s % BAR, bar = Math.floor(s / BAR) % 8, menu = songMode === 'menu';
  if (st % 4 === 0) { beats.push(t); if (beats.length > 8) beats.shift(); }
  const L = menu ? 2 : levelFn(), S = song, key = S.key, ch = S.chords[bar], sp = 60 / bpm / 4;
  // bass on one, a soft brush on two and three
  if (st === 0) { const f = hz(key + ch[0] - 24); osc(t, 'triangle', f, 0, 0, 0.3, 0.003, sp * 5, musicBus, { lp: 800, q: 2 }); osc(t, 'sine', f / 2, 0, 0, 0.14, 0.003, sp * 5, musicBus); osc(t, 'sine', 110, 50, 0.1, 0.18, 0.002, 0.16, musicBus); }
  if (st === 8 && L >= 1) osc(t, 'triangle', hz(key + ch[2] - 24), 0, 0, 0.18, 0.003, sp * 3, musicBus, { lp: 800 });
  if (st === 4 || st === 8) noise(t, 'bandpass', 3000, 0.8, 0.06, 0.01, 0.09, musicBus, 0.1);
  // harp chords on two and three
  if (L >= 1 && (st === 4 || st === 8)) ch.forEach((n, i) => harp(t + i * 0.012, hz(key + n), 0.045, sp * 3));
  // shaker
  if (L >= 4 && st % 2 === 0) noise(t, 'highpass', 7000, 0.9, st % 4 === 0 ? 0.05 : 0.025, 0.003, 0.04, musicBus);
  // strings: the chord held through the bar
  if (L >= 4 && st === 0) ch.forEach((n) => osc(t, 'sawtooth', hz(key + n), 0, 0, 0.018, 0.25, sp * 11, musicBus, { lp: 1600, det: (n % 2 ? 6 : -6), send: 0.4 }));
  // the glockenspiel tune
  if (L >= 2 || menu) { const n = parse(S, 'tune')[s % LOOP]; if (n) glock(t, hz(key + n[0] + 12), menu ? 0.06 : 0.085); }
  // the flute
  if (L >= 3 || (menu && bar >= 4)) {
    const n = parse(S, 'flute')[s % LOOP];
    if (n) osc(t, 'sine', hz(key + n[0] + 12), 0, 0, menu ? 0.04 : 0.06, 0.05, n[1] * sp * 0.92, musicBus, { vib: n[1] >= 4, vibF: 5, vibD: 0.012, send: 0.45 });
  }
}

// For the offline level check only: schedule the song up to `sec` seconds.
export function scheduleTo(sec) { while (nextT < sec) { playStep(step, nextT); nextT += 60 / bpm / 4; step++; } }
