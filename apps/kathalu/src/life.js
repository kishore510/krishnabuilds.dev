// Small, local life in a painting, and the light over it: a flame that
// flickers, water that shimmers, smoke that drifts up, leaves or cloth that
// sway, a lamp's light that breathes, dusk creeping in, one lightning flash,
// a shadow passing. Inlined into every story page before the player, and
// drawn by the video tool in headless Chromium (tools/lib/overlay.mjs), so
// the site and the video match.
//
// Moving areas bend the painting's own pixels a little inside a rough box,
// softened at its edges, so a rough box is enough. Nothing moves a face, a
// mouth or a limb: a box goes round a flame, water, smoke, leaves or cloth.
// Everything is worked out from the clock, with no state, so a paused story
// stands still and a video comes out the same every time.
//
// A scene's `areas` are [{ kind, box: [x%, y%, w%, h%], amp? }] and its `light`
// [{ kind, at?: [x%, y%], t?: seconds, box?: [x%, y%, w%, h%], r?, flicker? }], in
// percent of the picture from its top left.
window.kathaluLife = () => {
  const AREAS = ["flame", "water", "smoke", "leaves", "cloth"];
  const LIGHTS = ["glow", "dusk", "dawn", "flash", "shadow"];
  const S = Math.sin;
  let off = null;

  /**
   * Where the picture sits on the canvas: X = ax + bx * u for u from 0 to 1
   * across it, Y = ay + by * v. `fit` is "cover" as the page's <img> is
   * shown, or "fill" as the video's camera stretches it. cam is [scale, x%,
   * y%] (motion.js camAt).
   */
  function place(img, W, H, cam, fit) {
    const iw = img.naturalWidth || img.width;
    const ih = img.naturalHeight || img.height;
    let dw = W;
    let dh = H;
    if (fit === "cover") {
      const k = Math.max(W / iw, H / ih);
      dw = iw * k;
      dh = ih * k;
    }
    const [sc, x, y] = cam;
    const ox = (W - dw) / 2;
    const oy = (H - dh) / 2;
    return { ax: W / 2 + (x * W) / 100 + sc * (ox - W / 2), bx: sc * dw, ay: H / 2 + (y * H) / 100 + sc * (oy - H / 2), by: sc * dh, sc, iw, ih };
  }

  /** How far a row (f from 0 at the box's top to 1 at its foot) is pushed sideways, in canvas pixels. */
  function sway(kind, f, t, a) {
    if (kind === "leaves") return a * (1 - f) * (S(t * 1.1 + f * 2) + 0.4 * S(t * 2.3 + 1));
    if (kind === "cloth") return a * 1.4 * f * (S(t * 1.7 - f * 5) + 0.3 * S(t * 3.1 - f * 9));
    if (kind === "water") return a * 0.5 * S(t * 2.2 + f * 45) * (0.6 + 0.4 * S(t * 0.7 + f * 9));
    if (kind === "flame") return a * (1 - f) ** 2 * (S(t * 13 + f * 9) + 0.5 * S(t * 21 + f * 4));
    return 0;
  }

  /** One moving area, drawn into a spare canvas, softened at its edges, and laid under what is already drawn. */
  function area(cx, img, P, a, t, W) {
    const [x, y, w, h] = a.box;
    const X0 = P.ax + (P.bx * x) / 100;
    const Y0 = P.ay + (P.by * y) / 100;
    const BW = (P.bx * w) / 100;
    const BH = (P.by * h) / 100;
    if (BW < 4 || BH < 4) return;
    const d = cx.getTransform().a || 1;
    off = off || document.createElement("canvas");
    const pw = Math.ceil(BW * d);
    const ph = Math.ceil(BH * d);
    if (off.width < pw) off.width = pw;
    if (off.height < ph) off.height = ph;
    const oc = off.getContext("2d");
    oc.setTransform(d, 0, 0, d, 0, 0);
    oc.globalCompositeOperation = "source-over";
    oc.clearRect(0, 0, BW, BH);
    const sx = (P.iw * x) / 100;
    const sy = (P.ih * y) / 100;
    const sw = (P.iw * w) / 100;
    const sh = (P.ih * h) / 100;
    // How far it moves: a little, in proportion to the picture; a flame no
    // further than a sixth of its own width.
    // An area's optional `amp` (default 1) makes it move more: the end
    // screen's lamps use it, where nothing else moves.
    const k = a.amp || 1;
    const amp = (a.kind === "flame" ? Math.min(W * 0.004 * P.sc, BW / 6) : W * (a.kind === "water" ? 0.004 : 0.0035) * P.sc) * k;
    if (a.kind === "smoke") {
      // Soft puffs rising from the foot of the box, spreading and fading.
      for (let j = 0; j < 7; j++) {
        const p = (t * 0.12 + j / 7) % 1;
        const px = BW * (0.5 + 0.25 * S(j * 12.9 + p * 3) * p);
        const py = BH * (1 - p * 0.95);
        const r = BW * (0.12 + 0.3 * p);
        const g = oc.createRadialGradient(px, py, 0, px, py, r);
        g.addColorStop(0, `rgba(225,222,215,${0.28 * S(Math.PI * p)})`);
        g.addColorStop(1, "rgba(225,222,215,0)");
        oc.fillStyle = g;
        oc.fillRect(0, 0, BW, BH);
      }
    } else if (a.kind === "cloth" && BW > BH * 1.3) {
      // Cloth streaming sideways (a box wider than tall): the painting cut
      // into columns, each lifted a little, held still at its left end.
      const step = 2;
      for (let vx = 0; vx < BW; vx += step) {
        const f = vx / BW;
        oc.drawImage(img, sx + f * sw, sy, (sw * step) / BW + 0.5, sh, vx, sway("cloth", f, t, amp), step + 0.5, BH);
      }
    } else {
      // The painting cut into rows two pixels high, each pushed a little sideways.
      const step = 2;
      // A flame also stretches and shrinks a little, from its foot.
      const tall = a.kind === "flame" ? 1 + 0.05 * k * (S(t * 9.3) + 0.5 * S(t * 15.1)) : 1;
      for (let vy = 0; vy < BH; vy += step) {
        const f = vy / BH;
        const dy = a.kind === "flame" ? BH - (BH - vy) * tall : vy;
        oc.drawImage(img, sx, sy + f * sh, sw, (sh * step) / BH + 0.5, sway(a.kind, f, t, amp), dy, BW, step * tall + 0.5);
      }
      if (a.kind === "water")
        // A few glints drifting on it.
        for (let j = 0; j < 5; j++) {
          const gx = BW * ((j * 0.27 + t * 0.02) % 1);
          const gy = BH * ((0.15 + j * 0.61) % 1);
          oc.fillStyle = `rgba(255,255,240,${0.35 * Math.max(0, S(t * 1.3 + j * 2.1))})`;
          oc.beginPath();
          oc.ellipse(gx, gy, BW * 0.03, Math.max(1, BH * 0.008), 0, 0, 6.3);
          oc.fill();
        }
    }
    // Soft edges: an oval, solid in the middle and gone at the box's edge.
    oc.globalCompositeOperation = "destination-in";
    oc.save();
    oc.translate(BW / 2, BH / 2);
    oc.scale(BW / 2, BH / 2);
    const m = oc.createRadialGradient(0, 0, 0, 0, 0, 1);
    m.addColorStop(0, "#000");
    m.addColorStop(0.55, "#000");
    m.addColorStop(1, "rgba(0,0,0,0)");
    oc.fillStyle = m;
    oc.fillRect(-1, -1, 2, 2);
    oc.restore();
    cx.drawImage(off, 0, 0, pw, ph, X0, Y0, BW, BH);
  }

  /** The light over the picture, before the weather. k is how far through the scene it is (0 to 1). */
  function light(cx, P, l, t, k, W, H) {
    if (l.kind === "glow") {
      const gx = P.ax + (P.bx * l.at[0]) / 100;
      const gy = P.ay + (P.by * l.at[1]) / 100;
      // Optional: `r`, its reach as a share of the width (default 0.3), and
      // `flicker`, a quick unsteady flicker on top of the slow breath.
      const r = W * (l.r || 0.3) * P.sc;
      const fl = (l.flicker || 0) * (0.5 * S(t * 8.3 + l.at[0]) + 0.3 * S(t * 13.7 + l.at[1]) + 0.2 * S(t * 21.1 + l.at[0] * 2));
      const g = cx.createRadialGradient(gx, gy, 0, gx, gy, r);
      g.addColorStop(0, `rgba(255,180,90,${Math.max(0, 0.26 * (1 + 0.14 * S(t * 1.9) + 0.07 * S(t * 4.7) + fl))})`);
      g.addColorStop(1, "rgba(255,180,90,0)");
      cx.fillStyle = g;
      cx.fillRect(0, 0, W, H);
    } else if (l.kind === "dusk" || l.kind === "dawn") {
      const e = k * k * (3 - 2 * k);
      const dark = l.kind === "dusk" ? e : 1 - e;
      const warm = l.kind === "dusk" ? Math.sin(Math.PI * e) * 0.6 + e * 0.4 : e * 0.6;
      cx.fillStyle = `rgba(255,140,60,${0.14 * warm})`;
      cx.fillRect(0, 0, W, H);
      const g = cx.createLinearGradient(0, 0, 0, H);
      g.addColorStop(0, `rgba(25,18,55,${0.45 * dark})`);
      g.addColorStop(1, `rgba(25,18,55,${0.15 * dark})`);
      cx.fillStyle = g;
      cx.fillRect(0, 0, W, H);
    } else if (l.kind === "shadow") {
      const p = (t - l.t) / 2.5;
      if (p <= 0 || p >= 1) return;
      const [x, y, w, h] = l.box;
      const cxp = P.ax + (P.bx * (x + w * p)) / 100;
      const cyp = P.ay + (P.by * (y + h / 2)) / 100;
      const rx = (P.bx * w) / 400;
      const ry = (P.by * h) / 200;
      cx.save();
      cx.translate(cxp, cyp);
      cx.scale(rx, ry);
      const g = cx.createRadialGradient(0, 0, 0, 0, 0, 1);
      g.addColorStop(0, `rgba(8,5,18,${0.5 * S(Math.PI * p)})`);
      g.addColorStop(1, "rgba(8,5,18,0)");
      cx.fillStyle = g;
      cx.fillRect(-1, -1, 2, 2);
      cx.restore();
    }
  }

  return {
    AREAS,
    LIGHTS,
    place,
    sway,
    /**
     * Draws a scene's areas and light under what is already on the canvas
     * (the weather), and a flash over it. img is the scene's picture, cam
     * its camera now, k how far through the scene, fit "cover" or "fill".
     */
    draw(cx, W, H, scene, img, cam, t, k, fit, flashAt) {
      if (!img || !(img.naturalWidth || img.width)) return;
      const P = place(img, W, H, cam, fit);
      cx.save();
      // Under the weather: the light first, then the moving areas under it.
      cx.globalCompositeOperation = "destination-over";
      for (const l of scene.light || []) if (l.kind !== "flash") light(cx, P, l, t, k, W, H);
      for (const a of scene.areas || []) area(cx, img, P, a, t, W);
      cx.globalCompositeOperation = "source-over";
      for (const l of scene.light || [])
        if (l.kind === "flash") {
          const f = flashAt([l.t], t);
          if (f > 0) {
            cx.fillStyle = `rgba(255,255,255,${f})`;
            cx.fillRect(0, 0, W, H);
          }
        }
      cx.restore();
    },
  };
};
