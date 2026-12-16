"use client";

import type { CheckLine } from "@/lib/explain";
import { usePrefs } from "./prefs";

const MARK: Record<CheckLine["result"], { sym: string; cls: string; sr: string }> = {
  pass: { sym: "✓", cls: "bg-mint-2 text-teal", sr: "Passed" },
  fail: { sym: "✕", cls: "bg-amber-2 text-amber-ink", sr: "Not passed" },
  info: { sym: "i", cls: "bg-slate text-ink-2", sr: "Note" },
};

/** The list of checks the code ran on one requirement. */
export function CheckList({ lines }: { lines: CheckLine[] }) {
  const { tx } = usePrefs();
  return (
    <ul className="space-y-1">
      {lines.map((l, i) => {
        const m = MARK[l.result];
        return (
          <li key={i} className="flex items-start gap-2 text-[12.5px] leading-snug text-ink-2">
            <span className={`mt-[1px] grid size-[15px] shrink-0 place-items-center rounded-full text-[9.5px] font-bold ${m.cls}`} aria-hidden>
              {m.sym}
            </span>
            <span>
              <span className="sr-only">{m.sr}: </span>
              <span className={l.result === "fail" ? "text-ink" : ""}>{tx(l.label)}</span>
              {l.detail && <span className="text-ink-3"> · {tx(l.detail)}</span>}
            </span>
          </li>
        );
      })}
    </ul>
  );
}
