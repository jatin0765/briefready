"use client";

import { AnimatePresence, motion } from "motion/react";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { clientRanges, inRanges, parseSpeakers } from "@/lib/speakers";
import { itemState } from "@/lib/status";
import type { Analysis, Item, VagueHit } from "@/lib/types";
import { usePrefs } from "./prefs";
import { IconPlus } from "./ui";

interface Span {
  start: number;
  end: number;
  items: Item[];
  vague: VagueHit[];
  client: boolean;
  inject: boolean;
}

function buildSpans(text: string, items: Item[], vague: VagueHit[], ranges: [number, number][], inject: { start: number; end: number }[] = []): Span[] {
  const cuts = new Set<number>([0, text.length]);
  for (const r of [...items, ...vague, ...inject]) {
    cuts.add(r.start);
    cuts.add(r.end);
  }
  for (const [s, e] of ranges) {
    cuts.add(s);
    cuts.add(e);
  }
  const pts = [...cuts].filter((n) => n >= 0 && n <= text.length).sort((a, b) => a - b);
  const spans: Span[] = [];
  for (let k = 0; k < pts.length - 1; k++) {
    const a = pts[k];
    const b = pts[k + 1];
    if (a === b) continue;
    const its = items.filter((i) => i.start <= a && i.end >= b);
    const vg = vague.filter((v) => v.start <= a && v.end >= b);
    const client = inRanges(ranges, a, b);
    const inj = inject.some((h) => h.start <= a && h.end >= b);
    const prev = spans[spans.length - 1];
    const same =
      prev &&
      prev.client === client &&
      prev.inject === inj &&
      prev.items.length === its.length &&
      prev.items.every((x, i) => x.id === its[i].id) &&
      prev.vague.length === vg.length &&
      prev.vague.every((x, i) => x.id === vg[i].id);
    if (same) prev.end = b;
    else spans.push({ start: a, end: b, items: its, vague: vg, client, inject: inj });
  }
  return spans;
}

export function RequestPane({
  analysis,
  items,
  selected,
  hovered,
  onSelect,
  onSelectSlot,
  onHover,
  runKey,
  onChangeClient,
  onAddQuote,
}: {
  analysis: Analysis;
  items: Item[];
  selected: string | null;
  hovered: string | null;
  onSelect: (id: string | null) => void;
  onSelectSlot: (slot: VagueHit["slot"]) => void;
  onHover: (id: string | null) => void;
  runKey: number;
  onChangeClient: (name: string) => void;
  onAddQuote: (quote: string) => void;
}) {
  const { t } = usePrefs();
  const text = analysis.text;
  const ranges = useMemo(() => {
    const { segments } = parseSpeakers(text);
    return clientRanges(segments, analysis.clientSpeaker);
  }, [text, analysis.clientSpeaker]);
  const spans = useMemo(() => buildSpans(text, items, analysis.vague, ranges, analysis.injection), [text, items, analysis.vague, ranges, analysis.injection]);
  const states = useMemo(() => new Map(items.map((i) => [i.id, itemState(i, analysis.vague)])), [items, analysis.vague]);
  const refs = useRef(new Map<string, HTMLElement>());
  const focus = selected ?? hovered;

  useEffect(() => {
    if (!selected) return;
    const el = refs.current.get(selected);
    if (!el) return;
    el.scrollIntoView({ block: "center", behavior: "smooth" });
    el.classList.remove("mark-pulse");
    void el.offsetWidth;
    el.classList.add("mark-pulse");
  }, [selected]);

  // Select words in the request to add a requirement the review missed.
  const textRef = useRef<HTMLDivElement>(null);
  const [pick, setPick] = useState<{ quote: string; x: number; y: number } | null>(null);
  const readSelection = useCallback(() => {
    const sel = window.getSelection();
    if (!sel || sel.isCollapsed || !sel.rangeCount || !textRef.current) return setPick(null);
    const range = sel.getRangeAt(0);
    if (!textRef.current.contains(range.commonAncestorContainer)) return setPick(null);
    const quote = sel.toString().replace(/\s+/g, " ").trim();
    if (quote.length < 3 || quote.length > 400) return setPick(null);
    const r = range.getBoundingClientRect();
    setPick({ quote, x: Math.min(window.innerWidth - 120, Math.max(120, r.left + r.width / 2)), y: r.top });
  }, []);
  useEffect(() => {
    const onChange = () => {
      const sel = window.getSelection();
      if (!sel || sel.isCollapsed) setPick(null);
    };
    const onScroll = () => setPick(null);
    document.addEventListener("selectionchange", onChange);
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => {
      document.removeEventListener("selectionchange", onChange);
      window.removeEventListener("scroll", onScroll);
    };
  }, []);

  let markIndex = 0;
  refs.current.clear();

  return (
    <section data-tour="request" aria-label="Client request with highlights" className="paper flex min-h-0 flex-col overflow-clip">
      <header className="flex flex-wrap items-center justify-between gap-2 border-b border-rule-2 px-6 py-3.5">
        <h2 className="text-[14px] font-semibold text-ink">{t("clientRequest")}</h2>
        <div className="flex items-center gap-3.5 text-[12px] text-ink-2">
          <span className="inline-flex items-center gap-1.5">
            <span className="h-2.5 w-4 rounded-[3px]" style={{ background: "var(--mark-confirmed-strong)" }} /> {t("legendConfirmed")}
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span className="h-2.5 w-4 rounded-[3px]" style={{ background: "var(--mark-unclear-strong)" }} /> {t("legendUnclear")}
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span className="underline decoration-wavy underline-offset-2" style={{ textDecorationColor: "var(--mark-wave)" }}>
              ~~~
            </span>{" "}
            {t("legendVague")}
          </span>
          {!!analysis.injection?.length && (
            <span className="inline-flex items-center gap-1.5">
              <span className="mark-inject px-1 text-[11px]">Aa</span> {t("legendInject")}
            </span>
          )}
        </div>
      </header>

      {analysis.speakers.length > 0 && (
        <div className="flex flex-wrap items-center gap-2 border-b border-rule-2 bg-desk/50 px-5 py-2 text-[12.5px] text-ink-2">
          <span>{t("chatDetected")}</span>
          {analysis.speakers.map((sp) => (
            <button
              key={sp.name}
              onClick={() => sp.name !== analysis.clientSpeaker && onChangeClient(sp.name)}
              className={`rounded-[7px] px-2.5 py-0.5 font-medium transition-colors ${sp.name === analysis.clientSpeaker ? "bg-ink text-on-ink" : "bg-paper text-ink-2 ring-1 ring-rule hover:bg-paper-warm"}`}
              aria-pressed={sp.name === analysis.clientSpeaker}
            >
              {sp.name}
            </button>
          ))}
        </div>
      )}

      <div
        ref={textRef}
        onMouseUp={() => requestAnimationFrame(readSelection)}
        onKeyUp={(e) => e.shiftKey && readSelection()}
        onTouchEnd={() => setTimeout(readSelection, 350)}
        onScroll={() => setPick(null)}
        className="scroll-thin min-h-0 flex-1 px-6 py-6 sm:px-9 sm:py-8 lg:max-h-[52vh] lg:overflow-y-auto"
      >
        <p className="font-serif text-[18px] leading-[1.85] whitespace-pre-wrap text-ink [font-variation-settings:'opsz'_18]" key={runKey}>
          {spans.map((sp) => {
            const chunk = text.slice(sp.start, sp.end);
            if (!sp.client) {
              return (
                <span key={sp.start} className="text-ink-3/80">
                  {chunk}
                </span>
              );
            }
            if (sp.inject && sp.items.length === 0 && sp.vague.length === 0) {
              return (
                <span key={sp.start} className="mark-inject" title={t("injectTitle")}>
                  {chunk}
                </span>
              );
            }
            if (sp.items.length === 0 && sp.vague.length === 0) {
              const parts = chunk.split(/(\n*Client reply\n)/);
              return (
                <span key={sp.start}>
                  {parts.map((p, i) =>
                    /^\n*Client reply\n$/.test(p) ? (
                      <span key={i} className="mt-6 mb-1 block border-t border-dashed border-rule pt-3 font-sans text-[12.5px] font-semibold text-ink-3">
                        Client reply
                      </span>
                    ) : (
                      <span key={i}>{p}</span>
                    ),
                  )}
                </span>
              );
            }
            const best = [...sp.items].sort((a, b) => a.end - a.start - (b.end - b.start))[0];
            const anyConfirmed = sp.items.some((i) => states.get(i.id)?.status === "confirmed");
            const cls = ["mark", "mark-sweep"];
            if (sp.items.length) cls.push(anyConfirmed ? "mark-confirmed" : "mark-unclear");
            if (sp.vague.length) cls.push("mark-unclear", "mark-vague");
            if (sp.inject) cls.push("mark-inject");
            const isFocus = focus && sp.items.some((i) => i.id === focus);
            if (isFocus) cls.push("mark-active");
            else if (focus) cls.push("mark-dim");
            const delay = 120 + markIndex++ * 70;
            return (
              <span
                key={sp.start}
                ref={(el) => {
                  if (!el) return;
                  for (const i of sp.items) if (!refs.current.has(i.id)) refs.current.set(i.id, el);
                }}
                className={cls.join(" ")}
                data-items={sp.items.map((i) => i.id).join(" ")}
                style={{ animationDelay: `${delay}ms` }}
                role="button"
                tabIndex={0}
                title={
                  sp.vague.length
                    ? `“${sp.vague[0].term}” is vague: ${sp.items.length ? "" : "no concrete value given"}`
                    : sp.items.map((i) => i.statement).join(" · ")
                }
                onMouseEnter={() => best && onHover(best.id)}
                onMouseLeave={() => onHover(null)}
                onClick={() => (best ? onSelect(best.id === selected ? null : best.id) : onSelectSlot(sp.vague[0].slot))}
                onKeyDown={(e) => {
                  if (e.key === "Enter" || e.key === " ") {
                    e.preventDefault();
                    if (best) onSelect(best.id);
                    else onSelectSlot(sp.vague[0].slot);
                  }
                }}
              >
                {chunk}
              </span>
            );
          })}
        </p>
      </div>
      <AnimatePresence>
        {pick && (
          <motion.button
            key="pick"
            initial={{ opacity: 0, y: 6, scale: 0.95 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, scale: 0.95 }}
            transition={{ type: "spring", stiffness: 500, damping: 30 }}
            onMouseDown={(e) => e.preventDefault()}
            onClick={() => {
              onAddQuote(pick.quote);
              window.getSelection()?.removeAllRanges();
              setPick(null);
            }}
            style={{ left: pick.x, top: Math.max(72, pick.y - 46) }}
            className="no-print fixed z-[60] inline-flex h-9 -translate-x-1/2 items-center gap-1.5 rounded-[9px] bg-ink px-3 text-[13px] font-semibold whitespace-nowrap text-on-ink shadow-lg"
          >
            <IconPlus size={12} /> {t("addAsReq")}
          </motion.button>
        )}
      </AnimatePresence>
    </section>
  );
}
