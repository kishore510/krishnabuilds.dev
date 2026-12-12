import { describe, expect, it } from "vitest";
import { GOODNIGHT, checkStory, countWords, loadStories } from "../scripts/story.mjs";

/** A made-up story that passes every check. */
function good() {
  const filler = Array.from({ length: 60 }, (_, i) => `word${i}`).join(" ");
  const scenes = Array.from({ length: 7 }, () => ({ camera: [0, 0, 1], text: [filler, "One more."] }));
  scenes[6].text = [filler, ...GOODNIGHT];
  return { id: "a-story", title: "A Story", description: "About it.", refrain: "One more.", status: "draft", scenes };
}

describe("checkStory", () => {
  it("passes a good story", () => {
    expect(checkStory(good(), "a-story")).toEqual([]);
  });

  it("wants the id to match the folder", () => {
    expect(checkStory(good(), "other").join()).toMatch(/must match its folder/);
  });

  it("keeps stories between 400 and 800 words", () => {
    const s = good();
    s.scenes.forEach((x) => (x.text[0] = "short"));
    expect(checkStory(s).join()).toMatch(/words; a story has 400 to 800/);
  });

  it("wants the refrain at least three times", () => {
    const s = good();
    s.refrain = "Something else.";
    expect(checkStory(s).join()).toMatch(/refrain is said 0 times/);
  });

  it("wants the series goodnight at the end", () => {
    const s = good();
    s.scenes[6].text.pop();
    expect(checkStory(s).join()).toMatch(/series goodnight/);
  });

  it("checks cameras and flags", () => {
    const s = good();
    s.scenes[0].camera = [0, 0, 0];
    s.scenes[1].on = ["Bad Flag"];
    const problems = checkStory(s).join("\n");
    expect(problems).toMatch(/scene 1: camera/);
    expect(problems).toMatch(/scene 2: flag/);
  });
});

describe("countWords", () => {
  it("ignores punctuation on its own", () => {
    expect(countWords("“One, and two,” she says … and.")).toBe(6);
  });
});

describe("the stories in stories/", () => {
  it("all load and pass their checks", () => {
    const stories = loadStories();
    expect(stories.length).toBeGreaterThan(0);
    for (const { svg, css } of stories) {
      expect(svg).toContain("<defs>");
      expect(css.length).toBeGreaterThan(0);
    }
  });
});
