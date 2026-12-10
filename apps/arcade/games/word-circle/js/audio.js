// Everything you hear, synthesised with Web Audio: a soft pluck for each
// letter that climbs as the word grows, chimes for words, sparkles for bonus
// words, and a gentle song per stop on the road that adds layers as the board
// fills (pad and bells, then bass, then a music-box arpeggio and a soft
// pulse, then the tune).
export let AC = null;
const SFX_BOOST = 2.2, MUSIC_TRIM = 0.6; // effects sit above the music (peaks measured offline)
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
  musicLP = AC.createBiquadFilter(); musicLP.type = 'lowpass'; musicLP.frequency.value = 8000; musicLP.Q.value = 0.5; musicLP.connect(outGain);
  musicBus = AC.createGain(); musicBus.gain.value = musicVol * MUSIC_TRIM; musicBus.connect(musicLP);
  sfxBus = AC.createGain(); sfxBus.gain.value = sfxVol * SFX_BOOST; sfxBus.connect(outGain);
  noiseBuf = AC.createBuffer(1, AC.sampleRate * 2, AC.sampleRate);
  const nd = noiseBuf.getChannelData(0);
  for (let i = 0; i < nd.length; i++) nd[i] = Math.random() * 2 - 1;
  // a long soft hall
  const ir = AC.createBuffer(2, Math.floor(AC.sampleRate * 2.4), AC.sampleRate);
  for (let c = 0; c < 2; c++) { const d = ir.getChannelData(c); for (let i = 0; i < d.length; i++) d[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / d.length, 2.6); }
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
function bell(t, f, v, d, bus, send) { osc(t, 'sine', f, 0, 0, v, 0.002, d, bus, { send }); osc(t, 'sine', f * 2.01, 0, 0, v * 0.3, 0.001, d * 0.4, bus); osc(t, 'sine', f * 3.98, 0, 0, v * 0.08, 0.001, d * 0.2, bus); }
function pluck(t, f, v, d, bus, send) { osc(t, 'triangle', f, 0, 0, v, 0.003, d, bus, { lp: 3200, lp2: 900, send }); osc(t, 'sine', f * 2, 0, 0, v * 0.25, 0.002, d * 0.5, bus); }

// The letters climb a major pentatonic scale in the current song's key.
const PENT = [0, 2, 4, 7, 9, 12, 14, 16, 19, 21, 24];
let songKey = 0;

// ---------- effects ----------
export const sfx = {
  letter(i) { if (!AC) return; const t = T(); pluck(t, hz(songKey + PENT[Math.min(i, PENT.length - 1)] + 12), 0.7, 0.35, sfxBus, 0.25); },
  word(len, k) { if (!AC) return; const t = T() + 0.02; duck(0.6); [0, 4, 7, 12, 16].slice(0, Math.min(5, len - 1)).forEach((s, i) => bell(t + i * 0.055, hz(songKey + s + 12 + (k % 3) * 2), 0.17, 0.7, sfxBus, 0.35)); },
  bonus(rare) {
    if (!AC) return; const t = T() + 0.02;
    [24, 28, 31, 36].forEach((s, i) => bell(t + i * 0.045, hz(songKey + s), 0.15, 0.5, sfxBus, 0.5));
    if (rare) { [19, 24, 28, 31, 36, 40].forEach((s, i) => osc(t + 0.2 + i * 0.05, 'triangle', hz(songKey + s), 0, 0, 0.12, 0.004, 0.45, sfxBus, { send: 0.6 })); noise(t + 0.15, 'highpass', 7000, 0.7, 0.08, 0.05, 0.5, sfxBus, 0.5); }
  },
  again() { if (!AC) return; const t = T(); [0, 0.11].forEach((d) => osc(t + d, 'sine', hz(songKey + 7), 0, 0, 0.14, 0.004, 0.12, sfxBus)); },
  no() { if (!AC) return; const t = T(); osc(t, 'triangle', hz(songKey - 5), hz(songKey - 9), 0.2, 0.7, 0.005, 0.22, sfxBus, { lp: 900 }); noise(t, 'lowpass', 600, 0.8, 0.4, 0.003, 0.08, sfxBus); },
  shuffle() { if (!AC) return; const t = T(); noise(t, 'bandpass', 900, 1.2, 0.35, 0.05, 0.3, sfxBus, 0.2, 3000); for (let i = 0; i < 4; i++) pluck(t + 0.04 + i * 0.05, hz(songKey + PENT[(i * 3) % 7] + 12), 0.12, 0.2, sfxBus, 0.2); },
  hint() { if (!AC) return; const t = T(); [12, 19, 24].forEach((s, i) => bell(t + i * 0.07, hz(songKey + s + 12), 0.16, 0.6, sfxBus, 0.5)); },
  lens() { if (!AC) return; const t = T(); noise(t, 'bandpass', 2000, 2, 0.25, 0.08, 0.4, sfxBus, 0.4, 6000); [0, 7, 12, 19, 24].forEach((s, i) => bell(t + 0.1 + i * 0.05, hz(songKey + s + 12), 0.16, 0.6, sfxBus, 0.45)); },
  ink() { if (!AC) return; const t = T(); osc(t, 'sine', 900, 1500, 0.08, 0.1, 0.003, 0.1, sfxBus, { send: 0.2 }); },
  jar() { if (!AC) return; const t = T() + 0.1; [0, 4, 7, 12, 16, 19, 24].forEach((s, i) => bell(t + i * 0.06, hz(songKey + s + 12), 0.15, 0.5, sfxBus, 0.5)); },
  solve() {
    if (!AC) return; const t = T() + 0.15; duck(2.6);
    [0, 4, 7, 12, 7, 12, 16, 19, 24].forEach((s, i) => bell(t + i * 0.1, hz(songKey + s + 12), 0.24, i === 8 ? 1.6 : 0.45, sfxBus, 0.5));
    [0, 4, 7].forEach((s) => osc(t + 0.8, 'triangle', hz(songKey + s), 0, 0, 0.1, 0.3, 1.6, sfxBus, { send: 0.5 }));
  },
  newTiles() { if (!AC) return; const t = T() + 0.3; [0, 4, 7, 11, 14, 19].forEach((s, i) => osc(t + i * 0.06, 'sine', hz(s + 24), 0, 0, 0.12, 0.002, 0.5, sfxBus, { send: 0.6 })); },
  ui() { if (!AC) return; const t = T(); bell(t, hz(19), 0.14, 0.15, sfxBus, 0.1); },
  nope() { if (!AC) return; const t = T(); osc(t, 'square', 200, 150, 0.1, 0.06, 0.003, 0.12, sfxBus, { lp: 1200 }); },
};

// ---------- songs ----------
// A gentle loop per stop. Four bars of chords (semitones from the key);
// `tune` is a 64-step melody ('.' holds, '-' rests, digits index the scale).
// level 0: pad and a bell on each bar      1 (a quarter of the board): + bass
// level 2 (half): + music-box arpeggio and a soft pulse    3 (four fifths): + the tune
const MAJ = [0, 2, 4, 5, 7, 9, 11, 12, 14, 16];
const PENTA = [0, 2, 4, 7, 9, 12, 14, 16, 19, 21];
const MIN = [0, 2, 3, 5, 7, 8, 10, 12, 14, 15];
const M = (r) => [r, r + 4, r + 7], m = (r) => [r, r + 3, r + 7], M7 = (r) => [r, r + 4, r + 7, r + 11], m7 = (r) => [r, r + 3, r + 7, r + 10];
export const SONGS = {
  meadow: { bpm: 84, key: 5, chords: [M(0), M(5), m(9), M(7)], scale: PENTA, arp: 'box', tune: '4...5.4.2...----' + '3.4.5...4.......' + '4...5.7.8...7...' + '5.4.2.1.2.......' },
  harbour: { bpm: 88, key: 2, chords: [M7(0), m7(9), M7(5), M(7)], scale: MAJ, arp: 'harp', tune: '4.5.6.7.6...4...' + '5.4.3.2.3.......' + '4.5.6.8.7...6...' + '4.3.2.1.0.......' },
  town: { bpm: 80, key: 9, chords: [m(0), M(8), M(3), M(10)], scale: MIN, arp: 'box', tune: '4...3.2.3...0...' + '2.3.4...2.......' + '4...5.6.7...6...' + '4.3.2.1.2.......' },
  wood: { bpm: 76, key: 7, chords: [M(0), m(4), M(5), M(0)], scale: PENTA, arp: 'harp', tune: '2...4...5...4...' + '2.1.0...--------' + '4...5...7...8...' + '7.5.4...--------' },
  dunes: { bpm: 90, key: 4, chords: [m(0), m(5), M(8), M(7)], scale: MIN, arp: 'pluck', tune: '4.4.5.4.3...2...' + '3.3.4.3.2.......' + '4.5.6.7.6.5.4...' + '3.2.1.2.0.......' },
  lagoon: { bpm: 86, key: 0, chords: [M7(0), M7(5), m7(2), M(7)], scale: MAJ, arp: 'harp', tune: '7...6.4.5...----' + '4.2.4.5.4.......' + '7...8.9.7...5...' + '6.5.4.2.4.......' },
  snow: { bpm: 72, key: 10, chords: [M(0), M(7), m(9), M(5)], scale: PENTA, arp: 'box', tune: '5...4...2...4...' + '5.......--------' + '6...5...4...2...' + '4.......--------' },
  aurora: { bpm: 70, key: 1, chords: [m7(0), M7(8), M7(3), m7(5)], scale: MIN, arp: 'pluck', tune: '7...6...4...3...' + '4.......--------' + '5...6...7...9...' + '7.......--------' },
};
SONGS.title = Object.assign({}, SONGS.meadow, { bpm: 78 });
SONGS.daily = Object.assign({}, SONGS.harbour, { key: 7, bpm: 84 });
function parseTune(song) {
  if (song._tune) return song._tune;
  const out = {}; let last = null;
  [...song.tune].forEach((ch, i) => {
    if (ch === '.') { if (last) last[1] += 1; return; }
    if (ch === '-') { last = null; return; }
    last = [song.scale[+ch], 1]; out[i] = last;
  });
  return (song._tune = out);
}

let nextT = 0, step = 0, schedTimer = null, song = null, songMode = 'none', levelFn = () => 0, bpm = 80;
const beats = [];
export function getSongMode() { return songMode; }
export function songId() { return song ? song.id : null; }
export function startSong(id, mode, getLevel) {
  if (!AC) return;
  song = SONGS[id] || SONGS.meadow; song.id = id; songMode = mode || 'game'; levelFn = getLevel || (() => 0);
  songKey = song.key; bpm = song.bpm; nextT = AC.currentTime + 0.1; step = 0; beats.length = 0;
  clearInterval(schedTimer); schedTimer = setInterval(schedule, 25); schedule();
  musicBus.gain.cancelScheduledValues(0); musicBus.gain.value = musicVol * MUSIC_TRIM * (mode === 'menu' ? 0.75 : 1);
}
export function stopSong() { clearInterval(schedTimer); schedTimer = null; songMode = 'none'; }
export function fadeSong(sec) { if (!musicBus) return; musicBus.gain.setTargetAtTime(0.0001, AC.currentTime, sec / 3); setTimeout(stopSong, sec * 1000); }
export function duck(sec) { if (!musicLP) return; const t = AC.currentTime; musicLP.frequency.cancelScheduledValues(t); musicLP.frequency.setTargetAtTime(900, t, 0.04); musicLP.frequency.setTargetAtTime(8000, t + sec, 0.4); }
// 1 on the beat, falling to 0 before the next one
export function pulse() {
  if (!AC || songMode === 'none' || beats.length < 2) return 0;
  const now = AC.currentTime - (AC.outputLatency || 0);
  for (let i = beats.length - 1; i >= 0; i--) if (beats[i] <= now) return Math.max(0, 1 - (now - beats[i]) / (60 / bpm));
  return 0;
}
function schedule() {
  if (!AC || suspendedByGame) return;
  const ahead = AC.currentTime + 0.2;
  while (nextT < ahead) { playStep(step, nextT); nextT += 60 / bpm / 4; step++; }
}
function playStep(s, t) {
  if (songMode === 'none') return;
  const st = s % 16, bar = Math.floor(s / 16) % 4, menu = songMode === 'menu';
  if (st % 4 === 0) { beats.push(t); if (beats.length > 8) beats.shift(); }
  const L = menu ? 2 : levelFn(), S = song, key = S.key, ch = S.chords[bar], sp = 60 / bpm / 4, barLen = sp * 16;
  // pad: the chord held through the bar, soft and wide
  if (st === 0) ch.forEach((n, i) => {
    osc(t, 'sawtooth', hz(key + n - 12), 0, 0, 0.05, 0.6, barLen * 0.95, musicBus, { lp: 900, q: 0.4, det: i % 2 ? 7 : -7, send: 0.5 });
    osc(t, 'sine', hz(key + n), 0, 0, 0.06, 0.5, barLen * 0.9, musicBus, { send: 0.3 });
  });
  // a bell on the bar
  if (st === 0) bell(t, hz(key + ch[0] + 24), 0.09, 1.6, musicBus, 0.6);
  // bass
  if ((L >= 1 || menu) && (st === 0 || st === 10)) {
    const f = hz(key + ch[0] - 24 + (st === 10 ? 7 : 0));
    osc(t, 'triangle', f, 0, 0, 0.26, 0.01, sp * (st === 0 ? 7 : 5), musicBus, { lp: 600 });
  }
  // arpeggio
  if (L >= 2 && st % 2 === 0) {
    const n = ch[(st / 2) % ch.length] + (st >= 8 ? 12 : 0), f = hz(key + n + 12);
    if (S.arp === 'box') bell(t, f * 2, 0.04, 0.5, musicBus, 0.4);
    else if (S.arp === 'harp') pluck(t, f, 0.06, 0.6, musicBus, 0.45);
    else osc(t, 'square', f, 0, 0, 0.018, 0.003, 0.18, musicBus, { lp: 1800, send: 0.4 });
  }
  // a soft pulse: brushed kick and a shaker
  if (L >= 2 && !menu) {
    if (st === 0 || st === 8) osc(t, 'sine', 90, 50, 0.12, 0.25, 0.004, 0.22, musicBus);
    if (st % 4 === 2) noise(t, 'highpass', 6500, 0.7, 0.05, 0.004, 0.05, musicBus);
  }
  // the tune
  if (L >= 3 || (menu && bar >= 2)) {
    const ln = parseTune(S)[(s % 64)];
    if (ln) {
      const f = hz(key + ln[0] + 12), d = ln[1] * sp * 0.95, v = menu ? 0.045 : 0.075;
      osc(t, 'triangle', f, 0, 0, v, 0.015, d, musicBus, { vib: ln[1] >= 4, vibF: 5, vibD: 0.01, send: 0.5 });
      osc(t, 'sine', f * 2, 0, 0, v * 0.25, 0.015, d, musicBus);
    }
  }
}

// For the offline level check only: schedule the song up to `sec` seconds.
export function scheduleTo(sec) { while (nextT < sec) { playStep(step, nextT); nextT += 60 / bpm / 4; step++; } }
