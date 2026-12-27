// How the pictures move and change, from the story's clock: the camera on
// each picture, the fades between scenes, and the lightning. Inlined into
// every story page before the player, and read by the video tool
// (tools/lib/video.mjs and tools/lib/overlay.mjs), so the site and the
// YouTube video follow the same numbers. Pure functions, no page needed.
//
// A scene's `cam` is [scale, x%, y%, scale, x%, y%], eased from its start to
// its end. With `move` ([at, scale, x%, y%]) the first move ends at `at` (a
// line's start) and a second one runs from there to the end of the scene.
// Into a scene: a crossfade, or with `cut: "black"`, a fade through black.
// A story's `shots` are read the same way; most of them have `cut: "hard"`,
// a straight cut, as in a film.
// A `beat` ({ img, t, before }) is a second picture of the scene that
// crossfades in at t (or, `before`, shows until t and crossfades out). With
// `depth` ({ back, front }) the people (front) drift a little against the
// scene behind them (back) as the camera moves: their camera goes DEPTH
// further.
window.kathaluMotion = (() => {
  /** Seconds: a crossfade, and a fade out to black and in from it. */
  const FADE = { cross: 0.6, out: 0.5, in: 0.7 };
  /** The lightning flash: its length in seconds and its brightness at even steps. */
  const FLASH = { d: 0.6, at: [0.85, 0.1, 0.6, 0] };
  /** How much further the front layer's camera goes than the back's, and a beat's crossfade in seconds. */
  const DEPTH = 0.15;
  const BEAT = 0.6;
  const clamp01 = (/** @type {number} */ k) => Math.max(0, Math.min(1, k));
  const ease = (/** @type {number} */ k) => (k < 0.5 ? 2 * k * k : 1 - (-2 * k + 2) ** 2 / 2);

  /** The scene showing at time t. @param {{ t: number }[]} S @param {number} t */
  function sceneAt(S, t) {
    let i = 0;
    for (let k = 0; k < S.length; k++) if (t >= S[k].t) i = k;
    return i;
  }

  /**
   * Where a scene's camera is at time t: [scale, x%, y%], the shift clamped
   * so no edge of the picture shows. `end` is when the scene ends. With
   * `glide` (a story's shots) it is already moving at the cut and still
   * moving at the next, instead of starting and stopping in every shot.
   * @param {{ t: number, cam: number[], move?: number[] }} s @param {number} end @param {number} t @param {boolean} [glide]
   */
  function camAt(s, end, t, glide) {
    const c = s.cam;
    const m = s.move;
    let a = [c[0], c[1], c[2]];
    let b = [c[3], c[4], c[5]];
    let k = (t - s.t) / ((m ? m[0] : end) - s.t);
    if (m && t >= m[0]) {
      a = b;
      b = [m[1], m[2], m[3]];
      k = (t - m[0]) / (end - m[0]);
    }
    const p = clamp01(k);
    const e = glide ? 0.6 * p + 0.4 * p * p * (3 - 2 * p) : ease(p);
    const sc = a[0] + (b[0] - a[0]) * e;
    const lim = (sc - 1) * 50;
    const cl = (/** @type {number} */ v) => Math.max(-lim, Math.min(lim, v));
    return [sc, cl(a[1] + (b[1] - a[1]) * e), cl(a[2] + (b[2] - a[2]) * e)];
  }

  /**
   * The front layer's camera: the scene's, gone DEPTH further, so the
   * people drift against what is behind them.
   * @param {{ t: number, cam: number[], move?: number[] }} s
   */
  function deeper(s) {
    const z = (/** @type {number} */ v) => 1 + (v - 1) * (1 + DEPTH);
    const c = s.cam;
    const m = s.move;
    return { t: s.t, cam: [z(c[0]), c[1] * (1 + DEPTH), c[2] * (1 + DEPTH), z(c[3]), c[4] * (1 + DEPTH), c[5] * (1 + DEPTH)], ...(m ? { move: [m[0], z(m[1]), m[2] * (1 + DEPTH), m[3] * (1 + DEPTH)] } : {}) };
  }

  /** How much of a scene's beat picture shows at time t, 0 to 1. @param {{ beat?: { t: number, before?: boolean } }} s @param {number} t */
  function beatOp(s, t) {
    if (!s.beat) return 0;
    const p = clamp01((t - s.beat.t) / BEAT);
    return s.beat.before ? 1 - p : p;
  }

  /** How long the fade to black before scene i takes: FADE.out, less in a short scene. @param {{ t: number }[]} S @param {number} i */
  const outFor = (S, i) => Math.min(FADE.out, (S[i].t - S[i - 1].t) / 3);

  /**
   * What shows at time t: scene `i` at opacity `op` over black, or over
   * scene `prev` (-1 for none) while it crossfades in; and the weather's
   * opacity, `fx`, which follows the picture in and out.
   * @param {{ t: number, cut?: string }[]} S @param {number} t
   */
  function look(S, t) {
    const i = sceneAt(S, t);
    const n = S[i + 1];
    if (n && n.cut === "black") {
      const o = outFor(S, i + 1);
      if (t > n.t - o) {
        const v = clamp01((n.t - t) / o);
        return { i, op: v, prev: -1, fx: v };
      }
    }
    const s = S[i];
    if (i > 0 && s.cut !== "hard") {
      const d = s.cut === "black" ? FADE.in : FADE.cross;
      if (t < s.t + d) {
        const p = clamp01((t - s.t) / d);
        return { i, op: p, prev: s.cut === "black" ? -1 : i - 1, fx: p };
      }
    }
    return { i, op: 1, prev: -1, fx: 1 };
  }

  /** The lightning's brightness at time t (0 to 1), from the story's flash times. @param {number[]} bolts @param {number} t */
  function flashAt(bolts, t) {
    for (const b of bolts) {
      const k = (t - b) / FLASH.d;
      if (k < 0 || k >= 1) continue;
      const f = k * (FLASH.at.length - 1);
      const j = Math.floor(f);
      return FLASH.at[j] + (FLASH.at[j + 1] - FLASH.at[j]) * (f - j);
    }
    return 0;
  }

  return { FADE, FLASH, DEPTH, BEAT, ease, sceneAt, camAt, deeper, beatOp, outFor, look, flashAt };
})();
