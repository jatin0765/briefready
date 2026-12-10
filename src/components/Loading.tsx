"use client";

import { AnimatePresence, motion } from "motion/react";
import { useEffect, useState } from "react";
import { usePrefs } from "./prefs";
import { IconCheck } from "./ui";

/** Live scan: a reading line passes over the client's words while the real steps tick off. */
export function Loading({ text }: { text: string }) {
  const { t } = usePrefs();
  const [step, setStep] = useState(0);
  useEffect(() => {
    const t1 = setTimeout(() => setStep(1), 700);
    const t2 = setTimeout(() => setStep(2), 1900);
    return () => {
      clearTimeout(t1);
      clearTimeout(t2);
    };
  }, []);
  const steps = [t("load1"), t("load2"), t("load3")];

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
      <div className="paper flex flex-col justify-center px-8 py-9 lg:col-span-5" role="status" aria-live="polite">
        <ol className="space-y-5">
          {steps.map((s, i) => (
            <li key={s} className="flex items-center gap-3.5">
              <span
                className={`grid size-7 shrink-0 place-items-center rounded-full border transition-colors duration-300 ${
                  i < step ? "border-teal bg-teal text-on-ink" : i === step ? "border-ink" : "border-rule"
                }`}
              >
                <AnimatePresence>
                  {i < step && (
                    <motion.span initial={{ scale: 0 }} animate={{ scale: 1 }} transition={{ type: "spring", stiffness: 500, damping: 25 }}>
                      <IconCheck size={14} />
                    </motion.span>
                  )}
                </AnimatePresence>
                {i === step && <span className="size-2 animate-pulse rounded-full bg-ink" />}
              </span>
              <span className={`text-[16px] ${i <= step ? "text-ink" : "text-ink-3"}`}>{s}</span>
            </li>
          ))}
        </ol>
        <div className="mt-8 h-1 overflow-hidden rounded-full bg-rule-2">
          <motion.div className="h-full rounded-full bg-teal" initial={{ width: "4%" }} animate={{ width: `${22 + step * 34}%` }} transition={{ type: "spring", stiffness: 60, damping: 20 }} />
        </div>
      </div>
    </div>
  );
}
