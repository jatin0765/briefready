"use client";

import { motion, useMotionValue, useReducedMotion, useScroll, useSpring, useTransform } from "motion/react";
import { useRef, useState } from "react";
import { usePrefs } from "./prefs";

const spring = { type: "spring" as const, stiffness: 90, damping: 16 };

function Tick({ className = "" }: { className?: string }) {
  return (
    <svg width="11" height="11" viewBox="0 0 16 16" className={className} aria-hidden>
      <path d="M3.5 8.5l3 3 6-7" stroke="currentColor" strokeWidth="2.4" fill="none" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}

/**
 * The opening scene: a client's chat message becomes a marked-up sheet, the
 * 12-slot check runs, and a verified brief comes out. Three paper layers sit in
 * real 3D space, tilt with the cursor and spread apart as the page scrolls.
 */
export function HeroScene() {
  const { t } = usePrefs();
  const reduce = useReducedMotion();
  const ref = useRef<HTMLDivElement>(null);
  const [run, setRun] = useState(0);

  const mx = useMotionValue(0);
  const my = useMotionValue(0);
  const rx = useSpring(useTransform(my, [-0.5, 0.5], [9, -5]), { stiffness: 120, damping: 18 });
  const ry = useSpring(useTransform(mx, [-0.5, 0.5], [-12, 10]), { stiffness: 120, damping: 18 });

  const { scrollYProgress } = useScroll({ target: ref, offset: ["start 80px", "end start"] });
  const spread = useSpring(scrollYProgress, { stiffness: 80, damping: 20 });
  const backY = useTransform(spread, [0, 1], [0, -70]);
  const frontY = useTransform(spread, [0, 1], [0, 90]);
  const frontZ = useTransform(spread, [0, 1], [70, 150]);
  const tiltX = useTransform(spread, [0, 1], [0, 14]);

  const d = (s: number) => (reduce ? 0 : s);

  return (
    <div
      ref={ref}
      className="relative mx-auto h-[400px] w-full max-w-[560px] select-none sm:h-[470px]"
      style={{ perspective: 1300 }}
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
      <motion.div
        key={run}
        className="absolute inset-0 origin-center scale-[0.78] sm:scale-100"
        style={{ rotateX: rx, rotateY: ry, transformStyle: "preserve-3d" }}
        animate={reduce ? undefined : { y: [0, -7, 0] }}
        transition={{ duration: 7, repeat: Infinity, ease: "easeInOut" }}
      >
        <motion.div className="absolute inset-0" style={{ rotateX: tiltX, transformStyle: "preserve-3d" }}>
          {/* Back layer: the raw WhatsApp message */}
          <motion.div
            style={{ y: backY, z: -80 }}
            initial={{ opacity: 0, scale: 0.85, x: -30 }}
            animate={{ opacity: 1, scale: 1, x: 0 }}
            transition={{ ...spring, delay: d(0.1) }}
            className="absolute top-2 left-0 w-[64%] rounded-[16px] rounded-tl-[4px] bg-chat px-4 pt-3 pb-2 text-[13.5px] leading-snug text-ink-2 shadow-[0_14px_30px_-16px_rgb(var(--shadow-color)/0.5)]"
          >
            <div className="mb-1 text-[11.5px] font-semibold text-teal">Bakery owner</div>
            need a modern website quickly 🙏 menu, photos and online cake order. budget flexible, lets discuss
            <div className="mt-1 flex items-center justify-end gap-1 text-[10.5px] text-ink-3">
              10:42 pm
              <span className="flex text-teal">
                <Tick />
                <Tick className="-ml-1.5" />
              </span>
            </div>
          </motion.div>

          {/* Middle layer: the marked-up sheet */}
          <motion.div
            style={{ z: 0, transformStyle: "preserve-3d" }}
            initial={{ opacity: 0, y: 40, rotateZ: 3 }}
            animate={{ opacity: 1, y: 0, rotateZ: 1 }}
            transition={{ ...spring, delay: d(0.45) }}
            className="paper absolute top-[92px] left-[8%] w-[84%] px-5 pt-4 pb-5"
          >
            <div className="mb-2.5 flex items-center justify-between text-[11.5px] text-ink-3">
              <span>{t("clientRequest")}</span>
              <motion.span
                initial={{ opacity: 0, scale: 0.7 }}
                animate={{ opacity: 1, scale: 1 }}
                transition={{ type: "spring", stiffness: 400, damping: 20, delay: d(2.0) }}
                className="rounded-[5px] bg-rose-2 px-1.5 py-0.5 font-semibold text-rose"
              >
                {t("blocked")} · 4
              </motion.span>
            </div>
            <p className="font-serif text-[15.5px] leading-[1.85] text-ink">
              Need a <span className="mark mark-unclear mark-vague mark-sweep" style={{ animationDelay: `${d(0.95)}s` }}>modern</span> website{" "}
              <span className="mark mark-unclear mark-vague mark-sweep" style={{ animationDelay: `${d(1.08)}s` }}>quickly</span>.{" "}
              <span className="mark mark-confirmed mark-sweep" style={{ animationDelay: `${d(1.22)}s` }}>
                Menu, photos and online cake order
              </span>
              . Budget <span className="mark mark-unclear mark-vague mark-sweep" style={{ animationDelay: `${d(1.36)}s` }}>flexible</span>.
            </p>
            <div className="mt-3.5 grid grid-cols-5 gap-1.5" style={{ transformStyle: "preserve-3d" }}>
              {[
                ["Goal", "c"],
                ["Pages", "u"],
                ["Features", "u"],
                ["Budget", "u"],
                ["Deadline", "u"],
              ].map(([l, s], i) => (
                <motion.span
                  key={l}
                  initial={{ rotateY: -95, opacity: 0 }}
                  animate={{ rotateY: 0, opacity: 1 }}
                  transition={{ type: "spring", stiffness: 210, damping: 20, delay: d(1.5 + i * 0.08) }}
                  style={{ z: 18 }}
                  className={`flex h-10 flex-col justify-between rounded-[7px] border px-1.5 py-1 text-[10px] font-semibold ${
                    s === "c" ? "border-teal/30 bg-mint-2 text-ink" : "border-amber-ink/20 bg-amber-2 text-ink"
                  }`}
                >
                  <span className={`grid size-3 place-items-center rounded-full ${s === "c" ? "bg-mint text-teal" : "bg-amber text-amber-ink"}`}>
                    {s === "c" ? <Tick className="scale-75" /> : <span className="text-[8px] leading-none">?</span>}
                  </span>
                  {l}
                </motion.span>
              ))}
            </div>
          </motion.div>

          {/* Front layer: the verified brief */}
          <motion.div
            style={{ y: frontY, z: frontZ }}
            initial={{ opacity: 0, y: 60, x: 30 }}
            animate={{ opacity: 1, y: 0, x: 0 }}
            transition={{ ...spring, delay: d(2.15) }}
            className="paper absolute right-0 bottom-2 w-[62%] px-4 py-3.5"
          >
            <div className="flex items-center justify-between">
              <span className="font-serif text-[15px] font-semibold text-ink">{t("draftBrief")}</span>
              <span className="text-[10.5px] text-ink-3">17%</span>
            </div>
            <ul className="mt-2 space-y-1.5 text-[12px] text-ink-2">
              {["Online cake ordering", "Show menu and photos"].map((x, i) => (
                <motion.li
                  key={x}
                  initial={{ opacity: 0, x: -8 }}
                  animate={{ opacity: 1, x: 0 }}
                  transition={{ delay: d(2.45 + i * 0.12) }}
                  className="flex items-center gap-1.5"
                >
                  <span className="grid size-3.5 place-items-center rounded-[3px] bg-teal text-on-ink">
                    <Tick className="scale-75" />
                  </span>
                  {x}
                </motion.li>
              ))}
            </ul>
            <motion.div
              initial={{ opacity: 0, y: 6 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ delay: d(2.75) }}
              className="mt-2.5 rounded-[7px] bg-desk px-2.5 py-1.5 text-[11.5px] text-ink-2"
            >
              <span className="font-semibold text-ink">{t("ask")} </span>By what date must the website be live?
            </motion.div>
          </motion.div>

          {/* Thread linking the quote on the sheet to the brief line */}
          <svg className="pointer-events-none absolute inset-0 h-full w-full overflow-visible" style={{ transform: "translateZ(35px)" }} viewBox="0 0 560 470" preserveAspectRatio="none">
            <motion.path
              d="M 492 150 C 575 175, 575 285, 470 318"
              fill="none"
              stroke="var(--c-teal)"
              strokeWidth="1.6"
              strokeDasharray="4 4"
              initial={{ pathLength: 0, opacity: 0 }}
              animate={{ pathLength: 1, opacity: 0.8 }}
              transition={{ duration: 0.7, delay: d(2.5), ease: [0.22, 1, 0.36, 1] }}
            />
            <motion.circle cx="470" cy="318" r="3.5" fill="var(--c-teal)" initial={{ scale: 0 }} animate={{ scale: 1 }} transition={{ delay: d(3.1) }} />
          </svg>
        </motion.div>
      </motion.div>

      <button
        onClick={() => setRun((r) => r + 1)}
        className="no-print absolute right-0 -bottom-7 rounded-[6px] px-2 py-1 text-[12px] font-medium text-ink-3 transition-colors hover:bg-paper hover:text-ink"
        aria-hidden={false}
        aria-label={t("replay")}
      >
        ↻ {t("replay")}
      </button>
    </div>
  );
}
