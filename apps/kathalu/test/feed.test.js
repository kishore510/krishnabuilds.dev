import { describe, expect, it } from "vitest";

import { duration, feedXml, rssDate } from "../scripts/feed.mjs";
import { SITE, siteProblems } from "../scripts/site.mjs";
import { loadStories } from "../scripts/story.mjs";

const all = loadStories().map((s) => s.story);
const xml = feedXml(all, { origin: "https://k.example", title: "K & co", description: "Tales <told>", bytes: () => 1234 });

describe("podcast feed", () => {
  it("has every story as an episode, newest first", () => {
    const items = xml.split("<item>").slice(1);
    expect(items).toHaveLength(all.length);
    expect(items[0]).toContain(`<itunes:episode>${all[0].number}</itunes:episode>`);
    expect(items[0]).toContain(`<enclosure url="https://k.example/${all[0].id}/narration.mp3" length="1234" type="audio/mpeg"/>`);
    expect(items[0]).toContain(`<guid isPermaLink="true">https://k.example/${all[0].id}/</guid>`);
  });

  it("escapes text and leaves out the owner without an email", () => {
    expect(xml).toContain("<title>K &amp; co</title>");
    expect(xml).toContain("Tales &lt;told&gt;");
    expect(xml).not.toContain("itunes:owner");
    expect(feedXml(all, { origin: "https://k.example", title: "K", description: "D", bytes: () => 1, email: "a@b.co" })).toContain("<itunes:email>a@b.co</itunes:email>");
  });

  it("writes durations and dates the way podcast apps read them", () => {
    expect(duration(100.15)).toBe("1:40");
    expect(duration(725)).toBe("12:05");
    expect(duration(3723)).toBe("1:02:03");
    expect(rssDate("2026-12-13")).toBe("Sun, 13 Dec 2026 12:00:00 GMT");
  });
});

describe("site settings", () => {
  it("are valid as committed", () => {
    expect(siteProblems(SITE)).toEqual([]);
  });

  it("catch a whole snippet, a wrong link and a bad contact", () => {
    expect(siteProblems({ analytics: "<script defer>", whatsapp: "https://chat.whatsapp.com/x", contact: "me" })).toHaveLength(3);
    expect(siteProblems({ analytics: "0123456789abcdef0123456789abcdef", whatsapp: "https://whatsapp.com/channel/0029Va", contact: "hi@example.com" })).toEqual([]);
  });
});
