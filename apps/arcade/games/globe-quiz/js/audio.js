// Everything you hear, synthesised with Web Audio (the engine is Lexigrid's):
// a ticking clock in the last seconds, a chime for a right answer that climbs
// with the streak, a thud and a gust for a miss, the plane's whoosh, a wet
// splash of paint, a passport stamp for a new stamp, and a travelling song
// per deck that adds layers as the streak grows (pad and bell; then bass;
// then an arpeggio and percussion; then the tune).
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

// Right answers climb a major pentatonic scale in the song's key.
const PENT = [0, 2, 4, 7, 9, 12, 14, 16, 19, 21, 24];
let songKey = 0;
function clack(t, f, v) { noise(t, 'bandpass', f, 3, v, 0.001, 0.035, sfxBus); osc(t, 'sine', f * 0.5, f * 0.35, 0.04, v * 0.5, 0.001, 0.05, sfxBus); }

// ---------- effects ----------
export const sfx = {
  tap() { if (!AC) return; const t = T(); clack(t, 2400, 0.7); },
  // the clock in the last three seconds: higher as it runs out
  tick(n) { if (!AC) return; const t = T(); clack(t, 3000 + (3 - n) * 400, 1.1); osc(t, 'sine', 1760 + (3 - n) * 220, 0, 0, 0.12, 0.001, 0.06, sfxBus); },
  right(streak) {
    if (!AC) return; const t = T(), i = Math.min(PENT.length - 3, streak % 9);
    bell(t, hz(songKey + PENT[i] + 12), 0.34, 0.7, sfxBus, 0.35);
    bell(t + 0.08, hz(songKey + PENT[i + 2] + 12), 0.28, 0.9, sfxBus, 0.4);
    noise(t, 'highpass', 5000, 0.7, 0.12, 0.002, 0.12, sfxBus, 0.2);
  },
  wrong() {
    if (!AC) return; const t = T();
    osc(t, 'sine', 160, 50, 0.25, 1.0, 0.003, 0.3, sfxBus);
    osc(t, 'square', 140, 95, 0.2, 0.07, 0.003, 0.22, sfxBus, { lp: 700 });
    noise(t + 0.05, 'bandpass', 500, 0.6, 0.35, 0.08, 0.5, sfxBus, 0.3, 200); // a gust
  },
  timeup() { if (!AC) return; const t = T(); [0, 0.14].forEach((d) => osc(t + d, 'triangle', hz(songKey + 7 - d * 20), 0, 0, 0.2, 0.004, 0.18, sfxBus, { lp: 1200 })); sfx.wrong(); },
  // the plane: a soft rising whoosh across the flight
  fly(sec) { if (!AC) return; const t = T(); noise(t, 'bandpass', 400, 1.2, 0.3, sec * 0.45, sec * 0.55, sfxBus, 0.25, 2200); osc(t, 'sawtooth', 70, 95, sec, 0.025, sec * 0.3, sec * 0.7, sfxBus, { lp: 400 }); },
  // paint landing on a country
  splash() { if (!AC) return; const t = T(); noise(t, 'lowpass', 1600, 0.8, 1.0, 0.004, 0.16, sfxBus, 0.1, 300); osc(t, 'sine', 420, 120, 0.12, 0.7, 0.002, 0.14, sfxBus); },
  // a passport stamp: thunk and a bright ring
  stamp() { if (!AC) return; const t = T(); osc(t, 'sine', 140, 50, 0.1, 1.1, 0.002, 0.13, sfxBus); noise(t, 'lowpass', 900, 0.8, 0.5, 0.002, 0.07, sfxBus); bell(t + 0.02, hz(songKey + 31), 0.12, 0.6, sfxBus, 0.4); },
  complete() { if (!AC) return; const t = T() + 0.1; [0, 4, 7, 12, 16].forEach((s, i) => bell(t + i * 0.07, hz(songKey + s + 24), 0.11, 0.7, sfxBus, 0.5)); },
  land(best) {
    if (!AC) return; const t = T() + 0.1; duck(2.6);
    osc(t, 'sine', 120, 45, 0.18, 0.6, 0.003, 0.25, sfxBus);
    const run = best ? [0, 4, 7, 12, 16, 19, 24] : [12, 7, 4, 0];
    run.forEach((s, i) => (best ? bell : pluck)(t + 0.15 + i * (best ? 0.09 : 0.16), hz(songKey + s + (best ? 12 : 0)), best ? 0.13 : 0.3, i === run.length - 1 ? 1.6 : 0.5, sfxBus, 0.5));
    if (best) [0, 4, 7].forEach((s) => osc(t + 0.8, 'triangle', hz(songKey + s), 0, 0, 0.06, 0.3, 1.6, sfxBus, { send: 0.5 }));
  },
  ui() { if (!AC) return; const t = T(); clack(t, 2600, 0.4); bell(t, hz(19), 0.08, 0.15, sfxBus, 0.1); },
  unlock() { if (!AC) return; const t = T() + 0.3; [0, 4, 7, 11, 14, 19].forEach((s, i) => osc(t + i * 0.06, 'sine', hz(s + 24), 0, 0, 0.12, 0.002, 0.5, sfxBus, { send: 0.6 })); },
};

// ---------- songs ----------
// A travelling loop per deck, and one for the title and Atlas. Four bars of
// chords; `tune` is a 64-step melody ('.' holds, '-' rests, digits index the
// scale); `perc` picks the percussion that comes in with the streak.
const MAJ = [0, 2, 4, 5, 7, 9, 11, 12, 14, 16];
const PENTA = [0, 2, 4, 7, 9, 12, 14, 16, 19, 21];
const MIX = [0, 2, 4, 5, 7, 9, 10, 12, 14, 16];
const DOR = [0, 2, 3, 5, 7, 9, 10, 12, 14, 15];
const M = (r) => [r, r + 4, r + 7], m = (r) => [r, r + 3, r + 7], M7 = (r) => [r, r + 4, r + 7, r + 11], m7 = (r) => [r, r + 3, r + 7, r + 10], D7 = (r) => [r, r + 4, r + 7, r + 10];
export const SONGS = {
  // the departure lounge: slow and warm
  title: { bpm: 82, key: 2, chords: [M7(0), m7(4), M7(5), D7(7)], scale: MAJ, arp: 'harp', perc: 'shaker', tune: '2...4.5.4...2...' + '1.2.4...--------' + '5...4.5.7...5...' + '4.2.1.2.0.......' },
  // city lights: a bossa lilt
  capitals: { bpm: 96, key: 5, chords: [M7(0), m7(2), m7(4), D7(7)], scale: MAJ, arp: 'box', perc: 'clave', tune: '4.4.5...2.4.----' + '3.2.1...2.......' + '4.5.7...5.4.2...' + '3.2.1.0.1.......' },
  // bunting in the wind: a bright march
  flags: { bpm: 108, key: 0, chords: [M(0), M(5), M(7), M(0)], scale: MIX, arp: 'pluck', perc: 'snare', tune: '0.2.4.4.4...2.4.' + '5.4.2...0.......' + '4.5.7.7.7...6.5.' + '4.2.1.2.0.......' },
  // high altitude: open and airy
  places: { bpm: 88, key: 9, chords: [m(0), M(3), M(10), m(5)], scale: DOR, arp: 'harp', perc: 'shaker', tune: '4...5...7...5...' + '4.3.2...--------' + '7...8...9...8...' + '7.5.4...--------' },
  // the whole world at once
  tour: { bpm: 112, key: 7, chords: [M(0), m(9), M(5), M(7)], scale: PENTA, arp: 'box', perc: 'clave', tune: '4.5.4.2.4...----' + '5.4.2.1.2.......' + '4.5.7.8.7.5.4...' + '2.1.2.4.0.......' },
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
