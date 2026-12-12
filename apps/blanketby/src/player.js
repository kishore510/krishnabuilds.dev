// Blanketby's story player, inlined into each story page after core.js and
// music.js. Two ways to play a story:
//   - Read it myself: the parent reads the text aloud and taps Next.
//   - Listen (when the story has narration): the recorded voice reads each
//     scene, the scenes follow it with a pause between them that grows as
//     the story winds down, and the music dips under the voice.
// The camera drifts over the village, the music plays underneath, and at
// the end everything fades to black. Nothing plays next on its own.
// "Screen off" puts a black cover over the page while the sound goes on.
// Only the music and timer choices ("blanketby-prefs") and the story last
// played, with the scene it got to ("blanketby-last"), are kept, in
// localStorage, so the shelf and the cover can offer to carry on.

(function () {
  var Core = BlanketbyCore;
  var PREFS_KEY = "blanketby-prefs";
  var LAST_KEY = "blanketby-last";
  var END_FADE = 12; // seconds

  /** @param {string} id */
  function $(id) {
    return /** @type {HTMLElement} */ (document.getElementById(id));
  }

  /** @type {{ id: string, title: string, refrain: string, scenes: { camera: number[], text: string[], on?: string[], off?: string[], set?: Record<string, string> }[], narration: { file: string, seconds: number }[] | null }} */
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
  var pauseBtn = $("bb-pause");
  var curtain = $("bb-curtain");
  var dark = $("bb-dark");
  var voice = new Audio();
  voice.preload = "auto";
  var music = BlanketbyMusic.create();
  var reduced = matchMedia("(prefers-reduced-motion: reduce)").matches;

  var prefs = Core.readPrefs(safeGet(PREFS_KEY));
  var started = false;
  var index = 0;
  var ended = false;
  var listening = false;
  var paused = false;
  var endAfterScene = false; // the timer ran out while the voice was reading
  /** @type {ReturnType<typeof setTimeout> | null} */ var waitTimer = null;
  /** @type {(() => void) | null} */ var pending = null;
  /** @type {ReturnType<typeof setTimeout> | null} */ var peekTimer = null;
  /** @type {number} */ var timerEnds = 0;
  /** @type {ReturnType<typeof setInterval> | null} */ var timerTick = null;
  /** @type {{ release(): Promise<void> } | null} */ var wakeLock = null;

  /** @param {string} key */
  function safeGet(key) {
    try {
      return localStorage.getItem(key);
    } catch {
      return null;
    }
  }

  /** @param {string} key @param {unknown} value */
  function safeSet(key, value) {
    try {
      localStorage.setItem(key, JSON.stringify(value));
    } catch {
      // Private mode or storage full: it just isn't remembered.
    }
  }

  function savePrefs() {
    safeSet(PREFS_KEY, prefs);
  }

  /** Remembers this story and the scene it got to, for the shelf. @param {boolean} done */
  function saveLast(done) {
    if (started) safeSet(LAST_KEY, { id: story.id, scene: index, listen: listening, done: done });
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
    saveLast(false);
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
    saveLast(true);
    stopTimer();
    clearWait();
    voice.pause();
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

  function again() {
    ended = false;
    endAfterScene = false;
    curtain.classList.remove("bb-closed");
    curtain.hidden = true;
    music = BlanketbyMusic.create();
    music.setOn(prefs.music);
    music.start();
    keepAwake();
    startTimer();
    if (listening) playScene(0, 2);
    else show(0);
  }

  // --- listening ----------------------------------------------------------------
  // One audio element plays each scene's file in turn. wait() runs the next
  // step after a pause, and holds it while the story is paused.

  function clearWait() {
    if (waitTimer) clearTimeout(waitTimer);
    waitTimer = null;
    pending = null;
  }

  /** @param {number} seconds @param {() => void} fn */
  function wait(seconds, fn) {
    clearWait();
    pending = fn;
    if (paused) return;
    waitTimer = setTimeout(function () {
      waitTimer = null;
      pending = null;
      fn();
    }, seconds * 1000);
  }

  /** Shows scene i, then reads it after a moment. @param {number} i @param {number} lead seconds */
  function playScene(i, lead) {
    voice.pause();
    music.setDuck(false);
    show(i);
    wait(lead, speak);
  }

  function speak() {
    if (!story.narration) return;
    voice.muted = false;
    voice.src = story.narration[index].file;
    voice.play().then(function () { music.setDuck(true); }).catch(stopListening);
  }

  function sceneRead() {
    music.setDuck(false);
    if (endAfterScene) {
      goodnight();
      return;
    }
    var gap = Core.sceneGap(index, scenes.length);
    if (index === scenes.length - 1) wait(gap, goodnight);
    else wait(gap, function () { playScene(index + 1, 1.5); });
  }

  /** @param {boolean} value */
  function setPaused(value) {
    paused = value;
    pauseBtn.textContent = paused ? "Play" : "Pause";
    pauseBtn.setAttribute("aria-pressed", String(paused));
    if (paused) {
      if (waitTimer) clearTimeout(waitTimer);
      waitTimer = null;
      voice.pause();
      music.setDuck(false);
    } else if (pending) {
      wait(1, pending);
    } else if (voice.src && !voice.ended) {
      voice.play().then(function () { music.setDuck(true); }).catch(stopListening);
    }
  }

  /** If the voice can't play (offline, a missing file), carry on as a read-aloud story. */
  function stopListening() {
    if (!listening) return;
    listening = false;
    clearWait();
    voice.pause();
    music.setDuck(false);
    showMode();
  }

  function showMode() {
    pauseBtn.hidden = !listening;
    count.hidden = listening;
    $("bb-again").textContent = listening ? "Listen again" : "Read again";
  }

  // --- screen off -----------------------------------------------------------------
  // A black cover over everything, not the phone's own screen lock, which
  // would stop the sound on some phones. A tap shows a faint way back.

  function screenOff() {
    dark.hidden = false;
    dark.classList.remove("bb-peek");
  }

  function screenOn() {
    dark.hidden = true;
    if (peekTimer) clearTimeout(peekTimer);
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
      if (left > 0) return;
      // Never cut the voice off mid-scene: finish the scene, then goodnight.
      if (listening && !voice.paused && !voice.ended) {
        endAfterScene = true;
        stopTimer();
      } else {
        goodnight();
      }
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

  /** @param {boolean} listen @param {number} start the scene to start at */
  function begin(listen, start) {
    started = true;
    $("bb-cover").classList.add("bb-gone");
    setTimeout(function () { $("bb-cover").hidden = true; }, 2000);
    music.setOn(prefs.music);
    music.start();
    keepAwake();
    startTimer();
    listening = listen;
    showMode();
    if (listen && story.narration) {
      // Phones only let a page play sound it started from a tap, so start
      // the voice now, silently, and let it read once the cover has gone.
      voice.src = story.narration[start].file;
      voice.muted = true;
      voice.play().then(function () {
        if (!voice.muted) return; // already reading for real
        voice.pause();
        voice.muted = false;
      }).catch(function () { voice.muted = false; });
      show(start);
      wait(2.5, speak);
      pauseBtn.focus();
    } else {
      show(start);
      next.focus();
    }
  }

  $("bb-begin").addEventListener("click", function () { begin(false, 0); });
  var listenBtn = document.getElementById("bb-listen");
  if (listenBtn) listenBtn.addEventListener("click", function () { begin(true, 0); });

  // Left part way through last time: offer to carry on from that scene, the
  // same way it was played.
  var last = Core.readLast(safeGet(LAST_KEY));
  var resumeFrom = Core.resumeAt(last, story.id, scenes.length);
  var resumeBtn = $("bb-resume");
  if (resumeFrom > 0 && last) {
    var resumeListen = last.listen && !!story.narration;
    resumeBtn.textContent = "Carry on from scene " + (resumeFrom + 1);
    resumeBtn.hidden = false;
    resumeBtn.addEventListener("click", function () { begin(resumeListen, resumeFrom); });
  }

  /** @param {number} i */
  function go(i) {
    if (!listening) {
      show(i);
      return;
    }
    endAfterScene = false;
    if (paused) setPaused(false);
    playScene(i, 0.8);
  }

  prev.addEventListener("click", function () { go(index - 1); });
  next.addEventListener("click", function () {
    if (index === scenes.length - 1) goodnight();
    else go(index + 1);
  });
  pauseBtn.addEventListener("click", function () { setPaused(!paused); });
  voice.addEventListener("ended", sceneRead);
  voice.addEventListener("error", function () {
    if (voice.getAttribute("src")) stopListening();
  });

  $("bb-dim").addEventListener("click", screenOff);
  $("bb-wake").addEventListener("click", function (e) {
    e.stopPropagation();
    screenOn();
  });
  dark.addEventListener("click", function () {
    dark.classList.add("bb-peek");
    if (peekTimer) clearTimeout(peekTimer);
    peekTimer = setTimeout(function () { dark.classList.remove("bb-peek"); }, 5000);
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

  $("bb-again").addEventListener("click", again);

  document.addEventListener("keydown", function (e) {
    if (!dark.hidden) {
      if (e.key === "Escape") screenOn();
      return;
    }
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
