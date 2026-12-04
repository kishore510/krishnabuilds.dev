// A small Web Audio synth: interface sounds, the animals' calls and the
// savanna's ambience (wind, rain, water, birds by day and at dawn, cicadas in
// the heat, crickets and frogs at night). Music arrives in a later phase.
let ac = null, out = null, muted = false;
// the master level (phase 6: balanced in headless Chromium so the player's
// actions peak well above the music, and loud enough for a phone speaker)
const MASTER = 0.8;

export function initAudio() {
  if (ac) { if (ac.state === 'suspended') ac.resume(); return; }
  const C = window.AudioContext || window.webkitAudioContext;
  if (!C) return;
  ac = new C(); out = ac.createGain(); out.gain.value = muted ? 0 : MASTER; out.connect(ac.destination);
}
export function setMuted(m) { muted = m; if (out) out.gain.value = m ? 0 : MASTER; }

function tone(f0, f1, dur, type = 'sine', vol = 0.3, delay = 0) {
  if (!ac || muted) return;
  const t = ac.currentTime + delay, o = ac.createOscillator(), g = ac.createGain();
  o.type = type; o.frequency.setValueAtTime(f0, t); o.frequency.exponentialRampToValueAtTime(Math.max(20, f1), t + dur);
  g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(vol, t + 0.008); g.gain.exponentialRampToValueAtTime(0.001, t + dur);
  o.connect(g); g.connect(out); o.start(t); o.stop(t + dur + 0.02);
}
function noise(dur, freq, vol = 0.2, delay = 0) {
  if (!ac || muted) return;
  const t = ac.currentTime + delay, n = Math.ceil(ac.sampleRate * dur), b = ac.createBuffer(1, n, ac.sampleRate), d = b.getChannelData(0);
  for (let i = 0; i < n; i++) d[i] = (Math.random() * 2 - 1) * (1 - i / n);
  const s = ac.createBufferSource(), f = ac.createBiquadFilter(), g = ac.createGain();
  s.buffer = b; f.type = 'bandpass'; f.frequency.value = freq; f.Q.value = 0.8; g.gain.value = vol;
  s.connect(f); f.connect(g); g.connect(out); s.start(t);
}

export const sfx = {
  tap: () => tone(880, 660, 0.06, 'triangle', 0.12),
  open: () => { tone(520, 780, 0.09, 'triangle', 0.14); },
  place: () => { noise(0.12, 600, 0.3); tone(180, 90, 0.14, 'sine', 0.35); },
  fence: () => { noise(0.08, 1400, 0.22); tone(320, 200, 0.08, 'square', 0.06); },
  coin: () => { tone(1320, 1320, 0.07, 'square', 0.09); tone(1760, 1760, 0.12, 'square', 0.09, 0.06); },
  undo: () => { tone(700, 300, 0.16, 'triangle', 0.16); },
  no: () => { tone(200, 150, 0.16, 'square', 0.1); },
  splash: () => { noise(0.3, 900, 0.25); tone(600, 1200, 0.12, 'sine', 0.08, 0.05); },
  whinny: () => { // the zebra's bark: a quick yipping bray
    for (let i = 0; i < 4; i++) tone(620 - i * 40, 420 - i * 30, 0.09, 'sawtooth', 0.08, i * 0.1);
  },
  trumpet: () => { // an elephant: a brassy rising blare with a wobble
    if (!ac || muted) return;
    const t = ac.currentTime, o = ac.createOscillator(), o2 = ac.createOscillator(), f = ac.createBiquadFilter(), g = ac.createGain(), lfo = ac.createOscillator(), lg = ac.createGain();
    o.type = 'sawtooth'; o2.type = 'square';
    o.frequency.setValueAtTime(380, t); o.frequency.linearRampToValueAtTime(620, t + 0.25); o.frequency.linearRampToValueAtTime(540, t + 0.7);
    o2.frequency.setValueAtTime(383, t); o2.frequency.linearRampToValueAtTime(626, t + 0.25); o2.frequency.linearRampToValueAtTime(545, t + 0.7);
    lfo.frequency.value = 14; lg.gain.value = 18; lfo.connect(lg); lg.connect(o.frequency); lg.connect(o2.frequency);
    f.type = 'bandpass'; f.frequency.value = 1100; f.Q.value = 1.2;
    g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(0.09, t + 0.08); g.gain.setValueAtTime(0.09, t + 0.55); g.gain.exponentialRampToValueAtTime(0.001, t + 0.8);
    o.connect(f); o2.connect(f); f.connect(g); g.connect(out);
    for (const x of [o, o2, lfo]) { x.start(t); x.stop(t + 0.85); }
  },
  snort: () => { noise(0.18, 500, 0.22); noise(0.12, 300, 0.15, 0.2); },             // a giraffe's snort
  grunt: () => { for (let i = 0; i < 3; i++) tone(120 + i * 6, 90, 0.08, 'square', 0.09, i * 0.13); }, // warthog
  huff: () => { noise(0.3, 220, 0.3); tone(90, 60, 0.25, 'sine', 0.2); },               // a rhino's huffing snort
  thud: () => { noise(0.25, 180, 0.35); },
};
export const CALL = { zebra: 'whinny', elephant: 'trumpet', giraffe: 'snort', warthog: 'grunt', rhino: 'huff' };
export function call(species) { sfx[CALL[species] || 'tap']?.(); }

// ---------- ambience ----------
// Three looped noise beds (wind, rain, water) whose levels follow the sky
// and what is in view, and little calls scheduled on top.
let beds = null, nextBird = 0, nextNight = 0, nextBuzz = 0;
function bed(freq, type, q) {
  const n = ac.sampleRate * 2, b = ac.createBuffer(1, n, ac.sampleRate), d = b.getChannelData(0);
  let last = 0; for (let i = 0; i < n; i++) { const w = Math.random() * 2 - 1; last = type === 'brown' ? (last + 0.02 * w) / 1.02 : w; d[i] = type === 'brown' ? last * 3.5 : w; }
  const s = ac.createBufferSource(), f = ac.createBiquadFilter(), g = ac.createGain();
  s.buffer = b; s.loop = true; f.type = 'bandpass'; f.frequency.value = freq; f.Q.value = q; g.gain.value = 0;
  s.connect(f); f.connect(g); g.connect(out); s.start();
  return { f, g };
}
function chirp(delay) { // a weaver's or a robin-chat's phrase
  const base = 2200 + Math.random() * 1600, n = 2 + ((Math.random() * 4) | 0);
  for (let i = 0; i < n; i++) tone(base + Math.random() * 600, base * (0.8 + Math.random() * 0.5), 0.05 + Math.random() * 0.05, 'sine', 0.035, delay + i * 0.09);
}
function dove(delay) { tone(520, 470, 0.22, 'sine', 0.04, delay); tone(560, 480, 0.34, 'sine', 0.04, delay + 0.3); }
function cricket(delay) { for (let i = 0; i < 3; i++) tone(4400, 4300, 0.03, 'triangle', 0.018, delay + i * 0.05); }
function frog(delay) { tone(330, 260, 0.12, 'square', 0.02, delay); }
// sky: from sky.js; near: { water: 0..1 } how much water is in view
export function ambience(sky, near, dt) {
  if (!ac || muted || ac.state !== 'running') return;
  if (!beds) beds = { wind: bed(500, 'brown', 0.4), rain: bed(2400, 'white', 0.5), water: bed(900, 'brown', 0.8) };
  const set = (b, v) => b.g.gain.setTargetAtTime(v, ac.currentTime, 0.6);
  set(beds.wind, 0.025 + sky.wind * 0.06 + sky.rain * 0.03);
  beds.wind.f.frequency.setTargetAtTime(380 + sky.wind * 400, ac.currentTime, 1);
  set(beds.rain, sky.rain * 0.12);
  set(beds.water, near.water * 0.05);
  const now = ac.currentTime;
  const dawn = Math.max(0, 1 - Math.abs(sky.tod - 0.27) / 0.05), day = 1 - sky.night;
  if (now > nextBird && day > 0.3 && sky.rain < 0.5) { if (Math.random() < 0.8) chirp(0); else dove(0); nextBird = now + (dawn > 0 ? 0.5 + Math.random() * 1.2 : 3 + Math.random() * 6); }
  if (now > nextBuzz && sky.heat > 0.7 && !sky.rain) { // cicadas in the heat
    if (beds) { const o = ac.createOscillator(), g = ac.createGain(), am = ac.createOscillator(), ag = ac.createGain(); o.frequency.value = 5200; am.frequency.value = 48; ag.gain.value = 0.012; am.connect(ag); ag.connect(g.gain); g.gain.value = 0.006; o.connect(g); g.connect(out); o.start(now); am.start(now); o.stop(now + 2.5); am.stop(now + 2.5); }
    nextBuzz = now + 8 + Math.random() * 10;
  }
  if (now > nextNight && sky.night > 0.6) { cricket(0); if (near.water > 0.2 && Math.random() < 0.5) frog(0.3); nextNight = now + 0.4 + Math.random() * 1.4; }
}

// ---------- rescues (phase 4) ----------
export function horn() { tone(392, 392, 0.22, 'square', 0.07); tone(494, 494, 0.22, 'square', 0.06); tone(392, 392, 0.3, 'square', 0.07, 0.26); tone(494, 494, 0.3, 'square', 0.06, 0.26); }
export function slip() { noise(0.25, 1800, 0.25); tone(500, 120, 0.3, 'sawtooth', 0.08); }
export function dart() { noise(0.08, 3000, 0.2); tone(1200, 600, 0.12, 'triangle', 0.08); }
export function bump() { noise(0.12, 260, 0.3); tone(110, 70, 0.12, 'sine', 0.2); }
// the radio crackles and two tones sound: a rescue call
export function radio() { noise(0.35, 2600, 0.16); tone(880, 880, 0.12, 'square', 0.09, 0.3); tone(660, 660, 0.18, 'square', 0.09, 0.45); }
// a rescue lands: a bright little fanfare
export function fanfare() {
  const notes = [523, 659, 784, 1047, 784, 1047];
  notes.forEach((f, i) => { tone(f, f, i === notes.length - 1 ? 0.5 : 0.16, 'triangle', 0.13, i * 0.13); tone(f / 2, f / 2, 0.16, 'sine', 0.08, i * 0.13); });
}
export function sad() { [392, 349, 311].forEach((f, i) => tone(f, f * 0.98, 0.32, 'triangle', 0.1, i * 0.28)); }
// the jeep's engine: a low growl whose pitch follows the speed (0..1); off with null
let eng = null;
export function engine(level) {
  if (!ac || muted) { if (eng) { eng.g.gain.setTargetAtTime(0, ac.currentTime, 0.05); } return; }
  if (level == null) { if (eng) eng.g.gain.setTargetAtTime(0, ac.currentTime, 0.08); return; }
  if (!eng) {
    const o = ac.createOscillator(), o2 = ac.createOscillator(), f = ac.createBiquadFilter(), g = ac.createGain();
    o.type = 'sawtooth'; o2.type = 'square'; o.frequency.value = 50; o2.frequency.value = 25;
    f.type = 'lowpass'; f.frequency.value = 420; g.gain.value = 0;
    o.connect(f); o2.connect(f); f.connect(g); g.connect(out); o.start(); o2.start();
    eng = { o, o2, f, g };
  }
  const t = ac.currentTime;
  eng.o.frequency.setTargetAtTime(48 + level * 70, t, 0.1); eng.o2.frequency.setTargetAtTime(24 + level * 35, t, 0.1);
  eng.f.frequency.setTargetAtTime(300 + level * 700, t, 0.1);
  eng.g.gain.setTargetAtTime(0.05 + level * 0.05, t, 0.1);
}

// ---------- the music's way in (music.js) ----------
export const audioNodes = () => (ac ? { ac, out } : null);
