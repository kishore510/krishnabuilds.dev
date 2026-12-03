// Everything you hear is synthesised here with Web Audio: effects, the fish's
// little voice, and the zone songs (songs.js). Music runs through a lowpass
// "under the water" filter, speeds up a touch with the swim, and adds layers
// as your flow builds (the level callback).
import { SONGS, parseMelody } from './songs.js';

export let AC = null;
let outGain, musicBus, musicLP, sfxBus, voxBus, verbIn, noiseBuf;
let musicVol = 0.6, sfxVol = 0.85, muted = false, suspendedByGame = false;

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
  musicLP = AC.createBiquadFilter(); musicLP.type = 'lowpass'; musicLP.frequency.value = 5200; musicLP.Q.value = 0.5; musicLP.connect(outGain);
  musicBus = AC.createGain(); musicBus.gain.value = musicVol; musicBus.connect(musicLP);
  sfxBus = AC.createGain(); sfxBus.gain.value = sfxVol; sfxBus.connect(outGain);
  voxBus = AC.createGain(); voxBus.gain.value = 0.7 * (sfxVol / 0.85); voxBus.connect(outGain);
  noiseBuf = AC.createBuffer(1, AC.sampleRate, AC.sampleRate);
  const nd = noiseBuf.getChannelData(0);
  for (let i = 0; i < nd.length; i++) nd[i] = Math.random() * 2 - 1;
  // a long, soft tail: we're under water
  const ir = AC.createBuffer(2, Math.floor(AC.sampleRate * 2), AC.sampleRate);
  for (let c = 0; c < 2; c++) { const d = ir.getChannelData(c); for (let i = 0; i < d.length; i++) d[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / d.length, 2.6); }
  const verb = AC.createConvolver(); verb.buffer = ir;
  const verbLP = AC.createBiquadFilter(); verbLP.type = 'lowpass'; verbLP.frequency.value = 3200;
  verbIn = AC.createGain(); verbIn.gain.value = 0.5; verbIn.connect(verb); verb.connect(verbLP); verbLP.connect(outGain);
  if (!ctx) { const s = AC.createBufferSource(); s.buffer = AC.createBuffer(1, 1, 22050); s.connect(AC.destination); s.start(0); } // older iOS unlock
  return AC;
}
export function suspend() { suspendedByGame = true; if (AC && AC.suspend) AC.suspend(); }
export function resume() { suspendedByGame = false; if (AC && AC.resume) AC.resume(); }
export function setMuted(m) { muted = m; if (outGain) outGain.gain.value = m ? 0 : 0.9; }
export function setVolumes(m, s) {
  musicVol = m; sfxVol = s;
  if (musicBus) { musicBus.gain.cancelScheduledValues(0); musicBus.gain.value = m; sfxBus.gain.value = s; voxBus.gain.value = 0.7 * (s / 0.85); }
}

// ---------- building blocks ----------
function env(g, t, v, a, d) { g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(Math.max(0.0002, v), t + a); g.gain.exponentialRampToValueAtTime(0.0001, t + a + d); }
function sendVerb(node, amt) { if (!amt) return; const s = AC.createGain(); s.gain.value = amt; node.connect(s); s.connect(verbIn); }
function osc(t, type, f, f2, glide, v, a, d, bus, opts) {
  opts = opts || {};
  const o = AC.createOscillator(), g = AC.createGain();
  o.type = type; o.frequency.setValueAtTime(f, t);
  if (f2) o.frequency.exponentialRampToValueAtTime(f2, t + glide);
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
  s.start(t, Math.random() * 0.5); s.stop(t + a + d + 0.05);
}
// a bubble: a sine whose pitch leaps up as it pops
function blip(t, f, v, bus, send) { osc(t, 'sine', f, f * 2.6, 0.05, v, 0.002, 0.07, bus, { send }); }
const hz = (semi) => 293.66 * Math.pow(2, semi / 12); // semitones from D4
const T = () => AC.currentTime;

// ---------- the fish's voice: saws through vowel formants ----------
const VOWELS = { a: [800, 1150, 2900], e: [530, 1840, 2480], i: [300, 2250, 3000], o: [470, 820, 2800], u: [340, 700, 2500] };
function voice(t, vowel, f0, dur, v, bend) {
  const F = VOWELS[vowel], g = AC.createGain();
  g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(v, t + 0.02);
  g.gain.setValueAtTime(v, t + dur * 0.5); g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  g.connect(voxBus); sendVerb(g, 0.2);
  const filt = F.map((ff, i) => { const b = AC.createBiquadFilter(); b.type = 'bandpass'; b.frequency.value = ff * 1.2; b.Q.value = 7; const bg = AC.createGain(); bg.gain.value = [3, 2, 0.9][i]; b.connect(bg); bg.connect(g); return b; });
  [-8, 7].forEach((dt) => {
    const o = AC.createOscillator(); o.type = 'sawtooth';
    o.frequency.setValueAtTime(f0 * 0.95, t); o.frequency.exponentialRampToValueAtTime(f0, t + 0.03);
    if (bend) o.frequency.exponentialRampToValueAtTime(f0 * bend, t + dur);
    o.detune.value = dt; filt.forEach((b) => o.connect(b)); o.start(t); o.stop(t + dur + 0.05);
  });
}

// ---------- effects ----------
let pearlChain = 0, lastPearl = 0, swimAlt = 0;
export const sfx = {
  swim() { if (!AC) return; const t = T(); swimAlt = (swimAlt + 1) % 3; noise(t, 'bandpass', 700, 1.4, 0.22, 0.004, 0.13, sfxBus, 0.1, 1800); blip(t + 0.01, 360 + swimAlt * 60, 0.2, sfxBus, 0.2); },
  bump(impact) { if (!AC) return; const t = T(), k = Math.min(1, (impact || 150) / 300); osc(t, 'sine', 140, 70, 0.08, 0.2 + 0.25 * k, 0.002, 0.1, sfxBus); noise(t, 'lowpass', 700, 0.8, 0.18 + 0.15 * k, 0.003, 0.12, sfxBus); },
  surface() { if (!AC) return; const t = T(); noise(t, 'highpass', 2500, 0.6, 0.2, 0.005, 0.2, sfxBus, 0.2); blip(t + 0.03, 700, 0.12, sfxBus, 0.3); },
  pearl(v) {
    if (!AC) return; const t = T();
    if (t - lastPearl > 0.7) pearlChain = 0; lastPearl = t; pearlChain = Math.min(14, pearlChain + 1);
    const n = [0, 2, 4, 7, 9, 12, 14, 16, 19, 21, 24, 26, 28, 31][pearlChain - 1] + 12;
    if (v > 1) { [0, 4, 7, 12, 16].forEach((s, i) => osc(t + i * 0.045, 'triangle', hz(s + 19), 0, 0, 0.18, 0.002, 0.28, sfxBus, { send: 0.4 })); return; }
    osc(t, 'sine', hz(n), 0, 0, 0.15, 0.001, 0.16, sfxBus, { send: 0.3 }); osc(t, 'sine', hz(n) * 4, 0, 0, 0.03, 0.001, 0.05, sfxBus);
  },
  hit(kind) {
    if (!AC) return; const t = T();
    if (kind === 'jelly') { for (let i = 0; i < 5; i++) osc(t + i * 0.03, 'square', 900 + Math.random() * 900, 0, 0, 0.12, 0.002, 0.03, sfxBus, { lp: 4000 }); }
    else if (kind === 'eel') { noise(t, 'bandpass', 1600, 2, 0.5, 0.002, 0.08, sfxBus); osc(t, 'square', 260, 120, 0.08, 0.25, 0.002, 0.1, sfxBus, { lp: 1600 }); }
    else if (kind === 'urchin') { osc(t, 'sawtooth', 1400, 500, 0.12, 0.14, 0.002, 0.14, sfxBus, { lp: 3000 }); }
    osc(t, 'square', 200, 60, 0.18, 0.3, 0.002, 0.2, sfxBus, { lp: 1300 }); noise(t, 'lowpass', 1600, 0.8, 0.45, 0.002, 0.14, sfxBus, 0.2);
    voice(t + 0.04, 'o', 420, 0.2, 0.2, 0.7);
    for (let i = 0; i < 4; i++) blip(t + 0.08 + i * 0.05, 300 + i * 90, 0.12, sfxBus, 0.3);
  },
  pop() { if (!AC) return; const t = T(); noise(t, 'highpass', 1800, 0.8, 0.45, 0.002, 0.08, sfxBus, 0.3); blip(t, 500, 0.3, sfxBus, 0.4); osc(t + 0.05, 'sine', 900, 1800, 0.1, 0.15, 0.003, 0.15, sfxBus, { send: 0.4 }); },
  smash() { if (!AC) return; const t = T(); noise(t, 'lowpass', 2600, 0.7, 0.55, 0.002, 0.25, sfxBus, 0.3, 400); osc(t, 'sine', 140, 45, 0.2, 0.5, 0.002, 0.22, sfxBus); for (let i = 0; i < 3; i++) blip(t + 0.05 + i * 0.04, 400 + i * 120, 0.1, sfxBus, 0.3); },
  puff() { if (!AC) return; const t = T(); osc(t, 'sine', 180, 480, 0.3, 0.2, 0.02, 0.32, sfxBus, { vib: true, vibF: 18, vibD: 0.06 }); noise(t + 0.28, 'bandpass', 800, 1, 0.25, 0.005, 0.12, sfxBus, 0.2); },
  lunge() { if (!AC) return; const t = T(); noise(t, 'bandpass', 3000, 1.5, 0.22, 0.01, 0.18, sfxBus, 0.1, 900); osc(t, 'sawtooth', 120, 70, 0.15, 0.12, 0.005, 0.15, sfxBus, { lp: 800 }); },
  power() { if (!AC) return; const t = T(); [0, 4, 7, 12, 16].forEach((s, i) => osc(t + i * 0.05, 'square', hz(s + 7), 0, 0, 0.07, 0.003, 0.14, sfxBus, { lp: 3000, send: 0.3 })); for (let i = 0; i < 5; i++) blip(t + 0.05 + i * 0.03, 500 + i * 100, 0.08, sfxBus, 0.2); },
  powerEnd() { if (!AC) return; const t = T(); osc(t, 'triangle', 660, 330, 0.25, 0.15, 0.005, 0.25, sfxBus); },
  heart() { if (!AC) return; const t = T(); [12, 16, 19, 24].forEach((s, i) => osc(t + i * 0.07, 'sine', hz(s), 0, 0, 0.14, 0.005, 0.3, sfxBus, { send: 0.45 })); },
  near() { if (!AC) return; const t = T(); noise(t, 'bandpass', 2600, 2, 0.16, 0.005, 0.14, sfxBus, 0.2, 6000); osc(t + 0.03, 'sine', hz(31), 0, 0, 0.1, 0.002, 0.2, sfxBus, { send: 0.45 }); },
  milestone() { if (!AC) return; const t = T(); osc(t, 'triangle', hz(19), 0, 0, 0.15, 0.003, 0.15, sfxBus, { send: 0.3 }); osc(t + 0.1, 'triangle', hz(26), 0, 0, 0.15, 0.003, 0.3, sfxBus, { send: 0.3 }); },
  flow(level) { if (!AC) return; const t = T(); noise(t, 'bandpass', 800, 1, 0.2, 0.25, 0.1, sfxBus, 0.3, 5000); [0, 4, 7].forEach((s, i) => osc(t + 0.3 + i * 0.04, 'triangle', hz(s + 12 + level * 2), 0, 0, 0.12, 0.003, 0.3, sfxBus, { send: 0.35 })); },
  zone() { if (!AC) return; const t = T(); noise(t, 'bandpass', 300, 0.8, 0.25, 0.7, 0.7, sfxBus, 0.5, 2400); for (let i = 0; i < 8; i++) blip(t + 0.2 + i * 0.07, 300 + Math.random() * 500, 0.07, sfxBus, 0.4); },
  finish() { if (!AC) return; const t = T() + 0.05; [0, 4, 7, 12, 7, 12, 16].forEach((s, i) => osc(t + i * 0.12, 'triangle', hz(s + 12), 0, 0, 0.2, 0.005, i === 6 ? 0.8 : 0.18, sfxBus, { vib: i === 6, send: 0.4 })); voice(t + 0.7, 'e', 560, 0.35, 0.18, 1.3); },
  lose() { if (!AC) return; const t = T() + 0.2; [7, 5, 3, 0].forEach((s, i) => osc(t + i * 0.2, 'triangle', hz(s), 0, 0, 0.18, 0.01, 0.3, sfxBus, { send: 0.35 })); for (let i = 0; i < 6; i++) blip(t + 0.9 + i * 0.09, 260 + i * 50, 0.08, sfxBus, 0.4); },
  star(i) { if (!AC) return; const t = T(); osc(t, 'sine', hz(19 + i * 4), 0, 0, 0.2, 0.002, 0.35, sfxBus, { send: 0.4 }); osc(t, 'sine', hz(31 + i * 4), 0, 0, 0.06, 0.002, 0.2, sfxBus); },
  buy() { if (!AC) return; const t = T(); [0, 7, 12].forEach((s, i) => osc(t + i * 0.06, 'square', hz(s + 12), 0, 0, 0.08, 0.002, 0.12, sfxBus, { lp: 3500, send: 0.2 })); },
  ui() { if (!AC) return; const t = T(); blip(t, 600, 0.14, sfxBus, 0.15); },
  no() { if (!AC) return; const t = T(); osc(t, 'square', 200, 150, 0.1, 0.08, 0.003, 0.12, sfxBus, { lp: 1200 }); },
};

// ---------- songs ----------
// level 0: soft kick, bubble percussion and a sparse bass
// level 1: + water-drop claps, full bass, pad        2: + arpeggio, bells
// level 3 (in the flow): + lead melody, a swell on the bar
let nextT = 0, step = 0, schedTimer = null, song = null, songMode = 'none', levelFn = () => 0, bpm = 100;
const beats = [];          // recent beat times, for the scenery's pulse
export function getSongMode() { return songMode; }
export function setTempo(b) { bpm = Math.max(70, Math.min(150, b)); }
export function startSong(id, mode, getLevel) {
  if (!AC) return;
  song = SONGS[id] || SONGS.shallows; songMode = mode || 'game'; levelFn = getLevel || (() => 0);
  bpm = song.bpm;
  nextT = AC.currentTime + 0.12; step = 0; beats.length = 0;
  clearInterval(schedTimer); schedTimer = setInterval(schedule, 25); schedule();
  musicBus.gain.cancelScheduledValues(0); musicBus.gain.value = musicVol * (mode === 'menu' ? 0.7 : 1);
  musicLP.frequency.setTargetAtTime(song.lp || 5200, AC.currentTime, 0.3);
}
export function stopSong() { clearInterval(schedTimer); schedTimer = null; songMode = 'none'; }
export function fadeSong(sec) { if (!musicBus) return; musicBus.gain.setTargetAtTime(0.0001, AC.currentTime, sec / 3); setTimeout(stopSong, sec * 1000); }
// muffle the music while a hint is up, or on a hit
export function duck(sec) { if (!musicLP) return; const t = AC.currentTime; musicLP.frequency.cancelScheduledValues(t); musicLP.frequency.setTargetAtTime(700, t, 0.03); musicLP.frequency.setTargetAtTime((song && song.lp) || 5200, t + sec, 0.25); }
// 1 on the beat, falling to 0 before the next one
export function pulse() {
  if (!AC || songMode === 'none' || beats.length < 2) return 0;
  const now = AC.currentTime - (AC.outputLatency || 0);
  for (let i = beats.length - 1; i >= 0; i--) if (beats[i] <= now) { const d = 60 / bpm; return Math.max(0, 1 - (now - beats[i]) / d); }
  return 0;
}
function schedule() {
  if (!AC || suspendedByGame) return;
  const ahead = AC.currentTime + 0.15;
  while (nextT < ahead) { playStep(step, nextT); nextT += 60 / bpm / 4; step++; }
}
function playStep(s, t) {
  if (songMode === 'none') return;
  const st = s % 16, bar = Math.floor(s / 16) % 4;
  if (st % 4 === 0) { beats.push(t); if (beats.length > 8) beats.shift(); }
  const L = songMode === 'menu' ? 2 : levelFn();
  const S = song, key = S.key, root = key + S.roots[bar], sp = 60 / bpm / 4;
  // kick: soft and round, on every beat once you're moving
  if (st % 4 === 0 && (L >= 1 || st % 8 === 0 || songMode === 'menu')) osc(t, 'sine', 120, 42, 0.14, 0.7, 0.003, 0.28, musicBus);
  if (L >= 3 && st === 14) osc(t, 'sine', 120, 42, 0.14, 0.45, 0.003, 0.22, musicBus);
  // percussion: bubbles, a shaker or wood
  if (S.perc === 'bubbles') { if (st % 2 === 0) blip(t, st % 4 === 2 ? 900 : 640, st % 4 === 2 ? 0.07 : 0.04, musicBus, 0.15); }
  else if (S.perc === 'shaker') noise(t, 'highpass', 6000, 0.8, st % 4 === 2 ? 0.12 : st % 2 ? 0.03 : 0.06, 0.004, 0.04, musicBus);
  else if (S.perc === 'wood') { if ([0, 3, 6, 10, 12].includes(st)) osc(t, 'sine', 1100, 700, 0.03, L >= 1 ? 0.14 : 0.08, 0.001, 0.05, musicBus); if (st % 4 === 2) noise(t, 'highpass', 7000, 0.7, 0.05, 0.002, 0.03, musicBus); }
  else if (S.perc === 'deep') { if (st === 0 || st === 10 || (L >= 2 && st === 7)) { osc(t, 'sine', 80, 45, 0.3, 0.45, 0.005, 0.4, musicBus); } if (st % 4 === 2) blip(t, 420, 0.05, musicBus, 0.3); }
  // water-drop claps on 2 and 4
  if (L >= 1 && (st === 4 || st === 12)) { noise(t, 'bandpass', 1300, 1.2, 0.22, 0.002, 0.07, musicBus, 0.35); blip(t, 1200, 0.07, musicBus, 0.4); }
  if (L >= 3 && st === 0 && bar === 0) noise(t, 'bandpass', 900, 0.6, 0.18, 0.4, 0.4, musicBus, 0.4, 4000);
  // bass
  const b = S.bass[st];
  if (b && (L >= 1 || st === 0 || st === 8 || songMode === 'menu')) {
    const f = hz(root - 24 + b[0]);
    osc(t, 'sawtooth', f, 0, 0, L >= 1 ? 0.22 : 0.15, 0.006, b[1] * sp * 0.9, musicBus, { lp: 800, lp2: 220, q: 3 });
    osc(t, 'sine', f, 0, 0, 0.3, 0.006, b[1] * sp, musicBus);
  }
  // arpeggio
  if (L >= 2 && st % 2 === 0) {
    const ch = S.chords[bar], idx = [0, 1, 2, 1, 0, 2, 1, 2][st / 2];
    const f = hz(key + ch[idx] + (st >= 8 && st < 12 ? 12 : 0));
    if (S.arp === 'kalimba') { osc(t, 'sine', f * 2, 0, 0, 0.11, 0.001, 0.25, musicBus, { send: 0.35 }); osc(t, 'sine', f * 6, 0, 0, 0.02, 0.001, 0.04, musicBus); }
    else if (S.arp === 'bell') { osc(t, 'sine', f * 2, 0, 0, 0.08, 0.001, 0.5, musicBus, { send: 0.45 }); osc(t, 'sine', f * 5.4, 0, 0, 0.025, 0.001, 0.2, musicBus, { send: 0.3 }); }
    else if (S.arp === 'pluck') osc(t, 'sawtooth', f, 0, 0, 0.08, 0.002, 0.16, musicBus, { lp: 2400, lp2: 400, send: 0.25 });
    else { osc(t, 'sine', f, 0, 0, 0.16, 0.002, 0.28, musicBus, { send: 0.3 }); osc(t, 'sine', f * 4, 0, 0, 0.035, 0.001, 0.04, musicBus); }
  }
  // pad: wide and slow
  if (L >= 1 && st === 0) S.chords[bar].forEach((n) => { osc(t, 'triangle', hz(key + n - 12), 0, 0, 0.035, 0.35, sp * 15, musicBus, { lp: 1400, send: 0.4 }); osc(t, 'sawtooth', hz(key + n - 12) * 1.004, 0, 0, 0.012, 0.4, sp * 14, musicBus, { lp: 900, send: 0.4 }); });
  // lead: in the flow (and softly on menus)
  if (L >= 3 || songMode === 'menu') {
    const ln = parseMelody(S)[s % 64];
    if (ln) {
      const f = hz(key + ln[0]), d = ln[1] * sp * 0.95, v = songMode === 'menu' ? 0.08 : 0.13;
      if (S.lead === 'glass') { osc(t, 'sine', f * 2, 0, 0, v * 0.8, 0.01, d, musicBus, { vib: ln[1] >= 4, send: 0.45 }); osc(t, 'sine', f * 4, 0, 0, v * 0.15, 0.005, d * 0.5, musicBus, { send: 0.3 }); }
      else if (S.lead === 'whistle') osc(t, 'sine', f * 2, 0, 0, v * 0.8, 0.02, d, musicBus, { vib: true, send: 0.4 });
      else if (S.lead === 'reed') { osc(t, 'square', f, 0, 0, v * 0.45, 0.02, d, musicBus, { lp: 2000, vib: ln[1] >= 4, send: 0.35 }); osc(t, 'triangle', f / 2, 0, 0, v * 0.5, 0.02, d, musicBus); }
      else { osc(t, 'triangle', f, 0, 0, v, 0.03, d, musicBus, { vib: ln[1] >= 4, send: 0.4 }); noise(t, 'bandpass', f * 2, 4, v * 0.2, 0.03, Math.min(d, 0.1), musicBus); }
    }
  }
}
