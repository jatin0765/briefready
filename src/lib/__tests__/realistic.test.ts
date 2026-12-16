import { describe, expect, test } from "vitest";
import { analyze } from "../analyze";
import { composeBrief, briefToText } from "../brief";
import { findVague } from "../lexicon";
import { computeReview } from "../status";
import { findAmounts } from "../values";

const NOW = new Date("2026-12-10T23:50:00+05:30");

// A long, realistic e-mail (written by us) that exposed five rule-check mistakes on 10 Dec.
const EMAIL = `Subject: Website for our restaurant chain

Hello,

We run "Spice Route", a family restaurant with two branches in Dehradun (Rajpur Road and Clock Tower). We want a new website because our current one is old and does not open properly on phones.

The website should have a Home page, Menu, Our Story, Gallery and a Contact page with both branch addresses and Google Maps. Customers should be able to book a table online for either branch. We do not want online food ordering right now because we already use Zomato and Swiggy.

The design should feel premium and modern, something like a five-star hotel website. We have a logo and brand colours (maroon and gold). Our manager Neha will send the menu text and our photographer will share photos next week.

We would like the site in English and Hindi. It must load fast and work well on mobile phones.

Our budget is around 60,000 to 80,000 rupees. We want to launch before our anniversary on 15 February. Please also include basic SEO so people can find us on Google.

Maybe later we will add a blog for recipes, but not now.

Thanks,
Arjun Mehta`;

describe("one quote that holds both a vague word and its reference (AI mode, 11 Dec)", () => {
  test("design stays confirmed when the same quote names logo and colours", async () => {
    const a = await analyze(EMAIL, { now: NOW });
    const q = "The design should feel premium and modern, something like a five-star hotel website. We have a logo and brand colours (maroon and gold).";
    const start = EMAIL.indexOf(q);
    expect(start).toBeGreaterThan(-1);
    const base = a.items.find((i) => i.slot === "design")!;
    const item = { ...base, quote: q, statement: q, start, end: start + q.length, checks: [], condition: "none" as const };
    const items = [...a.items.filter((i) => i.slot !== "design"), item];
    const vague = findVague(EMAIL);
    const r = computeReview(items, vague);
    expect(r.slots.find((s) => s.id === "design")!.status).toBe("confirmed");
  });

  test("a vague word with no reference anywhere still stays unclear", async () => {
    const t = "We want a modern website.";
    const a = await analyze(t, { now: NOW });
    const r = computeReview(a.items, a.vague);
    expect(r.slots.find((s) => s.id === "design")!.status).not.toBe("confirmed");
  });
});

describe("deadline conflicts", () => {
  test("same day, two different years is a conflict", async () => {
    const a = await analyze("We need a website for our shop. Launch on 15 February 2026. Actually launch on 15 February 2027.", { now: NOW });
    const r = computeReview(a.items, a.vague);
    const d = r.slots.find((s) => s.id === "deadline")!;
    expect(d.status).not.toBe("confirmed");
    expect(d.reasons.join(" ")).toMatch(/Different dates/);
  });
});

describe("long restaurant e-mail (rule check)", () => {
  test("describing today's broken site is not an exclusion", async () => {
    const a = await analyze(EMAIL, { now: NOW });
    const excluded = a.items.filter((i) => i.polarity === "exclude").map((i) => i.statement);
    expect(excluded.join(" ")).not.toMatch(/mobile/i);
    expect(excluded.join(" ")).toMatch(/food ordering/i);
    const r = computeReview(a.items, a.vague);
    expect(r.slots.find((s) => s.id === "devices")!.status).toBe("confirmed");
  });

  test("the budget range keeps both ends; basic SEO is not a page-count word", async () => {
    expect(findAmounts("Our budget is around 60,000 to 80,000 rupees")).toEqual([60000, 80000]);
    expect(findVague("Please also include basic SEO").length).toBe(0);
    expect(findVague("Keep it basic").length).toBe(1);
    const a = await analyze(EMAIL, { now: NOW });
    expect(a.items.find((i) => i.slot === "budget")!.statement).toBe("Budget: ₹60,000–₹80,000");
  });

  test("goal without the e-mail subject prefix; a page list is a page decision, not a feature", async () => {
    const a = await analyze(EMAIL, { now: NOW });
    const goals = a.items.filter((i) => i.slot === "goal").map((i) => i.statement);
    expect(goals).toEqual(["Website for our restaurant chain"]);
    expect(a.items.some((i) => i.slot === "features" && /Home page, Menu/.test(i.quote))).toBe(false);
    expect(a.items.find((i) => i.slot === "pages" && /Home page/.test(i.quote))!.values.pageNames).toContain("our story");
  });

  test("the booking question quotes the booking line; the whole brief is sensible", async () => {
    const a = await analyze(EMAIL, { now: NOW });
    const r = computeReview(a.items, a.vague);
    const b = composeBrief(a.items, a.vague, r, EMAIL);
    const feat = b.unclear.find((u) => u.slot === "features")!;
    expect(feat.reason).toMatch(/Bookings need payment/);
    expect(feat.quote).toMatch(/book a table/);
    expect(b.unclear.find((u) => u.slot === "deadline")!.reason).toMatch(/Year not stated/);
    expect(b.optional.map((l) => l.text).join(" ")).toMatch(/Blog/);
    expect(b.missing.map((m) => m.slot).sort()).toEqual(["done", "hosting", "revisions"]);
    const devices = b.confirmed.find((g) => g.slot === "devices")!;
    expect(devices.lines.length).toBe(1);
    expect(briefToText(b)).not.toMatch(/EXPLICITLY EXCLUDED[\s\S]*mobile phones[\s\S]*OPTIONAL/);
  });

  test("after the client's reply, every decision but one is settled", async () => {
    const reply =
      "Launch is on 15 February 2027. Customers will pay a ₹500 advance by UPI when they book a table. You can use our domain spiceroute.in and please arrange the hosting. Two rounds of changes are enough. The website is done when table booking works for both branches.";
    const text = `${EMAIL}\n\nClient reply\n${reply}`;
    const a = await analyze(text, { now: NOW });
    const r = computeReview(a.items, a.vague);
    expect(r.readiness.ready).toBe(true);
    expect(r.coverage.confirmed).toBe(12);
  });
});

describe("Round 3: known gaps closed", () => {
  test("an e-mail 'Subject:' line is not part of the quoted goal", async () => {
    const a = await analyze("Subject: Website for my cafe in Mussoorie\nHi, we need a website for our cafe so people can see the menu. Budget ₹30,000.", {});
    const goal = a.items.find((i) => i.slot === "goal");
    expect(goal).toBeDefined();
    expect(goal!.quote).not.toMatch(/^Subject/i);
    expect(a.text.slice(goal!.start, goal!.end)).toBe(goal!.quote);
  });

  test("a vague word is not carried into the goal line of the brief (photographer: 'premium')", async () => {
    const a = await analyze("I'm a wedding photographer in Jaipur. I want a premium portfolio website, something like the sites on Behance.", {});
    const goal = a.items.find((i) => i.slot === "goal")!;
    expect(goal.statement).not.toMatch(/premium/i);
    expect(goal.quote).toMatch(/premium/);
  });
});
