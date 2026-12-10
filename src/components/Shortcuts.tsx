"use client";

import { AnimatePresence, motion } from "motion/react";
import { useEffect } from "react";
import type { StringKey } from "@/lib/strings";
import { usePrefs } from "./prefs";

const ROWS: [string[], StringKey][] = [
  [["J", "K"], "scMove"],
  [["E"], "scEdit"],
  [["A"], "scAdd"],
  [["B"], "scBrief"],
  [["Esc"], "scClose"],
  [["Ctrl", "Enter"], "scRun"],
  [["?"], "scHelp"],
];

export function Shortcuts({ open, onClose }: { open: boolean; onClose: () => void }) {
  const { t } = usePrefs();
  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && onClose();
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open, onClose]);
  return (
    <AnimatePresence>
      {open && (
        <motion.div className="no-print fixed inset-0 z-[85] grid place-items-center p-4" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}>
          <div className="absolute inset-0 bg-ink/25 backdrop-blur-[2px]" onClick={onClose} aria-hidden />
          <motion.div
            role="dialog"
            aria-modal="true"
            aria-labelledby="sc-title"
            initial={{ y: 12, scale: 0.98 }}
            animate={{ y: 0, scale: 1 }}
            exit={{ y: 8, scale: 0.98 }}
            transition={{ type: "spring", stiffness: 420, damping: 32 }}
            className="paper relative w-full max-w-[420px] p-6 shadow-2xl"
          >
            <h2 id="sc-title" className="font-serif text-[22px] font-semibold text-ink">
              {t("shortcuts")}
            </h2>
            <dl className="mt-4 divide-y divide-rule-2">
              {ROWS.map(([keys, label]) => (
                <div key={label} className="flex items-center justify-between gap-4 py-2.5">
                  <dt className="text-[14px] text-ink-2">{t(label)}</dt>
                  <dd className="flex shrink-0 gap-1">
                    {keys.map((k) => (
                      <kbd key={k} className="min-w-7 rounded-[6px] border border-rule bg-paper-warm px-1.5 py-0.5 text-center font-sans text-[12px] font-semibold text-ink shadow-[0_1px_0_var(--c-rule)]">
                        {k}
                      </kbd>
                    ))}
                  </dd>
                </div>
              ))}
            </dl>
            <button autoFocus onClick={onClose} className="mt-5 h-10 w-full rounded-[10px] bg-ink text-[14px] font-semibold text-on-ink">
              {t("done")}
            </button>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
