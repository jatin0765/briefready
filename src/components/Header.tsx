"use client";

import { AnimatePresence, motion } from "motion/react";
import { useEffect, useRef, useState } from "react";
import { usePrefs, type Theme } from "./prefs";

export type Stage = "paste" | "loading" | "review" | "brief";

export function Wordmark() {
  return (
    <span className="inline-flex items-center gap-2">
      <svg width="24" height="24" viewBox="0 0 24 24" aria-hidden>
        <rect x="3" y="2.5" width="16" height="19" rx="3" style={{ fill: "var(--c-paper)", stroke: "var(--c-ink)" }} strokeWidth="1.6" />
        <rect x="6" y="7" width="9.5" height="2.8" rx="1" style={{ fill: "var(--mark-confirmed-strong)" }} />
        <rect x="6" y="11.6" width="6.5" height="2.8" rx="1" style={{ fill: "var(--mark-unclear-strong)" }} />
        <path d="M6.5 17.2h7" style={{ stroke: "var(--c-ink)" }} strokeWidth="1.4" strokeLinecap="round" />
      </svg>
      <span className="font-serif text-[20px] font-semibold tracking-[-0.01em] text-ink">BriefReady</span>
    </span>
  );
}

function Seg<T extends string | number>({ value, options, onChange, label }: { value: T; options: { v: T; l: string }[]; onChange: (v: T) => void; label: string }) {
  return (
    <div>
      <div className="mb-1.5 text-[12px] font-medium text-ink-3">{label}</div>
      <div className="grid rounded-[9px] bg-desk p-1" style={{ gridTemplateColumns: `repeat(${options.length}, minmax(0, 1fr))` }} role="radiogroup" aria-label={label}>
        {options.map((o) => (
          <button
            key={String(o.v)}
            role="radio"
            aria-checked={value === o.v}
            onClick={() => onChange(o.v)}
            className={`relative h-8 rounded-[7px] text-[13px] font-medium transition-colors ${value === o.v ? "text-ink" : "text-ink-3 hover:text-ink"}`}
          >
            {value === o.v && <motion.span layoutId={`seg-${label}`} className="absolute inset-0 rounded-[7px] bg-paper shadow-[0_1px_3px_rgb(var(--shadow-color)/0.15)]" transition={{ type: "spring", stiffness: 500, damping: 36 }} />}
            <span className="relative">{o.l}</span>
          </button>
        ))}
      </div>
    </div>
  );
}

function Settings() {
  const { t, theme, setTheme, lang, setLang, scale, setScale, resolvedTheme } = usePrefs();
  const [open, setOpen] = useState(false);
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (!open) return;
    const close = (e: MouseEvent) => {
      if (ref.current && !ref.current.contains(e.target as Node)) setOpen(false);
    };
    const esc = (e: KeyboardEvent) => e.key === "Escape" && setOpen(false);
    window.addEventListener("mousedown", close);
    window.addEventListener("keydown", esc);
    return () => {
      window.removeEventListener("mousedown", close);
      window.removeEventListener("keydown", esc);
    };
  }, [open]);

  return (
    <div ref={ref} className="relative flex items-center gap-1">
      <button
        onClick={() => setTheme(resolvedTheme === "dark" ? "light" : "dark")}
        className="grid size-9 place-items-center rounded-[9px] text-ink-2 transition-colors hover:bg-paper hover:text-ink"
        aria-label={resolvedTheme === "dark" ? t("light") : t("dark")}
        title={resolvedTheme === "dark" ? t("light") : t("dark")}
      >
        <AnimatePresence mode="wait" initial={false}>
          <motion.svg
            key={resolvedTheme}
            width="18"
            height="18"
            viewBox="0 0 24 24"
            initial={{ rotate: -60, opacity: 0, scale: 0.6 }}
            animate={{ rotate: 0, opacity: 1, scale: 1 }}
            exit={{ rotate: 60, opacity: 0, scale: 0.6 }}
            transition={{ duration: 0.22 }}
            fill="none"
            stroke="currentColor"
            strokeWidth="1.8"
            strokeLinecap="round"
          >
            {resolvedTheme === "dark" ? (
              <>
                <circle cx="12" cy="12" r="4.2" />
                <path d="M12 2.5v2.2M12 19.3v2.2M4.6 4.6l1.6 1.6M17.8 17.8l1.6 1.6M2.5 12h2.2M19.3 12h2.2M4.6 19.4l1.6-1.6M17.8 6.2l1.6-1.6" />
              </>
            ) : (
              <path d="M20 14.5A8 8 0 0 1 9.5 4a8 8 0 1 0 10.5 10.5z" />
            )}
          </motion.svg>
        </AnimatePresence>
      </button>
      <button
        onClick={() => setOpen((v) => !v)}
        className={`flex h-9 items-center gap-1.5 rounded-[9px] px-2.5 text-[13px] font-medium transition-colors ${open ? "bg-paper text-ink" : "text-ink-2 hover:bg-paper hover:text-ink"}`}
        aria-expanded={open}
        aria-label={`${lang === "hi" ? "हिं" : "EN"}, ${t("settings")}`}
      >
        <span className="text-[14px]">{lang === "hi" ? "हिं" : "EN"}</span>
        <svg width="14" height="14" viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.6" aria-hidden>
          <path d="M2.5 4.5h11M5 8h6M6.5 11.5h3" strokeLinecap="round" />
        </svg>
      </button>
      <AnimatePresence>
        {open && (
          <motion.div
            initial={{ opacity: 0, y: -6, scale: 0.97 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: -6, scale: 0.97 }}
            transition={{ duration: 0.16 }}
            className="paper absolute top-11 right-0 z-50 w-[270px] space-y-4 p-4"
            role="dialog"
            aria-label={t("settings")}
          >
            <Seg<Theme>
              label={t("theme")}
              value={theme}
              onChange={setTheme}
              options={[
                { v: "light", l: t("light") },
                { v: "dark", l: t("dark") },
                { v: "system", l: t("system") },
              ]}
            />
            <Seg
              label={t("language")}
              value={lang}
              onChange={setLang}
              options={[
                { v: "en", l: "English" },
                { v: "hi", l: "हिंदी" },
              ]}
            />
            <Seg
              label={t("textSize")}
              value={scale}
              onChange={setScale}
              options={[
                { v: 0.92, l: "A−" },
                { v: 1, l: "A" },
                { v: 1.1, l: "A+" },
                { v: 1.2, l: "A++" },
              ]}
            />
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}

export function Header({
  stage,
  hasAnalysis,
  onStage,
  onNew,
  onHelp,
}: {
  stage: Stage;
  hasAnalysis: boolean;
  onStage: (s: Stage) => void;
  onNew: () => void;
  onHelp: () => void;
}) {
  const { t } = usePrefs();
  const home = stage === "paste";
  const steps: { id: Stage; label: string }[] = [
    { id: "paste", label: t("stepPaste") },
    { id: "review", label: t("stepReview") },
    { id: "brief", label: t("stepBrief") },
  ];
  return (
    <header className="no-print sticky top-0 z-40 border-b border-rule/70 bg-desk/80 backdrop-blur-xl">
      <div className="mx-auto flex h-16 w-full max-w-[1240px] items-center gap-3 px-5 sm:px-8">
        <button onClick={() => onStage("paste")} aria-label="BriefReady home" className="shrink-0">
          <Wordmark />
        </button>

        {home ? (
          <nav aria-label="Sections" className="ml-6 hidden items-center gap-1 lg:flex">
            {[
              ["#how", t("navHow")],
              ["#trust", t("navTrust")],
              ["#results", t("navResults")],
              ["#faq", t("navFaq")],
            ].map(([h, l]) => (
              <a key={h} href={h} className="rounded-[8px] px-3 py-2 text-[14px] text-ink-2 transition-colors hover:bg-paper hover:text-ink">
                {l}
              </a>
            ))}
          </nav>
        ) : (
          <nav aria-label="Steps" className="ml-4 hidden items-center gap-1 md:flex">
            {steps.map((s, i) => {
              const reachable = s.id === "paste" || hasAnalysis;
              const current = stage === s.id || (stage === "loading" && s.id === "review");
              return (
                <span key={s.id} className="flex items-center gap-1">
                  {i > 0 && <span className="px-0.5 text-ink-3/50">/</span>}
                  <button
                    disabled={!reachable || stage === "loading"}
                    onClick={() => onStage(s.id)}
                    className={`relative rounded-[8px] px-2.5 py-1.5 text-[13.5px] transition-colors ${current ? "font-semibold text-ink" : "text-ink-2 hover:text-ink disabled:text-ink-3/50"}`}
                    aria-current={current ? "step" : undefined}
                  >
                    {current && <motion.span layoutId="step-pill" className="absolute inset-0 rounded-[8px] bg-paper ring-1 ring-rule" transition={{ type: "spring", stiffness: 500, damping: 38 }} />}
                    <span className="relative">{s.label}</span>
                  </button>
                </span>
              );
            })}
          </nav>
        )}

        <div className="ml-auto flex items-center gap-1.5">
          {stage === "review" && (
            <button onClick={onHelp} className="grid size-9 place-items-center rounded-[9px] text-ink-2 hover:bg-paper hover:text-ink" aria-label={t("help")} title={t("help")}>
              <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" aria-hidden>
                <circle cx="12" cy="12" r="9" />
                <path d="M9.6 9.3a2.5 2.5 0 1 1 3.6 2.3c-.7.3-1.2.9-1.2 1.7v.4M12 16.8v.1" />
              </svg>
            </button>
          )}
          <Settings />
          {home ? (
            <a href="#top" onClick={() => document.getElementById("request")?.focus()} className="ml-1 hidden h-9 items-center rounded-[9px] bg-ink px-4 text-[13.5px] font-semibold text-on-ink transition-[transform,background-color] hover:bg-ink/90 active:scale-[0.97] sm:inline-flex">
              {t("tryIt")}
            </a>
          ) : (
            hasAnalysis && (
              <button onClick={onNew} aria-label={t("newRequest")} className="ml-1 h-9 rounded-[9px] px-3 text-[13.5px] font-medium whitespace-nowrap text-ink-2 ring-1 ring-rule transition-colors hover:bg-paper hover:text-ink">
                <span className="sm:hidden">+</span>
                <span className="hidden sm:inline">{t("newRequest")}</span>
              </button>
            )
          )}
        </div>
      </div>
    </header>
  );
}
