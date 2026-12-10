// Everything you hear, synthesised with Web Audio: the ball, the rim and the
// net, a crowd that murmurs and cheers, and a groove per court that adds
// layers as your streak grows (hats, then keys at x2, then a lead at x3).
export let AC = null;
const SFX_BOOST = 2.4, MUSIC_TRIM = 0.55; // effects sit above the music (peaks measured offline)
let outGain, musicBus, musicLP, sfxBus, crowdBus, verbIn, noiseBuf;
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
  crowdBus = AC.createGain(); crowdBus.gain.value = sfxVol; crowdBus.connect(outGain);
  noiseBuf = AC.createBuffer(1, AC.sampleRate * 2, AC.sampleRate);
  const nd = noiseBuf.getChannelData(0);
  for (let i = 0; i < nd.length; i++) nd[i] = Math.random() * 2 - 1;
  // a gym-ish room
  const ir = AC.createBuffer(2, Math.floor(AC.sampleRate * 1.4), AC.sampleRate);
  for (let c = 0; c < 2; c++) { const d = ir.getChannelData(c); for (let i = 0; i < d.length; i++) d[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / d.length, 3); }
  const verb = AC.createConvolver(); verb.buffer = ir;
  verbIn = AC.createGain(); verbIn.gain.value = 0.4; verbIn.connect(verb); verb.connect(outGain);
  if (!ctx) { const s = AC.createBufferSource(); s.buffer = AC.createBuffer(1, 1, 22050); s.connect(AC.destination); s.start(0); } // older iOS unlock
  return AC;
}
export function suspend() { suspendedByGame = true; if (AC && AC.suspend) AC.suspend(); }
export function resume() { suspendedByGame = false; if (AC && AC.resume) AC.resume(); }
export function setMuted(m) { muted = m; if (outGain) outGain.gain.value = m ? 0 : 0.9; }
export function setVolumes(m, s) {
  musicVol = m; sfxVol = s;
  if (musicBus) { musicBus.gain.cancelScheduledValues(0); musicBus.gain.value = m * MUSIC_TRIM; sfxBus.gain.value = s * SFX_BOOST; crowdBus.gain.value = s; }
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

// ---------- the crowd ----------
// A murmur that never stops while you play (louder in the Old Hall), and
// swells: a cheer, a groan, an "ooh".
let murmur = null;
export function crowdOn(level) {
  if (!AC) return;
  crowdOff();
  const s = AC.createBufferSource(); s.buffer = noiseBuf; s.loop = true;
  const f = AC.createBiquadFilter(); f.type = 'bandpass'; f.frequency.value = 650; f.Q.value = 0.8;
  const f2 = AC.createBiquadFilter(); f2.type = 'peaking'; f2.frequency.value = 1400; f2.gain.value = 6; f2.Q.value = 2;
  const g = AC.createGain(); g.gain.value = 0.0001; g.gain.setTargetAtTime(0.08 * level, AC.currentTime, 0.6);
  // a slow wobble, so it sounds like people
  const l = AC.createOscillator(), lg = AC.createGain(); l.frequency.value = 0.37; lg.gain.value = 0.02 * level; l.connect(lg); lg.connect(g.gain); l.start();
  s.connect(f); f.connect(f2); f2.connect(g); g.connect(crowdBus); s.start();
  murmur = { s, l, g };
}
export function crowdOff() { if (!murmur) return; const m = murmur; murmur = null; m.g.gain.setTargetAtTime(0.0001, AC.currentTime, 0.2); setTimeout(() => { try { m.s.stop(); m.l.stop(); } catch (e) {} }, 800); }
function cheer(t, size) {
  // many voices: bands of noise with a rising swell
  noise(t, 'bandpass', 900, 0.7, 0.35 * size, 0.12, 0.9 + size * 0.5, crowdBus, 0.3, 1300);
  noise(t + 0.03, 'bandpass', 2200, 1.2, 0.18 * size, 0.1, 0.7 + size * 0.4, crowdBus, 0.3);
  for (let i = 0; i < 3 + size * 3; i++) osc(t + Math.random() * 0.25, 'sawtooth', 420 + Math.random() * 380, 600 + Math.random() * 500, 0.3, 0.012 * size, 0.05, 0.4 + Math.random() * 0.4, crowdBus, { lp: 1800 });
}
function groan(t) { for (let i = 0; i < 5; i++) osc(t + Math.random() * 0.1, 'sawtooth', 300 + Math.random() * 120, 160 + Math.random() * 40, 0.7, 0.016, 0.08, 0.7, crowdBus, { lp: 900 }); noise(t, 'bandpass', 500, 1, 0.12, 0.1, 0.6, crowdBus, 0.2, 300); }
function ooh(t) { for (let i = 0; i < 5; i++) osc(t + Math.random() * 0.08, 'sawtooth', 260 + Math.random() * 90, 380 + Math.random() * 90, 0.25, 0.016, 0.08, 0.55, crowdBus, { lp: 1100 }); }

// ---------- effects ----------
export const sfx = {
  launch(ratio) { if (!AC) return; const t = T(); noise(t, 'bandpass', 500 + ratio * 400, 1.2, 1.0, 0.02, 0.22, sfxBus, 0, 1800); osc(t, 'sine', 140, 90, 0.08, 0.9, 0.002, 0.09, sfxBus); },
  // the rim: a hollow metal ring, inharmonic partials
  rim(speed) {
    if (!AC) return; const t = T(), v = Math.min(1, 0.35 + speed / 1400);
    [[1, 1], [2.76, 0.5], [5.4, 0.25], [8.9, 0.12]].forEach(([m, a]) => osc(t, 'sine', 520 * m, 0, 0, 0.62 * v * a, 0.001, 0.25 + 0.3 / m, sfxBus, { send: 0.25 }));
    noise(t, 'highpass', 3000, 0.7, 0.25 * v, 0.001, 0.03, sfxBus);
    ooh(t + 0.08);
  },
  board() { if (!AC) return; const t = T(); osc(t, 'sine', 180, 120, 0.08, 1.1, 0.002, 0.14, sfxBus, { send: 0.2 }); noise(t, 'lowpass', 1500, 0.8, 0.65, 0.001, 0.07, sfxBus); osc(t, 'square', 320, 260, 0.03, 0.05, 0.001, 0.05, sfxBus, { lp: 1600 }); },
  // through the net: a soft brushed whoosh, falling
  net(swish) { if (!AC) return; const t = T(); noise(t, 'bandpass', swish ? 3600 : 2600, 1.4, swish ? 1.3 : 0.9, 0.008, 0.26, sfxBus, 0.15, 900); noise(t + 0.03, 'highpass', 6000, 0.7, 0.25, 0.005, 0.12, sfxBus); },
  bounce(v) { if (!AC) return; const t = T(), a = Math.min(1, v / 900); osc(t, 'sine', 120, 70, 0.07, 1.2 * a, 0.002, 0.12, sfxBus, { send: 0.2 }); noise(t, 'lowpass', 900, 0.8, 0.45 * a, 0.001, 0.05, sfxBus); },
  make(e) {
    if (!AC) return; const t = T() + 0.04, k = Math.min(e.streak, 10);
    [0, 4, 7].forEach((s, i) => bell(t + i * 0.05, hz(s + 12 + k), 0.22, 0.3, sfxBus, 0.3));
    cheer(T(), e.called ? 3 : e.swish ? 2 : 1.2);
  },
  called() { if (!AC) return; const t = T() + 0.18; duck(1.2); [0, 4, 7, 12, 16, 19, 24].forEach((s, i) => osc(t + i * 0.06, 'square', hz(s + 12), 0, 0, 0.16, 0.004, 0.18, sfxBus, { lp: 3500, send: 0.3 })); },
  mult(m) { if (!AC) return; const t = T() + 0.25; [0, 7, 12, 19].forEach((s, i) => bell(t + i * 0.06, hz(s + 12 + m * 3), 0.2, 0.35, sfxBus, 0.35)); },
  miss(e) { if (!AC) return; const t = T(); if (e.lostMult) { duck(0.8); [7, 3, 0].forEach((s, i) => osc(t + i * 0.09, 'triangle', hz(s + 5), 0, 0, 0.16, 0.004, 0.16, sfxBus)); } groan(t + 0.05); },
  airball() { if (!AC) return; const t = T(); osc(t, 'sine', 500, 180, 0.5, 0.25, 0.01, 0.5, sfxBus, { vib: true, vibF: 8, vibD: 0.03 }); },
  call() { if (!AC) return; const t = T(); noise(t, 'bandpass', 2800, 4, 0.4, 0.004, 0.09, sfxBus); noise(t + 0.1, 'bandpass', 3200, 4, 0.35, 0.004, 0.12, sfxBus); },
  tick(last) { if (!AC) return; const t = T(); osc(t, 'square', last ? 1320 : 990, 0, 0, 0.12, 0.002, 0.06, sfxBus, { lp: 4000 }); },
  buzzer() { if (!AC) return; const t = T(); duck(2); [220, 277, 330].forEach((f) => osc(t, 'sawtooth', f, 0, 0, 0.22, 0.01, 0.9, sfxBus, { lp: 1800 })); cheer(t + 0.3, 1.5); },
  sticker() { if (!AC) return; const t = T() + 0.3; [0, 4, 7, 11, 14, 19].forEach((s, i) => osc(t + i * 0.05, 'sine', hz(s + 24), 0, 0, 0.12, 0.002, 0.45, sfxBus, { send: 0.5 })); },
  wind(w) { if (!AC) return; const t = T(); noise(t, 'bandpass', 400, 0.8, 0.12 + Math.abs(w) / 400, 0.3, 0.6, sfxBus, 0.3, 1100); },
  key() { if (!AC) return; const t = T() + 0.1; duck(2); [0, 4, 7, 12, 7, 12, 16, 19, 24].forEach((s, i) => bell(t + i * 0.09, hz(s + 7), 0.24, i === 8 ? 1 : 0.3, sfxBus, 0.4)); cheer(t, 3); },
  best() { if (!AC) return; const t = T() + 0.2; [0, 4, 7, 12, 16].forEach((s, i) => osc(t + i * 0.09, 'triangle', hz(s + 19), 0, 0, 0.14, 0.004, 0.3, sfxBus, { send: 0.45 })); },
  ui() { if (!AC) return; const t = T(); bell(t, hz(19), 0.16, 0.12, sfxBus, 0.1); },
  no() { if (!AC) return; const t = T(); osc(t, 'square', 200, 150, 0.1, 0.08, 0.003, 0.12, sfxBus, { lp: 1200 }); },
};

// ---------- songs ----------
// A groove per court. Each bar has a chord (semitones from the key), the
// bass plays `bass` (step: [semitone, length]) on the chord's root, `lead`
// is a 64-step tune ('.' holds, '-' rests, digits index the scale).
// level 0: kick, clap, a sparse bass   1 (streak 1+): + hats, full bass
// level 2 (x2): + keys stabs           3 (x3): + the lead and an extra kick
const PENTA = [0, 2, 4, 7, 9, 12, 14, 16, 19, 21];
const MINP = [0, 3, 5, 7, 10, 12, 15, 17, 19, 22];
const DOR = [0, 2, 3, 5, 7, 9, 10, 12, 14, 15];
const M7 = (r) => [r, r + 4, r + 7, r + 11], m7 = (r) => [r, r + 3, r + 7, r + 10], D7 = (r) => [r, r + 4, r + 7, r + 10];
export const SONGS = {
  chalk: { bpm: 92, key: 5, chords: [M7(0), m7(9), m7(2), D7(7)], scale: PENTA, swing: 0.12, keys: 'rhodes',
    bass: { 0: [0, 3], 3: [12, 1], 6: [7, 2], 10: [0, 2], 14: [10, 2] }, lead: '4.5.4.2.' + '1...----' + '2.4.5.7.' + '5...4...' },
  roof: { bpm: 98, key: 2, chords: [m7(0), m7(5), M7(8), D7(7)], scale: MINP, swing: 0.1, keys: 'rhodes',
    bass: { 0: [0, 2], 3: [0, 1], 6: [10, 2], 8: [0, 2], 11: [7, 1], 14: [3, 2] }, lead: '4...3.2.' + '1.2.3...' + '4.5.6.5.' + '3...----' },
  pier: { bpm: 104, key: 7, chords: [M7(0), M7(5), m7(4), m7(9)], scale: PENTA, swing: 0.06, keys: 'steel',
    bass: { 0: [0, 2], 2: [7, 1], 4: [12, 1], 6: [7, 1], 8: [0, 2], 11: [4, 1], 12: [7, 2], 14: [9, 2] }, lead: '5.6.7.6.' + '5...3.4.' + '2.3.4.5.' + '4.......' },
  hall: { bpm: 110, key: 0, chords: [D7(0), D7(5), D7(0), D7(7)], scale: DOR, swing: 0.14, keys: 'organ',
    bass: { 0: [0, 1], 2: [4, 1], 4: [7, 1], 6: [9, 1], 8: [10, 1], 10: [9, 1], 12: [7, 1], 14: [4, 1] }, lead: '7.6.4.6.' + '7...----' + '4.5.6.7.' + '6.4.3...' },
  neon: { bpm: 116, key: 9, chords: [m7(0), M7(8), M7(3), D7(10)], scale: MINP, swing: 0, keys: 'synth',
    bass: { 0: [0, 1], 2: [0, 1], 3: [12, 1], 6: [0, 1], 8: [0, 1], 10: [10, 1], 11: [12, 1], 14: [7, 2] }, lead: '5.4.5.7.' + '6...5.4.' + '3.4.5.3.' + '2...----' },
};
SONGS.title = Object.assign({}, SONGS.chalk, { bpm: 88 });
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

let nextT = 0, step = 0, schedTimer = null, song = null, songMode = 'none', levelFn = () => 0, bpm = 100;
const beats = [];
export function getSongMode() { return songMode; }
export function songId() { return song ? song.id : null; }
export function startSong(id, mode, getLevel) {
  if (!AC) return;
  song = SONGS[id] || SONGS.chalk; song.id = id; songMode = mode || 'game'; levelFn = getLevel || (() => 0);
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
  while (nextT < ahead) {
    const sp = 60 / bpm / 4, sw = step % 2 ? sp * (song.swing || 0) : 0;
    playStep(step, nextT + sw); nextT += sp; step++;
  }
}
function playStep(s, t) {
  if (songMode === 'none') return;
  const st = s % 16, bar = Math.floor(s / 16) % 4, menu = songMode === 'menu';
  if (st % 4 === 0) { beats.push(t); if (beats.length > 8) beats.shift(); }
  const L = menu ? 2 : levelFn(), S = song, key = S.key, ch = S.chords[bar], sp = 60 / bpm / 4;
  // kick
  if (st === 0 || st === 10 || (L >= 3 && st === 7)) { osc(t, 'sine', 130, 42, 0.13, 0.55, 0.002, 0.26, musicBus); noise(t, 'lowpass', 2500, 0.7, 0.05, 0.001, 0.02, musicBus); }
  // clap
  if (st === 4 || st === 12) { noise(t, 'bandpass', 1400, 1.1, 0.22, 0.002, 0.11, musicBus, 0.2); noise(t + 0.012, 'bandpass', 1600, 1.1, 0.12, 0.002, 0.08, musicBus); }
  // hats
  if (L >= 1 && st % 2 === 0) noise(t, 'highpass', 7500, 0.8, st % 4 === 2 ? 0.08 : 0.04, 0.002, st === 14 ? 0.12 : 0.03, musicBus);
  // bass
  const b = S.bass[st];
  if (b && (L >= 1 || st === 0 || st === 8 || menu)) {
    const f = hz(key + ch[0] + b[0] - 24);
    osc(t, 'triangle', f, 0, 0, 0.34, 0.004, b[1] * sp * 0.9, musicBus, { lp: 800, q: 3 });
    osc(t, 'sine', f / 2, 0, 0, 0.2, 0.004, b[1] * sp * 0.9, musicBus);
  }
  // keys: stabs on the off-beats
  if ((L >= 2) && (st === 2 || st === 6 || st === 11)) ch.forEach((n) => {
    const f = hz(key + n);
    if (S.keys === 'organ') { osc(t, 'square', f, 0, 0, 0.018, 0.005, sp * 1.6, musicBus, { lp: 2200 }); osc(t, 'sine', f * 2, 0, 0, 0.02, 0.005, sp * 1.6, musicBus); }
    else if (S.keys === 'steel') { osc(t, 'sine', f * 2, 0, 0, 0.035, 0.002, 0.4, musicBus, { send: 0.4 }); osc(t, 'sine', f * 4.02, 0, 0, 0.01, 0.001, 0.15, musicBus); }
    else if (S.keys === 'synth') { osc(t, 'sawtooth', f, 0, 0, 0.022, 0.004, sp * 1.8, musicBus, { lp: 2600, lp2: 700, send: 0.3, det: 8 }); }
    else { osc(t, 'sine', f, 0, 0, 0.045, 0.004, 0.4, musicBus, { send: 0.3 }); osc(t, 'triangle', f * 2, 0, 0, 0.01, 0.002, 0.12, musicBus); }
  });
  // lead
  if (L >= 3 || (menu && bar >= 2)) {
    const ln = parseLead(S)[s % 64];
    if (ln) {
      const f = hz(key + ln[0] + 12), d = ln[1] * sp * 0.92, v = menu ? 0.05 : 0.08;
      if (S.keys === 'synth') osc(t, 'square', f, 0, 0, v * 0.5, 0.01, d, musicBus, { lp: 3000, vib: ln[1] >= 4, vibF: 6, vibD: 0.01, send: 0.4 });
      else { osc(t, 'triangle', f, 0, 0, v, 0.01, d, musicBus, { vib: ln[1] >= 4, vibF: 5.5, vibD: 0.012, send: 0.4 }); osc(t, 'sine', f * 2, 0, 0, v * 0.3, 0.01, d, musicBus); }
    }
  }
}

// For the offline level check only: schedule the song up to `sec` seconds.
export function scheduleTo(sec) { while (nextT < sec) { playStep(step, nextT); nextT += 60 / bpm / 4; step++; } }
