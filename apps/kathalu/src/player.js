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

  // The weather and life drawn over each picture, on the current story's canvas.
  let cx = null;
  let W = 0;
  let H = 0;
  let P = [];
  const rnd = (a, b) => a + Math.random() * (b - a);
  const PETAL = ["#f39c12", "#e8590c", "#ffd43b", "#d6336c", "#fff"];
  const COUNT = { heat: 24, lamp: 18, dust: 40, sun: 18, clouds: 0, rain: 220, sparkle: 40, petals: 60, fireflies: 34 };

  function mk(fx, init) {
    switch (fx) {
      case "rain":
        return { x: rnd(-0.2 * W, W), y: init ? rnd(-H, H) : rnd(-H * 0.3, 0), v: rnd(14, 22), l: rnd(12, 26) };
      case "petals":
        return { x: rnd(0, W), y: init ? rnd(-H, H) : -20, v: rnd(0.5, 1.3), s: rnd(4, 8), a: rnd(0, 6.3), w: rnd(0.01, 0.04), c: PETAL[Math.floor(Math.random() * PETAL.length)] };
      case "dust":
        return { x: rnd(W * 0.2, W), y: rnd(H * 0.55, H), r: rnd(6, 26), vx: rnd(-1.2, -0.3), vy: rnd(-0.4, -0.05), o: rnd(0.08, 0.22), life: rnd(0, 1) };
      case "sparkle":
        return { x: rnd(0, W * 0.75), y: rnd(H * 0.5, H * 0.95), p: rnd(0, 6.3), s: rnd(0.03, 0.08), r: rnd(1.5, 3.5) };
      case "fireflies":
        return { x: rnd(0, W), y: rnd(H * 0.1, H * 0.9), p: rnd(0, 6.3), s: rnd(0.02, 0.05), a: rnd(0, 6.3), v: rnd(0.15, 0.4), r: rnd(1.5, 3) };
      case "lamp":
        return { x: W * rnd(0.78, 0.84), y: H * rnd(0.62, 0.72), vy: rnd(-0.5, -0.2), vx: rnd(-0.15, 0.15), o: 1, r: rnd(1, 2.2) };
      default:
        return { x: rnd(0, W), y: rnd(H * 0.3, H), vy: rnd(-0.25, -0.08), o: rnd(0.05, 0.16), r: rnd(1, 2.5) };
    }
  }
  function spawn(fx) {
    P = [];
    for (let i = 0; i < (COUNT[fx] || 0); i++) P.push(mk(fx, true));
  }
  function egret(t) {
    const k = (t % 14) / 14;
    const x = -60 + k * (W + 120);
    const y = H * (0.25 - 0.1 * Math.sin(k * 3.1));
    const f = Math.sin(t * 7) * 0.6;
    cx.save();
    cx.translate(x, y);
    cx.scale(W / 900, W / 900);
    cx.strokeStyle = "#21160f";
    cx.fillStyle = "#fff";
    cx.lineWidth = 2;
    cx.beginPath();
    cx.ellipse(0, 0, 16, 6, 0, 0, 6.3);
    cx.fill();
    cx.stroke();
    cx.beginPath();
    cx.moveTo(-4, 0);
    cx.quadraticCurveTo(-10, -20 * f - 4, -26, -26 * f);
    cx.quadraticCurveTo(-6, -6, 8, 0);
    cx.fill();
    cx.stroke();
    cx.beginPath();
    cx.moveTo(14, -2);
    cx.lineTo(24, -8);
    cx.stroke();
    cx.fillStyle = "#f3b52f";
    cx.beginPath();
    cx.moveTo(24, -8);
    cx.lineTo(34, -7);
    cx.lineTo(24, -6);
    cx.fill();
    cx.restore();
  }
  function kite(t) {
    const x = W * (0.55 + 0.05 * Math.sin(t * 0.7));
    const y = H * (0.16 + 0.03 * Math.sin(t * 1.3));
    cx.save();
    cx.translate(x, y);
    cx.rotate(Math.sin(t * 1.1) * 0.2);
    cx.scale(W / 900, W / 900);
    cx.fillStyle = "#d6336c";
    cx.strokeStyle = "#21160f";
    cx.lineWidth = 2;
    cx.beginPath();
    cx.moveTo(0, -22);
    cx.lineTo(16, 0);
    cx.lineTo(0, 22);
    cx.lineTo(-16, 0);
    cx.closePath();
    cx.fill();
    cx.stroke();
    cx.fillStyle = "#f3b52f";
    cx.beginPath();
    cx.moveTo(0, -22);
    cx.lineTo(16, 0);
    cx.lineTo(0, 0);
    cx.closePath();
    cx.fill();
    cx.beginPath();
    cx.moveTo(0, 22);
    for (let i = 1; i < 6; i++) cx.lineTo(Math.sin(t * 4 + i) * 6, 22 + i * 9);
    cx.stroke();
    cx.strokeStyle = "rgba(33,22,15,.5)";
    cx.lineWidth = 1;
    cx.beginPath();
    cx.moveTo(0, 0);
    cx.lineTo(-400, 800);
    cx.stroke();
    cx.restore();
  }
  function glow(x, y, r, rgb, a) {
    const g = cx.createRadialGradient(x, y, 0, x, y, r);
    g.addColorStop(0, `rgba(${rgb},${a})`);
    g.addColorStop(1, `rgba(${rgb},0)`);
    cx.fillStyle = g;
    cx.fillRect(0, 0, W, H);
  }
  function draw(fx, t, dt) {
    cx.clearRect(0, 0, W, H);
    if (reduce) return;
    if (fx === "rain") {
      cx.strokeStyle = "rgba(200,215,255,.55)";
      cx.lineWidth = 1.2;
      cx.beginPath();
      for (const p of P) {
        p.y += p.v * dt;
        p.x += p.v * 0.25 * dt;
        if (p.y > H) Object.assign(p, mk("rain"));
        cx.moveTo(p.x, p.y);
        cx.lineTo(p.x - p.l * 0.25, p.y - p.l);
      }
      cx.stroke();
      cx.fillStyle = "rgba(10,10,40,.18)";
      cx.fillRect(0, 0, W, H);
    } else if (fx === "petals") {
      for (const p of P) {
        p.y += p.v * dt;
        p.a += p.w * dt;
        p.x += Math.sin(p.a) * 0.6 * dt;
        if (p.y > H + 20) Object.assign(p, mk("petals"));
        cx.save();
        cx.translate(p.x, p.y);
        cx.rotate(p.a);
        cx.fillStyle = p.c;
        cx.beginPath();
        cx.ellipse(0, 0, p.s, p.s * 0.5, 0, 0, 6.3);
        cx.fill();
        cx.restore();
      }
      kite(t);
    } else if (fx === "dust") {
      for (const p of P) {
        p.x += p.vx * dt;
        p.y += p.vy * dt;
        p.life += 0.004 * dt;
        p.r += 0.05 * dt;
        if (p.life > 1 || p.x < -40) Object.assign(p, mk("dust"), { life: 0, r: rnd(4, 12) });
        cx.fillStyle = `rgba(214,180,130,${p.o * (1 - p.life)})`;
        cx.beginPath();
        cx.arc(p.x, p.y, p.r, 0, 6.3);
        cx.fill();
      }
    } else if (fx === "sparkle") {
      for (const p of P) {
        p.p += p.s * dt;
        const a = Math.max(0, Math.sin(p.p));
        const r = p.r * a;
        cx.fillStyle = `rgba(255,255,240,${a * 0.9})`;
        cx.beginPath();
        cx.moveTo(p.x, p.y - r * 3);
        cx.lineTo(p.x + r * 0.6, p.y);
        cx.lineTo(p.x, p.y + r * 3);
        cx.lineTo(p.x - r * 0.6, p.y);
        cx.closePath();
        cx.fill();
        cx.beginPath();
        cx.moveTo(p.x - r * 3, p.y);
        cx.lineTo(p.x, p.y + r * 0.6);
        cx.lineTo(p.x + r * 3, p.y);
        cx.lineTo(p.x, p.y - r * 0.6);
        cx.closePath();
        cx.fill();
      }
      egret(t);
    } else if (fx === "fireflies") {
      for (const p of P) {
        p.p += p.s * dt;
        p.a += rnd(-0.08, 0.08) * dt;
        p.x = (p.x + Math.cos(p.a) * p.v * dt + W) % W;
        p.y = Math.min(H * 0.95, Math.max(H * 0.05, p.y + Math.sin(p.a) * p.v * dt));
        const a = 0.25 + 0.75 * Math.max(0, Math.sin(p.p));
        const R = p.r * 6;
        const g = cx.createRadialGradient(p.x, p.y, 0, p.x, p.y, R);
        g.addColorStop(0, `rgba(190,255,90,${a * 0.35})`);
        g.addColorStop(1, "rgba(190,255,90,0)");
        cx.fillStyle = g;
        cx.fillRect(p.x - R, p.y - R, R * 2, R * 2);
        cx.fillStyle = `rgba(230,255,160,${a})`;
        cx.beginPath();
        cx.arc(p.x, p.y, p.r * 0.7, 0, 6.3);
        cx.fill();
      }
    } else if (fx === "lamp") {
      glow(W * 0.81, H * 0.72, W * 0.22, "255,170,60", 0.32 * (0.85 + Math.sin(t * 9) * 0.08 + Math.sin(t * 23) * 0.05));
      for (const p of P) {
        p.y += p.vy * dt;
        p.x += p.vx * dt;
        p.o -= 0.006 * dt;
        if (p.o <= 0) Object.assign(p, mk("lamp"));
        cx.fillStyle = `rgba(255,210,120,${Math.max(0, p.o)})`;
        cx.beginPath();
        cx.arc(p.x, p.y, p.r, 0, 6.3);
        cx.fill();
      }
    } else if (fx === "heat" || fx === "sun") {
      if (fx === "sun") glow(W * 0.8, H * 0.08, W * 0.45, "255,235,150", 0.28 + Math.sin(t * 1.5) * 0.06);
      else {
        cx.fillStyle = `rgba(255,220,150,${0.07 + Math.sin(t * 0.8) * 0.03})`;
        cx.fillRect(0, 0, W, H);
      }
      for (const p of P) {
        p.y += p.vy * dt;
        if (p.y < H * 0.2) Object.assign(p, mk(fx), { y: H });
        cx.fillStyle = `rgba(255,250,220,${p.o})`;
        cx.beginPath();
        cx.arc(p.x, p.y, p.r, 0, 6.3);
        cx.fill();
      }
    } else if (fx === "clouds") {
      cx.fillStyle = "rgba(60,60,80,.12)";
      for (let i = 0; i < 5; i++) {
        const x = ((t * 8 + (i * W) / 4) % (W * 1.4)) - W * 0.2;
        cx.beginPath();
        cx.ellipse(x, H * (0.05 + (i % 2) * 0.07), W * 0.16, H * 0.06, 0, 0, 6.3);
        cx.fill();
      }
    }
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
    const imgs = [...stage.querySelectorAll("img")];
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
    let lastCue = -2;
    let ended = false;
    let want = null;
    let carry = 0;
    let raf = 0;
    let nextTimer = 0;
    let savedAt = -10;
    let sleepText = "";
    cx = cv.getContext("2d");
    played.add(data.id);

    dotsEl.innerHTML = S.map((s, i) => `<button type="button" aria-label="Scene ${i + 1}"><i></i></button>`).join("");
    const dots = [...dotsEl.children];
    const sceneAt = (t) => {
      let i = 0;
      for (let k = 0; k < S.length; k++) if (t >= S[k].t) i = k;
      return i;
    };
    const endOf = (i) => (i < S.length - 1 ? S[i + 1].t : DUR);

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
      W = b.width;
      H = b.height;
      cv.width = W * d;
      cv.height = H * d;
      cx.setTransform(d, 0, 0, d, 0, 0);
    });
    sizer.observe(cv);

    let last = performance.now();
    const boltDone = new Set();
    function frame(now) {
      raf = requestAnimationFrame(frame);
      const dt = Math.min(3, (now - last) / 16.67);
      last = now;
      sleepTick();
      sleepLabel();
      // Nothing to draw while the page is black.
      if (!dark.hidden) return;
      const t = au.currentTime;
      const i = sceneAt(t);
      if (i !== cur) {
        imgs.forEach((im, k) => im.classList.toggle("on", k === i));
        cur = i;
        spawn(S[i].fx);
        en.textContent = S[i].en;
      }
      const s = S[i];
      const k = Math.min(1, Math.max(0, (t - s.t) / (endOf(i) - s.t)));
      if (!reduce) {
        const c = s.cam;
        const ease = k < 0.5 ? 2 * k * k : 1 - (-2 * k + 2) ** 2 / 2;
        const sc = c[0] + (c[3] - c[0]) * ease;
        const m = (sc - 1) * 50;
        const cl = (v) => Math.max(-m, Math.min(m, v));
        imgs[i].style.transform = `translate(${cl(c[1] + (c[4] - c[1]) * ease)}%,${cl(c[2] + (c[5] - c[2]) * ease)}%) scale(${sc})`;
      }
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
      for (const b of BOLTS) {
        if (t < b) boltDone.delete(b);
        else if (!boltDone.has(b) && t < b + 0.4 && !au.paused) {
          boltDone.add(b);
          if (!reduce) flash.animate([{ opacity: 0.85 }, { opacity: 0.1 }, { opacity: 0.6 }, { opacity: 0 }], { duration: 600 });
        }
      }
      time.textContent = fmt(t) + " / " + fmt(DUR);
      draw(S[i].fx, now / 1000, au.paused ? 0 : dt);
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
