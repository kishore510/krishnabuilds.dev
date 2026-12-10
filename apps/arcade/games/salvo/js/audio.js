// Everything you hear, synthesised with Web Audio: cannons, whistling
// shells, splashes, blasts and creaking wrecks, sonar pings, torpedoes,
// each admiral's babble, and a song per admiral that adds layers as you
// do well (hats and the full bass on a hit, keys once you lead, a lead
// line when they're down to one ship) and a tense pulse when you are.
export let AC = null;
const SFX_BOOST = 2.4, MUSIC_TRIM = 0.45; // effects sit above the music (peaks measured offline)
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
  // open water: a long, soft tail
  const ir = AC.createBuffer(2, Math.floor(AC.sampleRate * 1.6), AC.sampleRate);
  for (let c = 0; c < 2; c++) { const d = ir.getChannelData(c); for (let i = 0; i < d.length; i++) d[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / d.length, 3); }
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
export const sfx = {
  // your cannon: a deep thump with a crack on top
  cannon(k) {
    if (!AC) return; const t = T() + (k || 0) * 0.07;
    osc(t, 'sine', 140, 38, 0.3, 1.1, 0.002, 0.4, sfxBus, { send: 0.35 });
    noise(t, 'lowpass', 2400, 0.8, 0.9, 0.002, 0.22, sfxBus, 0.3, 280);
    noise(t, 'highpass', 3000, 0.7, 0.25, 0.001, 0.04, sfxBus);
  },
  // a shell coming in: a falling whistle
  whistle(dur) { if (!AC) return; const t = T(); osc(t, 'sine', 2300, 700, dur || 0.5, 0.09, 0.05, (dur || 0.5) - 0.05, sfxBus, { vib: true, vibF: 9, vibD: 0.01 }); },
  splash(k) {
    if (!AC) return; const t = T() + (k || 0) * 0.05;
    noise(t, 'bandpass', 1400, 0.8, 0.9, 0.004, 0.35, sfxBus, 0.25, 500);
    noise(t + 0.02, 'highpass', 4000, 0.6, 0.18, 0.01, 0.25, sfxBus);
    osc(t, 'sine', 420, 160, 0.12, 0.12, 0.002, 0.12, sfxBus);
  },
  hit(k) {
    if (!AC) return; const t = T() + (k || 0) * 0.05; duck(0.5);
    osc(t, 'sine', 110, 30, 0.4, 1.0, 0.002, 0.5, sfxBus, { send: 0.45 });
    noise(t, 'lowpass', 3600, 0.7, 1.0, 0.002, 0.45, sfxBus, 0.45, 220);
    for (let i = 0; i < 5; i++) noise(t + 0.1 + Math.random() * 0.35, 'bandpass', 2500 + Math.random() * 3000, 3, 0.3, 0.001, 0.03, sfxBus, 0.2);
  },
  // a ship going down: a big blast, a groaning hull, then bubbles
  sunk() {
    if (!AC) return; const t = T(); duck(1.6);
    osc(t, 'sine', 90, 25, 0.7, 0.95, 0.002, 0.9, sfxBus, { send: 0.5 });
    noise(t, 'lowpass', 2000, 0.7, 0.85, 0.003, 0.9, sfxBus, 0.5, 120);
    osc(t + 0.35, 'sawtooth', 90, 55, 0.9, 0.22, 0.12, 0.8, sfxBus, { lp: 400, q: 6, vib: true, vibF: 7, vibD: 0.05 });
    for (let i = 0; i < 9; i++) osc(t + 0.6 + i * 0.09 + Math.random() * 0.05, 'sine', 300 + Math.random() * 500, 900 + Math.random() * 500, 0.05, 0.08, 0.002, 0.05, sfxBus);
  },
  // the sonar: a ping, its echo, then a blip for each part it heard
  sonar(n) {
    if (!AC) return; const t = T();
    osc(t, 'sine', 1180, 0, 0, 0.45, 0.003, 0.9, sfxBus, { send: 0.7 }); osc(t, 'sine', 2360, 0, 0, 0.06, 0.003, 0.3, sfxBus);
    for (let i = 0; i < Math.min(n, 9); i++) osc(t + 0.55 + i * 0.11, 'triangle', 880 + i * 40, 0, 0, 0.16, 0.003, 0.07, sfxBus);
    if (!n) osc(t + 0.55, 'triangle', 440, 330, 0.2, 0.12, 0.003, 0.2, sfxBus);
  },
  torpedo() { if (!AC) return; const t = T(); osc(t, 'sine', 300, 120, 0.2, 0.8, 0.002, 0.2, sfxBus); noise(t, 'bandpass', 700, 1.5, 0.8, 0.1, 0.9, sfxBus, 0.2, 1400); for (let i = 0; i < 8; i++) osc(t + 0.15 + i * 0.08, 'sine', 400 + Math.random() * 300, 800, 0.04, 0.06, 0.002, 0.04, sfxBus); },
  fizzle() { if (!AC) return; const t = T(); osc(t, 'triangle', 500, 250, 0.3, 0.12, 0.01, 0.3, sfxBus); },
  mortar(k) { if (!AC) return; const t = T() + (k || 0) * 0.06; osc(t, 'sine', 220, 70, 0.12, 0.7, 0.002, 0.15, sfxBus); noise(t, 'bandpass', 900, 1, 0.5, 0.002, 0.1, sfxBus); },
  loaded() { if (!AC) return; const t = T(); bell(t, hz(19), 0.14, 0.25, sfxBus, 0.3); bell(t + 0.07, hz(26), 0.12, 0.35, sfxBus, 0.3); },
  pick() { if (!AC) return; const t = T(); osc(t, 'square', 900, 1300, 0.04, 0.06, 0.002, 0.05, sfxBus, { lp: 3000 }); },
  turn() { if (!AC) return; const t = T(); noise(t, 'bandpass', 1800, 2, 0.25, 0.002, 0.05, sfxBus); osc(t, 'triangle', 600, 800, 0.05, 0.1, 0.002, 0.06, sfxBus); },
  aim() { if (!AC) return; const t = T(); osc(t, 'sine', 1500, 0, 0, 0.1, 0.002, 0.03, sfxBus); },
  silenced() { if (!AC) return; const t = T() + 0.3; [7, 4, 0, -5].forEach((s, i) => osc(t + i * 0.08, 'square', hz(s + 12), 0, 0, 0.07, 0.003, 0.1, sfxBus, { lp: 1800 })); },
  creak() { if (!AC) return; const t = T(); osc(t, 'sawtooth', 70, 95, 0.5, 0.08, 0.1, 0.5, sfxBus, { lp: 500, q: 8 }); },
  place() { if (!AC) return; const t = T(); noise(t, 'lowpass', 700, 1, 0.4, 0.002, 0.1, sfxBus); osc(t, 'sine', 260, 180, 0.06, 0.2, 0.002, 0.08, sfxBus); },
  // the admiral speaks: a few pitched blips in their own voice
  talk(animal, n) {
    if (!AC) return; const t = T();
    const V = { penguin: [880, 'square', 1.2], crab: [620, 'square', 0.9], octopus: [330, 'sine', 0.8], pelican: [520, 'sawtooth', 1.4], walrus: [150, 'sawtooth', 0.7] }[animal] || [500, 'square', 1];
    for (let i = 0; i < (n || 5); i++) { const f = V[0] * (1 + (Math.sin(i * 2.3) * 0.18)); osc(t + i * 0.075 / V[2], V[1], f, f * 0.92, 0.05, 0.13, 0.004, 0.05, sfxBus, { lp: 2400 }); }
  },
  bell() { if (!AC) return; const t = T(); for (let i = 0; i < 2; i++) bell(t + i * 0.35, hz(7), 0.22, 1.2, sfxBus, 0.5); },
  win() { if (!AC) return; const t = T() + 0.05; duck(2.4); [0, 4, 7, 12, 7, 12, 16, 19, 24].forEach((s, i) => { bell(t + i * 0.09, hz(s + 7), 0.2, i === 8 ? 1.2 : 0.3, sfxBus, 0.4); osc(t + i * 0.09, 'triangle', hz(s - 5), 0, 0, 0.12, 0.004, 0.2, sfxBus); }); },
  lose() { if (!AC) return; const t = T() + 0.1; [12, 11, 10, 9, 7, 4, 0].forEach((s, i) => osc(t + i * 0.15, 'triangle', hz(s + 2), 0, 0, 0.18, 0.004, i === 6 ? 0.9 : 0.16, sfxBus, { send: 0.3 })); },
  flag() { if (!AC) return; const t = T() + 0.1; [0, 4, 7, 11, 14, 19, 23].forEach((s, i) => osc(t + i * 0.06, 'sine', hz(s + 24), 0, 0, 0.12, 0.002, 0.5, sfxBus, { send: 0.5 })); },
  ui() { if (!AC) return; const t = T(); bell(t, hz(19), 0.16, 0.12, sfxBus, 0.1); },
  no() { if (!AC) return; const t = T(); osc(t, 'square', 200, 150, 0.1, 0.08, 0.003, 0.12, sfxBus, { lp: 1200 }); },
};

// ---------- songs ----------
// A song per admiral and one for the harbour. Each bar has a chord
// (semitones from the key); `bass` maps a step to [semitone, length];
// `lead` is a 64-step tune ('.' holds, '-' rests, digits index the scale).
// level 0: a soft kick, a pad and the root   1 (you've hit): + hats, the bass line
// level 2 (you lead): + keys                 3 (they're down to one): + the lead
// tense (you're down to two or fewer): a low pulse and a tom
const MAJ = [0, 2, 4, 5, 7, 9, 11, 12, 14, 16];
const MIX = [0, 2, 4, 5, 7, 9, 10, 12, 14, 16];
const DOR = [0, 2, 3, 5, 7, 9, 10, 12, 14, 15];
const MIN = [0, 2, 3, 5, 7, 8, 10, 12, 14, 15];
const MAJP = [0, 2, 4, 7, 9, 12, 14, 16, 19, 21];
const M = (r) => [r, r + 4, r + 7], m = (r) => [r, r + 3, r + 7], D7 = (r) => [r, r + 4, r + 7, r + 10];
export const SONGS = {
  harbour: { bpm: 100, key: 2, chords: [M(0), M(5), M(7), M(0)], scale: MAJ, keys: 'squeeze', bass: { 0: [0, 3], 6: [7, 2], 8: [0, 3], 14: [7, 2] }, lead: '4.5.4.2.' + '0...----' + '2.4.5.7.' + '6...4...' },
  ice: { bpm: 116, key: 7, chords: [M(0), m(9), M(5), D7(7)], scale: MAJP, keys: 'bells', bass: { 0: [0, 2], 4: [7, 2], 8: [0, 2], 12: [7, 2] }, lead: '2.3.4.3.' + '2.0.1...' + '4.5.6.5.' + '4...----' },
  reef: { bpm: 122, key: 5, chords: [M(0), M(5), M(7), M(5)], scale: MIX, keys: 'marimba', bass: { 0: [0, 1], 3: [0, 1], 6: [7, 1], 8: [5, 1], 11: [5, 1], 14: [7, 1] }, lead: '4.4.5.4.' + '2...----' + '4.5.7.5.' + '4.2.0...' },
  deep: { bpm: 88, key: 1, chords: [m(0), M(8), m(5), m(7)], scale: MIN, keys: 'glass', bass: { 0: [0, 6], 8: [7, 4], 12: [5, 4] }, lead: '4...3.2.' + '1...----' + '2.3.4.6.' + '4.......' },
  sunset: { bpm: 128, key: 0, chords: [M(0), D7(10), M(5), D7(7)], scale: MIX, keys: 'brass', bass: { 0: [0, 2], 2: [12, 1], 4: [7, 2], 6: [12, 1], 8: [5, 2], 10: [12, 1], 12: [7, 2], 14: [10, 1] }, lead: '7.7.6.4.' + '5.4.2...' + '4.5.6.7.' + '9...----' },
  storm: { bpm: 112, key: 9, chords: [m(0), m(0), M(8), D7(7)], scale: DOR, keys: 'organ', bass: { 0: [0, 1], 2: [0, 1], 4: [12, 1], 6: [0, 1], 8: [0, 1], 10: [7, 1], 12: [10, 1], 14: [7, 1] }, lead: '4.3.4.6.' + '4...2...' + '3.4.3.2.' + '0...----' },
};
SONGS.title = Object.assign({}, SONGS.harbour, { bpm: 92 });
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

let nextT = 0, step = 0, schedTimer = null, song = null, songMode = 'none', levelFn = () => ({ L: 0, tense: 0 }), bpm = 100;
const beats = [];
export function getSongMode() { return songMode; }
export function getSong() { return song && song.id; }
export function startSong(id, mode, getLevel) {
  if (!AC) return;
  song = SONGS[id] || SONGS.harbour; song.id = id; songMode = mode || 'game'; levelFn = getLevel || (() => ({ L: 0, tense: 0 }));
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
function playStep(s, t) {
  if (songMode === 'none') return;
  const st = s % 16, bar = Math.floor(s / 16) % 4, menu = songMode === 'menu';
  if (st % 4 === 0) { beats.push(t); if (beats.length > 8) beats.shift(); }
  const lv = menu ? { L: 2, tense: 0 } : levelFn(), L = lv.L, S = song, key = S.key, ch = S.chords[bar], sp = 60 / bpm / 4;
  // kick
  if (st === 0 || st === 8 || (L >= 1 && st === 10 && S.bpm > 110)) osc(t, 'sine', 105, 42, 0.12, 0.42, 0.002, 0.22, musicBus);
  // a soft pad on the chord, every bar
  if (st === 0) ch.forEach((n) => osc(t, 'triangle', hz(key + n - 12), 0, 0, 0.018, 0.25, sp * 14, musicBus, { lp: 1200, send: 0.4 }));
  // the clap / rim on 2 and 4
  if (st === 4 || st === 12) noise(t, 'bandpass', L >= 1 ? 1900 : 1300, 1.2, L >= 1 ? 0.16 : 0.08, 0.002, 0.08, musicBus, 0.25);
  // hats from level 1
  if (L >= 1 && st % 2 === 0) noise(t, 'highpass', 8000, 0.8, st % 4 === 2 ? 0.06 : 0.03, 0.002, 0.03, musicBus);
  // bass: the root at level 0, the whole line from level 1
  const b = S.bass[st];
  if (b && (L >= 1 || st === 0 || menu)) {
    const f = hz(key + ch[0] + b[0] - 24);
    osc(t, 'triangle', f, 0, 0, 0.34, 0.003, b[1] * sp * 0.85, musicBus, { lp: 800, q: 2 });
    osc(t, 'sine', f / 2, 0, 0, 0.2, 0.003, b[1] * sp * 0.85, musicBus);
  }
  // keys from level 2
  if (L >= 2 && (st === 2 || st === 6 || st === 10 || st === 14)) ch.forEach((n) => {
    const f = hz(key + n);
    if (S.keys === 'organ') { osc(t, 'square', f, 0, 0, 0.014, 0.005, sp * 1.6, musicBus, { lp: 1800 }); osc(t, 'sine', f * 2, 0, 0, 0.02, 0.005, sp * 1.6, musicBus); }
    else if (S.keys === 'marimba') { osc(t, 'sine', f * 2, 0, 0, 0.05, 0.002, 0.16, musicBus, { send: 0.2 }); osc(t, 'sine', f * 8, 0, 0, 0.008, 0.001, 0.03, musicBus); }
    else if (S.keys === 'bells') { osc(t, 'sine', f * 2, 0, 0, 0.035, 0.002, 0.5, musicBus, { send: 0.4 }); osc(t, 'sine', f * 4.02, 0, 0, 0.01, 0.002, 0.2, musicBus); }
    else if (S.keys === 'glass') { osc(t, 'sine', f * 2, 0, 0, 0.03, 0.04, 0.7, musicBus, { send: 0.6, vib: true, vibF: 4, vibD: 0.008 }); }
    else if (S.keys === 'brass') { osc(t, 'sawtooth', f, 0, 0, 0.022, 0.02, sp * 1.4, musicBus, { lp: 1500, lp2: 900 }); }
    else { osc(t, 'sawtooth', f, 0, 0, 0.016, 0.03, sp * 1.8, musicBus, { lp: 1300, vib: true, vibF: 5, vibD: 0.01 }); } // squeeze-box
  });
  // the lead at level 3 (and on the title)
  if (L >= 3 || (menu && bar >= 2)) {
    const ln = parseLead(S)[s % 64];
    if (ln) {
      const f = hz(key + ln[0] + 12), d = ln[1] * sp * 0.92, v = menu ? 0.05 : 0.07;
      osc(t, 'triangle', f, 0, 0, v, 0.01, d, musicBus, { vib: ln[1] >= 4, vibF: 5.5, vibD: 0.012, send: 0.4 });
      osc(t, 'square', f, 0, 0, v * 0.15, 0.01, d, musicBus, { lp: 2400 });
    }
  }
  // tense: a low pulse on the off-beats and a tom
  if (lv.tense > 0) {
    if (st % 4 === 2) osc(t, 'sawtooth', hz(key + ch[0] - 24), 0, 0, 0.05 * lv.tense, 0.004, sp * 0.8, musicBus, { lp: 600 });
    if (st === 14) osc(t, 'sine', 150, 70, 0.15, 0.3 * lv.tense, 0.002, 0.2, musicBus);
  }
}
// For the offline level check only: schedule the song up to `sec` seconds.
export function scheduleTo(sec) { while (nextT < sec) { playStep(step, nextT); nextT += 60 / bpm / 4; step++; } }
