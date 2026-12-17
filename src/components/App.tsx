"use client";

import { AnimatePresence, LayoutGroup, motion, MotionConfig } from "motion/react";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { composeBrief } from "@/lib/brief";
import { applyEdit, guessSlot } from "@/lib/manual";
import { SAMPLES } from "@/lib/samples";
import { computeReview } from "@/lib/status";
import { questionIn } from "@/lib/questions";
import { cleanPaste } from "@/lib/paste";
import { effectiveItems, historyNote, reconcile, REPLY_MARK, replyStartOf, type DecisionState, type Decisions, type HistoryEntry, type ReplyAnswer } from "@/lib/reconcile";
import { ReplyPanel } from "./ReplyPanel";
import { HistoryPanel } from "./HistoryPanel";
import { PROJECT_LABEL, PROJECT_TYPES } from "@/lib/projects";
import { SLOT_BY_ID } from "@/lib/slots";
import type { ProjectType } from "@/lib/types";

import type { Analysis, Item, Overrides, Progress, Review, SlotId } from "@/lib/types";
import { AddDialog, type AddDraft } from "./AddDialog";
import { BriefScreen } from "./BriefScreen";
import { Connector } from "./Connector";
import { Header, type Stage } from "./Header";
import { InfoBadge } from "./InfoBadge";
import { Coverage, Readiness } from "./Indicators";
import { Loading } from "./Loading";
import { PasteScreen } from "./PasteScreen";
import { PrefsProvider, usePrefs } from "./prefs";
import { RequestPane } from "./RequestPane";
import { RequirementsPane } from "./RequirementsPane";
import { Shortcuts } from "./Shortcuts";
import { SlotStrip } from "./SlotStrip";
import { Tour } from "./Tour";
import { Chip, IconBack, IconSpark, Toast, type ToastAction } from "./ui";

const PROJECT_HI: Record<ProjectType, string> = { website: "वेबसाइट", app: "मोबाइल ऐप", store: "ऑनलाइन स्टोर", landing: "लैंडिंग पेज" };

/**
 * The project type, shown as a small menu. The type is detected from the client's words; when the guess is wrong
 * the user picks the right one and the review runs again with that type's decisions.
 */
function ProjectPicker({ current, chosen, label, onChange }: { current: ProjectType[]; chosen: boolean; label: (p: ProjectType) => string; onChange: (ps: ProjectType[], name: string) => void }) {
  const { t } = usePrefs();
  const key = current.join("+");
  const options: ProjectType[][] = PROJECT_TYPES.map((p) => [p]);
  if (current.length > 1) options.unshift(current);
  const name = (ps: ProjectType[]) => ps.map(label).join(" + ");
  return (
    <label className="relative inline-flex items-center" title={t("typeHint")}>
      <span className="sr-only">{t("projectType")}</span>
      <select
        value={key}
        onChange={(e) => {
          const ps = e.target.value.split("+") as ProjectType[];
          if (e.target.value !== key) onChange(ps, name(ps));
        }}
        className="h-[26px] cursor-pointer appearance-none rounded-[7px] border border-rule bg-paper py-0 pr-7 pl-2.5 text-[12.5px] font-semibold text-ink hover:border-ink/30"
      >
        {options.map((ps) => (
          <option key={ps.join("+")} value={ps.join("+")}>
            {name(ps)}
            {chosen && ps.join("+") === key ? ` (${t("typeYours")})` : ""}
          </option>
        ))}
      </select>
      <svg aria-hidden width="10" height="10" viewBox="0 0 24 24" className="pointer-events-none absolute right-2.5 text-ink-3" fill="none" stroke="currentColor" strokeWidth="2.6"><path d="m6 9 6 6 6-6" /></svg>
    </label>
  );
}

const STORE_KEY = "briefready:v1";
const DRAFT_KEY = "briefready:draft";
const TOUR_KEY = "briefready:toured";

const wait = (ms: number) => new Promise((r) => setTimeout(r, ms));

/** A saved review from an older version, or a damaged one, is dropped instead of crashing the page. */
function validSaved(s: unknown): s is { text?: string; baseText?: string; reply?: string; analysis: Analysis; items: Item[]; overrides?: Overrides; removedKeys?: string[]; stage?: string } {
  if (!s || typeof s !== "object") return false;
  const o = s as Record<string, unknown>;
  const a = o.analysis as Record<string, unknown> | undefined;
  if (!a || typeof a.text !== "string" || !Array.isArray(a.items) || !Array.isArray(a.vague) || !Array.isArray(a.notices)) return false;
  if (!Array.isArray(o.items)) return false;
  return (o.items as unknown[]).every((i) => {
    const it = i as Record<string, unknown>;
    return typeof it?.id === "string" && typeof it.start === "number" && typeof it.end === "number" && typeof it.slot === "string" && Array.isArray(it.checks) && typeof it.values === "object";
  });
}

function QuestionsPreview({ review, onOpen }: { review: Review; onOpen: () => void }) {
  const { t, qlang } = usePrefs();
  const qs = review.questions;
  return (
    <section className="paper overflow-hidden" aria-label={t("questionsToSend")}>
      <header className="flex items-center justify-between border-b border-rule-2 px-6 py-3.5">
        <h2 className="text-[14px] font-semibold text-ink">
          {t("questionsToSend")} <span className="font-normal text-ink-3">({qs.length})</span>
        </h2>
        <span className="text-[12px] text-ink-3">{t("openQuestionsPreview")}</span>
      </header>
      <ol className="space-y-2.5 px-6 py-4">
        {qs.length === 0 && <li className="text-[13.5px] text-ink-3">{t("noOpen")}</li>}
        {qs.map((q, i) => (
          <motion.li key={q.id} layout initial={{ opacity: 0, x: -6 }} animate={{ opacity: 1, x: 0 }} transition={{ delay: 0.5 + i * 0.05 }} className="flex gap-3 text-[14px] leading-snug text-ink-2">
            <span className="w-4 shrink-0 text-right font-serif font-semibold text-ink-3 tabular-nums">{i + 1}</span>
            <span>{questionIn(q, qlang)}</span>
          </motion.li>
        ))}
      </ol>
      <div className="border-t border-rule-2 bg-desk/40 px-5 py-3">
        <button onClick={onOpen} className="text-[13.5px] font-semibold text-teal hover:underline">
          {t("seeBrief")}
        </button>
      </div>
    </section>
  );
}

function AppInner() {
  const { t, tx, scale, lang } = usePrefs();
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
  const [progress, setProgress] = useState<Progress[]>([]);
  const [restored, setRestored] = useState(false);
  const [showRejected, setShowRejected] = useState(false);
  const [tab, setTab] = useState<"request" | "requirements" | "questions">("request");
  const [tourOpen, setTourOpen] = useState(false);
  const [toastMsg, setToastMsg] = useState<string | null>(null);
  const [toastAction, setToastAction] = useState<ToastAction | null>(null);
  const [addDraft, setAddDraft] = useState<AddDraft | null>(null);
  const [removedKeys, setRemovedKeys] = useState<string[]>([]);
  const [decisions, setDecisions] = useState<Decisions>({});
  const [history, setHistory] = useState<HistoryEntry[]>([]);
  // After a reply is reviewed, the page moves to the panel that shows what it settled.
  const scrollToReply = useRef(false);
  const [offline, setOffline] = useState(false);
  const [shortcutsOpen, setShortcutsOpen] = useState(false);

  // "?" anywhere (outside text fields) shows the keyboard shortcuts.
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const el = e.target as HTMLElement;
      if (el && (el.tagName === "INPUT" || el.tagName === "TEXTAREA" || el.tagName === "SELECT" || el.isContentEditable)) return;
      if (e.key === "?") {
        e.preventDefault();
        setShortcutsOpen(true);
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);

  useEffect(() => {
    const update = () => setOffline(!navigator.onLine);
    update();
    const back = () => {
      update();
      toast(t("backOnline"));
    };
    window.addEventListener("offline", update);
    window.addEventListener("online", back);
    return () => {
      window.removeEventListener("offline", update);
      window.removeEventListener("online", back);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  const [changed, setChanged] = useState<Set<SlotId>>(new Set());
  const [diffCount, setDiffCount] = useState(0);
  const toastTimer = useRef<ReturnType<typeof setTimeout> | null>(null);

  const toast = useCallback((m: string, action?: ToastAction) => {
    setToastMsg(null);
    setToastAction(action ?? null);
    requestAnimationFrame(() => setToastMsg(m));
    if (toastTimer.current) clearTimeout(toastTimer.current);
    toastTimer.current = setTimeout(() => {
      setToastMsg(null);
      setToastAction(null);
    }, action ? 5000 : 2400);
  }, []);

  useEffect(() => {
    try {
      const raw = localStorage.getItem(STORE_KEY);
      if (raw) {
        const s = JSON.parse(raw);
        if (validSaved(s)) {
          setText(s.text ?? "");
          setBaseText(s.baseText ?? "");
          setReply(s.reply ?? "");
          setAnalysis(s.analysis);
          setItems(s.items);
          setOverrides(s.overrides ?? { na: {} });
          setRemovedKeys(Array.isArray(s.removedKeys) ? s.removedKeys : []);
          const sx = s as { decisions?: unknown; history?: unknown };
          if (sx.decisions && typeof sx.decisions === "object") setDecisions(sx.decisions as Decisions);
          if (Array.isArray(sx.history)) setHistory(sx.history as HistoryEntry[]);
          setStage(s.stage === "brief" ? "brief" : "review");
        }
      }
    } catch {
      /* storage unavailable or saved data unreadable: start fresh */
      try {
        localStorage.removeItem(STORE_KEY);
      } catch {
        /* ignore */
      }
    }
    try {
      const draft = localStorage.getItem(DRAFT_KEY);
      if (draft) setText((cur) => cur || draft);
    } catch {
      /* ignore */
    }
    setRestored(true);
  }, []);

  // The text being written is kept on its own, so a reload in the middle of a review does not lose it.
  useEffect(() => {
    if (!restored) return;
    try {
      if (text.trim()) localStorage.setItem(DRAFT_KEY, text);
      else localStorage.removeItem(DRAFT_KEY);
    } catch {
      /* storage blocked */
    }
  }, [restored, text]);

  useEffect(() => {
    if (!restored || stage === "loading") return;
    try {
      if (!analysis) localStorage.removeItem(STORE_KEY);
      else localStorage.setItem(STORE_KEY, JSON.stringify({ text, baseText, reply, analysis, items, overrides, stage, removedKeys, decisions, history }));
    } catch {
      /* storage full or blocked */
    }
  }, [restored, stage, text, baseText, reply, analysis, items, overrides, removedKeys, decisions, history]);

  // Reply answers wait for the user's decision before they reach the review.
  const rec = useMemo(() => (analysis ? reconcile(analysis.text, items, analysis.vague, overrides, analysis.projects) : null), [analysis, items, overrides]);
  const shown = useMemo(() => effectiveItems(items, rec, decisions), [items, rec, decisions]);
  const review = useMemo(() => (analysis ? computeReview(shown, analysis.vague, overrides, analysis.projects) : null), [analysis, shown, overrides]);
  const brief = useMemo(() => (analysis && review ? composeBrief(shown, analysis.vague, review, analysis.text, analysis.projects, analysis.outOfScope) : null), [analysis, shown, review]);

  // First review in this browser: show the three-step guide once.
  useEffect(() => {
    if (stage !== "review") return;
    try {
      if (!localStorage.getItem(TOUR_KEY)) {
        const timer = setTimeout(() => setTourOpen(true), 1800);
        return () => clearTimeout(timer);
      }
    } catch {
      /* ignore */
    }
  }, [stage]);

  const closeTour = useCallback(() => {
    setTourOpen(false);
    try {
      localStorage.setItem(TOUR_KEY, "1");
    } catch {
      /* ignore */
    }
  }, []);

  const run = useCallback(
    async (full: string, opts: { clientSpeaker?: string | null; keepEdits?: boolean; fromStage?: Stage; projects?: ProjectType[] } = {}) => {
      setError(null);
      setLoadingText(full);
      setProgress([]);
      const back = opts.fromStage ?? "paste";
      const before = review ? new Map(review.slots.map((s) => [s.id, s.status])) : null;
      setStage("loading");
      window.scrollTo({ top: 0, behavior: "smooth" });
      const t0 = Date.now();
      try {
        const res = await fetch("/api/analyze", {
          method: "POST",
          headers: { "Content-Type": "application/json", Accept: "application/x-ndjson" },
          body: JSON.stringify({ text: full, clientSpeaker: opts.clientSpeaker ?? null, projects: opts.projects ?? null }),
        });
        let a: Analysis | null = null;
        if (!res.ok || !(res.headers.get("content-type") ?? "").includes("ndjson") || !res.body) {
          const data = await res.json().catch(() => ({}));
          if (!res.ok) throw new Error(data.error || "The review failed. Please try again.");
          a = data as Analysis;
        } else {
          // Read the live steps line by line, then the result.
          const reader = res.body.getReader();
          const dec = new TextDecoder();
          let buf = "";
          for (;;) {
            const { value, done } = await reader.read();
            if (value) buf += dec.decode(value, { stream: true });
            let nl: number;
            while ((nl = buf.indexOf("\n")) >= 0) {
              const line = buf.slice(0, nl).trim();
              buf = buf.slice(nl + 1);
              if (!line) continue;
              const msg = JSON.parse(line);
              if (msg.type === "progress") setProgress((ps) => [...ps, { step: msg.step, state: msg.state, detail: msg.detail }]);
              else if (msg.type === "result") a = msg.analysis as Analysis;
              else if (msg.type === "error") throw new Error(msg.error);
            }
            if (done) break;
          }
          if (!a) throw new Error("The review was cut off. Please try again.");
        }
        const left = 1500 - (Date.now() - t0);
        if (left > 0) await wait(left);

        let next = a.items;
        let nextOverrides = overrides;
        if (opts.keepEdits) {
          const key = (i: Item) => `${i.slot}:${i.start}:${i.end}`;
          const prev = new Map(items.map((i) => [key(i), i]));
          const gone = new Set(removedKeys);
          next = a.items
            .filter((i) => !gone.has(key(i)))
            .map((i) => {
              const p = prev.get(key(i));
              return p && (p.edited || p.userConfirmed) ? { ...i, statement: p.statement, edited: p.edited, userConfirmed: p.userConfirmed, checks: p.checks } : i;
            });
          // Requirements the user added by hand stay, if their words are still at the same place.
          for (const u of items) if (u.source === "user" && a.text.slice(u.start, u.end) === u.quote) next.push(u);
          next.sort((x, y) => x.start - y.start);
        } else {
          nextOverrides = { na: {} };
          setOverrides(nextOverrides);
          setRemovedKeys([]);
        }

        if (opts.keepEdits && before && replyStartOf(full) === null) {
          const after = computeReview(next, a.vague, nextOverrides, a.projects);
          const ch = new Set<SlotId>(after.slots.filter((s) => s.status === "confirmed" && before.get(s.id) !== "confirmed").map((s) => s.id));
          setChanged(ch);
          setDiffCount(ch.size);
          setTimeout(() => setChanged(new Set()), 4000);
        } else {
          setChanged(new Set());
          setDiffCount(0);
        }

        setAnalysis(a);
        setItems(next);
        setSelected(null);
        setHovered(null);
        setEditing(null);
        setActiveSlot(null);
        setShowRejected(false);
        setTab("request");
        setRunKey((k) => k + 1);
        setStage("review");
      } catch (e) {
        setError(e instanceof Error && e.message !== "Failed to fetch" ? e.message : "Could not reach the server. Check your connection and try again.");
        setStage(back);
      }
    },
    [items, review, overrides, removedKeys],
  );

  const startNew = (raw: string) => {
    // HTML copied from an e-mail or a web page is turned into plain text first, so quotes are plain words.
    const { text: tx, changed: cleaned } = cleanPaste(raw);
    if (cleaned) {
      setText(tx);
      toast(t("htmlCleaned"));
    }
    setBaseText(tx);
    setReply("");
    setDecisions({});
    setHistory([]);
    void run(tx);
  };

  const addReply = (raw: string) => {
    const r = cleanPaste(raw).text;
    const base = baseText || text;
    setReply(r);
    setDecisions({});
    scrollToReply.current = true;
    setHistory((h) => [...h, { at: Date.now(), answerId: "", slot: "goal", action: "reply", note: t("rcNewReply") }]);
    const full = `${base}${REPLY_MARK}${r.trim()}`;
    setText(full);
    void run(full, { keepEdits: true, fromStage: "brief", clientSpeaker: analysis?.clientSpeaker, projects: analysis?.projectsChosen ? analysis.projects : undefined });
  };

  useEffect(() => {
    if (stage !== "review" || !rec || !scrollToReply.current) return;
    scrollToReply.current = false;
    const id = window.setTimeout(() => {
      const el = document.getElementById("reply-panel");
      if (!el) return;
      const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
      window.scrollTo({ top: el.getBoundingClientRect().top + window.scrollY - 90, behavior: reduce ? "auto" : "smooth" });
    }, 350);
    return () => window.clearTimeout(id);
  }, [stage, rec]);

  // The browser back button moves between the app's screens (brief → review → paste) instead of leaving the app.
  useEffect(() => {
    if (stage === "loading") return;
    const cur = (window.history.state as { stage?: string } | null)?.stage;
    if (cur === stage) return;
    if (!cur) window.history.replaceState({ ...window.history.state, stage }, "");
    else window.history.pushState({ stage }, "");
  }, [stage]);
  useEffect(() => {
    const onPop = (e: PopStateEvent) => {
      const st = (e.state as { stage?: Stage } | null)?.stage;
      if ((st === "review" || st === "brief") && analysis) setStage(st);
      else setStage("paste");
      window.scrollTo({ top: 0 });
    };
    window.addEventListener("popstate", onPop);
    return () => window.removeEventListener("popstate", onPop);
  }, [analysis]);

  // Every change the user makes is kept in the history, with its time (the edit-history timeline).
  const logChange = (action: HistoryEntry["action"], slot: SlotId, note: string) =>
    setHistory((h) => [...h, { at: Date.now(), answerId: "", slot, action, note }]);
  const short = (s: string) => (s.length > 60 ? `${s.slice(0, 57).trimEnd()}…` : s);
  const labelOf = (slot: SlotId) => SLOT_BY_ID[slot].label;

  const flash = (slots: SlotId[]) => {
    setChanged(new Set(slots));
    setTimeout(() => setChanged(new Set()), 4000);
  };

  // Accept, reject or undo one reply answer. Clicking the same choice twice does nothing.
  const decide = (id: string, st: DecisionState | null) => {
    const a = rec?.answers.find((x) => x.id === id);
    if (!a || (decisions[id] ?? null) === st) return;
    setDecisions((d) => {
      const n = { ...d };
      if (st) n[id] = st;
      else delete n[id];
      return n;
    });
    const action = st ?? "undone";
    setHistory((h) => [...h, { at: Date.now(), answerId: id, slot: a.slot, action, note: historyNote(a, action) }]);
    if (st === "accepted") flash([a.slot]);
  };

  const acceptAll = () => {
    if (!rec) return;
    const todo = rec.answers.filter((a) => a.kind !== "conflict" && !decisions[a.id]);
    if (!todo.length) return;
    setDecisions((d) => ({ ...d, ...Object.fromEntries(todo.map((a) => [a.id, "accepted" as const])) }));
    const now = Date.now();
    setHistory((h) => [...h, ...todo.map((a) => ({ at: now, answerId: a.id, slot: a.slot, action: "accepted" as const, note: historyNote(a, "accepted") }))]);
    flash(todo.map((a) => a.slot));
  };

  const showAnswer = (a: ReplyAnswer) => {
    setActiveSlot(a.slot);
    setTab("requirements");
    setSelected(review?.slots.find((s) => s.id === a.slot)?.items[0]?.id ?? null);
    document.getElementById("workspace")?.scrollIntoView({ behavior: "smooth", block: "start" });
  };

  const resetAll = () => {
    setText("");
    setBaseText("");
    setReply("");
    setDecisions({});
    setHistory([]);
    setAnalysis(null);
    setItems([]);
    setStage("paste");
    window.scrollTo({ top: 0 });
  };

  // Keyboard: J / K move between requirements, E edits the selected one.
  useEffect(() => {
    if (stage !== "review" || !review) return;
    const onKey = (e: KeyboardEvent) => {
      const el = e.target as HTMLElement;
      if (el && (el.tagName === "INPUT" || el.tagName === "TEXTAREA" || el.tagName === "SELECT" || el.isContentEditable)) return;
      if (e.metaKey || e.ctrlKey || e.altKey) return;
      if (addDraft || shortcutsOpen) return;
      if (e.key === "a") {
        e.preventDefault();
        setAddDraft({ quote: "", slot: activeSlot ?? "features" });
        return;
      }
      if (e.key === "b") {
        e.preventDefault();
        setStage("brief");
        window.scrollTo({ top: 0 });
        return;
      }
      const list = ["confirmed", "unclear", "missing"].flatMap((st) => review.slots.filter((s) => s.status === st).flatMap((s) => s.items.map((i) => i.id)));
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
  }, [stage, review, selected, addDraft, shortcutsOpen, activeSlot]);

  const sample = SAMPLES.find((s) => baseText.trim() === s.text.trim());
  const selectItem = (id: string | null) => {
    setSelected(id);
    setActiveSlot(id ? items.find((i) => i.id === id)?.slot ?? null : null);
  };

  return (
    <MotionConfig reducedMotion="user">
      <LayoutGroup>
        <div className="flex min-h-screen flex-col">
          <Header
            stage={stage}
            hasAnalysis={!!analysis}
            onStage={(s) => {
              setStage(s);
              window.scrollTo({ top: 0 });
            }}
            onNew={resetAll}
            onHelp={() => setTourOpen(true)}
          />

          <AnimatePresence>
            {offline && (
              <motion.div
                initial={{ height: 0, opacity: 0 }}
                animate={{ height: "auto", opacity: 1 }}
                exit={{ height: 0, opacity: 0 }}
                role="status"
                className="no-print overflow-hidden border-b border-amber-ink/15 bg-amber-2 text-center text-[13.5px] text-ink"
              >
                <div className="px-5 py-2">{t("offline")}</div>
              </motion.div>
            )}
          </AnimatePresence>
          <main className="flex-1" style={scale !== 1 ? { zoom: scale } : undefined}>
            <AnimatePresence mode="wait">
              {stage === "paste" && (
                <motion.div key="paste" exit={{ opacity: 0 }} transition={{ duration: 0.15 }}>
                  <PasteScreen text={text} setText={setText} onRun={startNew} error={error} />
                </motion.div>
              )}
              {stage === "loading" && (
                <motion.div key="loading" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} transition={{ duration: 0.15 }}>
                  <Loading text={loadingText} progress={progress} />
                </motion.div>
              )}
              {stage === "review" && analysis && review && (
                <motion.div key="review" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} transition={{ duration: 0.2 }}>
                  <div className="mx-auto w-full max-w-[1240px] px-5 pt-6 pb-32 sm:px-8">
                    {/* Summary bar */}
                    <div className="paper flex flex-wrap items-center gap-x-8 gap-y-4 px-6 py-5 lg:flex-nowrap">
                      <div className="mr-auto min-w-0 lg:flex-1">
                        <div className="flex flex-wrap items-center gap-2">
                          <h1 className="font-serif text-[30px] leading-tight font-semibold text-ink">{t("reviewTitle")}</h1>
                          {analysis.mode === "model" ? (
                            <Chip tone="teal" title={`Model: ${analysis.model}`}>
                              <IconSpark size={11} /> {t("modeModel")}
                            </Chip>
                          ) : (
                            <Chip tone="slate">{t("modeRules")}</Chip>
                          )}
                          <ProjectPicker
                            current={analysis.projects ?? ["website"]}
                            chosen={Boolean(analysis.projectsChosen)}
                            label={(p) => (lang === "hi" ? PROJECT_HI[p] : PROJECT_LABEL[p])}
                            onChange={(ps, name) => {
                              logChange("type", "goal", `${t("typeSetTo")} ${name}`);
                              void run(text, { keepEdits: true, fromStage: "review", clientSpeaker: analysis.clientSpeaker, projects: ps });
                            }}
                          />
                          {reply && <Chip tone="ink">{t("includesReply")}</Chip>}
                          <AnimatePresence>
                            {diffCount > 0 && (
                              <motion.span initial={{ opacity: 0, scale: 0.8 }} animate={{ opacity: 1, scale: 1 }} exit={{ opacity: 0 }} transition={{ type: "spring", stiffness: 400, damping: 22, delay: 0.6 }}>
                                <Chip tone="teal">
                                  +{diffCount} {diffCount === 1 ? t("replyDiffA") : t("replyDiffB")}
                                </Chip>
                              </motion.span>
                            )}
                          </AnimatePresence>
                        </div>
                        <p className="mt-1 text-[14px] text-ink-2">{t("reviewHint")}</p>
                      </div>
                      <Coverage review={review} />
                      <Readiness review={review} />
                    </div>

                    <div className="mt-6">
                      <SlotStrip
                        review={review}
                        active={activeSlot}
                        changed={changed}
                        onPick={(id) => {
                          setActiveSlot(id);
                          setTab("requirements");
                          setSelected(review.slots.find((s) => s.id === id)?.items[0]?.id ?? null);
                        }}
                      />
                    </div>

                    {analysis.outOfScope && analysis.outOfScope.length > 0 && (
                      <section className="paper mt-5 px-5 py-4" aria-label={t("oosTitle")}>
                        <h2 className="text-[14.5px] font-semibold text-ink">{t("oosTitle")}</h2>
                        <p className="mt-0.5 max-w-[75ch] text-[13px] text-ink-2">{t("oosSub")}</p>
                        <ul className="mt-2.5 space-y-2">
                          {/* One row per sentence: "design a logo and manage our Instagram" shows both kinds of work once. */}
                          {[...new Set(analysis.outOfScope.map((o) => o.start))].map((start) => {
                            const group = analysis.outOfScope!.filter((o) => o.start === start);
                            return (
                              <li key={start} className="flex flex-wrap items-baseline gap-x-2 gap-y-1">
                                {group.map((o) => (
                                  <Chip key={o.what} tone="rose">
                                    {tx(o.what)}
                                  </Chip>
                                ))}
                                <span className="ml-1 font-serif text-[15px] text-ink">“{group[0].text}”</span>
                              </li>
                            );
                          })}
                        </ul>
                      </section>
                    )}

                    {rec && <ReplyPanel rec={rec} decisions={decisions} history={history} onDecide={decide} onAcceptAll={acceptAll} onShow={showAnswer} />}

                    {(analysis.notices.length > 0 || analysis.rejected.length > 0 || analysis.insufficient) && (
                      <div className="mt-5 space-y-2">
                        {analysis.notices.map((n) => (
                          <div key={n} className="rounded-[10px] border border-rule bg-paper px-4 py-2.5 text-[13.5px] text-ink-2">
                            {tx(n)}
                          </div>
                        ))}
                        {analysis.insufficient && (
                          <div className="rounded-[10px] border border-amber-ink/20 bg-amber-2 px-4 py-3 text-[14px] text-ink">
                            <div className="font-semibold">{t("notEnough")}</div>
                            <p className="mt-0.5 text-ink-2">{t("notEnoughAsk")}</p>
                          </div>
                        )}
                        {analysis.rejected.length > 0 && (
                          <div className="rounded-[10px] border border-rule bg-paper px-4 py-2.5 text-[13.5px] text-ink-2">
                            <button onClick={() => setShowRejected((v) => !v)} className="font-medium text-ink underline decoration-rule underline-offset-4">
                              {analysis.rejected.length} {analysis.rejected.length === 1 ? t("removedA") : t("removedB")}
                            </button>{" "}
                            {t("removedWhy")}
                            {showRejected && (
                              <ul className="mt-2 space-y-1">
                                {analysis.rejected.map((r, i) => (
                                  <li key={i} className="text-[13px]">
                                    <span className="text-ink line-through decoration-rose/60">{r.statement}</span>{" "}
                                    <span className="text-ink-3">
                                      “{r.quote}”, {tx(r.reason)}
                                    </span>
                                  </li>
                                ))}
                              </ul>
                            )}
                          </div>
                        )}
                      </div>
                    )}

                    {/* Mobile tabs */}
                    <div className="sticky top-16 z-20 -mx-5 mt-5 border-b border-rule/70 bg-desk/90 px-5 py-2 backdrop-blur-md lg:hidden">
                      <div className="grid grid-cols-3 rounded-[10px] bg-desk-2 p-1" role="tablist">
                        {(["request", "requirements", "questions"] as const).map((k) => (
                          <button
                            key={k}
                            role="tab"
                            aria-selected={tab === k}
                            onClick={() => setTab(k)}
                            className={`relative h-9 rounded-[8px] text-[13.5px] font-medium ${tab === k ? "text-ink" : "text-ink-3"}`}
                          >
                            {tab === k && <motion.span layoutId="tab-pill" className="absolute inset-0 rounded-[8px] bg-paper shadow-sm" transition={{ type: "spring", stiffness: 500, damping: 38 }} />}
                            <span className="relative">
                              {k === "request" ? t("tabRequest") : k === "requirements" ? t("tabRequirements") : `${t("tabQuestions")} (${review.questions.length})`}
                            </span>
                          </button>
                        ))}
                      </div>
                    </div>

                    <div id="workspace" className="mt-5 grid scroll-mt-20 gap-6 lg:mt-6 lg:grid-cols-12 lg:items-start">
                      <div className={`flex min-w-0 flex-col gap-6 lg:sticky lg:top-[84px] lg:col-span-6 ${tab === "requirements" ? "hidden lg:flex" : ""}`}>
                        <div className={tab === "questions" ? "hidden lg:block" : ""}>
                          <RequestPane
                            analysis={analysis}
                            items={shown}
                            selected={selected}
                            hovered={hovered}
                            onSelect={(id) => {
                              selectItem(id);
                              if (id && window.innerWidth < 1024) setTab("requirements");
                            }}
                            onSelectSlot={(slot) => {
                              setActiveSlot(slot);
                              setSelected(null);
                              if (window.innerWidth < 1024) setTab("requirements");
                            }}
                            onHover={setHovered}
                            runKey={runKey}
                            onChangeClient={(name) => void run(text, { clientSpeaker: name, fromStage: "review", projects: analysis.projectsChosen ? analysis.projects : undefined })}
                            onAddQuote={(quote) => setAddDraft({ quote, slot: guessSlot(quote, activeSlot ?? "features") })}
                          />
                        </div>
                        <div className={tab === "request" ? "hidden lg:block" : ""}>
                          <QuestionsPreview review={review} onOpen={() => setStage("brief")} />
                        </div>
                      </div>
                      <div className={`min-w-0 lg:col-span-6 ${tab === "requirements" ? "" : "hidden lg:block"}`}>
                        <RequirementsPane
                          review={review}
                          mode={analysis.mode}
                          vague={analysis.vague}
                          selected={selected}
                          editing={editing}
                          activeSlot={activeSlot}
                          onSelect={selectItem}
                          onHover={setHovered}
                          onEdit={setEditing}
                          onSave={(id, tx) => {
                            const it = items.find((i) => i.id === id);
                            if (it && it.statement !== tx) logChange("edited", it.slot, `${labelOf(it.slot)}: wording changed to “${short(tx)}”`);
                            setItems((its) => its.map((i) => (i.id === id ? applyEdit(i, tx) : i)));
                            setEditing(null);
                            toast(t("edited"));
                          }}
                          onRemove={(id) => {
                            const idx = items.findIndex((i) => i.id === id);
                            if (idx < 0) return;
                            const gone = items[idx];
                            const k = `${gone.slot}:${gone.start}:${gone.end}`;
                            setItems((its) => its.filter((i) => i.id !== id));
                            setRemovedKeys((r) => [...r, k]);
                            logChange("removed", gone.slot, `${labelOf(gone.slot)}: requirement removed (“${short(gone.quote)}”)`);
                            if (selected === id) setSelected(null);
                            toast(t("removedItem"), {
                              label: t("undo"),
                              onClick: () => {
                                setItems((its) => (its.some((i) => i.id === id) ? its : [...its.slice(0, idx), gone, ...its.slice(idx)]));
                                setRemovedKeys((r) => r.filter((x) => x !== k));
                                logChange("restored", gone.slot, `${labelOf(gone.slot)}: removed requirement restored`);
                                setToastMsg(null);
                                setToastAction(null);
                              },
                            });
                          }}
                          onAdd={(slot) => setAddDraft({ quote: "", slot: slot ?? activeSlot ?? "features" })}
                          onShortcuts={() => setShortcutsOpen(true)}
                          onConfirm={(id) => {
                            const it = items.find((i) => i.id === id);
                            if (it && !it.userConfirmed) logChange("confirmed", it.slot, `${labelOf(it.slot)}: confirmed by you (“${short(it.quote)}”)`);
                            setItems((its) => its.map((i) => (i.id === id ? { ...i, userConfirmed: true } : i)));
                            toast(t("confirmedByYou"));
                          }}
                          onSetNa={(slot, reason) => {
                            logChange("na", slot, `${labelOf(slot)}: marked not needed (“${short(reason)}”)`);
                            setOverrides((o) => ({ na: { ...o.na, [slot]: reason } }));
                          }}
                          onClearNa={(slot) => {
                            logChange("na-cleared", slot, `${labelOf(slot)}: “not needed” taken back`);
                            setOverrides((o) => {
                              const na = { ...o.na };
                              delete na[slot];
                              return { na };
                            });
                          }}
                        />
                      </div>
                    </div>

                    <HistoryPanel history={history} />
                  </div>

                  <Connector id={selected} />

                  <div className="no-print fixed inset-x-0 bottom-0 z-30 border-t border-rule/80 bg-desk/90 backdrop-blur-xl">
                    <div className="mx-auto flex h-[68px] w-full max-w-[1240px] items-center gap-3 px-5 sm:px-8">
                      <button
                        onClick={() => {
                          setText(baseText || text);
                          setStage("paste");
                        }}
                        className="inline-flex h-10 shrink-0 items-center gap-1.5 rounded-[10px] px-2 text-[14px] font-medium whitespace-nowrap text-ink-2 hover:bg-paper hover:text-ink sm:px-3"
                      >
                        <IconBack /> {t("editRequest")}
                      </button>
                      <span className="ml-auto hidden text-[13.5px] text-ink-2 sm:inline">
                        {review.questions.length} {review.questions.length === 1 ? t("questionForClient") : t("questionsForClient")}
                      </span>
                      <button
                        data-tour="next"
                        onClick={() => {
                          setStage("brief");
                          window.scrollTo({ top: 0 });
                        }}
                        className="ml-auto inline-flex h-11 items-center rounded-[10px] bg-ink px-4 text-[14.5px] font-semibold whitespace-nowrap text-on-ink sm:px-5 shadow-[0_8px_18px_-10px_rgb(var(--shadow-color)/0.7)] transition-[transform,background-color] hover:bg-ink/90 active:scale-[0.98] sm:ml-0"
                      >
                        {t("seeBrief")}
                      </button>
                    </div>
                  </div>
                  <Tour open={tourOpen} onClose={closeTour} />
                </motion.div>
              )}
              {stage === "brief" && analysis && review && brief && (
                <motion.div key="brief" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} transition={{ duration: 0.2 }}>
                  <BriefScreen brief={brief} review={review} onBack={() => setStage("review")} onReply={addReply} hasReply={!!reply} sampleReply={sample?.reply} toast={toast} />
                </motion.div>
              )}
            </AnimatePresence>
          </main>
          <Toast message={toastMsg} action={toastAction} />
          <Shortcuts open={shortcutsOpen} onClose={() => setShortcutsOpen(false)} />
          {analysis && (
            <AddDialog
              draft={addDraft}
              text={analysis.text}
              clientSpeaker={analysis.clientSpeaker}
              vague={analysis.vague}
              projects={analysis.projects}
              onClose={() => setAddDraft(null)}
              onAdd={(item) => {
                setItems((its) => [...its, item].sort((x, y) => x.start - y.start));
                logChange("added", item.slot, `${labelOf(item.slot)}: added from the client's words (“${short(item.quote)}”)`);
                setAddDraft(null);
                setSelected(item.id);
                setActiveSlot(item.slot);
                toast(t("added"));
              }}
            />
          )}
          {/* On a phone the badge would cover text; the home page footer carries the same team and AI-use note. */}
          <InfoBadge raised={stage === "review"} quietOnPhone />
        </div>
      </LayoutGroup>
    </MotionConfig>
  );
}

export function App() {
  return (
    <PrefsProvider>
      <AppInner />
    </PrefsProvider>
  );
}
