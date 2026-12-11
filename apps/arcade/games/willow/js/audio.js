// Everything you hear, synthesised with Web Audio: willow on leather (a
// hollow wooden "tock", brighter from the middle of the bat), the bounce on
// the pitch, stumps clattering, a village crowd that claps and cheers,
// birdsong between balls, and a summer tune per sky that adds layers as
// the chase goes your way. The engine is Hoops'.
export let AC = null;
const SFX_BOOST = 2.2, MUSIC_TRIM = 0.5;
let outGain, musicBus, musicLP, sfxBus, crowdBus, verbIn, noiseBuf;
let musicVol = 0.5, sfxVol = 0.85, muted = false, suspendedByGame = false;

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
  // open air: a short, soft tail
  const ir = AC.createBuffer(2, Math.floor(AC.sampleRate * 0.9), AC.sampleRate);
  for (let c = 0; c < 2; c++) { const d = ir.getChannelData(c); for (let i = 0; i < d.length; i++) d[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / d.length, 4); }
  const verb = AC.createConvolver(); verb.buffer = ir;
  verbIn = AC.createGain(); verbIn.gain.value = 0.3; verbIn.connect(verb); verb.connect(outGain);
  if (!ctx) { const s = AC.createBufferSource(); s.buffer = AC.createBuffer(1, 1, 22050); s.connect(AC.destination); s.start(0); }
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
const hz = (semi) => 261.63 * Math.pow(2, semi / 12);
const T = () => AC.currentTime;
function bell(t, f, v, d, bus, send) { osc(t, 'sine', f, 0, 0, v, 0.002, d, bus, { send }); osc(t, 'sine', f * 2.01, 0, 0, v * 0.3, 0.001, d * 0.4, bus); }

// ---------- the crowd: a village murmur, claps and cheers ----------
let murmur = null;
export function crowdOn(level) {
  if (!AC) return;
  crowdOff();
  const s = AC.createBufferSource(); s.buffer = noiseBuf; s.loop = true;
  const f = AC.createBiquadFilter(); f.type = 'bandpass'; f.frequency.value = 600; f.Q.value = 0.7;
  const g = AC.createGain(); g.gain.value = 0.0001; g.gain.setTargetAtTime(0.035 * level, AC.currentTime, 0.8);
  s.connect(f); f.connect(g); g.connect(crowdBus); s.start();
  murmur = { s, g };
}
export function crowdOff() { if (!murmur || !AC) return; const m = murmur; murmur = null; m.g.gain.setTargetAtTime(0.0001, AC.currentTime, 0.2); setTimeout(() => { try { m.s.stop(); } catch (e) {} }, 800); }
// many people clapping: short bright noise bursts at random
function applause(t, size, len) {
  const n = Math.round(20 + size * 40);
  for (let i = 0; i < n; i++) { const tt = t + Math.random() * len; noise(tt, 'bandpass', 1400 + Math.random() * 1500, 1.4, (0.05 + Math.random() * 0.06) * size, 0.002, 0.04, crowdBus); }
}
function cheer(t, size) {
  noise(t, 'bandpass', 850, 0.7, 0.3 * size, 0.15, 0.9 + size * 0.4, crowdBus, 0.3, 1200);
  for (let i = 0; i < 3 + size * 3; i++) osc(t + Math.random() * 0.25, 'sawtooth', 380 + Math.random() * 360, 560 + Math.random() * 400, 0.3, 0.011 * size, 0.06, 0.45 + Math.random() * 0.4, crowdBus, { lp: 1700 });
}
function groan(t) { for (let i = 0; i < 5; i++) osc(t + Math.random() * 0.1, 'sawtooth', 300 + Math.random() * 110, 160 + Math.random() * 40, 0.7, 0.014, 0.08, 0.7, crowdBus, { lp: 900 }); }
function ooh(t) { for (let i = 0; i < 5; i++) osc(t + Math.random() * 0.08, 'sawtooth', 250 + Math.random() * 90, 380 + Math.random() * 90, 0.25, 0.014, 0.08, 0.55, crowdBus, { lp: 1100 }); }

// ---------- effects ----------
export const sfx = {
  // the bowler's footfalls in the run-up
  step(v) { if (!AC) return; const t = T(); noise(t, 'lowpass', 500, 0.8, 0.06 * v, 0.002, 0.05, sfxBus); },
  release() { if (!AC) return; const t = T(); noise(t, 'bandpass', 900, 1, 0.12, 0.01, 0.12, sfxBus, 0, 2400); },
  bounce(spin) { if (!AC) return; const t = T(); osc(t, 'sine', spin ? 150 : 120, 70, 0.06, 0.5, 0.002, 0.08, sfxBus); noise(t, 'lowpass', 1300, 0.8, 0.25, 0.001, 0.04, sfxBus); },
  // willow on leather: a hollow wooden knock with a ring; perfect rings brightest
  bat(tier) {
    if (!AC) return; const t = T(), p = tier === 'perfect' ? 1 : tier === 'good' ? 0.75 : 0.4;
    [[1, 1], [2.3, 0.45], [3.9, 0.22]].forEach(([m, a]) => osc(t, 'sine', (tier === 'perfect' ? 780 : 690) * m, 0, 0, 0.7 * a * p, 0.001, 0.09 + 0.1 * p / m, sfxBus, { send: 0.2 }));
    noise(t, 'bandpass', 2600, 1.2, 0.5 * p, 0.001, 0.03, sfxBus);
    osc(t, 'triangle', 220, 160, 0.06, 0.35 * p, 0.001, 0.08, sfxBus);
    if (tier === 'perfect') bell(t + 0.02, hz(31), 0.08, 0.5, sfxBus, 0.4);
  },
  edge() { if (!AC) return; const t = T(); osc(t, 'square', 1800, 900, 0.03, 0.08, 0.001, 0.05, sfxBus, { lp: 4000 }); noise(t, 'highpass', 3000, 1, 0.2, 0.001, 0.03, sfxBus); ooh(t + 0.1); },
  whoosh() { if (!AC) return; const t = T(); noise(t, 'bandpass', 700, 0.8, 0.22, 0.04, 0.16, sfxBus, 0, 1800); },
  gloves() { if (!AC) return; const t = T(); noise(t, 'lowpass', 900, 0.8, 0.35, 0.001, 0.06, sfxBus); osc(t, 'sine', 170, 110, 0.04, 0.3, 0.001, 0.06, sfxBus); },
  stumps() {
    if (!AC) return; const t = T();
    for (let i = 0; i < 3; i++) { osc(t + i * 0.03, 'triangle', 420 + i * 70, 300, 0.1, 0.4, 0.001, 0.12, sfxBus, { send: 0.2 }); noise(t + i * 0.03, 'bandpass', 1800, 2, 0.3, 0.001, 0.05, sfxBus); }
    groan(t + 0.15);
  },
  catch() { if (!AC) return; const t = T(); noise(t, 'lowpass', 800, 0.8, 0.45, 0.001, 0.07, sfxBus); osc(t, 'sine', 160, 100, 0.05, 0.4, 0.001, 0.07, sfxBus); },
  out() { if (!AC) return; const t = T() + 0.15; [7, 3, 0, -5].forEach((s, i) => osc(t + i * 0.12, 'triangle', hz(s + 5), 0, 0, 0.12, 0.004, 0.2, sfxBus)); cheer(t, 0.9); },
  dropped() { if (!AC) return; const t = T(); ooh(t); groan(t + 0.35); },
  rope() { if (!AC) return; const t = T(); osc(t, 'sine', 240, 160, 0.1, 0.2, 0.002, 0.12, sfxBus); },
  runs(n) { if (!AC) return; const t = T(); applause(t, 0.35 + n * 0.15, 0.9); },
  four() { if (!AC) return; const t = T(); duck(1.4); [0, 4, 7, 12].forEach((s, i) => bell(t + 0.05 + i * 0.07, hz(s + 12), 0.2, 0.3, sfxBus, 0.3)); applause(t, 1.4, 1.8); cheer(t, 1.3); },
  six() { if (!AC) return; const t = T(); duck(2); [0, 4, 7, 12, 16, 19, 24].forEach((s, i) => osc(t + 0.1 + i * 0.06, 'square', hz(s + 12), 0, 0, 0.13, 0.004, 0.2, sfxBus, { lp: 3600, send: 0.3 })); applause(t, 2, 2.6); cheer(t, 2.2); },
  dot() { if (!AC) return; const t = T(); applause(t, 0.18, 0.5); },
  win() { if (!AC) return; const t = T() + 0.1; duck(3); [0, 4, 7, 12, 7, 12, 16, 19, 24].forEach((s, i) => bell(t + i * 0.1, hz(s + 7), 0.22, i === 8 ? 1.2 : 0.32, sfxBus, 0.4)); applause(t, 2.4, 3.5); cheer(t, 2.5); },
  lose() { if (!AC) return; const t = T() + 0.1; [7, 5, 3, 0].forEach((s, i) => osc(t + i * 0.22, 'triangle', hz(s), 0, 0, 0.14, 0.01, 0.4, sfxBus, { send: 0.3 })); applause(t + 0.8, 0.6, 2); },
  stamp() { if (!AC) return; const t = T() + 0.2; noise(t, 'lowpass', 600, 0.8, 0.6, 0.001, 0.08, sfxBus); [0, 4, 7, 11, 14].forEach((s, i) => osc(t + 0.1 + i * 0.05, 'sine', hz(s + 24), 0, 0, 0.12, 0.002, 0.45, sfxBus, { send: 0.5 })); },
  over() { if (!AC) return; const t = T(); applause(t, 0.4, 1.2); },
  ui() { if (!AC) return; const t = T(); bell(t, hz(19), 0.14, 0.12, sfxBus, 0.1); },
};
// a few notes of birdsong, now and then, between balls
export function bird() {
  if (!AC) return; const t = T(), base = 2600 + Math.random() * 1600, n = 2 + Math.floor(Math.random() * 4);
  for (let i = 0; i < n; i++) osc(t + i * 0.11, 'sine', base * (1 + Math.random() * 0.2), base * (1.25 + Math.random() * 0.3), 0.07, 0.035, 0.005, 0.07, crowdBus, { send: 0.3 });
}

// ---------- songs ----------
// A light summer tune per sky (and the title). Each bar has a chord; the
// bass plays `bass` on its root; `lead` is a 64-step tune ('.' holds, '-'
// rests, digits index the scale).
// level 0: brushes and a soft bass   1: + full bass and a shaker
// level 2: + guitar strums           3: + the tune (a whistle, a fiddle)
const MAJ = [0, 2, 4, 5, 7, 9, 11, 12, 14, 16];
const PENTA = [0, 2, 4, 7, 9, 12, 14, 16, 19, 21];
const MIX = [0, 2, 4, 5, 7, 9, 10, 12, 14, 16];
const M = (r) => [r, r + 4, r + 7], m = (r) => [r, r + 3, r + 7], M7 = (r) => [r, r + 4, r + 7, r + 11];
export const SONGS = {
  noon: { bpm: 104, key: 7, chords: [M(0), M(5), m(9), M(7)], scale: MAJ, swing: 0.1, voice: 'whistle',
    bass: { 0: [0, 3], 4: [7, 2], 8: [0, 3], 12: [4, 2], 14: [7, 2] }, lead: '4.5.7...' + '5.4.2...' + '4.4.5.7.' + '9...----' },
  afternoon: { bpm: 98, key: 2, chords: [M7(0), M(5), M(7), M(0)], scale: PENTA, swing: 0.12, voice: 'fiddle',
    bass: { 0: [0, 2], 3: [7, 1], 6: [0, 2], 8: [5, 2], 12: [7, 2], 14: [9, 2] }, lead: '3.4.5.4.' + '3...2.1.' + '2.3.4.6.' + '5...----' },
  golden: { bpm: 96, key: 5, chords: [M(0), m(4), M(5), M(7)], scale: MIX, swing: 0.14, voice: 'fiddle',
    bass: { 0: [0, 3], 4: [7, 1], 6: [5, 2], 8: [0, 2], 11: [4, 1], 12: [7, 2] }, lead: '5.4.3.4.' + '5...7...' + '6.5.4.2.' + '4...----' },
  dusk: { bpm: 112, key: 9, chords: [m(0), M(8), M(3), M(10)], scale: [0, 2, 3, 5, 7, 8, 10, 12, 14, 15], swing: 0.06, voice: 'whistle',
    bass: { 0: [0, 1], 2: [0, 1], 4: [7, 1], 6: [0, 1], 8: [0, 1], 10: [10, 1], 12: [7, 2] }, lead: '4.5.6.5.' + '4...2.3.' + '4.6.7.6.' + '5...----' },
};
SONGS.title = Object.assign({}, SONGS.noon, { bpm: 96 });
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
export function getSongMode() { return songMode; }
export function startSong(id, mode, getLevel) {
  if (!AC) return;
  song = SONGS[id] || SONGS.noon; song.id = id; songMode = mode || 'game'; levelFn = getLevel || (() => 0);
  bpm = song.bpm; nextT = AC.currentTime + 0.1; step = 0;
  clearInterval(schedTimer); schedTimer = setInterval(schedule, 25); schedule();
  musicBus.gain.cancelScheduledValues(0); musicBus.gain.value = musicVol * MUSIC_TRIM * (mode === 'menu' ? 0.75 : 1);
}
export function stopSong() { clearInterval(schedTimer); schedTimer = null; songMode = 'none'; }
export function fadeSong(sec) { if (!musicBus) return; musicBus.gain.setTargetAtTime(0.0001, AC.currentTime, sec / 3); setTimeout(stopSong, sec * 1000); }
export function duck(sec) { if (!musicLP) return; const t = AC.currentTime; musicLP.frequency.cancelScheduledValues(t); musicLP.frequency.setTargetAtTime(700, t, 0.03); musicLP.frequency.setTargetAtTime(9000, t + sec, 0.3); }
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
  const L = menu ? 2 : levelFn(), S = song, key = S.key, ch = S.chords[bar], sp = 60 / bpm / 4;
  // brushes on the snare, a soft kick
  if (st === 0 || st === 8) osc(t, 'sine', 110, 50, 0.12, 0.4, 0.002, 0.2, musicBus);
  if (st === 4 || st === 12) noise(t, 'bandpass', 2200, 0.6, 0.12, 0.01, 0.16, musicBus, 0.2);
  if (st % 2 === 1) noise(t, 'highpass', 5000, 0.6, 0.025, 0.004, 0.05, musicBus);
  // shaker
  if (L >= 1 && st % 2 === 0) noise(t, 'highpass', 7000, 0.8, st % 4 === 2 ? 0.06 : 0.03, 0.006, 0.04, musicBus);
  // bass
  const b = S.bass[st];
  if (b && (L >= 1 || st === 0 || st === 8 || menu)) {
    const f = hz(key + ch[0] + b[0] - 24);
    osc(t, 'triangle', f, 0, 0, 0.3, 0.006, b[1] * sp * 0.9, musicBus, { lp: 700, q: 2 });
  }
  // a strummed guitar on the off-beats
  if (L >= 2 && (st === 2 || st === 6 || st === 10 || st === 14)) ch.forEach((n, i) => {
    const f = hz(key + n);
    osc(t + i * 0.012, 'triangle', f, 0, 0, 0.03, 0.003, 0.25, musicBus, { lp: 2400, send: 0.2 });
    osc(t + i * 0.012, 'sawtooth', f * 2, 0, 0, 0.008, 0.003, 0.12, musicBus, { lp: 3000 });
  });
  // the tune
  if (L >= 3 || (menu && bar >= 2)) {
    const ln = parseLead(S)[s % 64];
    if (ln) {
      const f = hz(key + ln[0] + 12), d = ln[1] * sp * 0.92, v = menu ? 0.05 : 0.075;
      if (S.voice === 'whistle') { osc(t, 'sine', f * 2, 0, 0, v, 0.02, d, musicBus, { vib: ln[1] >= 4, vibF: 5.5, vibD: 0.012, send: 0.4 }); }
      else { osc(t, 'sawtooth', f, 0, 0, v * 0.45, 0.03, d, musicBus, { lp: 2200, vib: true, vibF: 5.5, vibD: 0.01, send: 0.4 }); }
    }
  }
}
export function scheduleTo(sec) { while (nextT < sec) { playStep(step, nextT); nextT += 60 / bpm / 4; step++; } }
