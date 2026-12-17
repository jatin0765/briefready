"use client";

import { AnimatePresence, motion, useReducedMotion } from "motion/react";
import type { Review, SlotId } from "@/lib/types";
import { usePrefs } from "./prefs";
import { StatusIcon } from "./ui";

const TILE_BG = {
  confirmed: "bg-mint-2 border-teal/25",
  unclear: "bg-amber-2 border-amber-ink/20",
  missing: "bg-paper border-rose/35 border-dashed",
  na: "bg-slate border-rule",
} as const;

export function SlotStrip({
  review,
  active,
  changed,
  onPick,
}: {
  review: Review;
  active: SlotId | null;
  changed: Set<SlotId>;
  onPick: (id: SlotId) => void;
}) {
  const reduce = useReducedMotion();
  const { t, tx, slotLabel, slotShort, statusLabel } = usePrefs();
  const groups: { p: 1 | 2 | 3; label: string }[] = [
    { p: 1, label: t("groupP1") },
    { p: 2, label: t("groupP2") },
    { p: 3, label: t("groupP3") },
  ];
  let index = 0;
  // An app or a store has more decisions than a website: then the must-haves get a full row, so no label is cut off.
  const many = review.slots.length > 12;
  return (
    <div data-tour="slots" className={`grid gap-x-5 gap-y-3 ${many ? "md:grid-cols-2" : "md:grid-cols-[5fr_4fr_3fr]"}`} role="list" aria-label={`${review.slots.length} decisions the quote depends on`}>
      {groups.map((g) => {
        const slots = review.slots.filter((s) => s.priority === g.p);
        return (
          <div key={g.p} className={`min-w-0 ${many && g.p === 1 ? "md:col-span-2" : ""}`}>
            <div className="mb-1.5 text-[12px] font-medium text-ink-3">{g.label}</div>
            {/* On a phone, five or more tiles wrap into rows of three so every label stays readable. */}
            <div
              className="grid grid-cols-[repeat(var(--m),minmax(0,1fr))] gap-1.5 md:grid-cols-[repeat(var(--n),minmax(0,1fr))]"
              style={{ ["--n" as string]: slots.length, ["--m" as string]: slots.length >= 5 ? 3 : slots.length }}
            >
              {slots.map((s) => {
                const i = index++;
                const isActive = active === s.id;
                return (
                  <button
                    key={s.id}
                    role="listitem"
                    onClick={() => onPick(s.id)}
                    title={`${slotLabel(s.id)}: ${statusLabel(s.status)}${s.reasons[0] ? `. ${tx(s.reasons[0])}` : ""}`}
                    aria-label={`${slotLabel(s.id)}: ${statusLabel(s.status)}`}
                    className={`tile-scene group relative h-[60px] w-full rounded-[10px] ${changed.has(s.id) ? "glow-once" : ""}`}
                  >
                    <AnimatePresence initial={true} mode="popLayout">
                      <motion.span
                        key={s.status}
                        initial={reduce ? { opacity: 0 } : { rotateY: -100, opacity: 0, scale: 0.92 }}
                        animate={{ rotateY: 0, opacity: 1, scale: 1 }}
                        exit={reduce ? { opacity: 0 } : { rotateY: 100, opacity: 0 }}
                        transition={{ type: "spring", stiffness: 260, damping: 24, delay: reduce ? 0 : 0.15 + i * 0.045 }}
                        className={`tile-face absolute inset-0 flex flex-col justify-between rounded-[10px] border px-1.5 py-1.5 text-left sm:px-2.5 sm:py-2 transition-[box-shadow,transform] duration-150 group-hover:-translate-y-0.5 group-hover:shadow-[0_8px_16px_-10px_rgb(var(--shadow-color)/0.45)] ${TILE_BG[s.status]} ${isActive ? "ring-2 ring-ink ring-offset-2 ring-offset-desk" : ""}`}
                      >
                        <StatusIcon status={s.status} size={17} />
                        <span className={`truncate text-[11px] font-semibold leading-tight sm:text-[12.5px] ${s.status === "missing" ? "text-ink-2" : "text-ink"}`}>{slotShort(s.id)}</span>
                      </motion.span>
                    </AnimatePresence>
                  </button>
                );
              })}
            </div>
          </div>
        );
      })}
    </div>
  );
}
