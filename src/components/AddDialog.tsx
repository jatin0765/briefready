"use client";

import { AnimatePresence, motion } from "motion/react";
import { useEffect, useMemo, useRef, useState } from "react";
import { explainItem } from "@/lib/explain";
import { guessSlot, makeUserItem } from "@/lib/manual";
import { slotsFor } from "@/lib/projects";
import type { Item, ProjectType, SlotId, VagueHit } from "@/lib/types";
import { CheckList } from "./CheckList";
import { usePrefs } from "./prefs";

export interface AddDraft {
  quote: string;
  slot: SlotId;
}

export function AddDialog({
  draft,
  text,
  clientSpeaker,
  vague,
  projects,
  onAdd,
  onClose,
}: {
  draft: AddDraft | null;
  text: string;
  clientSpeaker: string | null;
  vague: VagueHit[];
  projects?: ProjectType[];
  onAdd: (item: Item) => void;
  onClose: () => void;
}) {
  return <AnimatePresence>{draft && <Dialog key="add" draft={draft} text={text} clientSpeaker={clientSpeaker} vague={vague} projects={projects} onAdd={onAdd} onClose={onClose} />}</AnimatePresence>;
}

function Dialog({
  draft,
  text,
  clientSpeaker,
  vague,
  projects,
  onAdd,
  onClose,
}: {
  draft: AddDraft;
  projects?: ProjectType[];
  text: string;
  clientSpeaker: string | null;
  vague: VagueHit[];
  onAdd: (item: Item) => void;
  onClose: () => void;
}) {
  const { t, slotLabel } = usePrefs();
  const [slot, setSlot] = useState<SlotId>(draft.slot);
  const [slotTouched, setSlotTouched] = useState(false);
  const [quote, setQuote] = useState(draft.quote);
  const [statement, setStatement] = useState("");
  const [ruledOut, setRuledOut] = useState(false);
  const [optional, setOptional] = useState(false);
  const firstRef = useRef<HTMLSelectElement | HTMLTextAreaElement | null>(null);
  const boxRef = useRef<HTMLDivElement>(null);

  const result = useMemo(
    () =>
      quote.trim().length >= 2
        ? makeUserItem({ text, quote, slot, statement, clientSpeaker, polarity: ruledOut ? "exclude" : "include", condition: optional ? "optional" : "none" })
        : null,
    [text, quote, slot, statement, clientSpeaker, ruledOut, optional],
  );
  const explained = useMemo(() => (result?.ok ? explainItem(result.item, vague) : null), [result, vague]);

  useEffect(() => {
    const prev = document.activeElement as HTMLElement | null;
    requestAnimationFrame(() => firstRef.current?.focus());
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
      if (e.key === "Tab" && boxRef.current) {
        const f = [...boxRef.current.querySelectorAll<HTMLElement>("button, select, textarea, input")].filter((el) => !el.hasAttribute("disabled"));
        if (!f.length) return;
        if (e.shiftKey && document.activeElement === f[0]) {
          e.preventDefault();
          f[f.length - 1].focus();
        } else if (!e.shiftKey && document.activeElement === f[f.length - 1]) {
          e.preventDefault();
          f[0].focus();
        }
      }
    };
    window.addEventListener("keydown", onKey);
    return () => {
      window.removeEventListener("keydown", onKey);
      prev?.focus?.();
    };
  }, [onClose]);

  const submit = () => {
    if (result?.ok) onAdd(result.item);
  };

  return (
    <motion.div className="no-print fixed inset-0 z-[80] flex items-end justify-center p-3 sm:items-center sm:p-6" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}>
      <div className="absolute inset-0 bg-ink/30 backdrop-blur-[2px]" onClick={onClose} aria-hidden />
      <motion.div
        ref={boxRef}
        role="dialog"
        aria-modal="true"
        aria-labelledby="add-title"
        initial={{ y: 24, opacity: 0, scale: 0.98 }}
        animate={{ y: 0, opacity: 1, scale: 1 }}
        exit={{ y: 16, opacity: 0, scale: 0.98 }}
        transition={{ type: "spring", stiffness: 380, damping: 32 }}
        className="paper relative max-h-[92vh] w-full max-w-[560px] overflow-y-auto shadow-2xl"
      >
        <form
          onSubmit={(e) => {
            e.preventDefault();
            submit();
          }}
        >
          <div className="border-b border-rule-2 px-6 pt-5 pb-4">
            <h2 id="add-title" className="font-serif text-[22px] leading-tight font-semibold text-ink">
              {t("addReqTitle")}
            </h2>
            <p className="mt-1 text-[13.5px] leading-snug text-ink-2">{t("addReqSub")}</p>
          </div>

          <div className="space-y-4 px-6 py-5">
            <label className="block">
              <span className="text-[12.5px] font-semibold text-ink-2">{t("fieldQuote")}</span>
              <textarea
                ref={(el) => {
                  if (!draft.quote) firstRef.current = el;
                }}
                value={quote}
                onChange={(e) => {
                  setQuote(e.target.value);
                  if (!slotTouched) setSlot(guessSlot(e.target.value, draft.slot));
                }}
                rows={2}
                placeholder={t("fieldQuotePh")}
                className="mt-1 w-full resize-none rounded-[9px] border border-rule bg-paper-warm px-3 py-2 font-serif text-[16px] leading-snug text-ink italic outline-none placeholder:text-ink-3/70 focus:border-ink"
              />
            </label>

            <div className="grid gap-4 sm:grid-cols-2">
              <label className="block">
                <span className="text-[12.5px] font-semibold text-ink-2">{t("fieldDecision")}</span>
                <select
                  ref={(el) => {
                    if (draft.quote) firstRef.current = el;
                  }}
                  value={slot}
                  onChange={(e) => {
                    setSlot(e.target.value as SlotId);
                    setSlotTouched(true);
                  }}
                  className="mt-1 h-10 w-full rounded-[9px] border border-rule bg-paper-warm px-2.5 text-[14px] text-ink outline-none focus:border-ink"
                >
                  {slotsFor(projects).map((s) => (
                    <option key={s.id} value={s.id}>
                      {slotLabel(s.id)}
                    </option>
                  ))}
                </select>
              </label>
              <label className="block">
                <span className="text-[12.5px] font-semibold text-ink-2">{t("fieldStatement")}</span>
                <input
                  value={statement}
                  onChange={(e) => setStatement(e.target.value)}
                  placeholder={t("statementPh")}
                  className="mt-1 h-10 w-full rounded-[9px] border border-rule bg-paper-warm px-3 text-[14px] text-ink outline-none placeholder:text-ink-3/70 focus:border-ink"
                />
              </label>
            </div>

            <div className="flex flex-wrap gap-x-5 gap-y-2 text-[13.5px] text-ink-2">
              <label className="inline-flex items-center gap-2">
                <input type="checkbox" checked={ruledOut} onChange={(e) => setRuledOut(e.target.checked)} className="size-4 accent-[var(--color-ink)]" />
                {t("ruledOut")}
              </label>
              <label className="inline-flex items-center gap-2">
                <input type="checkbox" checked={optional} onChange={(e) => setOptional(e.target.checked)} className="size-4 accent-[var(--color-ink)]" />
                {t("optionalReq")}
              </label>
            </div>

            <div className="min-h-[64px] rounded-[10px] bg-desk/60 px-4 py-3" aria-live="polite">
              {!result ? (
                <p className="text-[13px] text-ink-3">{t("fieldQuotePh")}</p>
              ) : !result.ok ? (
                <p className="flex items-start gap-2 text-[13.5px] text-rose">
                  <span aria-hidden className="mt-[1px] font-bold">
                    ✕
                  </span>
                  {result.error}
                </p>
              ) : (
                explained && (
                  <>
                    <div className={`mb-1.5 text-[13px] font-semibold ${explained.status === "confirmed" ? "text-teal" : "text-amber-ink"}`}>
                      {explained.status === "confirmed" ? t("willBeConfirmed") : t("willBeUnclear")}
                      <span className="ml-2 font-normal text-ink-3">“{result.item.statement}”</span>
                    </div>
                    <CheckList lines={explained.lines} />
                  </>
                )
              )}
            </div>
          </div>

          <div className="flex items-center justify-end gap-2 border-t border-rule-2 bg-desk/40 px-6 py-3.5">
            <button type="button" onClick={onClose} className="h-10 rounded-[10px] px-4 text-[14px] font-medium text-ink-2 hover:bg-paper">
              {t("cancel")}
            </button>
            <button
              type="submit"
              disabled={!result?.ok}
              className="h-10 rounded-[10px] bg-ink px-5 text-[14px] font-semibold text-on-ink transition-[opacity,transform] active:scale-[0.98] disabled:opacity-35"
            >
              {t("add")}
            </button>
          </div>
        </form>
      </motion.div>
    </motion.div>
  );
}
