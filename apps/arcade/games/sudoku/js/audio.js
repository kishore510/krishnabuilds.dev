// Everything you hear, synthesised with Web Audio (the engine is Solitaire's
// and Globe Quiz's). Every digit is a handbell: placing one rings it, a
// finished row, column or box rings its nine in a run, and a solved grid
// rings out row by row. Each technique is a tower bell, low and long,
// rung when a placement needed it. A song per grade (an hour of the day)
// adds layers as the grid fills: pad and bell; then bass; then an
// arpeggio and percussion; then the tune.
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

// Digits ring a major pentatonic scale in the song's key, 1 lowest.
const PENT = [0, 2, 4, 7, 9, 12, 14, 16, 19, 21, 24];
let songKey = 0;
export const digitHz = (d) => hz(songKey + PENT[d - 1] + 12);
function clack(t, f, v) { noise(t, 'bandpass', f, 3, v, 0.001, 0.035, sfxBus); osc(t, 'sine', f * 0.5, f * 0.35, 0.04, v * 0.5, 0.001, 0.05, sfxBus); }
// a handbell: bright strike, a clear note, a ring of upper partials
function handbell(t, f, v, d, send) {
  noise(t, 'bandpass', f * 4, 4, v * 0.25, 0.001, 0.02, sfxBus);
  osc(t, 'sine', f, 0, 0, v, 0.002, d, sfxBus, { send });
  osc(t, 'sine', f * 3.01, 0, 0, v * 0.28, 0.001, d * 0.35, sfxBus);
  osc(t, 'sine', f * 5.4, 0, 0, v * 0.08, 0.001, d * 0.18, sfxBus);
}
// a tower bell: the hum below, the strike, a minor third and a fifth
// shimmering above, and a long tail
function towerBell(t, f, v, d) {
  noise(t, 'bandpass', f * 3, 2, v * 0.4, 0.001, 0.05, sfxBus);
  osc(t, 'sine', f * 0.5, 0, 0, v * 0.55, 0.01, d * 1.3, sfxBus, { send: 0.6 });
  osc(t, 'sine', f, 0, 0, v, 0.003, d, sfxBus, { send: 0.7 });
  osc(t, 'sine', f * 1.19, 0, 0, v * 0.35, 0.003, d * 0.7, sfxBus, { send: 0.5 });
  osc(t, 'sine', f * 1.5, 0, 0, v * 0.25, 0.003, d * 0.6, sfxBus);
  osc(t, 'sine', f * 2.0, 0, 0, v * 0.3, 0.002, d * 0.5, sfxBus, { det: 4 });
  osc(t, 'sine', f * 2.66, 0, 0, v * 0.1, 0.002, d * 0.3, sfxBus);
}
// the tower's bells, treble (Single) to tenor (Y-Wing)
const TOWER = [0, 24, 21, 19, 16, 14, 12, 9, 7, 0];

// ---------- effects ----------
export const sfx = {
  ui() { if (!AC) return; const t = T(); clack(t, 2600, 0.4); bell(t, hz(songKey + 31), 0.07, 0.15, sfxBus, 0.1); },
  select() { if (!AC) return; const t = T(); clack(t, 3200, 0.22); },
  // a digit placed: its own handbell, a touch louder when it finishes the digit
  digit(d, last) { if (!AC) return; const t = T(); clack(t, 1800, 0.5); handbell(t + 0.005, digitHz(d), last ? 0.66 : 0.55, 0.9, 0.35); },
  // a pencil mark: a scratch, and the digit's bell very soft
  note(d, on) { if (!AC) return; const t = T(); noise(t, 'highpass', on ? 5200 : 3000, 0.9, 0.5, 0.002, 0.05, sfxBus); if (on) osc(t, 'sine', digitHz(d) * 2, 0, 0, 0.09, 0.002, 0.18, sfxBus); },
  erase() { if (!AC) return; const t = T(); noise(t, 'bandpass', 900, 1.2, 0.5, 0.01, 0.12, sfxBus, 0, 1800); osc(t, 'sine', 260, 180, 0.1, 0.15, 0.005, 0.1, sfxBus); },
  // a clash: a handbell muffled by a hand, with a dull clank under it
  clash(d) {
    if (!AC) return; const t = T();
    osc(t, 'sine', digitHz(d), 0, 0, 0.45, 0.002, 0.12, sfxBus);
    osc(t, 'square', 92, 70, 0.15, 0.55, 0.003, 0.2, sfxBus, { lp: 500 });
    noise(t, 'lowpass', 700, 0.8, 1.1, 0.002, 0.12, sfxBus);
  },
  // the tower bell of the technique a placement needed (Single rings very softly)
  tower(tech) {
    if (!AC || !tech) return; const t = T() + 0.12;
    towerBell(t, hz(songKey + TOWER[tech] - 12), tech <= 2 ? 0.05 : 0.17, tech <= 2 ? 1.2 : 2.6);
  },
  // a house finished: its nine digits rung in order
  peal(digits, k) {
    if (!AC) return; const t = T() + 0.18 + (k || 0) * 0.55;
    digits.forEach((d, i) => handbell(t + i * 0.055, digitHz(d) * 2, 0.11, 0.6, 0.45));
  },
  // a bell cast for the first time: hammer on an anvil, then it swings and rings
  cast(tech) {
    if (!AC) return; const t = T() + 0.2; duck(2.5);
    [0, 0.14].forEach((dt) => { noise(t + dt, 'bandpass', 3400, 6, 0.6, 0.001, 0.08, sfxBus); osc(t + dt, 'sine', 1900, 0, 0, 0.12, 0.001, 0.2, sfxBus); });
    towerBell(t + 0.45, hz(songKey + TOWER[tech] - 12), 0.26, 3.2);
    towerBell(t + 1.25, hz(songKey + TOWER[tech] - 12), 0.15, 2.4);
  },
  // a bell tuned up a tier: a shimmer up to it
  tune(tech) {
    if (!AC) return; const t = T() + 0.3;
    [0, 4, 7, 12, 16].forEach((s, i) => bell(t + i * 0.05, hz(songKey + s + 24), 0.07, 0.5, sfxBus, 0.5));
    towerBell(t + 0.3, hz(songKey + TOWER[tech] - 12), 0.18, 2.4);
  },
  nope() { if (!AC) return; const t = T(); osc(t, 'sine', 150, 70, 0.12, 0.6, 0.003, 0.16, sfxBus); noise(t, 'lowpass', 600, 0.7, 0.25, 0.002, 0.08, sfxBus); },
  undo() { if (!AC) return; const t = T(); noise(t, 'bandpass', 3800, 1, 0.25, 0.08, 0.04, sfxBus, 0, 1400); clack(t + 0.12, 2200, 0.35); },
  hint(step) { if (!AC) return; const t = T(); bell(t, hz(songKey + 24 + (step || 0) * 2), 0.16, 0.5, sfxBus, 0.5); bell(t + 0.09, hz(songKey + 31 + (step || 0) * 2), 0.13, 0.7, sfxBus, 0.5); },
  toggle(on) { if (!AC) return; const t = T(); clack(t, on ? 3000 : 2200, 0.35); },
  // the grid solved: every row rung in turn, as rounds, then the tower together
  solved(rows) {
    if (!AC) return; const t = T() + 0.2; duck(5);
    rows.forEach((r, k) => r.forEach((d, i) => handbell(t + k * 0.32 + i * 0.03, digitHz(d) * (k % 2 ? 2 : 1), 0.08, 0.9, 0.5)));
    const end = t + rows.length * 0.32;
    [0, 4, 7, 12].forEach((s) => osc(end, 'triangle', hz(songKey + s), 0, 0, 0.07, 0.3, 2.4, sfxBus, { send: 0.6 }));
    towerBell(end, hz(songKey - 12), 0.22, 3.5);
    towerBell(end + 0.02, hz(songKey + 7 - 12), 0.12, 3.0);
  },
  open() { if (!AC) return; const t = T() + 0.3; [0, 4, 7, 11, 14, 19].forEach((s, i) => osc(t + i * 0.06, 'sine', hz(songKey + s + 24), 0, 0, 0.12, 0.002, 0.5, sfxBus, { send: 0.6 })); },
};

// ---------- songs ----------
// A loop per grade (its hour of the day), and one for the title. Four bars
// of chords; `tune` is a 64-step melody ('.' holds, '-' rests, digits
// index the scale); `perc` picks the percussion that comes in later.
const MAJ = [0, 2, 4, 5, 7, 9, 11, 12, 14, 16];
const PENTA = [0, 2, 4, 7, 9, 12, 14, 16, 19, 21];
const MIX = [0, 2, 4, 5, 7, 9, 10, 12, 14, 16];
const DOR = [0, 2, 3, 5, 7, 9, 10, 12, 14, 15];
const AEO = [0, 2, 3, 5, 7, 8, 10, 12, 14, 15];
const M = (r) => [r, r + 4, r + 7], m = (r) => [r, r + 3, r + 7], M7 = (r) => [r, r + 4, r + 7, r + 11], m7 = (r) => [r, r + 3, r + 7, r + 10], D7 = (r) => [r, r + 4, r + 7, r + 10], S4 = (r) => [r, r + 5, r + 7];
export const SONGS = {
  // the title: the tower at rest, slow and open
  title: { bpm: 72, key: 2, chords: [M(0), S4(7), m(9), M(5)], scale: PENTA, arp: 'harp', perc: 'shaker', tune: '4...5...7.......' + '5...4.2.4.......' + '2...4...5.7.5...' + '4.2.1.0.........' },
  // dawn: a hush and the first light
  dawn: { bpm: 76, key: 5, chords: [M7(0), m7(9), M7(5), S4(7)], scale: MAJ, arp: 'harp', perc: 'shaker', tune: '2...4.5.4...2...' + '1.2.0...........' + '4...5.7.8.7.5...' + '4.2.4.2.1.......' },
  // morning: bright and walking
  morning: { bpm: 96, key: 7, chords: [M(0), M(7), m(9), M(5)], scale: PENTA, arp: 'pluck', perc: 'clave', tune: '0.2.4...4.5.4.2.' + '4...2...0.......' + '5.4.5.7.7...5.4.' + '2.4.2.1.0.......' },
  // noon: warm, a lilting dance
  noon: { bpm: 104, key: 0, chords: [M(0), m(4), M(5), D7(7)], scale: MIX, arp: 'box', perc: 'snare', tune: '7...5.4.5.7.8...' + '7.5.4...2.......' + '4.5.7.5.4.2.4...' + '2.1.0...--------' },
  // dusk: dreamy and slower, a modal drift
  dusk: { bpm: 84, key: 9, chords: [m7(0), M7(3), m7(5), M(10)], scale: DOR, arp: 'harp', perc: 'shaker', tune: '4...5...7...5...' + '4.3.2...--------' + '7...8...9...8...' + '7.5.4...--------' },
  // night: low and patient, stars over the tower
  night: { bpm: 70, key: 2, chords: [m(0), M(8), M(3), M(10)], scale: AEO, arp: 'box', perc: 'shaker', tune: '0...2...3...4...' + '3.2.0...........' + '4...5...7...5...' + '4.3.2.0.........' },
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
