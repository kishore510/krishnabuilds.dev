// @ts-check
// Records a story's narration with a speech service, once, ahead of time.
// Run it on your own machine, never in CI: it reads the service's key from
// your environment (or from apps/blanketby/.env.local, which git ignores)
// and the key is never written anywhere.
//
//   pnpm narrate samples [story-id]
//       The first two scenes in every voice of every service you have a key
//       for, to .work/voices/ (ignored by git), to listen to and pick from.
//   pnpm narrate <story-id> <service> <voice>
//       Records the whole story: stories/<id>/narration/01.mp3 and on, and
//       narration.json with each scene's length. Commit both.
//   pnpm narrate <story-id>
//       Records again only the scenes whose text changed, in the same voice.
//
// Keys: ELEVENLABS_API_KEY; OPENAI_API_KEY; AZURE_SPEECH_KEY and
// AZURE_SPEECH_REGION. Services and voices are in scripts/voices.mjs.

import { existsSync, mkdirSync, readFileSync, rmSync, writeFileSync } from "node:fs";

import { mp3Seconds } from "./mp3.mjs";
import { APP_DIR, loadStoryFile, sceneFile, sceneHash } from "./story.mjs";
import { SERVICES } from "./voices.mjs";

if (existsSync(`${APP_DIR}.env.local`)) process.loadEnvFile(`${APP_DIR}.env.local`);
const env = process.env;

/** @param {string} msg @returns {never} */
function stop(msg) {
  console.error(msg);
  process.exit(1);
}

/** @param {string} name */
function service(name) {
  const s = SERVICES[name];
  if (!s) stop(`unknown service ${JSON.stringify(name)}; use one of: ${Object.keys(SERVICES).join(", ")}`);
  const missing = s.env.filter((k) => !env[k]);
  if (missing.length) stop(`${name} needs ${missing.join(" and ")} in your environment or in .env.local`);
  return s;
}

const [what = "", ...rest] = process.argv.slice(2);
if (!what) stop("usage: pnpm narrate samples [story-id] | pnpm narrate <story-id> [service voice]");

if (what === "samples") {
  const story = loadStoryFile(rest[0] ?? "moss-lights-the-lanterns");
  const lines = story.scenes.slice(0, 2).flatMap((s) => s.text);
  const out = `${APP_DIR}.work/voices/`;
  mkdirSync(out, { recursive: true });
  let made = 0;
  for (const [name, s] of Object.entries(SERVICES)) {
    if (s.env.some((k) => !env[k])) {
      console.log(`${name}: skipped, no ${s.env.join(" / ")}`);
      continue;
    }
    for (const voice of s.samples) {
      const audio = await s.synth(lines, { service: name, voice, model: s.model }, env);
      const file = `${name}-${voice}.mp3`;
      writeFileSync(out + file, audio);
      console.log(`${name}: ${file} (${mp3Seconds(audio).toFixed(1)} s)`);
      made++;
    }
    console.log(`  terms: ${s.terms}`);
  }
  if (!made) stop("No keys found, so no samples. Set at least one service's key (see the top of this file).");
  console.log(`Saved to .work/voices/. Pick one, then: pnpm narrate ${story.id} <service> <voice>`);
} else {
  const story = loadStoryFile(what);
  const dir = `${APP_DIR}stories/${story.id}/narration/`;
  const jsonPath = `${dir}narration.json`;
  /** @type {import("./story.mjs").Narration | null} */
  const old = existsSync(jsonPath) ? JSON.parse(readFileSync(jsonPath, "utf8")) : null;
  const [serviceName = old?.service, voiceName = old?.voice] = rest;
  if (!serviceName || !voiceName) stop(`no narration yet for ${story.id}: say which voice, as pnpm narrate ${story.id} <service> <voice>`);
  const s = service(serviceName);
  const voice = { service: serviceName, voice: voiceName, model: s.model };

  mkdirSync(dir, { recursive: true });
  const scenes = [];
  for (const [i, scene] of story.scenes.entries()) {
    const file = sceneFile(i);
    const hash = sceneHash(voice, scene);
    const kept = old?.scenes[i];
    if (kept && kept.hash === hash && existsSync(dir + file)) {
      scenes.push(kept);
      continue;
    }
    const audio = await s.synth(scene.text, voice, env);
    writeFileSync(dir + file, audio);
    const seconds = mp3Seconds(audio);
    console.log(`scene ${i + 1}: ${seconds.toFixed(1)} s`);
    scenes.push({ file, seconds, hash });
  }
  // Recordings for scenes the story no longer has.
  for (let i = story.scenes.length; i < (old?.scenes.length ?? 0); i++) rmSync(dir + sceneFile(i), { force: true });

  const narration = { ...voice, credit: `Read by a computer voice from ${s.label}.`, scenes };
  writeFileSync(jsonPath, `${JSON.stringify(narration, null, 2)}\n`);
  const total = scenes.reduce((sum, r) => sum + r.seconds, 0);
  console.log(`${story.id}: ${Math.round(total / 6) / 10} minutes of narration in stories/${story.id}/narration/`);
}
