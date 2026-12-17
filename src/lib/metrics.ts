/**
 * Observability for the live service: counts and timings of recent reviews, kept in this server
 * instance's memory. No request text, quote or client detail is stored: only which path answered
 * (Gemini, the second provider, the rule check or the reuse cache), how long it took and how many
 * AI quotes the verifier kept or removed. Memory resets when the server instance restarts.
 */
import type { Analysis } from "./types";

export type ReviewPath = "gemini" | "second provider" | "rule check" | "reused";

export interface ReviewEvent {
  at: number;
  path: ReviewPath;
  ms: number;
  /** Requirements kept after the quote and support checks. */
  kept: number;
  /** AI proposals removed because the quote was not in the client's words. */
  removed: number;
  injection: boolean;
  lang: string;
  projects: string[];
  /** The AI was configured but did not answer (quota, busy, timeout): the rule check took over. */
  fellBack: boolean;
}

const MAX = 500;
// Kept on globalThis so the API route that records and the page that reads share one store
// (Next.js can load this module separately for each).
const store = ((globalThis as unknown as { __briefreadyMetrics?: { events: ReviewEvent[]; startedAt: number } }).__briefreadyMetrics ??= {
  events: [],
  startedAt: Date.now(),
});
const events = store.events;
const startedAt = store.startedAt;

export function pathOf(a: Pick<Analysis, "mode" | "model">, reused: boolean): ReviewPath {
  if (reused) return "reused";
  if (a.mode === "rules") return "rule check";
  return a.model && a.model.startsWith("gemini") ? "gemini" : "second provider";
}

/** Record one finished review. Only counts and times are kept. */
export function recordReview(a: Analysis, opts: { reused: boolean; ms: number; aiConfigured: boolean }, now = Date.now()) {
  events.push({
    at: now,
    path: pathOf(a, opts.reused),
    ms: opts.ms,
    kept: a.items.length,
    removed: a.rejected.length,
    injection: Boolean(a.injection?.length),
    lang: a.lang ?? "en",
    projects: a.projects ?? ["website"],
    fellBack: opts.aiConfigured && a.mode === "rules",
  });
  if (events.length > MAX) events.splice(0, events.length - MAX);
}

/** For tests. */
export function resetMetrics() {
  events.length = 0;
}

function pct(xs: number[], p: number): number | null {
  if (!xs.length) return null;
  const s = [...xs].sort((a, b) => a - b);
  return s[Math.min(s.length - 1, Math.floor((p / 100) * s.length))];
}

const count = <T extends string>(xs: T[]) => xs.reduce<Record<string, number>>((m, x) => ((m[x] = (m[x] ?? 0) + 1), m), {});

export interface StatusSnapshot {
  since: number;
  window: { reviews: number; lastHour: number };
  paths: Record<string, number>;
  latencyMs: Record<string, { median: number | null; p90: number | null }>;
  verifier: { kept: number; removed: number; removedShare: number | null };
  fellBack: number;
  injectionHeld: number;
  languages: Record<string, number>;
  projects: Record<string, number>;
}

export function snapshot(now = Date.now()): StatusSnapshot {
  const fresh = events.filter((e) => e.path !== "reused");
  const latency: StatusSnapshot["latencyMs"] = {};
  for (const p of ["gemini", "second provider", "rule check"] as ReviewPath[]) {
    const ms = fresh.filter((e) => e.path === p).map((e) => e.ms);
    latency[p] = { median: pct(ms, 50), p90: pct(ms, 90) };
  }
  const ai = fresh.filter((e) => e.path === "gemini" || e.path === "second provider");
  const kept = ai.reduce((n, e) => n + e.kept, 0);
  const removed = ai.reduce((n, e) => n + e.removed, 0);
  return {
    since: startedAt,
    window: { reviews: events.length, lastHour: events.filter((e) => now - e.at < 3_600_000).length },
    paths: count(events.map((e) => e.path)),
    latencyMs: latency,
    verifier: { kept, removed, removedShare: kept + removed ? removed / (kept + removed) : null },
    fellBack: events.filter((e) => e.fellBack).length,
    injectionHeld: events.filter((e) => e.injection).length,
    languages: count(events.map((e) => e.lang)),
    projects: count(events.flatMap((e) => e.projects)),
  };
}
