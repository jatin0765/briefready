"use client";

import { AnimatePresence, motion } from "motion/react";
import { useEffect, useMemo, useRef, useState } from "react";
import { briefToMarkdown, briefToText, type Brief } from "@/lib/brief";
import { clientMessage, scopeKinds, scopeNote } from "@/lib/message";
import type { Review } from "@/lib/types";
import { Readiness } from "./Indicators";
import { usePrefs } from "./prefs";
import { Chip, copyText, IconCheck, IconCopy, IconPen } from "./ui";

function CopyButton({ getText, label, primary = false, onDone }: { getText: () => string; label: string; primary?: boolean; onDone?: (ok: boolean) => void }) {
  const { t } = usePrefs();
  const [done, setDone] = useState<null | boolean>(null);
  return (
    <button
      onClick={async () => {
        const ok = await copyText(getText());
        setDone(ok);
        onDone?.(ok);
        setTimeout(() => setDone(null), 1800);
      }}
      className={`inline-flex h-10 items-center gap-2 rounded-[10px] px-4 text-[14px] font-semibold transition-[background-color,transform] duration-150 active:scale-[0.97] ${
        primary ? "bg-ink text-on-ink hover:bg-ink/90" : "bg-paper text-ink ring-1 ring-rule hover:bg-paper-warm"
      }`}
    >
      <AnimatePresence mode="wait" initial={false}>
        {done ? (
          <motion.span key="ok" initial={{ scale: 0.4, opacity: 0 }} animate={{ scale: 1, opacity: 1 }} exit={{ opacity: 0 }} className="inline-flex items-center gap-2">
            <IconCheck size={15} /> {t("copied")}
          </motion.span>
        ) : done === false ? (
          <motion.span key="fail" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}>
            {t("copyFailed")}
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

function download(name: string, body: string, type: string) {
  const url = URL.createObjectURL(new Blob([body], { type: `${type};charset=utf-8` }));
  const a = document.createElement("a");
  a.href = url;
  a.download = name;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

function DownloadMenu({ markdown, text, onDone }: { markdown: () => string; text: () => string; onDone: (name: string) => void }) {
  const { t } = usePrefs();
  const [open, setOpen] = useState(false);
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (!open) return;
    const close = (e: MouseEvent | KeyboardEvent) => {
      if (e instanceof KeyboardEvent ? e.key === "Escape" : !ref.current?.contains(e.target as Node)) setOpen(false);
    };
    document.addEventListener("mousedown", close);
    document.addEventListener("keydown", close);
    return () => {
      document.removeEventListener("mousedown", close);
      document.removeEventListener("keydown", close);
    };
  }, [open]);
  const stamp = new Date().toISOString().slice(0, 10);
  const pick = (kind: "md" | "txt") => {
    const name = `project-brief-${stamp}.${kind}`;
    download(name, kind === "md" ? markdown() : text(), kind === "md" ? "text/markdown" : "text/plain");
    setOpen(false);
    onDone(name);
  };
  return (
    <div ref={ref} className="relative">
      <button
        onClick={() => setOpen((v) => !v)}
        aria-haspopup="menu"
        aria-expanded={open}
        className="inline-flex h-10 items-center gap-1.5 rounded-[10px] px-3 text-[13.5px] font-medium text-ink-2 ring-1 ring-rule hover:bg-paper-warm"
      >
        <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
          <path d="M12 4v11m0 0-4-4m4 4 4-4M5 19h14" />
        </svg>
        {t("download")}
      </button>
      <AnimatePresence>
        {open && (
          <motion.div
            role="menu"
            initial={{ opacity: 0, y: -4, scale: 0.98 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: -4 }}
            transition={{ duration: 0.14 }}
            className="paper absolute right-0 z-30 mt-1.5 w-[230px] overflow-hidden p-1 shadow-xl"
          >
            {(
              [
                ["md", t("dlMd"), t("dlMdSub")],
                ["txt", t("dlTxt"), t("dlTxtSub")],
              ] as const
            ).map(([k, label, sub]) => (
              <button key={k} role="menuitem" onClick={() => pick(k)} className="block w-full rounded-[8px] px-3 py-2 text-left hover:bg-paper-warm">
                <span className="block text-[13.5px] font-semibold text-ink">{label}</span>
                <span className="block text-[12px] text-ink-3">{sub}</span>
              </button>
            ))}
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}

function SectionTitle({ n, children, tone = "ink" }: { n: number; children: React.ReactNode; tone?: "ink" | "teal" | "rose" | "amber" }) {
  const color = { ink: "text-ink", teal: "text-teal", rose: "text-rose", amber: "text-amber-ink" }[tone];
  return (
    <h4 className={`flex items-baseline gap-2.5 font-sans text-[14px] font-semibold ${color}`}>
      <span className="font-serif text-[15px] text-ink-3 tabular-nums">{n}.</span>
      {children}
    </h4>
  );
}

export function BriefScreen({
  brief,
  review,
  onBack,
  onReply,
  hasReply,
  sampleReply,
  toast,
}: {
  brief: Brief;
  review: Review;
  onBack: () => void;
  onReply: (reply: string) => void;
  hasReply: boolean;
  sampleReply?: string;
  toast: (m: string) => void;
}) {
  const { t, tx, qlang, setQLang, lang, slotLabel } = usePrefs();
  const source = qlang === "hinglish" ? brief.questionsHinglish : qlang === "hindi" ? (brief.questionsHindi ?? brief.questionsHinglish) : brief.questions;
  const [questions, setQuestions] = useState<string[]>(source);
  const [textMode, setTextMode] = useState(false);
  const [freeText, setFreeText] = useState("");
  const [reply, setReply] = useState("");

  useEffect(() => setQuestions(source), [source]);
  const generated = useMemo(() => briefToText(brief, questions.filter((q) => q.trim())), [brief, questions]);
  useEffect(() => setFreeText(generated), [generated]);

  const clean = questions.filter((q) => q.trim());
  // The message to the client is in the language of the questions, whatever language the interface uses.
  // Work the client asked for that is not part of this quote is named in it, so it is settled before the price.
  const kinds = useMemo(() => scopeKinds(brief.outOfScope ?? []), [brief.outOfScope]);
  const [tellScope, setTellScope] = useState(true);
  const waText = clientMessage(clean, qlang, tellScope ? kinds : []);
  const today = new Date().toLocaleDateString(lang === "hi" ? "hi-IN" : "en-IN", { day: "numeric", month: "long", year: "numeric" });

  let n = 0;
  return (
    <div className="mx-auto w-full max-w-[1240px] px-5 pt-7 pb-16 sm:px-8">
      <div className="no-print mb-6 flex flex-wrap items-end gap-4">
        <div className="mr-auto">
          <h1 className="font-serif text-[32px] leading-tight font-semibold text-ink">{t("briefTitle")}</h1>
          <p className="mt-1 text-[14.5px] text-ink-2">{t("briefSub")}</p>
        </div>
        <Readiness review={review} />
      </div>

      <div className="grid gap-6 lg:grid-cols-12">
        <motion.article
          initial={{ opacity: 0, y: 14 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ type: "spring", stiffness: 200, damping: 26 }}
          className="paper print-sheet overflow-hidden lg:col-span-7"
          aria-label={t("draftBrief")}
        >
          <div className="no-print flex flex-wrap items-center gap-2 border-b border-rule-2 px-5 py-3">
            <h2 className="mr-auto text-[14px] font-semibold text-ink">{t("draftBrief")}</h2>
            <button
              onClick={() => setTextMode((v) => !v)}
              className="inline-flex h-10 items-center gap-1.5 rounded-[10px] px-3 text-[13.5px] font-medium text-ink-2 ring-1 ring-rule hover:bg-paper-warm"
              aria-pressed={textMode}
            >
              <IconPen /> {textMode ? t("showFormatted") : t("editAsText")}
            </button>
            <button
              onClick={() => window.print()}
              className="hidden h-10 items-center gap-1.5 rounded-[10px] px-3 text-[13.5px] font-medium text-ink-2 ring-1 ring-rule hover:bg-paper-warm sm:inline-flex"
            >
              <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" aria-hidden>
                <path d="M7 9V3h10v6M7 18H5a2 2 0 0 1-2-2v-5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2v5a2 2 0 0 1-2 2h-2M7 14h10v7H7z" />
              </svg>
              {t("print")}
            </button>
            <DownloadMenu
              markdown={() => briefToMarkdown(brief, questions.filter((q) => q.trim()))}
              text={() => (textMode ? freeText : generated)}
              onDone={(name) => toast(`${t("downloaded")} ${name}`)}
            />
            <CopyButton getText={() => (textMode ? freeText : generated)} label={t("copyBrief")} primary onDone={(ok) => ok && toast(t("copied"))} />
          </div>

          {textMode ? (
            <textarea
              value={freeText}
              onChange={(e) => setFreeText(e.target.value)}
              className="block h-[66vh] w-full resize-none bg-paper-warm px-7 py-6 text-[14.5px] leading-relaxed text-ink outline-none"
              aria-label="Brief as editable text"
            />
          ) : (
            <div className="bg-paper-warm/60 px-6 py-8 font-serif text-ink sm:px-12 sm:py-12">
              <div className="flex items-start justify-between gap-4 border-b border-rule pb-5 font-sans">
                <div>
                  <div className="text-[12.5px] font-medium text-ink-3">{t("projectBrief")}</div>
                  <h3 className="mt-1.5 font-serif text-[28px] leading-[1.15] font-semibold [font-variation-settings:'opsz'_40]">
                    {brief.summary ?? <span className="text-ink-3 italic">{t("goalTbc")}</span>}
                  </h3>
                </div>
                <div className="shrink-0 text-right text-[12px] leading-relaxed text-ink-3">
                  {today}
                  <br />
                  BriefReady
                </div>
              </div>

              {brief.confirmed.length > 0 && (
                <section className="mt-7">
                  <SectionTitle n={++n} tone="teal">
                    {t("secConfirmed")}
                  </SectionTitle>
                  <dl className="mt-3 divide-y divide-rule-2">
                    {brief.confirmed.map((g) => (
                      <div key={g.slot} className="grid gap-1 py-3 sm:grid-cols-[160px_1fr]">
                        <dt className="font-sans text-[13px] text-ink-3">{slotLabel(g.slot)}</dt>
                        <dd className="space-y-2">
                          {g.lines.map((l) => (
                            <div key={l.id} className="text-[17px] leading-snug">
                              {l.text}
                              {l.edited && (
                                <span className="ml-2 align-middle">
                                  <Chip>{t("edited")}</Chip>
                                </span>
                              )}
                              {l.userConfirmed && (
                                <span className="ml-2 align-middle">
                                  <Chip tone="teal">{t("confirmedByYou")}</Chip>
                                </span>
                              )}
                              {l.quote && (
                                <div className="mt-0.5 font-sans text-[12.5px] text-ink-3">
                                  {t("clientSaid")} “{l.quote}”
                                </div>
                              )}
                            </div>
                          ))}
                        </dd>
                      </div>
                    ))}
                  </dl>
                </section>
              )}

              {brief.excluded.length > 0 && (
                <section className="mt-7">
                  <SectionTitle n={++n} tone="rose">
                    {t("secExcluded")}
                  </SectionTitle>
                  <ul className="mt-3 list-disc space-y-1 pl-6 text-[16.5px]">
                    {brief.excluded.map((l) => (
                      <li key={l.id}>{l.text}</li>
                    ))}
                  </ul>
                </section>
              )}

              {brief.outOfScope?.length > 0 && (
                <section className="mt-7">
                  <SectionTitle n={++n} tone="rose">
                    {t("secOutOfScope")}
                  </SectionTitle>
                  <ul className="mt-3 divide-y divide-rule-2 font-sans">
                    {brief.outOfScope.map((o) => (
                      <li key={o.quote + o.what} className="grid gap-1 py-2.5 sm:grid-cols-[160px_1fr]">
                        <span className="text-[13px] text-ink-3">{tx(o.what)}</span>
                        <span className="font-serif text-[15.5px] text-ink">“{o.quote}”</span>
                      </li>
                    ))}
                  </ul>
                </section>
              )}

              {brief.optional.length > 0 && (
                <section className="mt-7">
                  <SectionTitle n={++n}>{t("secOptional")}</SectionTitle>
                  <ul className="mt-3 list-disc space-y-1 pl-6 text-[16.5px]">
                    {brief.optional.map((l) => (
                      <li key={l.id}>{l.text}</li>
                    ))}
                  </ul>
                </section>
              )}

              {brief.unclear.length > 0 && (
                <section className="mt-7">
                  <SectionTitle n={++n} tone="amber">
                    {t("secUnclear")}
                  </SectionTitle>
                  <ul className="mt-3 divide-y divide-rule-2 font-sans">
                    {brief.unclear.map((x) => (
                      <li key={x.slot} className="grid gap-1 py-2.5 sm:grid-cols-[160px_1fr]">
                        <span className="text-[13px] text-ink-3">{slotLabel(x.slot)}</span>
                        <span className="text-[14px] text-ink">
                          {tx(x.reason)}
                          {x.quote && !x.reason.includes(x.quote) && (
                            <span className="mt-0.5 block text-[12.5px] text-ink-3">
                              {t("clientSaid")} “{x.quote}”
                            </span>
                          )}
                        </span>
                      </li>
                    ))}
                  </ul>
                </section>
              )}

              {brief.missing.length > 0 && (
                <section className="mt-7">
                  <SectionTitle n={++n} tone="amber">
                    {t("secMissing")}
                  </SectionTitle>
                  <ul className="mt-3 flex flex-wrap gap-2 font-sans">
                    {brief.missing.map((x) => (
                      <li key={x.slot} className="rounded-[8px] border border-dashed border-ink/25 px-3 py-1.5 text-[13.5px] text-ink">
                        {slotLabel(x.slot)}
                        <span className="ml-1.5 text-[12px] text-ink-3">· {t("briefNotMentioned")}</span>
                      </li>
                    ))}
                  </ul>
                </section>
              )}

              <section className="mt-7">
                <SectionTitle n={++n}>{t("secChecklist")}</SectionTitle>
                <ul className="mt-3 space-y-2 font-sans text-[14.5px]">
                  {brief.checklist.map((c, i) => (
                    <li key={i} className="flex items-start gap-3">
                      <span className={`mt-[2px] grid size-[18px] shrink-0 place-items-center rounded-[5px] border ${c.confirmed ? "border-teal bg-teal text-on-ink" : "border-dashed border-ink/35"}`}>
                        {c.confirmed && <IconCheck size={12} />}
                      </span>
                      <span className={c.confirmed ? "text-ink" : "text-ink-3"}>{c.text}</span>
                    </li>
                  ))}
                </ul>
              </section>

              {brief.request && (
                <section className="mt-7">
                  <SectionTitle n={++n}>{t("secOriginal")}</SectionTitle>
                  <blockquote className="mt-3 max-h-[260px] overflow-auto border-l-2 border-rule pl-4 text-[15px] leading-relaxed whitespace-pre-wrap text-ink-2 italic print:max-h-none print:overflow-visible">
                    {brief.request}
                  </blockquote>
                </section>
              )}

              {clean.length > 0 && (
                <section className="mt-7 hidden print:block">
                  <SectionTitle n={++n}>{t("secQuestions")}</SectionTitle>
                  <ol className="mt-3 list-decimal space-y-1 pl-6 font-sans text-[14px]">
                    {clean.map((q, i) => (
                      <li key={i}>{q}</li>
                    ))}
                  </ol>
                </section>
              )}

              <p className="mt-9 border-t border-rule pt-4 font-sans text-[12.5px] leading-relaxed text-ink-3">{brief.status}</p>
            </div>
          )}
        </motion.article>

        <div className="no-print flex min-w-0 flex-col gap-6 lg:col-span-5">
          <motion.section
            initial={{ opacity: 0, y: 14 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ type: "spring", stiffness: 200, damping: 26, delay: 0.06 }}
            className="paper overflow-hidden"
            aria-label={t("questionsToSend")}
          >
            <div className="flex flex-wrap items-center gap-2 border-b border-rule-2 px-5 py-3">
              <h2 className="mr-auto text-[14px] font-semibold text-ink">
                {t("questionsToSend")} <span className="font-normal text-ink-3">({clean.length})</span>
              </h2>
              <div className="flex items-center rounded-[9px] bg-desk p-0.5 text-[12.5px]" role="radiogroup" aria-label={t("qLang")}>
                {(["en", "hinglish", "hindi"] as const).map((q) => (
                  <button
                    key={q}
                    role="radio"
                    aria-checked={qlang === q}
                    onClick={() => setQLang(q)}
                    className={`rounded-[7px] px-2.5 py-1 font-medium transition-colors ${qlang === q ? "bg-paper text-ink shadow-sm" : "text-ink-3 hover:text-ink"}`}
                  >
                    {q === "en" ? t("english") : q === "hinglish" ? t("hinglish") : "हिंदी"}
                  </button>
                ))}
              </div>
            </div>
            <ol className="space-y-1 px-3 py-3">
              <AnimatePresence initial={false}>
                {questions.map((q, i) => (
                  <motion.li
                    key={`${qlang}-${i}`}
                    initial={{ opacity: 0, y: 6 }}
                    animate={{ opacity: 1, y: 0 }}
                    exit={{ opacity: 0, height: 0 }}
                    transition={{ delay: i * 0.03 }}
                    className="group flex items-start gap-2.5 rounded-[10px] px-2 py-1.5 hover:bg-paper-warm"
                  >
                    <span className="mt-[7px] w-5 shrink-0 text-right font-serif text-[15px] font-semibold text-ink-3 tabular-nums">{i + 1}</span>
                    <textarea
                      value={q}
                      rows={2}
                      onChange={(e) => setQuestions((qs) => qs.map((x, j) => (j === i ? e.target.value : x)))}
                      className="min-h-[2.6em] flex-1 resize-none rounded-[8px] border border-transparent bg-transparent px-2 py-1 text-[14.5px] leading-snug text-ink outline-none [field-sizing:content] focus:border-rule focus:bg-paper"
                      aria-label={`Question ${i + 1}`}
                    />
                    <button
                      onClick={() => setQuestions((qs) => qs.filter((_, j) => j !== i))}
                      className="mt-1 rounded-[7px] px-1.5 py-0.5 text-[12px] text-ink-3 opacity-0 group-hover:opacity-100 hover:bg-slate focus:opacity-100"
                      aria-label={`${t("remove")} ${i + 1}`}
                    >
                      {t("remove")}
                    </button>
                  </motion.li>
                ))}
              </AnimatePresence>
              {questions.length === 0 && <li className="px-3 py-2 text-[13.5px] text-ink-3">{t("noOpen")}</li>}
            </ol>
            {kinds.length > 0 && (
              <label className="mx-5 mb-3 flex cursor-pointer items-start gap-2.5 rounded-[10px] border border-rose/20 bg-rose-2/50 px-3.5 py-2.5 text-[13.5px] text-ink">
                <input type="checkbox" checked={tellScope} onChange={(e) => setTellScope(e.target.checked)} className="mt-[3px] size-4 shrink-0 accent-[var(--color-ink)]" />
                <span>
                  <span className="font-semibold">{t("scopeInMsg")}</span> <span className="text-ink-2">{scopeNote(kinds, qlang)}</span>
                </span>
              </label>
            )}
            <div className="flex flex-wrap items-center gap-2 border-t border-rule-2 bg-desk/40 px-4 py-3">
              <a
                href={`https://wa.me/?text=${encodeURIComponent(waText)}`}
                target="_blank"
                rel="noreferrer"
                className={`inline-flex h-10 items-center gap-2 rounded-[10px] bg-[#177a41] px-4 text-[14px] font-semibold text-white transition-[transform,opacity] hover:opacity-90 active:scale-[0.97] ${clean.length ? "" : "pointer-events-none opacity-40"}`}
              >
                <svg width="16" height="16" viewBox="0 0 24 24" fill="currentColor" aria-hidden>
                  <path d="M12 2a10 10 0 0 0-8.6 15.1L2 22l5-1.3A10 10 0 1 0 12 2zm5.3 14.1c-.2.6-1.3 1.2-1.8 1.2-.5.1-1 .2-3.3-.7-2.8-1.1-4.6-4-4.7-4.2-.1-.2-1.1-1.5-1.1-2.9s.7-2 1-2.3c.2-.3.5-.3.7-.3h.5c.2 0 .4 0 .6.5l.8 2c.1.2.1.4 0 .6l-.4.6-.3.4c-.1.1-.2.3-.1.5.6 1 1.3 1.7 2.2 2.3.4.2.8.4 1 .5.2.1.4.1.5-.1l.7-.9c.2-.2.4-.2.6-.1l1.9.9c.2.1.4.2.4.3.1.2.1.9-.2 1.7z" />
                </svg>
                {t("whatsapp")}
              </a>
              <CopyButton getText={() => waText} label={t("copyMessage")} onDone={(ok) => ok && toast(t("copied"))} />
              <button onClick={() => setQuestions((qs) => [...qs, ""])} className="ml-auto text-[13px] font-medium text-ink-2 hover:text-ink">
                + {t("addQuestion")}
              </button>
            </div>
          </motion.section>

          <motion.section
            initial={{ opacity: 0, y: 14 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ type: "spring", stiffness: 200, damping: 26, delay: 0.12 }}
            className="paper overflow-hidden"
            aria-label={t("gotReply")}
          >
            <div className="border-b border-rule-2 px-5 py-3.5">
              <h2 className="text-[14px] font-semibold text-ink">{t("gotReply")}</h2>
              <p className="mt-0.5 text-[13px] text-ink-2">{t("gotReplySub")}</p>
            </div>
            <textarea
              value={reply}
              onChange={(e) => setReply(e.target.value)}
              placeholder={t("replyPlaceholder")}
              className="paper-lined block h-[124px] w-full resize-y px-5 py-3 font-serif text-[16.5px] leading-[1.8em] text-ink outline-none placeholder:text-ink-3/75"
            />
            <div className="flex flex-wrap items-center gap-3 border-t border-rule-2 bg-desk/40 px-4 py-3">
              <button
                disabled={reply.trim().length < 3}
                onClick={() => onReply(reply)}
                className="inline-flex h-10 items-center rounded-[10px] bg-ink px-4 text-[14px] font-semibold text-on-ink transition-[opacity,transform] active:scale-[0.98] disabled:opacity-35"
              >
                {t("updateReview")}
              </button>
              {sampleReply && !hasReply && reply !== sampleReply && (
                <button onClick={() => setReply(sampleReply)} className="text-[13px] font-medium text-ink-2 underline decoration-rule underline-offset-4 hover:text-ink">
                  {t("useSampleReply")}
                </button>
              )}
              {hasReply && <span className="text-[12.5px] text-ink-3">{t("replyIncluded")}</span>}
            </div>
          </motion.section>

          <button onClick={onBack} className="self-start text-[14px] font-medium text-ink-2 hover:text-ink">
            ← {t("backToReview")}
          </button>
        </div>
      </div>
    </div>
  );
}
