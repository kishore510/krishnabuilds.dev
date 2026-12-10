// Everything you hear, synthesised with Web Audio: each mallet's own bonk,
// the critters' pops, clangs, yelps and raspberries, the day's calls (birds
// at morning, an owl at night) and a garden shuffle that speeds up through the
// day and adds layers as the combo grows.
export let AC = null;
const SFX_BOOST = 2.4, MUSIC_TRIM = 0.55; // effects sit above the music (peaks measured offline)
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
  // a small garden room: a short, soft tail
  const ir = AC.createBuffer(2, Math.floor(AC.sampleRate * 0.9), AC.sampleRate);
  for (let c = 0; c < 2; c++) { const d = ir.getChannelData(c); for (let i = 0; i < d.length; i++) d[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / d.length, 3); }
  const verb = AC.createConvolver(); verb.buffer = ir;
  verbIn = AC.createGain(); verbIn.gain.value = 0.3; verbIn.connect(verb); verb.connect(outGain);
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
// each mallet's bonk: a different instrument for the same moment
const BONK = {
  mallet(t, v) { osc(t, 'sine', 820, 420, 0.05, 0.9 * v, 0.001, 0.09, sfxBus); osc(t, 'sine', 150, 60, 0.1, 1.1 * v, 0.002, 0.16, sfxBus, { send: 0.2 }); noise(t, 'bandpass', 2400, 1.5, 0.5 * v, 0.001, 0.03, sfxBus); },
  pan(t, v) { [[1, 1], [2.32, 0.55], [3.94, 0.3], [5.6, 0.18]].forEach(([m, a]) => osc(t, 'sine', 640 * m, 0, 0, 0.5 * v * a, 0.001, 0.5 / Math.sqrt(m), sfxBus, { send: 0.35 })); osc(t, 'sine', 130, 70, 0.08, 0.9 * v, 0.002, 0.12, sfxBus); },
  squeak(t, v) { osc(t, 'square', 1100, 1750, 0.09, 0.3 * v, 0.004, 0.13, sfxBus, { lp: 3800, vib: true, vibF: 30, vibD: 0.03 }); osc(t, 'sine', 160, 90, 0.08, 1.1 * v, 0.002, 0.1, sfxBus); },
  boot(t, v) { osc(t, 'sine', 115, 45, 0.12, 1.3 * v, 0.002, 0.2, sfxBus, { send: 0.15 }); noise(t, 'lowpass', 700, 0.8, 0.8 * v, 0.002, 0.12, sfxBus, 0, 250); },
  marrow(t, v) { noise(t, 'bandpass', 1100, 2.2, 1.6 * v, 0.003, 0.16, sfxBus, 0.1, 280); osc(t, 'sine', 320, 110, 0.12, 1.2 * v, 0.002, 0.15, sfxBus); },
  gong(t, v) { [[1, 1], [2.41, 0.5], [3.1, 0.35], [4.7, 0.2]].forEach(([m, a]) => osc(t, 'sine', 196 * m, 196 * m * 0.985, 1, 0.42 * v * a, 0.003, 1.1 / Math.sqrt(m), sfxBus, { send: 0.45 })); osc(t, 'sine', 120, 55, 0.12, 0.9 * v, 0.002, 0.18, sfxBus); },
};
const POP = { dig: 330, tin: 280, prickle: 240, skip: 420, gilt: 520 };
export const sfx = {
  bonk(mallet, e) {
    if (!AC) return; const t = T(), v = e.k === 'gilt' ? 1 : 0.85;
    (BONK[mallet] || BONK.mallet)(t, v);
    // a squeal from the critter, higher as the combo grows
    osc(t + 0.03, 'triangle', POP[e.k] * 2.2 + Math.min(e.combo, 30) * 12, POP[e.k] * 1.4, 0.12, 0.12, 0.004, 0.12, sfxBus, { lp: 3000 });
    if (e.quick) bell(t + 0.04, hz(31), 0.12, 0.15, sfxBus, 0.2);
    if (e.k === 'gilt') [0, 4, 7, 12, 16].forEach((s, i) => bell(t + 0.05 + i * 0.045, hz(s + 26), 0.18, 0.4, sfxBus, 0.5));
  },
  clang() { if (!AC) return; const t = T(); [[1, 1], [2.76, 0.5], [5.4, 0.3]].forEach(([m, a]) => osc(t, 'sine', 980 * m, 0, 0, 0.42 * a, 0.001, 0.35 / m, sfxBus, { send: 0.3 })); noise(t, 'highpass', 4000, 0.7, 0.35, 0.001, 0.04, sfxBus); },
  pop(k) { if (!AC) return; const t = T(), f = POP[k] || 330; osc(t, 'sine', f, f * 1.9, 0.07, 0.45, 0.004, 0.08, sfxBus); noise(t, 'lowpass', 900, 0.7, 0.18, 0.003, 0.07, sfxBus); if (k === 'gilt') bell(t, hz(28), 0.14, 0.3, sfxBus, 0.4); },
  rumble() { if (!AC) return; const t = T(); noise(t, 'lowpass', 220, 1.2, 0.4, 0.06, 0.32, sfxBus, 0, 120); },
  ouch() { if (!AC) return; const t = T(); duck(0.6); osc(t, 'sawtooth', 640, 1150, 0.08, 0.14, 0.004, 0.22, sfxBus, { lp: 2600, vib: true, vibF: 18, vibD: 0.04 }); osc(t + 0.2, 'sawtooth', 900, 420, 0.25, 0.1, 0.004, 0.25, sfxBus, { lp: 1800 }); [7, 3, 0].forEach((s, i) => osc(t + 0.12 + i * 0.08, 'triangle', hz(s + 2), 0, 0, 0.16, 0.004, 0.14, sfxBus)); },
  whiff(lost) { if (!AC) return; const t = T(); noise(t, 'bandpass', 1200, 0.8, 0.22, 0.02, 0.12, sfxBus, 0, 500); osc(t + 0.06, 'sine', 120, 70, 0.07, 0.28, 0.002, 0.1, sfxBus); if (lost >= 5) [5, 2, 0].forEach((s, i) => osc(t + 0.08 + i * 0.07, 'triangle', hz(s), 0, 0, 0.12, 0.004, 0.12, sfxBus)); },
  // a raspberry as a critter gets away
  escape(lost) { if (!AC) return; const t = T(); osc(t, 'sawtooth', 95, 80, 0.25, 0.08, 0.01, 0.26, sfxBus, { lp: 900, vib: true, vibF: 34, vibD: 0.25 }); if (lost >= 5) [5, 2, 0].forEach((s, i) => osc(t + 0.1 + i * 0.07, 'triangle', hz(s), 0, 0, 0.12, 0.004, 0.12, sfxBus)); },
  hop() { if (!AC) return; const t = T(); osc(t, 'sine', 260, 760, 0.22, 0.4, 0.006, 0.26, sfxBus, { vib: true, vibF: 14, vibD: 0.05 }); },
  land() { if (!AC) return; const t = T(); osc(t, 'sine', 200, 110, 0.06, 0.4, 0.002, 0.08, sfxBus); },
  mult(m) { if (!AC) return; const t = T() + 0.1; [0, 4, 7, 12].forEach((s, i) => bell(t + i * 0.055, hz(s + 12 + m * 2), 0.18, 0.3, sfxBus, 0.35)); },
  stuck() { if (!AC) return; const t = T(); osc(t, 'square', 180, 150, 0.08, 0.06, 0.003, 0.08, sfxBus, { lp: 1000 }); },
  early() { if (!AC) return; const t = T(); noise(t, 'lowpass', 600, 0.8, 0.2, 0.003, 0.06, sfxBus); },
  // the day's calls
  phase(id) {
    if (!AC) return; const t = T();
    if (id === 'morning') for (let i = 0; i < 5; i++) osc(t + i * 0.11, 'sine', 2600 + (i % 2) * 500, 3400 + (i % 3) * 300, 0.06, 0.06, 0.004, 0.07, sfxBus, { send: 0.3 });
    else if (id === 'noon') [0, 7, 12].forEach((s, i) => bell(t + i * 0.12, hz(s + 12), 0.16, 0.6, sfxBus, 0.5));
    else if (id === 'dusk') { osc(t, 'triangle', hz(-5), hz(-5), 0, 0.16, 0.08, 0.7, sfxBus, { send: 0.5, vib: true }); osc(t, 'triangle', hz(2), 0, 0, 0.1, 0.08, 0.7, sfxBus, { send: 0.5 }); }
    else if (id === 'night') {
      [0, 0.32].forEach((d, i) => osc(t + d, 'sine', 390 - i * 30, 360 - i * 30, 0.25, 0.22, 0.05, 0.3, sfxBus, { send: 0.6, lp: 1200 }));
      duck(1); [0, 3, 7, 12].forEach((s, i) => osc(t + 0.75 + i * 0.07, 'square', hz(s + 9), 0, 0, 0.1, 0.004, 0.14, sfxBus, { lp: 3200, send: 0.3 }));
    }
  },
  tick(last) { if (!AC) return; const t = T(); osc(t, 'square', last ? 1320 : 990, 0, 0, 0.22, 0.002, 0.06, sfxBus, { lp: 4000 }); },
  end() { if (!AC) return; const t = T(); duck(2); [12, 7, 4, 0].forEach((s, i) => bell(t + i * 0.16, hz(s + 7), 0.24, i === 3 ? 1.2 : 0.35, sfxBus, 0.5)); },
  best() { if (!AC) return; const t = T() + 0.2; [0, 4, 7, 12, 16, 19].forEach((s, i) => osc(t + i * 0.08, 'triangle', hz(s + 14), 0, 0, 0.13, 0.004, 0.3, sfxBus, { send: 0.45 })); },
  buy() { if (!AC) return; const t = T(); [0, 7, 12, 16].forEach((s, i) => bell(t + i * 0.06, hz(s + 19), 0.16, 0.35, sfxBus, 0.4)); noise(t, 'highpass', 6000, 0.7, 0.12, 0.002, 0.2, sfxBus); },
  ui() { if (!AC) return; const t = T(); bell(t, hz(19), 0.14, 0.12, sfxBus, 0.1); },
  no() { if (!AC) return; const t = T(); osc(t, 'square', 200, 150, 0.1, 0.08, 0.003, 0.12, sfxBus, { lp: 1200 }); },
};

// ---------- the song ----------
// A garden shuffle: bass on the beat, banjo chords off it, a marimba tune and
// a whistle on top. The day plays it faster (`bpmAt`), and night turns it
// minor. Layers follow the combo: 0 kick and bass; 1 (a bonk in hand) +
// banjo; 2 (x2) + marimba and tambourine; 3 (x3) + the whistle; 4 (x4) +
// the bass walks and the hats double.
const MAJ = [0, 2, 4, 7, 9, 12, 14, 16, 19, 21];
const MINP = [0, 3, 5, 7, 10, 12, 15, 17, 19, 22];
const maj = (r) => [r, r + 4, r + 7], min = (r) => [r, r + 3, r + 7];
export const SONGS = {
  day: { key: 2, chords: [maj(0), min(9), maj(5), maj(7)], scale: MAJ,
    tune: '2.4.5.4.' + '2...0...' + '1.2.4.2.' + '1...----' + '2.4.5.7.' + '5.4.2...' + '4.2.1.2.' + '0...----',
    whistle: '7.......' + '9...7...' + '6.......' + '5...----' + '7...9...' + '7.......' + '6...5...' + '4...----' },
  night: { key: 9, chords: [min(0), maj(8), min(5), maj(7)], scale: MINP,
    tune: '2.3.4.3.' + '2...0...' + '2.3.4.6.' + '5...----' + '4.5.6.5.' + '4.3.2...' + '3.2.1.0.' + '1...----',
    whistle: '7.......' + '6...5...' + '7.......' + '8...----' + '9...8...' + '7.......' + '6...5...' + '4...----' },
};
SONGS.title = Object.assign({}, SONGS.day);
function parse(song, key) {
  const cache = '_' + key;
  if (song[cache]) return song[cache];
  const out = {}; let last = null;
  [...song[key]].forEach((ch, i) => {
    const s = i * 2;
    if (ch === '.') { if (last) last[1] += 2; return; }
    if (ch === '-') { last = null; return; }
    last = [song.scale[+ch], 2]; out[s] = last;
  });
  return (song[cache] = out);
}

let nextT = 0, step = 0, schedTimer = null, song = null, songMode = 'none', levelFn = () => 0, bpmFn = () => 112, bpm = 112;
const beats = [];
export function getSongMode() { return songMode; }
export function setSong(id) { if (SONGS[id]) song = SONGS[id]; }
export function startSong(id, mode, getLevel, getBpm) {
  if (!AC) return;
  song = SONGS[id] || SONGS.day; songMode = mode || 'game'; levelFn = getLevel || (() => 0); bpmFn = getBpm || (() => 108);
  bpm = bpmFn(); nextT = AC.currentTime + 0.1; step = 0; beats.length = 0;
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
    if (step % 4 === 0) bpm = bpmFn();
    const sp = 60 / bpm / 4, sw = step % 2 ? sp * 0.16 : 0;
    playStep(step, nextT + sw); nextT += sp; step++;
  }
}
function pluck(t, f, v, d) { osc(t, 'sawtooth', f, 0, 0, v, 0.002, d, musicBus, { lp: 3200, lp2: 500, q: 2 }); }
function marimba(t, f, v) { osc(t, 'sine', f, 0, 0, v, 0.002, 0.32, musicBus, { send: 0.2 }); osc(t, 'sine', f * 3.98, 0, 0, v * 0.25, 0.001, 0.05, musicBus); }
function playStep(s, t) {
  if (songMode === 'none') return;
  const st = s % 16, bar = Math.floor(s / 16) % 4, menu = songMode === 'menu';
  if (st % 4 === 0) { beats.push(t); if (beats.length > 8) beats.shift(); }
  const L = menu ? 2 : levelFn(), S = song, key = S.key, ch = S.chords[bar], sp = 60 / bpm / 4;
  // kick on the beat, a rim click on 2 and 4
  if (st % 8 === 0 || (L >= 4 && st === 14)) { osc(t, 'sine', 120, 45, 0.12, 0.3, 0.002, 0.22, musicBus); }
  if (st === 4 || st === 12) { noise(t, 'bandpass', 1800, 2.5, 0.16, 0.001, 0.05, musicBus, 0.15); osc(t, 'square', 820, 0, 0, 0.03, 0.001, 0.03, musicBus, { lp: 2000 }); }
  // bass: root and fifth, walking at x4
  if (st % 4 === 0) {
    const walk = L >= 4 ? [0, 4, 7, 9][st / 4] : [0, 7, 0, 7][st / 4];
    const f = hz(key + ch[0] + walk - 24);
    osc(t, 'triangle', f, 0, 0, 0.26, 0.003, sp * 3.2, musicBus, { lp: 900, q: 2 }); osc(t, 'sine', f / 2, 0, 0, 0.12, 0.003, sp * 3, musicBus);
  }
  // banjo chords off the beat
  if (L >= 1 && st % 4 === 2) ch.forEach((n, i) => pluck(t + i * 0.008, hz(key + n), 0.035, sp * 1.6));
  // tambourine
  if (L >= 2 && st % 2 === 0) noise(t, 'highpass', 8000, 0.9, st % 4 === 2 ? 0.07 : 0.03, 0.002, L >= 4 && st % 4 === 2 ? 0.1 : 0.03, musicBus);
  if (L >= 4 && st % 2 === 1) noise(t, 'highpass', 9000, 0.9, 0.025, 0.002, 0.02, musicBus);
  // marimba tune
  if (L >= 2) { const n = parse(S, 'tune')[s % 64]; if (n) marimba(t, hz(key + n[0] + 12), menu ? 0.07 : 0.1); }
  // the whistle
  if (L >= 3 || (menu && bar >= 2)) {
    const n = parse(S, 'whistle')[s % 64];
    if (n) osc(t, 'sine', hz(key + n[0] + 12), 0, 0, menu ? 0.04 : 0.065, 0.03, n[1] * sp * 0.9, musicBus, { vib: n[1] >= 4, vibF: 5.5, vibD: 0.014, send: 0.4 });
  }
}

// For the offline level check only: schedule the song up to `sec` seconds.
export function scheduleTo(sec) { while (nextT < sec) { playStep(step, nextT); nextT += 60 / bpm / 4; step++; } }
