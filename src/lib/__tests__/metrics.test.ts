import { beforeEach, describe, expect, it } from "vitest";
import { pathOf, recordReview, resetMetrics, snapshot } from "../metrics";
import type { Analysis } from "../types";
import { GET } from "../../app/api/analyze/route";

const base = (over: Partial<Analysis>): Analysis =>
  ({ text: "secret client text", mode: "model", model: "gemini-3.8-flash", items: [], vague: [], rejected: [], speakers: [], clientSpeaker: null, insufficient: false, notices: [], ms: 10, ...over }) as Analysis;

describe("service metrics", () => {
  beforeEach(() => resetMetrics());

  it("names the path that answered", () => {
    expect(pathOf(base({}), false)).toBe("gemini");
    expect(pathOf(base({ model: "OpenRouter free models" }), false)).toBe("second provider");
    expect(pathOf(base({ mode: "rules", model: undefined }), false)).toBe("rule check");
    expect(pathOf(base({}), true)).toBe("reused");
  });

  it("counts paths, times, verifier removals, fallbacks and held instructions", () => {
    const item = { id: "a" } as Analysis["items"][number];
    recordReview(base({ items: [item, item, item], rejected: [{ statement: "x", quote: "y", reason: "z" }] as Analysis["rejected"] }), { reused: false, ms: 4000, aiConfigured: true });
    recordReview(base({ mode: "rules", model: undefined }), { reused: false, ms: 50, aiConfigured: true });
    recordReview(base({ injection: [{ start: 0, end: 1, text: "x" }] }), { reused: true, ms: 1, aiConfigured: true });
    const s = snapshot();
    expect(s.window.reviews).toBe(3);
    expect(s.paths).toEqual({ gemini: 1, "rule check": 1, reused: 1 });
    expect(s.latencyMs.gemini.median).toBe(4000);
    expect(s.verifier).toEqual({ kept: 3, removed: 1, removedShare: 0.25 });
    expect(s.fellBack).toBe(1);
    expect(s.injectionHeld).toBe(1);
  });

  it("never keeps the request text", () => {
    recordReview(base({}), { reused: false, ms: 1, aiConfigured: true });
    expect(JSON.stringify(snapshot())).not.toContain("secret client text");
  });

  it("serves the counts and the model chain from the review API, never cached", async () => {
    recordReview(base({}), { reused: false, ms: 900, aiConfigured: true });
    const res = await GET();
    expect(res.headers.get("cache-control")).toBe("no-store");
    const j = await res.json();
    expect(j.window.reviews).toBe(1);
    expect(j.models).toHaveProperty("coolingDown");
    expect(JSON.stringify(j)).not.toMatch(/key|secret client text/i);
  });
});
