import { describe, expect, test } from "vitest";
import { analyze } from "../analyze";
import { computeReview } from "../status";
import { composeBrief, briefToMarkdown, briefToText } from "../brief";
import { SAMPLES } from "../samples";
import { findQuote } from "../quote";
import { findAmounts, findCounts } from "../values";
import { supportCheck } from "../verify";

const NOW = new Date("2026-12-10T12:00:00+05:30");
const S = Object.fromEntries(SAMPLES.map((s) => [s.id, s]));

async function review(text: string) {
  const a = await analyze(text, { now: NOW });
  const r = computeReview(a.items, a.vague);
  const by = Object.fromEntries(r.slots.map((s) => [s.id, s.status]));
  return { a, r, by };
}

describe("quote matcher", () => {
  test("matches across curly quotes, case and spacing", () => {
    const t = "We’re  opening a SECOND outlet";
    const m = findQuote(t, "we're opening a second outlet")!;
    expect(m.text).toBe("We’re  opening a SECOND outlet");
  });
  test("rejects words that are not there", () => {
    expect(findQuote("order cakes online", "order cakes and pastries online")).toBeNull();
  });
  test("respects word boundaries", () => {
    expect(findQuote("order cakes online", "cake")).toBeNull();
  });
});

describe("value normaliser", () => {
  test("Indian amounts", () => {
    expect(findAmounts("Budget ₹25,000/-")).toEqual([25000]);
    expect(findAmounts("around 25k")).toEqual([25000]);
    expect(findAmounts("1.5L max")).toEqual([150000]);
    expect(findAmounts("1.5 lakh")).toEqual([150000]);
    expect(findAmounts("₹35,000–45,000")).toEqual([35000, 45000]);
    expect(findAmounts("40-50k")).toEqual([40000, 50000]);
    expect(findAmounts("we need 5 pages")).toEqual([]);
  });
  test("page counts", () => {
    expect(findCounts("blog with 5 pages")).toEqual([5]);
    expect(findCounts("one-page site")).toEqual([1]);
    expect(findCounts("teen pages")).toEqual([3]);
  });
});

describe("support check", () => {
  test("blocks added numbers", () => {
    expect(supportCheck("Budget: ₹50,000", "Budget is flexible", "budget").ok).toBe(false);
    expect(supportCheck("Live by 20 January 2027", "launch on 20 January", "deadline").ok).toBe(false);
  });
  test("accepts faithful restatements", () => {
    expect(supportCheck("Online cake ordering", "customers should be able to order cakes online", "features").ok).toBe(true);
    expect(supportCheck("No online payment", "Online payment nahi chahiye", "features").ok).toBe(true);
  });
  test("blocks added features", () => {
    expect(supportCheck("Online ordering with home delivery", "order cakes online", "features").ok).toBe(false);
  });
});

describe("rule-only reviews of the demo requests", () => {
  test("bakery: 2 Confirmed, 5 Unclear, 5 Missing, Blocked", async () => {
    const { r, by } = await review(S.bakery.text);
    expect(by).toMatchObject({ goal: "confirmed", devices: "confirmed", pages: "unclear", features: "unclear", budget: "unclear", deadline: "unclear", design: "unclear", content: "missing", done: "missing", hosting: "missing", languages: "missing", revisions: "missing" });
    expect(r.coverage).toEqual({ confirmed: 2, applicable: 12, percent: 17 });
    expect(r.readiness.ready).toBe(false);
    expect(r.readiness.openP1).toHaveLength(4);
    expect(r.questions.length).toBeLessThanOrEqual(7);
    expect(r.questions.map((q) => q.text).join(" ")).toContain("20 January 2027");
  });

  test("bakery plus reply: 58%, Ready for human review", async () => {
    const { r, by } = await review(S.bakery.text + "\n\n" + S.bakery.reply);
    expect(by.design).toBe("unclear");
    expect(r.coverage.percent).toBe(58);
    expect(r.readiness.ready).toBe(true);
  });

  test("one-line request: nothing confirmed", async () => {
    const { r, by } = await review(S.vague.text);
    expect(r.coverage.confirmed).toBe(0);
    expect(by.deadline).toBe("unclear");
    expect(by.design).toBe("unclear");
    expect(by.goal).toBe("missing");
  });

  test("hinglish: page conflict, exclusion kept", async () => {
    const { a, r, by } = await review(S.hinglish.text);
    expect(by.pages).toBe("unclear");
    expect(r.slots.find((s) => s.id === "pages")!.tags).toContain("conflict");
    expect(a.items.some((i) => i.polarity === "exclude" && i.slot === "features")).toBe(true);
    expect(r.questions[0].slot).toBe("pages");
  });

  test("chat: only the client's lines count", async () => {
    const { a, by } = await review(S.chat.text);
    expect(a.clientSpeaker).toBe("Priya");
    expect(a.items.every((i) => !/60k|online payments and a blog/.test(i.quote))).toBe(true);
    expect(by.budget).toBe("confirmed");
    expect(by.languages).toBe("confirmed");
  });
});

describe("model path (mocked)", () => {
  test("rejects invented quotes, flags unsupported statements, keeps the rest", async () => {
    const text = S.bakery.text;
    const a = await analyze(text, {
      now: NOW,
      modelCall: async () => ({
        model: "mock",
        output: {
          deliverable_named: true,
          items: [
            { slot: "features", statement: "Customers can order cakes online", quote: "customers should be able to order cakes online", polarity: "include", condition: "none" },
            { slot: "features", statement: "Home delivery across Dehradun", quote: "home delivery across Dehradun", polarity: "include", condition: "none" },
            { slot: "deadline", statement: "Live by 20 January 2027", quote: "live before the launch on 20 January", polarity: "include", condition: "none" },
            { slot: "devices", statement: "Mobile friendly", quote: "mobile friendly", polarity: "include", condition: "none" },
          ],
          vague_terms: [],
        },
      }),
    });
    expect(a.mode).toBe("model");
    expect(a.rejected).toHaveLength(1);
    expect(a.rejected[0].reason).toMatch(/not found/i);
    const dl = a.items.find((i) => i.slot === "deadline" && i.source === "model")!;
    expect(dl.checks.length).toBe(1);
    // Recall guard adds rule items for slots the model skipped
    expect(a.items.some((i) => i.slot === "budget" && i.source === "rules")).toBe(true);
    // A weak rule item (no amount) stays a Check item
    expect(a.items.find((i) => i.slot === "budget" && i.source === "rules")!.checks.length).toBe(1);
    const r = computeReview(a.items, a.vague);
    expect(r.slots.find((s) => s.id === "deadline")!.status).toBe("unclear");
  });

  test("falls back to rules when the model fails", async () => {
    const a = await analyze(S.bakery.text, { now: NOW, modelCall: async () => { throw new Error("boom"); } });
    expect(a.mode).toBe("rules");
    expect(a.notices.join(" ")).toMatch(/rule check/);
    expect(a.items.length).toBeGreaterThan(3);
  });
});

describe("brief", () => {
  test("built from Confirmed items only", async () => {
    const { a, r } = await review(S.bakery.text);
    const b = composeBrief(a.items, a.vague, r);
    const txt = briefToText(b);
    expect(txt).toContain("Works well on mobile phones");
    expect(txt.split("UNCLEAR WORDING")[0]).not.toContain("Budget is flexible");
    expect(txt).toContain("QUESTIONS FOR THE CLIENT");
    expect(b.toConfirm.length).toBe(10);
  });

  test("separates unclear wording from missing decisions and quotes the request", async () => {
    const { a, r } = await review(S.bakery.text);
    const b = composeBrief(a.items, a.vague, r, S.bakery.text);
    expect(b.unclear.length + b.missing.length).toBe(b.toConfirm.length);
    expect(b.unclear.length).toBeGreaterThan(0);
    expect(b.missing.length).toBeGreaterThan(0);
    const txt = briefToText(b);
    expect(txt).toContain("UNCLEAR WORDING");
    expect(txt).toContain("DECISIONS STILL MISSING");
    expect(txt).toContain("ORIGINAL REQUEST");
    expect(txt).toContain(`> ${S.bakery.text.trim().split("\n")[0]}`);
    expect(txt).toMatch(/\(client: "/);
    const deadline = b.unclear.find((u) => u.slot === "deadline");
    if (deadline?.reason.includes("quickly")) expect(deadline.quote).toMatch(/quickly/i);
  });
});

test("markdown export has every section, ticks only confirmed deliverables, quotes the request", async () => {
  const { a, r } = await review(S.bakery.text);
  const md = briefToMarkdown(composeBrief(a.items, a.vague, r, S.bakery.text), undefined, new Date("2026-12-10"));
  for (const h of ["## Confirmed requirements", "## Unclear wording", "## Decisions still missing", "## Deliverables checklist", "## Questions for the client", "## Original request, as written"]) expect(md).toContain(h);
  expect(md).toContain("- [x] Responsive layout tested on phones and computers");
  expect(md).toContain("- [ ] Menu page");
  expect(md).toContain("> Hi, we’re opening a second outlet");
  expect(md).not.toMatch(/^## Confirmed requirements[\s\S]*Budget is flexible[\s\S]*## Unclear/m);
});

describe("support check on realistic model statements", () => {
  const ok: [string, string, Parameters<typeof supportCheck>[2]][] = [
    ["Website for a yoga studio in Pune", "We run a yoga studio in Pune and want a website", "goal"],
    ["Visitors can book trial classes", "so people can book trial classes", "features"],
    ["Budget ₹35,000–45,000", "Our budget is ₹35,000–45,000", "budget"],
    ["Delivery within 3 weeks", "We need it in 3 weeks", "deadline"],
    ["Content in English and Hindi", "It must be in English and Hindi", "languages"],
    ["No online payment", "no payments", "features"],
    ["Client already has a logo", "We already have a logo", "design"],
    ["Website for the bakery's second outlet in Dehradun", "we’re opening a second outlet of our bakery in Dehradun", "goal"],
    ["Mobile-friendly design", "mobile friendly", "devices"],
    ["Mobile friendly website", "mobile friendly", "devices"],
    ["One-page site", "Ek simple sa one-page site chahiye", "pages"],
    ["Four pages: Home, Menu, Gallery, Contact", "We need 4 pages: Home, Menu, Gallery and Contact", "pages"],
    ["Launch on 20 January 2027", "Launch is 20 Jan 2027", "deadline"],
    ["Customers pick up orders from the store", "pick up from the store", "features"],
  ];
  test.each(ok)("accepts: %s", (st, q, slot) => {
    expect(supportCheck(st, q, slot).ok).toBe(true);
  });
});

describe("model quote repair", () => {
  test("expands a too-short quote to its sentence when that supports the statement", async () => {
    const a = await analyze(S.bakery.text, {
      now: NOW,
      modelCall: async () => ({
        model: "mock",
        output: {
          deliverable_named: true,
          items: [
            { slot: "goal", statement: "Website for the bakery's second outlet in Dehradun", quote: "need a modern website", polarity: "include", condition: "none" },
            { slot: "features", statement: "Show the menu and photos", quote: "show our menu and photos", polarity: "include", condition: "none" },
          ],
          vague_terms: [],
        },
      }),
    });
    const goal = a.items.find((i) => i.source === "model" && i.slot === "goal")!;
    expect(goal.checks).toEqual([]);
    expect(goal.quote).toMatch(/^we’re opening a second outlet/);
    const menu = a.items.find((i) => i.source === "model" && /menu/.test(i.statement))!;
    expect(menu.slot).toBe("pages");
  });
});

test("support check still blocks a wrong number word", () => {
  expect(supportCheck("Five pages", "We need 4 pages", "pages").ok).toBe(false);
});

test("recall guard: an exact device rule stands when the model skips the slot", async () => {
  const a = await analyze(S.bakery.text, {
    now: NOW,
    modelCall: async () => ({ model: "mock", output: { deliverable_named: true, items: [], vague_terms: [] } }),
  });
  const dev = a.items.find((i) => i.slot === "devices")!;
  expect(dev.source).toBe("rules");
  expect(dev.checks).toEqual([]);
  const r = computeReview(a.items, a.vague);
  expect(r.slots.find((s) => s.id === "devices")!.status).toBe("confirmed");
});

describe("support check: a feature named in the statement must be in the quote", () => {
  test("slot vocabulary cannot smuggle in a feature", () => {
    for (const [statement, quote] of [
      ["Online payment", "We need a website."],
      ["Booking system", "We need a website for our shop."],
      ["Customers can order online", "We need a website."],
      ["Login for members", "We need a website."],
    ] as const) {
      expect(supportCheck(statement, quote, "features").ok, statement).toBe(false);
    }
  });

  test("legitimate paraphrases of the same feature still pass", () => {
    for (const [statement, quote] of [
      ["Online payment", "Customers should be able to pay online."],
      ["Customers can book a table online", "Customers should be able to reserve a table"],
      ["Patients can book appointments online and pay at the clinic", "Patients should be able to book appointments online and pay at the clinic."],
      ["Contact form", "A contact form with name and phone"],
    ] as const) {
      expect(supportCheck(statement, quote, "features").ok, statement).toBe(true);
    }
  });
});
