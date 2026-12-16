// The story player, inlined into every story page by scripts/build.mjs.
// One recording plays from start to end; the picture, the camera, the
// weather on top and the caption all follow audio.currentTime, so pausing,
// seeking and jumping to a scene stay in step without any timers.
{
  const data = JSON.parse(document.getElementById("k-data").textContent);
  const S = data.scenes;
  const CUES = data.cues;
  const BOLTS = data.lightning || [];
  const $ = (id) => document.getElementById(id);
  const au = $("k-audio");
  const stage = $("k-stage");
  const imgs = [...stage.querySelectorAll("img")];
  const cv = $("k-fx");
  const cx = cv.getContext("2d");
  const card = $("k-card");
  const nextLink = $("k-next");
  const te = $("k-te");
  const en = $("k-en");
  const play = $("k-play");
  const flash = $("k-flash");
  const time = $("k-time");
  const dotsEl = $("k-dots");
  const startBtn = $("k-start");
  const reduce = matchMedia("(prefers-reduced-motion: reduce)").matches;
  let DUR = data.narration.seconds;
  let cur = -1;
  let lastCue = -2;
  let ended = false;
  let want = null;

  dotsEl.innerHTML = S.map((s, i) => `<button type="button" aria-label="Scene ${i + 1}"><i></i></button>`).join("");
  const dots = [...dotsEl.children];
  const fmt = (t) => Math.floor(t / 60) + ":" + String(Math.floor(t % 60)).padStart(2, "0");
  const sceneAt = (t) => {
    let i = 0;
    for (let k = 0; k < S.length; k++) if (t >= S[k].t) i = k;
    return i;
  };
  const endOf = (i) => (i < S.length - 1 ? S[i + 1].t : DUR);

  function start() {
    card.classList.add("hide");
    if (nextLink) nextLink.hidden = true;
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
  au.addEventListener("loadedmetadata", () => {
    if (isFinite(au.duration)) DUR = au.duration;
    if (want != null) {
      au.currentTime = want;
      want = null;
    }
  });
  startBtn.addEventListener("click", (e) => {
    e.stopPropagation();
    if (ended) go(0);
    else start();
  });
  play.addEventListener("click", toggle);
  stage.addEventListener("click", () => {
    if (card.classList.contains("hide")) toggle();
  });
  dots.forEach((d, i) => d.addEventListener("click", () => go(S[i].t + (i ? 0.05 : 0))));
  $("k-rows").addEventListener("click", (e) => {
    const i = e.target.dataset && e.target.dataset.i;
    if (i == null) return;
    go(S[+i].t + 0.05);
    stage.scrollIntoView({ behavior: reduce ? "auto" : "smooth", block: "center" });
  });
  au.addEventListener("play", () => {
    play.textContent = "❚❚";
    play.setAttribute("aria-label", "Pause");
  });
  au.addEventListener("pause", () => {
    play.textContent = "▶";
    play.setAttribute("aria-label", "Play");
  });
  au.addEventListener("ended", () => {
    ended = true;
    card.querySelector("h2").textContent = "శుభం";
    card.querySelector("p").textContent = "The end · " + data.moral;
    startBtn.textContent = "మళ్ళీ వినండి ↺ Again";
    if (nextLink) nextLink.hidden = false;
    card.classList.remove("hide");
  });
  document.addEventListener("keydown", (e) => {
    if (e.key === "Enter" && e.target.dataset && e.target.dataset.i != null) {
      go(S[+e.target.dataset.i].t + 0.05);
      return;
    }
    if (e.target.closest && e.target.closest("button, a")) return;
    const i = sceneAt(au.currentTime);
    if (e.code === "Space") {
      e.preventDefault();
      toggle();
    } else if (e.key === "ArrowRight") go(S[Math.min(S.length - 1, i + 1)].t + 0.05);
    else if (e.key === "ArrowLeft") go(S[Math.max(0, i - 1)].t + 0.05);
  });

  // The weather and life drawn over each picture.
  let W = 0;
  let H = 0;
  let P = [];
  const sizer = new ResizeObserver(() => {
    const r = cv.getBoundingClientRect();
    const d = Math.min(2, window.devicePixelRatio || 1);
    W = r.width;
    H = r.height;
    cv.width = W * d;
    cv.height = H * d;
    cx.setTransform(d, 0, 0, d, 0, 0);
  });
  sizer.observe(cv);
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

  let last = performance.now();
  const boltDone = new Set();
  function frame(now) {
    const dt = Math.min(3, (now - last) / 16.67);
    last = now;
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
    requestAnimationFrame(frame);
  }
  requestAnimationFrame(frame);
}
