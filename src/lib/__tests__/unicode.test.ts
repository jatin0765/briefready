import { describe, expect, it } from "vitest";
import { findQuote } from "../quote";
import { normalize } from "../normalize";
import { supportCheck } from "../verify";
import { parseSpeakers } from "../speakers";
import { splitClauses } from "../rules";

/**
 * Unicode foundation for Devanagari and mixed-script requests.
 * Devanagari vowel signs and the virama are combining marks (\p{M}), not letters,
 * so every word-boundary test must treat them as part of a word.
 */
describe("unicode: quotes in Devanagari", () => {
  const text = "हमें एक वेबसाइट चाहिए। बजट 50,000 रुपये है और काम जल्दी चाहिए।";

  it("finds a Devanagari quote with exact offsets", () => {
    const m = findQuote(text, "बजट 50,000 रुपये");
    expect(m).not.toBeNull();
    expect(m!.text).toBe("बजट 50,000 रुपये");
    expect(text.slice(m!.start, m!.end)).toBe(m!.text);
  });

  it("does not accept a quote that ends before a vowel sign or virama", () => {
    // "जल" is followed by the virama in "जल्दी": that is the middle of a word.
    expect(findQuote(text, "काम जल")).toBeNull();
    // "चाह" is followed by the vowel sign "ि" in "चाहिए".
    expect(findQuote(text, "वेबसाइट चाह")).toBeNull();
  });

  it("does not accept a quote that starts on a vowel sign", () => {
    expect(findQuote(text, "ेबसाइट")).toBeNull();
  });

  it("matches a nukta letter typed as one character or as two", () => {
    const precomposed = "मुझे ज़रूरत है"; // ज़ as one code point
    const decomposed = "ज़रूरत"; // ज + nukta
    const m = findQuote(precomposed, decomposed);
    expect(m).not.toBeNull();
    expect(m!.text).toBe("ज़रूरत");
  });

  it("matches accented Latin letters typed composed or decomposed", () => {
    const m = findQuote("Our Café menu page", "café menu");
    expect(m?.text).toBe("Café menu");
  });

  it("ignores zero-width joiners inside a word", () => {
    const m = findQuote("क्‍ष वेबसाइट", "क्ष वेबसाइट");
    expect(m).not.toBeNull();
  });

  it("finds a mixed-script quote", () => {
    const mixed = "Hi, mujhe ek website chahiye, बजट ₹40,000 tak hai.";
    const m = findQuote(mixed, "बजट ₹40,000 tak");
    expect(m?.text).toBe("बजट ₹40,000 tak");
  });

  it("keeps whole words together in normalised text", () => {
    const words = normalize("वेबसाइट चाहिए").text.match(/[\p{L}\p{N}\p{M}]+/gu);
    expect(words).toEqual(["वेबसाइट", "चाहिए"]);
  });
});

describe("unicode: support check reads Devanagari words whole", () => {
  it("passes when every Devanagari word of the statement is in the quote", () => {
    const r = supportCheck("मेनू और गैलरी", "मेनू और गैलरी पेज चाहिए", "pages");
    expect(r.ok).toBe(true);
  });

  it("fails when a Devanagari word of the statement is not in the quote", () => {
    const r = supportCheck("ऑनलाइन बुकिंग सिस्टम", "मेनू और गैलरी पेज चाहिए", "features");
    expect(r.ok).toBe(false);
  });
});

describe("unicode: speakers and clauses", () => {
  it("reads a Devanagari speaker name", () => {
    const { speakers } = parseSpeakers("राहुल: हमें वेबसाइट चाहिए\nअमित: ठीक है, बजट बताइए\nराहुल: 30,000 रुपये");
    expect(speakers.map((s) => s.name)).toContain("राहुल");
  });

  it("splits Devanagari sentences at the danda", () => {
    const t = "हमें वेबसाइट चाहिए। बजट 30,000 रुपये है।";
    const clauses = splitClauses(t, [[0, t.length]]);
    expect(clauses.length).toBe(2);
  });
});
