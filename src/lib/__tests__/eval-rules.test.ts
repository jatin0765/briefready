import { expect, test } from "vitest";
import { runEval } from "../eval/run";

// Development set: the rule check was tuned on these cases, so this guards against regressions;
// it is not a held-out score.
test("rule-only evaluation on the 10 labelled cases", async () => {
  const out = await runEval({ withPlain: false });
  expect(out.briefready.falseConfirmed).toBe(0);
  expect(out.briefready.inventedNumbersInBrief).toBe(0);
  expect(out.briefready.p1Correct).toBeGreaterThanOrEqual(48);
});
