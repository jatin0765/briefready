import { devanagariSynonyms, shadow } from "./hindi";
import { findQuote } from "./quote";
import { normalize } from "./normalize";
import { SLOT_BY_ID } from "./slots";
import type { SlotId } from "./types";
import { numbersIn } from "./values";

const STOP = new Set(
  "a an the and or of to for in on at by with from is are be been it its this that these those our your their my we you they i he she them us as can could should would will shall may might must do does did has have had not no yes but if so than then there here also very just only about into out up down over all any each some more most other such own same too what which who whom when where why how per via etc please want wants need needs needed like within around about approximately approx roughly client clients business company their them also already website websites site web webpage online".split(" "),
);

/** Common Hinglish words and the English words a statement may use for them. */
const HINGLISH: Record<string, string[]> = {
  chahiye: ["need", "want", "require", "required"],
  nahi: ["no", "not", "without"],
  nahin: ["no", "not", "without"],
  nhi: ["no", "not", "without"],
  jaldi: ["soon", "quick", "quickly", "asap", "fast", "urgent"],
  sasta: ["cheap", "low", "affordable"],
  dikhana: ["show", "display"],
  dikhe: ["show", "display"],
  bechna: ["sell", "selling"],
  ghar: ["home"],
  saath: ["with"],
  sath: ["with"],
  bhi: ["also"],
  aur: ["and"],
  ek: ["one", "single"],
  do: ["two"],
  teen: ["three"],
  site: ["website"],
  website: ["site"],
};

const MONTHS: Record<string, string> = {
  jan: "january", feb: "february", mar: "march", apr: "april", jun: "june", jul: "july",
  aug: "august", sep: "september", sept: "september", oct: "october", nov: "november", dec: "december",
};
const NUMBER_WORDS: Record<string, string> = {
  one: "1", two: "2", three: "3", four: "4", five: "5", six: "6", seven: "7", eight: "8", nine: "9", ten: "10",
  single: "1", ek: "1", teen: "3", char: "4", chaar: "4", paanch: "5", panch: "5",
};

/** Same token for "Jan" and "January", "four" and "4". Numbers themselves are checked separately. */
function canon(w: string): string {
  const k = w.toLowerCase();
  return MONTHS[k] ?? NUMBER_WORDS[k] ?? k;
}

/** Crude stemmer: good enough to match "ordering" with "order", "cakes" with "cake". */
export function stem(w: string): string {
  let s = w.toLowerCase();
  if (s.length > 5 && s.endsWith("ing")) s = s.slice(0, -3);
  else if (s.length > 4 && s.endsWith("ies")) s = s.slice(0, -3) + "y";
  else if (s.length > 4 && s.endsWith("es") && /(?:ch|sh|x|ss)es$/.test(s)) s = s.slice(0, -2);
  else if (s.length > 3 && s.endsWith("s") && !s.endsWith("ss")) s = s.slice(0, -1);
  else if (s.length > 4 && s.endsWith("ed")) s = s.slice(0, -2);
  if (s.length > 4 && s.endsWith("ly")) s = s.slice(0, -2);
  return s;
}

/** One spelling for words people write two ways ("pick up" and "pickup", "log in" and "login"). */
function joinCompounds(t: string): string {
  return t.replace(/\b(pick|log|sign|check|set|e)[- ](up|in|out|mail)\b/gi, (m, a: string, b: string) => {
    const pair = `${a}${b}`.toLowerCase();
    return ["pickup", "login", "signup", "signin", "checkout", "setup", "email"].includes(pair) ? pair : m;
  });
}

function words(text: string): string[] {
  return (normalize(joinCompounds(text)).text.match(/[\p{L}\p{N}\p{M}]+/gu) ?? []).filter((w) => w.length > 1 || /\d/.test(w)).map(canon);
}

export interface SupportResult {
  ok: boolean;
  reason?: string;
  /** Numbers in the statement, and those missing from the quote. */
  numbers: { checked: number[]; missing: number[] };
  /** Content words that had to be found in the quote (slot vocabulary excluded). */
  words: { required: number; found: number; missing: string[] };
  /** Feature concepts (payment, booking, order...) named in the statement, and those the quote never mentions. */
  concepts: { checked: string[]; missing: string[] };
}

/** Feature concepts (payment, booking, ordering...) named in a text. */
export function conceptsIn(text: string): string[] {
  const t = shadow(text);
  return Object.entries(CONCEPTS).filter(([, re]) => re.test(t)).map(([k]) => k);
}

/**
 * Words that carry a real feature. Slot vocabulary and filler words are exempt from the word check above,
 * so without this a statement such as "Online payment" could pass with an unrelated quote. If the statement
 * names one of these concepts, the quote must name it too (any word of the same group).
 */
const CONCEPTS: Record<string, RegExp> = {
  payment: /(?<![\p{L}\p{N}\p{M}])(?:pay\w*|paid|upi|razorpay|paytm|checkout|card|prepay\w*|advance)(?![\p{L}\p{N}\p{M}])/iu,
  booking: /(?<![\p{L}\p{N}\p{M}])(?:book\w*|appointment\w*|reserv\w*|slot\w*)(?![\p{L}\p{N}\p{M}])/iu,
  ordering: /(?<![\p{L}\p{N}\p{M}])(?:order\w*|cart|shop\w*|store|buy\w*|purchas\w*|sell\w*|ecommerce|e-commerce)(?![\p{L}\p{N}\p{M}])/iu,
  delivery: /(?<![\p{L}\p{N}\p{M}])(?:shipping|ship|courier|pick[- ]?up|home[- ]delivery|delivery (?:charges?|partner|option)s?)(?![\p{L}\p{N}\p{M}])/iu,
  login: /(?<![\p{L}\p{N}\p{M}])(?:log-?in|sign-?up|sign in|account\w*|regist\w*|member\w*)(?![\p{L}\p{N}\p{M}])/iu,
  form: /(?<![\p{L}\p{N}\p{M}])(?:form\w*|enquir\w*|inquir\w*)(?![\p{L}\p{N}\p{M}])/iu,
  blog: /(?<![\p{L}\p{N}\p{M}])(?:blog\w*|article\w*)(?![\p{L}\p{N}\p{M}])/iu,
  chat: /(?<![\p{L}\p{N}\p{M}])(?:chat\w*|whatsapp)(?![\p{L}\p{N}\p{M}])/iu,
};

/** Share of the statement's content words that must appear in the quote. */
export const SUPPORT_RATIO = 0.6;

/**
 * Deterministic support check: every number in the statement must be in the
 * quote, and most content words of the statement must be in the quote (or be
 * generic words for that slot). This catches statements that add details the
 * client never said. It can only stop an item being Confirmed, never confirm one.
 */
export function supportCheck(statement: string, quote: string, slot: SlotId): SupportResult {
  const qNums = numbersIn(quote);
  const sNums = numbersIn(statement);
  const missingNums = sNums.filter((n) => !qNums.some((q) => Math.abs(q - n) < 1e-6));

  const quoteStems = new Set<string>();
  for (const w of words(quote)) {
    quoteStems.add(stem(w));
    for (const syn of HINGLISH[w] ?? []) quoteStems.add(stem(syn));
    for (const syn of devanagariSynonyms(w)) quoteStems.add(stem(syn));
  }
  const vocab = new Set(SLOT_BY_ID[slot].vocab.map(stem));
  // Digits are covered by the number check above, so only words are compared here.
  const content = words(statement).filter((w) => !STOP.has(w) && !/^\d+$/.test(w));
  const required = content.filter((w) => !vocab.has(stem(w)));
  const found = required.filter((w) => quoteStems.has(stem(w)));
  const missingWords = required.filter((w) => !quoteStems.has(stem(w)));
  const numbers = { checked: sNums, missing: missingNums };
  const wordsInfo = { required: required.length, found: found.length, missing: missingWords };
  const sStatement = shadow(statement);
  const sQuote = shadow(quote);
  const named = Object.entries(CONCEPTS).filter(([, re]) => re.test(sStatement));
  const concepts = { checked: named.map(([k]) => k), missing: named.filter(([, re]) => !re.test(sQuote)).map(([k]) => k) };

  if (missingNums.length) {
    return { ok: false, reason: `“${missingNums[0].toLocaleString("en-IN")}” is not in the client's words`, numbers, words: wordsInfo, concepts };
  }
  if (concepts.missing.length) {
    return { ok: false, reason: `“${concepts.missing[0]}” not found in the quote`, numbers, words: wordsInfo, concepts };
  }
  if (required.length === 0 || found.length / required.length >= SUPPORT_RATIO) return { ok: true, numbers, words: wordsInfo, concepts };
  return { ok: false, reason: `“${missingWords.slice(0, 3).join(", ")}” not found in the quote`, numbers, words: wordsInfo, concepts };
}

/** True if a check message came from the support check (so it can be replaced after an edit). */
export function isSupportReason(r: string): boolean {
  return /is not in the client's words$|not found in the quote$|adds details not in the quote/i.test(r);
}

export interface Located {
  start: number;
  end: number;
  text: string;
}

/** Find the quote in the original text, restricted to the client's own lines. */
export function locate(
  text: string,
  quote: string,
  inClient: (s: number, e: number) => boolean,
): { found: Located | null; reason?: string } {
  const pre = normalize(text);
  const m = findQuote(text, quote, undefined, pre);
  if (!m) return { found: null, reason: "Quote not found in the request" };
  if (!inClient(m.start, m.end)) {
    // Try other occurrences inside the client's lines.
    let from = m.end;
    while (from < text.length) {
      const next = findQuote(text.slice(from), quote, undefined);
      if (!next) break;
      const s = from + next.start;
      const e = from + next.end;
      if (inClient(s, e)) return { found: { start: s, end: e, text: text.slice(s, e) } };
      from = e;
    }
    return { found: null, reason: "Quote is not from the client" };
  }
  return { found: m };
}
