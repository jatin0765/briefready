"use client";

import { AnimatePresence, motion, useReducedMotion } from "motion/react";
import { SLOT_BY_ID } from "@/lib/slots";
import type { Review, SlotId } from "@/lib/types";
import { STATUS_META, StatusIcon } from "./ui";

const GROUPS: { p: 1 | 2 | 3; label: string }[] = [
  { p: 1, label: "Must decide before quoting" },
  { p: 2, label: "Should decide" },
  { p: 3, label: "Good to know" },
];

const TILE_BG = {
  confirmed: "bg-mint-2 border-teal/25",
  unclear: "bg-amber-2 border-amber-ink/20",
  missing: "bg-paper border-rose/35 border-dashed missing-dash",
  na: "bg-slate border-rule",
} as const;

export function SlotStrip({
  review,
  active,
  onPick,
}: {
  review: Review;
  active: SlotId | null;
  onPick: (id: SlotId) => void;
}) {
  const reduce = useReducedMotion();
  let index = 0;
  return (
    <div className="grid gap-y-3 sm:flex sm:flex-wrap sm:items-end sm:gap-x-5" role="list" aria-label="12 decisions a website quote depends on">
      {GROUPS.map((g) => {
        const slots = review.slots.filter((s) => s.priority === g.p);
        return (
          <div key={g.p} className="min-w-0">
            <div className="mb-1.5 text-[11.5px] font-medium text-ink-3">{g.label}</div>
            <div className="grid grid-cols-5 gap-1.5 sm:flex">
              {slots.map((s) => {
                const i = index++;
                const m = STATUS_META[s.status];
                const isActive = active === s.id;
                return (
                  <button
                    key={s.id}
                    role="listitem"
                    onClick={() => onPick(s.id)}
                    title={`${s.label}: ${m.label}${s.reasons[0] ? `. ${s.reasons[0]}` : ""}`}
                    aria-label={`${s.label}: ${m.label}`}
                    className="tile-scene group relative h-[54px] w-full sm:h-[58px] sm:w-[82px]"
                  >
                    <AnimatePresence initial={true} mode="popLayout">
                      <motion.span
                        key={s.status}
                        initial={reduce ? { opacity: 0 } : { rotateY: -100, opacity: 0, scale: 0.92 }}
                        animate={{ rotateY: 0, opacity: 1, scale: 1 }}
                        exit={reduce ? { opacity: 0 } : { rotateY: 100, opacity: 0 }}
                        transition={{ type: "spring", stiffness: 260, damping: 24, delay: reduce ? 0 : 0.18 + i * 0.045 }}
                        className={`tile-face absolute inset-0 flex flex-col justify-between rounded-[8px] border px-2 py-1.5 text-left shadow-[0_1px_0_rgba(19,33,60,0.04)] transition-[box-shadow,transform] duration-150 group-hover:-translate-y-0.5 group-hover:shadow-[0_6px_14px_-8px_rgba(19,33,60,0.35)] group-active:translate-y-0 ${TILE_BG[s.status]} ${isActive ? "ring-2 ring-ink ring-offset-1 ring-offset-desk" : ""}`}
                        style={{ transformStyle: "preserve-3d" }}
                      >
                        <StatusIcon status={s.status} size={16} />
                        <span className={`truncate text-[11px] font-semibold leading-tight sm:text-[12px] ${s.status === "missing" ? "text-ink-2" : "text-ink"}`}>
                          {SLOT_BY_ID[s.id].short}
                        </span>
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
