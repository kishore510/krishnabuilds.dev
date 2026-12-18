import { readFileSync } from "node:fs";

import { describe, expect, it } from "vitest";

import { APP_DIR } from "../scripts/story.mjs";
import { AUDIT_PASSED, metadata, privacyFor, QUOTA, tagsLength } from "../tools/lib/youtube.mjs";

const story = JSON.parse(readFileSync(`${APP_DIR}stories/gowri-hotel/story.json`, "utf8"));

describe("privacy", () => {
  // Flip only in the same reviewed PR as AUDIT_PASSED, once Google's API
  // audit has passed (see tools/lib/youtube.mjs and docs/decisions.md).
  it("is locked to private until the audit passes", () => {
    expect(AUDIT_PASSED).toBe(false);
    expect(privacyFor()).toBe("private");
    expect(() => privacyFor("public")).toThrow(/locked to private/);
    expect(() => privacyFor("unlisted")).toThrow(/locked to private/);
    expect(metadata(story).status.privacyStatus).toBe("private");
    expect(() => metadata(story, { privacy: "public" })).toThrow(/locked to private/);
  });

  it("stays private by default after the audit, and refuses a made-up value", () => {
    expect(privacyFor(undefined, true)).toBe("private");
    expect(privacyFor("public", true)).toBe("public");
    expect(() => privacyFor("everyone", true)).toThrow(/one of/);
  });
});

describe("metadata", () => {
  const meta = metadata(story);

  it("fits YouTube's limits", () => {
    expect(meta.snippet.title.length).toBeLessThanOrEqual(100);
    expect(Buffer.byteLength(meta.snippet.description)).toBeLessThanOrEqual(5000);
    expect(tagsLength(meta.snippet.tags)).toBeLessThanOrEqual(500);
    expect(`${meta.snippet.title}${meta.snippet.description}`).not.toMatch(/[<>]/);
  });

  it("names the story both ways, links back, and says what is AI-made", () => {
    expect(meta.snippet.title).toContain("Gowri's Hotel");
    expect(meta.snippet.title).toContain("గౌరి హోటల్");
    expect(meta.snippet.description).toContain("https://kathalu.krishnabuilds.dev/gowri-hotel/");
    expect(meta.snippet.description).toContain("computer-made");
    expect(meta.snippet.description).toContain("AI-generated");
    expect(meta.snippet.defaultAudioLanguage).toBe("te");
    expect(meta.snippet.description).toContain("Telugu Kathala Mandapam");
    expect(meta.snippet.tags).toContain("Telugu Kathala Mandapam");
  });

  it("is for families, not marked made for kids", () => {
    expect(meta.status.selfDeclaredMadeForKids).toBe(false);
    expect(meta.status.containsSyntheticMedia).toBe(false);
  });

  it("costs what the docs say", () => {
    expect(QUOTA.read * 2 + QUOTA.upload + QUOTA.thumbnail + QUOTA.caption).toBe(2052);
  });
});
