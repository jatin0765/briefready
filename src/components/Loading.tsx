"use client";

import { AnimatePresence, motion } from "motion/react";
import { useEffect, useState } from "react";
import { IconCheck } from "./ui";

const STEPS = ["Reading the request", "Checking every quote against the client's words", "Building the brief and questions"];

export function Loading({ text }: { text: string }) {
  const [step, setStep] = useState(0);
  useEffect(() => {
    const t1 = setTimeout(() => setStep(1), 650);
    const t2 = setTimeout(() => setStep(2), 1700);
    return () => {
      clearTimeout(t1);
      clearTimeout(t2);
    };
  }, []);

  return (
    <div className="mx-auto grid w-full max-w-[1180px] gap-5 px-5 pt-8 pb-12 sm:px-8 lg:grid-cols-2">
      <motion.div layoutId="request-paper" className="paper overflow-hidden" transition={{ type: "spring", stiffness: 200, damping: 28 }}>
        <div className="border-b border-rule-2 px-5 py-3 text-[13px] font-semibold">Client request</div>
        <p className="max-h-[50vh] overflow-hidden px-6 py-5 font-serif text-[17.5px] leading-[1.8] whitespace-pre-wrap text-ink/80 sm:px-8">{text}</p>
      </motion.div>
      <div className="paper flex flex-col justify-center px-7 py-8" role="status" aria-live="polite">
        <ol className="space-y-4">
          {STEPS.map((s, i) => (
            <li key={s} className="flex items-center gap-3">
              <span
                className={`grid size-6 place-items-center rounded-full border transition-colors duration-300 ${
                  i < step ? "border-teal bg-teal text-white" : i === step ? "border-ink" : "border-rule"
                }`}
              >
                <AnimatePresence>
                  {i < step && (
                    <motion.span initial={{ scale: 0 }} animate={{ scale: 1 }} transition={{ type: "spring", stiffness: 500, damping: 25 }}>
                      <IconCheck size={13} />
                    </motion.span>
                  )}
                </AnimatePresence>
                {i === step && <span className="size-2 animate-pulse rounded-full bg-ink" />}
              </span>
              <span className={`text-[15px] ${i <= step ? "text-ink" : "text-ink-3"}`}>{s}</span>
            </li>
          ))}
        </ol>
        <div className="mt-7 h-1 overflow-hidden rounded-full bg-rule-2">
          <motion.div className="h-full rounded-full bg-ink" initial={{ width: "4%" }} animate={{ width: `${20 + step * 35}%` }} transition={{ type: "spring", stiffness: 60, damping: 20 }} />
        </div>
      </div>
    </div>
  );
}
