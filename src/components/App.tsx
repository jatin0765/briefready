"use client";

import { AnimatePresence, LayoutGroup, motion, MotionConfig } from "motion/react";
import { useCallback, useEffect, useMemo, useState } from "react";
import { composeBrief } from "@/lib/brief";
import { SAMPLES } from "@/lib/samples";
import { computeReview } from "@/lib/status";
import type { Analysis, Item, Overrides, SlotId } from "@/lib/types";
import { BriefScreen } from "./BriefScreen";
import { Coverage, Readiness } from "./Indicators";
import { Loading } from "./Loading";
import { PasteScreen } from "./PasteScreen";
import { RequestPane } from "./RequestPane";
import { RequirementsPane } from "./RequirementsPane";
import { SlotStrip } from "./SlotStrip";
import { Chip, IconBack, IconSpark } from "./ui";

type Stage = "paste" | "loading" | "review" | "brief";

const STORE_KEY = "briefready:v1";
const REPLY_MARK = "\n\nClient reply\n";
const REPO_URL = process.env.NEXT_PUBLIC_REPO_URL || "";
const PDF_URL = process.env.NEXT_PUBLIC_PDF_URL || "";

const wait = (ms: number) => new Promise((r) => setTimeout(r, ms));

function Wordmark() {
  return (
    <span className="inline-flex items-center gap-2">
      <svg width="22" height="22" viewBox="0 0 24 24" aria-hidden>
        <rect x="3" y="2.5" width="16" height="19" rx="2.5" fill="#fbfbf9" stroke="#13213c" strokeWidth="1.6" />
        <rect x="6" y="7" width="9" height="2.6" rx="1" fill="#cdefe0" />
        <rect x="6" y="11.4" width="6" height="2.6" rx="1" fill="#fde7b0" />
        <path d="M6.5 17h7" stroke="#13213c" strokeWidth="1.4" strokeLinecap="round" />
      </svg>
      <span className="font-serif text-[19px] font-semibold tracking-[-0.01em] text-ink">BriefReady</span>
    </span>
  );
}

const STEPS: { id: Stage; label: string }[] = [
  { id: "paste", label: "Paste" },
  { id: "review", label: "Review" },
  { id: "brief", label: "Brief and questions" },
];

export function App() {
  const [stage, setStage] = useState<Stage>("paste");
  const [text, setText] = useState("");
  const [baseText, setBaseText] = useState("");
  const [reply, setReply] = useState("");
  const [analysis, setAnalysis] = useState<Analysis | null>(null);
  const [items, setItems] = useState<Item[]>([]);
  const [overrides, setOverrides] = useState<Overrides>({ na: {} });
  const [selected, setSelected] = useState<string | null>(null);
  const [hovered, setHovered] = useState<string | null>(null);
  const [editing, setEditing] = useState<string | null>(null);
  const [activeSlot, setActiveSlot] = useState<SlotId | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [runKey, setRunKey] = useState(0);
  const [loadingText, setLoadingText] = useState("");
  const [restored, setRestored] = useState(false);
  const [showRejected, setShowRejected] = useState(false);

  // Restore the last session in this browser (per viewer, best effort).
  useEffect(() => {
    try {
      const raw = localStorage.getItem(STORE_KEY);
      if (raw) {
        const s = JSON.parse(raw);
        if (s.analysis && s.items) {
          setText(s.text ?? "");
          setBaseText(s.baseText ?? "");
          setReply(s.reply ?? "");
          setAnalysis(s.analysis);
          setItems(s.items);
          setOverrides(s.overrides ?? { na: {} });
          setStage(s.stage === "brief" ? "brief" : "review");
        }
      }
    } catch {
      /* storage unavailable */
    }
    setRestored(true);
  }, []);

  useEffect(() => {
    if (!restored || stage === "loading") return;
    try {
      if (!analysis) localStorage.removeItem(STORE_KEY);
      else localStorage.setItem(STORE_KEY, JSON.stringify({ text, baseText, reply, analysis, items, overrides, stage }));
    } catch {
      /* storage full or blocked */
    }
  }, [restored, stage, text, baseText, reply, analysis, items, overrides]);

  const review = useMemo(() => (analysis ? computeReview(items, analysis.vague, overrides) : null), [analysis, items, overrides]);
  const brief = useMemo(() => (analysis && review ? composeBrief(items, analysis.vague, review) : null), [analysis, items, review]);

  const run = useCallback(
    async (full: string, opts: { clientSpeaker?: string | null; keepEdits?: boolean; fromStage?: Stage } = {}) => {
      setError(null);
      setLoadingText(full);
      const back = opts.fromStage ?? "paste";
      setStage("loading");
      const t0 = Date.now();
      try {
        const res = await fetch("/api/analyze", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ text: full, clientSpeaker: opts.clientSpeaker ?? null }),
        });
        const data = await res.json().catch(() => ({}));
        if (!res.ok) throw new Error(data.error || "The review failed. Please try again.");
        const a = data as Analysis;
        const left = 1500 - (Date.now() - t0);
        if (left > 0) await wait(left);

        let next = a.items;
        if (opts.keepEdits) {
          const prev = new Map(items.map((i) => [`${i.slot}:${i.start}:${i.end}`, i]));
          next = a.items.map((i) => {
            const p = prev.get(`${i.slot}:${i.start}:${i.end}`);
            return p && (p.edited || p.userConfirmed) ? { ...i, statement: p.statement, edited: p.edited, userConfirmed: p.userConfirmed } : i;
          });
        } else {
          setOverrides({ na: {} });
        }
        setAnalysis(a);
        setItems(next);
        setSelected(null);
        setHovered(null);
        setEditing(null);
        setActiveSlot(null);
        setShowRejected(false);
        setRunKey((k) => k + 1);
        setStage("review");
        window.scrollTo({ top: 0, behavior: "smooth" });
      } catch (e) {
        setError(e instanceof Error && e.message !== "Failed to fetch" ? e.message : "Could not reach the server. Check your connection and try again.");
        setStage(back);
      }
    },
    [items],
  );

  const startNew = (t: string) => {
    setBaseText(t);
    setReply("");
    void run(t);
  };

  const addReply = (r: string) => {
    const base = baseText || text;
    setReply(r);
    const full = `${base}${REPLY_MARK}${r.trim()}`;
    setText(full);
    void run(full, { keepEdits: true, fromStage: "brief", clientSpeaker: analysis?.clientSpeaker });
  };

  // Keyboard: J / K move between requirements, E edits the selected one.
  useEffect(() => {
    if (stage !== "review" || !review) return;
    const onKey = (e: KeyboardEvent) => {
      const t = e.target as HTMLElement;
      if (t && (t.tagName === "INPUT" || t.tagName === "TEXTAREA" || t.isContentEditable)) return;
      if (e.metaKey || e.ctrlKey || e.altKey) return;
      const order = review.slots.flatMap((s) => (s.status === "na" ? [] : s.items.map((i) => i.id)));
      const sorted = ["confirmed", "unclear", "missing"].flatMap((st) => review.slots.filter((s) => s.status === st).flatMap((s) => s.items.map((i) => i.id)));
      const list = sorted.length ? sorted : order;
      if (!list.length) return;
      const idx = selected ? list.indexOf(selected) : -1;
      if (e.key === "j") {
        e.preventDefault();
        setSelected(list[Math.min(list.length - 1, idx + 1)]);
      } else if (e.key === "k") {
        e.preventDefault();
        setSelected(list[Math.max(0, idx - 1)]);
      } else if (e.key === "e" && selected) {
        e.preventDefault();
        setEditing(selected);
      } else if (e.key === "Escape") {
        setSelected(null);
        setEditing(null);
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [stage, review, selected]);

  const sample = SAMPLES.find((s) => baseText.trim() === s.text.trim());

  return (
    <MotionConfig reducedMotion="user">
      <LayoutGroup>
        <div className="flex min-h-screen flex-col">
          <header className="sticky top-0 z-30 border-b border-rule/70 bg-desk/85 backdrop-blur-md">
            <div className="mx-auto flex h-14 w-full max-w-[1280px] items-center gap-4 px-5 sm:px-8">
              <button
                onClick={() => {
                  setStage("paste");
                }}
                aria-label="BriefReady home"
              >
                <Wordmark />
              </button>
              <nav aria-label="Steps" className="ml-2 hidden items-center gap-1 md:flex">
                {STEPS.map((s, i) => {
                  const reachable = s.id === "paste" || !!analysis;
                  const current = stage === s.id || (stage === "loading" && s.id === "review");
                  return (
                    <span key={s.id} className="flex items-center gap-1">
                      {i > 0 && <span className="px-1 text-ink-3/60">/</span>}
                      <button
                        disabled={!reachable || stage === "loading"}
                        onClick={() => setStage(s.id)}
                        className={`rounded-[6px] px-2 py-1 text-[13px] transition-colors ${current ? "bg-paper font-semibold text-ink ring-1 ring-rule" : "text-ink-2 hover:text-ink disabled:text-ink-3/60"}`}
                        aria-current={current ? "step" : undefined}
                      >
                        {s.label}
                      </button>
                    </span>
                  );
                })}
              </nav>
              <div className="ml-auto flex items-center gap-2">
                {analysis && stage !== "paste" && (
                  <button
                    onClick={() => {
                      setText("");
                      setBaseText("");
                      setReply("");
                      setAnalysis(null);
                      setItems([]);
                      setStage("paste");
                    }}
                    className="h-9 rounded-[8px] px-3 text-[13px] font-medium text-ink-2 ring-1 ring-rule transition-colors hover:bg-paper hover:text-ink"
                  >
                    New request
                  </button>
                )}
              </div>
            </div>
          </header>

          <main className="flex-1">
            <AnimatePresence mode="wait">
              {stage === "paste" && (
                <motion.div key="paste" exit={{ opacity: 0 }} transition={{ duration: 0.15 }}>
                  <PasteScreen text={text} setText={setText} onRun={startNew} error={error} />
                </motion.div>
              )}
              {stage === "loading" && (
                <motion.div key="loading" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} transition={{ duration: 0.15 }}>
                  <Loading text={loadingText} />
                </motion.div>
              )}
              {stage === "review" && analysis && review && (
                <motion.div key="review" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} transition={{ duration: 0.2 }}>
                  <div className="mx-auto w-full max-w-[1280px] px-5 pt-5 pb-28 sm:px-8">
                    <div className="flex flex-wrap items-end gap-x-6 gap-y-4 lg:flex-nowrap">
                      <div className="mr-auto min-w-0 lg:flex-1">
                        <div className="flex flex-wrap items-center gap-2">
                          <h1 className="font-serif text-[28px] leading-tight font-semibold text-ink">Review</h1>
                          {analysis.mode === "model" ? (
                            <Chip tone="teal" title={`Model: ${analysis.model}`}>
                              <IconSpark size={11} /> AI extraction, code-verified
                            </Chip>
                          ) : (
                            <Chip tone="slate" title="No AI model was used for this review">
                              Rule check only
                            </Chip>
                          )}
                          {reply && <Chip tone="ink">Includes client reply</Chip>}
                        </div>
                        <p className="mt-1 text-[13.5px] text-ink-2">
                          Click any highlight or requirement to see the link between the client&apos;s words and what was extracted.
                        </p>
                      </div>
                      <Coverage review={review} />
                      <Readiness review={review} />
                    </div>

                    <div className="mt-5">
                      <SlotStrip
                        review={review}
                        active={activeSlot}
                        onPick={(id) => {
                          setActiveSlot(id);
                          const first = review.slots.find((s) => s.id === id)?.items[0];
                          setSelected(first?.id ?? null);
                        }}
                      />
                    </div>

                    {(analysis.notices.length > 0 || analysis.rejected.length > 0 || analysis.insufficient) && (
                      <div className="mt-4 space-y-2">
                        {analysis.notices.map((n) => (
                          <div key={n} className="rounded-[8px] border border-rule bg-paper px-4 py-2 text-[13px] text-ink-2">
                            {n}
                          </div>
                        ))}
                        {analysis.insufficient && (
                          <div className="rounded-[8px] border border-amber-ink/20 bg-amber-2 px-4 py-3 text-[13.5px] text-ink">
                            <div className="font-semibold">There is not enough detail to review yet.</div>
                            <p className="mt-0.5 text-ink-2">Start by asking: what should the website do for your business, which pages or features do you need, and by when and for what budget?</p>
                          </div>
                        )}
                        {analysis.rejected.length > 0 && (
                          <div className="rounded-[8px] border border-rule bg-paper px-4 py-2 text-[13px] text-ink-2">
                            <button onClick={() => setShowRejected((v) => !v)} className="font-medium text-ink underline decoration-rule underline-offset-4">
                              {analysis.rejected.length} AI suggestion{analysis.rejected.length === 1 ? " was" : "s were"} removed
                            </button>{" "}
                            because the quote is not in the client&apos;s own words.
                            {showRejected && (
                              <ul className="mt-2 space-y-1">
                                {analysis.rejected.map((r, i) => (
                                  <li key={i} className="text-[12.5px]">
                                    <span className="text-ink line-through decoration-rose/60">{r.statement}</span>{" "}
                                    <span className="text-ink-3">
                                      · “{r.quote}” · {r.reason}
                                    </span>
                                  </li>
                                ))}
                              </ul>
                            )}
                          </div>
                        )}
                      </div>
                    )}

                    <div className="mt-5 grid gap-5 lg:grid-cols-2 lg:items-start">
                      <RequestPane
                        analysis={analysis}
                        items={items}
                        selected={selected}
                        hovered={hovered}
                        onSelect={(id) => {
                          setSelected(id);
                          setActiveSlot(id ? items.find((i) => i.id === id)?.slot ?? null : null);
                        }}
                        onSelectSlot={(slot) => {
                          setActiveSlot(slot);
                          setSelected(null);
                        }}
                        onHover={setHovered}
                        runKey={runKey}
                        onChangeClient={(name) => void run(text, { clientSpeaker: name, fromStage: "review" })}
                      />
                      <RequirementsPane
                        review={review}
                        mode={analysis.mode}
                        vague={analysis.vague}
                        selected={selected}
                        editing={editing}
                        activeSlot={activeSlot}
                        onSelect={(id) => {
                          setSelected(id);
                          setActiveSlot(id ? items.find((i) => i.id === id)?.slot ?? null : null);
                        }}
                        onHover={setHovered}
                        onEdit={setEditing}
                        onSave={(id, t) => {
                          setItems((its) => its.map((i) => (i.id === id ? { ...i, statement: t, edited: true } : i)));
                          setEditing(null);
                        }}
                        onConfirm={(id) => setItems((its) => its.map((i) => (i.id === id ? { ...i, userConfirmed: true } : i)))}
                        onSetNa={(slot, reason) => setOverrides((o) => ({ na: { ...o.na, [slot]: reason } }))}
                        onClearNa={(slot) =>
                          setOverrides((o) => {
                            const na = { ...o.na };
                            delete na[slot];
                            return { na };
                          })
                        }
                      />
                    </div>
                  </div>

                  <div className="fixed inset-x-0 bottom-0 z-20 border-t border-rule/80 bg-desk/90 backdrop-blur-md">
                    <div className="mx-auto flex h-16 w-full max-w-[1280px] items-center gap-3 px-5 sm:px-8">
                      <button
                        onClick={() => {
                          setText(baseText || text);
                          setStage("paste");
                        }}
                        className="inline-flex h-10 items-center gap-1.5 rounded-[8px] px-3 text-[13.5px] font-medium text-ink-2 hover:bg-paper hover:text-ink"
                      >
                        <IconBack /> Edit request
                      </button>
                      <span className="ml-auto hidden text-[13px] text-ink-2 sm:inline">
                        {review.questions.length} question{review.questions.length === 1 ? "" : "s"} for the client
                      </span>
                      <button
                        onClick={() => {
                          setStage("brief");
                          window.scrollTo({ top: 0 });
                        }}
                        className="ml-auto inline-flex h-10 items-center rounded-[8px] bg-ink px-5 text-[14px] font-semibold text-white shadow-[0_6px_16px_-8px_rgba(19,33,60,0.7)] transition-[transform,background-color] hover:bg-[#1b2d50] active:scale-[0.98] sm:ml-0"
                      >
                        See brief and questions
                      </button>
                    </div>
                  </div>
                </motion.div>
              )}
              {stage === "brief" && analysis && review && brief && (
                <motion.div key="brief" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} transition={{ duration: 0.2 }}>
                  <BriefScreen
                    brief={brief}
                    review={review}
                    onBack={() => setStage("review")}
                    onReply={addReply}
                    hasReply={!!reply}
                    sampleReply={sample?.reply}
                  />
                </motion.div>
              )}
            </AnimatePresence>
          </main>

          {stage !== "review" && (
            <footer className="border-t border-rule/70">
              <div className="mx-auto flex w-full max-w-[1280px] flex-wrap items-center gap-x-5 gap-y-1 px-5 py-4 text-[12px] text-ink-3 sm:px-8">
                <span>BriefReady, built for CodeEncoders India 2026 by Team Cache Me Out.</span>
                <span>No database: a request is only held briefly in server memory to reuse identical reviews.</span>
                {REPO_URL && (
                  <a className="underline underline-offset-4 hover:text-ink" href={REPO_URL} target="_blank" rel="noreferrer">
                    Source code
                  </a>
                )}
                {PDF_URL && (
                  <a className="underline underline-offset-4 hover:text-ink" href={PDF_URL} target="_blank" rel="noreferrer">
                    Project PDF
                  </a>
                )}
              </div>
            </footer>
          )}
        </div>
      </LayoutGroup>
    </MotionConfig>
  );
}
