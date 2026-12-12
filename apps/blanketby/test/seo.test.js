import { describe, expect, it } from "vitest";
import { headTags, ldScript, robots, sitemap, storyLd } from "../scripts/seo.mjs";

describe("seo", () => {
  it("lists every page in the sitemap", () => {
    const xml = sitemap(["/", "/moss-lights-the-lanterns/"]);
    expect(xml).toContain("<loc>https://blanketby.krishnabuilds.dev/</loc>");
    expect(xml).toContain("<loc>https://blanketby.krishnabuilds.dev/moss-lights-the-lanterns/</loc>");
  });

  it("lets robots in and points them at the sitemap", () => {
    expect(robots()).toContain("Allow: /");
    expect(robots()).toContain("Sitemap: https://blanketby.krishnabuilds.dev/sitemap.xml");
  });

  it("escapes titles and keeps JSON-LD inside its script", () => {
    const tags = headTags({ path: "/a/", title: 'A "b" <c>', description: "d", ld: { name: "</script>" } });
    expect(tags).toContain('content="A &quot;b&quot; &lt;c&gt;"');
    expect(tags).toContain('<link rel="canonical" href="https://blanketby.krishnabuilds.dev/a/">');
    expect(ldScript({ name: "</script>" })).not.toContain("</script><");
    expect(tags.match(/<\/script>/g)).toHaveLength(1);
  });

  it("describes a story for young children", () => {
    expect(storyLd({ id: "a", title: "A", description: "B" })).toMatchObject({ "@type": "ShortStory", url: "https://blanketby.krishnabuilds.dev/a/", typicalAgeRange: "1-4" });
  });
});
