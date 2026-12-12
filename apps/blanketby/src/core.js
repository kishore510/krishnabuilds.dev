// Blanketby's pure player logic, inlined into every story page before
// player.js. No DOM here, so test/core.test.js can run it directly.

// eslint-disable-next-line @typescript-eslint/no-unused-vars
var BlanketbyCore = (function () {
  /**
   * @typedef {{ camera: number[], text: string[], on?: string[], off?: string[], set?: Record<string, string> }} Scene
   * @typedef {{ flags: string[], set: Record<string, string> }} SceneState
   */

  /**
   * The world's state at scene i: every scene's flags and settings up to and
   * including i, so going back a scene undoes the later ones.
   * @param {Scene[]} scenes
   * @param {number} i
   * @returns {SceneState}
   */
  function sceneState(scenes, i) {
    /** @type {Set<string>} */
    var flags = new Set();
    /** @type {Record<string, string>} */
    var set = {};
    for (var k = 0; k <= i && k < scenes.length; k++) {
      var s = scenes[k];
      (s.on || []).forEach(function (f) { flags.add(f); });
      (s.off || []).forEach(function (f) { flags.delete(f); });
      Object.assign(set, s.set || {});
    }
    return { flags: Array.from(flags).sort(), set: set };
  }

  /**
   * How much slower everything loops at scene i of n: 1 at the start, 2.5 at
   * the end, so each story winds down as it goes.
   * @param {number} i
   * @param {number} n
   */
  function slowness(i, n) {
    if (n <= 1) return 1;
    return 1 + 1.5 * (Math.min(Math.max(i, 0), n - 1) / (n - 1));
  }

  /**
   * The CSS transform that points the camera at a spot in the world.
   * @param {number[]} camera [cx, cy, zoom] in world units
   */
  function cameraTransform(camera) {
    return "scale(" + camera[2] + ") translate(" + -camera[0] + "px, " + -camera[1] + "px)";
  }

  /**
   * Seconds of quiet after scene i of n is read, before the next one: the
   * pauses grow as the story winds down, and the last is the longest.
   * @param {number} i
   * @param {number} n
   */
  function sceneGap(i, n) {
    if (i >= n - 1) return 6;
    return Math.round((2.5 + 3 * (i / Math.max(n - 1, 1))) * 10) / 10;
  }

  /** The sleep timer's choices, in minutes; 0 is off. */
  var TIMERS = [0, 10, 20, 30];

  /** @param {number} minutes the timer now set */
  function nextTimer(minutes) {
    var i = TIMERS.indexOf(minutes);
    return TIMERS[(i + 1) % TIMERS.length];
  }

  /**
   * The timer button's label: what is left, rounded up to whole minutes.
   * @param {number} msLeft milliseconds left, or 0 when no timer is set
   */
  function timerLabel(msLeft) {
    if (!(msLeft > 0)) return "Timer off";
    return Math.ceil(msLeft / 60000) + " min left";
  }

  /**
   * Saved preferences, with anything missing or broken put back to defaults.
   * @param {string | null} raw what localStorage holds
   * @returns {{ music: boolean, timer: number }}
   */
  function readPrefs(raw) {
    var prefs = { music: true, timer: 0 };
    try {
      var saved = JSON.parse(raw || "{}");
      if (typeof saved.music === "boolean") prefs.music = saved.music;
      if (TIMERS.indexOf(saved.timer) >= 0) prefs.timer = saved.timer;
    } catch {
      // Unreadable: keep the defaults.
    }
    return prefs;
  }

  /**
   * The story the parent last played, from localStorage ("blanketby-last"):
   * which story, the scene they got to, whether they were listening and
   * whether it reached goodnight. Null when nothing usable is saved.
   * @param {string | null} raw
   * @returns {{ id: string, scene: number, listen: boolean, done: boolean } | null}
   */
  function readLast(raw) {
    try {
      var saved = JSON.parse(raw || "null");
      if (!saved || typeof saved.id !== "string" || !/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(saved.id)) return null;
      var scene = Number.isInteger(saved.scene) && saved.scene >= 0 ? saved.scene : 0;
      return { id: saved.id, scene: scene, listen: saved.listen === true, done: saved.done === true };
    } catch {
      return null;
    }
  }

  /**
   * The scene to carry on from in story `id` of n scenes, or 0 to start at
   * the beginning: only a story left part way through is picked up again.
   * @param {{ id: string, scene: number, done: boolean } | null} last
   * @param {string} id
   * @param {number} n
   */
  function resumeAt(last, id, n) {
    if (!last || last.id !== id || last.done) return 0;
    return last.scene > 0 && last.scene < n ? last.scene : 0;
  }

  return { readLast: readLast, resumeAt: resumeAt, sceneState: sceneState, slowness: slowness, sceneGap: sceneGap, cameraTransform: cameraTransform, nextTimer: nextTimer, timerLabel: timerLabel, readPrefs: readPrefs, TIMERS: TIMERS };
})();
