"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import type { StatusSnapshot } from "@/lib/metrics";

type Status = StatusSnapshot & { models: { gemini: string[]; second: string | null; coolingDown: { model: string; seconds: number; why: string }[] } };

const fmtMs = (ms: number | null) => (ms === null ? "–" : ms < 1000 ? `${ms} ms` : `${(ms / 1000).toFixed(1)} s`);
const fmtSince = (t: number) => new Date(t).toLocaleString("en-IN", { dateStyle: "medium", timeStyle: "short", timeZone: "Asia/Kolkata" });
const PATH_LABEL = { gemini: "Gemini", "second provider": "Second provider", "rule check": "Rule check", reused: "Reused (same text reviewed recently)" } as const;

function Row({ name, state, note }: { name: string; state: "ready" | "cooling" | "off" | "always"; note: string }) {
  const tone = { ready: "bg-mint-2 text-teal", cooling: "bg-amber-2 text-amber-ink", off: "bg-slate text-ink-3", always: "bg-mint-2 text-teal" }[state];
  const label = { ready: "Ready", cooling: "Cooling down", off: "Not configured", always: "Always on" }[state];
  return (
    <li className="flex flex-wrap items-baseline gap-x-3 gap-y-1 py-2.5">
      <span className="min-w-[13rem] font-medium text-ink">{name}</span>
      <span className={`rounded-[6px] px-2 py-0.5 text-[12.5px] font-semibold ${tone}`}>{label}</span>
      <span className="text-[13.5px] text-ink-2">{note}</span>
    </li>
  );
}

/** Live service numbers, read from the review API (the same server function that runs the reviews). */
export function StatusLive() {
  const [s, setS] = useState<Status | null>(null);
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    let alive = true;
    const load = () =>
      fetch("/api/analyze", { cache: "no-store" })
        .then((r) => (r.ok ? r.json() : Promise.reject(new Error(String(r.status)))))
        .then((j: Status) => alive && (setS(j), setFailed(false)))
        .catch(() => alive && setFailed(true));
    load();
    const id = window.setInterval(load, 15_000);
    return () => {
      alive = false;
      window.clearInterval(id);
    };
  }, []);

  const total = s ? Object.values(s.paths).reduce((a, b) => a + b, 0) : 0;
  const share = (n = 0) => (total ? `${Math.round((n / total) * 100)}%` : "–");
  const coolOf = (label: string) => s?.models.coolingDown.find((c) => c.model === label);

  return (
    <main className="mx-auto w-full max-w-[1100px] px-5 pt-14 pb-24 sm:px-8">
      <h1 className="font-serif text-[40px] leading-[1.08] font-semibold tracking-[-0.01em] text-ink sm:text-[52px]">Service status</h1>
      <p className="mt-5 max-w-[66ch] text-[16px] leading-relaxed text-ink-2">
        Which AI path is answering reviews right now, how long reviews take, and how often the verifier throws out an AI quote that is not in the client&rsquo;s words. Only counts and times are kept, never the request
        text. They live in the memory of the server instance that runs reviews, so they start again when it restarts{s ? ` (this one since ${fmtSince(s.since)})` : ""}. The page refreshes every 15 seconds.
      </p>

      {failed && !s && <p className="paper mt-10 px-6 py-5 text-ink-2">The status could not be loaded. The review service may be starting; try again in a minute.</p>}
      {!s && !failed && <p className="mt-10 text-ink-3">Loading the live numbers…</p>}

      {s && (
        <>
          <section className="paper mt-10 px-6 py-5">
            <h2 className="font-serif text-[24px] font-semibold text-ink">The model chain</h2>
            <p className="mt-1 text-[14px] text-ink-2">Gemini is asked first, trying its models in order. If it has not answered within 4 seconds, the second provider starts in parallel and the first valid answer wins. A model that is out of quota or slow is skipped for a while; the rule check always answers.</p>
            <ul className="mt-3 divide-y divide-rule-2">
              {s.models.gemini.length === 0 && <Row name="Gemini" state="off" note="No key on this server" />}
              {s.models.gemini.map((m) => {
                const c = coolOf(m);
                return <Row key={m} name={`Gemini · ${m}`} state={c ? "cooling" : "ready"} note={c ? `${c.why}, about ${Math.max(1, Math.ceil(c.seconds / 60))} min left` : "Will be tried"} />;
              })}
              <Row
                name={s.models.second ? `Second provider · ${s.models.second}` : "Second provider"}
                state={!s.models.second ? "off" : coolOf(s.models.second) ? "cooling" : "ready"}
                note={!s.models.second ? "No key on this server" : coolOf(s.models.second)?.why ?? "Starts in parallel if Gemini has not answered in 4 s"}
              />
              <Row name="Rule check (no AI)" state="always" note="Same quote and support checks; used when no model answers" />
            </ul>
          </section>

          {s.window.reviews === 0 && (
            <p className="paper mt-8 px-6 py-4 text-[14.5px] text-ink-2">
              No reviews on this server instance yet (it started {fmtSince(s.since)}). Run a review in the app and come back; the hosting platform may send it to another instance, so the counts can stay at zero.{" "}
              <Link href="/" className="font-semibold text-ink underline decoration-rule underline-offset-4">
                Open the app
              </Link>
            </p>
          )}

          <section className="mt-8 grid gap-4 sm:grid-cols-4">
            {[
              [String(s.window.reviews), "reviews since the instance started"],
              [String(s.window.lastHour), "in the last hour"],
              [s.verifier.removedShare === null ? "–" : `${Math.round(s.verifier.removedShare * 100)}%`, "of AI proposals removed by the quote check"],
              [String(s.injectionHeld), "reviews with a line held as an instruction to the AI"],
            ].map(([n, l]) => (
              <div key={l} className="paper px-5 py-4">
                <div className="font-serif text-[32px] leading-none font-semibold text-ink tabular-nums">{n}</div>
                <div className="mt-2 text-[13.5px] leading-snug text-ink-2">{l}</div>
              </div>
            ))}
          </section>

          <section className="paper mt-8 overflow-x-auto">
            <table className="w-full min-w-[560px] text-left text-[14.5px]">
              <thead>
                <tr className="border-b border-rule-2 text-[12.5px] text-ink-3">
                  <th className="px-6 py-3 font-semibold">Who answered</th>
                  <th className="px-3 py-3 text-right font-semibold">Reviews</th>
                  <th className="px-3 py-3 text-right font-semibold">Share</th>
                  <th className="px-3 py-3 text-right font-semibold">Median time</th>
                  <th className="px-6 py-3 text-right font-semibold">90% within</th>
                </tr>
              </thead>
              <tbody>
                {(["gemini", "second provider", "rule check", "reused"] as const).map((p) => (
                  <tr key={p} className="border-b border-rule-2 last:border-0">
                    <td className="px-6 py-2.5 text-ink">{PATH_LABEL[p]}</td>
                    <td className="px-3 py-2.5 text-right tabular-nums">{s.paths[p] ?? 0}</td>
                    <td className="px-3 py-2.5 text-right tabular-nums">{share(s.paths[p])}</td>
                    <td className="px-3 py-2.5 text-right tabular-nums">{p === "reused" ? "–" : fmtMs(s.latencyMs[p]?.median ?? null)}</td>
                    <td className="px-6 py-2.5 text-right tabular-nums">{p === "reused" ? "–" : fmtMs(s.latencyMs[p]?.p90 ?? null)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </section>

          <section className="mt-8 grid gap-4 sm:grid-cols-3">
            <div className="paper px-6 py-4">
              <h3 className="text-[13px] font-semibold text-ink-3">Verifier</h3>
              <p className="mt-2 text-[14.5px] text-ink">
                {s.verifier.kept} AI requirements kept, {s.verifier.removed} removed because the quote was not in the client&rsquo;s words.
              </p>
            </div>
            <div className="paper px-6 py-4">
              <h3 className="text-[13px] font-semibold text-ink-3">Fallback</h3>
              <p className="mt-2 text-[14.5px] text-ink">{s.fellBack} reviews fell back to the rule check because no AI model answered in time.</p>
            </div>
            <div className="paper px-6 py-4">
              <h3 className="text-[13px] font-semibold text-ink-3">Requests seen</h3>
              <p className="mt-2 text-[14.5px] text-ink">
                {Object.entries(s.languages)
                  .map(([k, v]) => `${v} ${{ en: "English", hinglish: "Hinglish", hi: "Hindi" }[k] ?? k}`)
                  .join(", ") || "None yet"}
                {Object.keys(s.projects).length
                  ? `; ${Object.entries(s.projects)
                      .map(([k, v]) => `${v} ${k}`)
                      .join(", ")}`
                  : ""}
              </p>
            </div>
          </section>

          <p className="mt-8 max-w-[70ch] text-[13px] leading-relaxed text-ink-3">
            The hosting platform can run more than one server instance, and each keeps its own counts, so two visits can show different numbers. The same data as JSON:{" "}
            <a href="/api/analyze" className="underline decoration-rule underline-offset-4 hover:text-ink">
              GET /api/analyze
            </a>
            .
          </p>
        </>
      )}
    </main>
  );
}
