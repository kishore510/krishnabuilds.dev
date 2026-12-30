// @ts-check
// Uploading a story's video to Kathalu's YouTube channel, with the YouTube
// Data API v3. Not part of the build. The OAuth client and refresh token come
// from the environment (YOUTUBE_CLIENT_ID, YOUTUBE_CLIENT_SECRET,
// YOUTUBE_REFRESH_TOKEN) and never enter the repo or the output.
//
// What it costs: no money and no Gemini credit. YouTube counts API "units"
// against a free daily quota of 10,000 a project: an upload is about 1,600,
// a thumbnail 50, a caption track 400, a read 1. So about four stories a day.
//
// The pure parts (metadata, the confirmation code, the privacy guard) are
// tested in test/youtube.test.js; tools/story.mjs runs the steps.

import { createHash } from "node:crypto";
import { closeSync, openSync, readFileSync, readSync, statSync } from "node:fs";
import { setTimeout as sleep } from "node:timers/promises";

import { latinFor } from "../../scripts/translit.mjs";
import { THEMES } from "../../scripts/story.mjs";

/** @typedef {import("../../scripts/story.mjs").Story} Story */

const ORIGIN = "https://kathalu.krishnabuilds.dev";
const TOKEN_URL = "https://oauth2.googleapis.com/token";
const API = "https://www.googleapis.com/youtube/v3";
const UPLOAD = "https://www.googleapis.com/upload/youtube/v3";

/** YouTube's quota units for each call, and the free daily allowance. */
export const QUOTA = { upload: 1600, thumbnail: 50, caption: 400, read: 1, update: 50, delete: 50, daily: 10000 };

// ---------------------------------------------------------------------------
// Privacy: LOCKED TO PRIVATE.
//
// An app Google has not audited can only upload private videos (YouTube
// forces them private anyway), and the owner wants every upload private
// until that audit passes. To change this, ALL of these, in one reviewed PR:
//   1. Google's API audit has passed (say when, in docs/decisions.md);
//   2. set AUDIT_PASSED to true here;
//   3. change the test in test/youtube.test.js that holds it false.
// Even then an upload stays private unless --privacy=unlisted or public is
// given. There is no environment variable or flag that skips this.
// ---------------------------------------------------------------------------
export const AUDIT_PASSED = false;
const PRIVACIES = ["private", "unlisted", "public"];

/**
 * The privacy an upload gets: private, unless the audit has passed and
 * another was asked for. Throws rather than quietly ignore an ask.
 * @param {string} [asked]
 * @param {boolean} [audited]
 */
export function privacyFor(asked = "private", audited = AUDIT_PASSED) {
  if (!PRIVACIES.includes(asked)) throw new Error(`privacy is one of ${PRIVACIES.join(", ")}`);
  if (asked !== "private" && !audited)
    throw new Error("Uploads are locked to private until Google's API audit passes (see AUDIT_PASSED in tools/lib/youtube.mjs).");
  return asked;
}

/** Text YouTube accepts in a title or description: no < or >. @param {string} s */
const clean = (s) => s.replace(/[<>]/g, "").trim();

/** The length YouTube counts for tags: a tag with a space is quoted. @param {string[]} tags */
export const tagsLength = (tags) => tags.reduce((n, t) => n + t.length + (t.includes(" ") ? 2 : 0), 0) + Math.max(0, tags.length - 1);

/** The tag that says what kind of tale a series' stories are. */
const SERIES_TAG = /** @type {Record<string, string>} */ ({ tenali: "Tenali Ramakrishna tales", panchatantra: "Panchatantra tales" });

/**
 * What people type into YouTube to find each kind of tale (the owner checked
 * YouTube's own suggestions, 2026-12-21): the Telugu and the English, for the
 * title, the description's first line, the tags and the hashtags. Search is
 * how a new channel is found, so these lead the title after the story's own
 * name.
 */
export const SEARCH = /** @type {Record<string, { te: string, en: string, tags: string[], hash: string }>} */ ({
  panchatantra: {
    te: "పంచతంత్ర కథలు",
    en: "Panchatantra Stories in Telugu",
    tags: ["Panchatantra stories in Telugu", "Panchatantra telugu stories", "Panchatantra kathalu", "Panchatantra neethi kathalu", "పంచతంత్ర కథలు", "నీతి కథలు"],
    hash: "#పంచతంత్రకథలు #PanchatantraStories",
  },
  tenali: {
    te: "తెనాలి రామకృష్ణ కథలు",
    en: "Tenali Ramakrishna Stories in Telugu",
    tags: ["Tenali Ramakrishna stories in Telugu", "Tenali Raman stories", "Tenali Ramakrishna kathalu", "తెనాలి రామకృష్ణ కథలు", "Tenali Rama comedy stories"],
    hash: "#తెనాలిరామకృష్ణ #TenaliRamakrishna",
  },
  "": {
    te: "తెలుగు కథలు",
    en: "Telugu Stories",
    tags: ["Telugu stories", "Telugu kathalu", "Telugu village stories", "palle kathalu", "తెలుగు కథలు", "నీతి కథలు"],
    hash: "#పల్లెకథలు #TeluguVillageStories",
  },
});

/**
 * A story for a festival leads with the festival's own search words, and
 * `titleEn` spells it as people type it (Sankranthi, with "th").
 * @type {Record<string, { te: string, en: string, tags: string[], hash: string, titleEn: string }>}
 */
const FESTIVAL = {
  "sankranti-chinna-kottu": {
    te: "సంక్రాంతి కథ",
    en: "Sankranthi Story in Telugu",
    titleEn: "A Tiny Sankranthi Stall",
    tags: ["Sankranthi story in Telugu", "Sankranthi stories", "Sankranthi kathalu", "సంక్రాంతి కథలు", "Telugu village stories", "palle kathalu", "తెలుగు కథలు"],
    hash: "#సంక్రాంతి #Sankranthi #పల్లెకథలు",
  },
};

/**
 * A search-first title (the owner's call, 2026-12-21): the Telugu title, the
 * kind of tale as people search for it, then the English title where it
 * fits, all within YouTube's 100 characters.
 * @param {string} te @param {string} en @param {{ te: string, en: string }} kind @param {string} [count] how many stories, for a set: "3" makes "3 పంచతంత్ర కథలు"
 */
export function searchTitle(te, en, kind, count = "") {
  const k = count ? `${count} ${kind.te}` : kind.te;
  const tries = [`${te} | ${k} | ${en} | ${kind.en}`, `${te} | ${k} | ${kind.en}`, `${te} | ${k} | ${en}`, `${te} | ${kind.en}`, `${te} | ${en}`];
  return clean(tries.find((t) => t.length <= 100) ?? te).slice(0, 100);
}

/** Series whose tag stands in place of "Telugu folk tales" (the owner's call for Panchatantra, 2026-12-18). */
const NOT_FOLK = new Set(["panchatantra"]);

/**
 * The first sentences of the story's first scene, for the description: a
 * Telugu taste of the story that gives nothing away. The owner has read it.
 * @param {Story} story
 */
export function opening(story, max = 220) {
  const sentences = story.scenes[0].te.match(/[^.!?]+[.!?]+["”]?\s*/g) ?? [story.scenes[0].te];
  let out = "";
  for (const s of sentences) {
    if (out && out.length + s.length > max) return `${out.trim()} …`;
    out += s;
  }
  return out.trim();
}

/**
 * A story's title, description and tags, written for families and grown-up
 * listeners, not only children.
 * @param {Story} story
 * @param {{ privacy?: string, audited?: boolean }} [opts]
 */
export function metadata(story, opts = {}) {
  const lat = latinFor(story);
  const url = `${ORIGIN}/${story.id}/`;
  const festival = FESTIVAL[story.id];
  const kind = festival ?? SEARCH[story.series?.id ?? ""] ?? SEARCH[""];
  const title = searchTitle(story.title, festival?.titleEn ?? story.titleEn, kind);
  const themes = story.themes.map((t) => THEMES.find((x) => x.id === t)?.titleEn).filter(Boolean);
  const description = clean(
    [
      `${story.title} · ${story.titleEn}\n${kind.te} | ${kind.en} | నీతి కథలు | Telugu Moral Stories`,
      `కథ ఇలా మొదలవుతుంది: ${opening(story)}`,
      story.summary,
      story.description,
      `A story from ${story.place}.`,
      `నీతి: ${story.moral}\nThe moral: ${lat(story.moral)}`,
      `ప్రతి మాటను తెలుగులో, ఇంగ్లీష్ అక్షరాల్లో, ఇంగ్లీష్‌లో చదువుతూ వినండి: ${url}\nListen with every word in Telugu, in English letters and in English: ${url}`,
      "తెలుగు ఉపశీర్షికల కోసం CC నొక్కండి; తెలుగు చదవలేని వారి కోసం కింద ఇంగ్లీష్ అక్షరాలు కూడా ఉంటాయి.\nTurn on captions (CC) for the Telugu, with English letters underneath, for those who speak Telugu but don't read it.",
      `తెలుగు కథల మండపం: చెప్పి వినిపించే తెలుగు కథలు. ఎక్కడ ఉన్నా కుటుంబమంతా కలిసి వినడానికి, చిన్నప్పుడు విన్న కథలు మళ్లీ గుర్తు చేసుకోవడానికి. ప్రతి వారం ఒక కొత్త కథ.\nTelugu Kathala Mandapam: Telugu stories told aloud, for families wherever they live, for children who hear too little Telugu told well, and for grown-ups who miss the stories they grew up with. A new story every week, here and at ${ORIGIN}`,
      `గొంతులు కంప్యూటర్‌తో చేసినవి, బొమ్మలు AI తో గీసినవి. ప్రతి తెలుగు మాటనూ రికార్డు చేసే ముందు ఒకరు చదివి సరిచూశారు.\n${story.narration.credit} The pictures are AI-generated. Every Telugu word is read by a person before it is recorded.`,
      `#తెలుగుకథలు ${kind.hash} #TeluguStories #TeluguKathalu`,
    ].join("\n\n"),
  );
  const wanted = [
    ...kind.tags,
    "Telugu stories",
    "Telugu kathalu",
    ...(NOT_FOLK.has(story.series?.id ?? "") ? [] : ["Telugu folk tales"]),
    "Telugu audio story",
    "Telugu story for family",
    "Telugu moral stories",
    "Telugu bedtime stories",
    // What kind of tale: the series' own name where it has one.
    SERIES_TAG[story.series?.id ?? ""] ?? "village tales",
    "Telugu Kathala Mandapam",
    "తెలుగు కథల మండపం",
    story.titleEn,
    story.title,
    ...themes.map((t) => `${t} stories`),
  ];
  /** @type {string[]} */
  const tags = [];
  for (const t of wanted.map(clean)) if (!tags.includes(t) && tagsLength([...tags, t]) <= 500) tags.push(t);
  return {
    snippet: { title, description, tags, categoryId: "24", defaultLanguage: "te", defaultAudioLanguage: "te" },
    status: {
      privacyStatus: privacyFor(opts.privacy, opts.audited),
      selfDeclaredMadeForKids: false,
      // YouTube's "altered or synthetic content" label is for realistic
      // content a viewer could mistake for real people or events. Painted
      // storybook scenes and a storyteller's voice are neither (the owner's
      // call, 2026-12-18); the description still says the voices are
      // computer-made and the pictures AI-generated.
      containsSyntheticMedia: false,
      embeddable: true,
      license: "youtube",
    },
  };
}

/**
 * The stories' voice credits as one sentence: where each is the usual
 * Gemini line, one narrator line and every other voice once, with any older
 * ElevenLabs narrator after it; otherwise each different credit in turn.
 * @param {string[]} list
 */
export function setCredits(list) {
  const lines = [...new Set(list)];
  const re = /^Told in Telugu by computer-made voices \(Google Gemini: “([^”]+)” tells the story(?:; (.+) speaks? for the people in it)?\)\.$/;
  const eleven = lines.flatMap((c) => /^Told in Telugu by a computer-made voice \(ElevenLabs, voice “([^”]+)”\)\.$/.exec(c)?.[1] ?? []);
  const parsed = lines.filter((c) => !c.includes("(ElevenLabs, voice “")).map((c) => re.exec(c));
  if (lines.length < 2 || !parsed.length || parsed.some((m) => !m)) return lines.join(" ");
  const narrators = [...new Set(parsed.map((m) => m?.[1] ?? ""))];
  const others = [...new Set(parsed.flatMap((m) => [...(m?.[2] ?? "").matchAll(/“([^”]+)”/g)].map((x) => x[1])))].filter((v) => !narrators.includes(v));
  const q = (/** @type {string[]} */ vs) => vs.map((v) => `“${v}”`);
  const join = (/** @type {string[]} */ vs) => (vs.length < 2 ? vs.join("") : `${vs.slice(0, -1).join(", ")} and ${vs.at(-1)}`);
  const tell = `${join(q(narrators))} ${narrators.length > 1 ? "tell" : "tells"} the stories`;
  const speak = others.length ? `; ${join(q(others))} ${others.length > 1 ? "speak" : "speaks"} for the people in them` : "";
  return `Told in Telugu by computer-made voices (Google Gemini: ${tell}${speak}${eleven.length ? `. ElevenLabs: ${join(q(eleven))} ${eleven.length > 1 ? "tell" : "tells"} some of them` : ""}).`;
}

/**
 * A set's title, description and tags (docs/kathalu/plan.md, "Story sets"):
 * one video of three linked stories, with chapters so viewers can skip to
 * any of them. Telugu as well as English, as a single story's.
 * @param {import("./set.mjs").StorySet} set
 * @param {Story[]} stories in the set's order
 * @param {{ t: number, id: string, line: string }[]} chapters
 * @param {{ privacy?: string, audited?: boolean, kind?: string }} [opts]
 */
export function setMetadata(set, stories, chapters, opts = {}) {
  const series = [...new Set(stories.map((s) => s.series?.id ?? ""))];
  const kind = series.length === 1 ? (SEARCH[series[0]] ?? SEARCH[""]) : SEARCH[""];
  const count = `${stories.length}`;
  const title = searchTitle(set.title, set.titleEn, kind, count);
  const credits = setCredits(stories.map((s) => s.narration.credit));
  const description = clean(
    [
      `${set.title} · ${set.titleEn}\n${count} ${kind.te} | ${count} ${kind.en} | ${set.search ? `${set.search.te} | ${set.search.en} | ` : ""}నీతి కథలు | Telugu Moral Stories`,
      `${set.about.te}\n${set.about.en}`,
      `కథలు · Chapters\n${chapters.map((c) => c.line).join("\n")}`,
      ...stories.map((s) => {
        const lat = latinFor(s);
        return `${s.title} · ${s.titleEn}\n${s.summary}\nనీతి: ${s.moral}\nThe moral: ${lat(s.moral)}\n${ORIGIN}/${s.id}/`;
      }),
      "ప్రతి కథనూ తెలుగులో, ఇంగ్లీష్ అక్షరాల్లో, ఇంగ్లీష్‌లో చదువుతూ వినండి: పైన ఉన్న లింకులు.\nListen to each story with every word in Telugu, in English letters and in English at the links above.",
      "తెలుగు ఉపశీర్షికల కోసం CC నొక్కండి; తెలుగు చదవలేని వారి కోసం కింద ఇంగ్లీష్ అక్షరాలు కూడా ఉంటాయి.\nTurn on captions (CC) for the Telugu, with English letters underneath, for those who speak Telugu but don't read it.",
      `తెలుగు కథల మండపం: చెప్పి వినిపించే తెలుగు కథలు. ఎక్కడ ఉన్నా కుటుంబమంతా కలిసి వినడానికి, చిన్నప్పుడు విన్న కథలు మళ్లీ గుర్తు చేసుకోవడానికి.\nTelugu Kathala Mandapam: Telugu stories told aloud, for families wherever they live, for children who hear too little Telugu told well, and for grown-ups who miss the stories they grew up with. More at ${ORIGIN}`,
      `గొంతులు కంప్యూటర్‌తో చేసినవి, బొమ్మలు AI తో గీసినవి. ప్రతి తెలుగు మాటనూ రికార్డు చేసే ముందు ఒకరు చదివి సరిచూశారు.\n${credits} The pictures are AI-generated. Every Telugu word is read by a person before it is recorded.`,
      `#తెలుగుకథలు ${kind.hash} #TeluguStories #TeluguKathalu`,
    ].join("\n\n"),
  );
  const themes = [...new Set(stories.flatMap((s) => s.themes))].map((t) => THEMES.find((x) => x.id === t)?.titleEn).filter(Boolean);
  const wanted = [
    ...(set.search?.tags ?? []),
    ...kind.tags,
    "Telugu stories",
    "Telugu kathalu",
    ...(series.every((x) => NOT_FOLK.has(x)) ? [] : ["Telugu folk tales"]),
    "Telugu audio story",
    "Telugu story for family",
    "Telugu moral stories",
    "Telugu bedtime stories",
    ...series.map((x) => SERIES_TAG[x] ?? "village tales"),
    "Telugu Kathala Mandapam",
    "తెలుగు కథల మండపం",
    set.titleEn,
    set.title,
    ...stories.flatMap((s) => [s.titleEn, s.title]),
    ...themes.map((t) => `${t} stories`),
  ];
  /** @type {string[]} */
  const tags = [];
  for (const t of wanted.map(clean)) if (!tags.includes(t) && tagsLength([...tags, t]) <= 500) tags.push(t);
  return {
    snippet: { title, description, tags, categoryId: "24", defaultLanguage: "te", defaultAudioLanguage: "te" },
    status: { privacyStatus: privacyFor(opts.privacy, opts.audited), selfDeclaredMadeForKids: false, containsSyntheticMedia: false, embeddable: true, license: "youtube" },
  };
}

/** A file's SHA-256, in pieces, so a big video isn't read into memory at once. @param {string} path */
function fileHash(path) {
  const h = createHash("sha256");
  const fd = openSync(path, "r");
  const buf = Buffer.alloc(1 << 20);
  try {
    for (let n; (n = readSync(fd, buf, 0, buf.length, null)) > 0; ) h.update(buf.subarray(0, n));
  } finally {
    closeSync(fd);
  }
  return h.digest("hex");
}

/**
 * The code the owner confirms an upload with: from the exact metadata and
 * the exact files, so a change to any of them needs a fresh confirmation.
 * @param {unknown} meta
 * @param {string[]} files
 */
export function confirmCode(meta, files) {
  return createHash("sha256")
    .update(JSON.stringify(meta))
    .update(files.map(fileHash).join(","))
    .digest("hex")
    .slice(0, 8);
}

// --- The service --------------------------------------------------------

/** @param {string} name */
function env(name) {
  const v = process.env[name];
  if (!v) throw new Error(`Set ${name} in the environment (never in the repo).`);
  return v;
}

/** A failed response, as a sentence without anything secret in it. @param {Response} res @param {string} what */
async function failure(res, what) {
  let why = "";
  try {
    const j = await res.json();
    why = j.error?.message ?? j.error_description ?? j.error ?? "";
    const reason = j.error?.errors?.[0]?.reason;
    if (reason) why = `${why} (${reason})`;
  } catch {
    /* not JSON */
  }
  return new Error(`${what} failed: HTTP ${res.status}${why ? `: ${why}` : ""}`);
}

/** An access token from the refresh token. Free: not counted against the quota. */
export async function accessToken() {
  const res = await fetch(TOKEN_URL, {
    method: "POST",
    headers: { "content-type": "application/x-www-form-urlencoded" },
    body: new globalThis.URLSearchParams({
      client_id: env("YOUTUBE_CLIENT_ID"),
      client_secret: env("YOUTUBE_CLIENT_SECRET"),
      refresh_token: env("YOUTUBE_REFRESH_TOKEN"),
      grant_type: "refresh_token",
    }),
  });
  if (!res.ok) throw await failure(res, "Getting an access token");
  const j = await res.json();
  return { token: /** @type {string} */ (j.access_token), scope: /** @type {string} */ (j.scope ?? ""), expiresIn: /** @type {number} */ (j.expires_in) };
}

/** The channel the token uploads to. 1 unit. @param {string} token */
export async function myChannel(token) {
  const res = await fetch(`${API}/channels?part=snippet,status&mine=true`, { headers: { authorization: `Bearer ${token}` } });
  if (!res.ok) throw await failure(res, "channels.list");
  const c = (await res.json()).items?.[0];
  if (!c) throw new Error("The token has no YouTube channel.");
  return { id: /** @type {string} */ (c.id), title: /** @type {string} */ (c.snippet.title), longUploads: /** @type {string} */ (c.status?.longUploadsStatus ?? "unknown") };
}

/**
 * Replaces a video's title, description, tags and category (videos.update,
 * part=snippet, 50 units). Privacy and everything else stay as they are.
 * @param {string} token @param {string} videoId @param {ReturnType<typeof metadata>["snippet"]} snippet
 */
export async function updateSnippet(token, videoId, snippet) {
  const res = await fetch(`${API}/videos?part=snippet`, {
    method: "PUT",
    headers: { authorization: `Bearer ${token}`, "content-type": "application/json" },
    body: JSON.stringify({ id: videoId, snippet }),
  });
  if (!res.ok) throw await failure(res, "videos.update");
}

/** A video's privacy and processing, to check an upload. 1 unit. @param {string} token @param {string} videoId */
export async function videoStatus(token, videoId) {
  const res = await fetch(`${API}/videos?part=status,snippet,processingDetails&id=${encodeURIComponent(videoId)}`, { headers: { authorization: `Bearer ${token}` } });
  if (!res.ok) throw await failure(res, "videos.list");
  const v = (await res.json()).items?.[0];
  if (!v) throw new Error(`No video ${videoId} on the channel.`);
  return { title: v.snippet.title, privacy: v.status.privacyStatus, upload: v.status.uploadStatus, madeForKids: v.status.madeForKids ?? v.status.selfDeclaredMadeForKids ?? "not reported yet", processing: v.processingDetails?.processingStatus };
}

const CHUNK = 32 * 256 * 1024; // 8 MiB, a multiple of 256 KiB as YouTube asks

/**
 * A resumable upload (videos.insert, about 1,600 units): start a session,
 * then send the file in 8 MiB pieces, asking where to carry on after a
 * dropped connection.
 * @param {string} token
 * @param {string} file
 * @param {unknown} meta
 * @param {(sent: number, size: number) => void} [progress]
 * @returns {Promise<string>} the video's id
 */
export async function uploadVideo(token, file, meta, progress = () => {}) {
  const size = statSync(file).size;
  const start = await fetch(`${UPLOAD}/videos?uploadType=resumable&part=snippet,status`, {
    method: "POST",
    headers: { authorization: `Bearer ${token}`, "content-type": "application/json; charset=UTF-8", "x-upload-content-type": "video/mp4", "x-upload-content-length": String(size) },
    body: JSON.stringify(meta),
  });
  if (!start.ok) throw await failure(start, "Starting the upload");
  const session = start.headers.get("location");
  if (!session) throw new Error("The upload session came back without a location.");

  const fd = openSync(file, "r");
  try {
    let sent = 0;
    let retries = 0;
    for (;;) {
      const n = Math.min(CHUNK, size - sent);
      const buf = Buffer.alloc(n);
      readSync(fd, buf, 0, n, sent);
      /** @type {Response} */
      let res;
      try {
        res = await fetch(session, { method: "PUT", headers: { "content-length": String(n), "content-range": `bytes ${sent}-${sent + n - 1}/${size}` }, body: buf });
      } catch (e) {
        if (++retries > 5) throw e;
        await sleep(2000 * retries);
        sent = await uploadedSoFar(session, size);
        continue;
      }
      if (res.status === 200 || res.status === 201) {
        progress(size, size);
        return /** @type {string} */ ((await res.json()).id);
      }
      if (res.status === 308) {
        const range = res.headers.get("range");
        sent = range ? Number(range.split("-")[1]) + 1 : 0;
        retries = 0;
        progress(sent, size);
        continue;
      }
      if (res.status >= 500 && ++retries <= 5) {
        await sleep(2000 * retries);
        sent = await uploadedSoFar(session, size);
        continue;
      }
      throw await failure(res, "Uploading");
    }
  } finally {
    closeSync(fd);
  }
}

/** How much of a resumable upload YouTube has. @param {string} session @param {number} size */
async function uploadedSoFar(session, size) {
  const res = await fetch(session, { method: "PUT", headers: { "content-length": "0", "content-range": `bytes */${size}` } });
  if (res.status !== 308) throw await failure(res, "Asking where the upload got to");
  const range = res.headers.get("range");
  return range ? Number(range.split("-")[1]) + 1 : 0;
}

/** The thumbnail, a JPEG under 2 MB (thumbnails.set, 50 units). @param {string} token @param {string} videoId @param {string} jpeg */
export async function setThumbnail(token, videoId, jpeg) {
  const res = await fetch(`${UPLOAD}/thumbnails/set?videoId=${encodeURIComponent(videoId)}&uploadType=media`, {
    method: "POST",
    headers: { authorization: `Bearer ${token}`, "content-type": "image/jpeg" },
    body: readFileSync(jpeg),
  });
  if (!res.ok) throw await failure(res, "thumbnails.set");
}

/**
 * A caption track from a SubRip file (captions.insert, 400 units).
 * @param {string} token @param {string} videoId @param {string} srt @param {{ language: string, name: string }} track
 */
export async function insertCaptions(token, videoId, srt, track) {
  const boundary = `kathalu${Date.now()}`;
  const body = Buffer.concat([
    Buffer.from(`--${boundary}\r\ncontent-type: application/json; charset=UTF-8\r\n\r\n${JSON.stringify({ snippet: { videoId, language: track.language, name: track.name, isDraft: false } })}\r\n`),
    Buffer.from(`--${boundary}\r\ncontent-type: application/octet-stream\r\n\r\n`),
    readFileSync(srt),
    Buffer.from(`\r\n--${boundary}--\r\n`),
  ]);
  const res = await fetch(`${UPLOAD}/captions?uploadType=multipart&part=snippet`, {
    method: "POST",
    headers: { authorization: `Bearer ${token}`, "content-type": `multipart/related; boundary=${boundary}` },
    body,
  });
  if (!res.ok) throw await failure(res, "captions.insert");
  return /** @type {string} */ ((await res.json()).id);
}

/** Deletes a video (videos.delete, 50 units; needs the youtube.force-ssl scope). @param {string} token @param {string} videoId */
export async function deleteVideo(token, videoId) {
  const res = await fetch(`${API}/videos?id=${encodeURIComponent(videoId)}`, { method: "DELETE", headers: { authorization: `Bearer ${token}` } });
  if (res.status !== 204) throw await failure(res, "videos.delete");
}
