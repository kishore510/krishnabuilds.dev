// Everything you hear, synthesised with Web Audio: the swish of the knife,
// a chop with a wet squelch for each cut, a bright ding as a piece lands on
// its ticket, the bell and till for a full ticket, a sour buzz for waste and
// a sad two-note fall when someone walks off. The music is a market groove
// per market (key and tempo) that adds layers as the night heats up and a
// chain builds; the menus have a quieter version.
export let AC = null;
const SFX_BOOST = 2.6, MUSIC_TRIM = 0.6;
let out, musicBus, sfxBus, verbIn, noiseBuf;
let musicVol = 0.5, sfxVol = 0.85, muted = false, suspendedByGame = false;

export function initAudio(ctx) {
  if (AC && !ctx) { if (AC.state === 'suspended' && !suspendedByGame) AC.resume(); return AC; }
  const C = typeof window !== 'undefined' && (window.AudioContext || window.webkitAudioContext);
  if (!ctx && !C) return null;
  AC = ctx || new C({ latencyHint: 'interactive' });
  const comp = AC.createDynamicsCompressor();
  comp.threshold.value = -12; comp.ratio.value = 4; comp.attack.value = 0.003; comp.release.value = 0.2;
  out = AC.createGain(); out.gain.value = muted ? 0 : 0.9; out.connect(comp); comp.connect(AC.destination);
  musicBus = AC.createGain(); musicBus.gain.value = musicVol * MUSIC_TRIM; musicBus.connect(out);
  sfxBus = AC.createGain(); sfxBus.gain.value = sfxVol * SFX_BOOST; sfxBus.connect(out);
  noiseBuf = AC.createBuffer(1, AC.sampleRate, AC.sampleRate);
  const d = noiseBuf.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
  const ir = AC.createBuffer(2, Math.floor(AC.sampleRate * 0.7), AC.sampleRate);
  for (let c = 0; c < 2; c++) { const b = ir.getChannelData(c); for (let i = 0; i < b.length; i++) b[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / b.length, 3.5); }
  const verb = AC.createConvolver(); verb.buffer = ir; verbIn = AC.createGain(); verbIn.gain.value = 0.22; verbIn.connect(verb); verb.connect(out);
  if (!ctx) { const s = AC.createBufferSource(); s.buffer = AC.createBuffer(1, 1, 22050); s.connect(AC.destination); s.start(0); }
  if (!ctx) setInterval(tick, 40);
  return AC;
}
export function suspend() { suspendedByGame = true; if (AC && AC.suspend) AC.suspend(); }
export function resume() { suspendedByGame = false; if (AC && AC.resume) AC.resume(); }
export function setMuted(m) { muted = m; if (out) out.gain.value = m ? 0 : 0.9; }
export function setVolumes(m, s) { musicVol = m; sfxVol = s; if (musicBus) { musicBus.gain.value = m * MUSIC_TRIM; sfxBus.gain.value = s * SFX_BOOST; } }

function tone(t, f0, f1, dur, type, g, bus = sfxBus, send = 0) {
  const o = AC.createOscillator(); o.type = type; o.frequency.setValueAtTime(f0, t); if (f1 !== f0) o.frequency.exponentialRampToValueAtTime(f1, t + dur);
  const gn = AC.createGain(); gn.gain.setValueAtTime(0.0001, t); gn.gain.exponentialRampToValueAtTime(g, t + 0.006); gn.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  o.connect(gn); gn.connect(bus); if (send) { const s = AC.createGain(); s.gain.value = send; gn.connect(s); s.connect(verbIn); }
  o.start(t); o.stop(t + dur + 0.02);
}
function noise(t, dur, type, f0, f1, g, q = 1, bus = sfxBus) {
  const s = AC.createBufferSource(); s.buffer = noiseBuf; const f = AC.createBiquadFilter(); f.type = type; f.Q.value = q;
  f.frequency.setValueAtTime(f0, t); f.frequency.exponentialRampToValueAtTime(f1, t + dur);
  const gn = AC.createGain(); gn.gain.setValueAtTime(g, t); gn.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  s.connect(f); f.connect(gn); gn.connect(bus); s.start(t, Math.random() * 0.5); s.stop(t + dur + 0.02);
}
const ok = () => AC && AC.state !== 'closed';
const now = () => AC.currentTime;
const NOTES = [1318, 1480, 1568, 1760, 1976, 2093];
export const sfx = {
  ui() { if (!ok()) return; tone(now(), 880, 1320, 0.08, 'triangle', 0.08); },
  whoosh() { if (!ok()) return; noise(now(), 0.14, 'bandpass', 900, 3200, 0.12, 1.5); },
  throwUp() { if (!ok()) return; noise(now(), 0.18, 'bandpass', 400, 900, 0.05, 2); },
  chop(p = 1) { if (!ok()) return; const t = now(); tone(t, 210 * p, 70, 0.09, 'sine', 0.45); noise(t, 0.05, 'highpass', 3000, 6000, 0.2); noise(t + 0.01, 0.12, 'lowpass', 1400, 300, 0.22); },
  dice(n) { if (!ok()) return; const t = now(); tone(t, 660 * (1 + n * 0.25), 1320 * (1 + n * 0.25), 0.2, 'sine', 0.07, sfxBus, 0.3); },
  served(n = 0) { if (!ok()) return; const t = now(), b = NOTES[n % NOTES.length]; tone(t, b, b, 0.32, 'sine', 0.14, sfxBus, 0.3); tone(t, b * 2.01, b * 2.01, 0.16, 'sine', 0.04); },
  land(n = 0) { if (!ok()) return; const t = now(), b = NOTES[(n + 2) % NOTES.length] / 2; tone(t, b, b, 0.12, 'triangle', 0.08); },
  catchEgg() { if (!ok()) return; const t = now(); tone(t, 520, 780, 0.08, 'sine', 0.16); tone(t + 0.07, 1040, 1040, 0.14, 'sine', 0.08, sfxBus, 0.3); },
  done(vip) { if (!ok()) return; const t = now(); [1046, 1318, 1568, 2093].forEach((f, i) => tone(t + i * 0.06, f, f, 0.26, 'triangle', 0.12, sfxBus, 0.35)); noise(t + 0.25, 0.2, 'highpass', 5000, 9000, 0.06); tone(t + 0.3, 1568, 1568, 0.06, 'square', 0.04); tone(t + 0.35, 2093, 2093, 0.2, 'square', 0.04); if (vip) [2637, 3136].forEach((f, i) => tone(t + 0.45 + i * 0.07, f, f, 0.3, 'sine', 0.07, sfxBus, 0.4)); },
  chain(n) { if (!ok()) return; const t = now(); for (let i = 0; i < Math.min(n, 5); i++) tone(t + i * 0.045, 784 * Math.pow(1.19, i), 784 * Math.pow(1.19, i), 0.12, 'square', 0.035); },
  waste() { if (!ok()) return; const t = now(); tone(t, 220, 90, 0.3, 'sawtooth', 0.09); noise(t, 0.2, 'lowpass', 600, 150, 0.18); },
  crack() { if (!ok()) return; const t = now(); noise(t, 0.04, 'highpass', 4000, 7000, 0.3); noise(t + 0.02, 0.18, 'bandpass', 900, 300, 0.25, 3); tone(t, 300, 110, 0.25, 'sawtooth', 0.06); },
  ticketIn() { if (!ok()) return; const t = now(); noise(t, 0.15, 'bandpass', 2500, 1800, 0.08, 3); tone(t + 0.05, 2637, 2637, 0.5, 'sine', 0.05, sfxBus, 0.4); },
  walk() { if (!ok()) return; const t = now(); tone(t, 392, 330, 0.25, 'triangle', 0.12); tone(t + 0.18, 311, 247, 0.35, 'triangle', 0.12); },
  rush() { if (!ok()) return; const t = now(); [523, 659, 784, 1046].forEach((f, i) => tone(t + i * 0.08, f, f, 0.16, 'square', 0.05)); },
  close() { if (!ok()) return; const t = now(); [1568, 1318, 1046, 784].forEach((f, i) => tone(t + i * 0.16, f, f, 0.8, 'sine', 0.1, sfxBus, 0.5)); },
  unlock() { if (!ok()) return; const t = now(); [784, 988, 1175, 1568, 1976].forEach((f, i) => tone(t + i * 0.07, f, f, 0.35, 'triangle', 0.09, sfxBus, 0.4)); },
};

// ---------- music ----------
// a song per market: root (midi), tempo, a bass figure and a hook over a
// pentatonic scale. Layers: 0 bass, kick and shaker; 1 the hook; 2 plucked
// arpeggios; 3 an upper counter-line and open hats.
const SONGS = [
  { root: 50, bpm: 108, bass: [0, 0, 0, 7, 0, 5, 0, 7, -2, 0, -2, 5, 0, 3, 0, 5], hook: [4, 0, 3, 2, 0, 3, 4, 6, 5, 0, 4, 3, 0, 2, 1, 0, 2, 0, 3, 4, 0, 6, 5, 4, 3, 0, 2, 0, 1, 2, 3, 0] },
  { root: 45, bpm: 100, bass: [0, 0, 7, 0, 5, 0, 7, 0, 3, 0, 10, 0, 5, 0, 7, 0], hook: [5, 0, 4, 0, 3, 0, 2, 3, 4, 0, 0, 2, 1, 0, 2, 0, 3, 0, 4, 5, 6, 0, 5, 4, 3, 0, 4, 0, 2, 0, 1, 0] },
  { root: 52, bpm: 116, bass: [0, 0, 12, 0, 0, 7, 10, 0, 0, 0, 12, 0, 5, 0, 7, 0], hook: [1, 2, 3, 0, 3, 0, 5, 4, 3, 0, 2, 0, 1, 0, 0, 2, 3, 4, 5, 0, 6, 5, 4, 0, 3, 0, 4, 3, 2, 0, 1, 0] },
  { root: 48, bpm: 112, bass: [0, 7, 0, 7, 3, 10, 3, 10, 5, 12, 5, 12, 7, 2, 7, 2], hook: [6, 0, 5, 4, 0, 4, 3, 0, 2, 3, 4, 0, 5, 0, 0, 0, 4, 0, 3, 2, 0, 2, 1, 0, 2, 3, 2, 0, 1, 0, 0, 0] },
];
const PENTA = [0, 2, 4, 7, 9, 12, 14, 16, 19];
const mf = (m) => 440 * Math.pow(2, (m - 69) / 12);
const mus = { on: false, song: 0, mode: 'menu', next: 0, step: 0, layer: 0, lastBeat: 0 };
export function startSong(i, mode) { initAudio(); if (!AC) return; mus.on = true; mus.song = i % SONGS.length; mus.mode = mode; mus.next = AC.currentTime + 0.08; mus.step = 0; mus.layer = 0; }
export function stopSong() { mus.on = false; }
export function getSongMode() { return mus.on ? mus.mode : ''; }
export function setLayer(n) { mus.layer = n; }
// 0 just after a beat, rising to 1 by the next one: what the lights sway to
export function beatPhase() { if (!AC || !mus.on) return 1; const spb = 60 / SONGS[mus.song].bpm; return Math.min(1, Math.max(0, (AC.currentTime - mus.lastBeat) / spb)); }
function tick() {
  if (!AC || !mus.on || AC.state !== 'running') return;
  const S = SONGS[mus.song], sp = 60 / S.bpm / 2, menu = mus.mode === 'menu', L = menu ? 0 : mus.layer, B = musicBus;
  while (mus.next < AC.currentTime + 0.15) {
    const t = mus.next, s = mus.step;
    if (s % 2 === 0) mus.lastBeat = t;
    const b = S.bass[s % 16]; if (b || s % 16 === 0) tone(t, mf(S.root - 12 + b), mf(S.root - 12 + b), sp * 1.6, 'triangle', menu ? 0.3 : 0.42, B);
    if (!menu) {
      if (s % 8 === 0) tone(t, 120, 45, 0.18, 'sine', 0.5, B);
      if (s % 8 === 4) noise(t, 0.12, 'bandpass', 1800, 900, 0.14, 1, B);
      if (s % 2 === 0) noise(t, 0.05, 'highpass', 7000, 9000, s % 4 === 2 ? 0.08 : 0.04, 1, B);
    } else if (s % 4 === 2) noise(t, 0.04, 'highpass', 7000, 9000, 0.03, 1, B);
    if (L >= 1 || (menu && s % 32 < 16)) { const h = S.hook[s % 32]; if (h) tone(t, mf(S.root + 12 + PENTA[h]), mf(S.root + 12 + PENTA[h]), sp * 1.4, 'triangle', menu ? 0.07 : 0.12, B, 0.2); }
    if (L >= 2 && s % 2 === 1) { const m = S.root + 24 + PENTA[(s * 3) % 7]; tone(t, mf(m), mf(m), 0.08, 'square', 0.025, B); }
    if (L >= 3) { if (s % 4 === 2) noise(t, 0.12, 'highpass', 6000, 8000, 0.05, 1, B); if (s % 8 === 6) { const m = S.root + 24 + PENTA[(s >> 3) % 5 + 2]; tone(t, mf(m), mf(m), sp * 2, 'sine', 0.06, B, 0.3); } }
    mus.next += sp; mus.step++;
  }
}
