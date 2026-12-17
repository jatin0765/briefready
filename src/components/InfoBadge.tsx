"use client";

import { AnimatePresence, motion } from "motion/react";
import { useEffect, useRef, useState } from "react";
import { usePrefs } from "./prefs";

const REPO_URL = process.env.NEXT_PUBLIC_REPO_URL || "https://github.com/jatin0765/briefready";

/** Small "i" in the corner with the credits. */
export function InfoBadge({ raised, quietOnPhone = false }: { raised: boolean; quietOnPhone?: boolean }) {
  const { lang } = usePrefs();
  const [open, setOpen] = useState(false);
  const ref = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!open) return;
    const close = (e: MouseEvent) => ref.current && !ref.current.contains(e.target as Node) && setOpen(false);
    const esc = (e: KeyboardEvent) => e.key === "Escape" && setOpen(false);
    window.addEventListener("mousedown", close);
    window.addEventListener("keydown", esc);
    return () => {
      window.removeEventListener("mousedown", close);
      window.removeEventListener("keydown", esc);
    };
  }, [open]);

  return (
    <div ref={ref} className={`no-print fixed left-4 z-40 transition-[bottom] duration-300 ${raised ? "bottom-[84px] max-lg:hidden" : "bottom-4"} ${quietOnPhone ? "max-sm:hidden" : ""}`}>
      <AnimatePresence>
        {open && (
          <motion.div
            initial={{ opacity: 0, y: 8, scale: 0.96 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 8, scale: 0.96 }}
            transition={{ duration: 0.18 }}
            className="paper absolute bottom-12 left-0 w-[260px] origin-bottom-left p-4"
            role="dialog"
            aria-label="About"
          >
            <div className="text-[12px] text-ink-3">{lang === "hi" ? "डिज़ाइन" : "Designed by"}</div>
            <div className="font-serif text-[19px] font-semibold text-ink">Jatin Prakash</div>
            <div className="mt-1 text-[13px] leading-snug text-ink-2">Team Cache Me Out · CodeEncoders India 2026</div>
            <div className="mt-3 border-t border-rule-2 pt-2.5 text-[12px] leading-snug text-ink-3">
              {lang === "hi" ? "AI की मदद से बनाया गया।" : "Built with AI assistance."}{" "}
              <a href={`${REPO_URL}#ai-use-disclosure`} target="_blank" rel="noreferrer" className="underline underline-offset-2 hover:text-ink">
                {lang === "hi" ? "विवरण" : "Details"}
              </a>
            </div>
          </motion.div>
        )}
      </AnimatePresence>
      <button
        onClick={() => setOpen((v) => !v)}
        aria-label="About BriefReady"
        aria-expanded={open}
        className={`grid size-9 place-items-center rounded-full border font-serif text-[16px] font-semibold italic shadow-[0_6px_16px_-8px_rgb(var(--shadow-color)/0.5)] transition-[transform,background-color,color] duration-150 hover:scale-105 active:scale-95 ${
          open ? "border-ink bg-ink text-on-ink" : "border-rule bg-paper text-ink-2 hover:text-ink"
        }`}
      >
        i
      </button>
    </div>
  );
}
