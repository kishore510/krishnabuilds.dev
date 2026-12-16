// @ts-check
// Kathalu's Worker: serves the built site (dist/, via the ASSETS binding) and
// a tiny listen counter, the same pattern as Story Maps' reads and Arcade's
// plays. Every story's count is one JSON blob under the key "kathalu-listens"
// in Story Maps' reads namespace (story-maps-count), so no new namespace was
// needed and Story Maps' own key ("reads") is never touched. Fine for hobby
// traffic: the read-modify-write is not atomic, so two plays at the same
// instant can lose one.
//
// Routes:
//   GET  /api/listens       -> { "<id>": n } (stories with a count only), cached 30 s
//   POST /api/listen/<id>   -> counts one play of the story, returns { id, count }
// <id> must be a story page on the site (404 otherwise, KV untouched), so a
// new story needs no Worker change. Writes are rate-limited per client IP
// (429, KV untouched). Anything else is the static site (and dist/404.html).
// Nothing about who played is stored: the IP is only the rate limit's key.

// Not exported: Cloudflare takes every named export of a Worker for an entry point.
const KEY = "kathalu-listens";
const ROUTE = /^\/api\/listen\/([a-z0-9](?:[a-z0-9-]{0,62}[a-z0-9])?)$/;
// Paths at the top level that are not stories.
const NOT_STORIES = new Set(["themes", "series", "about", "fonts", "api"]);

/**
 * @typedef {{
 *   ASSETS: { fetch(request: Request | URL | string, init?: RequestInit): Promise<Response> },
 *   LISTEN_COUNTS: { get(key: string): Promise<string | null>, put(key: string, value: string): Promise<void> },
 *   LISTEN_LIMITER: { limit(options: { key: string }): Promise<{ success: boolean }> },
 * }} Env
 */

/** @param {unknown} body @param {ResponseInit} [init] */
function json(body, init = {}) {
  return new Response(JSON.stringify(body), { ...init, headers: { "content-type": "application/json", ...init.headers } });
}

/** @param {Env} env @returns {Promise<Record<string, number>>} */
async function readCounts(env) {
  const raw = await env.LISTEN_COUNTS.get(KEY);
  return raw ? JSON.parse(raw) : {};
}

/** Is there a story page at /<id>/? @param {Env} env @param {string} id @param {string} origin */
async function isStory(env, id, origin) {
  if (NOT_STORIES.has(id)) return false;
  const res = await env.ASSETS.fetch(new URL(`/${id}/`, origin));
  return res.ok;
}

/** @param {string} id @param {Request} request @param {Env} env */
async function listen(id, request, env) {
  const ip = request.headers.get("cf-connecting-ip") || "unknown";
  const { success } = await env.LISTEN_LIMITER.limit({ key: ip });
  if (!success) return new Response("Too many requests", { status: 429, headers: { "retry-after": "60" } });
  if (!(await isStory(env, id, request.url))) return new Response("Not found", { status: 404 });
  const counts = await readCounts(env);
  const count = (Object.hasOwn(counts, id) ? counts[id] : 0) + 1;
  counts[id] = count;
  await env.LISTEN_COUNTS.put(KEY, JSON.stringify(counts));
  return json({ id, count });
}

export default {
  /** @param {Request} request @param {Env} env */
  async fetch(request, env) {
    const { pathname } = new URL(request.url);
    if (pathname === "/api/listens") {
      if (request.method !== "GET") return new Response("Method not allowed", { status: 405, headers: { allow: "GET" } });
      // A short cache is fine: a friendly counter, not a ledger.
      return json(await readCounts(env), { headers: { "cache-control": "public, max-age=30" } });
    }
    if (pathname.startsWith("/api/")) {
      const match = pathname.match(ROUTE);
      if (!match) return new Response("Not found", { status: 404 });
      if (request.method !== "POST") return new Response("Method not allowed", { status: 405, headers: { allow: "POST" } });
      return listen(match[1], request, env);
    }
    return env.ASSETS.fetch(request);
  },
};
