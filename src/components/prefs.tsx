"use client";

import { toHindi } from "@/lib/hi-text";
import { createContext, useCallback, useContext, useEffect, useMemo, useState } from "react";
import { SLOT_BY_ID } from "@/lib/slots";
import { SLOT_LABEL_HI, STATUS_LABEL, STRINGS, type Lang, type StringKey } from "@/lib/strings";
import type { SlotId, SlotStatus } from "@/lib/types";
import { PREFS_KEY as KEY } from "@/lib/theme-script";

export type Theme = "light" | "dark" | "system";
export type QLang = "en" | "hinglish" | "hindi";

interface Prefs {
  theme: Theme;
  lang: Lang;
  scale: number;
  qlang: QLang;
}

interface PrefsCtx extends Prefs {
  setTheme: (t: Theme) => void;
  setLang: (l: Lang) => void;
  setScale: (s: number) => void;
  setQLang: (q: QLang) => void;
  t: (k: StringKey) => string;
  slotLabel: (id: SlotId) => string;
  slotShort: (id: SlotId) => string;
  slotNeeds: (id: SlotId) => string;
  statusLabel: (s: SlotStatus) => string;
  /** An engine message ("Why?" lines, reasons, progress, notices) in the interface language. */
  tx: (s: string) => string;
  resolvedTheme: "light" | "dark";
}

const DEFAULTS: Prefs = { theme: "light", lang: "en", scale: 1, qlang: "en" };

const Ctx = createContext<PrefsCtx | null>(null);

export function PrefsProvider({ children }: { children: React.ReactNode }) {
  const [prefs, setPrefs] = useState<Prefs>(DEFAULTS);
  const [systemDark, setSystemDark] = useState(false);

  useEffect(() => {
    try {
      const raw = localStorage.getItem(KEY);
      if (raw) setPrefs({ ...DEFAULTS, ...JSON.parse(raw) });
    } catch {
      /* storage blocked */
    }
    const mq = matchMedia("(prefers-color-scheme: dark)");
    setSystemDark(mq.matches);
    const on = (e: MediaQueryListEvent) => setSystemDark(e.matches);
    mq.addEventListener("change", on);
    return () => mq.removeEventListener("change", on);
  }, []);

  const resolvedTheme = prefs.theme === "system" ? (systemDark ? "dark" : "light") : prefs.theme;

  useEffect(() => {
    document.documentElement.dataset.theme = resolvedTheme;
    document.documentElement.lang = prefs.lang === "hi" ? "hi" : "en";
  }, [resolvedTheme, prefs.lang]);

  const update = useCallback((p: Partial<Prefs>) => {
    setPrefs((cur) => {
      const next = { ...cur, ...p };
      try {
        localStorage.setItem(KEY, JSON.stringify(next));
      } catch {
        /* storage blocked */
      }
      return next;
    });
  }, []);

  const value = useMemo<PrefsCtx>(() => {
    const dict = STRINGS[prefs.lang];
    const hi = prefs.lang === "hi";
    return {
      ...prefs,
      resolvedTheme,
      setTheme: (theme) => update({ theme }),
      setLang: (lang) => update({ lang }),
      setScale: (scale) => update({ scale }),
      setQLang: (qlang) => update({ qlang }),
      t: (k) => dict[k] ?? STRINGS.en[k],
      slotLabel: (id) => (hi ? SLOT_LABEL_HI[id].label : SLOT_BY_ID[id].label),
      slotShort: (id) => (hi ? SLOT_LABEL_HI[id].short : SLOT_BY_ID[id].short),
      slotNeeds: (id) => (hi ? SLOT_LABEL_HI[id].needs : SLOT_BY_ID[id].needs),
      statusLabel: (s) => STATUS_LABEL[prefs.lang][s],
      tx: (s) => (hi ? toHindi(s) : s),
    };
  }, [prefs, resolvedTheme, update]);

  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}

export function usePrefs(): PrefsCtx {
  const c = useContext(Ctx);
  if (!c) throw new Error("usePrefs outside PrefsProvider");
  return c;
}
