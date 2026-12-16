"use client";

import { AnimatePresence, motion } from "motion/react";
import { useState } from "react";
import type { DecisionState, Decisions, HistoryEntry, Reconciliation, ReplyAnswer } from "@/lib/reconcile";
import { questionIn } from "@/lib/questions";
import type { SlotStatus } from "@/lib/types";
import { usePrefs } from "./prefs";
import { Chip, StatusIcon } from "./ui";

function Transition({ before, after }: { before: SlotStatus; after: SlotStatus }) {
  const { statusLabel } = usePrefs();
  return (
    <span className="inline-flex items-center gap-1.5 text-[12.5px] text-ink-2" aria-label={`${statusLabel(before)} to ${statusLabel(after)}`}>
      <StatusIcon status={before} size={16} />
      <span>{statusLabel(before)}</span>
      <span aria-hidden className="text-ink-3">→</span>
      <StatusIcon status={after} size={16} />
      <span className={after === "confirmed" ? "font-medium text-teal" : ""}>{statusLabel(after)}</span>
    </span>
  );
}

function Quote({ text, tone = "ink" }: { text: string; tone?: "ink" | "rose" }) {
  return (
    <blockquote className={`border-l-2 pl-3 font-serif text-[15.5px] leading-relaxed ${tone === "rose" ? "border-rose/50 text-ink" : "border-teal/50 text-ink"}`}>
      “{text}”
    </blockquote>
  );
}

function AnswerRow({
  a,
  state,
  onDecide,
  onShow,
}: {
  a: ReplyAnswer;
  state: DecisionState | undefined;
  onDecide: (id: string, s: DecisionState | null) => void;
  onShow: (a: ReplyAnswer) => void;
}) {
  const { t, tx, slotLabel, qlang } = usePrefs();
  const conflict = a.kind === "conflict";
  return (
    <motion.li layout="position" className={`px-5 py-4 ${state ? "bg-desk/30" : ""}`}>
      <div className="flex flex-wrap items-center gap-x-3 gap-y-1.5">
        <button onClick={() => onShow(a)} className="text-[14.5px] font-semibold text-ink hover:underline">
          {slotLabel(a.slot)}
        </button>
        <Transition before={a.before} after={state === "rejected" ? a.before : a.after} />
        {conflict && <Chip tone="rose">{t("rcConflict")}</Chip>}
      </div>

      {a.question ? (
        <p className="mt-2 text-[13.5px] text-ink-2">
          <span className="font-medium text-ink-3">{t("rcQuestion")}: </span>
          {questionIn(a.question, qlang)}
        </p>
      ) : (
        !conflict && <p className="mt-2 text-[13.5px] text-ink-3">{t("rcAlreadyConfirmed")}</p>
      )}

      {conflict && a.conflict ? (
        <div className="mt-2.5 rounded-[10px] border border-rose/20 bg-rose-2/60 px-3.5 py-3">
          <p className="text-[13px] font-medium text-rose">{tx(a.conflict.what)}</p>
          <div className="mt-2 grid gap-2.5 sm:grid-cols-2">
            <div>
              <div className="mb-1 text-[12px] font-medium text-ink-3">{t("rcEarlier")}</div>
              <Quote text={a.conflict.earlier.text} tone="rose" />
            </div>
            <div>
              <div className="mb-1 text-[12px] font-medium text-ink-3">{t("rcReply")}</div>
              <Quote text={a.conflict.reply.text} />
            </div>
          </div>
        </div>
      ) : (
        <div className="mt-2 space-y-1.5">
          {a.quotes.map((q) => (
            <Quote key={q.start} text={q.text} />
          ))}
        </div>
      )}

      <div className="mt-3 flex flex-wrap items-center gap-2">
        <AnimatePresence mode="popLayout" initial={false}>
          {state ? (
            <motion.div key="done" initial={{ opacity: 0, y: 4 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0 }} className="flex items-center gap-2">
              <Chip tone={state === "accepted" ? "teal" : "slate"}>{state === "accepted" ? t("rcAccepted") : t("rcRejected")}</Chip>
              <button onClick={() => onDecide(a.id, null)} className="text-[13px] font-medium text-ink-2 underline decoration-rule underline-offset-4 hover:text-ink">
                {t("rcUndo")}
              </button>
            </motion.div>
          ) : (
            <motion.div key="ask" initial={{ opacity: 0, y: 4 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0 }} className="flex flex-wrap items-center gap-2">
              <button
                onClick={() => onDecide(a.id, "accepted")}
                className="inline-flex h-9 items-center rounded-[9px] bg-ink px-3.5 text-[13.5px] font-semibold text-on-ink transition-transform active:scale-[0.98]"
              >
                {conflict ? t("rcUseReply") : t("rcAccept")}
              </button>
              <button
                onClick={() => onDecide(a.id, "rejected")}
                className="inline-flex h-9 items-center rounded-[9px] border border-rule px-3.5 text-[13.5px] font-medium text-ink-2 hover:text-ink"
              >
                {conflict ? t("rcKeepEarlier") : t("rcReject")}
              </button>
            </motion.div>
          )}
        </AnimatePresence>
      </div>
    </motion.li>
  );
}

export function ReplyPanel({
  rec,
  decisions,
  history,
  onDecide,
  onAcceptAll,
  onShow,
}: {
  rec: Reconciliation;
  decisions: Decisions;
  history: HistoryEntry[];
  onDecide: (id: string, s: DecisionState | null) => void;
  onAcceptAll: () => void;
  onShow: (a: ReplyAnswer) => void;
}) {
  const { t, tx, qlang, lang } = usePrefs();
  const conflicts = rec.answers.filter((a) => a.kind === "conflict").length;
  const waiting = rec.answers.filter((a) => !decisions[a.id]).length;
  const acceptable = rec.answers.filter((a) => a.kind !== "conflict" && !decisions[a.id]).length;
  // Once every answer is decided, the list folds to one line so the review is back in view.
  const [expanded, setExpanded] = useState(false);
  const allDone = rec.answers.length > 0 && waiting === 0;
  const showList = !allDone || expanded;
  const time = (ms: number) => new Date(ms).toLocaleTimeString(lang === "hi" ? "hi-IN" : "en-IN", { hour: "2-digit", minute: "2-digit" });

  return (
    <section className="paper mt-6 overflow-hidden" aria-label={t("rcTitle")} id="reply-panel">
      <div className="flex flex-col gap-3 border-b border-rule-2 px-5 py-4 sm:flex-row sm:items-start sm:gap-6">
        <div className="min-w-0 flex-1">
          <h2 className="font-serif text-[21px] font-semibold text-ink">{t("rcTitle")}</h2>
          <p className="mt-1 max-w-[70ch] text-[13.5px] text-ink-2">{t("rcSub")}</p>
          <div className="mt-2.5 flex flex-wrap gap-1.5">
            <Chip tone="teal">
              {rec.answers.length} {t("rcAnswered")}
            </Chip>
            {conflicts > 0 && (
              <Chip tone="rose">
                {conflicts} {t("rcConflicts")}
              </Chip>
            )}
            {waiting > 0 && (
              <Chip tone="amber">
                {waiting} {t("rcWaiting")}
              </Chip>
            )}
          </div>
        </div>
        {acceptable > 0 && (
          <div className="flex shrink-0 flex-col items-start gap-1">
            <button
              onClick={onAcceptAll}
              className="inline-flex h-10 items-center rounded-[10px] bg-teal px-4 text-[14px] font-semibold text-on-ink transition-transform active:scale-[0.98]"
            >
              {t("rcAcceptAll")} ({acceptable})
            </button>
            {conflicts > 0 && <span className="text-[12px] text-ink-3">{t("rcAcceptAllNote")}</span>}
          </div>
        )}
      </div>

      {allDone && (
        <div className="flex flex-wrap items-center gap-3 border-b border-rule-2 bg-mint-2/40 px-5 py-2.5 text-[13.5px] text-ink-2">
          <span>{t("rcAllDecided")}</span>
          <button onClick={() => setExpanded((x) => !x)} aria-expanded={expanded} className="font-medium text-ink underline decoration-rule underline-offset-4">
            {expanded ? t("rcHideAnswers") : t("rcShowAnswers")}
          </button>
        </div>
      )}
      {rec.answers.length === 0 ? (
        <p className="px-5 py-4 text-[14px] text-ink-2">{t("rcNothing")}</p>
      ) : !showList ? null : (
        <ul className="divide-y divide-rule-2">
          {rec.answers.map((a) => (
            <AnswerRow key={a.id} a={a} state={decisions[a.id]} onDecide={onDecide} onShow={onShow} />
          ))}
        </ul>
      )}

      {(rec.unmatched.length > 0 || rec.stillOpen.length > 0) && (
        <div className="grid gap-4 border-t border-rule-2 bg-desk/40 px-5 py-4 sm:grid-cols-2">
          {rec.unmatched.length > 0 && (
            <div>
              <h3 className="text-[13px] font-semibold text-ink">{t("rcNotMatched")}</h3>
              <ul className="mt-1.5 space-y-1 font-serif text-[14.5px] text-ink-2">
                {rec.unmatched.map((u) => (
                  <li key={u.start}>“{u.text}”</li>
                ))}
              </ul>
            </div>
          )}
          {rec.stillOpen.length > 0 && (
            <div>
              <h3 className="text-[13px] font-semibold text-ink">{t("rcStillOpen")}</h3>
              <ul className="mt-1.5 list-disc space-y-1 pl-4 text-[13.5px] text-ink-2">
                {rec.stillOpen.map((q) => (
                  <li key={q.id}>{questionIn(q, qlang)}</li>
                ))}
              </ul>
            </div>
          )}
        </div>
      )}

      <details className="group border-t border-rule-2 px-5 py-3">
        <summary className="cursor-pointer text-[13px] font-semibold text-ink-2 select-none hover:text-ink">
          {t("rcHistory")} ({history.length})
        </summary>
        {history.length === 0 ? (
          <p className="mt-2 text-[13px] text-ink-3">{t("rcHistoryEmpty")}</p>
        ) : (
          <ol className="mt-2 space-y-1 text-[13px] text-ink-2">
            {[...history].reverse().map((h, i) => (
              <li key={`${h.at}-${i}`} className="flex gap-3">
                <span className="w-16 shrink-0 whitespace-nowrap text-ink-3 tabular-nums">{time(h.at)}</span>
                <span>{tx(h.note)}</span>
              </li>
            ))}
          </ol>
        )}
      </details>
    </section>
  );
}
