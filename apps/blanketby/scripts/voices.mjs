// @ts-check
// The speech services the narration script can use, and the voices to try
// in a sample. Each one turns a scene's lines into MP3 bytes. Keys come only
// from the environment of the machine running the script (never the repo or
// CI); see scripts/narrate.mjs.

/** @typedef {{ service: string, voice: string, model: string }} Voice */

/** How every voice is asked to read: a bedtime story, slow and soft. */
export const READING =
  "Read this as a bedtime story to a sleepy toddler: slow, soft and warm, close to a whisper but clear. " +
  "Leave gentle pauses between sentences. Never excited, never loud.";

/**
 * @type {Record<string, {
 *   label: string,
 *   env: string[],
 *   model: string,
 *   samples: string[],
 *   terms: string,
 *   synth: (lines: string[], voice: Voice, env: Record<string, string | undefined>) => Promise<Uint8Array>,
 * }>}
 */
export const SERVICES = {
  elevenlabs: {
    label: "ElevenLabs (elevenlabs.io)",
    env: ["ELEVENLABS_API_KEY"],
    // v4 reads audio tags such as [warmly]; the stories were recorded this way.
    model: "eleven_v4",
    // Eleanor Grace (the voice the stories use), Beth and Grandfather Joe: warm storytellers.
    samples: ["U1xXYn8cDFT02st4a5oq", "8N2ng9i2uiUWqstgmWlH", "0lp4RIz96WD1RUtvEu3Q"],
    terms: "Publishing needs a paid plan (the free plan needs an elevenlabs.io credit and is non-commercial only).",
    async synth(lines, voice, env) {
      const res = await fetch(
        `https://api.elevenlabs.io/v1/text-to-speech/${encodeURIComponent(voice.voice)}?output_format=mp3_44100_128`,
        {
          method: "POST",
          headers: { "xi-api-key": env.ELEVENLABS_API_KEY ?? "", "content-type": "application/json", accept: "audio/mpeg" },
          body: JSON.stringify({
            text: `[warmly] ${lines.join("\n\n")}`,
            model_id: voice.model,
          }),
        },
      );
      return bytes(res, "ElevenLabs");
    },
  },

  openai: {
    label: "OpenAI",
    env: ["OPENAI_API_KEY"],
    model: "gpt-4o-mini-tts",
    samples: ["sage", "fable", "shimmer"],
    terms: "Allowed, but listeners must be told the voice is AI-generated (the cover says so).",
    async synth(lines, voice, env) {
      const res = await fetch("https://api.openai.com/v1/audio/speech", {
        method: "POST",
        headers: { authorization: `Bearer ${env.OPENAI_API_KEY ?? ""}`, "content-type": "application/json" },
        body: JSON.stringify({ model: voice.model, voice: voice.voice, input: lines.join("\n\n"), instructions: READING, response_format: "mp3" }),
      });
      return bytes(res, "OpenAI");
    },
  },

  azure: {
    label: "Microsoft Azure",
    env: ["AZURE_SPEECH_KEY", "AZURE_SPEECH_REGION"],
    model: "neural",
    samples: ["en-GB-LibbyNeural", "en-GB-SoniaNeural", "en-GB-OllieMultilingualNeural"],
    terms: "Allowed on a paid (standard) tier; follow Microsoft's code of conduct and say the voice is synthetic.",
    async synth(lines, voice, env) {
      const region = env.AZURE_SPEECH_REGION ?? "";
      if (!/^[a-z0-9]+$/.test(region)) throw new Error("AZURE_SPEECH_REGION must be a region name, such as uksouth");
      const said = lines.map(xml).join('<break time="700ms"/>');
      const ssml =
        `<speak version="1.0" xml:lang="en-GB" xmlns="http://www.w3.org/2001/10/synthesis">` +
        `<voice name="${xml(voice.voice)}"><prosody rate="-18%" pitch="-2%">${said}</prosody></voice></speak>`;
      const res = await fetch(`https://${region}.tts.speech.microsoft.com/cognitiveservices/v1`, {
        method: "POST",
        headers: {
          "ocp-apim-subscription-key": env.AZURE_SPEECH_KEY ?? "",
          "content-type": "application/ssml+xml",
          "x-microsoft-outputformat": "audio-24khz-96kbitrate-mono-mp3",
          "user-agent": "blanketby-narrate",
        },
        body: ssml,
      });
      return bytes(res, "Azure");
    },
  },
};

/** @param {string} text */
function xml(text) {
  return text.replaceAll("&", "&amp;").replaceAll("<", "&lt;").replaceAll(">", "&gt;").replaceAll('"', "&quot;");
}

/** @param {Response} res @param {string} who */
async function bytes(res, who) {
  if (!res.ok) {
    // The body can say why (a bad voice, no credit left); it never holds the key.
    const why = (await res.text().catch(() => "")).slice(0, 300);
    throw new Error(`${who} said ${res.status}: ${why}`);
  }
  return new Uint8Array(await res.arrayBuffer());
}
