// Blanketby's ambient music, made live with the Web Audio API: no music
// files, so no licences. Three layers under one master volume:
//   - a soft pad: slow chords (F, D minor, B flat, F) that swell and fade
//   - a lullaby: our own little tune on a gentle bell, which plays less and
//     less often as the story winds down, and not at all near the end
//   - the Hush: soft brown noise, like a slow river, rising and falling
// setPace(0..1) follows the story: higher is later, so everything gets
// slower, quieter and darker. setDuck(true) lowers it while the narrator
// speaks, and it rises softly again in the pauses. Inlined into story pages as a classic script.

// eslint-disable-next-line @typescript-eslint/no-unused-vars
var BlanketbyMusic = (function () {
  /** @param {number} semitones above A4 (440 Hz) */
  function hz(semitones) {
    return 440 * Math.pow(2, semitones / 12);
  }

  // Notes as semitones from A4.
  var N = { Bb2: -23, C3: -21, D3: -19, F3: -16, A3: -12, Bb3: -11, C4: -9, D4: -7, F4: -4, G4: -2, A4: 0, C5: 3 };
  var CHORDS = [
    [N.F3, N.A3, N.C4],
    [N.D3, N.F3, N.A3],
    [N.Bb2, N.D3, N.F3],
    [N.F3, N.A3, N.C4],
  ];
  // Two four-bar phrases of [note, beats]; four beats to a bar.
  var TUNE = [
    [[N.A4, 1], [N.C5, 1], [N.A4, 1], [N.G4, 1]],
    [[N.F4, 2], [N.D4, 2]],
    [[N.D4, 1], [N.F4, 1], [N.G4, 1], [N.A4, 1]],
    [[N.G4, 2], [N.F4, 2]],
    [[N.C5, 1.5], [N.A4, 0.5], [N.G4, 2]],
    [[N.A4, 1], [N.F4, 1], [N.D4, 2]],
    [[N.F4, 2], [N.G4, 2]],
    [[N.F4, 4]],
  ];

  function create() {
    /** @type {AudioContext | null} */
    var ctx = null;
    /** @type {GainNode} */ var master;
    /** @type {BiquadFilterNode} */ var tone;
    /** @type {GainNode} */ var river;
    var pace = 0;
    var on = true;
    var duck = false;
    var bar = 0;
    var nextBar = 0;
    /** @type {ReturnType<typeof setInterval> | null} */
    var timer = null;

    function level() {
      return on ? (0.5 - 0.22 * pace) * (duck ? 0.45 : 1) : 0;
    }

    function barSeconds() {
      return 7 + 4 * pace;
    }

    /** @param {number} note @param {number} at @param {number} length */
    function padNote(note, at, length) {
      if (!ctx) return;
      var g = ctx.createGain();
      g.gain.setValueAtTime(0, at);
      g.gain.linearRampToValueAtTime(0.045, at + length * 0.4);
      g.gain.linearRampToValueAtTime(0, at + length * 1.1);
      g.connect(tone);
      [-4, 4].forEach(function (cents) {
        if (!ctx) return;
        var o = ctx.createOscillator();
        o.type = "triangle";
        o.frequency.value = hz(note);
        o.detune.value = cents;
        o.connect(g);
        o.start(at);
        o.stop(at + length * 1.15);
      });
    }

    /** @param {number} note @param {number} at */
    function bell(note, at) {
      if (!ctx) return;
      var g = ctx.createGain();
      g.gain.setValueAtTime(0, at);
      g.gain.linearRampToValueAtTime(0.05, at + 0.06);
      g.gain.exponentialRampToValueAtTime(0.0005, at + 3);
      g.connect(tone);
      var o = ctx.createOscillator();
      o.type = "sine";
      o.frequency.value = hz(note);
      o.connect(g);
      o.start(at);
      o.stop(at + 3.1);
    }

    /** The tune plays every phrase at first, every other one mid-story, then rests. */
    function tuneThisPhrase() {
      var phrase = Math.floor(bar / TUNE.length);
      if (pace < 0.4) return true;
      if (pace < 0.75) return phrase % 2 === 0;
      return false;
    }

    function schedule() {
      if (!ctx) return;
      while (nextBar < ctx.currentTime + 2) {
        var len = barSeconds();
        CHORDS[bar % CHORDS.length].forEach(function (n) { padNote(n, nextBar, len); });
        if (tuneThisPhrase()) {
          var beat = len / 4;
          var t = nextBar;
          TUNE[bar % TUNE.length].forEach(function (step) {
            bell(step[0], t);
            t += step[1] * beat;
          });
        }
        nextBar += len;
        bar++;
      }
    }

    /** A loop of brown noise: the river. */
    function startRiver() {
      if (!ctx) return;
      var buffer = ctx.createBuffer(1, ctx.sampleRate * 4, ctx.sampleRate);
      var data = buffer.getChannelData(0);
      var last = 0;
      for (var i = 0; i < data.length; i++) {
        last = (last + 0.02 * (Math.random() * 2 - 1)) / 1.02;
        data[i] = last * 3;
      }
      var src = ctx.createBufferSource();
      src.buffer = buffer;
      src.loop = true;
      var lp = ctx.createBiquadFilter();
      lp.type = "lowpass";
      lp.frequency.value = 420;
      river = ctx.createGain();
      river.gain.value = 0.05;
      // The river swells and settles, about once every 14 seconds.
      var lfo = ctx.createOscillator();
      lfo.frequency.value = 0.07;
      var depth = ctx.createGain();
      depth.gain.value = 0.02;
      lfo.connect(depth).connect(river.gain);
      src.connect(lp).connect(river).connect(master);
      src.start();
      lfo.start();
    }

    /** Starts the music; call it from a tap, as browsers require. */
    function start() {
      if (ctx) return;
      ctx = new AudioContext();
      master = ctx.createGain();
      master.gain.value = 0;
      tone = ctx.createBiquadFilter();
      tone.type = "lowpass";
      tone.frequency.value = 1800;
      // A soft echo, so notes hang in the air.
      var echo = ctx.createDelay(1);
      echo.delayTime.value = 0.45;
      var feedback = ctx.createGain();
      feedback.gain.value = 0.35;
      var wet = ctx.createGain();
      wet.gain.value = 0.35;
      tone.connect(master);
      tone.connect(echo);
      echo.connect(feedback).connect(echo);
      echo.connect(wet).connect(master);
      master.connect(ctx.destination);
      startRiver();
      nextBar = ctx.currentTime + 0.2;
      schedule();
      timer = setInterval(schedule, 500);
      master.gain.linearRampToValueAtTime(level(), ctx.currentTime + 6);
    }

    /** Glides the volume to where it should be. @param {number} seconds */
    function glide(seconds) {
      if (!ctx) return;
      var now = ctx.currentTime;
      master.gain.cancelScheduledValues(now);
      master.gain.setValueAtTime(master.gain.value, now);
      master.gain.linearRampToValueAtTime(level(), now + seconds);
    }

    /** @param {number} p 0 at the story's start, 1 at its end */
    function setPace(p) {
      pace = Math.min(Math.max(p, 0), 1);
      if (!ctx) return;
      glide(8);
      tone.frequency.setTargetAtTime(1800 - 1000 * pace, ctx.currentTime, 4);
    }

    /** Quieter under the narrator's voice. @param {boolean} value */
    function setDuck(value) {
      if (duck === value) return;
      duck = value;
      glide(value ? 1.2 : 4);
    }

    /** @param {boolean} value */
    function setOn(value) {
      on = value;
      setPace(pace);
      if (ctx && on) ctx.resume();
    }

    /** Fades everything out, then stops. @param {number} seconds */
    function fadeOut(seconds) {
      if (!ctx) return;
      var c = ctx;
      var now = c.currentTime;
      master.gain.cancelScheduledValues(now);
      master.gain.setValueAtTime(master.gain.value, now);
      master.gain.linearRampToValueAtTime(0, now + seconds);
      setTimeout(function () {
        if (timer) clearInterval(timer);
        timer = null;
        c.close();
        if (ctx === c) ctx = null;
      }, seconds * 1000 + 200);
    }

    return { start: start, setPace: setPace, setDuck: setDuck, setOn: setOn, fadeOut: fadeOut };
  }

  return { create: create, hz: hz, CHORDS: CHORDS, TUNE: TUNE };
})();
