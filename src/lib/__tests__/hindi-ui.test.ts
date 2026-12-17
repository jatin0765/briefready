import { describe, expect, it } from "vitest";
import { analyze } from "../analyze";
import { CASES } from "../eval/cases";
import { HELDOUT_CASES } from "../eval/heldout-cases";
import { HINGLISH_CASES } from "../eval/hinglish-cases";
import { toHindi } from "../hi-text";
import { SAMPLES } from "../samples";
import { computeReview } from "../status";

const NOW = new Date("2026-12-17T10:00:00+05:30");
const dev = /[\u0900-\u097F]/;

/**
 * With the interface in Hindi, every message the engine writes must be shown in Hindi. This runs
 * every sample and every evaluation request and checks each check line, notice and slot reason.
 */
describe("Hindi interface covers every engine message", () => {
  it("translates every check, notice and slot reason the engine produces", async () => {
    const texts = [...SAMPLES.map((s) => s.text), ...[...CASES, ...HINGLISH_CASES, ...HELDOUT_CASES].map((c) => c.text)];
    const missing = new Set<string>();
    for (const t of texts) {
      const a = await analyze(t, { now: NOW });
      const r = computeReview(a.items, a.vague, { na: {} }, a.projects);
      const lines = [...a.items.flatMap((i) => i.checks), ...a.notices, ...r.slots.flatMap((s) => s.reasons)];
      for (const l of lines) if (!dev.test(toHindi(l))) missing.add(l);
    }
    expect([...missing]).toEqual([]);
  });
});
