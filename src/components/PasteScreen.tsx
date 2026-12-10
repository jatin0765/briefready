"use client";

import { motion, useMotionValue, useReducedMotion, useSpring, useTransform } from "motion/react";
import { useRef } from "react";
import { MAX_CHARS } from "@/lib/constants";
import { SAMPLES } from "@/lib/samples";

function HeroSheet() {
  const reduce = useReducedMotion();
  const ref = useRef<HTMLDivElement>(null);
  const mx = useMotionValue(0);
  const my = useMotionValue(0);
  const rx = useSpring(useTransform(my, [-0.5, 0.5], [6, -6]), { stiffness: 150, damping: 18 });
  const ry = useSpring(useTransform(mx, [-0.5, 0.5], [-8, 8]), { stiffness: 150, damping: 18 });

  return (
    <div
      ref={ref}
      className="relative hidden select-none lg:block"
      style={{ perspective: 1100 }}
      onMouseMove={(e) => {
        if (reduce || !ref.current) return;
        const r = ref.current.getBoundingClientRect();
        mx.set((e.clientX - r.left) / r.width - 0.5);
        my.set((e.clientY - r.top) / r.height - 0.5);
      }}
      onMouseLeave={() => {
        mx.set(0);
        my.set(0);
      }}
      aria-hidden
    >
      {/* Messy message underneath */}
      <motion.div
        initial={{ opacity: 0, y: 30, rotate: -7 }}
        animate={{ opacity: 1, y: 0, rotate: -5 }}
        transition={{ type: "spring", stiffness: 90, damping: 16, delay: 0.1 }}
        className="relative z-0 ml-2 w-[72%] rounded-[14px] rounded-bl-[4px] bg-[#e2f5d8] px-4 py-3 text-[13.5px] leading-snug text-ink-2 shadow-[0_10px_24px_-14px_rgba(19,33,60,0.45)]"
      >
        need a modern website quickly 🙏 budget flexible, lets discuss
        <div className="mt-1 text-right text-[10.5px] text-ink-3">10:42 pm</div>
      </motion.div>

      {/* The marked-up sheet */}
      <motion.div
        style={{ rotateX: rx, rotateY: ry, transformStyle: "preserve-3d" }}
        initial={{ opacity: 0, y: 40, rotateZ: 2 }}
        animate={{ opacity: 1, y: 0, rotateZ: 1.2 }}
        transition={{ type: "spring", stiffness: 80, damping: 16, delay: 0.35 }}
        className="paper relative z-10 -mt-3 ml-10 w-[92%] px-6 pt-5 pb-6"
      >
        <div className="mb-3 flex items-center justify-between text-[11.5px] text-ink-3">
          <span>Client request</span>
          <span className="rounded-[5px] bg-rose-2 px-1.5 py-0.5 font-semibold text-rose">Blocked · 4 open</span>
        </div>
        <p className="font-serif text-[16px] leading-[1.85] text-ink">
          We need a <span className="mark mark-unclear mark-vague mark-sweep" style={{ animationDelay: "900ms" }}>modern</span> website{" "}
          <span className="mark mark-unclear mark-vague mark-sweep" style={{ animationDelay: "1050ms" }}>quickly</span>.{" "}
          <span className="mark mark-confirmed mark-sweep" style={{ animationDelay: "1200ms" }}>
            Customers should be able to order cakes online
          </span>
          , and it must be{" "}
          <span className="mark mark-confirmed mark-sweep" style={{ animationDelay: "1350ms" }}>
            mobile friendly
          </span>
          .
        </p>
        <div className="mt-4 flex gap-1.5" style={{ transform: "translateZ(30px)" }}>
          {["Goal", "Pages", "Features", "Budget", "Deadline"].map((l, i) => (
            <motion.span
              key={l}
              initial={{ rotateY: -90, opacity: 0 }}
              animate={{ rotateY: 0, opacity: 1 }}
              transition={{ type: "spring", stiffness: 200, damping: 20, delay: 1.5 + i * 0.08 }}
              className={`flex h-9 flex-1 items-end rounded-[6px] border px-1.5 pb-1 text-[10.5px] font-semibold ${
                i === 2 ? "border-teal/25 bg-mint-2 text-ink" : i === 0 || i === 1 ? "missing-dash border-dashed border-rose/35 bg-paper text-ink-2" : "border-amber-ink/20 bg-amber-2 text-ink"
              }`}
            >
              {l}
            </motion.span>
          ))}
        </div>
        <motion.div
          initial={{ opacity: 0, y: 8 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 2.0 }}
          className="mt-4 rounded-[8px] bg-desk/80 px-3 py-2 text-[12.5px] text-ink-2"
          style={{ transform: "translateZ(18px)" }}
        >
          <span className="font-medium text-ink">Ask: </span>By what date must the website be live?
        </motion.div>
      </motion.div>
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
  const over = text.length > MAX_CHARS;
  const canRun = text.trim().length >= 3;
  return (
    <div className="mx-auto grid w-full max-w-[1180px] gap-10 px-5 pt-7 pb-12 sm:px-8 lg:grid-cols-[minmax(0,1.05fr)_minmax(0,0.95fr)] lg:pt-10">
      <div className="min-w-0">
        <motion.h1
          initial={{ opacity: 0, y: 10 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.5, ease: [0.22, 1, 0.36, 1] }}
          className="max-w-[18ch] font-serif text-[31px] leading-[1.08] font-semibold tracking-[-0.01em] text-balance text-ink sm:text-[44px] [font-variation-settings:'opsz'_60]"
        >
          Know what the client actually asked for.
        </motion.h1>
        <motion.p
          initial={{ opacity: 0, y: 10 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.5, delay: 0.08, ease: [0.22, 1, 0.36, 1] }}
          className="mt-3 max-w-[56ch] text-[15.5px] leading-relaxed text-ink-2"
        >
          <span className="sm:hidden">Paste a website request. See what the client confirmed, what is unclear and what is missing, then copy the brief and the questions.</span>
          <span className="hidden sm:inline">
            Paste a website request. BriefReady separates what the client confirmed from what is unclear or missing, checks
            every requirement against their exact words, and drafts the brief and the questions to send back.
          </span>
        </motion.p>

        <motion.div
          layoutId="request-paper"
          className="paper mt-6 overflow-hidden"
          initial={{ opacity: 0, y: 14 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ type: "spring", stiffness: 200, damping: 26, delay: 0.12 }}
        >
          <label htmlFor="request" className="flex items-center justify-between border-b border-rule-2 px-5 py-2.5 text-[13px] font-semibold text-ink">
            Client request
            <span className={`text-[11.5px] font-normal tabular-nums ${over ? "text-rose" : "text-ink-3"}`}>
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
            placeholder="Paste the client's email, WhatsApp chat or call notes here. English and Hinglish both work."
            className="paper-lined block h-[118px] w-full resize-y bg-transparent px-5 py-3 font-serif text-[17px] leading-[1.75em] text-ink outline-none placeholder:text-ink-3/80 sm:h-[160px]"
          />
          <div className="flex flex-wrap items-center gap-3 border-t border-rule-2 bg-desk/40 px-4 py-3">
            <button
              disabled={!canRun}
              onClick={() => onRun(text)}
              className="inline-flex h-10 items-center gap-2 rounded-[8px] bg-ink px-5 text-[14.5px] font-semibold text-white shadow-[0_6px_16px_-8px_rgba(19,33,60,0.7)] transition-[transform,background-color,opacity] duration-150 hover:bg-[#1b2d50] active:scale-[0.98] disabled:cursor-not-allowed disabled:opacity-40"
            >
              Review request
            </button>
            <span className="hidden text-[12px] text-ink-3 sm:inline">Ctrl + Enter</span>
            {over && <span className="text-[12.5px] text-rose">Only the first {MAX_CHARS.toLocaleString("en-IN")} characters will be reviewed.</span>}
          </div>
        </motion.div>

        {error && (
          <div role="alert" className="mt-3 rounded-[8px] border border-rose/25 bg-rose-2 px-4 py-2.5 text-[13.5px] text-rose">
            {error}
          </div>
        )}

        <div className="mt-5">
          <div className="mb-2 text-[13px] font-medium text-ink-2">No request to hand? Try one of these:</div>
          <div className="grid min-w-0 gap-2 sm:grid-cols-2">
            {SAMPLES.map((s, i) => (
              <motion.button
                key={s.id}
                initial={{ opacity: 0, y: 8 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ delay: 0.2 + i * 0.05 }}
                whileTap={{ scale: 0.98 }}
                onClick={() => {
                  setText(s.text);
                  onRun(s.text);
                }}
                className="group min-w-0 rounded-[9px] border border-rule bg-paper px-3.5 py-2 text-left transition-[border-color,box-shadow,transform] duration-150 hover:-translate-y-0.5 hover:border-ink/30 hover:shadow-[0_8px_18px_-12px_rgba(19,33,60,0.45)]"
              >
                <div className="flex min-w-0 items-baseline gap-2">
                  <span className="shrink-0 text-[13.5px] font-semibold text-ink">{s.label}</span>
                  <span className="truncate text-[11.5px] text-ink-3">{s.hint}</span>
                </div>
                <div className="mt-0.5 truncate font-serif text-[13.5px] text-ink-2 italic">{s.text.replace(/^\[[^\]]+\]\s*/, "")}</div>
              </motion.button>
            ))}
          </div>
        </div>
      </div>

      <div className="min-w-0">
        <HeroSheet />
        <ol className="mt-2 grid gap-3 sm:grid-cols-3 lg:mt-14 lg:ml-10 lg:grid-cols-1">
          {[
            ["Paste the message", "Email, WhatsApp chat or call notes, in English or Hinglish."],
            ["Every requirement is checked", "The AI proposes. Code keeps an item only if its quote is in the client's own words."],
            ["Copy the brief and questions", "Confirmed items become the brief. Gaps become questions to send back."],
          ].map(([t, d], i) => (
            <li key={t} className="flex gap-3">
              <span className="mt-0.5 grid size-6 shrink-0 place-items-center rounded-full border border-ink/20 font-serif text-[13px] font-semibold text-ink">{i + 1}</span>
              <div>
                <div className="text-[14px] font-semibold text-ink">{t}</div>
                <div className="text-[13px] leading-snug text-ink-2">{d}</div>
              </div>
            </li>
          ))}
        </ol>
      </div>
    </div>
  );
}
