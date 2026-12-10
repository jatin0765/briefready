import { expect, test } from "vitest";
import { coolDownFor } from "../model";

test("a daily quota error waits until the Pacific midnight reset", () => {
  // 10 Dec 2026, 20:30 IST = 06:59 PST; reset at 08:00 UTC on 11 Dec (13:30 IST).
  const now = Date.parse("2026-12-10T15:00:00Z");
  const cd = coolDownFor('429 RESOURCE_EXHAUSTED quotaId: "GenerateRequestsPerDayPerProjectPerModel-FreeTier"', now)!;
  expect(cd.why).toBe("day");
  expect(Math.round(cd.ms / 60000)).toBe(17 * 60);
});

test("a per-minute limit waits as long as the API asks", () => {
  const cd = coolDownFor("429 Quota exceeded for metric requests per minute. Please retry in 23.5s.")!;
  expect(cd.why).toBe("minute");
  expect(cd.ms).toBe(23500);
});

test("a busy model is left alone briefly; other errors are not cooled down", () => {
  expect(coolDownFor("503 UNAVAILABLE: The model is overloaded")!.why).toBe("busy");
  expect(coolDownFor("invalid JSON in response")).toBeNull();
});
