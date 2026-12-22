// @ts-check
// Timing a recording: the pauses cut it into pieces, each piece is
// transcribed, and the transcript is lined up letter by letter with the
// story's sentences. A sentence that shares a piece gets its share by length;
// one that runs over two pieces takes both. Where the transcript and the
// story disagree, the words are reported: that is the check that every word
// was read.

/** @typedef {{ start: number, end: number, text?: string }} Piece */
/** @typedef {[number, number, string]} Cue */

// Words that carry a sentence on past a quote: "..." అని, అంటూ, అన్నాడు.
const SAID = /^["”’]*(అని|అంటూ|అంటు|అన్నా|అన్నది|అంది|అంటా)/;

/** A Telugu paragraph cut into sentences, as captions show them. @param {string} text */
export function sentences(text) {
  const out = [];
  const words = text.trim().split(/\s+/).filter(Boolean);
  let cur = [];
  let quotes = 0;
  for (let i = 0; i < words.length; i++) {
    const w = words[i];
    cur.push(w);
    quotes += (w.match(/["“”]/g) ?? []).length;
    const ends = /[.!?]["”’)]*$/.test(w);
    const next = words[i + 1];
    if (ends && quotes % 2 === 0 && (!next || !SAID.test(next))) {
      out.push(cur.join(" "));
      cur = [];
    }
  }
  if (cur.length) out.push(cur.join(" "));
  return out;
}

/** The speech between the pauses that ffmpeg's silencedetect printed. @param {string} log @param {number} seconds the length of the recording */
export function piecesFromSilences(log, seconds) {
  const starts = [...log.matchAll(/silence_start: (-?[\d.]+)/g)].map((m) => Number(m[1]));
  const ends = [...log.matchAll(/silence_end: ([\d.]+)/g)].map((m) => Number(m[1]));
  /** @type {Piece[]} */
  const out = [];
  let from = 0;
  starts.forEach((s, i) => {
    if (s > from) out.push({ start: from, end: s });
    from = ends[i] ?? seconds;
  });
  if (from < seconds) out.push({ start: from, end: seconds });
  return out.filter((p) => p.end - p.start >= 0.15).map((p) => ({ start: round(Math.max(0, p.start)), end: round(p.end) }));
}

/** Pieces longer than the transcriber takes, cut into equal parts. @param {Piece[]} pieces @param {number} [max] @returns {Piece[]} */
export function capPieces(pieces, max = 29) {
  return pieces.flatMap((p) => {
    const n = Math.ceil((p.end - p.start) / max);
    if (n <= 1) return [p];
    const step = (p.end - p.start) / n;
    return Array.from({ length: n }, (_, i) => ({ start: round(p.start + i * step), end: round(p.start + (i + 1) * step) }));
  });
}

/** @param {number} v */
const round = (v) => Math.round(v * 100) / 100;

/**
 * The transcriber sometimes writes a name in English letters
 * ("Erramattipalle అనే ఊరు"). Put back the story's own Telugu word wherever
 * its English-letters spelling is what came back.
 * @param {string} text a transcript @param {string[]} paragraphs the story's Telugu @param {(te: string) => string} lat
 */
export function unLatin(text, paragraphs, lat) {
  if (!/[A-Za-z]/.test(text)) return text;
  const key = (/** @type {string} */ w) => w.toLowerCase().replace(/[^a-z]/g, "");
  /** @type {Map<string, string>} */
  const back = new Map();
  for (const p of paragraphs) for (const w of p.split(/\s+/)) back.set(key(lat(w)), w.replace(/[^ఀ-౿]/g, ""));
  return text.replace(/[A-Za-z]+/g, (w) => back.get(key(w)) ?? w);
}

/** Only the Telugu letters, with the index of the word each came from. @param {string[]} words */
function letters(words) {
  /** @type {string[]} */
  const ch = [];
  /** @type {number[]} */
  const word = [];
  words.forEach((w, wi) => {
    for (const c of w) {
      if (c >= "ఀ" && c <= "౿") {
        ch.push(c);
        word.push(wi);
      }
    }
  });
  return { ch, word };
}

/**
 * Edit-distance alignment. For each letter of a, the index of the letter of
 * b it lines up with, or -1, and whether they are the same letter.
 * @param {string[]} a @param {string[]} b
 */
export function align(a, b) {
  const n = a.length;
  const m = b.length;
  const W = m + 1;
  // 0 diagonal, 1 up (a's letter missing from b), 2 left (b has an extra).
  const back = new Uint8Array((n + 1) * W);
  let prev = new Uint32Array(W);
  let row = new Uint32Array(W);
  for (let j = 0; j <= m; j++) {
    prev[j] = j;
    back[j] = 2;
  }
  for (let i = 1; i <= n; i++) {
    row[0] = i;
    back[i * W] = 1;
    for (let j = 1; j <= m; j++) {
      const diag = prev[j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1);
      const up = prev[j] + 1;
      const left = row[j - 1] + 1;
      if (diag <= up && diag <= left) {
        row[j] = diag;
        back[i * W + j] = 0;
      } else if (up <= left) {
        row[j] = up;
        back[i * W + j] = 1;
      } else {
        row[j] = left;
        back[i * W + j] = 2;
      }
    }
    [prev, row] = [row, prev];
  }
  const to = new Int32Array(n).fill(-1);
  const same = new Uint8Array(n);
  const used = new Uint8Array(m);
  let i = n;
  let j = m;
  while (i > 0 || j > 0) {
    const step = i === 0 ? 2 : j === 0 ? 1 : back[i * W + j];
    if (step === 0) {
      to[i - 1] = j - 1;
      same[i - 1] = a[i - 1] === b[j - 1] ? 1 : 0;
      used[j - 1] = same[i - 1];
      i--;
      j--;
    } else if (step === 1) i--;
    else j--;
  }
  return { to, same, used };
}

const NUMBERS = ["సున్నా", "ఒకటి", "రెండు", "మూడు", "నాలుగు", "ఐదు", "ఆరు", "ఏడు", "ఎనిమిది", "తొమ్మిది", "పది"];

/** The transcriber writes a spoken "మూడు" as "3": back to the word, for 0 to 10. @param {string} text */
export const numbersInWords = (text) => text.replace(/\d+/g, (d) => NUMBERS[Number(d)] ?? d);

/**
 * Captions for the story's sentences, from transcribed pieces.
 * @param {string[]} paragraphs each scene's Telugu
 * @param {Piece[]} pieces in order, each with its transcript
 * @returns {{ cues: Cue[], sceneTimes: number[], missing: string[], extra: string[] }}
 */
export function timeStory(paragraphs, pieces) {
  const sents = paragraphs.map((p) => sentences(p));
  const flat = sents.flat();
  const refWords = flat.flatMap((s, si) => s.split(/\s+/).map((w) => ({ w, si })));
  const ref = letters(refWords.map((x) => x.w));

  const heard = pieces.filter((p) => p.text && p.text.trim());
  const hypWords = heard.flatMap((p, pi) => numbersInWords(p.text ?? "").trim().split(/\s+/).map((w) => ({ w, pi })));
  const hyp = letters(hypWords.map((x) => x.w));
  // Each heard letter's piece, and its place in that piece.
  const pieceOf = hyp.word.map((wi) => hypWords[wi].pi);
  const counts = heard.map(() => 0);
  const local = pieceOf.map((pi) => counts[pi]++);

  const { to, same, used } = align(ref.ch, hyp.ch);

  /** The time at the start (or end) of heard letter k. @param {number} k @param {boolean} end */
  const timeAt = (k, end) => {
    const p = heard[pieceOf[k]];
    const L = counts[pieceOf[k]];
    let pos = local[k] + (end ? 1 : 0);
    // Close to a pause: take the pause.
    if (pos <= 1) pos = 0;
    if (pos >= L - 1) pos = L;
    return p.start + ((p.end - p.start) * pos) / L;
  };

  /** @type {Cue[]} */
  const cues = [];
  let sceneIndex = 0;
  /** @type {number[]} */
  const sceneTimes = [];
  let sentence = 0;
  sents.forEach((group) => {
    group.forEach((text) => {
      const mine = [];
      for (let i = 0; i < ref.ch.length; i++) if (refWords[ref.word[i]].si === sentence && to[i] >= 0) mine.push(to[i]);
      if (!mine.length) throw new Error(`Nothing in the recording matches the sentence "${text}". Was it read?`);
      const start = round(timeAt(Math.min(...mine), false));
      const end = round(timeAt(Math.max(...mine), true));
      cues.push([start, Math.max(end, start + 0.3), text]);
      sentence++;
    });
    sceneTimes.push(sceneIndex === 0 ? 0 : cues[cues.length - group.length][0]);
    sceneIndex++;
  });
  // A cue never starts before the one above it ends.
  for (let i = 1; i < cues.length; i++) if (cues[i][0] < cues[i - 1][1]) cues[i - 1][1] = cues[i][0];

  // Words mostly not heard, and heard words that are not in the story.
  const missing = [];
  for (let wi = 0; wi < refWords.length; wi++) {
    const idx = ref.word.flatMap((w, i) => (w === wi ? [i] : []));
    if (!idx.length) continue;
    const ok = idx.filter((i) => same[i]).length;
    if (ok / idx.length < 0.5) missing.push(refWords[wi].w);
  }
  const extra = [];
  for (let wi = 0; wi < hypWords.length; wi++) {
    const idx = hyp.word.flatMap((w, i) => (w === wi ? [i] : []));
    if (!idx.length) continue;
    if (idx.filter((i) => used[i]).length / idx.length < 0.5) extra.push(hypWords[wi].w);
  }
  return { cues, sceneTimes, missing, extra };
}

/**
 * How far new captions are from old ones: the largest and the mean
 * difference at the starts and ends, in seconds.
 * @param {Cue[]} a @param {Cue[]} b
 */
export function compareCues(a, b) {
  if (a.length !== b.length) return { same: false, count: [a.length, b.length], max: Infinity, mean: Infinity, textDiffers: [] };
  const diffs = a.flatMap((c, i) => [Math.abs(c[0] - b[i][0]), Math.abs(c[1] - b[i][1])]);
  const textDiffers = a.flatMap((c, i) => (c[2] === b[i][2] ? [] : [i + 1]));
  return {
    same: textDiffers.length === 0,
    count: [a.length, b.length],
    max: round(Math.max(...diffs)),
    mean: Math.round((diffs.reduce((x, y) => x + y, 0) / diffs.length) * 1000) / 1000,
    textDiffers,
  };
}
