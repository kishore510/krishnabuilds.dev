import { readFileSync } from "node:fs";

import { describe, expect, it } from "vitest";

import { APP_DIR } from "../scripts/story.mjs";
import { AUDIT_PASSED, metadata, opening, privacyFor, QUOTA, SEARCH, searchTitle, setCredits, tagsLength } from "../tools/lib/youtube.mjs";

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

  it("leads a festival story with the festival's search words", () => {
    const own = JSON.parse(readFileSync(`${APP_DIR}stories/sankranti-chinna-kottu/story.json`, "utf8"));
    const { title, tags, description } = metadata(own).snippet;
    expect(title).toBe("సంక్రాంతికి చిన్న కొట్టు | సంక్రాంతి కథ | A Tiny Sankranthi Stall | Sankranthi Story in Telugu");
    expect(tags).toContain("Sankranthi stories");
    // Who gave the ghee is the ending: the words must not tell it.
    expect(`${title} ${description}`).not.toMatch(/ghee|నెయ్యి|నేతి/i);
  });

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

  it("tags a Panchatantra story as Panchatantra tales, not folk tales", () => {
    const tags = metadata({ ...story, series: { id: "panchatantra", part: 3 } }).snippet.tags;
    expect(tags).toContain("Panchatantra tales");
    expect(tags).not.toContain("Telugu folk tales");
    expect(meta.snippet.tags).toContain("Telugu folk tales");
  });

  it("is in Telugu as well as English (the owner's call, 2026-12-18)", () => {
    const d = meta.snippet.description;
    expect(d.startsWith(story.title)).toBe(true);
    expect(d).toContain(`కథ ఇలా మొదలవుతుంది: ${opening(story)}`);
    expect(d).toContain(`నీతి: ${story.moral}`);
    expect(d).toContain("#తెలుగుకథలు");
    const telugu = (d.match(/[\u0C00-\u0C7F]/g) ?? []).length;
    const latin = (d.match(/[A-Za-z]/g) ?? []).length;
    expect(telugu / latin).toBeGreaterThan(0.3);
  });

  it("opens with whole sentences from the first scene", () => {
    const o = opening(story);
    expect(story.scenes[0].te.startsWith(o.replace(/ …$/, ""))).toBe(true);
    expect(o.length).toBeLessThanOrEqual(230);
  });

  it("fits every story's description in YouTube's 5,000 bytes", () => {
    for (const id of ["gaalipatalu", "kobbari-lekka", "kaaki-gudlagooba", "rayala-sabha"]) {
      const s = JSON.parse(readFileSync(`${APP_DIR}stories/${id}/story.json`, "utf8"));
      expect(Buffer.byteLength(metadata(s).snippet.description)).toBeLessThanOrEqual(5000);
    }
  });

  it("is for families, not marked made for kids", () => {
    expect(meta.status.selfDeclaredMadeForKids).toBe(false);
    expect(meta.status.containsSyntheticMedia).toBe(false);
  });

  it("costs what the docs say", () => {
    expect(QUOTA.read * 2 + QUOTA.upload + QUOTA.thumbnail + QUOTA.caption).toBe(2052);
  });
});

describe("setCredits", () => {
  const credit = (/** @type {string} */ who) => `Told in Telugu by computer-made voices (Google Gemini: “Achernar” tells the story; ${who} speak for the people in it).`;
  it("gives a set's voice credits as one sentence, each voice once", () => {
    const one = setCredits([credit("“Iapetus”, “Puck” and “Sadaltager”"), credit("“Umbriel” and “Sadaltager”"), credit("“Puck” and “Charon”")]);
    expect(one).toBe("Told in Telugu by computer-made voices (Google Gemini: “Achernar” tells the stories; “Iapetus”, “Puck”, “Sadaltager”, “Umbriel” and “Charon” speak for the people in them).");
  });
  it("leaves a credit it can't read as it is", () => {
    expect(setCredits(["An ElevenLabs credit.", credit("“Puck” and “Charon”")])).toBe(`An ElevenLabs credit. ${credit("“Puck” and “Charon”")}`);
  });
});

describe("search titles (the owner's call, 2026-12-21)", () => {
  it("leads with the Telugu title and what people search for, in 100 characters", () => {
    expect(metadata(story).snippet.title).toBe("గౌరి హోటల్ | తెలుగు కథలు | Gowri's Hotel | Telugu Stories");
    const crows = JSON.parse(readFileSync(`${APP_DIR}stories/kaaki-gudlagooba/story.json`, "utf8"));
    const t = metadata(crows).snippet.title;
    expect(t.startsWith(`${crows.title} | పంచతంత్ర కథలు`)).toBe(true);
    expect(t).toContain("Panchatantra Stories in Telugu");
    expect(metadata(crows).snippet.tags).toContain("Panchatantra stories in Telugu");
    expect(metadata(crows).snippet.description).toContain("#PanchatantraStories");
  });

  it("drops the English title before the search words, and never passes 100", () => {
    const long = "ఒక చాలా పొడవైన తెలుగు కథ పేరు ఇది నిజంగా చాలా పొడవు";
    const t = searchTitle(long, "A Very Long English Title For This Story Indeed", SEARCH.tenali);
    expect(t.length).toBeLessThanOrEqual(100);
    expect(t).toContain("Tenali Ramakrishna Stories in Telugu");
    expect(searchTitle("x", "y", SEARCH.panchatantra, "8")).toBe("x | 8 పంచతంత్ర కథలు | y | Panchatantra Stories in Telugu");
  });
});

it("setCredits puts older ElevenLabs narrators after the Gemini voices", () => {
  const gemini = (n, v) => `Told in Telugu by computer-made voices (Google Gemini: “${n}” tells the story; “${v}” speaks for the people in it).`;
  const c = setCredits([gemini("Achernar", "Orus"), "Told in Telugu by a computer-made voice (ElevenLabs, voice “Nalini”).", gemini("Kore", "Leda")]);
  expect(c).toBe("Told in Telugu by computer-made voices (Google Gemini: “Achernar” and “Kore” tell the stories; “Orus” and “Leda” speak for the people in them. ElevenLabs: “Nalini” tells some of them).");
});
