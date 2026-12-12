// Blanketby's story player, inlined into each story page after core.js and
// music.js. The parent reads the text aloud (narration comes in phase 2)
// and steps through the scenes; the camera drifts over the village, the
// music plays underneath, and at the end everything fades to black. Nothing
// plays next on its own. Only the music and timer choices are kept, in
// localStorage ("blanketby-prefs").

(function () {
  var Core = BlanketbyCore;
  var PREFS_KEY = "blanketby-prefs";
  var END_FADE = 12; // seconds

  /** @param {string} id */
  function $(id) {
    return /** @type {HTMLElement} */ (document.getElementById(id));
  }

  /** @type {{ title: string, refrain: string, scenes: { camera: number[], text: string[], on?: string[], off?: string[], set?: Record<string, string> }[] }} */
  var story = JSON.parse($("bb-data").textContent || "{}");
  var scenes = story.scenes;
  var stage = $("bb-stage");
  var camera = /** @type {SVGGElement} */ (/** @type {unknown} */ ($("bb-camera")));
  var lines = $("bb-lines");
  var count = $("bb-count");
  var prev = /** @type {HTMLButtonElement} */ ($("bb-prev"));
  var next = /** @type {HTMLButtonElement} */ ($("bb-next"));
  var musicBtn = $("bb-music");
  var timerBtn = $("bb-timer");
  var curtain = $("bb-curtain");
  var music = BlanketbyMusic.create();
  var reduced = matchMedia("(prefers-reduced-motion: reduce)").matches;

  var prefs = Core.readPrefs(safeGet());
  var index = 0;
  var ended = false;
  /** @type {number} */ var timerEnds = 0;
  /** @type {ReturnType<typeof setInterval> | null} */ var timerTick = null;
  /** @type {{ release(): Promise<void> } | null} */ var wakeLock = null;

  function safeGet() {
    try {
      return localStorage.getItem(PREFS_KEY);
    } catch {
      return null;
    }
  }

  function savePrefs() {
    try {
      localStorage.setItem(PREFS_KEY, JSON.stringify(prefs));
    } catch {
      // Private mode or storage full: the choice just isn't remembered.
    }
  }

  // --- scenes -----------------------------------------------------------------

  /** @param {string} line */
  function lineClass(line) {
    if (line === story.refrain) return "bb-refrain";
    if (/^Goodnight, /.test(line) && index === scenes.length - 1) return "bb-goodnight";
    return "";
  }

  /** @param {number} i */
  function show(i) {
    index = Math.min(Math.max(i, 0), scenes.length - 1);
    var scene = scenes[index];
    var state = Core.sceneState(scenes, index);

    // Flags are classes on the stage; settings are data- attributes.
    stage.setAttribute("class", ["bb-stage"].concat(state.flags).join(" "));
    Object.keys(state.set).forEach(function (key) {
      stage.setAttribute("data-" + key, state.set[key]);
    });
    camera.style.transform = Core.cameraTransform(scene.camera);

    lines.replaceChildren();
    scene.text.forEach(function (line, n) {
      var p = document.createElement("p");
      p.textContent = line;
      var cls = lineClass(line);
      if (cls) p.className = cls;
      p.style.animationDelay = (reduced ? 0 : 0.5 + n * 0.5) + "s";
      lines.appendChild(p);
    });
    lines.scrollTop = 0;

    count.textContent = index + 1 + " of " + scenes.length;
    prev.disabled = index === 0;
    next.textContent = index === scenes.length - 1 ? "Goodnight" : "Next";
    music.setPace(index / Math.max(scenes.length - 1, 1));
  }

  // --- slowing down -----------------------------------------------------------
  // Every looping animation in the picture runs slower as the story goes on,
  // and anything inside [data-stop-on="<flag>"] eases to a stop once that
  // flag is on (the windmill, the rocking chair).

  function easeAnimations() {
    if (!stage.getAnimations) return;
    var slow = Core.slowness(index, scenes.length);
    stage.getAnimations({ subtree: true }).forEach(function (anim) {
      var effect = /** @type {KeyframeEffect} */ (anim.effect);
      var target = effect && /** @type {Element | null} */ (effect.target);
      var holder = target && target.closest("[data-stop-on]");
      var stop = holder && stage.classList.contains(holder.getAttribute("data-stop-on") || "");
      var want = stop ? 0 : 1 / slow;
      var rate = anim.playbackRate;
      var step = rate + (want - rate) * 0.06;
      if (Math.abs(step - want) < 0.01) step = want;
      if (step !== rate) anim.playbackRate = step;
    });
  }

  // --- the end ----------------------------------------------------------------

  function goodnight() {
    if (ended) return;
    ended = true;
    stopTimer();
    curtain.hidden = false;
    // Let the browser paint it clear first, so the fade runs.
    requestAnimationFrame(function () {
      requestAnimationFrame(function () {
        curtain.classList.add("bb-closed");
      });
    });
    music.fadeOut(END_FADE);
    if (wakeLock) wakeLock.release().catch(function () {});
    wakeLock = null;
  }

  function readAgain() {
    ended = false;
    curtain.classList.remove("bb-closed");
    curtain.hidden = true;
    music = BlanketbyMusic.create();
    music.setOn(prefs.music);
    music.start();
    keepAwake();
    startTimer();
    show(0);
  }

  // --- sleep timer --------------------------------------------------------------

  function stopTimer() {
    if (timerTick) clearInterval(timerTick);
    timerTick = null;
    timerEnds = 0;
    timerBtn.textContent = Core.timerLabel(0);
  }

  function startTimer() {
    stopTimer();
    if (!prefs.timer) return;
    timerEnds = Date.now() + prefs.timer * 60000;
    var tick = function () {
      var left = timerEnds - Date.now();
      timerBtn.textContent = Core.timerLabel(left);
      if (left <= 0) goodnight();
    };
    tick();
    timerTick = setInterval(tick, 5000);
  }

  // --- music --------------------------------------------------------------------

  function showMusic() {
    musicBtn.textContent = prefs.music ? "Music on" : "Music off";
    musicBtn.setAttribute("aria-pressed", String(prefs.music));
  }

  // Keeps the screen on while the parent reads, where the browser allows it.
  function keepAwake() {
    var nav = /** @type {Navigator & { wakeLock?: { request(type: "screen"): Promise<{ release(): Promise<void> }> } }} */ (window.navigator);
    if (!nav.wakeLock) return;
    nav.wakeLock.request("screen").then(function (lock) { wakeLock = lock; }).catch(function () {});
  }

  // --- wiring -------------------------------------------------------------------

  $("bb-begin").addEventListener("click", function () {
    $("bb-cover").classList.add("bb-gone");
    setTimeout(function () { $("bb-cover").hidden = true; }, 2000);
    music.setOn(prefs.music);
    music.start();
    keepAwake();
    startTimer();
    next.focus();
  });

  prev.addEventListener("click", function () { show(index - 1); });
  next.addEventListener("click", function () {
    if (index === scenes.length - 1) goodnight();
    else show(index + 1);
  });

  musicBtn.addEventListener("click", function () {
    prefs.music = !prefs.music;
    savePrefs();
    showMusic();
    music.setOn(prefs.music);
  });

  timerBtn.addEventListener("click", function () {
    prefs.timer = Core.nextTimer(prefs.timer);
    savePrefs();
    if (prefs.timer) startTimer();
    else stopTimer();
    // Show the choice itself briefly, then the time left.
    timerBtn.textContent = prefs.timer ? "Sleep in " + prefs.timer + " min" : "Timer off";
  });

  $("bb-again").addEventListener("click", readAgain);

  document.addEventListener("keydown", function (e) {
    if (ended || !$("bb-cover").hidden) return;
    if (e.key === "ArrowRight") next.click();
    if (e.key === "ArrowLeft" && !prev.disabled) prev.click();
  });

  document.addEventListener("visibilitychange", function () {
    if (document.visibilityState === "visible" && !ended && $("bb-cover").hidden) keepAwake();
  });

  showMusic();
  timerBtn.textContent = prefs.timer ? "Sleep in " + prefs.timer + " min" : "Timer off";
  show(0);
  setInterval(easeAnimations, 250);
})();
