"use client";

import { AnimatePresence, motion } from "motion/react";
import { useEffect, useMemo, useState } from "react";
import { briefToText, type Brief } from "@/lib/brief";
import type { Review } from "@/lib/types";
import { Readiness } from "./Indicators";
import { Chip, copyText, IconCheck, IconCopy, IconPen } from "./ui";

function CopyButton({ getText, label, primary = false }: { getText: () => string; label: string; primary?: boolean }) {
  const [done, setDone] = useState<null | boolean>(null);
  return (
    <button
      onClick={async () => {
        const ok = await copyText(getText());
        setDone(ok);
        setTimeout(() => setDone(null), 1800);
      }}
      className={`inline-flex h-9 items-center gap-2 rounded-[8px] px-3.5 text-[13.5px] font-semibold transition-[background-color,transform] duration-150 active:scale-[0.97] ${
        primary ? "bg-ink text-white hover:bg-[#1b2d50]" : "bg-paper text-ink ring-1 ring-rule hover:bg-white"
      }`}
    >
      <AnimatePresence mode="wait" initial={false}>
        {done ? (
          <motion.span key="ok" initial={{ scale: 0.4, opacity: 0 }} animate={{ scale: 1, opacity: 1 }} exit={{ opacity: 0 }} className="inline-flex items-center gap-2">
            <IconCheck size={15} /> Copied
          </motion.span>
        ) : done === false ? (
          <motion.span key="fail" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}>
            Select the text and copy it
          </motion.span>
        ) : (
          <motion.span key="idle" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} className="inline-flex items-center gap-2">
            <IconCopy size={15} /> {label}
          </motion.span>
        )}
      </AnimatePresence>
    </button>
  );
}

export function BriefScreen({
  brief,
  review,
  onBack,
  onReply,
  hasReply,
  sampleReply,
}: {
  brief: Brief;
  review: Review;
  onBack: () => void;
  onReply: (reply: string) => void;
  hasReply: boolean;
  sampleReply?: string;
}) {
  const [questions, setQuestions] = useState<string[]>(brief.questions);
  const [textMode, setTextMode] = useState(false);
  const [freeText, setFreeText] = useState("");
  const [reply, setReply] = useState("");

  useEffect(() => setQuestions(brief.questions), [brief.questions]);
  const generated = useMemo(() => briefToText(brief, questions.filter((q) => q.trim())), [brief, questions]);
  useEffect(() => setFreeText(generated), [generated]);

  const questionsText = () => questions.filter((q) => q.trim()).map((q, i) => `${i + 1}. ${q}`).join("\n");

  return (
    <div className="mx-auto w-full max-w-[1180px] px-5 pt-6 pb-12 sm:px-8">
      <div className="mb-5 flex flex-wrap items-center gap-3">
        <div className="mr-auto">
          <h1 className="font-serif text-[30px] leading-tight font-semibold text-ink">Brief and questions</h1>
          <p className="text-[13.5px] text-ink-2">Only confirmed items are written into the brief. Everything else becomes a question.</p>
        </div>
        <Readiness review={review} compact />
      </div>

      <div className="grid gap-5 lg:grid-cols-[minmax(0,1.35fr)_minmax(0,1fr)]">
        <motion.article
          initial={{ opacity: 0, y: 14 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ type: "spring", stiffness: 200, damping: 26 }}
          className="paper overflow-hidden"
          aria-label="Draft brief"
        >
          <div className="flex flex-wrap items-center gap-2 border-b border-rule-2 px-5 py-3">
            <h2 className="mr-auto text-[13px] font-semibold text-ink">Draft brief</h2>
            <button
              onClick={() => setTextMode((v) => !v)}
              className="inline-flex h-9 items-center gap-1.5 rounded-[8px] px-3 text-[13px] font-medium text-ink-2 ring-1 ring-rule hover:bg-white"
              aria-pressed={textMode}
            >
              <IconPen /> {textMode ? "Show formatted" : "Edit as text"}
            </button>
            <CopyButton getText={() => (textMode ? freeText : generated)} label="Copy brief" primary />
          </div>

          {textMode ? (
            <textarea
              value={freeText}
              onChange={(e) => setFreeText(e.target.value)}
              className="block h-[62vh] w-full resize-none bg-transparent px-6 py-5 font-mono text-[13px] leading-relaxed text-ink outline-none"
              aria-label="Brief as editable text"
            />
          ) : (
            <div className="px-6 py-6 font-serif text-ink sm:px-9 sm:py-8">
              <div className="text-[12px] font-sans text-ink-3">Project brief</div>
              <h3 className="mt-1 text-[26px] leading-tight font-semibold [font-variation-settings:'opsz'_40]">
                {brief.summary ?? <span className="text-ink-3 italic">Goal to be confirmed</span>}
              </h3>

              {brief.confirmed.length > 0 && (
                <section className="mt-6">
                  <h4 className="font-sans text-[13px] font-semibold text-teal">Confirmed requirements</h4>
                  <dl className="mt-2 divide-y divide-rule-2">
                    {brief.confirmed.map((g) => (
                      <div key={g.slot} className="grid gap-1 py-2.5 sm:grid-cols-[150px_1fr]">
                        <dt className="font-sans text-[13px] text-ink-3">{g.label}</dt>
                        <dd className="space-y-1.5">
                          {g.lines.map((l) => (
                            <div key={l.id} className="text-[16.5px] leading-snug">
                              {l.text}
                              {l.edited && <span className="ml-2 align-middle"><Chip>Edited</Chip></span>}
                              {l.userConfirmed && <span className="ml-2 align-middle"><Chip tone="teal">Confirmed by you</Chip></span>}
                              {l.quote && <div className="font-sans text-[12px] text-ink-3">Client: “{l.quote}”</div>}
                            </div>
                          ))}
                        </dd>
                      </div>
                    ))}
                  </dl>
                </section>
              )}

              {brief.excluded.length > 0 && (
                <section className="mt-6">
                  <h4 className="font-sans text-[13px] font-semibold text-rose">Explicitly excluded</h4>
                  <ul className="mt-2 list-disc space-y-1 pl-5 text-[16px]">
                    {brief.excluded.map((l) => (
                      <li key={l.id}>{l.text}</li>
                    ))}
                  </ul>
                </section>
              )}

              {brief.optional.length > 0 && (
                <section className="mt-6">
                  <h4 className="font-sans text-[13px] font-semibold text-ink-2">Optional or later</h4>
                  <ul className="mt-2 list-disc space-y-1 pl-5 text-[16px]">
                    {brief.optional.map((l) => (
                      <li key={l.id}>{l.text}</li>
                    ))}
                  </ul>
                </section>
              )}

              {brief.toConfirm.length > 0 && (
                <section className="mt-6">
                  <h4 className="font-sans text-[13px] font-semibold text-amber-ink">To be confirmed</h4>
                  <ul className="mt-2 grid gap-1.5 sm:grid-cols-2">
                    {brief.toConfirm.map((t) => (
                      <li key={t.slot} className="rounded-[6px] border border-dashed border-ink/20 px-3 py-1.5 font-sans text-[13px]">
                        <span className="font-semibold text-ink">{t.label}</span>
                        <span className="text-ink-3"> · {t.reason}</span>
                      </li>
                    ))}
                  </ul>
                </section>
              )}

              <section className="mt-6">
                <h4 className="font-sans text-[13px] font-semibold text-ink">Deliverables checklist</h4>
                <ul className="mt-2 space-y-1.5 font-sans text-[14px]">
                  {brief.checklist.map((c, i) => (
                    <li key={i} className="flex items-start gap-2.5">
                      <span className={`mt-[3px] grid size-4 shrink-0 place-items-center rounded-[4px] border ${c.confirmed ? "border-teal bg-teal text-white" : "border-dashed border-ink/35"}`}>
                        {c.confirmed && <IconCheck size={11} />}
                      </span>
                      <span className={c.confirmed ? "text-ink" : "text-ink-3"}>{c.text}</span>
                    </li>
                  ))}
                </ul>
              </section>

              <p className="mt-7 border-t border-rule-2 pt-3 font-sans text-[12px] text-ink-3">{brief.status}</p>
            </div>
          )}
        </motion.article>

        <div className="flex min-w-0 flex-col gap-5">
          <motion.section
            initial={{ opacity: 0, y: 14 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ type: "spring", stiffness: 200, damping: 26, delay: 0.06 }}
            className="paper overflow-hidden"
            aria-label="Questions for the client"
          >
            <div className="flex items-center gap-2 border-b border-rule-2 px-5 py-3">
              <h2 className="mr-auto text-[13px] font-semibold text-ink">
                Questions to send <span className="font-normal text-ink-3">({questions.filter((q) => q.trim()).length})</span>
              </h2>
              <CopyButton getText={questionsText} label="Copy questions" />
            </div>
            <ol className="space-y-1 px-3 py-3">
              {questions.map((q, i) => (
                <li key={i} className="group flex items-start gap-2 rounded-[8px] px-2 py-1.5 hover:bg-white">
                  <span className="mt-[7px] w-4 shrink-0 text-right font-serif text-[14px] font-semibold text-ink-3 tabular-nums">{i + 1}</span>
                  <textarea
                    value={q}
                    rows={2}
                    onChange={(e) => setQuestions((qs) => qs.map((x, j) => (j === i ? e.target.value : x)))}
                    className="min-h-[2.6em] flex-1 resize-none rounded-[6px] border border-transparent bg-transparent px-1.5 py-1 text-[14px] leading-snug text-ink outline-none [field-sizing:content] focus:border-rule focus:bg-white"
                    aria-label={`Question ${i + 1}`}
                  />
                  <button
                    onClick={() => setQuestions((qs) => qs.filter((_, j) => j !== i))}
                    className="mt-1 rounded-[6px] px-1.5 py-0.5 text-[12px] text-ink-3 opacity-0 group-hover:opacity-100 hover:bg-slate focus:opacity-100"
                    aria-label={`Remove question ${i + 1}`}
                  >
                    Remove
                  </button>
                </li>
              ))}
              {questions.length === 0 && <li className="px-3 py-2 text-[13px] text-ink-3">No open questions. Every decision is confirmed or marked not applicable.</li>}
            </ol>
            <div className="border-t border-rule-2 px-5 py-2.5">
              <button onClick={() => setQuestions((qs) => [...qs, ""])} className="text-[13px] font-medium text-ink-2 hover:text-ink">
                Add a question
              </button>
            </div>
          </motion.section>

          <motion.section
            initial={{ opacity: 0, y: 14 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ type: "spring", stiffness: 200, damping: 26, delay: 0.12 }}
            className="paper overflow-hidden"
            aria-label="Client reply"
          >
            <div className="border-b border-rule-2 px-5 py-3">
              <h2 className="text-[13px] font-semibold text-ink">Got the client&apos;s answers?</h2>
              <p className="text-[12.5px] text-ink-2">Paste the reply. The review runs again on the request plus the reply, and the slots update.</p>
            </div>
            <textarea
              value={reply}
              onChange={(e) => setReply(e.target.value)}
              placeholder="Paste the client's reply here"
              className="paper-lined block h-[120px] w-full resize-y bg-transparent px-5 py-3 font-serif text-[16px] leading-[1.75em] text-ink outline-none placeholder:text-ink-3/80"
            />
            <div className="flex flex-wrap items-center gap-3 border-t border-rule-2 bg-desk/40 px-4 py-3">
              <button
                disabled={reply.trim().length < 3}
                onClick={() => onReply(reply)}
                className="inline-flex h-9 items-center rounded-[8px] bg-ink px-4 text-[13.5px] font-semibold text-white transition-[opacity,transform] active:scale-[0.98] disabled:opacity-40"
              >
                Update review with reply
              </button>
              {sampleReply && !hasReply && reply !== sampleReply && (
                <button onClick={() => setReply(sampleReply)} className="text-[12.5px] font-medium text-ink-2 underline decoration-rule underline-offset-4 hover:text-ink">
                  Use the sample reply
                </button>
              )}
              {hasReply && <span className="text-[12px] text-ink-3">A reply is already included.</span>}
            </div>
          </motion.section>

          <button onClick={onBack} className="self-start text-[13px] font-medium text-ink-2 hover:text-ink">
            Back to the review
          </button>
        </div>
      </div>
    </div>
  );
}
