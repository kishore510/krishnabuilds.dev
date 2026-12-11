// Everything you hear, synthesised with Web Audio: the clack of a tile set
// down (pitched by how high it lands), the kiln's whoosh and a chime chord
// when rows fire, gold pouring into a seam, the ash's rumble, and a song per
// kiln that adds a layer with each step of heat (and one more on a streak).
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
  // a tiled workshop: a bright, middling tail
  const ir = AC.createBuffer(2, Math.floor(AC.sampleRate * 1.3), AC.sampleRate);
  for (let c = 0; c < 2; c++) { const d = ir.getChannelData(c); for (let i = 0; i < d.length; i++) d[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / d.length, 2.6); }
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
// a glazed-tile ring: a sine with a bright, quickly fading partial
function bell(t, f, v, d, bus, send) { osc(t, 'sine', f, 0, 0, v, 0.002, d, bus, { send }); osc(t, 'sine', f * 2.76, 0, 0, v * 0.28, 0.001, d * 0.3, bus); }
const PENTA = [0, 2, 4, 7, 9, 12, 14, 16, 19, 21, 24];

// ---------- effects ----------
export const sfx = {
  // lifting a piece out of the tray
  lift() { if (!AC) return; const t = T(); bell(t, hz(19), 0.35, 0.1, sfxBus, 0.1); noise(t, 'bandpass', 3000, 2, 0.25, 0.002, 0.03, sfxBus); },
  turn() { if (!AC) return; const t = T(); osc(t, 'triangle', 1500, 1100, 0.03, 0.45, 0.001, 0.04, sfxBus); noise(t + 0.03, 'bandpass', 4200, 3, 0.3, 0.001, 0.025, sfxBus); },
  // the column under the finger changed
  slide() { if (!AC) return; const t = T(); osc(t, 'sine', 2400, 2000, 0.02, 0.1, 0.001, 0.02, sfxBus); },
  // a tile set down: a ceramic clack, higher the higher it lands
  land(row, n) {
    if (!AC) return; const t = T(), up = Math.max(0, 11 - row);
    noise(t, 'bandpass', 2400 + up * 120, 2.5, 1.05, 0.001, 0.035, sfxBus);
    osc(t, 'sine', 210 + up * 9, 90, 0.07, 1.15, 0.002, 0.09, sfxBus);
    bell(t + 0.01, hz(PENTA[Math.min(10, Math.floor(up / 1.2))] + 12), 0.2, 0.18, sfxBus, 0.15);
    if (n >= 5) osc(t, 'sine', 90, 50, 0.1, 0.5, 0.002, 0.14, sfxBus);
  },
  no() { if (!AC) return; const t = T(); osc(t, 'square', 180, 130, 0.12, 0.35, 0.003, 0.13, sfxBus, { lp: 1000 }); },
  // rows fire: a kiln whoosh, then a chime chord that climbs with the rows and the streak
  fire(n, streak, sets) {
    if (!AC) return; const t = T();
    noise(t, 'bandpass', 500, 0.7, 0.5, 0.03, 0.4, sfxBus, 0.2, 2600);
    osc(t, 'sine', 120, 60, 0.25, 0.6, 0.004, 0.25, sfxBus);
    const base = Math.min(12, (streak || 1) - 1) * 2;
    const chord = [0, 4, 7, 12, 16, 19, 24].slice(0, 2 + Math.min(5, n));
    chord.forEach((s, i) => bell(t + 0.05 + i * 0.045, hz(s + base + 7), 0.17, 0.7, sfxBus, 0.4));
    if (sets) [24, 28, 31, 36].forEach((s, i) => bell(t + 0.3 + i * 0.05, hz(s + base), 0.12, 0.5, sfxBus, 0.5));
    if (n >= 3) { duck(0.6); osc(t + 0.1, 'triangle', hz(base - 12), 0, 0, 0.17, 0.02, 0.9, sfxBus, { send: 0.4 }); }
  },
  // shards scatter as a row breaks up
  shards() { if (!AC) return; const t = T(); for (let i = 0; i < 5; i++) noise(t + i * 0.025 + Math.random() * 0.02, 'highpass', 4000 + Math.random() * 3000, 1, 0.12, 0.001, 0.04, sfxBus); },
  gold() { if (!AC) return; const t = T(); [0, 4, 7, 11, 14].forEach((s, i) => bell(t + i * 0.06, hz(s + 24), 0.11, 0.6, sfxBus, 0.5)); },
  arm() { if (!AC) return; const t = T(); [7, 12].forEach((s, i) => bell(t + i * 0.05, hz(s + 19), 0.12, 0.25, sfxBus, 0.3)); },
  // gold pours into a row's gaps
  mend(n) {
    if (!AC) return; const t = T();
    for (let i = 0; i < 9; i++) osc(t + i * 0.035, 'sine', hz(PENTA[i] + 19), 0, 0, 0.18, 0.002, 0.25, sfxBus, { send: 0.5 });
    noise(t, 'bandpass', 5000, 3, 0.16, 0.1, 0.4, sfxBus, 0.4, 9000);
  },
  heat(h) {
    if (!AC) return; const t = T(); duck(1);
    noise(t, 'lowpass', 300, 0.8, 0.4, 0.15, 0.9, sfxBus, 0.3, 2200);
    osc(t + 0.1, 'sine', hz(-17 + h), 0, 0, 0.32, 0.005, 1.6, sfxBus, { send: 0.5 });
    osc(t + 0.1, 'sine', hz(-17 + h) * 2.4, 0, 0, 0.13, 0.005, 0.8, sfxBus, { send: 0.5 });
    [0, 7, 12, 16].forEach((s, i) => bell(t + 0.3 + i * 0.07, hz(s + 12 + h * 2), 0.14, 0.5, sfxBus, 0.5));
  },
  // the ash count's last ticks
  tick(n) { if (!AC) return; const t = T(); osc(t, 'sine', n <= 1 ? 1300 : 1000, 0, 0, 0.45, 0.001, 0.05, sfxBus); },
  ash() { if (!AC) return; const t = T(); noise(t, 'lowpass', 220, 1, 0.9, 0.05, 0.5, sfxBus, 0.15, 900); osc(t, 'sine', 70, 40, 0.4, 0.7, 0.01, 0.45, sfxBus); noise(t + 0.2, 'bandpass', 1800, 1.2, 0.12, 0.05, 0.3, sfxBus); },
  warn() { if (!AC) return; const t = T(); [0, 0.16].forEach((d) => osc(t + d, 'triangle', 520, 0, 0, 0.12, 0.004, 0.1, sfxBus)); },
  // the end
  overflow() { if (!AC) return; const t = T(); duck(3); noise(t, 'lowpass', 900, 0.8, 1.3, 0.002, 0.6, sfxBus, 0.3, 200); [7, 4, 0, -5].forEach((s, i) => osc(t + 0.35 + i * 0.17, 'triangle', hz(s), 0, 0, 0.26, 0.004, i === 3 ? 0.7 : 0.16, sfxBus, { send: 0.3 })); },
  cool() { if (!AC) return; const t = T(); duck(3); noise(t, 'highpass', 1500, 0.7, 0.25, 0.2, 1, sfxBus, 0.2, 5000); [4, 2, 0, -3].forEach((s, i) => osc(t + 0.2 + i * 0.2, 'triangle', hz(s), 0, 0, 0.15, 0.004, i === 3 ? 0.8 : 0.18, sfxBus, { send: 0.4 })); },
  best() { if (!AC) return; const t = T() + 0.2; [0, 4, 7, 12, 16, 19].forEach((s, i) => osc(t + i * 0.08, 'triangle', hz(s + 14), 0, 0, 0.13, 0.004, 0.3, sfxBus, { send: 0.45 })); },
  // a Courtyard room finished
  room() { if (!AC) return; const t = T(); [0, 4, 7, 12].forEach((s, i) => bell(t + i * 0.12, hz(s + 12), 0.18, 0.9, sfxBus, 0.6)); [0, 4, 7].forEach((s) => osc(t + 0.5, 'triangle', hz(s), 0, 0, 0.1, 0.2, 1.4, sfxBus, { send: 0.5, vib: true })); },
  lay() { if (!AC) return; const t = T(); noise(t, 'bandpass', 3200, 3, 0.1, 0.001, 0.02, sfxBus); },
  ui() { if (!AC) return; const t = T(); bell(t, hz(19), 0.14, 0.12, sfxBus, 0.1); },
  pick() { if (!AC) return; const t = T(); [0, 7].forEach((s, i) => bell(t + i * 0.05, hz(s + 19), 0.14, 0.2, sfxBus, 0.2)); },
};

// ---------- the songs ----------
// One per kiln. Sixteen steps a bar (twelve for the waltz), eight bars.
// Layers: 0 bass and a soft hand drum; 1 + chords; 2 + the tune; 3 + the
// counter-line and fuller drums; 4 + a pad and a shaker. The level is the
// kiln's heat, plus one while a streak runs (`levelFn`).
const MAJ = [0, 2, 4, 5, 7, 9, 11, 12, 14, 16, 17, 19, 21];
const MIN = [0, 2, 3, 5, 7, 8, 10, 12, 14, 15, 17, 19, 20];
const DOR = [0, 2, 3, 5, 7, 9, 10, 12, 14, 15, 17, 19, 21];
const maj = (r) => [r, r + 4, r + 7], min = (r) => [r, r + 3, r + 7], sus = (r) => [r, r + 5, r + 7];
// tune strings: one token per eighth note (scale degrees; '.' holds, '-' rests)
export const SONGS = {
  terracotta: { key: 2, bar: 16, bpm: 100, scale: MAJ, lead: 'marimba', chords: [maj(0), maj(5), min(9), maj(7), maj(0), min(4), maj(5), maj(7)],
    tune: '4.5.7.4.' + '5...3...' + '2.4.5.7.' + '6.......' + '7.9.7.5.' + '4...2...' + '3.2.1.2.' + '0.......',
    alt: '0...2...' + '3...1...' + '0...2...' + '4...3...' + '4...5...' + '2...0...' + '1...4...' + '2.......',
    drum: 'x..x..x.x..x..x.' },
  harbour: { key: 0, bar: 16, bpm: 112, scale: MAJ, lead: 'flute', chords: [maj(0), min(2), min(4), maj(5), maj(0), min(9), min(2), maj(7)],
    tune: '7...6.4.' + '5...2...' + '4.5.7.9.' + '7.......' + '9...8.7.' + '5...4.2.' + '3.4.5.6.' + '4.......',
    alt: '2.......' + '3.......' + '4.......' + '5.......' + '4.......' + '2.......' + '1.......' + '4.......',
    drum: 'x..x..x...x..x..' },
  grove: { key: 7, bar: 12, bpm: 104, scale: MAJ, lead: 'mandolin', chords: [maj(0), maj(0), maj(5), maj(0), min(9), maj(5), maj(7), maj(0)],
    tune: '4.5.7.' + '9.7.5.' + '5.6.8.' + '7.....' + '9.8.7.' + '5.4.3.' + '4.5.6.' + '4.....',
    alt: '2.....' + '2.....' + '3.....' + '2.....' + '2.....' + '1.....' + '1.....' + '0.....',
    drum: 'x...x...x...' },
  ember: { key: 9, bar: 16, bpm: 120, scale: MIN, lead: 'reed', chords: [min(0), min(0), maj(8), maj(10), min(0), min(5), maj(3), maj(7)],
    tune: '4.4.5.4.' + '2...0...' + '4.5.7.5.' + '4.......' + '7.7.8.7.' + '5...4...' + '2.4.5.4.' + '2.......',
    alt: '0.......' + '0.......' + '-.......' + '1.......' + '2.......' + '3.......' + '2.......' + '4.......',
    drum: 'x.x...x.x.x...x.' },
  moon: { key: 4, bar: 16, bpm: 84, scale: DOR, lead: 'glass', chords: [min(0), sus(5), min(0), maj(10), min(0), sus(5), maj(3), maj(10)],
    tune: '7.......' + '6...4...' + '5.......' + '4...2...' + '4...5...' + '7...9...' + '8.......' + '7.......',
    alt: '2...4...' + '3...1...' + '2...4...' + '1.......' + '2...4...' + '3...4...' + '3...2...' + '1.......',
    drum: 'x.......x.......' },
};
SONGS.title = SONGS.terracotta;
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
let nextT = 0, step = 0, schedTimer = null, song = null, songMode = 'none', levelFn = () => 0, bpm = 100;
const beats = [];
export function getSongMode() { return songMode; }
export function startSong(id, mode, getLevel) {
  if (!AC) return;
  song = SONGS[id] || SONGS.terracotta; songMode = mode || 'game'; levelFn = getLevel || (() => 0);
  bpm = song.bpm; nextT = AC.currentTime + 0.1; step = 0; beats.length = 0;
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
  while (nextT < ahead) { playStep(step, nextT); nextT += 60 / bpm / 4; step++; }
}
// instruments
function pluck(t, f, v, d) { osc(t, 'triangle', f, 0, 0, v, 0.002, d, musicBus, { lp: 3800, lp2: 700, q: 1.2, send: 0.25 }); }
function lead(kind, t, f, v, len) {
  if (kind === 'marimba') { osc(t, 'sine', f, 0, 0, v, 0.002, 0.32, musicBus, { send: 0.25 }); osc(t, 'sine', f * 4, 0, 0, v * 0.18, 0.001, 0.06, musicBus); }
  else if (kind === 'flute') osc(t, 'sine', f, 0, 0, v * 0.75, 0.04, len * 0.9, musicBus, { vib: len > 0.3, vibF: 5, vibD: 0.01, send: 0.45 });
  else if (kind === 'mandolin') { const n = Math.max(1, Math.round(len / 0.09)); for (let i = 0; i < n; i++) osc(t + i * 0.09, 'triangle', f, 0, 0, v * (i ? 0.55 : 0.85), 0.002, 0.12, musicBus, { lp: 3200, send: 0.2 }); }
  else if (kind === 'reed') osc(t, 'square', f, 0, 0, v * 0.35, 0.03, len * 0.85, musicBus, { lp: 1400, q: 2, vib: len > 0.3, vibF: 6, vibD: 0.008, send: 0.3 });
  else { bell(t, f, v * 0.8, 1.1, musicBus, 0.6); }
}
function playStep(s, t) {
  if (songMode === 'none') return;
  const S = song, BAR = S.bar, LOOP = BAR * 8, st = s % BAR, bar = Math.floor(s / BAR) % 8, menu = songMode === 'menu';
  const beatLen = BAR === 12 ? 4 : 4;
  if (st % beatLen === 0) { beats.push(t); if (beats.length > 8) beats.shift(); }
  const L = menu ? 2 : levelFn(), key = S.key, ch = S.chords[bar], sp = 60 / bpm / 4;
  // bass: the root on one, the fifth half way
  if (st === 0) { const f = hz(key + ch[0] - 24); osc(t, 'triangle', f, 0, 0, 0.3, 0.003, sp * 6, musicBus, { lp: 700, q: 2 }); osc(t, 'sine', f / 2, 0, 0, 0.14, 0.003, sp * 6, musicBus); }
  if (st === BAR / 2) osc(t, 'triangle', hz(key + ch[2] - 24), 0, 0, 0.2, 0.003, sp * 4, musicBus, { lp: 700 });
  // the hand drum
  if (S.drum[st] === 'x') { osc(t, 'sine', st === 0 ? 120 : 160, 60, 0.1, st === 0 ? 0.26 : 0.16, 0.002, 0.14, musicBus); if (L >= 3 && st) noise(t, 'bandpass', 2200, 1.4, 0.07, 0.002, 0.05, musicBus); }
  // chords
  if (L >= 1) {
    const at = BAR === 12 ? (st === 4 || st === 8) : (st === 4 || st === 10 || st === 12);
    if (at) ch.forEach((n, i) => pluck(t + i * 0.014, hz(key + n), 0.05, sp * 3));
  }
  // the tune
  if (L >= 2 || menu) { const n = parse(S, 'tune')[s % LOOP]; if (n) lead(S.lead, t, hz(key + n[0] + 12), menu ? 0.06 : 0.09, n[1] * sp); }
  // the counter-line, an octave down
  if (L >= 3) { const n = parse(S, 'alt')[s % LOOP]; if (n) osc(t, 'triangle', hz(key + n[0]), 0, 0, 0.05, 0.03, n[1] * sp * 0.9, musicBus, { lp: 2000, send: 0.3 }); }
  // pad and shaker
  if (L >= 4 && st === 0) ch.forEach((n) => osc(t, 'sawtooth', hz(key + n), 0, 0, 0.016, 0.3, sp * (BAR - 1), musicBus, { lp: 1500, det: (n % 2 ? 7 : -7), send: 0.4 }));
  if (L >= 4 && st % 2 === 0) noise(t, 'highpass', 7000, 0.9, st % 4 === 0 ? 0.045 : 0.022, 0.003, 0.04, musicBus);
}

// For the offline level check only: schedule the song up to `sec` seconds.
export function scheduleTo(sec) { while (nextT < sec) { playStep(step, nextT); nextT += 60 / bpm / 4; step++; } }
