// Everything you hear is synthesised here with Web Audio: the player's drums,
// the tribe's chanting voices, effects, and the region songs (songs.js), which
// add layers as the combo grows.
import { BEAT, CMDS } from './data.js';
import { SONGS, parseMelody } from './songs.js';

export let AC = null;
let outGain, musicBus, sfxBus, voxBus, verbIn, noiseBuf;
let musicVol = 0.6, sfxVol = 0.85, muted = false;
const STEP = BEAT / 4;

export function initAudio() {
  if (AC) { if (AC.state === 'suspended' && !suspendedByGame) AC.resume(); return AC; }
  const C = window.AudioContext || window.webkitAudioContext;
  if (!C) return null;
  AC = new C({ latencyHint: 'interactive' });
  const comp = AC.createDynamicsCompressor();
  comp.threshold.value = -12; comp.ratio.value = 4; comp.attack.value = 0.003; comp.release.value = 0.2;
  outGain = AC.createGain(); outGain.gain.value = muted ? 0 : 0.9;
  outGain.connect(comp); comp.connect(AC.destination);
  musicBus = AC.createGain(); musicBus.gain.value = musicVol; musicBus.connect(outGain);
  sfxBus = AC.createGain(); sfxBus.gain.value = sfxVol; sfxBus.connect(outGain);
  voxBus = AC.createGain(); voxBus.gain.value = 0.8 * (sfxVol / 0.85); voxBus.connect(outGain);
  noiseBuf = AC.createBuffer(1, AC.sampleRate, AC.sampleRate);
  const nd = noiseBuf.getChannelData(0);
  for (let i = 0; i < nd.length; i++) nd[i] = Math.random() * 2 - 1;
  const ir = AC.createBuffer(2, Math.floor(AC.sampleRate * 1.6), AC.sampleRate);
  for (let c = 0; c < 2; c++) { const d = ir.getChannelData(c); for (let i = 0; i < d.length; i++) d[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / d.length, 3); }
  const verb = AC.createConvolver(); verb.buffer = ir;
  verbIn = AC.createGain(); verbIn.gain.value = 0.5; verbIn.connect(verb); verb.connect(outGain);
  const s = AC.createBufferSource(); s.buffer = AC.createBuffer(1, 1, 22050); s.connect(AC.destination); s.start(0); // older iOS unlock
  return AC;
}
let suspendedByGame = false;
export function suspend() { suspendedByGame = true; if (AC) AC.suspend(); }
export function resume() { suspendedByGame = false; if (AC) AC.resume(); }
export function setMuted(m) { muted = m; if (outGain) outGain.gain.value = m ? 0 : 0.9; }
export function setVolumes(m, s) {
  musicVol = m; sfxVol = s;
  if (musicBus) { musicBus.gain.cancelScheduledValues(0); musicBus.gain.value = m; sfxBus.gain.value = s; voxBus.gain.value = 0.8 * (s / 0.85); }
}
export function now() { return AC ? AC.currentTime : 0; }

// The audio-clock time of what is reaching the ear now (or at a past
// performance.now() stamp). Judging taps and drawing both use it, so output
// latency is already allowed for; Tune timing covers what's left.
export function heard(perfStamp) {
  if (!AC) return performance.now() / 1000;
  const p = perfStamp == null ? performance.now() : perfStamp;
  if (AC.getOutputTimestamp) {
    const ts = AC.getOutputTimestamp();
    if (ts.contextTime > 0 && ts.performanceTime > 0) return ts.contextTime + (p - ts.performanceTime) / 1000;
  }
  return AC.currentTime - (AC.outputLatency || 0) - (AC.baseLatency || 0) - (performance.now() - p) / 1000;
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
  if (opts.vib) { const l = AC.createOscillator(), lg = AC.createGain(); l.frequency.value = 5.5; lg.gain.value = f * 0.012; l.connect(lg); lg.connect(o.frequency); l.start(t + 0.08); l.stop(t + a + d + 0.05); }
  node.connect(g); g.connect(bus); env(g, t, v, a, d); sendVerb(g, opts.send);
  o.start(t); o.stop(t + a + d + 0.05);
}
function noise(t, type, freq, q, v, a, d, bus, send) {
  const s = AC.createBufferSource(); s.buffer = noiseBuf;
  const f = AC.createBiquadFilter(); f.type = type; f.frequency.value = freq; f.Q.value = q;
  const g = AC.createGain(); s.connect(f); f.connect(g); g.connect(bus); env(g, t, v, a, d); sendVerb(g, send);
  s.start(t, Math.random() * 0.5); s.stop(t + a + d + 0.05);
}
const hz = (semi) => 293.66 * Math.pow(2, semi / 12); // semitones from D4
const T = () => AC.currentTime;

// ---------- the player's drums ----------
const DRUM_FN = {
  dum(t) { osc(t, 'sine', 130, 52, 0.18, 1.0, 0.003, 0.42, sfxBus); osc(t, 'triangle', 220, 90, 0.08, 0.35, 0.002, 0.12, sfxBus); noise(t, 'lowpass', 900, 0.7, 0.45, 0.002, 0.06, sfxBus); },
  tak(t) { osc(t, 'sine', 1180, 900, 0.05, 0.9, 0.001, 0.08, sfxBus); osc(t, 'square', 760, 0, 0, 0.2, 0.001, 0.05, sfxBus, { lp: 2400 }); noise(t, 'bandpass', 2600, 3, 0.9, 0.001, 0.04, sfxBus); },
  ring(t) { [[1, 0.5, 1.1], [2.01, 0.22, 0.7], [3.02, 0.14, 0.45], [4.23, 0.09, 0.3]].forEach(([m, v, d]) => osc(t, 'sine', 740 * m, 0, 0, v, 0.002, d, sfxBus, { send: 0.35 })); },
};
export function drum(d) { if (AC) DRUM_FN[d](T()); }

// ---------- voices: detuned saws through vowel formants ----------
const VOWELS = { a: [800, 1150, 2900], e: [530, 1840, 2480], i: [300, 2250, 3000], o: [470, 820, 2800], u: [340, 700, 2500] };
function voice(t, vowel, f0, dur, v, bend) {
  const F = VOWELS[vowel];
  const g = AC.createGain();
  g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(v, t + 0.025);
  g.gain.setValueAtTime(v, t + dur * 0.55); g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  g.connect(voxBus); sendVerb(g, 0.25);
  const filt = F.map((ff, i) => { const b = AC.createBiquadFilter(); b.type = 'bandpass'; b.frequency.value = ff; b.Q.value = 7; const bg = AC.createGain(); bg.gain.value = [3.2, 2.2, 0.9][i]; b.connect(bg); bg.connect(g); return b; });
  [-16, -6, 5, 15].forEach((dt, i) => {
    const o = AC.createOscillator(); o.type = 'sawtooth';
    const f = f0 * (i === 3 ? 0.5 : 1);
    o.frequency.setValueAtTime(f * 0.94, t); o.frequency.exponentialRampToValueAtTime(f, t + 0.05);
    if (bend) o.frequency.exponentialRampToValueAtTime(f * bend, t + dur);
    o.detune.value = dt + Math.random() * 8 - 4;
    filt.forEach((b) => o.connect(b)); o.start(t); o.stop(t + dur + 0.05);
  });
  noise(t, 'bandpass', F[1], 1.2, v * 0.5, 0.004, 0.05, voxBus);
}
// The tribe sings the command back on the 4 chant beats; in FRENZY a second
// part sings a third above and they all shout on the last beat.
export function chant(cmd, t0, frenzy) {
  if (!AC) return;
  CMDS[cmd].chant.forEach(([vw, semi], k) => {
    const f = 196 * Math.pow(2, semi / 12), dur = k === 3 ? 0.36 : 0.24;
    voice(t0 + k * BEAT, vw, f, dur, 0.3);
    if (frenzy) voice(t0 + k * BEAT + 0.01, vw, f * Math.pow(2, 4 / 12), dur, 0.16);
  });
  if (frenzy) { voice(t0 + 3 * BEAT + BEAT * 0.5, 'e', 300, 0.22, 0.32, 1.2); noise(t0 + 3 * BEAT + BEAT * 0.5, 'bandpass', 1500, 0.8, 0.3, 0.005, 0.12, voxBus); }
}
export function huh() { if (AC) { const t = T() + 0.03; voice(t, 'u', 210, 0.4, 0.26, 0.7); voice(t + 0.02, 'e', 160, 0.35, 0.14, 0.8); } }
export function ouch() { if (AC) voice(T() + 0.04, 'a', 330, 0.22, 0.22, 0.6); }
export function cheer() { if (AC) { const t = T(); voice(t, 'e', 280, 0.3, 0.3, 1.25); voice(t + 0.03, 'a', 220, 0.3, 0.2, 1.3); } }

// ---------- effects ----------
export const sfx = {
  throwSpear() { noise(T(), 'bandpass', 900, 2, 0.25, 0.01, 0.18, sfxBus); },
  bow() { const t = T(); osc(t, 'triangle', 420, 160, 0.08, 0.2, 0.002, 0.1, sfxBus); noise(t, 'bandpass', 3000, 2, 0.15, 0.003, 0.08, sfxBus); },
  hit(big) { const t = T(); osc(t, 'square', big ? 160 : 240, 60, 0.12, 0.3, 0.002, 0.14, sfxBus, { lp: 1400 }); noise(t, 'lowpass', 2500, 0.8, 0.5, 0.002, 0.09, sfxBus); },
  thud() { const t = T(); osc(t, 'sine', 110, 40, 0.2, 0.8, 0.002, 0.3, sfxBus); noise(t, 'lowpass', 600, 1, 0.5, 0.002, 0.15, sfxBus); },
  armor() { const t = T(); osc(t, 'square', 880, 700, 0.05, 0.12, 0.001, 0.08, sfxBus, { lp: 3000 }); },
  clang() { const t = T(); [1, 2.72, 4.1].forEach((m, i) => osc(t, 'square', 520 * m, 0, 0, 0.09 / (i + 1), 0.001, 0.25, sfxBus, { lp: 5000, send: 0.2 })); noise(t, 'highpass', 4000, 0.7, 0.25, 0.001, 0.08, sfxBus); },
  whoosh() { const t = T(); noise(t, 'bandpass', 500, 1.5, 0.4, 0.05, 0.3, sfxBus); },
  poof() { const t = T(); noise(t, 'lowpass', 1800, 0.7, 0.5, 0.004, 0.3, sfxBus, 0.2); osc(t, 'triangle', 500, 90, 0.25, 0.25, 0.002, 0.25, sfxBus); },
  amber() { const t = T(); osc(t, 'sine', 1320, 0, 0, 0.1, 0.002, 0.12, sfxBus, { send: 0.3 }); osc(t + 0.06, 'sine', 1760, 0, 0, 0.1, 0.002, 0.18, sfxBus, { send: 0.3 }); },
  loot() { const t = T(); [0, 4, 7].forEach((s, i) => osc(t + i * 0.05, 'triangle', hz(s + 19), 0, 0, 0.12, 0.003, 0.2, sfxBus, { send: 0.3 })); },
  warn(t, last) { osc(t, 'sawtooth', last ? 330 : 220, 0, 0, 0.16, 0.004, 0.16, sfxBus, { lp: 1100 }); },
  roar(t) { t = t || T(); osc(t, 'sawtooth', 90, 55, 0.8, 0.5, 0.05, 0.8, sfxBus, { lp: 700, lp2: 200, q: 4 }); noise(t, 'lowpass', 600, 1, 0.4, 0.05, 0.7, sfxBus, 0.3); },
  croak(t) { t = t || T(); osc(t, 'sawtooth', 70, 110, 0.4, 0.5, 0.03, 0.5, sfxBus, { lp: 500, q: 8 }); },
  thunder() { const t = T(); noise(t, 'lowpass', 400, 0.6, 0.7, 0.01, 1.6, sfxBus, 0.4); noise(t + 0.05, 'lowpass', 1500, 0.6, 0.4, 0.005, 0.25, sfxBus); },
  rumble(t) { noise(t, 'lowpass', 180, 1, 0.5, 0.05, 0.45, sfxBus); },
  heal() { const t = T(); [0, 7, 12, 16].forEach((s, i) => osc(t + i * 0.06, 'sine', hz(s + 12), 0, 0, 0.1, 0.01, 0.3, sfxBus, { send: 0.5 })); },
  fire() { const t = T(); noise(t, 'bandpass', 1200, 0.6, 0.35, 0.02, 0.4, sfxBus); },
  frenzy(t) {
    [0, 4, 7, 12].forEach((s, i) => osc(t + i * 0.07, 'triangle', hz(s + 12), 0, 0, 0.18, 0.005, 0.3, sfxBus, { send: 0.3 }));
    voice(t + 0.1, 'e', 260, 0.5, 0.4, 1.15); noise(t, 'highpass', 5000, 0.5, 0.3, 0.3, 0.6, sfxBus, 0.4);
  },
  fanfare() { const t = T() + 0.1; [0, 3, 7, 12, 7, 12, 15].forEach((s, i) => osc(t + i * 0.13, 'triangle', hz(s + 12), 0, 0, 0.22, 0.005, i === 6 ? 0.8 : 0.2, sfxBus, { vib: i === 6, send: 0.35 })); },
  lose() { const t = T() + 0.3; [7, 5, 3, 0].forEach((s, i) => osc(t + i * 0.22, 'triangle', hz(s), 0, 0, 0.2, 0.01, 0.35, sfxBus, { send: 0.3 })); },
  tick() { const t = T(); osc(t, 'sine', 1400, 0, 0, 0.08, 0.001, 0.04, sfxBus); },
  ui() { const t = T(); osc(t, 'sine', 880, 1320, 0.05, 0.1, 0.002, 0.08, sfxBus); },
};

// ---------- songs ----------
// level 0: kick, shaker and a sparse bass (the metronome you drum to)
// level 1: + full bass, claps, pad   level 2: + arpeggio, log drums   level 3 (FRENZY): + lead, hats
let songStart = 0, nextStep = 0, schedTimer = null, song = null, songMode = 'none', levelFn = () => 0;
export function songTime() { return songStart; }
export function getSongMode() { return songMode; }
export function startSong(id, mode, getLevel) {
  if (!AC) return 0;
  song = SONGS[id] || SONGS.savanna; songMode = mode || 'game'; levelFn = getLevel || (() => 0);
  songStart = AC.currentTime + 0.3; nextStep = 0;
  clearInterval(schedTimer); schedTimer = setInterval(schedule, 25); schedule();
  if (musicBus) { musicBus.gain.cancelScheduledValues(0); musicBus.gain.value = musicVol * (mode === 'menu' ? 0.6 : 1); }
  return songStart;
}
export function stopSong() { clearInterval(schedTimer); schedTimer = null; songMode = 'none'; }
export function duck(t0, dur) {
  if (!musicBus) return;
  musicBus.gain.setTargetAtTime(musicVol * 0.68, t0 - 0.05, 0.03);
  musicBus.gain.setTargetAtTime(musicVol, t0 + dur, 0.08);
}
function schedule() {
  if (!AC || suspendedByGame) return;
  const ahead = AC.currentTime + 0.16;
  while (songStart + nextStep * STEP < ahead) { playStep(nextStep, songStart + nextStep * STEP); nextStep++; }
}
function playStep(s, t) {
  const st = s % 16, bar = Math.floor(s / 16) % 4;
  if (songMode === 'calib') { if (st % 4 === 0) { osc(t, 'sine', 160, 48, 0.13, 0.9, 0.002, 0.3, musicBus); osc(t, 'sine', st === 0 ? 1600 : 1200, 0, 0, 0.25, 0.001, 0.05, musicBus); } return; }
  if (songMode === 'none') return;
  const L = songMode === 'menu' ? 2 : levelFn();
  const S = song, key = S.key, root = key + S.roots[bar];
  // kick: the beat, always
  if (st % 4 === 0) osc(t, 'sine', 160, 46, 0.13, L >= 3 ? 1 : 0.85, 0.002, 0.32, musicBus);
  if (L >= 3 && (st === 10 || st === 14)) osc(t, 'sine', 150, 46, 0.12, 0.55, 0.002, 0.25, musicBus);
  // percussion style
  if (S.perc === 'taiko') {
    if (st === 0 || st === 6 || (L >= 2 && st === 11)) { osc(t, 'sine', 95, 55, 0.25, 0.55, 0.004, 0.45, musicBus); noise(t, 'lowpass', 700, 1, 0.35, 0.003, 0.12, musicBus); }
    if (st % 2 === 1 && L >= 1) noise(t, 'highpass', 5000, 0.8, 0.05, 0.002, 0.03, musicBus);
    if (st % 4 === 2) noise(t, 'bandpass', 2500, 2, L >= 1 ? 0.18 : 0.1, 0.002, 0.05, musicBus);
  } else if (S.perc === 'clave') {
    if ([0, 3, 6, 10, 12].includes(st)) osc(t, 'sine', 2200, 0, 0, L >= 1 ? 0.18 : 0.11, 0.001, 0.05, musicBus);
    noise(t, 'highpass', 7000, 0.8, st % 2 ? 0.04 : 0.07, 0.003, 0.04, musicBus);
  } else {
    noise(t, 'highpass', 6500, 0.8, st % 4 === 2 ? 0.16 : st % 2 ? 0.05 : 0.09, 0.003, 0.045, musicBus);
  }
  if (L >= 1 && (st === 4 || st === 12)) [0, 0.012, 0.026].forEach((o) => noise(t + o, 'bandpass', 1300, 0.9, 0.38, 0.002, 0.06, musicBus, 0.25));
  if (L >= 3 && st % 4 === 2) noise(t, 'highpass', 8000, 0.7, 0.14, 0.003, 0.16, musicBus);
  // bass
  const b = S.bass[st];
  if (b && (L >= 1 || st === 0 || st === 8)) {
    const f = hz(root - 12 + b[0] - (key > 0 ? 12 : 0));
    osc(t, 'sawtooth', f, 0, 0, L >= 1 ? 0.3 : 0.2, 0.004, b[1] * STEP * 0.9, musicBus, { lp: 900, lp2: 220, q: 3 });
    osc(t, 'sine', f / 2, 0, 0, 0.28, 0.004, b[1] * STEP, musicBus);
  }
  // log drums
  if (L >= 2 && (st === 3 || st === 7 || st === 10 || st === 13)) osc(t, 'sine', [220, 196, 247, 165][[3, 7, 10, 13].indexOf(st)], 120, 0.15, 0.3, 0.002, 0.2, musicBus);
  // arpeggio
  if (L >= 2 && st % 2 === 0) {
    const ch = S.chords[bar], idx = [0, 1, 2, 1, 0, 2, 1, 2][st / 2];
    const f = hz(key + ch[idx] + 12 + (st >= 8 && st < 12 ? 12 : 0));
    if (S.arp === 'kalimba') { osc(t, 'sine', f * 2, 0, 0, 0.14, 0.001, 0.25, musicBus, { send: 0.3 }); osc(t, 'sine', f * 6, 0, 0, 0.03, 0.001, 0.04, musicBus); }
    else if (S.arp === 'pluck') osc(t, 'sawtooth', f, 0, 0, 0.1, 0.002, 0.18, musicBus, { lp: 2400, lp2: 400, send: 0.2 });
    else { osc(t, 'sine', f, 0, 0, 0.2, 0.002, 0.32, musicBus, { send: 0.25 }); osc(t, 'sine', f * 4, 0, 0, 0.05, 0.001, 0.05, musicBus); }
  }
  // pad
  if (L >= 1 && st === 0) S.chords[bar].forEach((n) => osc(t, 'triangle', hz(key + n), 0, 0, 0.04, 0.25, BEAT * 3.6, musicBus, { lp: 1600, send: 0.3 }));
  // lead melody: only in FRENZY (and softly on menus)
  if (L >= 3 || songMode === 'menu') {
    const ln = parseMelody(S)[s % 64];
    if (ln) {
      const f = hz(key + ln[0] + 12), d = ln[1] * STEP * 0.95, v = songMode === 'menu' ? 0.09 : 0.16;
      if (S.lead === 'reed') { osc(t, 'square', f, 0, 0, v * 0.5, 0.02, d, musicBus, { lp: 2200, vib: ln[1] >= 4, send: 0.3 }); osc(t, 'triangle', f / 2, 0, 0, v * 0.5, 0.02, d, musicBus); }
      else if (S.lead === 'whistle') osc(t, 'sine', f * 2, 0, 0, v * 0.8, 0.02, d, musicBus, { vib: true, send: 0.35 });
      else { osc(t, 'triangle', f, 0, 0, v, 0.03, d, musicBus, { vib: ln[1] >= 4, send: 0.35 }); noise(t, 'bandpass', f * 2, 4, v * 0.25, 0.03, Math.min(d, 0.12), musicBus); }
    }
    if (L >= 3 && songMode !== 'menu' && bar === 3 && st === 12) { voice(t, 'e', 290, 0.2, 0.25, 1.2); }
  }
}
