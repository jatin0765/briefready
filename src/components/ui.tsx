"use client";

import type { SlotStatus } from "@/lib/types";

type IconProps = { className?: string; size?: number };

export function IconCheck({ className, size = 14 }: IconProps) {
  return (
    <svg width={size} height={size} viewBox="0 0 16 16" fill="none" className={className} aria-hidden>
      <path d="M3.5 8.5l3 3 6-7" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}

export function IconQuestion({ className, size = 14 }: IconProps) {
  return (
    <svg width={size} height={size} viewBox="0 0 16 16" fill="none" className={className} aria-hidden>
      <path d="M6 6.2a2.1 2.1 0 1 1 3 1.9c-.6.3-1 .8-1 1.5v.4" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" />
      <circle cx="8" cy="12.3" r="1" fill="currentColor" />
    </svg>
  );
}

export function IconDash({ className, size = 14 }: IconProps) {
  return (
    <svg width={size} height={size} viewBox="0 0 16 16" fill="none" className={className} aria-hidden>
      <path d="M4 8h8" stroke="currentColor" strokeWidth="2" strokeLinecap="round" />
    </svg>
  );
}

export function IconSlash({ className, size = 14 }: IconProps) {
  return (
    <svg width={size} height={size} viewBox="0 0 16 16" fill="none" className={className} aria-hidden>
      <path d="M5 11l6-6" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" />
    </svg>
  );
}

export function IconCopy({ className, size = 16 }: IconProps) {
  return (
    <svg width={size} height={size} viewBox="0 0 16 16" fill="none" className={className} aria-hidden>
      <rect x="5" y="5" width="8.5" height="8.5" rx="1.6" stroke="currentColor" strokeWidth="1.5" />
      <path d="M3.5 10.5h-.2A1.3 1.3 0 0 1 2 9.2V3.3C2 2.6 2.6 2 3.3 2h5.9c.7 0 1.3.6 1.3 1.3v.2" stroke="currentColor" strokeWidth="1.5" />
    </svg>
  );
}

export function IconPen({ className, size = 14 }: IconProps) {
  return (
    <svg width={size} height={size} viewBox="0 0 16 16" fill="none" className={className} aria-hidden>
      <path d="M10.5 3.5l2 2L6 12H4v-2l6.5-6.5z" stroke="currentColor" strokeWidth="1.5" strokeLinejoin="round" />
    </svg>
  );
}

export function IconBack({ className, size = 14 }: IconProps) {
  return (
    <svg width={size} height={size} viewBox="0 0 16 16" fill="none" className={className} aria-hidden>
      <path d="M9.5 3.5L5 8l4.5 4.5" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}

export function IconSpark({ className, size = 14 }: IconProps) {
  return (
    <svg width={size} height={size} viewBox="0 0 16 16" fill="none" className={className} aria-hidden>
      <path d="M8 1.8l1.3 4.1 4.1 1.3-4.1 1.3L8 12.6 6.7 8.5 2.6 7.2l4.1-1.3L8 1.8z" fill="currentColor" />
    </svg>
  );
}

export const STATUS_META: Record<SlotStatus, { label: string; text: string; bg: string; ring: string }> = {
  confirmed: { label: "Confirmed", text: "text-teal", bg: "bg-mint", ring: "ring-teal/25" },
  unclear: { label: "Unclear", text: "text-amber-ink", bg: "bg-amber", ring: "ring-amber-ink/25" },
  missing: { label: "Missing", text: "text-rose", bg: "bg-rose-bg", ring: "ring-rose/25" },
  na: { label: "Not applicable", text: "text-ink-3", bg: "bg-slate", ring: "ring-ink-3/20" },
};

export function StatusIcon({ status, size = 20 }: { status: SlotStatus; size?: number }) {
  const m = STATUS_META[status];
  const inner = Math.round(size * 0.65);
  return (
    <span
      className={`inline-grid shrink-0 place-items-center rounded-full ${m.bg} ${m.text} ${status === "missing" ? "border border-dashed border-rose/60 bg-rose-2" : ""}`}
      style={{ width: size, height: size }}
      aria-label={m.label}
      role="img"
    >
      {status === "confirmed" && <IconCheck size={inner} />}
      {status === "unclear" && <IconQuestion size={inner} />}
      {status === "missing" && <IconDash size={inner} />}
      {status === "na" && <IconSlash size={inner} />}
    </span>
  );
}

export function Chip({ children, tone = "slate", title }: { children: React.ReactNode; tone?: "slate" | "amber" | "rose" | "teal" | "ink"; title?: string }) {
  const tones = {
    slate: "bg-slate text-ink-2",
    amber: "bg-amber-2 text-amber-ink ring-1 ring-inset ring-amber-ink/15",
    rose: "bg-rose-2 text-rose ring-1 ring-inset ring-rose/15",
    teal: "bg-mint-2 text-teal ring-1 ring-inset ring-teal/15",
    ink: "bg-ink text-on-ink",
  } as const;
  return (
    <span title={title} className={`inline-flex items-center gap-1 rounded-[5px] px-1.5 py-[1px] text-[11.5px] font-medium leading-5 ${tones[tone]}`}>
      {children}
    </span>
  );
}

export async function copyText(text: string): Promise<boolean> {
  try {
    await navigator.clipboard.writeText(text);
    return true;
  } catch {
    try {
      const ta = document.createElement("textarea");
      ta.value = text;
      ta.style.position = "fixed";
      ta.style.opacity = "0";
      document.body.appendChild(ta);
      ta.select();
      const ok = document.execCommand("copy");
      ta.remove();
      return ok;
    } catch {
      return false;
    }
  }
}

export interface ToastAction {
  label: string;
  onClick: () => void;
}

export function Toast({ message, action }: { message: string | null; action?: ToastAction | null }) {
  return (
    <div className="no-print pointer-events-none fixed inset-x-0 bottom-24 z-[70] flex justify-center px-4" aria-live="polite">
      {message && (
        <div key={message} className={`paper flex items-center gap-3 px-4 py-2.5 text-[14px] font-medium text-ink shadow-lg ${action ? "pointer-events-auto animate-[toast_5s_ease_both]" : "animate-[toast_2.4s_ease_both]"}`}>
          {message}
          {action && (
            <button onClick={action.onClick} className="rounded-[7px] px-2 py-0.5 text-[13.5px] font-semibold text-teal hover:bg-mint-2">
              {action.label}
            </button>
          )}
        </div>
      )}
    </div>
  );
}

export function IconPlus({ className, size = 14 }: IconProps) {
  return (
    <svg className={className} width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" aria-hidden>
      <path d="M12 5v14M5 12h14" />
    </svg>
  );
}

export function IconInfo({ className, size = 14 }: IconProps) {
  return (
    <svg className={className} width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden>
      <circle cx="12" cy="12" r="9" />
      <path d="M12 11v5M12 7.5v.01" />
    </svg>
  );
}

export function IconTrash({ className, size = 14 }: IconProps) {
  return (
    <svg className={className} width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
      <path d="M4 7h16M10 11v6M14 11v6M6 7l1 12a2 2 0 0 0 2 2h6a2 2 0 0 0 2-2l1-12M9 7V4h6v3" />
    </svg>
  );
}
