// Everything you hear, synthesised with Web Audio: an engine that runs up
// through its gears, tyres, horns, crunches and pickups, and a song per
// region that builds with your speed (hats over 60% of top speed, keys over
// 85%, the lead in a slingshot or a style chain of three) while the
// music's filter opens up as you go faster.
export let AC = null;
const SFX_BOOST = 2.2, MUSIC_TRIM = 0.55; // effects sit above the music (peaks measured offline)
let outGain, musicBus, musicLP, sfxBus, engBus, verbIn, noiseBuf;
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
  engBus = AC.createGain(); engBus.gain.value = sfxVol; engBus.connect(outGain);
  noiseBuf = AC.createBuffer(1, AC.sampleRate * 2, AC.sampleRate);
  const nd = noiseBuf.getChannelData(0);
  for (let i = 0; i < nd.length; i++) nd[i] = Math.random() * 2 - 1;
  const ir = AC.createBuffer(2, Math.floor(AC.sampleRate * 1.1), AC.sampleRate);
  for (let c = 0; c < 2; c++) { const d = ir.getChannelData(c); for (let i = 0; i < d.length; i++) d[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / d.length, 3.2); }
  const verb = AC.createConvolver(); verb.buffer = ir;
  verbIn = AC.createGain(); verbIn.gain.value = 0.35; verbIn.connect(verb); verb.connect(outGain);
  if (!ctx) { const s = AC.createBufferSource(); s.buffer = AC.createBuffer(1, 1, 22050); s.connect(AC.destination); s.start(0); } // older iOS unlock
  return AC;
}
export function suspend() { suspendedByGame = true; if (AC && AC.suspend) AC.suspend(); }
export function resume() { suspendedByGame = false; if (AC && AC.resume) AC.resume(); }
export function setMuted(m) { muted = m; if (outGain) outGain.gain.value = m ? 0 : 0.9; }
export function setVolumes(m, s) {
  musicVol = m; sfxVol = s;
  if (musicBus) { musicBus.gain.cancelScheduledValues(0); musicBus.gain.value = m * MUSIC_TRIM; sfxBus.gain.value = s * SFX_BOOST; engBus.gain.value = s; }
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

// ---------- the engine ----------
// Two detuned saws and a sub through a low-pass; the pitch climbs through
// four gears with speed and drops at each change. Quiet under everything.
let eng = null;
export function engineOn() {
  if (!AC || eng) return;
  const lp = AC.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 600; lp.Q.value = 2;
  const g = AC.createGain(); g.gain.value = 0.0001; g.gain.setTargetAtTime(0.09, AC.currentTime, 0.3);
  const a = AC.createOscillator(), b = AC.createOscillator(), sub = AC.createOscillator();
  a.type = 'sawtooth'; b.type = 'sawtooth'; b.detune.value = 14; sub.type = 'square';
  // a putter: amplitude wobble at the firing rate
  const am = AC.createGain(); am.gain.value = 0.7; const lfo = AC.createOscillator(), lg = AC.createGain(); lfo.type = 'square'; lg.gain.value = 0.3; lfo.connect(lg); lg.connect(am.gain);
  a.connect(lp); b.connect(lp); const sg = AC.createGain(); sg.gain.value = 0.6; sub.connect(sg); sg.connect(lp);
  lp.connect(am); am.connect(g); g.connect(engBus);
  [a, b, sub, lfo].forEach((o) => o.start());
  eng = { a, b, sub, lfo, lp, g };
  engineSet(0.5, false);
}
export function engineSet(frac, boost) {
  if (!eng) return;
  const f = Math.max(0, Math.min(1.25, frac)), gear = Math.min(3, Math.floor(f * 4)), rpm = f * 4 - gear;
  const base = 46 + gear * 9 + rpm * 46 + (boost ? 14 : 0), t = AC.currentTime;
  eng.a.frequency.setTargetAtTime(base, t, 0.05); eng.b.frequency.setTargetAtTime(base, t, 0.05); eng.sub.frequency.setTargetAtTime(base / 2, t, 0.05);
  eng.lfo.frequency.setTargetAtTime(base / 2, t, 0.05);
  eng.lp.frequency.setTargetAtTime(380 + f * 900 + (boost ? 600 : 0), t, 0.08);
}
export function engineOff() { if (!eng) return; const e = eng; eng = null; e.g.gain.setTargetAtTime(0.0001, AC.currentTime, 0.2); setTimeout(() => { try { [e.a, e.b, e.sub, e.lfo].forEach((o) => o.stop()); } catch (err) {} }, 900); }

// ---------- effects ----------
let squeal = null;
export const sfx = {
  steer() { if (!AC) return; const t = T(); noise(t, 'bandpass', 1200, 1.5, 0.12, 0.01, 0.12, sfxBus, 0, 2200); },
  brakeOn() {
    if (!AC || squeal) return; const t = T();
    const s = AC.createBufferSource(); s.buffer = noiseBuf; s.loop = true;
    const f = AC.createBiquadFilter(); f.type = 'bandpass'; f.frequency.value = 2300; f.Q.value = 9;
    const g = AC.createGain(); g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(0.16, t + 0.05); g.gain.setTargetAtTime(0.05, t + 0.25, 0.2);
    s.connect(f); f.connect(g); g.connect(sfxBus); s.start(t); squeal = { s, g };
  },
  brakeOff() { if (!squeal) return; const q = squeal; squeal = null; q.g.gain.setTargetAtTime(0.0001, AC.currentTime, 0.05); setTimeout(() => { try { q.s.stop(); } catch (e) {} }, 300); },
  skid() { if (!AC) return; const t = T(); noise(t, 'bandpass', 1900, 8, 0.6, 0.02, 0.8, sfxBus, 0.1, 1300); osc(t, 'sawtooth', 700, 420, 0.8, 0.05, 0.02, 0.8, sfxBus, { lp: 1600, vib: true, vibF: 13, vibD: 0.05 }); },
  crash() {
    if (!AC) return; const t = T(); duck(1.4);
    noise(t, 'lowpass', 1400, 0.7, 1.1, 0.002, 0.35, sfxBus, 0.2, 200);
    osc(t, 'sine', 120, 45, 0.25, 1.1, 0.002, 0.3, sfxBus);
    [1, 2.4, 3.9, 5.6].forEach((m, i) => osc(t + 0.01, 'square', 190 * m, 150 * m, 0.2, 0.08 / (i + 1), 0.001, 0.25, sfxBus, { lp: 3000 }));
    for (let i = 0; i < 6; i++) bell(t + 0.05 + Math.random() * 0.2, 2400 + Math.random() * 2600, 0.05, 0.12, sfxBus, 0.2); // glass
  },
  bump(shrug) { if (!AC) return; const t = T(); osc(t, 'sine', shrug ? 120 : 90, 50, 0.1, shrug ? 0.4 : 0.9, 0.002, 0.15, sfxBus); noise(t, 'lowpass', 700, 0.8, 0.4, 0.001, 0.08, sfxBus); },
  can() { if (!AC) return; const t = T(); [0, 1, 2].forEach((i) => osc(t + i * 0.06, 'sine', 300 + i * 90, 200 + i * 70, 0.05, 0.3, 0.004, 0.06, sfxBus)); [12, 16, 19].forEach((s, i) => bell(t + 0.1 + i * 0.05, hz(s + 12), 0.18, 0.25, sfxBus, 0.3)); },
  // a car whooshing past, with its horn
  near(chain) {
    if (!AC) return; const t = T();
    noise(t, 'bandpass', 600, 1.2, 0.6, 0.04, 0.3, sfxBus, 0.1, 2400);
    if (chain % 2) { osc(t + 0.03, 'square', 415, 392, 0.35, 0.06, 0.01, 0.35, sfxBus, { lp: 1800 }); osc(t + 0.03, 'square', 330, 311, 0.35, 0.05, 0.01, 0.35, sfxBus, { lp: 1800 }); }
    bell(t + 0.05, hz(7 + Math.min(chain, 8) * 2 + 12), 0.14, 0.2, sfxBus, 0.25);
  },
  draftFull() { if (!AC) return; const t = T(); [0, 7, 12].forEach((s, i) => bell(t + i * 0.04, hz(s + 19), 0.12, 0.25, sfxBus, 0.3)); },
  sling() {
    if (!AC) return; const t = T();
    noise(t, 'bandpass', 400, 1.4, 1.0, 0.05, 0.6, sfxBus, 0.2, 4000);
    osc(t, 'sawtooth', 220, 880, 0.35, 0.18, 0.01, 0.4, sfxBus, { lp: 3000, send: 0.3 });
    [0, 4, 7, 12].forEach((s, i) => bell(t + 0.15 + i * 0.05, hz(s + 19), 0.14, 0.3, sfxBus, 0.35));
  },
  chainUp(m) { if (!AC) return; const t = T() + 0.2; [0, 7, 12, 19].forEach((s, i) => bell(t + i * 0.06, hz(s + 12 + m * 3), 0.2, 0.35, sfxBus, 0.35)); },
  chainEnd() { if (!AC) return; const t = T(); [7, 3, 0].forEach((s, i) => osc(t + i * 0.08, 'triangle', hz(s + 5), 0, 0, 0.12, 0.004, 0.14, sfxBus)); },
  slickSafe() { if (!AC) return; const t = T(); noise(t, 'highpass', 3000, 0.8, 0.2, 0.01, 0.2, sfxBus); bell(t + 0.05, hz(16), 0.1, 0.2, sfxBus, 0.2); },
  splash() { if (!AC) return; const t = T(); noise(t, 'bandpass', 1500, 0.8, 0.7, 0.01, 0.4, sfxBus, 0.2, 500); },
  blink() { if (!AC) return; const t = T(); osc(t, 'square', 1500, 0, 0, 0.04, 0.001, 0.02, sfxBus, { lp: 3000 }); osc(t + 0.33, 'square', 1200, 0, 0, 0.035, 0.001, 0.02, sfxBus, { lp: 3000 }); },
  lowFuel() { if (!AC) return; const t = T(); [0, 0.22].forEach((d) => osc(t + d, 'square', 880, 0, 0, 0.08, 0.004, 0.12, sfxBus, { lp: 2500 })); },
  dry() { if (!AC) return; const t = T(); duck(2); for (let i = 0; i < 5; i++) { osc(t + i * 0.18, 'sawtooth', 70 - i * 6, 40, 0.12, 0.25, 0.01, 0.12, sfxBus, { lp: 500 }); noise(t + i * 0.18, 'lowpass', 400, 1, 0.3, 0.005, 0.06, sfxBus); } },
  arrive() { if (!AC) return; const t = T() + 0.05; duck(2.5); [0, 4, 7, 12, 7, 12, 16, 19, 24].forEach((s, i) => bell(t + i * 0.08, hz(s + 7), 0.22, i === 8 ? 1 : 0.3, sfxBus, 0.4)); noise(t, 'bandpass', 900, 0.7, 0.3, 0.15, 1.2, sfxBus, 0.3, 1400); },
  win() { if (!AC) return; const t = T() + 0.1; duck(3); [0, 4, 7, 11, 12, 16, 19, 23, 24].forEach((s, i) => osc(t + i * 0.09, 'triangle', hz(s + 7), 0, 0, 0.18, 0.004, i === 8 ? 1.4 : 0.3, sfxBus, { send: 0.45 })); },
  lose() { if (!AC) return; const t = T(); [7, 5, 3, 0].forEach((s, i) => osc(t + i * 0.16, 'triangle', hz(s), 0, 0, 0.18, 0.004, 0.28, sfxBus, { send: 0.3 })); },
  postcard() { if (!AC) return; const t = T() + 0.3; [0, 4, 7, 11, 14, 19].forEach((s, i) => osc(t + i * 0.05, 'sine', hz(s + 24), 0, 0, 0.12, 0.002, 0.45, sfxBus, { send: 0.5 })); },
  ui() { if (!AC) return; const t = T(); bell(t, hz(19), 0.16, 0.12, sfxBus, 0.1); },
  no() { if (!AC) return; const t = T(); osc(t, 'square', 200, 150, 0.1, 0.08, 0.003, 0.12, sfxBus, { lp: 1200 }); },
};

// ---------- songs ----------
// A song per region. Each bar has a chord (semitones from the key); the bass
// plays `bass` (step: [semitone, length]) on the chord's root; `lead` is a
// 64-step tune ('.' holds, '-' rests, digits index the scale).
// level 0: kick, snare, a sparse bass   1 (60% speed): + hats, full bass
// level 2 (85% speed): + keys            3 (slingshot or chain x2): + the lead
const PENTA = [0, 2, 4, 7, 9, 12, 14, 16, 19, 21];
const MINP = [0, 3, 5, 7, 10, 12, 15, 17, 19, 22];
const MIX = [0, 2, 4, 5, 7, 9, 10, 12, 14, 16];
const M7 = (r) => [r, r + 4, r + 7, r + 11], m7 = (r) => [r, r + 3, r + 7, r + 10], D7 = (r) => [r, r + 4, r + 7, r + 10], M = (r) => [r, r + 4, r + 7, r + 12];
export const SONGS = {
  orchard: { bpm: 118, key: 7, chords: [M(0), M(5), M(0), M(7)], scale: PENTA, swing: 0.08, keys: 'banjo',
    bass: { 0: [0, 2], 4: [7, 2], 8: [0, 2], 12: [7, 2] }, lead: '4.5.7...' + '5.4.2...' + '4.5.7.8.' + '7.......' },
  salt: { bpm: 104, key: 2, chords: [m7(0), m7(0), M7(10), D7(7)], scale: MINP, swing: 0.1, keys: 'twang',
    bass: { 0: [0, 3], 3: [0, 1], 6: [10, 2], 10: [7, 2], 14: [5, 2] }, lead: '5...4.3.' + '2...----' + '3.4.5.7.' + '5.......' },
  cliff: { bpm: 112, key: 9, chords: [M7(0), M7(5), m7(9), D7(7)], scale: PENTA, swing: 0.06, keys: 'steel',
    bass: { 0: [0, 2], 3: [7, 1], 6: [12, 2], 8: [0, 2], 11: [7, 1], 14: [9, 2] }, lead: '7.6.5.4.' + '5...2...' + '4.5.6.7.' + '6.......' },
  pines: { bpm: 100, key: 4, chords: [m7(0), M7(8), M7(3), D7(10)], scale: MINP, swing: 0, keys: 'bells',
    bass: { 0: [0, 4], 4: [7, 2], 8: [0, 4], 12: [10, 2] }, lead: '5.......' + '4.3.4.5.' + '7...6...' + '5...----' },
  motor: { bpm: 126, key: 0, chords: [m7(0), m7(5), M7(8), D7(7)], scale: MINP, swing: 0, keys: 'synth',
    bass: { 0: [0, 1], 2: [0, 1], 3: [12, 1], 6: [0, 1], 8: [0, 1], 10: [10, 1], 11: [12, 1], 14: [7, 2] }, lead: '5.4.5.7.' + '6...5.4.' + '3.4.5.3.' + '2...----' },
  neon: { bpm: 120, key: 5, chords: [m7(0), M7(8), M7(3), D7(10)], scale: MINP, swing: 0, keys: 'synth',
    bass: { 0: [0, 2], 3: [0, 1], 4: [12, 1], 6: [0, 1], 8: [0, 2], 11: [10, 1], 12: [12, 1], 14: [7, 2] }, lead: '7.5.4.5.' + '7...8.7.' + '5.4.3.2.' + '3...----' },
};
SONGS.title = Object.assign({}, SONGS.orchard, { bpm: 108, keys: 'steel' });
SONGS.town = Object.assign({}, SONGS.cliff, { bpm: 96 });
void MIX;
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
  song = SONGS[id] || SONGS.orchard; song.id = id; songMode = mode || 'game'; levelFn = getLevel || (() => 0);
  bpm = song.bpm; nextT = AC.currentTime + 0.1; step = 0; beats.length = 0;
  clearInterval(schedTimer); schedTimer = setInterval(schedule, 25); schedule();
  musicBus.gain.cancelScheduledValues(0); musicBus.gain.value = musicVol * MUSIC_TRIM * (mode === 'menu' ? 0.7 : 1);
  openFilter(mode === 'menu' ? 1 : 0.5);
}
export function stopSong() { clearInterval(schedTimer); schedTimer = null; songMode = 'none'; }
export function fadeSong(sec) { if (!musicBus) return; musicBus.gain.setTargetAtTime(0.0001, AC.currentTime, sec / 3); setTimeout(stopSong, sec * 1000); }
let ducking = 0;
export function duck(sec) { if (!musicLP) return; const t = AC.currentTime; ducking = t + sec; musicLP.frequency.cancelScheduledValues(t); musicLP.frequency.setTargetAtTime(600, t, 0.03); }
// the music opens up as you go faster (0-1)
export function openFilter(f) { if (!musicLP || AC.currentTime < ducking) return; musicLP.frequency.setTargetAtTime(1400 + Math.max(0, Math.min(1, f)) * 8000, AC.currentTime, 0.25); }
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
  while (nextT < ahead) { const sp = 60 / bpm / 4, sw = step % 2 ? sp * (song.swing || 0) : 0; playStep(step, nextT + sw); nextT += sp; step++; }
}
function playStep(s, t) {
  if (songMode === 'none') return;
  const st = s % 16, bar = Math.floor(s / 16) % 4, menu = songMode === 'menu';
  if (st % 4 === 0) { beats.push(t); if (beats.length > 8) beats.shift(); }
  const L = menu ? 2 : levelFn(), S = song, key = S.key, ch = S.chords[bar], sp = 60 / bpm / 4;
  // kick: four on the floor once you're moving
  if (st % 8 === 0 || (L >= 1 && st % 4 === 0) || (L >= 3 && st === 14)) { osc(t, 'sine', 140, 44, 0.12, 0.55, 0.002, 0.24, musicBus); noise(t, 'lowpass', 2500, 0.7, 0.05, 0.001, 0.02, musicBus); }
  // snare
  if (st === 4 || st === 12) { noise(t, 'bandpass', 1800, 0.9, 0.22, 0.002, 0.12, musicBus, 0.2); osc(t, 'triangle', 220, 160, 0.05, 0.12, 0.002, 0.06, musicBus); }
  // hats
  if (L >= 1 && st % 2 === 0) noise(t, 'highpass', 7800, 0.8, st % 4 === 2 ? 0.085 : 0.04, 0.002, st === 14 ? 0.12 : 0.03, musicBus);
  // bass
  const b = S.bass[st];
  if (b && (L >= 1 || st === 0 || st === 8 || menu)) {
    const f = hz(key + ch[0] + b[0] - 24);
    osc(t, 'sawtooth', f, 0, 0, 0.2, 0.004, b[1] * sp * 0.9, musicBus, { lp: 700, q: 4 });
    osc(t, 'sine', f / 2, 0, 0, 0.22, 0.004, b[1] * sp * 0.9, musicBus);
  }
  // keys
  if (L >= 2 && (st === 2 || st === 6 || st === 10 || st === 14)) ch.forEach((n, i) => {
    const f = hz(key + n);
    if (S.keys === 'banjo') { if (i < 3) osc(t + i * 0.02, 'triangle', f * 2, 0, 0, 0.04, 0.001, 0.18, musicBus, { lp: 3500 }); }
    else if (S.keys === 'twang') osc(t, 'sawtooth', f, f * 0.98, 0.2, 0.02, 0.003, 0.3, musicBus, { lp: 1800, lp2: 600, send: 0.3 });
    else if (S.keys === 'steel') { osc(t, 'sine', f * 2, 0, 0, 0.035, 0.002, 0.4, musicBus, { send: 0.4 }); osc(t, 'sine', f * 4.02, 0, 0, 0.01, 0.001, 0.15, musicBus); }
    else if (S.keys === 'bells') osc(t, 'sine', f * 2, 0, 0, 0.03, 0.002, 0.6, musicBus, { send: 0.5 });
    else osc(t, 'sawtooth', f, 0, 0, 0.022, 0.004, sp * 1.8, musicBus, { lp: 2600, lp2: 700, send: 0.3, det: 8 });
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
