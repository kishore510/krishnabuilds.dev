import { describe, expect, it } from "vitest";

import { loadStories } from "../scripts/story.mjs";
import { latinFor, namesIn, translit } from "../scripts/translit.mjs";

describe("translit", () => {
  it("spells the plan's example the easy way", () => {
    expect(translit("ఇంత కొద్ది నీళ్లతో పంట ఎలా బతుకుతుంది")).toBe("Inta koddi neellato panta ela batukutundi");
  });

  it("writes long vowels doubled, except a long a ending a longer word", () => {
    expect(translit("రాత్రి")).toBe("Raatri");
    expect(translit("మీరు ఊరు")).toBe("Meeru ooru");
    expect(translit("చాలా")).toBe("Chaala");
    // ఆ ("that") stays "aa", so it doesn't read as the English "a".
    expect(translit("ఆ రోజు")).toBe("Aa roju");
  });

  it("says the anusvara n or m by the letter after it", () => {
    expect(translit("పంట రంగు")).toBe("Panta rangu");
    expect(translit("సంబరం సంవత్సరం")).toBe("Sambaram samvatsaram");
  });

  it("doubles letters, aspirates and joined letters", () => {
    expect(translit("పచ్చని")).toBe("Pacchani");
    expect(translit("బుద్ధి")).toBe("Buddhi");
    expect(translit("లక్ష్మి")).toBe("Lakshmi");
    expect(translit("విజ్ఞానం")).toBe("Vignaanam");
    expect(translit("కృష్ణ")).toBe("Krishna");
    expect(translit("భయం ఘుమఘుమ")).toBe("Bhayam ghumaghuma");
  });

  it("keeps punctuation, capitalises sentences and quotes, not who said it", () => {
    expect(translit('"అదేంటి?" అని నవ్వారు. ఆ రోజు...')).toBe('"Adenti?" ani navvaaru. Aa roju...');
    expect(translit('"ఊ... ఊ..." కొమ్మల')).toBe('"Oo... oo..." Kommala');
    expect(translit("౧౨ రోజులు।")).toBe("12 rojulu.");
  });

  it("uses a story's own spelling for a word and the rest of it", () => {
    const words = { "సోముల": "Somula", "గోదావరి": "Godavari" };
    expect(translit("సోములు సోములూ సోములుతో గోదావరిలో", { words })).toBe("Somulu Somuloo Somuluto Godavarilo");
  });

  it("capitalises the names in the English text", () => {
    const names = namesIn(["Once there lived old Veerayya Tata.", "\"Wait and see,\" said Veerayya."]);
    expect(names).toEqual(["veerayya", "tata"]);
    expect(translit("వీరయ్యకు తాత", { names })).toBe("Veerayyaku taata");
  });

  it("leaves no Telugu letters in any story", () => {
    for (const { story } of loadStories()) {
      const lat = latinFor(story);
      for (const text of [...story.scenes.map((s) => s.te), ...story.cues.map((c) => c[2]), story.title, story.moral]) {
        expect(lat(text)).not.toMatch(/[ఀ-౿]/);
      }
    }
  });
});
