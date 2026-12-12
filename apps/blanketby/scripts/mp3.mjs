// @ts-check
// How long an MP3 plays, read from its frame headers, so the narration
// script can record each scene's length without ffmpeg. Handles MPEG 1, 2
// and 2.5 Layer III (what every speech service sends), skips ID3 tags and
// anything that is not a frame.

const BITRATES = {
  v1: [0, 32, 40, 48, 56, 64, 80, 96, 112, 128, 160, 192, 224, 256, 320],
  v2: [0, 8, 16, 24, 32, 40, 48, 56, 64, 80, 96, 112, 128, 144, 160],
};
const RATES = { 3: [44100, 48000, 32000], 2: [22050, 24000, 16000], 0: [11025, 12000, 8000] };

/**
 * The frame starting at byte i, or null if there is none.
 * @param {Uint8Array} b
 * @param {number} i
 * @returns {{ length: number, samples: number, rate: number } | null}
 */
export function frameAt(b, i) {
  if (i + 4 > b.length || b[i] !== 0xff || (b[i + 1] & 0xe0) !== 0xe0) return null;
  const version = (b[i + 1] >> 3) & 3; // 3 MPEG 1, 2 MPEG 2, 0 MPEG 2.5
  const layer = (b[i + 1] >> 1) & 3; // 1 is Layer III
  const brIndex = b[i + 2] >> 4;
  const srIndex = (b[i + 2] >> 2) & 3;
  if (version === 1 || layer !== 1 || brIndex === 0 || brIndex === 15 || srIndex === 3) return null;
  const v1 = version === 3;
  const bitrate = (v1 ? BITRATES.v1 : BITRATES.v2)[brIndex] * 1000;
  const rate = RATES[/** @type {0 | 2 | 3} */ (version)][srIndex];
  const padding = (b[i + 2] >> 1) & 1;
  const length = Math.floor(((v1 ? 144 : 72) * bitrate) / rate) + padding;
  return { length, samples: v1 ? 1152 : 576, rate };
}

/** @param {Uint8Array} b */
function id3Size(b) {
  if (b.length < 10 || b[0] !== 0x49 || b[1] !== 0x44 || b[2] !== 0x33) return 0;
  const size = (b[6] << 21) | (b[7] << 14) | (b[8] << 7) | b[9];
  return 10 + size + (b[5] & 0x10 ? 10 : 0);
}

/**
 * Seconds of audio in an MP3, to the millisecond.
 * @param {Uint8Array} bytes
 */
export function mp3Seconds(bytes) {
  let i = id3Size(bytes);
  let seconds = 0;
  let frames = 0;
  while (i < bytes.length) {
    const f = frameAt(bytes, i);
    if (!f) {
      i++;
      continue;
    }
    seconds += f.samples / f.rate;
    frames++;
    i += f.length;
  }
  if (!frames) throw new Error("not an MP3: no audio frames found");
  return Math.round(seconds * 1000) / 1000;
}
