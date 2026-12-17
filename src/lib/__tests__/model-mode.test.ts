import { describe, expect, it } from "vitest";
import { analyze } from "../analyze";
import type { ModelOutput } from "../model";
import { reconcile, REPLY_MARK, effectiveItems } from "../reconcile";
import { SAMPLES } from "../samples";
import { computeReview } from "../status";
import { composeBrief } from "../brief";

/**
 * The Round 3 features with the AI on. The model is replaced by a fixed answer written the way
 * Gemini answers (English statements, exact quotes in the client's script, website slots only),
 * so the whole pipeline after the model runs exactly as on the live site.
 */
const NOW = new Date("2026-12-17T10:00:00+05:30");
type Item = ModelOutput["items"][number];
const it_ = (slot: Item["slot"], statement: string, quote: string, polarity: Item["polarity"] = "include", condition: Item["condition"] = "none"): Item => ({ slot, statement, quote, polarity, condition });
const mock = (items: Item[], vague: ModelOutput["vague_terms"] = []) => async () => ({ model: "mock-gemini", output: { deliverable_named: true, items, vague_terms: vague } });
const sample = (id: string) => SAMPLES.find((s) => s.id === id)!;

describe("AI mode: client-reply reconciliation", () => {
  it("maps the 5 bakery answers when the AI proposes them", async () => {
    const b = sample("bakery");
    const text = `${b.text}${REPLY_MARK}${b.reply}`;
    const a = await analyze(text, {
      now: NOW,
      modelCall: mock(
        [
          it_("goal", "Website for a second bakery outlet in Dehradun", "we’re opening a second outlet of our bakery in Dehradun and need a modern website"),
          it_("pages", "Show the menu and photos", "It should show our menu and photos"),
          it_("features", "Online cake ordering", "customers should be able to order cakes online"),
          it_("design", "Client already has a logo", "We already have a logo"),
          it_("devices", "Mobile friendly", "mobile friendly"),
          it_("deadline", "Live before the launch on 20 January", "We want it live before the launch on 20 January"),
          it_("budget", "Budget is flexible", "Budget is flexible, let’s discuss"),
          it_("deadline", "Launch on 20 January 2027", "Launch is 20 Jan 2027"),
          it_("budget", "Budget around ₹40,000", "Budget is around ₹40,000"),
          it_("pages", "Home, Menu, Gallery and Contact pages", "We need 4 pages: Home, Menu, Gallery and Contact"),
          it_("features", "UPI payment and store pickup", "Customers pay by UPI and pick up from the store"),
          it_("content", "Client sends photos and menu text", "We’ll send all the photos and menu text"),
        ],
        [{ term: "modern", slot: "design" }, { term: "quickly", slot: "deadline" }, { term: "flexible", slot: "budget" }],
      ),
    });
    expect(a.mode).toBe("model");
    expect(a.rejected).toEqual([]);
    const rec = reconcile(a.text, a.items, a.vague, { na: {} }, a.projects)!;
    const by = Object.fromEntries(rec.answers.map((x) => [x.slot, x]));
    for (const slot of ["deadline", "budget", "pages", "features", "content"] as const) {
      expect(by[slot]?.question?.id, slot).toBe(`q-${slot}`);
      expect(by[slot].after, slot).toBe("confirmed");
    }
    const all = Object.fromEntries(rec.answers.map((x) => [x.id, "accepted" as const]));
    const r = computeReview(effectiveItems(a.items, rec, all), a.vague, { na: {} }, a.projects);
    expect(r.readiness.openP1).toEqual([]);
  });

  it("a reply quote the AI made up is removed, never matched to a question", async () => {
    const b = sample("bakery");
    const text = `${b.text}${REPLY_MARK}Budget is around ₹40,000.`;
    const a = await analyze(text, {
      now: NOW,
      modelCall: mock([it_("budget", "Budget ₹45,000", "Budget is ₹45,000"), it_("budget", "Budget around ₹40,000", "Budget is around ₹40,000")]),
    });
    expect(a.rejected.map((r) => r.quote)).toEqual(["Budget is ₹45,000"]);
    const rec = reconcile(a.text, a.items, a.vague)!;
    expect(rec.answers.find((x) => x.slot === "budget")!.quotes.map((q) => q.text)).toEqual(["Budget is around ₹40,000"]);
  });
});

describe("AI mode: project types", () => {
  it("the app sample: the AI's website slots become app decisions", async () => {
    const a = await analyze(sample("app").text, {
      now: NOW,
      modelCall: mock([
        it_("goal", "Mobile app for gym members", "we run a gym in Dehradun and want a mobile app for our members"),
        it_("features", "Members log in with phone number and book classes", "They should be able to log in with their phone number and book classes"),
        it_("devices", "Works on Android and iPhone", "It must work on Android and iPhone"),
        it_("hosting", "Published on Play Store and App Store under client account", "We will publish it on the Play Store and App Store under our own account"),
        it_("budget", "Budget around ₹1,50,000", "Budget is around ₹1,50,000"),
        it_("deadline", "Live by 1 April 2027", "we want it live by 1 April 2027"),
      ]),
    });
    const r = computeReview(a.items, a.vague, { na: {} }, a.projects);
    const st = (id: string) => r.slots.find((s) => s.id === id);
    expect(a.projects).toEqual(["app"]);
    expect(st("platforms")!.status).toBe("confirmed");
    expect(st("accounts")!.items.length).toBeGreaterThan(0);
    expect(st("storeListing")!.status).toBe("confirmed");
    expect(st("devices")).toBeUndefined();
    expect(st("hosting")).toBeUndefined();
    for (const q of r.questions) expect(q.text).not.toMatch(/website/i);
  });

  it("the store sample: payments and shipping from the AI's feature items; the logo line is out of scope", async () => {
    const a = await analyze(sample("store").text, {
      now: NOW,
      modelCall: mock([
        it_("goal", "Online store for handmade candles", "I sell handmade candles on Instagram and now want an online store"),
        it_("pages", "Around 40 products at launch", "Around 40 products to start"),
        it_("features", "UPI and cash on delivery payments", "Customers should pay by UPI or cash on delivery"),
        it_("features", "Shipping across India by courier", "we ship across India by courier"),
        it_("design", "Design a new logo", "Also please design a new logo"),
        it_("budget", "Budget ₹60,000", "Budget is ₹60,000"),
      ]),
    });
    const r = computeReview(a.items, a.vague, { na: {} }, a.projects);
    const st = (id: string) => r.slots.find((s) => s.id === id)!;
    expect(st("payments").status).toBe("confirmed");
    expect(st("shipping").status).toBe("confirmed");
    expect(st("shipping").items.every((i) => !/cash on delivery/.test(i.quote))).toBe(true);
    expect(st("products").items.length).toBeGreaterThan(0);
    expect(a.items.some((i) => /logo/i.test(i.quote))).toBe(false);
    expect(a.outOfScope!.map((o) => o.what)).toContain("Logo design");
  });
});

describe("AI mode: Hindi (Devanagari)", () => {
  it("English statements from the AI are supported by Devanagari quotes", async () => {
    const a = await analyze(sample("hindi").text, {
      now: NOW,
      modelCall: mock(
        [
          it_("goal", "Website for a clinic", "हमें अपने क्लिनिक के लिए एक सुंदर सी वेबसाइट चाहिए"),
          it_("features", "Patients can book appointments", "मरीज़ अपॉइंटमेंट बुक कर सकें"),
          it_("features", "No online payment", "ऑनलाइन पेमेंट नहीं चाहिए", "exclude"),
          it_("pages", "Home, Doctors and Contact pages", "होम, डॉक्टर्स और संपर्क पेज हों"),
          it_("budget", "Budget ₹40,000", "बजट 40 हज़ार रुपये है"),
          it_("deadline", "Live by 15 January", "वेबसाइट 15 जनवरी तक लाइव होनी चाहिए"),
        ],
        [{ term: "सुंदर", slot: "design" }],
      ),
    });
    expect(a.rejected).toEqual([]);
    const r = computeReview(a.items, a.vague, { na: {} }, a.projects);
    const st = (id: string) => r.slots.find((s) => s.id === id)!;
    for (const i of a.items) expect(a.text.slice(i.start, i.end)).toBe(i.quote);
    expect(st("budget").status).toBe("confirmed");
    expect(st("pages").status).toBe("confirmed");
    expect(st("features").status).toBe("confirmed");
    // "15 जनवरी" has no year: the deadline asks for it.
    expect(st("deadline").status).toBe("unclear");
    expect(st("deadline").question!.hindi).toBe("क्या लॉन्च 15 जनवरी 2027 को है?");
    expect(st("design").status).toBe("unclear");
  });

  it("an AI statement that adds a fact the Hindi quote does not have is held as Check", async () => {
    const a = await analyze("हमें अपनी बेकरी के लिए वेबसाइट चाहिए। बजट 40 हज़ार रुपये है।", {
      now: NOW,
      modelCall: mock([it_("budget", "Budget ₹50,000", "बजट 40 हज़ार रुपये है"), it_("features", "Online cake ordering", "हमें अपनी बेकरी के लिए वेबसाइट चाहिए")]),
    });
    const r = computeReview(a.items, a.vague, { na: {} }, a.projects);
    expect(r.slots.find((s) => s.id === "budget")!.status).not.toBe("confirmed");
    expect(r.slots.find((s) => s.id === "features")!.status).not.toBe("confirmed");
  });
});

// Live on 17 Dec, one AI answer marked every item of the gym app "exclude": the brief listed the app, log-in, budget and
// date under "Explicitly excluded" and had no goal. The code now decides that: "exclude" needs a "no", "don't",
// "nahi"... in the client's own words, and "maybe later" needs a "maybe", "later"...
describe("AI mode: the model cannot rule out what the client asked for", () => {
  it("an AI 'exclude' without a negation in the quote stays a requirement; a real one stays excluded", async () => {
    const text = "Hi, we run a gym in Dehradun and want a mobile app for our members. They should be able to log in with their phone number and book classes. We don't need online payment. Budget is around ₹1,50,000 and we want it live by 1 April 2027.";
    const a = await analyze(text, {
      now: NOW,
      modelCall: mock([
        it_("goal", "Mobile app for gym members", "we run a gym in Dehradun and want a mobile app for our members", "exclude"),
        it_("features", "Book classes", "book classes", "exclude", "optional"),
        it_("features", "No online payment", "We don't need online payment", "exclude"),
        it_("budget", "₹1,50,000", "Budget is around ₹1,50,000", "exclude"),
        it_("deadline", "1 April 2027", "we want it live by 1 April 2027", "exclude", "conditional"),
      ]),
    });
    const by = (s: string) => a.items.filter((i) => i.source === "model" && i.statement === s)[0];
    expect(by("Mobile app for gym members").polarity).toBe("include");
    expect(by("Book classes").polarity).toBe("include");
    expect(by("Book classes").condition).toBe("none");
    expect(by("1 April 2027").condition).toBe("none");
    expect(by("No online payment").polarity).toBe("exclude");
    const brief = composeBrief(a.items, a.vague, computeReview(a.items, a.vague, { na: {} }, a.projects), text, a.projects);
    expect(brief.summary).toBe("Mobile app for gym members");
    expect(brief.excluded.map((e) => e.text)).toEqual(["No online payment"]);
  });
});
