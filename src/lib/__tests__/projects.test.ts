import { describe, expect, it } from "vitest";
import { analyze } from "../analyze";
import { CASES } from "../eval/cases";
import { chosenTypes, detectTypes, findOutOfScope, slotsFor } from "../projects";
import { POST } from "../../app/api/analyze/route";
import { SAMPLES } from "../samples";
import { SLOTS } from "../slots";
import { computeReview } from "../status";
import type { SlotId } from "../types";

const NOW = new Date("2026-12-17T10:00:00+05:30");

async function run(text: string) {
  const a = await analyze(text, { now: NOW });
  const r = computeReview(a.items, a.vague, { na: {} }, a.projects);
  const slot = (id: SlotId) => r.slots.find((s) => s.id === id);
  return { a, r, slot };
}

describe("project types: detection", () => {
  it("every website request in the evaluation set and the samples stays a website (the saree shop is an online store)", () => {
    // "add to cart and checkout with Razorpay ... ship across India": this one really is an online store.
    for (const c of CASES) expect(detectTypes(c.text), c.id).toEqual(c.id === "saree-email" ? ["store"] : ["website"]);
    const kind: Record<string, string[]> = { app: ["app"], store: ["store"] };
    for (const s of SAMPLES) expect(detectTypes(s.text), s.id).toEqual(kind[s.id] ?? ["website"]);
  });

  it("a website alone gets exactly the Round 2 checklist", () => {
    expect(slotsFor(["website"]).map((s) => s.id)).toEqual(SLOTS.map((s) => s.id));
    expect(slotsFor(undefined)).toBe(SLOTS);
  });

  it("names apps, stores and landing pages, and both types in a mixed request", () => {
    expect(detectTypes("We need an Android app for our gym")).toEqual(["app"]);
    expect(detectTypes("Hume ek app chahiye jisme customers order kar sakein")).toEqual(["app"]);
    expect(detectTypes("We want an online store for our sarees")).toEqual(["store"]);
    expect(detectTypes("Need a landing page for our webinar")).toEqual(["landing"]);
    expect(detectTypes("We need a website and a mobile app for our restaurant")).toEqual(["website", "app"]);
    expect(detectTypes("Build a modern website quickly.")).toEqual(["website"]);
    expect(detectTypes("Please help, we need something online")).toEqual(["website"]);
  });

  it("does not take WhatsApp, approve or a web app as a mobile app", () => {
    expect(detectTypes("Website with a WhatsApp button, we approve the design first")).toEqual(["website"]);
    expect(detectTypes("We need a web app for our clinic")).toEqual(["website"]);
  });
});

describe("project types: mobile app", () => {
  const text =
    "We need an Android and iPhone app for our gym so members can log in with OTP and book classes. Budget is ₹1,50,000. Launch by 1 March 2027. We will publish it on the Play Store under our own account.";

  it("gets app decisions: platforms, log-in, store listing; not website-only ones", async () => {
    const { a, r } = await run(text);
    expect(a.projects).toEqual(["app"]);
    const ids = r.slots.map((s) => s.id);
    for (const id of ["platforms", "accounts", "storeListing", "backend"] as const) expect(ids).toContain(id);
    expect(ids).not.toContain("devices");
    expect(ids).not.toContain("hosting");
  });

  it("fills platforms, log-in and listing from the client's exact words", async () => {
    const { a, slot } = await run(text);
    expect(slot("platforms")!.status).toBe("confirmed");
    expect(slot("platforms")!.items[0].quote).toMatch(/Android and iPhone/);
    expect(slot("accounts")!.items.some((i) => /log in with OTP/.test(i.quote))).toBe(true);
    expect(slot("storeListing")!.items.some((i) => /Play Store/.test(i.quote))).toBe(true);
    for (const i of a.items) expect(a.text.slice(i.start, i.end)).toBe(i.quote);
  });

  it("the app sample: goal found, platforms named, 'phone number' is not a platform, questions say 'app'", async () => {
    const app = SAMPLES.find((x) => x.id === "app")!;
    const { r, slot } = await run(app.text);
    expect(slot("goal")!.status).toBe("confirmed");
    expect(slot("platforms")!.items.map((i) => i.statement)).toEqual(["Platforms: Android and iPhone (iOS)"]);
    expect(slot("platforms")!.items.some((i) => /phone number/.test(i.quote))).toBe(false);
    expect(r.questions.length).toBeGreaterThan(0);
    for (const q of r.questions) expect(q.text).not.toMatch(/website/i);
    const screens = r.slots.find((s) => s.id === "pages")!.question!;
    expect(screens.text).toMatch(/^How many screens/);
    expect(screens.hindi).toMatch(/स्क्रीन/);
  });

  it("an app request with no platform named asks which platforms", async () => {
    const { r, slot } = await run("We need a mobile app for our bakery so customers can order cakes. Budget ₹80,000.");
    expect(slot("platforms")!.status).toBe("missing");
    expect(r.questions.some((q) => q.slot === "platforms" && /Android, iPhone/.test(q.text))).toBe(true);
  });
});

describe("project types: online store", () => {
  const text =
    "We want an online store to sell our handmade candles, around 40 products. Customers can pay by UPI or cash on delivery, and we ship across India by courier. Returns are accepted within 7 days. Budget is ₹60,000.";

  it("gets store decisions and fills them", async () => {
    const { a, r, slot } = await run(text);
    expect(a.projects).toEqual(["store"]);
    const ids = r.slots.map((s) => s.id);
    for (const id of ["products", "payments", "shipping", "policies"] as const) expect(ids).toContain(id);
    expect(slot("payments")!.status).toBe("confirmed");
    expect(slot("shipping")!.status).toBe("confirmed");
    expect(slot("products")!.items.length).toBeGreaterThan(0);
    expect(slot("policies")!.items.some((i) => /Returns/.test(i.quote))).toBe(true);
  });

  it("'cash on delivery' is a payment method, not a shipping decision", async () => {
    const { slot } = await run("We want an online store for our pickles. Customers can pay by UPI or cash on delivery. Budget is ₹40,000.");
    expect(slot("payments")!.status).toBe("confirmed");
    expect(slot("shipping")!.status).not.toBe("confirmed");
    expect(slot("shipping")!.items.some((i) => /cash on delivery/.test(i.quote))).toBe(false);
  });

  it("a store with no payment method named leaves Payments open", async () => {
    const { slot } = await run("We want an online store for our sarees. Budget is ₹50,000.");
    expect(slot("payments")!.status).not.toBe("confirmed");
  });
});

describe("project types: landing page and mixed requests", () => {
  it("a landing page gets a main-action decision", async () => {
    const { a, slot } = await run("We need a landing page for our coaching webinar where people can register for the free class. Budget is ₹15,000.");
    expect(a.projects).toEqual(["landing"]);
    expect(slot("cta")).toBeDefined();
    expect(slot("cta")!.items.some((i) => /register/.test(i.quote))).toBe(true);
  });

  it("a website and an app: both sets of decisions, each once", async () => {
    const { a, r } = await run("We need a website and an Android app for our restaurant. Budget is ₹1,20,000.");
    expect(a.projects).toEqual(["website", "app"]);
    const ids = r.slots.map((s) => s.id);
    expect(ids).toContain("hosting");
    expect(ids).toContain("platforms");
    expect(new Set(ids).size).toBe(ids.length);
    expect(a.notices.some((n) => /website \+ mobile app/.test(n))).toBe(true);
  });
});

describe("out of scope", () => {
  it("lists a logo and social media as out of scope, not as requirements", async () => {
    const { a, slot } = await run("We need a website for our salon in Dehradun. Also design a new logo for us and manage our Instagram page.");
    expect(a.outOfScope!.map((o) => o.what)).toEqual(expect.arrayContaining(["Logo design", "Social media management"]));
    expect(a.items.some((i) => /logo/i.test(i.quote))).toBe(false);
    expect(slot("design")!.status).not.toBe("confirmed");
    for (const o of a.outOfScope!) expect(a.text.slice(o.start, o.end)).toBe(o.text);
  });

  it("'we already have a logo' is a design reference, not out of scope", () => {
    expect(findOutOfScope("We already have a logo and brand colours.")).toEqual([]);
    for (const s of SAMPLES.filter((x) => x.id !== "store")) expect(findOutOfScope(s.text), s.id).toEqual([]);
    expect(findOutOfScope(SAMPLES.find((x) => x.id === "store")!.text).map((o) => o.what)).toEqual(["Logo design", "Social media management"]);
  });

  it("nothing in the evaluation set is out of scope", () => {
    for (const c of CASES) expect(findOutOfScope(c.text), c.id).toEqual([]);
  });
});

describe("out of scope: what stays", () => {
  it("a sentence that also asks for a logo keeps its other requirements, and the logo does not settle design", async () => {
    const { a, slot } = await run("We need a website for our cafe in Pune with our menu and also a new logo.");
    expect(a.outOfScope!.map((o) => o.what)).toEqual(["Logo design"]);
    expect(slot("pages")!.items.length).toBeGreaterThan(0);
    expect(slot("design")!.status).not.toBe("confirmed");
  });
});

describe("project type chosen by the user", () => {
  const GYM = "We run a gym in Dehradun. Members should be able to book classes and log in with their phone number. Budget is ₹1,50,000.";

  it("accepts known types only, each once, in a fixed order", () => {
    expect(chosenTypes(["store", "app", "app", "boat"])).toEqual(["app", "store"]);
    expect(chosenTypes(["boat"])).toBeNull();
    expect(chosenTypes("app")).toBeNull();
    expect(chosenTypes(undefined)).toBeNull();
  });

  it("a chosen type replaces the detected one and brings its decisions", async () => {
    const auto = await analyze(GYM, { now: NOW });
    expect(auto.projects).toEqual(["website"]);
    expect(auto.projectsChosen).toBe(false);
    const app = await analyze(GYM, { now: NOW, projects: ["app"] });
    expect(app.projects).toEqual(["app"]);
    expect(app.projectsChosen).toBe(true);
    expect(app.notices.some((n) => n.startsWith("Reviewed as mobile app"))).toBe(true);
    const ids = computeReview(app.items, app.vague, { na: {} }, app.projects).slots.map((s) => s.id);
    expect(ids).toContain("platforms");
    expect(ids).toContain("accounts");
    // Every quote is still the client's own words.
    for (const i of app.items) expect(GYM.slice(i.start, i.end)).toBe(i.quote);
  });

  it("choosing Website for an app request gives exactly the Round 2 checklist", async () => {
    const text = SAMPLES.find((x) => x.label === "Mobile app")!.text;
    const a = await analyze(text, { now: NOW, projects: ["website"] });
    expect(computeReview(a.items, a.vague, { na: {} }, a.projects).slots.map((s) => s.id)).toEqual(SLOTS.map((s) => s.id));
  });

  it("the API takes the choice, ignores unknown types and never mixes up cached reviews", async () => {
    const post = (body: object) => POST(new Request("http://x/api/analyze", { method: "POST", headers: { "content-type": "application/json", "x-forwarded-for": "10.77.0.1" }, body: JSON.stringify(body) }));
    const a = await (await post({ text: GYM, projects: ["app"] })).json();
    const b = await (await post({ text: GYM })).json();
    const c = await (await post({ text: GYM, projects: ["boat"] })).json();
    expect(a.projects).toEqual(["app"]);
    expect(b.projects).toEqual(["website"]);
    expect(c.projects).toEqual(["website"]);
    expect(c.projectsChosen).toBe(false);
  });
});
