// Everything you hear is synthesised here with Web Audio: the wind and the
// water (an ambience that follows your boat), effects, and a song for each
// venue (songs.js) that adds layers the higher up the fleet you are.
import { SONGS, parseMelody } from './songs.js';

export let AC = null;
let outGain, musicBus, musicLP, sfxBus, voxBus, verbIn, noiseBuf, ambBus;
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
  musicLP = AC.createBiquadFilter(); musicLP.type = 'lowpass'; musicLP.frequency.value = 9000; musicLP.Q.value = 0.5; musicLP.connect(outGain);
  musicBus = AC.createGain(); musicBus.gain.value = musicVol; musicBus.connect(musicLP);
  sfxBus = AC.createGain(); sfxBus.gain.value = sfxVol; sfxBus.connect(outGain);
  voxBus = AC.createGain(); voxBus.gain.value = 0.7 * (sfxVol / 0.85); voxBus.connect(outGain);
  ambBus = AC.createGain(); ambBus.gain.value = sfxVol; ambBus.connect(outGain);
  noiseBuf = AC.createBuffer(1, AC.sampleRate, AC.sampleRate);
  const nd = noiseBuf.getChannelData(0);
  for (let i = 0; i < nd.length; i++) nd[i] = Math.random() * 2 - 1;
  // a short, open-air room
  const ir = AC.createBuffer(2, Math.floor(AC.sampleRate * 1.2), AC.sampleRate);
  for (let c = 0; c < 2; c++) { const d = ir.getChannelData(c); for (let i = 0; i < d.length; i++) d[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / d.length, 3.4); }
  const verb = AC.createConvolver(); verb.buffer = ir;
  const verbLP = AC.createBiquadFilter(); verbLP.type = 'lowpass'; verbLP.frequency.value = 3200;
  verbIn = AC.createGain(); verbIn.gain.value = 0.35; verbIn.connect(verb); verb.connect(verbLP); verbLP.connect(outGain);
  if (!ctx) { const s = AC.createBufferSource(); s.buffer = AC.createBuffer(1, 1, 22050); s.connect(AC.destination); s.start(0); } // older iOS unlock
  return AC;
}
export function suspend() { suspendedByGame = true; if (AC && AC.suspend) AC.suspend(); }
export function resume() { suspendedByGame = false; if (AC && AC.resume) AC.resume(); }
export function setMuted(m) { muted = m; if (outGain) outGain.gain.value = m ? 0 : 0.9; }
export function setVolumes(m, s) {
  musicVol = m; sfxVol = s;
  if (musicBus) { musicBus.gain.cancelScheduledValues(0); musicBus.gain.value = m; sfxBus.gain.value = s; voxBus.gain.value = 0.7 * (s / 0.85); ambBus.gain.value = s; }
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
const hz = (semi) => 293.66 * Math.pow(2, semi / 12); // semitones from D4
const T = () => AC.currentTime;

// ---------- a voice for cheers: saws through vowel formants ----------
const VOWELS = { a: [800, 1150, 2900], e: [530, 1840, 2480], o: [470, 820, 2800] };
function voice(t, vowel, f0, dur, v, bend) {
  const F = VOWELS[vowel], g = AC.createGain();
  g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(v, t + 0.02);
  g.gain.setValueAtTime(v, t + dur * 0.5); g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  g.connect(voxBus); sendVerb(g, 0.2);
  const filt = F.map((ff, i) => { const b = AC.createBiquadFilter(); b.type = 'bandpass'; b.frequency.value = ff; b.Q.value = 7; const bg = AC.createGain(); bg.gain.value = [3, 2, 0.9][i]; b.connect(bg); bg.connect(g); return b; });
  [-8, 7].forEach((dt) => {
    const o = AC.createOscillator(); o.type = 'sawtooth';
    o.frequency.setValueAtTime(f0 * 0.95, t); o.frequency.exponentialRampToValueAtTime(f0, t + 0.03);
    if (bend) o.frequency.exponentialRampToValueAtTime(f0 * bend, t + dur);
    o.detune.value = dt; filt.forEach((b) => o.connect(b)); o.start(t); o.stop(t + dur + 0.05);
  });
}

// ---------- the wind and the water, following your boat ----------
let amb = null;
export function startAmbience() {
  if (!AC || amb) return;
  const mk = (type, f, q) => { const s = AC.createBufferSource(); s.buffer = noiseBuf; s.loop = true; const fl = AC.createBiquadFilter(); fl.type = type; fl.frequency.value = f; fl.Q.value = q; const g = AC.createGain(); g.gain.value = 0; s.connect(fl); fl.connect(g); g.connect(ambBus); s.start(); return { s, fl, g }; };
  amb = { wind: mk('bandpass', 500, 0.8), water: mk('lowpass', 500, 0.7), whistle: mk('bandpass', 1800, 9) };
}
export function stopAmbience() { if (!amb) return; for (const k in amb) { try { amb[k].s.stop(); } catch (e) {} } amb = null; }
// wind: knots of wind at the boat; speed: 0-1 share of top speed; luff: sails flapping
export function ambience(wind, speed, luff) {
  if (!amb) return;
  const t = AC.currentTime, w = Math.min(1, wind / 20);
  amb.wind.g.gain.setTargetAtTime(0.05 + w * 0.13, t, 0.3);
  amb.wind.fl.frequency.setTargetAtTime(350 + w * 600 + Math.sin(t * 0.7) * 80, t, 0.3);
  amb.whistle.g.gain.setTargetAtTime(Math.max(0, w - 0.55) * 0.12, t, 0.4);
  amb.water.g.gain.setTargetAtTime(0.03 + speed * 0.2, t, 0.15);
  amb.water.fl.frequency.setTargetAtTime(300 + speed * 1400, t, 0.15);
  if (luff && Math.random() < 0.25) noise(t, 'bandpass', 900 + Math.random() * 600, 1.2, 0.08, 0.005, 0.05, sfxBus);
}

// ---------- effects ----------
export const sfx = {
  // the sail cracks across and the winches click
  tack() { if (!AC) return; const t = T(); for (let i = 0; i < 6; i++) noise(t + i * 0.06, 'bandpass', 700 + i * 90, 1.4, 0.22 - i * 0.025, 0.004, 0.05, sfxBus); for (let i = 0; i < 5; i++) osc(t + 0.45 + i * 0.07, 'square', 2200, 1500, 0.02, 0.05, 0.001, 0.02, sfxBus, { lp: 4000 }); noise(t + 0.38, 'lowpass', 600, 1, 0.3, 0.005, 0.12, sfxBus); },
  gybe() { if (!AC) return; const t = T(); noise(t, 'bandpass', 600, 1, 0.16, 0.05, 0.18, sfxBus, 0, 1600); osc(t + 0.2, 'sine', 160, 70, 0.1, 0.45, 0.002, 0.16, sfxBus); noise(t + 0.2, 'lowpass', 900, 1, 0.35, 0.003, 0.1, sfxBus); },
  bell() { if (!AC) return; const t = T(); [1, 2.76, 5.4].forEach((m, i) => osc(t, 'sine', 523 * m, 0, 0, [0.28, 0.12, 0.05][i], 0.002, 1.4 / (i + 1), sfxBus, { send: 0.4 })); osc(t + 0.3, 'sine', 659, 0, 0, 0.16, 0.002, 1, sfxBus, { send: 0.4 }); },
  beep(hi) { if (!AC) return; const t = T(); osc(t, 'square', hi ? 880 : 587, 0, 0, 0.12, 0.004, hi ? 0.5 : 0.18, sfxBus, { lp: 2600 }); },
  horn() { if (!AC) return; const t = T(); [0, 4, 7].forEach((s, i) => osc(t, 'sawtooth', 147 * Math.pow(2, s / 12), 0, 0, 0.12, 0.03, 0.9, sfxBus, { lp: 1100, q: 2, vib: true, vibD: 0.004 })); noise(t, 'bandpass', 400, 1.5, 0.1, 0.03, 0.8, sfxBus); },
  gust() { if (!AC) return; const t = T(); noise(t, 'bandpass', 500, 0.8, 0.25, 0.25, 0.6, sfxBus, 0.2, 1800); },
  lull() { if (!AC) return; const t = T(); noise(t, 'bandpass', 1200, 0.8, 0.12, 0.05, 0.6, sfxBus, 0.2, 300); },
  bump() { if (!AC) return; const t = T(); osc(t, 'sine', 180, 70, 0.1, 0.5, 0.002, 0.14, sfxBus); noise(t, 'lowpass', 1200, 1, 0.4, 0.002, 0.08, sfxBus); osc(t + 0.02, 'triangle', 420, 300, 0.06, 0.15, 0.002, 0.08, sfxBus); },
  ground() { if (!AC) return; const t = T(); noise(t, 'bandpass', 300, 1.2, 0.5, 0.01, 0.4, sfxBus, 0, 120); osc(t, 'sawtooth', 70, 45, 0.3, 0.2, 0.01, 0.35, sfxBus, { lp: 400 }); },
  markHit() { if (!AC) return; const t = T(); osc(t, 'sine', 260, 180, 0.15, 0.35, 0.002, 0.2, sfxBus); osc(t, 'sine', 700, 500, 0.15, 0.08, 0.002, 0.15, sfxBus); },
  pass() { if (!AC) return; const t = T(); [0, 4, 7, 12].forEach((s, i) => osc(t + i * 0.06, 'triangle', hz(s + 12), 0, 0, 0.14, 0.003, 0.16, sfxBus, { send: 0.3 })); },
  passed() { if (!AC) return; const t = T(); [7, 3].forEach((s, i) => osc(t + i * 0.1, 'triangle', hz(s + 5), 0, 0, 0.1, 0.003, 0.18, sfxBus)); },
  shift() { if (!AC) return; const t = T(); osc(t, 'sine', 880, 990, 0.2, 0.06, 0.01, 0.25, sfxBus, { send: 0.3 }); },
  gun() { if (!AC) return; const t = T(); noise(t, 'lowpass', 3000, 0.7, 0.8, 0.001, 0.35, sfxBus, 0.5, 300); osc(t, 'sine', 120, 40, 0.3, 0.6, 0.001, 0.3, sfxBus); },
  finish(place) {
    if (!AC) return; const t = T() + 0.1; this.gun();
    const tune = place === 1 ? [0, 4, 7, 12, 7, 12, 16] : place === 2 ? [0, 4, 7, 9, 7, 12] : [0, 2, 4, 7, 4];
    tune.forEach((s, i) => osc(t + 0.3 + i * 0.12, 'triangle', hz(s + 12), 0, 0, 0.2, 0.005, i === tune.length - 1 ? 0.8 : 0.16, sfxBus, { vib: i === tune.length - 1, send: 0.35 }));
    if (place <= 2) { voice(t + 1.1, 'a', 330, 0.5, 0.12, 1.25); voice(t + 1.15, 'e', 415, 0.45, 0.1, 1.2); }
  },
  irons() { if (!AC) return; const t = T(); for (let i = 0; i < 8; i++) noise(t + i * 0.05, 'bandpass', 800 + (i % 2) * 300, 1.5, 0.12, 0.003, 0.04, sfxBus); },
  star(i) { if (!AC) return; const t = T(); osc(t, 'sine', hz(19 + i * 4), 0, 0, 0.2, 0.002, 0.35, sfxBus, { send: 0.4 }); },
  trophy() { if (!AC) return; const t = T() + 0.05; [0, 4, 7, 12, 16, 19, 24].forEach((s, i) => osc(t + i * 0.09, 'triangle', hz(s + 7), 0, 0, 0.16, 0.004, 0.4, sfxBus, { send: 0.45 })); for (let i = 0; i < 3; i++) voice(t + 0.7 + i * 0.05, ['a', 'e', 'o'][i], 300 + i * 80, 0.6, 0.08, 1.2); },
  ui() { if (!AC) return; const t = T(); osc(t, 'sine', 660, 990, 0.04, 0.12, 0.002, 0.07, sfxBus); },
  no() { if (!AC) return; const t = T(); osc(t, 'square', 200, 150, 0.1, 0.08, 0.003, 0.12, sfxBus, { lp: 1200 }); },
};

// ---------- songs ----------
// level 0: soft kick, percussion and a sparse bass
// level 1: + claps, full bass, pad        2: + arpeggio
// level 3 (leading the fleet): + lead melody, a swell on the bar
let nextT = 0, step = 0, schedTimer = null, song = null, songMode = 'none', levelFn = () => 0, bpm = 100;
const beats = [];          // recent beat times, for the scenery's pulse
export function getSongMode() { return songMode; }
export function setTempo(b) { bpm = Math.max(70, Math.min(150, b)); }
export function startSong(id, mode, getLevel) {
  if (!AC) return;
  song = SONGS[id] || SONGS.harbour; songMode = mode || 'game'; levelFn = getLevel || (() => 0);
  bpm = song.bpm;
  nextT = AC.currentTime + 0.12; step = 0; beats.length = 0;
  clearInterval(schedTimer); schedTimer = setInterval(schedule, 25); schedule();
  musicBus.gain.cancelScheduledValues(0); musicBus.gain.value = musicVol * (mode === 'menu' ? 0.7 : 1);
  musicLP.frequency.setTargetAtTime(song.lp || 9000, AC.currentTime, 0.3);
}
export function stopSong() { clearInterval(schedTimer); schedTimer = null; songMode = 'none'; }
export function fadeSong(sec) { if (!musicBus) return; musicBus.gain.setTargetAtTime(0.0001, AC.currentTime, sec / 3); setTimeout(stopSong, sec * 1000); }
// muffle the music for a moment (a bump, running aground)
export function duck(sec) { if (!musicLP) return; const t = AC.currentTime; musicLP.frequency.cancelScheduledValues(t); musicLP.frequency.setTargetAtTime(700, t, 0.03); musicLP.frequency.setTargetAtTime((song && song.lp) || 9000, t + sec, 0.25); }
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
  // percussion: a tambourine, a shaker, wood blocks or a deep drum
  if (S.perc === 'tamb') { if (st % 2 === 0) noise(t, 'highpass', 8000, 0.7, st % 4 === 2 ? 0.14 : 0.05, 0.002, 0.07, musicBus); }
  else if (S.perc === 'shaker') noise(t, 'highpass', 6000, 0.8, st % 4 === 2 ? 0.12 : st % 2 ? 0.03 : 0.06, 0.004, 0.04, musicBus);
  else if (S.perc === 'wood') { if ([0, 3, 6, 10, 12].includes(st)) osc(t, 'sine', 1100, 700, 0.03, L >= 1 ? 0.14 : 0.08, 0.001, 0.05, musicBus); if (st % 4 === 2) noise(t, 'highpass', 7000, 0.7, 0.05, 0.002, 0.03, musicBus); }
  else if (S.perc === 'drum') { if (st === 0 || st === 10 || (L >= 2 && st === 7)) { osc(t, 'sine', 90, 50, 0.25, 0.45, 0.004, 0.35, musicBus); noise(t, 'lowpass', 400, 1, 0.12, 0.003, 0.1, musicBus); } if (st % 4 === 2) noise(t, 'highpass', 6000, 0.8, 0.06, 0.002, 0.04, musicBus); }
  // claps on 2 and 4
  if (L >= 1 && (st === 4 || st === 12)) { noise(t, 'bandpass', 1300, 1.2, 0.24, 0.002, 0.08, musicBus, 0.3); noise(t + 0.012, 'bandpass', 1500, 1.2, 0.16, 0.002, 0.06, musicBus); }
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
      else if (S.lead === 'fiddle') { osc(t, 'sawtooth', f, 0, 0, v * 0.5, 0.04, d, musicBus, { lp: 2600, vib: true, vibD: 0.008, send: 0.35 }); }
      else if (S.lead === 'reed') { osc(t, 'square', f, 0, 0, v * 0.45, 0.02, d, musicBus, { lp: 2000, vib: ln[1] >= 4, send: 0.35 }); osc(t, 'triangle', f / 2, 0, 0, v * 0.5, 0.02, d, musicBus); }
      else { osc(t, 'triangle', f, 0, 0, v, 0.03, d, musicBus, { vib: ln[1] >= 4, send: 0.4 }); noise(t, 'bandpass', f * 2, 4, v * 0.2, 0.03, Math.min(d, 0.1), musicBus); }
    }
  }
}
