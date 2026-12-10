"use client";

import { animate, AnimatePresence, motion, useReducedMotion } from "motion/react";
import { useEffect, useRef, useState } from "react";
import type { Review } from "@/lib/types";
import { usePrefs } from "./prefs";

/** Counts up from the previous value to the new one. */
export function CountUp({ value, suffix = "" }: { value: number; suffix?: string }) {
  const [shown, setShown] = useState(0);
  const from = useRef(0);
  const reduce = useReducedMotion();
  useEffect(() => {
    if (reduce) {
      setShown(value);
      from.current = value;
      return;
    }
    const controls = animate(from.current, value, {
      duration: 0.9,
      delay: 0.25,
      ease: [0.22, 1, 0.36, 1],
      onUpdate: (v) => setShown(Math.round(v)),
    });
    from.current = value;
    return () => controls.stop();
  }, [value, reduce]);
  return (
    <span className="tabular-nums">
      {shown}
      {suffix}
    </span>
  );
}

export function Coverage({ review }: { review: Review }) {
  const { t } = usePrefs();
  const { percent, confirmed, applicable } = review.coverage;
  return (
    <div className="min-w-[170px]">
      <div className="flex items-baseline gap-2">
        <span className="font-serif text-[34px] leading-none font-semibold text-ink">
          <CountUp value={percent} suffix="%" />
        </span>
        <span className="text-[13px] text-ink-3">{t("coverage")}</span>
      </div>
      <div className="mt-2 h-1.5 w-full overflow-hidden rounded-full bg-rule-2" aria-hidden>
        <motion.div className="h-full rounded-full bg-teal" initial={{ width: 0 }} animate={{ width: `${percent}%` }} transition={{ type: "spring", stiffness: 120, damping: 22, delay: 0.25 }} />
      </div>
      <div className="mt-1.5 text-[12.5px] text-ink-3">
        {confirmed} {t("of")} {applicable} {t("decisionsConfirmed")}
      </div>
    </div>
  );
}

export function Readiness({ review, compact = false }: { review: Review; compact?: boolean }) {
  const { t } = usePrefs();
  const { ready, openP1, conflicts } = review.readiness;
  const detail = ready
    ? t("allMustHave")
    : [openP1.length ? `${openP1.length} ${openP1.length === 1 ? t("mustHaveOpen1") : t("mustHaveOpen")}` : null, conflicts ? `${conflicts} ${conflicts === 1 ? t("conflict1") : t("conflicts")}` : null]
        .filter(Boolean)
        .join(", ");
  return (
    <motion.div
      layout
      transition={{ type: "spring", stiffness: 300, damping: 30 }}
      className={`flex items-center gap-3 rounded-[12px] border px-3.5 py-2.5 ${ready ? "glow-once border-teal/30 bg-mint-2" : "border-rose/25 bg-rose-2"}`}
      aria-live="polite"
      key={ready ? "ready" : "blocked"}
    >
      <motion.span layout className={`grid size-7 shrink-0 place-items-center rounded-full text-on-ink ${ready ? "bg-teal" : "bg-rose"}`}>
        <AnimatePresence mode="wait" initial={false}>
          <motion.svg
            key={ready ? "ok" : "no"}
            width="13"
            height="13"
            viewBox="0 0 16 16"
            initial={{ scale: 0.3, opacity: 0, rotate: -40 }}
            animate={{ scale: 1, opacity: 1, rotate: 0 }}
            exit={{ scale: 0.3, opacity: 0 }}
            transition={{ type: "spring", stiffness: 400, damping: 22 }}
            aria-hidden
          >
            {ready ? (
              <path d="M3.5 8.5l3 3 6-7" stroke="currentColor" strokeWidth="2.4" fill="none" strokeLinecap="round" strokeLinejoin="round" />
            ) : (
              <path d="M4.5 8h7" stroke="currentColor" strokeWidth="2.6" strokeLinecap="round" />
            )}
          </motion.svg>
        </AnimatePresence>
      </motion.span>
      <div className="min-w-0 leading-tight">
        <div className="text-[12px] text-ink-3">{t("quoteReadiness")}</div>
        <AnimatePresence mode="wait" initial={false}>
          <motion.div
            key={ready ? "r" : "b"}
            initial={{ y: 6, opacity: 0 }}
            animate={{ y: 0, opacity: 1 }}
            exit={{ y: -6, opacity: 0 }}
            transition={{ duration: 0.22 }}
            className={`text-[15px] font-semibold ${ready ? "text-teal" : "text-rose"}`}
          >
            {ready ? t("ready") : t("blocked")}
            {!compact && <span className="ml-1.5 text-[13px] font-normal text-ink-2">{detail}</span>}
          </motion.div>
        </AnimatePresence>
      </div>
    </motion.div>
  );
}
