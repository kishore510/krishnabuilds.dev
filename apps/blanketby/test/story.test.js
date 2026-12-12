import { describe, expect, it } from "vitest";
import { GOODNIGHT, checkNarration, checkShelf, checkStory, countWords, loadStories, sceneFile, sceneHash } from "../scripts/story.mjs";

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
    for (const { svg, css, cover } of stories) {
      expect(svg).toContain("<defs>");
      expect(css.length).toBeGreaterThan(0);
      expect(cover).toMatch(/^<svg /);
    }
  });

  it("each cover's ids are its own, as the shelf shows them all on one page", () => {
    const ids = loadStories().flatMap(({ cover }) => [...cover.matchAll(/ id="([^"]+)"/g)].map((m) => m[1]));
    expect(new Set(ids).size).toBe(ids.length);
  });
});

describe("checkShelf", () => {
  it("wants every story on the shelf once", () => {
    expect(checkShelf(["a", "b"], ["b", "a"])).toEqual([]);
    expect(checkShelf(["a", "a"], ["a"])).toEqual(["a is on the shelf twice"]);
    expect(checkShelf(["a"], ["a", "b"])).toEqual(["b is in stories/ but not on the shelf"]);
    expect(checkShelf(["a", "c"], ["a"])).toEqual(["c is on the shelf but not in stories/"]);
    expect(checkShelf({}, [])).toHaveLength(1);
  });
});

describe("checkNarration", () => {
  const voice = { service: "openai", voice: "sage", model: "gpt-4o-mini-tts" };
  /** Narration that matches good(). */
  function narrated(story) {
    return { ...voice, credit: "Read by a computer voice.", scenes: story.scenes.map((s, i) => ({ file: sceneFile(i), seconds: 30, hash: sceneHash(voice, s) })) };
  }

  it("passes narration that matches the story", () => {
    const story = good();
    expect(checkNarration(story, narrated(story))).toEqual([]);
  });

  it("names files 01.mp3 and on", () => {
    expect(sceneFile(0)).toBe("01.mp3");
    expect(sceneFile(11)).toBe("12.mp3");
  });

  it("finds a scene whose text changed since it was recorded", () => {
    const story = good();
    const narration = narrated(story);
    story.scenes[2].text = [...story.scenes[2].text, "A new line."];
    expect(checkNarration(story, narration)).toEqual(["scene 3: the text changed since it was recorded"]);
  });

  it("finds a change of voice, a missing scene and a missing file", () => {
    const story = good();
    const narration = { ...narrated(story), voice: "fable" };
    expect(checkNarration(story, narration)).toHaveLength(7);
    const short = narrated(story);
    short.scenes.pop();
    expect(checkNarration(story, short)).toEqual(["6 recordings for 7 scenes"]);
    expect(checkNarration(story, narrated(story), (f) => f !== "04.mp3")).toEqual(["scene 4: 04.mp3 is missing"]);
  });

  it("needs a credit", () => {
    const story = good();
    expect(checkNarration(story, { ...narrated(story), credit: "" })).toEqual(["credit is missing"]);
  });
});
