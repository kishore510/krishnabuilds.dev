// A small Web Audio synth for the jobs and the interface. The score is in
// music.js and plays through the same output.
let ac = null, out = null, muted = false, creak = null;

export function initAudio() {
  if (ac) { if (ac.state === 'suspended') ac.resume(); return; }
  const C = window.AudioContext || window.webkitAudioContext;
  if (!C) return;
  ac = new C(); out = ac.createGain(); out.gain.value = muted ? 0 : 0.55; out.connect(ac.destination);
}
// the context and output, for the music
export const audioOut = () => (ac ? { ac, out } : null);
export function setMuted(m) { muted = m; if (out) out.gain.value = m ? 0 : 0.55; }

function tone(f0, f1, dur, type = 'sine', vol = 0.3, delay = 0) {
  if (!ac || muted) return;
  const t = ac.currentTime + delay, o = ac.createOscillator(), g = ac.createGain();
  o.type = type; o.frequency.setValueAtTime(f0, t); o.frequency.exponentialRampToValueAtTime(Math.max(20, f1), t + dur);
  g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(vol, t + 0.008); g.gain.exponentialRampToValueAtTime(0.001, t + dur);
  o.connect(g); g.connect(out); o.start(t); o.stop(t + dur + 0.02);
}
function noise(dur, freq, vol = 0.2, delay = 0, q = 0.8) {
  if (!ac || muted) return;
  const t = ac.currentTime + delay, n = Math.ceil(ac.sampleRate * dur), b = ac.createBuffer(1, n, ac.sampleRate), d = b.getChannelData(0);
  for (let i = 0; i < n; i++) d[i] = (Math.random() * 2 - 1) * (1 - i / n);
  const s = ac.createBufferSource(), f = ac.createBiquadFilter(), g = ac.createGain();
  s.buffer = b; f.type = 'bandpass'; f.frequency.value = freq; f.Q.value = q; g.gain.value = vol;
  s.connect(f); f.connect(g); g.connect(out); s.start(t);
}

export const sfx = {
  tap: () => tone(880, 660, 0.06, 'triangle', 0.12),
  open: () => tone(520, 780, 0.09, 'triangle', 0.14),
  no: () => tone(200, 150, 0.16, 'square', 0.08),
  // the fork going in: a gritty crunch, deeper as it goes
  crunch: (d) => noise(0.07, 300 + d * 200, 0.22, 0, 1.4),
  lever: () => { noise(0.28, 220, 0.35); tone(140, 70, 0.22, 'sine', 0.3, 0.05); },
  scrape: () => noise(0.05, 1800, 0.08, 0, 2),
  seed: () => { tone(1500 + Math.random() * 400, 1200, 0.05, 'triangle', 0.08); noise(0.04, 2600, 0.05, 0.03, 3); },
  cover: () => noise(0.2, 700, 0.15),
  pop: () => { tone(300, 900, 0.09, 'sine', 0.35); noise(0.08, 900, 0.18, 0.02); tone(1320, 1760, 0.12, 'triangle', 0.08, 0.08); },
  snap: () => { noise(0.05, 3000, 0.45, 0, 2); tone(500, 120, 0.12, 'square', 0.12); },
  chirp: () => { for (let i = 0; i < 3; i++) tone(3200 - i * 300, 2600, 0.06, 'sine', 0.05, i * 0.08); },
  step: () => noise(0.05, 500, 0.05),
  slice: () => { noise(0.06, 2400, 0.12, 0, 3); tone(900, 600, 0.05, 'triangle', 0.05); },
  chop: () => { noise(0.08, 600, 0.25, 0, 1.5); tone(220, 110, 0.1, 'square', 0.08); },
  pour: () => noise(0.18, 1500 + Math.random() * 600, 0.07, 0, 1.2),
  fill: () => { tone(160, 120, 0.12, 'square', 0.08); for (let i = 0; i < 4; i++) tone(500 + i * 90, 700 + i * 90, 0.08, 'sine', 0.07, 0.1 + i * 0.09); },
  coin: () => { tone(1320, 1320, 0.07, 'square', 0.06); tone(1760, 1760, 0.12, 'square', 0.06, 0.07); },
  basket: () => { noise(0.06, 1100, 0.16, 0, 1.5); tone(660, 990, 0.08, 'triangle', 0.1, 0.05); tone(990, 1320, 0.1, 'triangle', 0.08, 0.12); },
  pluck: () => { tone(700, 1100, 0.05, 'triangle', 0.1); noise(0.04, 1800, 0.08, 0.02, 2); },
  squish: () => { noise(0.09, 400, 0.2, 0, 1.2); tone(260, 140, 0.08, 'sine', 0.12); },
  flap: () => { for (let i = 0; i < 4; i++) noise(0.04, 900, 0.14, i * 0.06, 2); },
  plant: () => { noise(0.12, 500, 0.18); tone(600, 900, 0.08, 'triangle', 0.07, 0.08); },
  home: () => { tone(392, 523, 0.25, 'triangle', 0.14); tone(523, 659, 0.3, 'triangle', 0.12, 0.18); },
  week: () => { noise(0.6, 1200, 0.08); tone(659, 784, 0.2, 'triangle', 0.1, 0.25); },
};

// a creak that rises with the pull's tension, while pulling
export function pullCreak(on, tension = 0) {
  if (!ac || muted) { if (creak) { creak.o.stop(); creak = null; } return; }
  if (on && !creak) {
    const o = ac.createOscillator(), g = ac.createGain(), f = ac.createBiquadFilter();
    o.type = 'sawtooth'; f.type = 'bandpass'; f.Q.value = 6; g.gain.value = 0;
    o.connect(f); f.connect(g); g.connect(out); o.start();
    creak = { o, g, f };
  }
  if (creak) {
    const t = ac.currentTime;
    creak.o.frequency.setTargetAtTime(70 + tension * 160, t, 0.05);
    creak.f.frequency.setTargetAtTime(400 + tension * 900, t, 0.05);
    creak.g.gain.setTargetAtTime(on ? 0.03 + tension * 0.07 : 0, t, 0.04);
    if (!on) { const c = creak; creak = null; setTimeout(() => { try { c.o.stop(); } catch { /* stopped */ } }, 200); }
  }
}
