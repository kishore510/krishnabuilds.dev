// Everything you hear, synthesised with Web Audio: the clack of mallet on
// puck (it climbs with the speed of the hit), rails, posts, bollards, gates,
// the whistle of a curling puck, the goal horn and the crowd; and an arcade
// disco groove per home table that adds a layer as a rally grows and in the
// last twenty seconds.
export let AC = null;
const SFX_BOOST = 3, MUSIC_TRIM = 0.7; // effects sit above the music (peaks measured offline)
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
  // an arcade hall: a short bright tail
  const ir = AC.createBuffer(2, Math.floor(AC.sampleRate * 0.9), AC.sampleRate);
  for (let c = 0; c < 2; c++) { const d = ir.getChannelData(c); for (let i = 0; i < d.length; i++) d[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / d.length, 3.5); }
  const verb = AC.createConvolver(); verb.buffer = ir;
  verbIn = AC.createGain(); verbIn.gain.value = 0.28; verbIn.connect(verb); verb.connect(outGain);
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
  if (opts.vib) { const l = AC.createOscillator(), lg = AC.createGain(); l.frequency.value = opts.vibF || 5.5; lg.gain.value = f * (opts.vibD || 0.012); l.connect(lg); lg.connect(o.frequency); l.start(t + 0.02); l.stop(t + a + d + 0.05); }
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
// a crowd: a swell of filtered noise with a few whoops
function crowd(t, v, len, up) {
  noise(t, 'bandpass', 900, 0.6, v, 0.12, len, sfxBus, 0.25, up ? 1500 : 600);
  noise(t + 0.05, 'bandpass', 2200, 1.2, v * 0.5, 0.1, len * 0.8, sfxBus, 0.2);
  if (up) for (let i = 0; i < 3; i++) osc(t + 0.1 + Math.random() * 0.4, 'triangle', 700 + Math.random() * 300, 1200 + Math.random() * 400, 0.25, v * 0.12, 0.03, 0.3, sfxBus, { send: 0.3 });
}

// ---------- effects ----------
let lastWall = -1, lastHit = -1;
export const sfx = {
  // mallet on puck: a hard plastic clack, higher and brighter the faster the hit; the rival's a shade lower
  hit(speed, who, smash) {
    if (!AC) return; const t = T(); if (t - lastHit < 0.03) return; lastHit = t;
    const k = Math.min(1, speed / 1200), base = who ? 0.85 : 1;
    noise(t, 'bandpass', (1800 + k * 2600) * base, 2.5, 0.5 + k * 0.4, 0.001, 0.035, sfxBus, 0.12);
    osc(t, 'sine', (320 + k * 260) * base, 140, 0.05, 0.55 + k * 0.3, 0.001, 0.07, sfxBus);
    osc(t, 'triangle', (1300 + k * 900) * base, 900, 0.02, 0.12, 0.001, 0.03, sfxBus);
    if (smash) { noise(t + 0.01, 'highpass', 3000, 0.7, 0.25, 0.002, 0.16, sfxBus, 0.3, 9000); osc(t, 'sawtooth', 220, 60, 0.18, 0.12, 0.002, 0.2, sfxBus, { lp: 1200 }); }
  },
  // the puck off a rail: a duller knock
  wall(speed) {
    if (!AC) return; const t = T(); if (t - lastWall < 0.04) return; lastWall = t;
    const k = Math.min(1, speed / 1000);
    osc(t, 'sine', 180 + k * 70, 90, 0.06, 0.28 + k * 0.32, 0.001, 0.08, sfxBus);
    noise(t, 'lowpass', 1400, 1, 0.12 + k * 0.15, 0.001, 0.04, sfxBus);
  },
  spring(speed) { if (!AC) return; const t = T(); const k = Math.min(1, speed / 1000); osc(t, 'triangle', 300, 620, 0.12, 0.12 + k * 0.15, 0.003, 0.18, sfxBus, { vib: true, vibF: 24, vibD: 0.05 }); },
  post() { if (!AC) return; const t = T(); [880, 2210, 3530].forEach((f, i) => osc(t, 'sine', f, 0, 0, 0.3 / (i + 1), 0.001, 0.35 - i * 0.08, sfxBus, { send: 0.3 })); },
  bump() { if (!AC) return; const t = T(); osc(t, 'sine', 160, 420, 0.1, 0.4, 0.002, 0.18, sfxBus); osc(t, 'square', 320, 840, 0.08, 0.05, 0.002, 0.1, sfxBus, { lp: 2000 }); },
  gate() { if (!AC) return; const t = T(); osc(t, 'square', 140, 90, 0.08, 0.15, 0.002, 0.1, sfxBus, { lp: 900 }); noise(t, 'bandpass', 1200, 3, 0.2, 0.001, 0.05, sfxBus); },
  // a curling puck whistles as it bends
  curl(spin) { if (!AC) return; const t = T(); const up = spin > 0; osc(t, 'sine', up ? 900 : 1500, up ? 1500 : 900, 0.35, 0.05, 0.03, 0.35, sfxBus, { vib: true, vibF: 11, vibD: 0.02, send: 0.2 }); },
  turntable() { if (!AC) return; const t = T(); noise(t, 'bandpass', 600, 4, 0.05, 0.05, 0.25, sfxBus, 0, 1600); },
  serve() { if (!AC) return; const t = T(); bell(t, hz(19), 0.1, 0.12, sfxBus, 0.1); },
  whistle() { if (!AC) return; const t = T(); osc(t, 'sine', 2300, 0, 0, 0.12, 0.01, 0.12, sfxBus, { vib: true, vibF: 40, vibD: 0.03 }); osc(t + 0.18, 'sine', 2300, 0, 0, 0.14, 0.01, 0.3, sfxBus, { vib: true, vibF: 40, vibD: 0.03 }); },
  // a goal: the horn and the crowd. Yours is bright and long, theirs a low groan
  goal(mine, big) {
    if (!AC) return; const t = T(); duck(mine ? 1.6 : 1);
    if (mine) {
      [0, 4, 7].forEach((s) => { osc(t, 'sawtooth', hz(s - 5), 0, 0, 0.09, 0.02, 0.75, sfxBus, { lp: 1800, send: 0.3 }); osc(t, 'square', hz(s - 17), 0, 0, 0.05, 0.02, 0.75, sfxBus, { lp: 900 }); });
      crowd(t + 0.05, 0.4, big ? 1.6 : 1.1, true);
      if (big) [0, 4, 7, 12, 16].forEach((s, i) => bell(t + 0.25 + i * 0.06, hz(s + 12), 0.1, 0.4, sfxBus, 0.4));
    } else {
      osc(t, 'sawtooth', hz(-14), hz(-17), 0.6, 0.2, 0.02, 0.7, sfxBus, { lp: 900 });
      noise(t + 0.05, 'bandpass', 500, 0.8, 0.22, 0.1, 0.8, sfxBus, 0.2, 300);
    }
  },
  rally(n) { if (!AC) return; const t = T(); [0, 4, 7].forEach((s, i) => bell(t + i * 0.05, hz(s + 12 + Math.min(7, n / 4)), 0.06, 0.18, sfxBus, 0.2)); crowd(t, 0.12, 0.6, false); },
  save() { if (!AC) return; const t = T(); crowd(t + 0.05, 0.16, 0.5, false); },
  tick(left) { if (!AC) return; const t = T(); osc(t, 'square', left <= 3 ? 1320 : 990, 0, 0, 0.07, 0.002, 0.06, sfxBus, { lp: 4000 }); },
  // the final buzzer, then a stinger for the result
  end(result) {
    if (!AC) return; const t = T(); duck(2.5);
    osc(t, 'sawtooth', 220, 0, 0, 0.14, 0.01, 0.6, sfxBus, { lp: 1400 }); osc(t, 'square', 110, 0, 0, 0.08, 0.01, 0.6, sfxBus, { lp: 700 });
    const notes = result > 0 ? [0, 4, 7, 12, 16, 19, 24] : result === 0 ? [0, 5, 7, 5, 0] : [7, 3, 0, -5];
    notes.forEach((s, i) => osc(t + 0.75 + i * 0.09, 'triangle', hz(s + 7), 0, 0, 0.12, 0.004, i === notes.length - 1 ? 0.6 : 0.16, sfxBus, { send: 0.35 }));
    if (result > 0) crowd(t + 0.7, 0.3, 1.6, true);
  },
  cup() {
    if (!AC) return; const t = T() + 0.2;
    [0, 4, 7, 12, 7, 12, 16, 19, 24].forEach((s, i) => { osc(t + i * 0.12, 'sawtooth', hz(s), 0, 0, 0.06, 0.006, i === 8 ? 1 : 0.2, sfxBus, { lp: 2600, send: 0.4 }); bell(t + i * 0.12, hz(s + 12), 0.06, 0.4, sfxBus, 0.4); });
    crowd(t, 0.35, 2.4, true);
  },
  best() { if (!AC) return; const t = T() + 0.2; [0, 4, 7, 12, 16, 19].forEach((s, i) => osc(t + i * 0.08, 'triangle', hz(s + 14), 0, 0, 0.13, 0.004, 0.3, sfxBus, { send: 0.45 })); },
  ui() { if (!AC) return; const t = T(); bell(t, hz(19), 0.14, 0.12, sfxBus, 0.1); },
};

// ---------- the songs ----------
// A four-on-the-floor arcade disco groove, sixteen steps a bar, eight bars.
// Layers (`levelFn`, 0-3): 0 kick, the octave bass and soft chords; 1 + hats
// and claps; 2 + an arpeggio; 3 + the lead hook and open hats. Each home
// table has its own key, tempo, chords and bass figure.
const maj = (r) => [r, r + 4, r + 7], min = (r) => [r, r + 3, r + 7];
const HOOK = '7...5.4.2...4.5.' + '7...9.7.5...4...';
export const SONGS = {
  pier: { key: 0, bpm: 112, chords: [min(9), maj(5), maj(0), maj(7)], bass: 'o.o.o.o.o.o.o.oo' },
  dock: { key: -2, bpm: 118, chords: [min(2), min(2), maj(-2), maj(0)], bass: 'o..o..o.o..o..o.' },
  glass: { key: 5, bpm: 106, chords: [maj(0), min(4), min(2), maj(7)], bass: 'o...o.o.o...o.o.' },
  tent: { key: 3, bpm: 124, chords: [maj(0), min(9), min(2), maj(7)], bass: 'o.oo.o.oo.oo.o.o' },
  loft: { key: -5, bpm: 116, chords: [min(0), maj(-4), maj(3), maj(-2)], bass: 'o.o..o.oo.o..o.o' },
};
SONGS.title = { ...SONGS.pier, bpm: 104 };
const SCALE = [0, 2, 4, 5, 7, 9, 11, 12, 14, 16];
let nextT = 0, step = 0, schedTimer = null, song = null, songMode = 'none', levelFn = () => 0, bpm = 112;
const beats = [];
export function getSongMode() { return songMode; }
export function startSong(id, mode, getLevel) {
  if (!AC) return;
  song = SONGS[id] || SONGS.pier; songMode = mode || 'game'; levelFn = getLevel || (() => 0);
  bpm = song.bpm; nextT = AC.currentTime + 0.1; step = 0; beats.length = 0;
  clearInterval(schedTimer); schedTimer = setInterval(schedule, 25); schedule();
  musicBus.gain.cancelScheduledValues(0); musicBus.gain.value = musicVol * MUSIC_TRIM * (mode === 'menu' ? 0.7 : 1);
}
export function stopSong() { clearInterval(schedTimer); schedTimer = null; songMode = 'none'; }
export function fadeSong(sec) { if (!musicBus) return; musicBus.gain.setTargetAtTime(0.0001, AC.currentTime, sec / 3); setTimeout(stopSong, sec * 1000); }
export function duck(sec) { if (!musicLP) return; const t = AC.currentTime; musicLP.frequency.cancelScheduledValues(t); musicLP.frequency.setTargetAtTime(600, t, 0.03); musicLP.frequency.setTargetAtTime(9000, t + sec, 0.3); }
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
function kick(t, v) { osc(t, 'sine', 150, 45, 0.12, v, 0.002, 0.18, musicBus); }
function playStep(s, t) {
  if (songMode === 'none') return;
  const st = s % 16, bar = Math.floor(s / 16) % 8, menu = songMode === 'menu';
  if (st % 4 === 0) { beats.push(t); if (beats.length > 8) beats.shift(); }
  const L = menu ? 1 : levelFn(), S = song, key = S.key, ch = S.chords[bar % 4], six = 60 / bpm / 4;
  if (st % 4 === 0) kick(t, menu ? 0.22 : 0.3);
  // the bass: root, jumping the octave
  if (S.bass[st] === 'o') { const f = hz(key + ch[0] - 24 + (st % 4 === 2 ? 12 : 0)); osc(t, 'sawtooth', f, 0, 0, 0.13, 0.005, six * 1.6, musicBus, { lp: 700, lp2: 260, q: 3 }); osc(t, 'sine', f, 0, 0, 0.12, 0.004, six * 1.8, musicBus); }
  // soft chords on the off-beats of beats two and four
  if (st === 6 || st === 14) ch.forEach((n) => osc(t, 'triangle', hz(key + n), 0, 0, 0.025, 0.01, six * 3, musicBus, { lp: 2400, send: 0.2 }));
  if (L >= 1) {
    if (st % 2 === 0) noise(t, 'highpass', 8000, 0.9, st % 4 === 2 ? 0.05 : 0.03, 0.001, 0.03, musicBus);
    if (st === 4 || st === 12) { noise(t, 'bandpass', 1600, 0.9, 0.12, 0.002, 0.12, musicBus, 0.25); noise(t + 0.012, 'bandpass', 2400, 1.2, 0.07, 0.002, 0.08, musicBus); }
  }
  if (L >= 2 && st % 2 === 0) { const n = ch[(st / 2) % 3] + (st % 8 >= 4 ? 12 : 0); osc(t, 'square', hz(key + n + 12), 0, 0, 0.022, 0.003, six * 1.2, musicBus, { lp: 3000, send: 0.2 }); }
  if (L >= 3) {
    const c = HOOK[(bar % 2) * 16 + st];
    if (c && c !== '.') osc(t, 'sawtooth', hz(key + SCALE[+c] + 12), 0, 0, 0.035, 0.01, six * 3, musicBus, { lp: 3200, vib: true, vibF: 5.5, vibD: 0.006, send: 0.3, det: 5 });
    if (st % 4 === 2) noise(t, 'highpass', 6000, 0.7, 0.05, 0.002, 0.14, musicBus);
  }
}
// For the offline level check only: schedule the song up to `sec` seconds.
export function scheduleTo(sec) { while (nextT < sec) { playStep(step, nextT); nextT += 60 / bpm / 4; step++; } }
