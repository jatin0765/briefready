import { describe, expect, test } from "vitest";
import { analyze } from "../analyze";
import { composeBrief, briefToText } from "../brief";
import { explainItem } from "../explain";
import { normalizeQuote } from "../normalize";
import { findQuote } from "../quote";
import { computeReview } from "../status";
import { numbersIn } from "../values";
import { supportCheck } from "../verify";

// Seeded generator: the same inputs on every run, so a failure can be reproduced.
function rng(seed: number) {
  let s = seed >>> 0;
  return () => {
    s = (s + 0x6d2b79f5) >>> 0;
    let t = s;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const WORDS = [
  "we", "need", "a", "website", "for", "our", "bakery", "in", "Dehradun", "menu", "photos", "order", "cakes", "online",
  "budget", "₹40,000", "25k", "1.5L", "by", "20", "January", "2027", "pages", "Home", "Contact", "mobile", "friendly",
  "ek", "simple", "sa", "site", "chahiye", "jaldi", "nahi", "वेबसाइट", "चाहिए", "दुकान", "café", "naïve", "e-mail",
  "UPI", "pickup", "we’re", "client’s", "“modern”", "—", "…", "🙂", "🎂", "(maybe)", "later,", "4", "five",
];
const SPACES = [" ", " ", " ", "  ", "\n", "\t", " ​"];

function makeText(r: () => number, n: number): string {
  const out: string[] = [];
  for (let i = 0; i < n; i++) {
    out.push(WORDS[Math.floor(r() * WORDS.length)]);
    if (r() < 0.12) out.push([".", ",", "!", "?"][Math.floor(r() * 4)]);
    out.push(SPACES[Math.floor(r() * SPACES.length)]);
  }
  return out.join("").trim();
}

/** What a model typically does to a quote: case, spacing and quote marks change; words do not. */
function perturb(q: string, r: () => number): string {
  let s = q;
  if (r() < 0.5) s = s.toLowerCase();
  if (r() < 0.3) s = s.toUpperCase();
  if (r() < 0.5) s = s.replace(/\s+/g, " ");
  if (r() < 0.5) s = s.replace(/[’‘]/g, "'").replace(/[“”]/g, '"');
  if (r() < 0.3) s = s.replace(/—/g, "-");
  return s;
}

describe("quote matcher (fuzz)", () => {
  test("a real span of the text is always found, with exact offsets", () => {
    const r = rng(20261210);
    let checked = 0;
    for (let k = 0; k < 400; k++) {
      const text = makeText(r, 8 + Math.floor(r() * 30));
      const toks = [...text.matchAll(/\S+/g)];
      if (toks.length < 2) continue;
      const a = Math.floor(r() * toks.length);
      const b = Math.min(toks.length - 1, a + Math.floor(r() * 6));
      const span = text.slice(toks[a].index!, toks[b].index! + toks[b][0].length);
      const needle = normalizeQuote(span);
      if (needle.length < 2) continue;
      const m = findQuote(text, perturb(span, r));
      expect(m, `quote "${span}" in "${text}"`).not.toBeNull();
      expect(m!.text).toBe(text.slice(m!.start, m!.end));
      expect(normalizeQuote(m!.text)).toBe(needle);
      checked++;
    }
    expect(checked).toBeGreaterThan(300);
  });

  test("a quote with a word the client never wrote is never found", () => {
    const r = rng(7);
    for (let k = 0; k < 300; k++) {
      const text = makeText(r, 10 + Math.floor(r() * 20));
      const toks = text.split(/\s+/).filter(Boolean);
      const i = Math.floor(r() * toks.length);
      const fake = [...toks.slice(i, i + 3), "zxqvbrief"].join(" ");
      expect(findQuote(text, fake)).toBeNull();
    }
  });

  test("never throws on arbitrary unicode, and offsets stay inside the text", () => {
    const r = rng(99);
    const chars = "aZ0 \n\t’“”—…₹🙂​­क्षि🎂.,!?-()";
    for (let k = 0; k < 500; k++) {
      const len = Math.floor(r() * 80);
      let text = "";
      for (let i = 0; i < len; i++) text += chars[Math.floor(r() * chars.length)];
      const q = text.slice(Math.floor(r() * len), Math.floor(r() * len) + 6);
      const m = findQuote(text, q);
      if (m) {
        expect(m.start).toBeGreaterThanOrEqual(0);
        expect(m.end).toBeLessThanOrEqual(text.length);
        expect(m.text).toBe(text.slice(m.start, m.end));
      }
    }
  });
});

describe("support check (fuzz)", () => {
  test("a number that is not in the quote always fails the check", () => {
    const r = rng(42);
    for (let k = 0; k < 300; k++) {
      const quote = makeText(r, 6 + Math.floor(r() * 10));
      const have = numbersIn(quote);
      let n = 1000 + Math.floor(r() * 90000);
      while (have.includes(n)) n++;
      const res = supportCheck(`${quote} ${n}`, quote, "budget");
      expect(res.ok, `${n} added to "${quote}"`).toBe(false);
    }
  });
});

test("an amount after a month is not read as a day", async () => {
  const { findDates } = await import("../values");
  expect(findDates("Launch in January 1.5L budget", new Date("2026-12-10"))).toEqual([]);
  expect(findDates("Budget March 25k", new Date("2026-12-10"))).toEqual([]);
  expect(findDates("Live by 20 January 2027.", new Date("2026-12-10"))[0].iso).toBe("2027-01-20");
  // A two-digit year is not taken as stated (it was read as 2020).
  expect(findDates("Launch 20 January 20", new Date("2026-12-10"))[0]?.hasYear ?? false).toBe(false);
  // Relative deadlines carry their year.
  // "next week" names a week, not a day: no date, so the vague word is asked about.
  expect(findDates("Deadline is next week", new Date("2026-12-10"))).toEqual([]);
  expect(findDates("We need it by tomorrow", new Date("2026-12-10"))[0].hasYear).toBe(true);
});

test("emoji before a quote do not shift its offsets", () => {
  const text = "Hi 🙂🎂 we need a website for our bakery 🎂 with online orders";
  const m = findQuote(text, "with online orders")!;
  expect(m.text).toBe("with online orders");
});

describe("whole pipeline on random requests (rule check)", () => {
  test("never throws; every item quotes the text exactly; explanations agree with statuses", async () => {
    const r = rng(1312);
    const now = new Date("2026-12-10T12:00:00+05:30");
    for (let k = 0; k < 120; k++) {
      const text = makeText(r, 5 + Math.floor(r() * 60));
      const a = await analyze(text, { now });
      for (const it of a.items) {
        expect(text.slice(it.start, it.end)).toBe(it.quote);
        const ex = explainItem(it, a.vague);
        const fails = ex.lines.filter((l) => l.result === "fail").length;
        expect(ex.status === "confirmed" ? fails === 0 : fails > 0, `${it.statement} / ${it.quote}`).toBe(true);
      }
      const rev = computeReview(a.items, a.vague);
      expect(rev.coverage.percent).toBeGreaterThanOrEqual(0);
      expect(rev.coverage.percent).toBeLessThanOrEqual(100);
      expect(rev.questions.length).toBeLessThanOrEqual(7);
      const brief = composeBrief(a.items, a.vague, rev, text);
      expect(briefToText(brief)).toContain("DELIVERABLES CHECKLIST");
      // Every number in a written brief line comes from the client's text.
      const src = numbersIn(text);
      const lines = [brief.summary ?? "", ...brief.confirmed.flatMap((g) => g.lines.map((l) => l.text)), ...brief.excluded.map((l) => l.text), ...brief.optional.map((l) => l.text)];
      for (const line of lines) for (const n of numbersIn(line)) expect(src.some((s) => Math.abs(s - n) < 1e-6), `${n} in "${line}"`).toBe(true);
    }
  });
});
