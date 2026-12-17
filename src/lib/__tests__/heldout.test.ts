import { describe, expect, it } from "vitest";
import { analyze } from "../analyze";
import { HELDOUT_CASES } from "../eval/heldout-cases";
import { runEval } from "../eval/run";
import { computeReview } from "../status";
import { findDates } from "../values";

const NOW = new Date("2026-12-17T10:00:00+05:30");
const review = async (t: string) => {
  const a = await analyze(t, { now: NOW });
  const r = computeReview(a.items, a.vague, { na: {} }, a.projects);
  return { a, st: (id: string) => r.slots.find((s) => s.id === id)! };
};

/**
 * The held-out set's FIRST run (17 Dec 2026, labels committed in f74777a before it) was:
 * 87 of 100 must-have decisions as labelled, 2 false Confirmed, 2 numbers in the brief the client never wrote,
 * 1 vague word in the brief. That is the held-out result. The causes were then fixed (tests below), so the
 * numbers checked here are no longer held-out: the set is now a regression set like the other two.
 */
describe("held-out set: causes of the first-run errors, fixed", () => {
  it("'end of March 2027' names a month, not the 31st (an invented day in the brief)", async () => {
    const d = findDates("Deadline: end of March 2027", NOW)[0];
    expect(d.hasDay).toBe(false);
    const { a } = await review("Website for our hardware store. Deadline: end of March 2027.");
    expect(a.items.find((i) => i.slot === "deadline")!.statement).toBe("Live by March 2027");
  });

  it("'next month tak' is a vague time, not a confirmed date (it was a false Confirmed with an invented month)", async () => {
    const { st } = await review("Website for my photography studio. 5 pages. Next month tak chahiye.");
    expect(st("deadline").status).toBe("unclear");
    expect(findDates("Next month tak chahiye", NOW)).toEqual([]);
  });

  it("'Deadline is next week' is asked about, not confirmed as a date the client never wrote", async () => {
    const { a, st } = await review("We need a website for our coaching centre with a courses page. Budget is ₹40,000. Deadline is next week.");
    expect(st("deadline").status).toBe("unclear");
    expect(a.items.some((i) => /December|January/.test(i.statement))).toBe(false);
  });

  it("'the photographer will share photos next week' is not about the deadline", async () => {
    const { a } = await review("We need a website for our restaurant. Our photographer will share photos next week.");
    expect(a.vague.some((v) => v.slot === "deadline")).toBe(false);
  });

  it("'25,000 se zyada nahi' is a maximum budget, not something ruled out", async () => {
    const { st } = await review("[11:00] Rahul (agency): Budget?\n[11:01] Mr. Gupta: 25,000 se zyada nahi.");
    expect(st("budget").status).toBe("confirmed");
    expect(st("budget").items[0].polarity).toBe("include");
    expect(st("budget").items[0].values.amounts).toEqual([25000]);
  });

  it("the business and the website in two sentences still give a goal", async () => {
    const { st } = await review("We own a South Indian restaurant in Noida. Website with menu, gallery and an online order page.");
    expect(st("goal").status).toBe("confirmed");
    expect(st("goal").items[0].quote).toBe("We own a South Indian restaurant in Noida");
    expect(st("pages").items.length).toBeGreaterThan(0);
  });

  it("a generic 'we're a startup' does not become a confirmed goal", async () => {
    const { st } = await review("We're a startup. We need a website that looks premium and professional.");
    expect(st("goal").status).not.toBe("confirmed");
  });

  it("'students can register online' (in Hindi) is a feature", async () => {
    const { st } = await review("हमें अपने कोचिंग सेंटर के लिए वेबसाइट चाहिए। छात्र ऑनलाइन रजिस्टर कर सकें।");
    expect(st("features").status).toBe("confirmed");
  });

  it("vague words of other decisions stay out of feature statements, and 'all the usual features' or 'timeline is flexible' are vague", async () => {
    const { a } = await review("Need a simple one-page website for my cafe in Goa: menu and location map.");
    for (const i of a.items.filter((x) => x.slot === "features")) expect(i.statement).not.toMatch(/simple/i);
    const s = await review("We're a startup and need a website with all the usual features. Timeline is flexible.");
    expect(s.st("features").status).toBe("unclear");
    expect(s.st("deadline").status).toBe("unclear");
  });
});

describe("held-out set as a regression set (after the fixes)", () => {
  it("98 of 100, no invented numbers or vague words in the brief, one known false Confirmed", async () => {
    const out = await runEval({ withPlain: false, cases: HELDOUT_CASES });
    expect(out.briefready.p1Correct).toBe(98);
    expect(out.briefready.inventedNumbersInBrief).toBe(0);
    expect(out.briefready.vagueWordsInBrief).toBe(0);
    // The online-store request: "cart and checkout" confirms Features, because an online store asks about
    // payment and shipping as their own decisions (both Missing here, so the quote is still Blocked).
    expect(out.briefready.falseConfirmed).toBe(1);
    const store = out.results.find((r) => r.id === "ho-jewellery-store")!;
    expect(store.br.status.features).toBe("confirmed");
  });
});
