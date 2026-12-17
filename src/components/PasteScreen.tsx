"use client";

import { motion } from "motion/react";
import { MAX_CHARS } from "@/lib/constants";
import { SAMPLES } from "@/lib/samples";
import { HeroScene } from "./HeroScene";
import { usePrefs } from "./prefs";
import { Wordmark } from "./Header";

const REPO_URL = process.env.NEXT_PUBLIC_REPO_URL || "https://github.com/jatin0765/briefready";
const PDF_URL = process.env.NEXT_PUBLIC_PDF_URL || "";

const rise = {
  initial: { opacity: 0, y: 16 },
  whileInView: { opacity: 1, y: 0 },
  viewport: { once: true, margin: "-60px" },
  transition: { duration: 0.55, ease: [0.22, 1, 0.36, 1] as const },
};

function SectionHead({ title, sub }: { title: string; sub?: string }) {
  return (
    <motion.div {...rise} className="max-w-[640px]">
      <h2 className="font-serif text-[30px] leading-[1.15] font-semibold tracking-[-0.01em] text-balance text-ink sm:text-[36px]">{title}</h2>
      {sub && <p className="mt-3 text-[16px] leading-relaxed text-ink-2">{sub}</p>}
    </motion.div>
  );
}

function MiniIllustration({ kind }: { kind: 1 | 2 | 3 }) {
  if (kind === 1)
    return (
      <div className="rounded-[12px] rounded-tl-[3px] bg-chat px-3 py-2 text-[12.5px] leading-snug text-ink-2">
        need a website for our cafe, 3 pages, budget around 30k 🙏
      </div>
    );
  if (kind === 2)
    return (
      <div className="space-y-1.5 text-[12.5px]">
        <div className="flex items-center gap-2">
          <span className="grid size-4 place-items-center rounded-full bg-mint text-[9px] text-teal">✓</span>
          <span className="text-ink">3 pages</span>
          <span className="truncate font-serif text-ink-3 italic">“3 pages”</span>
        </div>
        <div className="flex items-center gap-2">
          <span className="grid size-4 place-items-center rounded-full bg-rose-2 text-[9px] text-rose">✕</span>
          <span className="text-ink-3 line-through">Launch in March 2027</span>
          <span className="text-[11px] text-rose">not in the text</span>
        </div>
      </div>
    );
  return (
    <div className="space-y-1.5 text-[12.5px] text-ink-2">
      <div className="rounded-[7px] bg-desk px-2.5 py-1.5">1. By what date must the website be live?</div>
      <div className="flex items-center gap-1.5 text-[11.5px] font-semibold text-teal">
        <svg width="13" height="13" viewBox="0 0 24 24" fill="currentColor" aria-hidden>
          <path d="M12 2a10 10 0 0 0-8.6 15.1L2 22l5-1.3A10 10 0 1 0 12 2z" opacity=".9" />
        </svg>
        WhatsApp
      </div>
    </div>
  );
}

export function PasteScreen({
  text,
  setText,
  onRun,
  error,
}: {
  text: string;
  setText: (t: string) => void;
  onRun: (t: string) => void;
  error: string | null;
}) {
  const { t } = usePrefs();
  const over = text.length > MAX_CHARS;
  const canRun = text.trim().length >= 3;

  return (
    <div id="top">
      {/* Hero */}
      <section className="mx-auto grid w-full max-w-[1240px] items-center gap-x-12 gap-y-10 px-5 pt-8 pb-16 sm:px-8 lg:grid-cols-12 lg:pt-14 lg:pb-24">
        <div className="min-w-0 lg:col-span-6">
          <motion.div initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.45 }} className="mb-4 flex flex-wrap gap-2">
            {[t("badge1"), t("badge2"), t("badge3")].map((b) => (
              <span key={b} className="inline-flex items-center gap-1.5 rounded-full border border-rule bg-paper/70 px-3 py-1 text-[12.5px] text-ink-2">
                <span className="size-1.5 rounded-full bg-teal" />
                {b}
              </span>
            ))}
          </motion.div>
          <motion.h1
            initial={{ opacity: 0, y: 12 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.55, ease: [0.22, 1, 0.36, 1] }}
            className="max-w-[16ch] font-serif text-[36px] leading-[1.06] font-semibold tracking-[-0.015em] text-balance text-ink sm:text-[52px] [font-variation-settings:'opsz'_72]"
          >
            {t("heroTitle")}
          </motion.h1>
          <motion.p
            initial={{ opacity: 0, y: 12 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.55, delay: 0.06, ease: [0.22, 1, 0.36, 1] }}
            className="mt-4 max-w-[56ch] text-[16px] leading-relaxed text-ink-2 sm:text-[17px]"
          >
            <span className="sm:hidden">{t("heroSubShort")}</span>
            <span className="hidden sm:inline">{t("heroSub")}</span>
          </motion.p>

          <motion.div
            layoutId="request-paper"
            className="paper mt-7 overflow-hidden"
            initial={{ opacity: 0, y: 16 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ type: "spring", stiffness: 180, damping: 26, delay: 0.1 }}
          >
            <label htmlFor="request" className="flex items-center justify-between border-b border-rule-2 px-5 py-3 text-[13.5px] font-semibold text-ink">
              {t("clientRequest")}
              <span className={`text-[12px] font-normal tabular-nums ${over ? "text-rose" : "text-ink-3"}`}>
                {text.length.toLocaleString("en-IN")} / {MAX_CHARS.toLocaleString("en-IN")}
              </span>
            </label>
            <textarea
              id="request"
              value={text}
              onChange={(e) => setText(e.target.value)}
              onKeyDown={(e) => {
                if ((e.metaKey || e.ctrlKey) && e.key === "Enter" && canRun) onRun(text);
              }}
              placeholder={t("placeholder")}
              className="paper-lined block h-[132px] w-full resize-y px-5 py-3 font-serif text-[17px] leading-[1.8em] text-ink outline-none placeholder:text-ink-3/75 sm:h-[150px]"
              aria-describedby={over ? "too-long" : undefined}
            />
            {over && (
              <div id="too-long" role="status" className="flex flex-wrap items-center gap-x-3 gap-y-1.5 border-t border-amber-ink/15 bg-amber-2 px-5 py-2.5 text-[13px] text-ink">
                <span>
                  {t("tooLong").replace("{n}", MAX_CHARS.toLocaleString("en-IN")).replace("{over}", (text.length - MAX_CHARS).toLocaleString("en-IN"))}
                </span>
                <button onClick={() => setText(text.slice(0, MAX_CHARS))} className="font-semibold text-ink underline decoration-ink/30 underline-offset-4">
                  {t("trimIt")}
                </button>
              </div>
            )}
            <div className="border-t border-rule-2 bg-desk/50 px-4 py-3">
              <div className="flex flex-wrap items-center gap-x-2 gap-y-2">
                <span className="mr-1 text-[12.5px] text-ink-3">{t("tryLabel")}</span>
                {SAMPLES.map((s) => (
                  <button
                    key={s.id}
                    onClick={() => {
                      setText(s.text);
                      onRun(s.text);
                    }}
                    className="rounded-full border border-rule bg-paper px-3 py-1 text-[12.5px] font-medium text-ink-2 transition-[border-color,color,transform] hover:-translate-y-px hover:border-ink/30 hover:text-ink active:translate-y-0"
                    title={s.hint}
                  >
                    {s.label}
                  </button>
                ))}
              </div>
              <div className="mt-3 flex items-center gap-3">
                <button
                  disabled={!canRun}
                  onClick={() => onRun(text)}
                  className="inline-flex h-11 items-center gap-2 rounded-[10px] bg-ink px-6 text-[15px] font-semibold text-on-ink shadow-[0_8px_18px_-10px_rgb(var(--shadow-color)/0.7)] transition-[transform,background-color,opacity] duration-150 hover:bg-ink/90 active:scale-[0.98] disabled:cursor-not-allowed disabled:opacity-35"
                >
                  {t("review")}
                </button>
                <span className="hidden text-[12px] text-ink-3 sm:inline">Ctrl + Enter</span>
              </div>
              <p className="mt-2.5 text-[12.5px] text-ink-3">{t("noLogin")}</p>
            </div>
          </motion.div>

          {error && (
            <div role="alert" className="mt-3 rounded-[10px] border border-rose/25 bg-rose-2 px-4 py-2.5 text-[13.5px] text-rose">
              {error}
            </div>
          )}
        </div>

        <div className="min-w-0 lg:col-span-6">
          <HeroScene />
        </div>
      </section>

      {/* How it works */}
      <section id="how" className="scroll-mt-20 border-t border-rule/70 bg-desk-2/40">
        <div className="mx-auto w-full max-w-[1240px] px-5 py-20 sm:px-8 sm:py-24">
          <SectionHead title={t("howTitle")} sub={t("howSub")} />
          <ol className="mt-10 grid gap-5 md:grid-cols-3">
            {([1, 2, 3] as const).map((n, i) => (
              <motion.li key={n} {...rise} transition={{ ...rise.transition, delay: i * 0.08 }} className="paper lift flex flex-col p-6">
                <div className="flex items-center gap-3">
                  <span className="grid size-8 place-items-center rounded-full border border-ink/15 font-serif text-[15px] font-semibold text-ink">{n}</span>
                  <h3 className="text-[17px] font-semibold text-ink">{t(`how${n}t` as "how1t")}</h3>
                </div>
                <p className="mt-3 text-[14.5px] leading-relaxed text-ink-2">{t(`how${n}d` as "how1d")}</p>
                <div className="mt-auto pt-5">
                  <MiniIllustration kind={n} />
                </div>
              </motion.li>
            ))}
          </ol>
        </div>
      </section>

      {/* Trust */}
      <section id="trust" className="scroll-mt-20 border-t border-rule/70">
        <div className="mx-auto grid w-full max-w-[1240px] gap-10 px-5 py-20 sm:px-8 sm:py-24 lg:grid-cols-12">
          <div className="lg:col-span-4">
            <SectionHead title={t("trustTitle")} sub={t("trustSub")} />
          </div>
          <div className="grid gap-4 lg:col-span-8">
            {([1, 2, 3] as const).map((n, i) => (
              <motion.div key={n} {...rise} transition={{ ...rise.transition, delay: i * 0.08 }} className="paper flex gap-5 p-6">
                <span className="grid size-10 shrink-0 place-items-center rounded-[10px] bg-mint-2 text-teal">
                  {n === 1 && (
                    <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" aria-hidden>
                      <path d="M4 7h10M4 12h7M4 17h10M16 14l2.5 2.5L22 12" />
                    </svg>
                  )}
                  {n === 2 && (
                    <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" aria-hidden>
                      <path d="M7 7h4v5H6c0-2.5.4-4 1-5zM14 7h4v5h-5c0-2.5.4-4 1-5zM6 12v3M13 12v3" />
                    </svg>
                  )}
                  {n === 3 && (
                    <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" aria-hidden>
                      <path d="M3 12c2-3 3.5-3 5.5 0s3.5 3 5.5 0 3.5-3 5.5 0" />
                    </svg>
                  )}
                </span>
                <div>
                  <h3 className="text-[17px] font-semibold text-ink">{t(`trust${n}t` as "trust1t")}</h3>
                  <p className="mt-1.5 text-[14.5px] leading-relaxed text-ink-2">{t(`trust${n}d` as "trust1d")}</p>
                </div>
              </motion.div>
            ))}
          </div>
        </div>
      </section>

      {/* Results */}
      <section id="results" className="scroll-mt-20 border-t border-rule/70 bg-desk-2/40">
        <div className="mx-auto w-full max-w-[1240px] px-5 py-20 sm:px-8 sm:py-24">
          <SectionHead title={t("resultsTitle")} sub={t("resultsSub")} />
          <div className="mt-10 grid gap-5 md:grid-cols-3">
            {[
              ["26/26", t("r1"), t("r1plain")],
              ["1", t("r2"), t("r2plain")],
              ["0", t("r3"), t("r3plain")],
            ].map(([n, l, p], i) => (
              <motion.div key={l} {...rise} transition={{ ...rise.transition, delay: i * 0.08 }} className="paper p-6">
                <div className="font-serif text-[46px] leading-none font-semibold tracking-tight text-teal tabular-nums">{n}</div>
                <div className="mt-3 text-[15px] leading-snug font-medium text-ink">{l}</div>
                <div className="mt-2 text-[13.5px] text-ink-3">{p}</div>
              </motion.div>
            ))}
          </div>
          <div className="mt-6 flex flex-wrap items-center gap-x-6 gap-y-2">
            <a href="/evaluation" className="inline-flex h-10 items-center rounded-[10px] bg-ink px-4 text-[14px] font-semibold text-on-ink hover:bg-ink/90">
              {t("seeEval")}
            </a>
            <a href={`${REPO_URL}/blob/main/docs/EVALUATION.md`} target="_blank" rel="noreferrer" className="text-[14px] font-medium text-ink-2 underline decoration-rule underline-offset-4 hover:text-ink">
              {t("readNotes")}
            </a>
            <a href="/status" className="text-[14px] font-medium text-ink-2 underline decoration-rule underline-offset-4 hover:text-ink">
              {t("seeStatus")}
            </a>
          </div>
        </div>
      </section>

      {/* Who it's for */}
      <section className="border-t border-rule/70">
        <div className="mx-auto w-full max-w-[1240px] px-5 py-20 sm:px-8 sm:py-24">
          <SectionHead title={t("forTitle")} />
          <div className="mt-10 grid gap-5 md:grid-cols-3">
            {([1, 2, 3] as const).map((n, i) => (
              <motion.div key={n} {...rise} transition={{ ...rise.transition, delay: i * 0.08 }} className="border-l-2 border-teal/40 pl-5">
                <h3 className="text-[17px] font-semibold text-ink">{t(`for${n}t` as "for1t")}</h3>
                <p className="mt-1.5 text-[14.5px] leading-relaxed text-ink-2">{t(`for${n}d` as "for1d")}</p>
              </motion.div>
            ))}
          </div>
        </div>
      </section>

      {/* FAQ */}
      <section id="faq" className="scroll-mt-20 border-t border-rule/70 bg-desk-2/40">
        <div className="mx-auto grid w-full max-w-[1240px] gap-10 px-5 py-20 sm:px-8 sm:py-24 lg:grid-cols-12">
          <div className="lg:col-span-4">
            <SectionHead title={t("faqTitle")} />
          </div>
          <div className="space-y-3 lg:col-span-8">
            {([1, 2, 3, 4] as const).map((n) => (
              <details key={n} className="paper group p-0">
                <summary className="flex cursor-pointer items-center justify-between gap-4 px-6 py-4 text-[16px] font-semibold text-ink">
                  {t(`faq${n}q` as "faq1q")}
                  <span className="grid size-7 shrink-0 place-items-center rounded-full bg-desk text-ink-2 transition-transform duration-200 group-open:rotate-45">+</span>
                </summary>
                <p className="px-6 pb-5 text-[14.5px] leading-relaxed text-ink-2">{t(`faq${n}a` as "faq1a")}</p>
              </details>
            ))}
          </div>
        </div>
      </section>

      {/* Footer */}
      <footer className="border-t border-rule/70">
        <div className="mx-auto flex w-full max-w-[1240px] flex-col gap-6 px-5 py-10 sm:px-8 md:flex-row md:items-start md:justify-between">
          <div className="max-w-[420px]">
            <Wordmark />
            <p className="mt-3 text-[13.5px] leading-relaxed text-ink-3">{t("footerTeam")}</p>
            <p className="mt-1 text-[13.5px] leading-relaxed text-ink-3">{t("footerAi")}</p>
          </div>
          <div className="flex flex-wrap gap-x-6 gap-y-2 text-[14px]">
            <a className="text-ink-2 hover:text-ink" href={REPO_URL} target="_blank" rel="noreferrer">
              {t("sourceCode")}
            </a>
            {PDF_URL && (
              <a className="text-ink-2 hover:text-ink" href={PDF_URL} target="_blank" rel="noreferrer">
                {t("projectPdf")}
              </a>
            )}
            <a className="text-ink-2 hover:text-ink" href="#how">
              {t("navHow")}
            </a>
            <a className="text-ink-2 hover:text-ink" href="#faq">
              {t("navFaq")}
            </a>
          </div>
        </div>
      </footer>
    </div>
  );
}
