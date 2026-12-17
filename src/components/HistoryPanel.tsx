"use client";

import type { HistoryEntry } from "@/lib/reconcile";
import { usePrefs } from "./prefs";

const MARK: Record<HistoryEntry["action"], { sign: string; tone: string }> = {
  accepted: { sign: "✓", tone: "text-teal" },
  confirmed: { sign: "✓", tone: "text-teal" },
  added: { sign: "+", tone: "text-teal" },
  restored: { sign: "↺", tone: "text-ink-2" },
  undone: { sign: "↺", tone: "text-ink-2" },
  edited: { sign: "✎", tone: "text-ink-2" },
  rejected: { sign: "–", tone: "text-ink-3" },
  removed: { sign: "–", tone: "text-rose" },
  na: { sign: "∅", tone: "text-ink-3" },
  "na-cleared": { sign: "↺", tone: "text-ink-2" },
  reply: { sign: "✉", tone: "text-ink-2" },
  type: { sign: "⇄", tone: "text-ink-2" },
};

/** Every change to this review, newest first: edits, removals, confirmations, "not needed", additions and reply decisions. */
export function HistoryPanel({ history }: { history: HistoryEntry[] }) {
  const { t, tx, lang } = usePrefs();
  const time = (ms: number) => new Date(ms).toLocaleTimeString(lang === "hi" ? "hi-IN" : "en-IN", { hour: "2-digit", minute: "2-digit" });
  return (
    <section id="history" className="paper mt-6 scroll-mt-24" aria-label={t("historyTitle")}>
      <details className="group" open={history.length > 0 && history.length <= 8}>
        <summary className="flex cursor-pointer flex-wrap items-baseline gap-x-3 gap-y-0.5 px-5 py-3.5 select-none">
          <span className="shrink-0 text-[14.5px] font-semibold text-ink">{t("historyTitle")}</span>
          <span className="order-last basis-full text-[13px] text-ink-3 sm:order-none sm:basis-auto">
            {history.length === 0 ? t("historyEmpty") : `${history.length} ${t("historyCount")}`}
          </span>
          <span aria-hidden className="ml-auto text-ink-3 transition-transform group-open:rotate-180">⌄</span>
        </summary>
        {history.length > 0 && (
          <ol className="border-t border-rule-2 px-5 py-3">
            {[...history].reverse().map((h, i) => (
              <li key={`${h.at}-${i}`} className="grid grid-cols-[4.2rem_1.2rem_1fr] items-baseline gap-x-2 py-1 text-[13.5px]">
                <span className="whitespace-nowrap text-ink-3 tabular-nums">{time(h.at)}</span>
                <span aria-hidden className={`text-center ${MARK[h.action].tone}`}>{MARK[h.action].sign}</span>
                <span className="text-ink-2">{tx(h.note)}</span>
              </li>
            ))}
          </ol>
        )}
      </details>
    </section>
  );
}
