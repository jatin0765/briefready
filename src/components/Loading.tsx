"use client";

import { AnimatePresence, motion } from "motion/react";
import type { Progress, StepId } from "@/lib/types";
import type { StringKey } from "@/lib/strings";
import { usePrefs } from "./prefs";
import { IconCheck } from "./ui";

const STEPS: { id: StepId; key: StringKey }[] = [
  { id: "read", key: "pRead" },
  { id: "rules", key: "pRules" },
  { id: "model", key: "pModel" },
  { id: "verify", key: "pVerify" },
  { id: "decide", key: "pDecide" },
];

/** Live scan: a reading line passes over the client's words while the server's real steps arrive. */
export function Loading({ text, progress }: { text: string; progress: Progress[] }) {
  const { t, tx } = usePrefs();
  // Latest event per step.
  const last = new Map<StepId, Progress>();
  for (const p of progress) last.set(p.step, p);
  const doneCount = STEPS.filter((s) => {
    const st = last.get(s.id)?.state;
    return st === "done" || st === "warn" || st === "skip";
  }).length;
  const current = STEPS.findIndex((s) => {
    const st = last.get(s.id)?.state;
    return !st || st === "active";
  });

  return (
    <div className="mx-auto grid w-full max-w-[1240px] gap-6 px-5 pt-8 pb-16 sm:px-8 lg:grid-cols-12">
      <motion.div layoutId="request-paper" className="paper relative overflow-hidden lg:col-span-7" transition={{ type: "spring", stiffness: 200, damping: 28 }}>
        <div className="border-b border-rule-2 px-6 py-3.5 text-[13.5px] font-semibold">{t("clientRequest")}</div>
        <div className="relative">
          <p className="max-h-[56vh] overflow-hidden px-6 py-6 font-serif text-[18px] leading-[1.85] whitespace-pre-wrap text-ink/85 sm:px-9">{text}</p>
          <div className="scan-line pointer-events-none absolute inset-x-0 h-16" aria-hidden>
            <div className="h-full w-full bg-gradient-to-b from-transparent via-[var(--mark-confirmed)] to-transparent opacity-70" />
            <div className="absolute inset-x-6 top-1/2 h-px bg-teal/60" />
          </div>
        </div>
      </motion.div>
      <div className="paper flex flex-col justify-center px-7 py-8 lg:col-span-5" role="status" aria-live="polite">
        <ol className="relative space-y-4">
          {STEPS.map((s, i) => {
            const ev = last.get(s.id);
            const state = ev?.state ?? (i === current ? "active" : undefined);
            const finished = state === "done" || state === "warn" || state === "skip";
            return (
              <li key={s.id} className="flex items-start gap-3.5">
                <span
                  className={`mt-0.5 grid size-7 shrink-0 place-items-center rounded-full border transition-colors duration-300 ${
                    state === "done"
                      ? "border-teal bg-teal text-on-ink"
                      : state === "warn"
                        ? "border-amber-ink/40 bg-amber-2 text-amber-ink"
                        : state === "skip"
                          ? "border-rule bg-slate text-ink-3"
                          : state === "active"
                            ? "border-ink"
                            : "border-rule"
                  }`}
                >
                  <AnimatePresence mode="wait">
                    {finished ? (
                      <motion.span key="f" initial={{ scale: 0 }} animate={{ scale: 1 }} transition={{ type: "spring", stiffness: 500, damping: 25 }}>
                        {state === "done" ? <IconCheck size={14} /> : <span className="text-[13px] font-bold">{state === "warn" ? "!" : "–"}</span>}
                      </motion.span>
                    ) : state === "active" ? (
                      <motion.span key="a" className="size-2 animate-pulse rounded-full bg-ink" />
                    ) : null}
                  </AnimatePresence>
                </span>
                <div className="min-w-0">
                  <div className={`text-[15.5px] leading-tight ${state ? "text-ink" : "text-ink-3"}`}>{t(s.key)}</div>
                  <AnimatePresence mode="wait">
                    <motion.div
                      key={ev?.detail ?? "wait"}
                      initial={{ opacity: 0, y: 3 }}
                      animate={{ opacity: 1, y: 0 }}
                      exit={{ opacity: 0 }}
                      transition={{ duration: 0.18 }}
                      className={`mt-0.5 text-[12.5px] leading-snug ${state === "warn" ? "text-amber-ink" : "text-ink-3"}`}
                    >
                      {ev?.detail ? tx(ev.detail) : state === "active" ? "…" : t("pWaiting")}
                    </motion.div>
                  </AnimatePresence>
                </div>
              </li>
            );
          })}
        </ol>
        <div className="mt-7 h-1 overflow-hidden rounded-full bg-rule-2">
          <motion.div
            className="h-full rounded-full bg-teal"
            initial={{ width: "4%" }}
            animate={{ width: `${Math.max(6, (doneCount / STEPS.length) * 100)}%` }}
            transition={{ type: "spring", stiffness: 60, damping: 20 }}
          />
        </div>
      </div>
    </div>
  );
}
