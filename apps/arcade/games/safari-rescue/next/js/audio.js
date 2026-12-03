// A small Web Audio synth for interface sounds. The savanna's ambient sound
// and music arrive in later phases.
let ac = null, out = null, muted = false;

export function initAudio() {
  if (ac) { if (ac.state === 'suspended') ac.resume(); return; }
  const C = window.AudioContext || window.webkitAudioContext;
  if (!C) return;
  ac = new C(); out = ac.createGain(); out.gain.value = muted ? 0 : 0.5; out.connect(ac.destination);
}
export function setMuted(m) { muted = m; if (out) out.gain.value = m ? 0 : 0.5; }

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
  coin: () => { tone(1320, 1320, 0.07, 'square', 0.06); tone(1760, 1760, 0.12, 'square', 0.06, 0.06); },
  undo: () => { tone(700, 300, 0.16, 'triangle', 0.16); },
  no: () => { tone(200, 150, 0.16, 'square', 0.1); },
  splash: () => { noise(0.3, 900, 0.25); tone(600, 1200, 0.12, 'sine', 0.08, 0.05); },
  whinny: () => { // the zebra's bark: a quick yipping bray
    for (let i = 0; i < 4; i++) tone(620 - i * 40, 420 - i * 30, 0.09, 'sawtooth', 0.05, i * 0.1);
  },
  thud: () => { noise(0.25, 180, 0.35); },
};
