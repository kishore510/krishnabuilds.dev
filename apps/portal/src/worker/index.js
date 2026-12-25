/* global Response, URL */
// Serves the portal's static site, plus a play counter for Swara Slide.
// The count is one number in the arcade's KV namespace, under its own key,
// so it never touches the arcade's 'counts' blob. Nothing about the player is stored.
//
//   GET  /api/swara/plays -> { count }
//   POST /api/swara/plays -> adds one, returns { count }; same-origin and rate limited
const KEY = 'swara-plays';
const read = async (env) => Number(await env.PLAY_COUNTS.get(KEY)) || 0;
const json = (body, status = 200) =>
  new Response(JSON.stringify(body), {
    status,
    headers: { 'content-type': 'application/json', 'cache-control': 'no-store' },
  });

export default {
  async fetch(request, env) {
    const url = new URL(request.url);
    if (url.pathname !== '/api/swara/plays') return env.ASSETS.fetch(request);
    if (request.method === 'GET') return json({ count: await read(env) });
    if (request.method !== 'POST') return json({ error: 'method' }, 405);
    if (request.headers.get('origin') !== url.origin) return json({ error: 'origin' }, 403);
    const ip = request.headers.get('cf-connecting-ip') || 'unknown';
    const { success } = await env.PLAY_LIMITER.limit({ key: ip });
    if (!success) return json({ error: 'busy' }, 429);
    const count = (await read(env)) + 1;
    await env.PLAY_COUNTS.put(KEY, String(count));
    return json({ count });
  },
};
