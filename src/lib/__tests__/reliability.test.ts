import { describe, expect, it } from "vitest";
import { analyze } from "../analyze";
import { cleanPaste } from "../paste";
import { computeReview } from "../status";

describe("pasted HTML", () => {
  it("removes tags and scripts, keeps the words and line breaks", () => {
    const r = cleanPaste("<div><p>We need a <b>website</b> for our bakery.</p><script>alert(1)</script><p>Budget &#8377;20,000 &amp; live by 1 March 2027</p></div>");
    expect(r.changed).toBe(true);
    expect(r.text).toBe("We need a website for our bakery.\nBudget ₹20,000 & live by 1 March 2027");
  });

  it("leaves ordinary text exactly as pasted, even with < and >", () => {
    const t = "Budget < 50k and pages > 3, we need a website.";
    expect(cleanPaste(t)).toEqual({ text: t, changed: false });
  });
});

describe("odd input never breaks the review", () => {
  const odd = [
    "website",
    "12345 67890",
    "🎂🎂🎂 🍰🍰",
    "We need a website for our shop ".repeat(230),
    "We need a website for our cafe.\r\n\tBudget is ₹25,000.\r\n\tLive by 1 March 2027.",
    "​​website​ chahiye budget 20k",
    "?!?!?! ... ,,,, ;;;;",
    "[10:00] A: hi\n[10:01] B: need a website for my gym, budget 20k",
    "Client reply\n\nClient reply\n",
  ];
  for (const t of odd) {
    it(`handles ${JSON.stringify(t.slice(0, 30))}`, async () => {
      const a = await analyze(t, {});
      const r = computeReview(a.items, a.vague, { na: {} }, a.projects);
      expect(r.slots.length).toBeGreaterThan(0);
      for (const i of a.items) expect(a.text.slice(i.start, i.end)).toBe(i.quote);
    });
  }

  it("the same request twice gives the same review", async () => {
    const t = "We need a website for our bakery in Dehradun with online cake orders. Budget ₹40,000. Live by 20 January 2027.";
    const a = await analyze(t, {});
    const b = await analyze(t, {});
    expect(b.items.map((i) => [i.slot, i.quote])).toEqual(a.items.map((i) => [i.slot, i.quote]));
  });
});

describe("who is the client in a chat", () => {
  it("with no agency marks, the speaker who asks for the work is the client", async () => {
    const a = await analyze("[10:00] A: hi\n[10:01] B: need a website for my gym, budget 20k", {});
    expect(a.clientSpeaker).toBe("B");
    expect(a.items.length).toBeGreaterThan(0);
  });

  it("a speaker marked as the agency is never chosen, as before", async () => {
    const a = await analyze("[10:00] Arjun (agency): what do you need?\n[10:01] Kavya: A website for my yoga studio.", {});
    expect(a.clientSpeaker).toBe("Kavya");
  });
});
