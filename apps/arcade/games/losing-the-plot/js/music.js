// The score: a gentle synthesised tune that changes with the season (its
// tempo, key, scale and chords in SEASON_MUSIC) and with the time of the
// visit: bright and busy in the morning, sparser and lower as the light
// goes. A lookahead scheduler queues notes a little ahead of the clock.
import { SEASON_MUSIC } from './data.js';
import { audioOut } from './audio.js';

const M = { on: true, season: 'spring', light: 1, bus: null, timer: 0, next: 0, step: 0, bar: 0, deg: 2, vol: 0.16 };
const hz = (m) => 440 * Math.pow(2, (m - 69) / 12);

function bus() {
  const o = audioOut(); if (!o) return null;
  if (!M.bus) {
    const g = o.ac.createGain(), f = o.ac.createBiquadFilter();
    f.type = 'lowpass'; f.frequency.value = 2400; g.gain.value = 0;
    f.connect(g); g.connect(o.out);
    M.bus = { g, f };
  }
  return { ...o, ...M.bus };
}
function note(B, m, t, dur, type, vol, attack = 0.01) {
  const o = B.ac.createOscillator(), g = B.ac.createGain();
  o.type = type; o.frequency.value = hz(m);
  g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(vol, t + attack); g.gain.exponentialRampToValueAtTime(0.0008, t + dur);
  o.connect(g); g.connect(B.f); o.start(t); o.stop(t + dur + 0.05);
}
// one eighth note's worth: pad and bass on the bar, a plucked tune between
function tick(B, t) {
  const tune = SEASON_MUSIC[M.season] || SEASON_MUSIC.spring, beat = 60 / tune.bpm, eighth = beat / 2;
  const light = M.light, evening = light < 0.3, root = tune.root - (evening ? 12 : 0);
  const chord = tune.chords[M.bar % tune.chords.length], sc = tune.scale;
  const deg = (i) => sc[((i % sc.length) + sc.length) % sc.length] + 12 * Math.floor(i / sc.length);
  if (M.step === 0) {
    // the pad: the chord's root, third and fifth, swelling slowly
    for (const iv of [0, chord % 2 ? 3 : 4, 7]) note(B, root - 12 + chord + iv, t, beat * 4.2, 'triangle', 0.05, beat);
    note(B, root - 24 + chord, t, beat * 1.8, 'sine', 0.12, 0.02);
  }
  if (M.step === 4 && M.season !== 'winter') note(B, root - 24 + chord + 7, t, beat * 1.4, 'sine', 0.08, 0.02);
  // the tune: busier in the morning and in summer, a few notes at dusk
  const busy = (M.season === 'winter' ? 0.25 : M.season === 'summer' ? 0.55 : 0.45) * (0.45 + 0.55 * light);
  if (M.step % 2 === 0 ? Math.random() < busy + 0.15 : Math.random() < busy * 0.5) {
    M.deg = Math.max(0, Math.min(9, M.deg + [-2, -1, -1, 0, 1, 1, 2][Math.floor(Math.random() * 7)]));
    note(B, root + deg(M.deg), t, eighth * (M.season === 'winter' ? 5 : 2.6), M.season === 'winter' ? 'sine' : 'triangle', 0.07, 0.006);
  }
  M.step = (M.step + 1) % 8;
  if (M.step === 0) M.bar++;
  return eighth;
}
function pump() {
  const B = bus(); if (!B) return;
  const now = B.ac.currentTime;
  if (M.next < now) M.next = now + 0.08;
  while (M.next < now + 0.35) M.next += tick(B, M.next);
}
export function startMusic() {
  if (M.timer) return;
  M.timer = setInterval(pump, 120);
  setMusic(M.on);
}
export function setMusic(on) {
  M.on = on;
  const B = bus(); if (!B) return;
  B.g.gain.setTargetAtTime(on ? M.vol : 0, B.ac.currentTime, 0.6);
}
// season from the week, light from the daylight left in the visit (0-1)
export function musicMood(season, light) {
  if (season !== M.season) { M.bar = 0; M.step = 0; }
  M.season = season; M.light = light;
  const B = bus(); if (B) B.f.frequency.setTargetAtTime(900 + 2200 * light, B.ac.currentTime, 1.5);
}
export const musicState = () => ({ on: M.on, season: M.season, light: M.light, running: !!M.timer });
