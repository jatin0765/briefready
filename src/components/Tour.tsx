"use client";

import { AnimatePresence, motion } from "motion/react";
import { useEffect, useState } from "react";
import { usePrefs } from "./prefs";

const STEPS = [
  { target: "request", t: "tour1t", d: "tour1d" },
  { target: "slots", t: "tour2t", d: "tour2d" },
  { target: "next", t: "tour3t", d: "tour3d" },
] as const;

/** Three short tips so a first-time judge understands the screen without help. */
export function Tour({ open, onClose }: { open: boolean; onClose: () => void }) {
  const { t } = usePrefs();
  const [i, setI] = useState(0);
  const [rect, setRect] = useState<DOMRect | null>(null);

  useEffect(() => {
    if (open) setI(0);
  }, [open]);

  useEffect(() => {
    if (!open) return;
    const el = document.querySelector<HTMLElement>(`[data-tour="${STEPS[i].target}"]`);
    if (!el) return;
    el.scrollIntoView({ block: "center", behavior: "smooth" });
    const update = () => setRect(el.getBoundingClientRect());
    const timer = setTimeout(update, 380);
    window.addEventListener("resize", update);
    window.addEventListener("scroll", update, { passive: true });
    return () => {
      clearTimeout(timer);
      window.removeEventListener("resize", update);
      window.removeEventListener("scroll", update);
    };
  }, [open, i]);

  useEffect(() => {
    if (!open) return;
    const esc = (e: KeyboardEvent) => e.key === "Escape" && onClose();
    window.addEventListener("keydown", esc);
    return () => window.removeEventListener("keydown", esc);
  }, [open, onClose]);

  if (!open || !rect) return null;
  const step = STEPS[i];
  const pad = 8;
  const below = rect.bottom + 220 < window.innerHeight;
  const cardTop = below ? rect.bottom + 14 : Math.max(80, rect.top - 200);
  const cardLeft = Math.min(Math.max(16, rect.left), window.innerWidth - 356);

  return (
    <AnimatePresence>
      <motion.div key="veil" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} className="no-print fixed inset-0 z-[60]" onClick={onClose}>
        <motion.div
          className="absolute rounded-[14px] ring-2 ring-teal"
          style={{ boxShadow: "0 0 0 9999px rgb(var(--shadow-color) / 0.45)" }}
          animate={{ top: rect.top - pad, left: rect.left - pad, width: rect.width + pad * 2, height: rect.height + pad * 2 }}
          transition={{ type: "spring", stiffness: 260, damping: 30 }}
        />
      </motion.div>
      <motion.div
        key={`card-${i}`}
        initial={{ opacity: 0, y: 8 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ type: "spring", stiffness: 300, damping: 28 }}
        className="paper no-print fixed z-[61] w-[340px] max-w-[calc(100vw-32px)] p-5"
        style={{ top: cardTop, left: cardLeft }}
        role="dialog"
        aria-label={t(step.t)}
      >
        <div className="text-[12px] font-medium text-ink-3">
          {i + 1} / {STEPS.length}
        </div>
        <h3 className="mt-1 text-[17px] font-semibold text-ink">{t(step.t)}</h3>
        <p className="mt-1.5 text-[14px] leading-relaxed text-ink-2">{t(step.d)}</p>
        <div className="mt-4 flex items-center justify-between">
          <button onClick={onClose} className="text-[13px] text-ink-3 hover:text-ink">
            {t("skip")}
          </button>
          <button
            onClick={() => (i < STEPS.length - 1 ? setI(i + 1) : onClose())}
            className="h-9 rounded-[9px] bg-ink px-4 text-[13.5px] font-semibold text-on-ink hover:bg-ink/90"
            autoFocus
          >
            {i < STEPS.length - 1 ? t("next") : t("done")}
          </button>
        </div>
      </motion.div>
    </AnimatePresence>
  );
}
