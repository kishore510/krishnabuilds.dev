import { describe, expect, it } from "vitest";

import { loadStories, problems } from "../scripts/story.mjs";

describe("stories", () => {
  it("every story passes its checks", () => {
    expect(() => loadStories()).not.toThrow();
  });

  it("captions fall inside the narration and scenes cover it in order", () => {
    for (const { story } of loadStories()) {
      const last = story.cues[story.cues.length - 1];
      expect(last[1]).toBeLessThanOrEqual(story.narration.seconds + 0.5);
      expect(story.scenes[0].t).toBe(0);
    }
  });

  it("catches a scene out of order and a missing picture", () => {
    const [{ story, dir }] = loadStories();
    const broken = JSON.parse(JSON.stringify(story));
    broken.scenes[2].t = 1;
    broken.scenes[3].img = "nope.jpg";
    const found = problems(broken, dir).join("\n");
    expect(found).toMatch(/scene 3: starts at 1, out of order/);
    expect(found).toMatch(/scene 4: picture img\/nope.jpg is missing/);
  });
});
