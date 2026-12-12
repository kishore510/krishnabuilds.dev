// Everything you hear, synthesised with Web Audio (the engine is Sudoku's,
// Solitaire's and Globe Quiz's). A slid tile is a wooden clack; a tile that
// lands in its place rings a glass note, its own note of the show's scale,
// so a picture coming together is a tune; a finished row or column strums
// its chord; a solved slide is the lantern's shutter and a fanfare. A song
// per show adds layers as the picture lights: pad and bell; then bass; then
// an arpeggio and percussion; then the tune.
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

const PENT = [0, 2, 4, 7, 9, 12, 14, 16, 19, 21, 24, 26, 28, 31, 33, 36];
let songKey = 0;
// tile v's note: reading order climbs the scale, wrapping every row
export const tileHz = (v, n) => { const i = v - 1, r = Math.floor(i / n), c = i % n; return hz(songKey + PENT[Math.min(PENT.length - 1, c + r * 2)] + 12); };
function clack(t, f, v) { noise(t, 'bandpass', f, 3, v, 0.001, 0.035, sfxBus); osc(t, 'sine', f * 0.5, f * 0.35, 0.04, v * 0.5, 0.001, 0.05, sfxBus); }
// a glass note: a struck pane, a clear tone and a high shimmer
function glass(t, f, v, d, send) {
  noise(t, 'bandpass', f * 6, 6, v * 0.2, 0.001, 0.015, sfxBus);
  osc(t, 'sine', f, 0, 0, v, 0.002, d, sfxBus, { send });
  osc(t, 'sine', f * 2.76, 0, 0, v * 0.22, 0.001, d * 0.4, sfxBus);
  osc(t, 'sine', f * 5.4, 0, 0, v * 0.07, 0.001, d * 0.2, sfxBus);
}

// ---------- effects ----------
export const sfx = {
  ui() { if (!AC) return; const t = T(); clack(t, 2600, 0.4); bell(t, hz(songKey + 31), 0.07, 0.15, sfxBus, 0.1); },
  // tiles slid: one wooden clack per tile, a touch apart, lower for bigger boards
  slide(k, n) {
    if (!AC) return; const t = T();
    for (let i = 0; i < k; i++) { const f = 1500 - n * 120 + Math.random() * 160; clack(t + i * 0.035, f, 1.1); osc(t + i * 0.035, 'triangle', 190 - n * 10, 140, 0.05, 0.42, 0.002, 0.07, sfxBus, { lp: 900 }); }
  },
  // a tile lit: its glass note
  lit(v, n, k) { if (!AC) return; const t = T() + 0.05 + (k || 0) * 0.07; glass(t, tileHz(v, n), 0.42, 1.1, 0.4); },
  // a tile knocked out of its place: a soft low note
  unlit() { if (!AC) return; const t = T() + 0.04; osc(t, 'sine', hz(songKey - 5), hz(songKey - 7), 0.15, 0.16, 0.004, 0.18, sfxBus); },
  // a row or column finished: its tiles strummed
  line(vals, n, k) {
    if (!AC) return; const t = T() + 0.22 + (k || 0) * 0.35;
    vals.forEach((v, i) => glass(t + i * 0.05, tileHz(v, n) * 2, 0.12, 0.8, 0.5));
  },
  nope() { if (!AC) return; const t = T(); osc(t, 'sine', 150, 70, 0.12, 0.5, 0.003, 0.14, sfxBus); noise(t, 'lowpass', 600, 0.7, 0.2, 0.002, 0.07, sfxBus); },
  // the lantern's shutter opening for a peek, and closing
  peek(on) { if (!AC) return; const t = T(); noise(t, 'bandpass', on ? 3200 : 2400, 2, 0.45, 0.002, 0.05, sfxBus); clack(t + 0.03, on ? 2000 : 1500, 0.3); if (on) osc(t, 'sine', hz(songKey + 24), 0, 0, 0.06, 0.05, 0.5, sfxBus, { send: 0.5 }); },
  hint() { if (!AC) return; const t = T(); bell(t, hz(songKey + 24), 0.16, 0.5, sfxBus, 0.5); bell(t + 0.09, hz(songKey + 31), 0.13, 0.7, sfxBus, 0.5); },
  toggle(on) { if (!AC) return; const t = T(); clack(t, on ? 3000 : 2200, 0.35); },
  // solved: the projector whirrs up, the shutter, then the picture's tune in one run and a chord
  solved(n) {
    if (!AC) return; const t = T() + 0.1; duck(4);
    noise(t, 'bandpass', 300, 1.5, 0.35, 0.3, 1.0, sfxBus, 0, 1400);
    osc(t, 'sawtooth', 55, 110, 1.0, 0.08, 0.2, 1.0, sfxBus, { lp: 500 });
    clack(t + 1.0, 2400, 0.6);
    const run = []; for (let v = 1; v < n * n; v++) run.push(v);
    run.forEach((v, i) => glass(t + 1.05 + i * (0.6 / run.length), tileHz(v, n) * 2, 0.1, 0.7, 0.5));
    const end = t + 1.75;
    [0, 4, 7, 12, 16].forEach((s, i) => { osc(end + i * 0.02, 'triangle', hz(songKey + s), 0, 0, 0.09, 0.02, 2.4, sfxBus, { send: 0.6 }); });
    bell(end, hz(songKey + 24), 0.2, 2.2, sfxBus, 0.7);
  },
  // a focus lens clicking into place on the result card (1-3)
  lens(k) { if (!AC) return; const t = T(); clack(t, 2800 + k * 300, 0.8); bell(t + 0.02, hz(songKey + 19 + k * 5), 0.3, 0.6, sfxBus, 0.5); },
  // the curtain: a velvet swish
  curtain() { if (!AC) return; const t = T(); noise(t, 'bandpass', 900, 0.7, 0.4, 0.25, 0.6, sfxBus, 0.2, 400); },
  open() { if (!AC) return; const t = T() + 0.3; [0, 4, 7, 11, 14, 19].forEach((s, i) => osc(t + i * 0.06, 'sine', hz(songKey + s + 24), 0, 0, 0.12, 0.002, 0.5, sfxBus, { send: 0.6 })); },
};

// ---------- songs ----------
// A loop per show, and one for the title. Four bars of chords; `tune` is a
// 64-step melody ('.' holds, '-' rests, digits index the scale); `perc`
// picks the percussion that comes in later.
const MAJ = [0, 2, 4, 5, 7, 9, 11, 12, 14, 16];
const PENTA = [0, 2, 4, 7, 9, 12, 14, 16, 19, 21];
const MIX = [0, 2, 4, 5, 7, 9, 10, 12, 14, 16];
const DOR = [0, 2, 3, 5, 7, 9, 10, 12, 14, 15];
const AEO = [0, 2, 3, 5, 7, 8, 10, 12, 14, 15];
const M = (r) => [r, r + 4, r + 7], m = (r) => [r, r + 3, r + 7], M7 = (r) => [r, r + 4, r + 7, r + 11], m7 = (r) => [r, r + 3, r + 7, r + 10], D7 = (r) => [r, r + 4, r + 7, r + 10], S4 = (r) => [r, r + 5, r + 7];
export const SONGS = {
  // the title: the lantern warming up, a slow waltz-ish sway
  title: { bpm: 76, key: 3, chords: [M(0), m(9), M(5), S4(7)], scale: MAJ, arp: 'box', perc: 'shaker', tune: '4...2.4.5...4...' + '2...1.2.0.......' + '4...5.7.8...7.5.' + '4.2.1...--------' },
  // The Kite: breezy and bright, a skipping tune
  kite: { bpm: 112, key: 7, chords: [M(0), M(5), M(7), M(0)], scale: PENTA, arp: 'pluck', perc: 'clave', tune: '0.2.4.4.5.4.2...' + '4.5.7...5.......' + '7.5.4.5.4.2.0.2.' + '4...2...0.......' },
  // The Lighthouse: a sea shanty's minor roll
  light: { bpm: 92, key: 2, chords: [m(0), M(8), M(3), M(10)], scale: AEO, arp: 'harp', perc: 'snare', tune: '0...2.3.4...3.2.' + '0.......--------' + '4...5.7.5.4.3.2.' + '3.2.0...--------' },
  // The Night Garden: hushed and dreamy
  garden: { bpm: 74, key: 9, chords: [m7(0), M7(3), m7(5), M(10)], scale: DOR, arp: 'box', perc: 'shaker', tune: '4...5...7...5...' + '4.3.2...--------' + '2...3...4...7...' + '5.4.3...--------' },
  // The Balloon: floating, open fifths, a lift in the chorus
  balloon: { bpm: 88, key: 0, chords: [M7(0), M(7), m(9), M7(5)], scale: MAJ, arp: 'harp', perc: 'shaker', tune: '2...4...7.......' + '8.7.5.4.5.......' + '4...5...7...9...' + '8.7.5.4.2.......' },
  // The Snow Train: a chugging rhythm and a homeward tune
  train: { bpm: 120, key: 5, chords: [M(0), m(4), M(5), D7(7)], scale: MIX, arp: 'pluck', perc: 'snare', tune: '7...5.4.5.7.8...' + '7.5.4...2.......' + '4.5.7.5.4.2.4...' + '2.1.0...--------' },
};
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
  song = SONGS[id] || SONGS.title; song.id = id; songMode = mode || 'game'; levelFn = getLevel || (() => 0);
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
  // percussion: a kick, and the song's own colour on top
  if (L >= 2 && !menu) {
    if (st === 0 || st === 8) osc(t, 'sine', 90, 50, 0.12, 0.25, 0.004, 0.22, musicBus);
    if (S.perc === 'shaker' && st % 2 === 1) noise(t, 'highpass', 6500, 0.7, st % 4 === 3 ? 0.05 : 0.03, 0.004, 0.05, musicBus);
    if (S.perc === 'clave' && [0, 3, 6, 10, 12].includes(st)) osc(t, 'sine', 2400, 0, 0, 0.05, 0.001, 0.04, musicBus, { send: 0.2 });
    if (S.perc === 'snare' && (st === 4 || st === 12 || st === 14)) noise(t, 'bandpass', 2200, 0.8, st === 14 ? 0.05 : 0.09, 0.002, 0.09, musicBus, 0.15);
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
