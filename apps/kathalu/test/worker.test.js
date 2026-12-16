import { beforeEach, describe, expect, it } from "vitest";

import worker from "../worker/index.js";

const KEY = "kathalu-listens";

/** @type {Map<string, string>} */
let kv;
let allow = true;
let writes = 0;
const env = {
  // Only /chillu-kunda/ is a story page here.
  ASSETS: { fetch: async (/** @type {URL | Request} */ r) => new Response("page", { status: new URL(r instanceof Request ? r.url : r).pathname === "/chillu-kunda/" ? 200 : 404 }) },
  LISTEN_COUNTS: {
    get: async (/** @type {string} */ k) => kv.get(k) ?? null,
    put: async (/** @type {string} */ k, /** @type {string} */ v) => {
      writes++;
      kv.set(k, v);
    },
  },
  LISTEN_LIMITER: { limit: async () => ({ success: allow }) },
};
/** @param {string} path @param {string} [method] */
const call = (path, method = "GET") => worker.fetch(new Request(`https://kathalu.test${path}`, { method }), env);

beforeEach(() => {
  kv = new Map([["reads", '{"ramayana":5}']]);
  allow = true;
  writes = 0;
});

describe("listen counter", () => {
  it("starts empty and counts plays", async () => {
    expect(await (await call("/api/listens")).json()).toEqual({});
    expect(await (await call("/api/listen/chillu-kunda", "POST")).json()).toEqual({ id: "chillu-kunda", count: 1 });
    await call("/api/listen/chillu-kunda", "POST");
    const res = await call("/api/listens");
    expect(await res.json()).toEqual({ "chillu-kunda": 2 });
    expect(res.headers.get("cache-control")).toBe("public, max-age=30");
  });

  it("keeps to its own key and never touches Story Maps' reads", async () => {
    await call("/api/listen/chillu-kunda", "POST");
    expect([...kv.keys()].sort()).toEqual([KEY, "reads"]);
    expect(kv.get("reads")).toBe('{"ramayana":5}');
  });

  it("refuses stories that aren't there, other pages and bad ids, without writing", async () => {
    for (const path of ["/api/listen/no-such-story", "/api/listen/about", "/api/listen/themes", "/api/listen/Bad_Id", "/api/other"]) {
      expect((await call(path, "POST")).status).toBe(404);
    }
    expect(writes).toBe(0);
  });

  it("rate-limits and takes only POST for a listen and GET for the counts", async () => {
    allow = false;
    expect((await call("/api/listen/chillu-kunda", "POST")).status).toBe(429);
    expect((await call("/api/listen/chillu-kunda")).status).toBe(405);
    expect((await call("/api/listens", "POST")).status).toBe(405);
    expect(writes).toBe(0);
  });

  it("serves everything else from the site", async () => {
    expect(await (await call("/chillu-kunda/")).text()).toBe("page");
  });
});
