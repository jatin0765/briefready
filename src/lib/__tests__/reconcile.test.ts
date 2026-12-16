import { describe, expect, it } from "vitest";
import { analyze } from "../analyze";
import { effectiveItems, historyNote, reconcile, REPLY_MARK, replyStartOf, type Decisions } from "../reconcile";
import { SAMPLES } from "../samples";
import { computeReview } from "../status";

const NOW = new Date("2026-12-17T10:00:00+05:30");
const bakery = SAMPLES.find((s) => s.id === "bakery")!;

async function review(request: string, reply: string) {
  const text = `${request}${REPLY_MARK}${reply}`;
  const a = await analyze(text, { now: NOW });
  const rec = reconcile(a.text, a.items, a.vague)!;
  return { a, rec, text: a.text };
}

describe("reconcile: the bakery example", () => {
  it("maps each of the 5 answers in the reply to the question it settles", async () => {
    const { rec } = await review(bakery.text, bakery.reply!);
    const bySlot = Object.fromEntries(rec.answers.map((x) => [x.slot, x]));
    // The five answers: launch date, budget, pages, payment and pickup, content.
    for (const slot of ["deadline", "budget", "pages", "features", "content"] as const) {
      expect(bySlot[slot], slot).toBeDefined();
      expect(bySlot[slot].question?.id, slot).toBe(`q-${slot}`);
      expect(bySlot[slot].kind, slot).toBe("answers");
      expect(bySlot[slot].before, slot).not.toBe("confirmed");
      expect(bySlot[slot].after, slot).toBe("confirmed");
    }
    expect(bySlot.budget.quotes[0].text).toBe("Budget is around ₹40,000");
    expect(bySlot.deadline.quotes[0].text).toBe("Launch is 20 Jan 2027");
    expect(rec.answers.every((x) => x.conflict === null)).toBe(true);
  });

  it("does not count 'Thanks for the questions!' as an unanswered line", async () => {
    const { rec } = await review(bakery.text, bakery.reply!);
    expect(rec.unmatched.map((u) => u.text)).toEqual([]);
  });

  it("every reply quote is the client's exact words from the reply", async () => {
    const { rec, text } = await review(bakery.text, bakery.reply!);
    for (const a of rec.answers)
      for (const q of a.quotes) {
        expect(q.start).toBeGreaterThanOrEqual(rec.replyStart);
        expect(text.slice(q.start, q.end)).toBe(q.text);
      }
  });

  it("nothing from the reply reaches the review until it is accepted", async () => {
    const { a, rec } = await review(bakery.text, bakery.reply!);
    const pending = computeReview(effectiveItems(a.items, rec, {}), a.vague);
    expect(pending.slots.find((s) => s.id === "budget")!.status).not.toBe("confirmed");

    const accepted: Decisions = { "r-budget": "accepted" };
    const after = computeReview(effectiveItems(a.items, rec, accepted), a.vague);
    expect(after.slots.find((s) => s.id === "budget")!.status).toBe("confirmed");
    expect(after.coverage.confirmed).toBe(pending.coverage.confirmed + 1);

    const rejected: Decisions = { "r-budget": "rejected" };
    const back = computeReview(effectiveItems(a.items, rec, rejected), a.vague);
    expect(back.slots.find((s) => s.id === "budget")!.status).not.toBe("confirmed");
  });

  it("accepting all five makes the brief ready", async () => {
    const { a, rec } = await review(bakery.text, bakery.reply!);
    const all: Decisions = Object.fromEntries(rec.answers.map((x) => [x.id, "accepted"]));
    const r = computeReview(effectiveItems(a.items, rec, all), a.vague);
    expect(r.readiness.openP1).toEqual([]);
  });
});

describe("reconcile: contradictions", () => {
  const request = "We need a website for our gym in Dehradun. Budget is ₹50,000. We need 5 pages. Members should be able to pay online. Launch on 15 February 2027.";

  it("flags a different budget with both quotes", async () => {
    const { rec, text } = await review(request, "Sorry, budget is ₹30,000 only.");
    const b = rec.answers.find((x) => x.slot === "budget")!;
    expect(b.kind).toBe("conflict");
    expect(b.conflict!.earlier.text).toBe(text.slice(b.conflict!.earlier.start, b.conflict!.earlier.end));
    expect(b.conflict!.earlier.text).toContain("₹50,000");
    expect(b.conflict!.reply.text).toContain("₹30,000");
    expect(b.conflict!.what).toMatch(/₹50,000 earlier, ₹30,000 in the reply/);
  });

  it("accepting a conflict replaces the earlier words; rejecting keeps them", async () => {
    const { a, rec } = await review(request, "Sorry, budget is ₹30,000 only.");
    const keep = computeReview(effectiveItems(a.items, rec, { "r-budget": "rejected" }), a.vague);
    const budgetKept = keep.slots.find((s) => s.id === "budget")!;
    expect(budgetKept.items.flatMap((i) => i.values.amounts)).toEqual([50000]);
    const use = computeReview(effectiveItems(a.items, rec, { "r-budget": "accepted" }), a.vague);
    const budgetNew = use.slots.find((s) => s.id === "budget")!;
    expect(budgetNew.items.flatMap((i) => i.values.amounts)).toEqual([30000]);
    expect(budgetNew.status).toBe("confirmed");
    expect(budgetNew.tags).not.toContain("conflict");
  });

  it("flags a different page count and a different date", async () => {
    const { rec } = await review(request, "We need 3 pages. Launch on 1 March 2027.");
    expect(rec.answers.find((x) => x.slot === "pages")?.kind).toBe("conflict");
    expect(rec.answers.find((x) => x.slot === "deadline")?.kind).toBe("conflict");
  });

  it("flags a feature that the reply rules out", async () => {
    const { rec } = await review(request, "No online payment, members will pay at the front desk.");
    const f = rec.answers.find((x) => x.slot === "features")!;
    expect(f.kind).toBe("conflict");
    expect(f.conflict!.what).toMatch(/payment asked for earlier, ruled out in the reply/);
  });

  it("a budget inside the earlier range is not a conflict", async () => {
    const { rec } = await review("We need a website for our cafe. Budget is ₹35,000 to ₹45,000.", "Budget is ₹40,000.");
    const b = rec.answers.find((x) => x.slot === "budget");
    expect(b?.kind).not.toBe("conflict");
  });

  it("a year added to the same day is not a conflict", async () => {
    const { rec } = await review(bakery.text, "Launch is 20 Jan 2027.");
    expect(rec.answers.find((x) => x.slot === "deadline")?.kind).toBe("answers");
  });
});

describe("reconcile: replies that settle nothing", () => {
  it("a reply with no decisions gives no answers and lists its lines", async () => {
    const { rec } = await review(bakery.text, "Will get back to you after talking to my partner.");
    expect(rec.answers).toEqual([]);
    expect(rec.unmatched.length).toBe(1);
    expect(rec.stillOpen.length).toBeGreaterThan(0);
  });

  it("a reply that is only thanks lists nothing as unmatched", async () => {
    const { rec } = await review(bakery.text, "Thanks!");
    expect(rec.answers).toEqual([]);
    expect(rec.unmatched).toEqual([]);
  });

  it("no reply means no reconciliation", async () => {
    const a = await analyze(bakery.text, { now: NOW });
    expect(replyStartOf(a.text)).toBeNull();
    expect(reconcile(a.text, a.items, a.vague)).toBeNull();
  });

  it("the history note says what changed", async () => {
    const { rec } = await review(bakery.text, bakery.reply!);
    const b = rec.answers.find((x) => x.slot === "budget")!;
    expect(historyNote(b, "accepted")).toBe("Budget range: Unclear → Confirmed");
    expect(historyNote(b, "rejected")).toBe("Budget range: reply not used, stays Unclear");
  });
});

describe("reconcile: requirements added by hand", () => {
  it("a requirement the user adds from the reply's words is shown at once, not held back", async () => {
    const { a, rec } = await review(bakery.text, bakery.reply!);
    const s = a.text.indexOf("We’ll send all the photos");
    const user = { ...a.items[0], id: "u1", source: "user" as const, slot: "content" as const, start: s, end: s + 25, quote: a.text.slice(s, s + 25) };
    const items = [...a.items, user];
    const rec2 = reconcile(a.text, items, a.vague)!;
    expect(rec2.answers.flatMap((x) => x.itemIds)).not.toContain("u1");
    expect(effectiveItems(items, rec2, {}).some((i) => i.id === "u1")).toBe(true);
    expect(rec.answers.length).toBe(5);
  });
});
