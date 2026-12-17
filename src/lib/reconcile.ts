/**
 * Client-reply reconciliation.
 *
 * After the client answers, the reply is reviewed together with the request
 * (the same model step and the same code checks). This module then works out,
 * for every decision the reply touches:
 *  - which open question it answers (and the client's exact words),
 *  - the slot status before and after the reply,
 *  - whether it contradicts the earlier request (with both quotes).
 * Nothing here calls a model: it is pure and runs in the browser and in tests.
 * Reply decisions only reach the review once the user accepts them.
 */
import { formatDayMonth, formatDate, formatINR } from "./format";
import { splitClauses } from "./rules";
import { SLOT_BY_ID } from "./slots";
import { computeReview } from "./status";
import type { Item, Overrides, ProjectType, Question, SlotId, SlotStatus, VagueHit } from "./types";
import { conceptsIn } from "./verify";

/** How a reply is joined to the request before the review runs again. */
export const REPLY_MARK = "\n\nClient reply\n";

/** Offset where the client's reply starts in the combined text, or null if there is no reply. */
export function replyStartOf(text: string): number | null {
  const i = text.lastIndexOf(REPLY_MARK);
  return i < 0 ? null : i + REPLY_MARK.length;
}

export interface Span {
  start: number;
  end: number;
  text: string;
}

export type AnswerKind = "answers" | "conflict" | "adds";

export interface ReplyConflict {
  /** Plain description: "Budget: ₹50,000 earlier, ₹40,000 in the reply". */
  what: string;
  earlier: Span;
  reply: Span;
  /** Earlier items the reply replaces if the user accepts it. */
  supersedes: string[];
}

export interface ReplyAnswer {
  /** Stable per slot: "r-budget". */
  id: string;
  slot: SlotId;
  label: string;
  kind: AnswerKind;
  /** The open question this answer settles (null when the slot was already Confirmed). */
  question: Question | null;
  /** The client's words in the reply, as verified requirements. */
  itemIds: string[];
  quotes: Span[];
  before: SlotStatus;
  /** Slot status if the user accepts this answer. */
  after: SlotStatus;
  conflict: ReplyConflict | null;
}

export interface Reconciliation {
  replyStart: number;
  answers: ReplyAnswer[];
  /** Reply sentences that did not settle any decision. */
  unmatched: Span[];
  /** Questions that were open before the reply and that the reply did not answer. */
  stillOpen: Question[];
}

export type DecisionState = "accepted" | "rejected";
export type Decisions = Record<string, DecisionState>;

export interface HistoryEntry {
  /** Time in ms since epoch. */
  at: number;
  answerId: string;
  slot: SlotId;
  /** Reply decisions, and (Round 3 edit history) every change the user makes to the review. */
  action: "accepted" | "rejected" | "undone" | "reply" | "edited" | "removed" | "restored" | "confirmed" | "added" | "na" | "na-cleared" | "type";
  /** Short text for the history list, e.g. "Budget: Unclear → Confirmed". */
  note: string;
}

const span = (text: string, i: Item): Span => ({ start: i.start, end: i.end, text: text.slice(i.start, i.end) });

const THANKS = /^(?:thanks?|thank you|thx|ty|shukriya|dhanyava?a?d|धन्यवाद|शुक्रिया|ok(?:ay)?|sure|hi|hello|hey|namaste|नमस्ते|regards|best|cheers)(?![\p{L}\p{M}])/iu;

/** Sentences of the reply that carry nothing to decide ("Thanks for the questions!"). */
function isPleasantry(s: string): boolean {
  const words = s.trim().split(/\s+/u).filter(Boolean);
  return THANKS.test(s.trim()) && words.length <= 6;
}

function inRange(n: number, xs: number[]): boolean {
  return xs.length >= 2 && n >= Math.min(...xs) && n <= Math.max(...xs);
}

/** Compare the reply with the earlier request in the same slot. */
export function findConflict(slot: SlotId, text: string, earlier: Item[], reply: Item[]): ReplyConflict | null {
  const label = SLOT_BY_ID[slot].label;
  const inc = (xs: Item[]) => xs.filter((i) => i.polarity === "include");

  if (slot === "budget") {
    for (const r of inc(reply)) {
      if (!r.values.amounts.length) continue;
      const clash = inc(earlier).filter(
        (e) =>
          e.values.amounts.length > 0 &&
          !r.values.amounts.some((a) => e.values.amounts.includes(a) || inRange(a, e.values.amounts) || (r.values.amounts.length >= 2 && inRange(e.values.amounts[0], r.values.amounts))),
      );
      if (clash.length) {
        const fmt = (xs: number[]) => xs.map(formatINR).join(" to ");
        return {
          what: `${label}: ${fmt(clash[0].values.amounts)} earlier, ${fmt(r.values.amounts)} in the reply`,
          earlier: span(text, clash[0]),
          reply: span(text, r),
          supersedes: clash.map((c) => c.id),
        };
      }
    }
  }

  if (slot === "deadline") {
    for (const r of inc(reply)) {
      for (const rd of r.values.dates) {
        const clash = inc(earlier).filter((e) =>
          e.values.dates.some((ed) => {
            if (ed.iso.slice(5) !== rd.iso.slice(5)) return ed.hasDay !== false && rd.hasDay !== false;
            // Same day and month: only a clash if both name a year and the years differ.
            return ed.hasYear && rd.hasYear && ed.iso !== rd.iso;
          }),
        );
        if (clash.length) {
          const ed = clash[0].values.dates[0];
          const show = (d: { iso: string; hasYear: boolean }) => (d.hasYear ? formatDate(d.iso) : formatDayMonth(d.iso));
          return {
            what: `${label}: ${show(ed)} earlier, ${show(rd)} in the reply`,
            earlier: span(text, clash[0]),
            reply: span(text, r),
            supersedes: clash.map((c) => c.id),
          };
        }
      }
    }
  }

  if (slot === "pages") {
    for (const r of inc(reply)) {
      if (!r.values.counts.length) continue;
      const clash = inc(earlier).filter((e) => e.values.counts.length > 0 && !e.values.counts.some((c) => r.values.counts.includes(c)));
      if (clash.length) {
        return {
          what: `${label}: ${clash[0].values.counts[0]} earlier, ${r.values.counts[0]} in the reply`,
          earlier: span(text, clash[0]),
          reply: span(text, r),
          supersedes: clash.map((c) => c.id),
        };
      }
    }
  }

  // "Menu and gallery pages" earlier, "No gallery needed" in the reply: the same page asked for, then ruled out.
  if (slot === "pages") {
    for (const r of reply) {
      if (!r.values.pageNames.length) continue;
      const clash = earlier.filter((e) => e.polarity !== r.polarity && e.values.pageNames.some((n) => r.values.pageNames.includes(n)));
      if (clash.length) {
        const shared = clash[0].values.pageNames.find((n) => r.values.pageNames.includes(n))!;
        const was = clash[0].polarity === "include" ? "asked for" : "ruled out";
        const now = r.polarity === "include" ? "asked for" : "ruled out";
        return { what: `${label}: ${shared} ${was} earlier, ${now} in the reply`, earlier: span(text, clash[0]), reply: span(text, r), supersedes: clash.map((c) => c.id) };
      }
    }
  }

  // Asked for, then ruled out (or the other way round): the same feature with opposite polarity.
  for (const r of reply) {
    const rc = conceptsIn(r.quote);
    if (!rc.length) continue;
    const clash = earlier.filter((e) => e.polarity !== r.polarity && conceptsIn(e.quote).some((c) => rc.includes(c)));
    if (clash.length) {
      const shared = conceptsIn(clash[0].quote).find((c) => rc.includes(c))!;
      const was = clash[0].polarity === "include" ? "asked for" : "ruled out";
      const now = r.polarity === "include" ? "asked for" : "ruled out";
      return {
        what: `${label}: ${shared} ${was} earlier, ${now} in the reply`,
        earlier: span(text, clash[0]),
        reply: span(text, r),
        supersedes: clash.map((c) => c.id),
      };
    }
  }
  return null;
}

/**
 * Work out what the reply settles. `items` are all verified requirements of the combined text
 * (request + reply); `vague` the vague words of the combined text.
 */
export function reconcile(text: string, items: Item[], vague: VagueHit[], overrides: Overrides = { na: {} }, types?: ProjectType[]): Reconciliation | null {
  const replyStart = replyStartOf(text);
  if (replyStart === null) return null;

  // A requirement the user added by hand is theirs already: it is never held back as a reply answer.
  const fromReply = items.filter((i) => i.start >= replyStart && i.source !== "user");
  const earlier = items.filter((i) => !fromReply.includes(i));
  const earlierVague = vague.filter((v) => v.start < replyStart);
  const before = computeReview(earlier, earlierVague, overrides, types);

  const order: SlotId[] = [];
  for (const i of fromReply) if (!order.includes(i.slot)) order.push(i.slot);

  const answers: ReplyAnswer[] = order.flatMap((slot): ReplyAnswer[] => {
    const group = fromReply.filter((i) => i.slot === slot);
    const prev = earlier.filter((i) => i.slot === slot);
    const conflict = findConflict(slot, text, prev, group);
    const kept = conflict ? earlier.filter((i) => !conflict.supersedes.includes(i.id)) : earlier;
    const after = computeReview([...kept, ...group], vague, overrides, types).slots.find((s) => s.id === slot)!.status;
    const was = before.slots.find((s) => s.id === slot);
    if (!was) return [];
    const kind: AnswerKind = conflict ? "conflict" : was.status === "confirmed" || was.status === "na" ? "adds" : "answers";
    return [{
      id: `r-${slot}`,
      slot,
      label: SLOT_BY_ID[slot].label,
      kind,
      question: was.status === "confirmed" || was.status === "na" ? null : (was.question ?? null),
      itemIds: group.map((i) => i.id),
      quotes: group.map((i) => span(text, i)),
      before: was.status,
      after,
      conflict,
    }];
  });

  const unmatched: Span[] = [];
  for (const c of splitClauses(text, [[replyStart, text.length]])) {
    if (c.start < replyStart) continue;
    const covered = fromReply.some((i) => i.start < c.end && i.end > c.start);
    const s = text.slice(c.start, c.end).trim();
    if (!covered && s.length > 1 && !isPleasantry(s)) unmatched.push({ start: c.start, end: c.end, text: s });
  }

  const answered = new Set(order);
  const stillOpen = before.questions.filter((q) => !answered.has(q.slot));
  return { replyStart, answers, unmatched, stillOpen };
}

/**
 * The requirements the review should use, given the user's decisions:
 * reply items wait until accepted; an accepted conflict replaces the earlier words.
 */
export function effectiveItems(items: Item[], rec: Reconciliation | null, decisions: Decisions): Item[] {
  if (!rec) return items;
  const hidden = new Set<string>();
  for (const a of rec.answers) {
    const d = decisions[a.id];
    if (d !== "accepted") for (const id of a.itemIds) hidden.add(id);
    else if (a.conflict) for (const id of a.conflict.supersedes) hidden.add(id);
  }
  return hidden.size ? items.filter((i) => !hidden.has(i.id)) : items;
}

const STATUS_WORD: Record<SlotStatus, string> = { confirmed: "Confirmed", unclear: "Unclear", missing: "Missing", na: "Not applicable" };

/** One history line for a decision. */
export function historyNote(a: ReplyAnswer, action: HistoryEntry["action"]): string {
  if (action === "accepted") return `${a.label}: ${STATUS_WORD[a.before]} → ${STATUS_WORD[a.after]}${a.conflict ? " (reply replaces the earlier words)" : ""}`;
  if (action === "rejected") return `${a.label}: reply not used, stays ${STATUS_WORD[a.before]}`;
  if (action === "undone") return `${a.label}: decision undone, waiting again`;
  return a.label;
}
