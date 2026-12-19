// @ts-check
// Pictures made from a scene's painting and a Gemini edit of it (Phase V3):
//
// - A beat: the edit (one change, such as a grin in place of a straight
//   face) laid into the painting only inside a box, softened at its edges,
//   so the rest of the picture stays exactly the same and the crossfade
//   shows only the change.
// - Depth: Gemini paints the scene with its people taken out (a plate). The
//   people are where the two pictures differ: that mask, cleaned up, cuts
//   them out of the painting as a front layer with see-through pixels; the
//   back layer is the painting, with the plate only round the people, so
//   what shows behind them as they drift is what the plate painted there.
//
// Gemini's edits come back the same size and in the same place as the
// picture they were made from (checked on Tenali 2: best match at no shift),
// so nothing here moves them into line.

import sharp from "sharp";

/** @typedef {{ w: number, h: number, px: Buffer }} Raw an RGB picture */

/** A picture as raw RGB at w x h. @param {string | Buffer} src @param {number} w @param {number} h @returns {Promise<Raw>} */
export async function raw(src, w, h) {
  const px = await sharp(src).resize(w, h, { fit: "fill" }).removeAlpha().raw().toBuffer();
  return { w, h, px };
}

/** The largest of the three colour differences at each pixel. @param {Raw} a @param {Raw} b */
export function difference(a, b) {
  const d = new Uint8Array(a.w * a.h);
  for (let i = 0; i < d.length; i++) {
    const j = i * 3;
    d[i] = Math.max(Math.abs(a.px[j] - b.px[j]), Math.abs(a.px[j + 1] - b.px[j + 1]), Math.abs(a.px[j + 2] - b.px[j + 2]));
  }
  return d;
}

/**
 * The largest (grow) or smallest (shrink) value within r pixels, in a
 * square, done row then column.
 * @param {Uint8Array} m @param {number} w @param {number} h @param {number} r @param {boolean} grow
 */
export function spread(m, w, h, r, grow) {
  const pick = grow ? Math.max : Math.min;
  const tmp = new Uint8Array(m.length);
  const out = new Uint8Array(m.length);
  for (let y = 0; y < h; y++)
    for (let x = 0; x < w; x++) {
      let v = m[y * w + x];
      for (let k = Math.max(0, x - r); k <= Math.min(w - 1, x + r); k++) v = pick(v, m[y * w + k]);
      tmp[y * w + x] = v;
    }
  for (let x = 0; x < w; x++)
    for (let y = 0; y < h; y++) {
      let v = tmp[y * w + x];
      for (let k = Math.max(0, y - r); k <= Math.min(h - 1, y + r); k++) v = pick(v, tmp[k * w + x]);
      out[y * w + x] = v;
    }
  return out;
}

/** Fills the holes in a 0/1 mask: any 0 the picture's edge can't reach becomes 1. @param {Uint8Array} m @param {number} w @param {number} h */
export function fillHoles(m, w, h) {
  const seen = new Uint8Array(m.length);
  const stack = [];
  for (let x = 0; x < w; x++) stack.push(x, (h - 1) * w + x);
  for (let y = 0; y < h; y++) stack.push(y * w, y * w + w - 1);
  while (stack.length) {
    const i = /** @type {number} */ (stack.pop());
    if (seen[i] || m[i]) continue;
    seen[i] = 1;
    const x = i % w;
    if (x > 0) stack.push(i - 1);
    if (x < w - 1) stack.push(i + 1);
    if (i >= w) stack.push(i - w);
    if (i < m.length - w) stack.push(i + w);
  }
  const out = new Uint8Array(m.length);
  for (let i = 0; i < m.length; i++) out[i] = m[i] || !seen[i] ? 1 : 0;
  return out;
}

/**
 * Closes short gaps in a 0/1 mask, along each row and each column: a run of
 * 0s no longer than `gap` with 1s on both sides becomes 1s. This fills the
 * notches where a person's colour is close to what is behind them.
 * @param {Uint8Array} m @param {number} w @param {number} h @param {number} gap
 */
export function bridge(m, w, h, gap) {
  const out = new Uint8Array(m);
  const line = (/** @type {number} */ start, /** @type {number} */ step, /** @type {number} */ n) => {
    let last = -1;
    for (let k = 0; k < n; k++) {
      if (!m[start + k * step]) continue;
      if (last >= 0 && k - last - 1 <= gap) for (let j = last + 1; j < k; j++) out[start + j * step] = 1;
      last = k;
    }
  };
  for (let y = 0; y < h; y++) line(y * w, 1, w);
  for (let x = 0; x < w; x++) line(x, w, h);
  return out;
}

/** Drops the specks: pieces of a 0/1 mask smaller than `min` pixels. @param {Uint8Array} m @param {number} w @param {number} min */
export function dropSpecks(m, w, min) {
  const out = new Uint8Array(m);
  const seen = new Uint8Array(m.length);
  for (let s = 0; s < m.length; s++) {
    if (!m[s] || seen[s]) continue;
    const piece = [];
    const stack = [s];
    seen[s] = 1;
    while (stack.length) {
      const i = /** @type {number} */ (stack.pop());
      piece.push(i);
      const x = i % w;
      for (const j of [x > 0 ? i - 1 : -1, x < w - 1 ? i + 1 : -1, i - w, i + w])
        if (j >= 0 && j < m.length && m[j] && !seen[j]) {
          seen[j] = 1;
          stack.push(j);
        }
    }
    if (piece.length < min) for (const i of piece) out[i] = 0;
  }
  return out;
}

/**
 * Where the people are: the pixels where the painting and the plate
 * differ by more than `threshold`, with specks dropped, gaps closed and
 * holes filled, grown a little to take in their outlines. 0/1, w x h.
 * @param {Raw} painting @param {Raw} plate @param {number} [threshold]
 */
export function peopleMask(painting, plate, threshold = 40) {
  const { w, h } = painting;
  const d = difference(painting, plate);
  let m = new Uint8Array(d.length);
  for (let i = 0; i < d.length; i++) m[i] = d[i] > threshold ? 1 : 0;
  const k = Math.max(1, Math.round(w / 700));
  m = spread(spread(m, w, h, k, false), w, h, k, true);
  m = spread(spread(m, w, h, k * 4, true), w, h, k * 4, false);
  m = dropSpecks(m, w, Math.round((w * h) / 2000));
  m = fillHoles(bridge(m, w, h, Math.round(w * 0.02)), w, h);
  return spread(m, w, h, k * 2, true);
}

/** A 0/1 mask as soft 0–255 alpha, blurred by `sigma` pixels. @param {Uint8Array} m @param {number} w @param {number} h @param {number} sigma */
async function soften(m, w, h, sigma) {
  const a = Buffer.alloc(m.length);
  for (let i = 0; i < m.length; i++) a[i] = m[i] ? 255 : 0;
  // One channel back out: sharp would otherwise hand back three.
  return sharp(a, { raw: { width: w, height: h, channels: 1 } }).blur(sigma).extractChannel(0).raw().toBuffer();
}

/** a over b where alpha says (0–255 a pixel). @param {Raw} a @param {Raw} b @param {Buffer | Uint8Array} alpha */
function mix(a, b, alpha) {
  const px = Buffer.alloc(a.px.length);
  for (let i = 0; i < alpha.length; i++) {
    const k = alpha[i] / 255;
    for (let c = 0; c < 3; c++) px[i * 3 + c] = Math.round(a.px[i * 3 + c] * k + b.px[i * 3 + c] * (1 - k));
  }
  return px;
}

/**
 * A beat's picture: the edit inside the box (x%, y%, w%, h% of the
 * picture), the painting outside it, blended over the box's outer tenth.
 * Writes a JPEG to `out`.
 * @param {string} painting @param {string | Buffer} edit @param {number[]} box @param {string} out
 */
export async function beatPicture(painting, edit, box, out) {
  const meta = await sharp(painting).metadata();
  const w = /** @type {number} */ (meta.width);
  const h = /** @type {number} */ (meta.height);
  const a = await raw(painting, w, h);
  const b = await raw(edit, w, h);
  const [bx, by, bw, bh] = [(box[0] * w) / 100, (box[1] * h) / 100, (box[2] * w) / 100, (box[3] * h) / 100];
  const fx = bw * 0.1;
  const fy = bh * 0.1;
  const alpha = Buffer.alloc(w * h);
  const ramp = (/** @type {number} */ v, /** @type {number} */ lo, /** @type {number} */ hi, /** @type {number} */ f) => Math.max(0, Math.min(1, (v - lo) / f, (hi - v) / f));
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) alpha[y * w + x] = Math.round(255 * ramp(x, bx, bx + bw, fx) * ramp(y, by, by + bh, fy));
  await sharp(mix(b, a, alpha), { raw: { width: w, height: h, channels: 3 } })
    .jpeg({ quality: 86, mozjpeg: true })
    .toFile(out);
}

/**
 * Depth layers from a painting and its plate: the front (the painting's
 * people, see-through elsewhere, a PNG) and the back (the painting, with
 * the plate round the people, a JPEG). Returns how much of the picture the
 * people cover, 0 to 1.
 * @param {string} painting @param {string | Buffer} plate @param {string} back @param {string} front
 */
export async function depthLayers(painting, plate, back, front) {
  const meta = await sharp(painting).metadata();
  const w = /** @type {number} */ (meta.width);
  const h = /** @type {number} */ (meta.height);
  const a = await raw(painting, w, h);
  const p = await raw(plate, w, h);
  const people = peopleMask(a, p);
  let cover = 0;
  for (const v of people) cover += v;
  // The front: the people, their edges softened by a pixel or so.
  const alpha = await soften(people, w, h, Math.max(0.6, w / 1200));
  const rgba = Buffer.alloc(w * h * 4);
  for (let i = 0; i < w * h; i++) {
    // Nothing where it is see-through, so the file stays small.
    if (!alpha[i]) continue;
    rgba[i * 4] = a.px[i * 3];
    rgba[i * 4 + 1] = a.px[i * 3 + 1];
    rgba[i * 4 + 2] = a.px[i * 3 + 2];
    rgba[i * 4 + 3] = alpha[i];
  }
  await sharp(rgba, { raw: { width: w, height: h, channels: 4 } })
    .png({ compressionLevel: 9 })
    .toFile(front);
  // The back: the plate where the people are and a margin round them (as
  // far as they can drift: DEPTH in src/motion.js keeps it under 2% of the
  // width), the painting elsewhere.
  const room = spread(people, w, h, Math.round(w * 0.02), true);
  await sharp(mix(p, a, await soften(room, w, h, w / 200)), { raw: { width: w, height: h, channels: 3 } })
    .jpeg({ quality: 86, mozjpeg: true })
    .toFile(back);
  return cover / (w * h);
}
