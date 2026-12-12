import { describe, expect, it } from "vitest";
import { frameAt, mp3Seconds } from "../scripts/mp3.mjs";

/** n silent MPEG 1 Layer III frames, 128 kbps at 44.1 kHz (417 bytes each). */
function frames(n) {
  const one = new Uint8Array(417);
  one.set([0xff, 0xfb, 0x90, 0x00]);
  const out = new Uint8Array(417 * n);
  for (let i = 0; i < n; i++) out.set(one, i * 417);
  return out;
}

describe("mp3Seconds", () => {
  it("adds up the frames", () => {
    expect(frameAt(frames(1), 0)).toEqual({ length: 417, samples: 1152, rate: 44100 });
    expect(mp3Seconds(frames(100))).toBeCloseTo((100 * 1152) / 44100, 3);
  });

  it("skips an ID3 tag and stray bytes", () => {
    const tag = new Uint8Array([0x49, 0x44, 0x33, 4, 0, 0, 0, 0, 0, 5, 1, 2, 3, 4, 5]);
    const audio = frames(10);
    const all = new Uint8Array(tag.length + 3 + audio.length);
    all.set(tag);
    all.set([1, 2, 3], tag.length);
    all.set(audio, tag.length + 3);
    expect(mp3Seconds(all)).toBeCloseTo((10 * 1152) / 44100, 3);
  });

  it("reads MPEG 2 frames, as at 24 kHz", () => {
    // MPEG 2, 96 kbps, 24 kHz: 72 * 96000 / 24000 = 288 bytes of 576 samples.
    const f = new Uint8Array(288);
    f.set([0xff, 0xf3, 0xa4, 0x00]);
    expect(frameAt(f, 0)).toEqual({ length: 288, samples: 576, rate: 24000 });
  });

  it("refuses something that is not an MP3", () => {
    expect(() => mp3Seconds(Uint8Array.from("not audio at all", (c) => c.charCodeAt(0)))).toThrow(/not an MP3/);
  });
});
