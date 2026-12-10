import { findInjection, INJECTION_CHECK, insideInjection } from "./injection";
import { clientRanges, inRanges, parseSpeakers } from "./speakers";
import type { Condition, Item, Polarity, SlotId } from "./types";
import { extractValues } from "./values";
import { isSupportReason, locate, supportCheck } from "./verify";

export interface ManualInput {
  /** The full request text the review ran on. */
  text: string;
  /** Exact words from the request (selected or pasted). */
  quote: string;
  slot: SlotId;
  /** Optional short requirement; defaults to the quote. */
  statement?: string;
  polarity?: Polarity;
  condition?: Condition;
  clientSpeaker?: string | null;
  now?: Date;
}

export type ManualResult = { ok: true; item: Item } | { ok: false; error: string };

function sentenceCase(s: string): string {
  const t = s.trim().replace(/\s+/g, " ").replace(/[.,;:!?]+$/, "");
  return t.charAt(0).toUpperCase() + t.slice(1);
}

/**
 * A requirement the user adds by hand goes through the same gate as the AI's:
 * the quote must be the client's own words, and the statement must be supported by it.
 */
export function makeUserItem(input: ManualInput): ManualResult {
  const quote = input.quote.trim();
  if (quote.length < 2) return { ok: false, error: "Select or paste the client's exact words first." };
  const { segments } = parseSpeakers(input.text);
  const ranges = clientRanges(segments, input.clientSpeaker ?? null);
  const loc = locate(input.text, quote, (s, e) => inRanges(ranges, s, e));
  if (!loc.found) {
    return {
      ok: false,
      error: loc.reason === "Quote is not from the client" ? "These words are not from the client's lines." : "These exact words are not in the client's request. Select them in the request or paste them exactly.",
    };
  }
  const span = loc.found;
  const statement = sentenceCase(input.statement?.trim() || span.text);
  const support = supportCheck(statement, span.text, input.slot);
  const checks: string[] = [];
  if (!support.ok) checks.push(support.reason ?? "Statement adds details not in the quote");
  if (insideInjection(findInjection(input.text), span.start, span.end)) checks.unshift(INJECTION_CHECK);
  return {
    ok: true,
    item: {
      id: `u${span.start}-${span.end}-${input.slot}-${Date.now().toString(36)}`,
      slot: input.slot,
      statement,
      quote: span.text,
      start: span.start,
      end: span.end,
      polarity: input.polarity ?? "include",
      condition: input.condition ?? "none",
      source: "user",
      values: extractValues(span.text, input.now),
      checks,
    },
  };
}

/** Apply a user's edit and run the support check again, so an edit cannot add facts the client never said. */
export function applyEdit(item: Item, statement: string): Item {
  const support = supportCheck(statement, item.quote, item.slot);
  const kept = item.checks.filter((c) => !isSupportReason(c));
  return {
    ...item,
    statement,
    edited: true,
    // A confirmation was given for the old wording; a changed statement needs a fresh look.
    userConfirmed: item.userConfirmed && support.ok ? item.userConfirmed : false,
    checks: support.ok ? kept : [support.reason ?? "Statement adds details not in the quote", ...kept],
  };
}

const SLOT_HINTS: [SlotId, RegExp][] = [
  ["budget", /₹|\brs\.?\s?\d|\binr\b|\bbudget\b|\blakh\b|\b\d+\s?k\b|\bcost\b|\bprice\b/i],
  ["deadline", /\bdeadline\b|\blaunch\b|\bby\s+\d|\bweeks?\b|\bmonths?\b|\bjan|\bfeb|\bmar|\bapr|\bmay\b|\bjun|\bjul|\baug|\bsep|\boct|\bnov|\bdec/i],
  ["devices", /\bmobile\b|\bphones?\b|\bresponsive\b|\btablet\b|\bdesktop\b|\bbrowser/i],
  ["languages", /\bhindi\b|\benglish\b|\blanguages?\b|\bbilingual\b|\bmarathi\b|\btamil\b|\bbengali\b|\bpunjabi\b/i],
  ["hosting", /\bdomain\b|\bhosting\b|\bserver\b|\.com\b|\.in\b/i],
  ["revisions", /\brevisions?\b|\brounds? of changes\b|\bchanges\b/i],
  ["design", /\blogo\b|\bcolou?rs?\b|\bbrand\b|\bstyle\b|\blook\b|\blike\s+\w+\.(com|in)\b|\bfont/i],
  ["content", /\b(?:we|i|client)\b.{0,20}\b(?:send|provide|write|give)\b|\bcontent\b|\bcopywriting\b/i],
  ["done", /\bsign[- ]?off\b|\bapprov|\baccept|\bfinished\b/i],
  ["features", /\border|\bbook|\bpay|\blog ?in\b|\bsign ?up\b|\bform\b|\bcart\b|\bcheckout\b|\btrack/i],
  ["pages", /\bpages?\b|\bmenu\b|\bgallery\b|\bcontact\b|\babout\b|\bblog\b|\bhome\b|\bphotos?\b/i],
  ["goal", /\bwe (?:run|are|have|sell|own)\b|\bour (?:business|shop|store|studio|clinic|restaurant|bakery|company)\b/i],
];

/** A best guess for which decision a quote belongs to; the user can change it. */
export function guessSlot(quote: string, fallback: SlotId): SlotId {
  for (const [slot, re] of SLOT_HINTS) if (re.test(quote)) return slot;
  return fallback;
}
