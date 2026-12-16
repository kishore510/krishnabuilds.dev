// @ts-check
// Telugu in easy English letters, for listeners who understand Telugu but
// can't read the script: "ఇంత కొద్ది నీళ్లతో పంట ఎలా బతుకుతుంది" becomes
// "inta koddi neellato panta ela batukutundi". Not a scholarly scheme: no
// marks over letters, the dental and retroflex t and d are written alike,
// long i and u are "ee" and "oo", long a is "aa" (but "a" at the end of a
// word), and long e and o are plain "e" and "o".
//
// A story can set the spelling of a word, or the start of one, in its
// `translit` field ({ "వీరయ్య": "Veerayya" }); the longest match wins and
// the rest of the word is spelled as usual ("వీరయ్యకు" → "Veerayyaku").
// A word that starts the way a name in the story's English text does is
// given that name's capital letter. Runs at build time only.

/** @type {Record<string, string>} */
const VOWEL = { "అ": "a", "ఆ": "aa", "ఇ": "i", "ఈ": "ee", "ఉ": "u", "ఊ": "oo", "ఋ": "ri", "ౠ": "ree", "ఌ": "li", "ఎ": "e", "ఏ": "e", "ఐ": "ai", "ఒ": "o", "ఓ": "o", "ఔ": "au" };

/** @type {Record<string, string>} */
const SIGN = { "ా": "aa", "ి": "i", "ీ": "ee", "ు": "u", "ూ": "oo", "ృ": "ri", "ౄ": "ree", "ె": "e", "ే": "e", "ై": "ai", "ొ": "o", "ో": "o", "ౌ": "au" };

/** @type {Record<string, string>} */
const CONSONANT = {
  "క": "k", "ఖ": "kh", "గ": "g", "ఘ": "gh", "ఙ": "n",
  "చ": "ch", "ఛ": "chh", "జ": "j", "ఝ": "jh", "ఞ": "n",
  "ట": "t", "ఠ": "th", "డ": "d", "ఢ": "dh", "ణ": "n",
  "త": "t", "థ": "th", "ద": "d", "ధ": "dh", "న": "n",
  "ప": "p", "ఫ": "ph", "బ": "b", "భ": "bh", "మ": "m",
  "య": "y", "ర": "r", "ఱ": "r", "ల": "l", "ళ": "l", "వ": "v",
  "శ": "sh", "ష": "sh", "స": "s", "హ": "h", "ౘ": "ch", "ౙ": "j",
};

const VIRAMA = "్";
const ANUSVARA = "ం";
// Before these, the anusvara is said "n"; before the rest, and at the end of
// a word, "m" (పంట panta, రంగు rangu; సంబరం sambaram, సంవత్సరం samvatsaram).
const N_BEFORE = new Set([..."కఖగఘఙచఛజఝఞటఠడఢణతథదధన"]);
/** @type {Record<string, string>} */
const OTHER = { "ః": "h", "ఁ": "", "ఽ": "", "ౕ": "", "ౖ": "", "‌": "", "‍": "", "।": ".", "॥": "." };
for (let d = 0; d < 10; d++) OTHER[String.fromCharCode(0x0c66 + d)] = String(d);

// Words that carry a sentence on past a quote: "..." ani, antoo, annaadu.
const SAID = /^(ani|ante|antoo|andi|annaadu|annaaru|antaadu|antundi|antaaru)$/;

/** Is this character part of a Telugu word? @param {string | undefined} c */
const telugu = (c) => !!c && c >= "ఀ" && c <= "౿";

/** One Telugu word (no spaces), letter by letter. @param {string} word */
function spell(word) {
  let out = "";
  const ch = [...word];
  for (let i = 0; i < ch.length; i++) {
    const c = ch[i];
    const next = ch[i + 1];
    if (c in CONSONANT) {
      let lat = CONSONANT[c];
      if (next === VIRAMA) {
        const after = ch[i + 2];
        if (c === "జ" && after === "ఞ") {
          // జ్ఞ: "gn", as in vignanam.
          out += "gn";
          i += 2;
          out += vowelAfter(ch, i);
          i += vowelLen(ch, i);
          continue;
        }
        // A doubled "ch", "sh" or "th" doubles only its first letter: cch, not chch.
        if (after && CONSONANT[after] === lat && lat.length > 1) lat = lat[0];
        out += lat;
        i++;
        continue;
      }
      out += lat + vowelAfter(ch, i);
      i += vowelLen(ch, i);
    } else if (c in VOWEL) out += VOWEL[c];
    else if (c in SIGN) out += SIGN[c];
    else if (c === ANUSVARA) out += N_BEFORE.has(/** @type {string} */ (next)) ? "n" : "m";
    else if (c === VIRAMA) continue;
    else if (c in OTHER) out += OTHER[c];
    else out += c;
  }
  // A long a at the end of a word is written short (ela, not elaa), except
  // in a short word, so ఆ stays "aa" and doesn't read as the English "a".
  return out.length > 3 ? out.replace(/aa$/, "a") : out;
}

/** The vowel a consonant at i is said with. @param {string[]} ch @param {number} i */
const vowelAfter = (ch, i) => (ch[i + 1] in SIGN ? SIGN[ch[i + 1]] : "a");
/** How many characters that vowel sign took. @param {string[]} ch @param {number} i */
const vowelLen = (ch, i) => (ch[i + 1] in SIGN ? 1 : 0);

/** Capital first letter. @param {string} s */
const cap = (s) => s.charAt(0).toUpperCase() + s.slice(1);

/**
 * The names in a story's English text: capitalised words that don't start a
 * sentence or a quote, lower case. @param {string[]} english
 */
export function namesIn(english) {
  const names = new Set();
  for (const text of english) {
    for (const m of text.matchAll(/[A-Za-z]+/g)) {
      const before = text.slice(0, m.index).trimEnd();
      if (!before || /[.!?:;"“‘(]$/.test(before)) continue;
      if (/^[A-Z][a-z]{2,}$/.test(m[0])) names.add(m[0].toLowerCase());
    }
  }
  return [...names].sort((a, b) => b.length - a.length);
}

/**
 * Telugu text in English letters.
 * @param {string} text
 * @param {{ words?: Record<string, string>, names?: string[] }} [opts] the story's own spellings, and names to capitalise (from namesIn)
 */
export function translit(text, opts = {}) {
  const words = opts.words ?? {};
  const keys = Object.keys(words).sort((a, b) => b.length - a.length);
  const names = opts.names ?? [];
  let out = "";
  const ch = [...text];
  for (let i = 0; i < ch.length; ) {
    if (!telugu(ch[i])) {
      out += ch[i] in OTHER ? OTHER[ch[i]] : ch[i];
      i++;
      continue;
    }
    let j = i;
    while (j < ch.length && telugu(ch[j])) j++;
    out += word(ch.slice(i, j).join(""), keys, words, names);
    i = j;
  }
  // A capital at the start of each sentence and each quote. Not after a
  // trailing "...", nor after a quote when the sentence carries on with
  // who said it ("...?" ani janam).
  return out
    .replace(/(^|(?<!\.)[.!?]\s+|(?:^|\s)["“‘(])([a-z])/g, (_, a, c) => a + c.toUpperCase())
    .replace(/([.!?]["”’]\s+)([a-z]\w*)/g, (m, a, w) => (SAID.test(w) ? m : a + cap(w)));
}

/** @param {string} w @param {string[]} keys @param {Record<string, string>} words @param {string[]} names */
function word(w, keys, words, names) {
  const key = keys.find((k) => w.startsWith(k));
  if (key) {
    let head = words[key];
    const rest = w.slice(key.length);
    // A rest that starts with a vowel sign replaces the head's own last a.
    if (rest[0] in SIGN && head.endsWith("a")) head = head.slice(0, -1);
    return head + spell(rest);
  }
  const lat = spell(w);
  return names.some((n) => lat.startsWith(n)) ? cap(lat) : lat;
}

/**
 * A transliterator for one story: its own spellings, and the names in its
 * English text and place. @param {import("./story.mjs").Story} story
 */
export function latinFor(story) {
  // A place starts with its name ("Poolapalle, on the banks of the Godavari").
  const names = namesIn([`In ${story.place}`, ...story.scenes.map((s) => s.en)]);
  const opts = { words: story.translit ?? {}, names };
  /** @param {string} text */
  return (text) => translit(text, opts);
}
