// The story player, inlined into every story page by scripts/build.mjs.
// One recording plays from start to end; the picture, the camera, the
// weather on top and the caption all follow audio.currentTime, so pausing,
// seeking and jumping to a scene stay in step without any timers.
//
// Bedtime: the lock screen and headphones control it (Media Session), the
// page can go black and keep playing (Listen only), a sleep timer fades it
// out, and "And then another" plays the next story in the same page, on the
// same <audio>, so it carries on with the screen locked. mount() binds one
// story's page; the next story's page is fetched and swapped in, and mount()
// runs again. What it remembers (where you stopped, the switch, the words)
// stays in localStorage on this device.
//
// Words: the caption and the story text below can be in Telugu, Telugu with
// English letters under it (made at build time), or English.
{
  const $ = (id) => document.getElementById(id);
  const au = $("k-audio");
  const reduce = matchMedia("(prefers-reduced-motion: reduce)").matches;
  const KM = window.kathaluMotion;
  const fmt = (t) => Math.floor(t / 60) + ":" + String(Math.floor(t % 60)).padStart(2, "0");
  const store = {
    get(k) {
      try {
        return JSON.parse(localStorage.getItem("kathalu:" + k) || "null");
      } catch {
        return null;
      }
    },
    set(k, v) {
      try {
        if (v == null) localStorage.removeItem("kathalu:" + k);
        else localStorage.setItem("kathalu:" + k, JSON.stringify(v));
      } catch {
        /* private mode: nothing is remembered */
      }
    },
  };

  // Words: a class on <html> (k-w-te, k-w-both, k-w-en) that the styles
  // follow, so it outlasts a swap to the next story. Telugu unless chosen.
  const WORDS = ["te", "both", "en"];
  let words = WORDS.includes(store.get("words")) ? store.get("words") : "te";
  function setWords(w) {
    words = w;
    for (const x of WORDS) document.documentElement.classList.toggle("k-w-" + x, x === w);
    store.set("words", w === "te" ? null : w);
    for (const b of document.querySelectorAll("[data-words]")) b.setAttribute("aria-pressed", String(b.dataset.words === w));
  }

  /** The story on the page now: { data, start, go, skip, stop, ... }. */
  let M = null;
  // Stories already played in this sitting, so "And then another" stops
  // once it comes round to one again.
  const played = new Set();

  // Sleep timer: a wall-clock deadline, checked on every timeupdate (which
  // keeps coming with the screen locked) and every frame. The last FADE ms
  // turn the volume down; iOS ignores volume, so there it simply stops.
  const SLEEP = [0, 15, 30, 45];
  const FADE = 30000;
  let sleepAt = 0;
  let sleepMin = 0;
  function sleepTick() {
    if (!sleepAt) return;
    const left = sleepAt - Date.now();
    if (left <= 0) {
      au.pause();
      au.volume = 1;
      sleepAt = 0;
      sleepMin = 0;
      if (M) M.cancelNext();
    } else au.volume = Math.max(0, Math.min(1, left / FADE));
    if (M) M.sleepLabel();
  }
  function sleepSet(min) {
    sleepMin = min;
    sleepAt = min ? Date.now() + min * 60000 : 0;
    au.volume = 1;
    if (M) M.sleepLabel();
  }
  au.addEventListener("timeupdate", sleepTick);

  // Listen only: the page goes black and keeps playing. Tap to come back.
  const dark = document.createElement("div");
  dark.className = "k-dark";
  dark.hidden = true;
  dark.innerHTML = `<p>Listening<br><small>Tap to see the pictures</small></p>`;
  document.body.append(dark);
  const tint = document.querySelector('meta[name="theme-color"]');
  const tintWas = tint && tint.content;
  function setDark(on) {
    dark.hidden = !on;
    document.documentElement.classList.toggle("k-is-dark", on);
    if (tint) tint.content = on ? "#000000" : tintWas;
  }
  dark.addEventListener("click", () => setDark(false));
  document.addEventListener("keydown", (e) => {
    if (e.key === "Escape" && !dark.hidden) setDark(false);
  });

  // The lock screen and headphone buttons, set once and passed to the story
  // on the page.
  const ms = "mediaSession" in navigator ? navigator.mediaSession : null;
  function media() {
    if (!ms || !M) return;
    const d = M.data;
    const art = (p) => new URL(`/${d.id}/${p}`, location.href).href;
    try {
      ms.metadata = new MediaMetadata({
        title: d.title + " · " + d.titleEn,
        artist: "Kathalu",
        album: "Telugu tales, told aloud",
        artwork: [
          { src: art("art.jpg"), sizes: "512x512", type: "image/jpeg" },
          { src: art("card.webp"), sizes: "640x360", type: "image/webp" },
        ],
      });
    } catch {
      /* no MediaMetadata */
    }
  }
  function position() {
    if (!ms || !ms.setPositionState || !M || !isFinite(au.duration)) return;
    try {
      ms.setPositionState({ duration: au.duration, position: Math.min(au.currentTime, au.duration), playbackRate: au.playbackRate || 1 });
    } catch {
      /* an older browser */
    }
  }
  if (ms) {
    const act = (name, fn) => {
      try {
        ms.setActionHandler(name, fn);
      } catch {
        /* not supported here */
      }
    };
    act("play", () => M && M.start());
    act("pause", () => au.pause());
    act("previoustrack", () => M && M.skip(-1));
    act("nexttrack", () => M && M.skip(1));
    act("seekbackward", (e) => M && M.go(au.currentTime - ((e && e.seekOffset) || 10)));
    act("seekforward", (e) => M && M.go(Math.min(au.currentTime + ((e && e.seekOffset) || 10), (isFinite(au.duration) ? au.duration : M.data.narration.seconds) - 0.5)));
    act("seekto", (e) => M && e && M.go(e.seekTime));
    act("stop", () => au.pause());
    au.addEventListener("play", () => (ms.playbackState = "playing"));
    au.addEventListener("pause", () => (ms.playbackState = "paused"));
    au.addEventListener("loadedmetadata", position);
    au.addEventListener("seeked", position);
  }

  /** Bind the story on the page now. `first` is the page as loaded, not one swapped in. */
  function mount(first) {
    const ac = new AbortController();
    const on = (el, ev, fn) => el && el.addEventListener(ev, fn, { signal: ac.signal });
    const data = JSON.parse($("k-data").textContent);
    const S = data.scenes;
    const CUES = data.cues;
    const LAT = data.lat || [];
    const BOLTS = data.lightning || [];
    const stage = $("k-stage");
    // What the stage shows: the scenes' pictures, or in a story with `shots`,
    // each shot in turn. Shots share pictures, and each picture is fetched
    // only shortly before its shot.
    const V = data.shots || S;
    const imgs = data.shots ? V.map((v) => stage.querySelector(`[data-pic="${v.img}"]`)) : [...stage.querySelectorAll("img:not(.k-layer)")];
    const pics = [...new Set(imgs)];
    let held = pics[0];
    const ready = (im) => im.complete && im.naturalWidth > 0;
    /** Fetch the pictures of shot i and of the shots starting in the next AHEAD seconds. */
    const AHEAD = 20;
    function fetchShots(i, t) {
      for (let k = i; k < V.length && (k === i || V[k].t < t + AHEAD); k++) {
        const im = imgs[k];
        if (im.dataset.src) {
          im.src = im.dataset.src;
          delete im.dataset.src;
        }
      }
    }
    // A scene's extra pictures: a beat, and depth's back and front.
    const layers = imgs.map((_, k) => ({ beat: stage.querySelector(`[data-beat="${k}"]`), back: stage.querySelector(`[data-back="${k}"]`), front: stage.querySelector(`[data-front="${k}"]`) }));
    const cv = $("k-fx");
    const card = $("k-card");
    const nextLink = $("k-next");
    const te = $("k-te");
    const en = $("k-en");
    const lat = $("k-lat");
    const play = $("k-play");
    const flash = $("k-flash");
    const time = $("k-time");
    const dotsEl = $("k-dots");
    const startBtn = $("k-start");
    const overBtn = $("k-over");
    const stayBtn = $("k-stay");
    const darkBtn = $("k-listen");
    const autoBtn = $("k-auto");
    const sleepBtn = $("k-sleep");
    const nextHref = nextLink && nextLink.getAttribute("href");
    const nextWords = nextLink && nextLink.innerHTML;
    // What "And then another" plays: the first in this story's play order
    // not yet heard in this sitting.
    const up = (data.after || []).find((x) => !played.has(x.id));
    const upHref = up && `/${up.id}/`;
    let DUR = data.narration.seconds;
    let cur = -1;
    let curScene = -1;
    let lastCue = -2;
    let ended = false;
    let want = null;
    let carry = 0;
    let raf = 0;
    let nextTimer = 0;
    let savedAt = -10;
    let sleepText = "";
    const cx = cv.getContext("2d");
    // The weather: drawn every frame, unless motion is reduced.
    const FX = window.kathaluFx(Math.random);
    // Small life in the painting and the light over it (src/life.js).
    const LIFE = window.kathaluLife();
    let cw = 0;
    let ch = 0;
    played.add(data.id);

    dotsEl.innerHTML = S.map((s, i) => `<button type="button" aria-label="Scene ${i + 1}"><i></i></button>`).join("");
    const dots = [...dotsEl.children];
    const sceneAt = (t) => KM.sceneAt(S, t);
    const endOf = (i) => (i < S.length - 1 ? S[i + 1].t : DUR);
    const viewEnd = (i) => (i < V.length - 1 ? V[i + 1].t : DUR);

    function start() {
      cancelNext();
      card.classList.add("hide");
      if (nextLink) nextLink.hidden = true;
      overBtn.hidden = true;
      const p = au.play();
      if (p) p.catch(() => {});
    }
    function go(t) {
      ended = false;
      want = Math.max(0, t);
      if (au.readyState > 0) {
        au.currentTime = want;
        want = null;
      }
      start();
    }
    function toggle() {
      if (au.paused) start();
      else au.pause();
    }
    // Previous goes to the start of this scene, or to the one before if
    // it is already near the start; next goes to the next scene.
    function skip(d) {
      const t = au.currentTime;
      const i = sceneAt(t);
      const j = d < 0 && t - S[i].t > 3 ? i : Math.max(0, Math.min(S.length - 1, i + d));
      go(S[j].t + (j ? 0.05 : 0));
    }

    // Where you stopped, kept on this device, so the story (and the home
    // page) can offer to carry on.
    function save() {
      const t = au.currentTime;
      if (ended || t < 3) return;
      store.set("resume", { id: data.id, title: data.title, titleEn: data.titleEn, t: Math.round(t), at: Date.now() });
    }
    const r = store.get("resume");
    if (first && r && r.id === data.id && Date.now() - r.at < 30 * 864e5 && r.t > 5 && r.t < DUR - 8) {
      carry = r.t;
      startBtn.textContent = `▶ Carry on from ${fmt(carry)}`;
      overBtn.hidden = false;
    }

    // And then another: the next story, played in this page.
    const auto = () => !!store.get("autonext");
    const prefetch = () => upHref && page(upHref);
    function autoLabel() {
      autoBtn.setAttribute("aria-pressed", String(auto()));
    }
    function cancelNext() {
      if (!nextTimer) return;
      clearInterval(nextTimer);
      nextTimer = 0;
      stayBtn.hidden = true;
      if (nextLink) nextLink.innerHTML = nextWords;
    }
    if (!(data.after || []).length) autoBtn.hidden = true;
    autoLabel();
    if (auto()) prefetch();

    function sleepLabel() {
      const text = sleepAt ? `Sleep in ${Math.max(1, Math.ceil((sleepAt - Date.now()) / 60000))} min` : "Sleep: off";
      if (text !== sleepText) sleepBtn.textContent = sleepText = text;
      sleepBtn.setAttribute("aria-pressed", String(!!sleepAt));
    }
    sleepLabel();

    on(au, "loadedmetadata", () => {
      if (isFinite(au.duration)) DUR = au.duration;
      if (want != null) {
        au.currentTime = want;
        want = null;
      }
    });
    if (au.readyState > 0 && isFinite(au.duration)) DUR = au.duration;
    on(startBtn, "click", (e) => {
      e.stopPropagation();
      if (ended) go(0);
      else if (carry) {
        go(carry);
        carry = 0;
      } else start();
    });
    on(overBtn, "click", (e) => {
      e.stopPropagation();
      carry = 0;
      go(0);
    });
    on(stayBtn, "click", (e) => {
      e.stopPropagation();
      cancelNext();
    });
    on(nextLink, "click", (e) => {
      if (e.metaKey || e.ctrlKey || e.shiftKey || e.altKey || e.button) return;
      e.preventDefault();
      e.stopPropagation();
      swapTo(nextTimer && upHref ? upHref : nextHref);
    });
    on(play, "click", toggle);
    on(stage, "click", () => {
      if (card.classList.contains("hide")) toggle();
    });
    dots.forEach((d, i) => on(d, "click", () => go(S[i].t + (i ? 0.05 : 0))));
    on($("k-rows"), "click", (e) => {
      const i = e.target.dataset && e.target.dataset.i;
      if (i == null) return;
      go(S[+i].t + 0.05);
      stage.scrollIntoView({ behavior: reduce ? "auto" : "smooth", block: "center" });
    });
    // A listen is counted once per story, the first time it plays.
    let counted = false;
    on(au, "play", () => {
      if (counted || !window.kathaluListens) return;
      counted = true;
      window.kathaluListens.count(data.id);
    });

    // Share: the phone's own share sheet (WhatsApp shows the story's picture
    // from its link preview), or else copy the link.
    const shareBtn = $("k-share");
    const shareWords = shareBtn && shareBtn.textContent;
    let shareTimer = 0;
    const shared = (words) => {
      shareBtn.textContent = words;
      window.clearTimeout(shareTimer);
      shareTimer = window.setTimeout(() => (shareBtn.textContent = shareWords), 2500);
    };
    on(shareBtn, "click", async () => {
      const url = location.origin + location.pathname;
      const text = `${data.title} (${data.titleEn}): a Telugu story, told aloud`;
      if (navigator.share) {
        try {
          await navigator.share({ title: data.title, text, url });
        } catch {
          /* closed without sharing */
        }
        return;
      }
      try {
        await navigator.clipboard.writeText(url);
        shared("Link copied");
      } catch {
        window.prompt("Copy this link", url);
      }
    });
    on(darkBtn, "click", () => {
      setDark(true);
      if (au.paused && !ended) {
        if (carry) {
          go(carry);
          carry = 0;
        } else start();
      }
    });
    on(autoBtn, "click", () => {
      store.set("autonext", auto() ? null : true);
      autoLabel();
      if (auto()) prefetch();
      else cancelNext();
    });
    on(sleepBtn, "click", () => sleepSet(SLEEP[(SLEEP.indexOf(sleepMin) + 1) % SLEEP.length]));
    on($("k-words"), "click", (e) => {
      const b = e.target.closest && e.target.closest("[data-words]");
      if (b) setWords(b.dataset.words);
    });
    setWords(words);
    on(au, "play", () => {
      play.textContent = "❚❚";
      play.setAttribute("aria-label", "Pause");
    });
    on(au, "pause", () => {
      play.textContent = "▶";
      play.setAttribute("aria-label", "Play");
      save();
    });
    on(au, "timeupdate", () => {
      if (Math.abs(au.currentTime - savedAt) >= 5) {
        savedAt = au.currentTime;
        save();
      }
    });
    on(window, "pagehide", save);
    on(au, "ended", () => {
      ended = true;
      const was = store.get("resume");
      if (was && was.id === data.id) store.set("resume", null);
      card.querySelector("h2").textContent = "శుభం";
      card.querySelector("p").textContent = "The end · " + data.moral;
      startBtn.textContent = "మళ్ళీ వినండి ↺ Again";
      if (nextLink) nextLink.hidden = false;
      card.classList.remove("hide");
      if (!auto() || !up || !nextLink) return;
      // With the screen locked there is nobody to see a countdown, and a
      // phone may not run timers, so the next one starts straight away.
      if (document.hidden) return swapTo(upHref);
      prefetch();
      let n = 6;
      const tick = () => {
        nextLink.textContent = "Next: ";
        const b = document.createElement("span");
        b.lang = "te";
        b.textContent = up.title;
        nextLink.append(b, ` in ${n} ▶`);
      };
      tick();
      stayBtn.hidden = false;
      nextTimer = setInterval(() => {
        n--;
        if (n > 0) return tick();
        cancelNext();
        swapTo(upHref);
      }, 1000);
    });
    on(document, "keydown", (e) => {
      if (e.key === "Enter" && e.target.dataset && e.target.dataset.i != null) {
        go(S[+e.target.dataset.i].t + 0.05);
        return;
      }
      if (e.target.closest && e.target.closest("button, a") || !dark.hidden) return;
      const i = sceneAt(au.currentTime);
      if (e.code === "Space") {
        e.preventDefault();
        toggle();
      } else if (e.key === "ArrowRight") go(S[Math.min(S.length - 1, i + 1)].t + 0.05);
      else if (e.key === "ArrowLeft") go(S[Math.max(0, i - 1)].t + 0.05);
    });

    const sizer = new ResizeObserver(() => {
      const b = cv.getBoundingClientRect();
      const d = Math.min(2, window.devicePixelRatio || 1);
      FX.size(b.width, b.height);
      cw = b.width;
      ch = b.height;
      cv.width = b.width * d;
      cv.height = b.height * d;
      cx.setTransform(d, 0, 0, d, 0, 0);
    });
    sizer.observe(cv);

    let last = performance.now();
    function frame(now) {
      raf = requestAnimationFrame(frame);
      const dt = Math.min(3, (now - last) / 16.67);
      last = now;
      sleepTick();
      sleepLabel();
      // Nothing to draw while the page is black.
      if (!dark.hidden) return;
      const t = au.currentTime;
      // What shows: this scene's picture, fading in over the last one (a
      // crossfade) or over black (a fade through black), each with its
      // camera; the weather fades with the picture. Reduced motion cuts.
      const L = reduce ? { i: KM.sceneAt(V, t), op: 1, prev: -1, fx: 0 } : KM.look(V, t);
      const i = L.i;
      if (i !== cur) {
        cur = i;
        FX.spawn(V[i].fx);
      }
      const sc = sceneAt(t);
      if (sc !== curScene) {
        curScene = sc;
        en.textContent = S[sc].en;
      }
      const show = (el, op, cam) => {
        if (!el) return;
        if (el.style.opacity !== String(op)) el.style.opacity = String(op);
        if (op && cam) el.style.transform = `translate(${cam[1]}%,${cam[2]}%) scale(${cam[0]})`;
      };
      if (data.shots) {
        // Before the first play only the first picture is fetched.
        if (!au.paused || t > 0) fetchShots(i, t);
        // A picture still on its way: the last one stays up until it is here.
        const here = ready(imgs[i]);
        const im = here ? imgs[i] : held;
        const under = here && L.prev >= 0 && imgs[L.prev] !== im && ready(imgs[L.prev]) ? imgs[L.prev] : null;
        // Whichever comes later in the page lies on top, so it does the fading.
        const over = under && im.compareDocumentPosition(under) & 4 /* DOCUMENT_POSITION_FOLLOWING */;
        for (const p of pics) if (p !== im && p !== under) show(p, 0, null);
        show(im, over || (L.prev >= 0 && !under) ? 1 : L.op, here && !reduce ? KM.camAt(V[i], viewEnd(i), t, true) : null);
        if (under) show(under, over ? 1 - L.op : 1, null);
        held = im;
      } else imgs.forEach((im, k) => {
        const op = k === i ? L.op : k === L.prev ? 1 : 0;
        const lay = layers[k];
        const cam = op && !reduce ? KM.camAt(S[k], endOf(k), t) : null;
        // Depth: the back and the front in place of the picture, once both
        // have loaded; the front's camera goes a little further.
        const deep = !reduce && lay.back && lay.front && lay.back.complete && lay.front.complete;
        show(im, deep ? 0 : op, cam);
        show(lay.back, deep ? op : 0, cam);
        show(lay.front, deep ? op : 0, deep && op ? KM.camAt(KM.deeper(S[k]), endOf(k), t) : null);
        // A beat: its picture fades in on its line (with reduced motion, it cuts).
        const b = S[k].beat;
        show(lay.beat, b ? op * (reduce ? Number(b.before ? t < b.t : t >= b.t) : KM.beatOp(S[k], t)) : 0, cam);
      });
      cv.style.opacity = String(L.fx);
      dots.forEach((d, j) => {
        d.firstChild.style.width = Math.min(100, Math.max(0, ((t - S[j].t) / (endOf(j) - S[j].t)) * 100)) + "%";
      });
      let ci = -1;
      for (let q = 0; q < CUES.length; q++) {
        const next = CUES[q + 1] ? CUES[q + 1][0] - 0.15 : Infinity;
        if (t >= CUES[q][0] - 0.15 && t < next) {
          ci = q;
          break;
        }
      }
      if (ci !== lastCue) {
        te.textContent = ci < 0 ? "" : CUES[ci][2];
        if (lat) lat.textContent = ci < 0 ? "" : LAT[ci] || "";
        lastCue = ci;
      }
      const f = reduce ? 0 : KM.flashAt(BOLTS, t);
      if (flash.style.opacity !== String(f)) flash.style.opacity = String(f);
      time.textContent = fmt(t) + " / " + fmt(DUR);
      if (reduce) return;
      // The story's clock, so the weather pauses with the story.
      FX.draw(cx, V[i].fx, t, au.paused ? 0 : dt);
      const s = V[i];
      if (s.areas || s.light) {
        const end = viewEnd(i);
        LIFE.draw(cx, cw, ch, s, ready(imgs[i]) ? imgs[i] : null, KM.camAt(s, end, t, !!data.shots), t, Math.min(1, Math.max(0, (t - s.t) / (end - s.t))), "cover", KM.flashAt);
      }
    }
    raf = requestAnimationFrame(frame);

    return {
      data,
      start,
      go,
      skip,
      cancelNext,
      sleepLabel,
      stop() {
        save();
        cancelNext();
        ac.abort();
        cancelAnimationFrame(raf);
        sizer.disconnect();
      },
    };
  }

  // Swap the next story's page into this one and play it on the same
  // <audio>, which the browser already lets play: a new page could not
  // start by itself, least of all with the screen locked.
  const pages = new Map();
  /** A story page's HTML, fetched once. @returns {Promise<string | null>} */
  function page(href) {
    if (!pages.has(href)) pages.set(href, fetch(href).then((res) => (res.ok ? res.text() : null)).catch(() => null));
    return pages.get(href);
  }
  let swapping = false;
  async function swapTo(href) {
    if (swapping) return;
    swapping = true;
    const html = await page(href);
    const PARTS = ["header.k-top", "main", "footer.k-foot"];
    const doc = html && new DOMParser().parseFromString(html, "text/html");
    const src = doc && doc.getElementById("k-audio") && doc.getElementById("k-audio").getAttribute("src");
    if (!src || PARTS.some((sel) => !doc.querySelector(sel) || !document.querySelector(sel))) {
      location.href = href;
      return;
    }
    const url = new URL(href, location.href).href;
    M.stop();
    history.pushState({ kathalu: true }, "", url);
    for (const sel of PARTS) document.querySelector(sel).replaceWith(document.adoptNode(doc.querySelector(sel)));
    document.title = doc.title;
    const canon = document.querySelector('link[rel="canonical"]');
    if (canon) canon.href = url;
    au.src = new URL(src, url).href;
    M = mount(false);
    if (window.kathaluListens) window.kathaluListens.fill();
    media();
    M.start();
    if (dark.hidden) window.scrollTo({ top: 0 });
    swapping = false;
  }
  addEventListener("popstate", () => location.reload());

  M = mount(true);
  media();
}
