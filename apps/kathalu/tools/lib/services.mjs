// @ts-check
// The three services the pipeline calls. Keys come from the environment and
// never enter the repo: GEMINI_API_KEY for Gemini, SARVAM_API_KEY for Sarvam
// (in a cloud session the proxy may add Sarvam's key itself).

import { readFileSync } from "node:fs";
import { setTimeout as sleep } from "node:timers/promises";

const GEMINI = "https://generativelanguage.googleapis.com/v1beta/models";
export const IMAGE_MODEL = "gemini-3.1-flash-image";
export const TTS_MODEL = "gemini-3.8-flash-tts";
export const STT_MODEL = "saarika:v2.5";
export const ANIMATE_MODEL = "gemini-omni-1.2-flash";

function geminiKey() {
  const key = process.env.GEMINI_API_KEY;
  if (!key) throw new Error("Set GEMINI_API_KEY in the environment (never in the repo).");
  return key;
}

/**
 * Successful Gemini requests this run, by model: what was paid for (a 429 is
 * refused, not charged). `pnpm story make` prints it for the owner's bill.
 * @type {Record<string, number>}
 */
export const calls = {};

/** What one request costs in pence, about, from the owner's bills (December 2026). @type {Record<string, number>} */
export const PRICES = { [IMAGE_MODEL]: 5, [TTS_MODEL]: 2, [ANIMATE_MODEL]: 45 };

/**
 * The money: `spent` in pence so far on this story (kept by tools/story.mjs
 * in the work folder), and `limit`, the owner's budget. With a limit, a
 * request that would pass it is not sent.
 * @type {{ spent: number, limit: number, waiting: number, save: (model: string) => void }}
 */
export const money = { spent: 0, limit: Infinity, waiting: 0, save: () => {} };

/** Sends one paid request, inside the budget. @template T @param {string} model @param {() => Promise<T>} send @returns {Promise<T>} */
export async function paying(model, send) {
  const price = PRICES[model] ?? 0;
  if (money.spent + money.waiting + price > money.limit)
    throw new Error(`Stopped at the budget: about £${(money.spent / 100).toFixed(2)} of £${(money.limit / 100).toFixed(2)} spent on this story, and the next request is about ${price}p. Ask the owner before going on.`);
  const paid = () => {
    money.spent += price;
    calls[model] = (calls[model] ?? 0) + 1;
    money.save(model);
  };
  money.waiting += price;
  try {
    const got = await send();
    paid();
    return got;
  } catch (e) {
    // Answered with nothing in it: counted, since it may be on the bill.
    if (/** @type {{ paid?: boolean }} */ (e).paid) paid();
    throw e;
  } finally {
    money.waiting -= price;
  }
}

/** How long to wait after a 429 (Gemini's per-minute limit), and how often. */
export const RATE_WAIT_MS = 65000;
export const RATE_TRIES = 8;

/** A paid Gemini request. @param {string} model @param {unknown} body */
const gemini = (model, body) => paying(model, () => ask(model, body));

/** @param {string} model @param {unknown} body */
async function ask(model, body) {
  let res;
  let json;
  for (let attempt = 1; ; attempt++) {
    res = await fetch(`${GEMINI}/${model}:generateContent`, {
      method: "POST",
      headers: { "content-type": "application/json", "x-goog-api-key": geminiKey() },
      body: JSON.stringify(body),
    });
    json = await res.json();
    // A 429 is the per-minute limit: wait it out here, so a whole story can
    // be painted or recorded in one command. Past RATE_TRIES it is likely the
    // day's quota, or the credit has run out.
    if (res.status !== 429 || attempt >= RATE_TRIES) break;
    console.log(`  ${model}: Gemini's per-minute limit (429, not charged); waiting ${RATE_WAIT_MS / 1000} s, try ${attempt + 1} of ${RATE_TRIES}`);
    await sleep(RATE_WAIT_MS);
  }
  if (!res.ok) throw new Error(`${model}: ${res.status} ${JSON.stringify(json).slice(0, 400)}${res.status === 429 ? " (still 429 after waiting: the day's quota, or the credit, may be used up)" : ""}`);
  /** @type {{ inlineData?: { mimeType: string, data: string }, text?: string }[]} */
  const parts = json.candidates?.[0]?.content?.parts ?? [];
  const data = parts.find((p) => p.inlineData)?.inlineData;
  if (!data) throw Object.assign(new Error(`${model} sent nothing back: ${JSON.stringify(json).slice(0, 400)}`), { paid: true });
  return { mime: data.mimeType, bytes: Buffer.from(data.data, "base64"), text: parts.map((p) => p.text ?? "").join("") };
}

/**
 * A painting, 16:9, from a prompt and reference pictures (paths).
 * @param {string} prompt @param {string[]} refs
 */
export async function paint(prompt, refs) {
  const parts = [
    ...refs.map((path) => ({ inlineData: { mimeType: path.endsWith(".png") ? "image/png" : "image/jpeg", data: readFileSync(path).toString("base64") } })),
    { text: prompt },
  ];
  return gemini(IMAGE_MODEL, {
    contents: [{ parts }],
    generationConfig: { responseModalities: ["IMAGE"], imageConfig: { aspectRatio: "16:9" } },
  });
}

/** Speech, as a WAV, from the direction and text in one prompt. @param {string} prompt @param {string} voice */
export async function speak(prompt, voice) {
  const out = await gemini(TTS_MODEL, {
    contents: [{ parts: [{ text: prompt }] }],
    generationConfig: { responseModalities: ["AUDIO"], speechConfig: { voiceConfig: { prebuiltVoiceConfig: { voiceName: voice } } } },
  });
  // Some replies are raw 16-bit PCM (audio/L16); give those a WAV header.
  return asWav(out);
}

/**
 * Speech with several voices, as a WAV: each line read by its speaker
 * (Gemini multi-speaker TTS, 2 to 10 speakers a request). This model takes no
 * direction with it, so only the words go in.
 * @param {{ who: string, text: string }[]} lines @param {Record<string, string>} voices speaker to voice; two at least
 */
export async function speakLines(lines, voices) {
  const out = await gemini(TTS_MODEL, {
    contents: [{ parts: lines.map((l) => ({ text: l.text, speechMetadata: { speaker: l.who } })) }],
    generationConfig: {
      responseModalities: ["AUDIO"],
      speechConfig: {
        multiSpeakerVoiceConfig: {
          speakerVoiceConfigs: Object.entries(voices).map(([speaker, voiceName]) => ({ speaker, voiceConfig: { prebuiltVoiceConfig: { voiceName } } })),
        },
      },
    },
  });
  return asWav(out);
}

/**
 * An 8 second clip, MP4 with its own sound, from a picture and a prompt
 * (Gemini Omni, which takes only the Interactions API). The usage is what it
 * cost in tokens. A 429 is Gemini's per-minute limit: wait and ask again.
 * @param {Buffer} image @param {string} mime @param {string} prompt
 * @returns {Promise<{ bytes: Buffer, usage: Record<string, number> }>}
 */
export const animate = (image, mime, prompt) => paying(ANIMATE_MODEL, () => askClip(image, mime, prompt));

/** @param {Buffer} image @param {string} mime @param {string} prompt */
async function askClip(image, mime, prompt) {
  const res = await fetch("https://generativelanguage.googleapis.com/v1beta/interactions", {
    method: "POST",
    headers: { "content-type": "application/json", "x-goog-api-key": geminiKey() },
    body: JSON.stringify({
      model: ANIMATE_MODEL,
      input: [
        { type: "image", data: image.toString("base64"), mime_type: mime },
        { type: "text", text: prompt },
      ],
      response_modalities: ["video"],
    }),
  });
  const json = await res.json();
  if (!res.ok) throw Object.assign(new Error(`${ANIMATE_MODEL}: ${res.status} ${JSON.stringify(json).slice(0, 400)}`), { status: res.status });
  /** @type {{ type?: string, data?: string }[]} */
  const content = (json.steps ?? []).flatMap((/** @type {{ content?: unknown[] }} */ s) => s.content ?? []);
  const video = content.find((c) => c.type === "video" && c.data);
  if (!video?.data) throw Object.assign(new Error(`${ANIMATE_MODEL} sent no video back: ${JSON.stringify(json).slice(0, 400)}`), { paid: true });
  return { bytes: Buffer.from(video.data, "base64"), usage: json.usage ?? {} };
}

/** @param {{ mime: string, bytes: Buffer }} out */
function asWav(out) {
  if (out.bytes.subarray(0, 4).toString() === "RIFF") return out.bytes;
  const rate = Number(/rate=(\d+)/.exec(out.mime)?.[1] ?? 24000);
  return wav(out.bytes, rate);
}

/** A WAV header on 16-bit mono PCM. @param {Buffer} pcm @param {number} rate */
function wav(pcm, rate) {
  const h = Buffer.alloc(44);
  h.write("RIFF", 0);
  h.writeUInt32LE(36 + pcm.length, 4);
  h.write("WAVEfmt ", 8);
  h.writeUInt32LE(16, 16);
  h.writeUInt16LE(1, 20);
  h.writeUInt16LE(1, 22);
  h.writeUInt32LE(rate, 24);
  h.writeUInt32LE(rate * 2, 28);
  h.writeUInt16LE(2, 32);
  h.writeUInt16LE(16, 34);
  h.write("data", 36);
  h.writeUInt32LE(pcm.length, 40);
  return Buffer.concat([h, pcm]);
}

/** What was said in a short WAV (30 s at most), in Telugu. @param {Buffer} wavBytes */
export async function transcribe(wavBytes) {
  const form = new FormData();
  form.append("file", new Blob([new Uint8Array(wavBytes)], { type: "audio/wav" }), "piece.wav");
  form.append("model", STT_MODEL);
  form.append("language_code", "te-IN");
  /** @type {Record<string, string>} */
  const headers = {};
  if (process.env.SARVAM_API_KEY) headers["api-subscription-key"] = process.env.SARVAM_API_KEY;
  const res = await fetch("https://api.sarvam.ai/speech-to-text", { method: "POST", headers, body: form });
  const json = await res.json();
  if (!res.ok) throw new Error(`Sarvam: ${res.status} ${JSON.stringify(json).slice(0, 300)}${res.status === 403 ? " (set SARVAM_API_KEY)" : ""}`);
  return String(json.transcript ?? "");
}
