// The score: a synthesised savanna piece played live with Web Audio. A
// thumb-piano (kalimba) melody over warm pads, a plucked bass, shakers and
// hand drums, and a wooden flute on top. What plays follows the park:
//   time of day: night is pads and a slow kalimba; dawn brings the flute;
//     the day has the full band.
//   season: the dry season is in a dusty minor, the wet in a bright major;
//     a deep drought thins it down to pads, bass and a slow drum.
//   how well the sanctuary is doing (0..1): each layer comes in above its
//     own level, so a thriving park sounds fuller.
// Missions have their own driving cue. Nothing here touches the sim.
import { audioNodes } from './audio.js';

const M = { bus: null, on: true, nextT: 0, step: 0, mode: 'park', noise: null, vol: 0.15, st: { level: 0.5, night: 0, wet: false, drought: 0, dawn: 0 } };
const midi = (n) => 440 * Math.pow(2, (n - 69) / 12);
// keys: a root (midi), a pentatonic scale (semitones) and four bars of chords
const KEYS = {
  dry: { root: 57, scale: [0, 3, 5, 7, 10], chords: [[0, 7, 12, 15], [-2, 5, 10, 14], [-4, 3, 8, 12], [-2, 5, 10, 14]] },   // A minor: Am G F G
  wet: { root: 60, scale: [0, 2, 4, 7, 9], chords: [[0, 7, 12, 16], [5, 12, 17, 21], [-3, 4, 9, 12], [-5, 2, 7, 11]] },     // C major: C F Am G
  night: { root: 55, scale: [0, 2, 4, 7, 9], chords: [[0, 7, 14, 16], [-3, 4, 11, 12], [-7, 0, 7, 9], [-5, 2, 9, 11]] },   // G, soft and open
  mission: { root: 52, scale: [0, 3, 5, 7, 10], chords: [[0, 7, 12, 15], [0, 7, 12, 15], [-4, 3, 8, 12], [-2, 5, 10, 14]] }, // E minor, driving
};
// rhythms on 16 steps: 1 = hit, 2 = accent
const SHAKER = [2, 1, 1, 1, 2, 1, 1, 1, 2, 1, 1, 1, 2, 1, 1, 1];
const DUM = [2, 0, 0, 0, 0, 0, 1, 0, 0, 0, 2, 0, 0, 0, 0, 0], TAK = [0, 0, 0, 0, 2, 0, 0, 1, 0, 0, 0, 0, 2, 0, 1, 0];
const BASS = [1, 0, 0, 0, 0, 0, 1, 0, 0, 0, 1, 0, 0, 0, 0, 0];
const MEL = [ // kalimba rhythms; each phrase picks one
  [1, 0, 1, 0, 0, 1, 0, 1, 1, 0, 1, 0, 0, 1, 0, 0],
  [1, 0, 0, 1, 0, 0, 1, 0, 1, 0, 0, 1, 0, 1, 0, 0],
  [1, 1, 0, 1, 0, 0, 1, 0, 1, 1, 0, 1, 0, 0, 0, 1],
];
function hash(n) { let h = Math.imul(n ^ 0x9e3779b9, 0x85ebca6b); h ^= h >>> 13; h = Math.imul(h, 0xc2b2ae35); h ^= h >>> 16; return (h >>> 0) / 4294967296; }

function bus() {
  const n = audioNodes(); if (!n) return null;
  if (!M.bus) {
    M.bus = n.ac.createGain(); M.bus.gain.value = 0; M.bus.connect(n.out);
    const len = n.ac.sampleRate, b = n.ac.createBuffer(1, len, n.ac.sampleRate), d = b.getChannelData(0);
    for (let i = 0; i < len; i++) d[i] = Math.random() * 2 - 1;
    M.noise = b;
  }
  return n.ac;
}
function env(ac, g, t, a, peak, dec) { g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime(peak, t + a); g.gain.exponentialRampToValueAtTime(0.0001, t + a + dec); }
function osc(ac, type, f, t, dur, dest) { const o = ac.createOscillator(); o.type = type; o.frequency.setValueAtTime(f, t); o.connect(dest); o.start(t); o.stop(t + dur + 0.05); return o; }
// ---------- the voices ----------
function kalimba(ac, f, t, v) {
  const g = ac.createGain(); g.connect(M.bus); env(ac, g, t, 0.004, v, 0.9);
  osc(ac, 'sine', f, t, 1, g); osc(ac, 'triangle', f * 2, t, 0.3, g);
  const g2 = ac.createGain(); g2.connect(M.bus); env(ac, g2, t, 0.002, v * 0.35, 0.12); osc(ac, 'sine', f * 5.4, t, 0.15, g2); // the tine's ping
}
function pad(ac, notes, t, dur, v) {
  const f = ac.createBiquadFilter(); f.type = 'lowpass'; f.frequency.value = 900; f.connect(M.bus);
  const g = ac.createGain(); g.connect(f);
  g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime(v, t + dur * 0.3); g.gain.setValueAtTime(v, t + dur * 0.75); g.gain.linearRampToValueAtTime(0.0001, t + dur * 1.05);
  for (const n of notes) { const o1 = osc(ac, 'triangle', midi(n), t, dur * 1.1, g); o1.detune.value = -6; const o2 = osc(ac, 'sine', midi(n), t, dur * 1.1, g); o2.detune.value = 7; }
}
function bass(ac, f, t, v) {
  const g = ac.createGain(); g.connect(M.bus); env(ac, g, t, 0.01, v, 0.45);
  const o = osc(ac, 'sine', f * 1.5, t, 0.5, g); o.frequency.exponentialRampToValueAtTime(f, t + 0.05);
  osc(ac, 'triangle', f, t, 0.3, g);
}
function noiseHit(ac, t, freq, type, v, dur) {
  const s = ac.createBufferSource(); s.buffer = M.noise;
  const f = ac.createBiquadFilter(); f.type = type; f.frequency.value = freq; f.Q.value = 0.9;
  const g = ac.createGain(); env(ac, g, t, 0.003, v, dur);
  s.connect(f); f.connect(g); g.connect(M.bus); s.start(t, Math.random() * 0.5); s.stop(t + dur + 0.05);
}
function dum(ac, t, v) { const g = ac.createGain(); g.connect(M.bus); env(ac, g, t, 0.004, v, 0.32); const o = osc(ac, 'sine', 150, t, 0.4, g); o.frequency.exponentialRampToValueAtTime(62, t + 0.18); }
function tak(ac, t, v) { noiseHit(ac, t, 1900, 'bandpass', v * 0.8, 0.07); const g = ac.createGain(); g.connect(M.bus); env(ac, g, t, 0.002, v * 0.5, 0.06); osc(ac, 'sine', 420, t, 0.1, g); }
function flute(ac, f, t, dur, v) {
  const g = ac.createGain(); g.connect(M.bus);
  g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime(v, t + 0.09); g.gain.setValueAtTime(v * 0.85, t + dur * 0.7); g.gain.linearRampToValueAtTime(0.0001, t + dur);
  const o = osc(ac, 'sine', f, t, dur, g), lfo = ac.createOscillator(), lg = ac.createGain();
  lfo.frequency.value = 5.2; lg.gain.setValueAtTime(0, t); lg.gain.linearRampToValueAtTime(f * 0.012, t + dur * 0.5);
  lfo.connect(lg); lg.connect(o.frequency); lfo.start(t); lfo.stop(t + dur + 0.05);
  osc(ac, 'triangle', f * 2, t, dur, g).detune.value = 3;
  noiseHit(ac, t, f * 2, 'bandpass', v * 0.25, 0.12); // breath
}

// ---------- one 16th-note step ----------
function playStep(ac, t, sd) {
  const s = M.st, mission = M.mode === 'mission';
  const keyName = mission ? 'mission' : s.night > 0.6 ? 'night' : s.wet ? 'wet' : 'dry', K = KEYS[keyName];
  const i = M.step % 16, bar = Math.floor(M.step / 16), phrase = Math.floor(bar / 4), chord = K.chords[bar % 4];
  const lv = mission ? 0.8 : s.level, night = !mission && s.night > 0.6, dry = !mission && s.drought > 0.55;
  // pads: always, a chord a bar
  if (i === 0) pad(ac, chord.map((n) => K.root + n - 12), t, sd * 16, mission ? 0.022 : night ? 0.03 : 0.026);
  // bass
  if ((lv > 0.2 || dry) && !night && BASS[i]) bass(ac, midi(K.root + chord[0] - 24), t, 0.11);
  // kalimba: a phrase made up afresh every four bars, from the scale
  const rh = MEL[(phrase + (keyName === 'wet' ? 1 : 0)) % MEL.length];
  const sparse = night || dry;
  if (rh[i] && (!sparse || i % 4 === 0) && !mission) {
    const h = hash(phrase * 977 + bar * 31 + i * 7 + keyName.length), deg = Math.floor(h * 7);
    const sc = K.scale, oct = deg >= 5 ? 12 : 0, n = K.root + sc[deg % 5] + oct + (sparse ? 0 : 12);
    kalimba(ac, midi(n), t, (i % 4 === 0 ? 0.075 : 0.05) * (night ? 0.8 : 1));
  }
  if (mission && i % 2 === 0) kalimba(ac, midi(K.root + K.scale[(i / 2 + bar) % 5] + 12), t, 0.035);
  // shaker and hand drums come in as the park does well (always on a mission)
  if (!night && (lv > 0.4 && !dry || mission) && SHAKER[i]) noiseHit(ac, t, 7000, 'highpass', SHAKER[i] === 2 ? 0.05 : 0.025, 0.05);
  if (!night && (lv > 0.55 || dry || mission) && DUM[i] && (!dry || i === 0)) dum(ac, t, DUM[i] === 2 ? 0.16 : 0.1);
  if (!night && (lv > 0.55 && !dry || mission) && TAK[i]) tak(ac, t, TAK[i] === 2 ? 0.07 : 0.045);
  if (mission && i % 4 === 2) dum(ac, t, 0.08);
  // the flute: at dawn, or on top when things are going really well
  if (!mission && !dry && (s.dawn > 0.3 || (lv > 0.75 && !night)) && i === 0 && bar % 2 === 0) {
    const h = hash(phrase * 131 + bar), n1 = K.root + K.scale[Math.floor(h * 5)] + 12, n2 = K.root + K.scale[Math.floor(hash(bar * 17 + 3) * 5)] + 12;
    flute(ac, midi(n1), t + sd * 2, sd * 5, 0.04); flute(ac, midi(n2), t + sd * 8, sd * 7, 0.035);
  }
}

// Call every frame. state: { level 0..1, night, wet, drought, dawn } or
// mode 'mission'. Schedules a little ahead so the timing holds.
export function music(state, mode = 'park') {
  const ac = bus(); if (!ac || ac.state !== 'running') return;
  Object.assign(M.st, state || {}); M.mode = mode;
  const target = M.on ? M.vol : 0;
  M.bus.gain.setTargetAtTime(target, ac.currentTime, 0.8);
  if (!M.on && M.bus.gain.value < 0.002) { M.nextT = 0; return; }
  const bpm = mode === 'mission' ? 112 : M.st.night > 0.6 ? 70 : M.st.drought > 0.55 ? 76 : 88, sd = 60 / bpm / 4;
  if (M.nextT < ac.currentTime - 0.3) M.nextT = ac.currentTime + 0.08; // after a pause or a hidden tab
  while (M.nextT < ac.currentTime + 0.25) { playStep(ac, M.nextT, sd); M.nextT += sd; M.step++; }
}
export function setMusic(on) { M.on = on; }
