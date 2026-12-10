"use client";

import { motion, useReducedMotion } from "motion/react";
import { useEffect, useState } from "react";

interface Pts {
  x1: number;
  y1: number;
  x2: number;
  y2: number;
}

/**
 * Draws a thread from the selected requirement to the exact words it came
 * from, across the two panes. Desktop only; follows scrolling.
 */
export function Connector({ id }: { id: string | null }) {
  const [pts, setPts] = useState<Pts | null>(null);
  const reduce = useReducedMotion();

  useEffect(() => {
    if (!id) {
      setPts(null);
      return;
    }
    let raf = 0;
    let last = "";
    const tick = () => {
      raf = requestAnimationFrame(tick);
      if (window.innerWidth < 1024) {
        if (last !== "none") {
          last = "none";
          setPts(null);
        }
        return;
      }
      const row = document.querySelector<HTMLElement>(`[data-row="${CSS.escape(id)}"]`);
      const marks = document.querySelectorAll<HTMLElement>(`[data-items~="${CSS.escape(id)}"]`);
      const mark = marks[marks.length - 1];
      if (!row || !mark) return;
      const r = row.getBoundingClientRect();
      const rects = mark.getClientRects();
      const m = rects[rects.length - 1] ?? mark.getBoundingClientRect();
      const visible = r.bottom > 70 && r.top < window.innerHeight && m.bottom > 70 && m.top < window.innerHeight;
      const next: Pts | null = visible ? { x1: m.right + 3, y1: m.top + m.height / 2, x2: r.left - 4, y2: r.top + 22 } : null;
      const key = next ? `${Math.round(next.x1)},${Math.round(next.y1)},${Math.round(next.x2)},${Math.round(next.y2)}` : "none";
      if (key !== last) {
        last = key;
        setPts(next);
      }
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [id]);

  if (!pts || !id) return null;
  const dx = Math.max(40, (pts.x2 - pts.x1) / 2);
  const d = `M ${pts.x1} ${pts.y1} C ${pts.x1 + dx} ${pts.y1}, ${pts.x2 - dx} ${pts.y2}, ${pts.x2} ${pts.y2}`;
  return (
    <svg className="no-print pointer-events-none fixed inset-0 z-30 h-full w-full" aria-hidden>
      <motion.path
        key={id}
        d={d}
        fill="none"
        stroke="var(--c-teal)"
        strokeWidth="2"
        strokeLinecap="round"
        initial={reduce ? false : { pathLength: 0, opacity: 0 }}
        animate={{ pathLength: 1, opacity: 0.9 }}
        transition={{ duration: 0.55, ease: [0.22, 1, 0.36, 1] }}
      />
      <circle cx={pts.x1} cy={pts.y1} r="4" fill="var(--c-teal)" />
      <motion.circle key={`${id}-end`} cx={pts.x2} cy={pts.y2} r="4" fill="var(--c-teal)" initial={reduce ? false : { scale: 0 }} animate={{ scale: 1 }} transition={{ delay: 0.45 }} />
    </svg>
  );
}
