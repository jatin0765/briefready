import { describe, expect, test } from "vitest";
import { analyze } from "../analyze";
import { CASES } from "../eval/cases";
import { explainItem } from "../explain";
import { applyEdit, guessSlot, makeUserItem } from "../manual";
import { SAMPLES } from "../samples";
import { computeReview } from "../status";

const NOW = new Date("2026-12-10T12:00:00+05:30");
const S = Object.fromEntries(SAMPLES.map((s) => [s.id, s]));

describe("adding a requirement by hand", () => {
  test("exact words from the request become a requirement", () => {
    const r = makeUserItem({ text: S.bakery.text, quote: "We already have a logo", slot: "design", now: NOW });
    expect(r.ok).toBe(true);
    if (!r.ok) return;
    expect(r.item.source).toBe("user");
    expect(r.item.statement).toBe("We already have a logo");
    expect(r.item.checks).toEqual([]);
    expect(S.bakery.text.slice(r.item.start, r.item.end)).toBe("We already have a logo");
  });

  test("words the client never wrote are refused", () => {
    const r = makeUserItem({ text: S.bakery.text, quote: "Budget is ₹50,000", slot: "budget", now: NOW });
    expect(r.ok).toBe(false);
  });

  test("in a chat, only the client's lines count", () => {
    const r = makeUserItem({ text: S.chat.text, quote: "Should we add online payments and a blog?", slot: "features", clientSpeaker: "Priya", now: NOW });
    expect(r.ok).toBe(false);
    if (!r.ok) expect(r.error).toMatch(/not from the client/);
  });

  test("a statement that adds facts is held as Unclear", () => {
    const r = makeUserItem({ text: S.bakery.text, quote: "order cakes online", statement: "Order cakes online with home delivery in 2 hours", slot: "features", now: NOW });
    expect(r.ok).toBe(true);
    if (r.ok) expect(r.item.checks.length).toBeGreaterThan(0);
  });

  test("an added amount settles the budget slot like any other confirmed item", async () => {
    const text = `${S.bakery.text} Our budget is ₹40,000.`;
    const a = await analyze(S.bakery.text, { now: NOW });
    const r = makeUserItem({ text, quote: "Our budget is ₹40,000", slot: "budget", now: NOW });
    expect(r.ok).toBe(true);
    if (!r.ok) return;
    expect(r.item.values.amounts).toEqual([40000]);
    // Vague "flexible" still needs an amount: the added ₹40,000 provides it.
    const rev = computeReview([...a.items, r.item], a.vague);
    expect(rev.slots.find((s) => s.id === "budget")!.status).toBe("confirmed");
  });
});

test("guesses the decision from the selected words", () => {
  expect(guessSlot("We already have a logo", "features")).toBe("design");
  expect(guessSlot("Budget is around ₹40,000", "features")).toBe("budget");
  expect(guessSlot("Keep it simple and mobile friendly", "features")).toBe("devices");
  expect(guessSlot("customers should be able to order cakes online", "goal")).toBe("features");
  expect(guessSlot("It must be in English and Hindi", "features")).toBe("languages");
  expect(guessSlot("something else entirely", "pages")).toBe("pages");
});

describe("editing re-runs the support check", () => {
  test("an edit that adds a number the client never said makes the item Unclear", async () => {
    const a = await analyze(S.bakery.text, { now: NOW });
    const logo = a.items.find((i) => i.slot === "design" && /logo/i.test(i.quote))!;
    const bad = applyEdit(logo, "Client has a logo and 3 brand colours");
    expect(bad.checks[0]).toMatch(/not in the client's words/);
    const good = applyEdit(bad, "Client already has a logo");
    expect(good.checks).toEqual([]);
    expect(good.edited).toBe(true);
  });
});

describe("why this status", () => {
  const texts = [...SAMPLES.map((s) => s.text), ...CASES.map((c) => c.text)];
  test("a confirmed item shows no failed check, an unclear item shows at least one", async () => {
    for (const text of texts) {
      const a = await analyze(text, { now: NOW });
      for (const item of a.items) {
        const ex = explainItem(item, a.vague);
        const fails = ex.lines.filter((l) => l.result === "fail");
        if (ex.status === "confirmed") expect(fails, `${item.statement} / ${item.quote}`).toEqual([]);
        else expect(fails.length, `${item.statement} / ${item.quote}`).toBeGreaterThan(0);
      }
    }
  });

  test("the user's confirmation is shown as the deciding step", () => {
    const r = makeUserItem({ text: S.bakery.text, quote: "need a modern website quickly", slot: "design", now: NOW });
    if (!r.ok) throw new Error(r.error);
    const ex = explainItem({ ...r.item, userConfirmed: true }, []);
    expect(ex.status).toBe("confirmed");
    expect(ex.lines.at(-1)!.label).toMatch(/Confirmed by you/);
  });
});
