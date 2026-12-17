import * as chrono from "chrono-node";
import { shadow } from "./hindi";
import type { DateValue, Values } from "./types";

const NUM_WORDS: Record<string, number> = {
  one: 1, two: 2, three: 3, four: 4, five: 5, six: 6, seven: 7, eight: 8, nine: 9, ten: 10,
  twelve: 12, fifteen: 15, twenty: 20, single: 1,
  ek: 1, do: 2, teen: 3, char: 4, chaar: 4, paanch: 5, panch: 5, chhe: 6, saat: 7, aath: 8, nau: 9, das: 10,
};
const NUM = `(\\d+(?:\\.\\d+)?|${Object.keys(NUM_WORDS).join("|")})`;

export function toNumber(s: string): number {
  const k = s.toLowerCase();
  if (k in NUM_WORDS) return NUM_WORDS[k];
  return Number(k.replace(/,/g, ""));
}

const MULT: Record<string, number> = {
  k: 1_000, thousand: 1_000, hazaar: 1_000, hazar: 1_000,
  l: 100_000, lakh: 100_000, lakhs: 100_000, lac: 100_000, lacs: 100_000,
  cr: 10_000_000, crore: 10_000_000,
};
const MULT_RE = "(k|thousand|hazaar|hazar|lakhs?|lacs?|l|cr|crore)";

/**
 * Money amounts in Indian formats: "₹25,000/-", "Rs 40k", "1.5L", "1.5 lakh",
 * "40-50k", "₹40,000 to ₹50,000", "50000 rupees". Plain numbers without a
 * currency sign or multiplier are not treated as money.
 */
export function findAmounts(text: string): number[] {
  const out: number[] = [];
  const t = text.toLowerCase();
  const range = new RegExp(
    `(?:₹|rs\\.?|inr)?\\s*([\\d,]+(?:\\.\\d+)?)\\s*${MULT_RE}?\\s*(?:-|–|—|to|se)\\s*(?:₹|rs\\.?|inr)?\\s*([\\d,]+(?:\\.\\d+)?)\\s*${MULT_RE}?(?![\\p{L}\\p{M}])`,
    "giu",
  );
  const consumed: [number, number][] = [];
  let m: RegExpExecArray | null;
  while ((m = range.exec(t))) {
    // "60,000 to 80,000 rupees": the currency word after the range counts too.
    const hasCurrency = /₹|rs|inr/.test(m[0]) || /^\s*(?:rupees?|rs\.?|inr|\/-)/.test(t.slice(m.index + m[0].length, m.index + m[0].length + 10));
    const mult2 = m[4] ? MULT[m[4]] : undefined;
    // "75,000 to 1 lakh": the second unit does not carry back to a first number that is already written out in full.
    const mult1 = m[2] ? MULT[m[2]] : toNumber(m[1]) >= 1000 ? undefined : mult2;
    if (!hasCurrency && !mult1 && !mult2 && !/rupee|budget/.test(t)) continue;
    if (!hasCurrency && !mult1 && !mult2) continue;
    const a = toNumber(m[1]) * (mult1 ?? 1);
    const b = toNumber(m[3]) * (mult2 ?? 1);
    if (a > 0 && b > 0) {
      out.push(a, b);
      consumed.push([m.index, m.index + m[0].length]);
    }
  }
  const single = new RegExp(
    `(?:(₹|rs\\.?|inr)\\s*([\\d,]+(?:\\.\\d+)?)\\s*${MULT_RE}?(?![\\p{L}\\p{M}])|([\\d,]+(?:\\.\\d+)?)\\s*(${MULT_RE.slice(1, -1)}|rupees?|rs\\.?|inr)(?![\\p{L}\\p{M}]))`,
    "giu",
  );
  while ((m = single.exec(t))) {
    const at = m.index;
    if (consumed.some(([s, e]) => at >= s && at < e)) continue;
    let v: number;
    if (m[2] !== undefined) {
      v = toNumber(m[2]) * (m[3] ? MULT[m[3]] : 1);
    } else {
      const unit = m[5];
      v = toNumber(m[4]) * (MULT[unit] ?? 1);
    }
    if (v > 0 && Number.isFinite(v)) out.push(v);
  }
  // "25,000 se zyada nahi" or "not more than 40,000": a grouped number next to a budget limit is an amount,
  // even without ₹ or "rupees". Plain numbers elsewhere ("40 products", "2026") are never read as money.
  if (!out.length && /budget|zyada nahi|jyada nahi|not more than|no more than|maximum|max(?![\p{L}])/iu.test(t)) {
    for (const g of t.matchAll(/(?<![\d.])\d{1,3}(?:,\d{2,3})+(?![\d,])/g)) {
      const v = toNumber(g[0]);
      if (v >= 1000) out.push(v);
    }
  }
  return out;
}

/** Page or screen counts: "5 pages", "one-page site", "single page", "landing page". */
/** "under 1 lakh", "25k max", "not more than ₹30,000", "25,000 se zyada nahi", "₹25,000 तक": a ceiling, not an estimate. */
export const CEILING_RE =
  /(?<![\p{L}\p{M}])(?:under|below|less than|max|maximum|up ?to|upto|not more than|no more than|within)(?![\p{L}\p{M}])|(?:se|say)\s+(?:zyada|jyada|kam)\s+(?:nahi|nahin|nhi)|से\s+(?:ज़्यादा|ज्यादा|अधिक)\s+(?:नहीं|नही)|तक|(?<![\p{L}])tak(?![\p{L}])/iu;

export function findCounts(text: string): number[] {
  const out: number[] = [];
  const re = new RegExp(`(?<![\\p{L}\\p{N}\\p{M}])${NUM}\\s*-?\\s*(?:pages?|screens?|sections?|panno|pej)(?![\\p{L}\\p{M}])`, "giu");
  let m: RegExpExecArray | null;
  while ((m = re.exec(text))) out.push(toNumber(m[1]));
  // "5-6 pages", "5 to 6 pages": both ends count, so the range is not lost.
  const range = new RegExp(`(?<![\\p{L}\\p{N}\\p{M}])${NUM}\\s*(?:-|–|to)\\s*${NUM}\\s*(?:pages?|screens?)(?![\\p{L}\\p{M}])`, "iu").exec(text);
  if (range) {
    const lo = toNumber(range[1]);
    if (!out.includes(lo)) out.unshift(lo);
  }
  // A form-style line: "Pages: 5"
  const field = new RegExp(`(?<![\\p{L}\\p{M}])(?:no\\.? of )?(?:pages?|screens?)\\s*[:=]\\s*${NUM}(?![\\p{L}\\p{N}])`, "iu").exec(text);
  if (field && !out.includes(toNumber(field[1]))) out.push(toNumber(field[1]));
  if (/(?<![\p{L}\p{M}])(?:landing page|single[- ]page|one[- ]pager)(?![\p{L}\p{M}])/iu.test(text) && !out.includes(1)) out.push(1);
  return out;
}

export function findDurations(text: string): string[] {
  const re = new RegExp(
    `(?<![\\p{L}\\p{N}\\p{M}])(?:within|in|under|next)?\\s*${NUM}\\s*(?:days?|weeks?|months?|din|hafte|hafton|mahine|mahino)(?![\\p{L}\\p{M}])`,
    "giu",
  );
  // "3-4 weeks", "2 to 3 months": the whole range, not only its upper end.
  const rangeRe = new RegExp(`(?<![\\p{L}\\p{N}\\p{M}])(?:within|in|under)?\\s*${NUM}\\s*(?:-|–|to)\\s*${NUM}\\s*(?:days?|weeks?|months?|din|hafte|mahine)(?![\\p{L}\\p{M}])`, "giu");
  const ranges = [...text.matchAll(rangeRe)].map((m) => m[0].trim());
  const found = [...ranges, ...[...text.matchAll(re)].map((m) => m[0].trim()).filter((d) => !ranges.some((r) => r.endsWith(d.replace(/^(?:within|in|under|next)\s+/i, ""))))];
  // "within a month", "in a week", "ek mahine mein"
  const one = /(?<![\p{L}\p{M}])(?:within|in|under)\s+(?:a|an|one)\s+(?:week|month|fortnight)(?![\p{L}\p{M}])/iu.exec(text);
  if (one) found.push(one[0]);
  // "returns within 7 days", "delivery in 3 days", "refund in 2 weeks" are store policies, not the project deadline.
  return found.filter((d) => {
    const at = text.toLowerCase().indexOf(d.toLowerCase());
    return at < 0 || !/(?:returns?|refunds?|exchanges?|replacements?|delivery|deliver|dispatch|shipping|ships?|cancell?ations?)\s*(?:\w+\s+){0,2}$/i.test(text.slice(Math.max(0, at - 30), at));
  });
}

export function findDates(text: string, ref: Date = new Date()): DateValue[] {
  const results = chrono.parse(text, ref, { forwardDate: true });
  return results
    .filter((r) => r.start.isCertain("day") || r.start.isCertain("month"))
    .filter((r) => !/^(?:today|now|tonight)$/i.test(r.text.trim()))
    // "next month" or "next week" names no day: it is a vague time, not a date (asked about as Unclear).
    .filter((r) => /\d/.test(r.text) || r.start.isCertain("day") || !/\b(?:next|this|coming|following)\b/i.test(r.text))
    // "end of this month" names no day either: "this month" stays a vague word and the deadline is asked about.
    .filter((r) => !/\b(?:this|next|coming|following)\s+(?:month|week)\b/i.test(r.text))
    // "within a month" is a duration, kept as the client wrote it, not a date the client never named.
    .filter((r) => !/^(?:within|in|under)\s+(?:a|an|one|\d+)\s+(?:days?|weeks?|months?|fortnight)$/i.test(r.text.trim()))
    // "next week" names a week, not a day: it stays a vague word (asked about), so it cannot confirm its own deadline.
    .filter((r) => !/^(?:by |before |within )?(?:the )?(?:next|this|coming|following) (?:week|month|weekend)$/i.test(r.text.trim()))
    // "in 3 weeks" is a duration, kept as said, not turned into a calendar date
    .filter((r) => findDurations(r.text).length === 0)
    // "January 1.5L" or "March 25k": the number is an amount, not a day.
    .filter((r) => !/^(?:\.\d|\s?(?:k|l|lakh|lac|cr|crore|thousand|hazaar|rs|inr|₹)(?![\p{L}\p{M}]))/iu.test(text.slice(r.index + r.text.length)))
    .map((r) => {
      const d = r.start.date();
      const iso = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
      // A year counts as stated if it is written in four digits, or the date is relative ("next week", "tomorrow").
      // A two-digit year ("20 January 20") does not: it was read as 2020, which the client did not mean.
      const hasYear = r.start.isCertain("year") && (/(?<!\d)(?:19|20)\d{2}(?!\d)/.test(r.text) || !/\d/.test(r.text));
      // "end of March 2027" or "mid April": the client named a month, not a day, so no day is shown.
      const roughDay = /\b(?:end|mid(?:dle)?|early|late|beginning|start)\b/i.test(text.slice(Math.max(0, r.index - 20), r.index + r.text.length));
      return { text: r.text, hasYear, hasDay: r.start.isCertain("day") && !roughDay, iso };
    });
}

const PAGE_NAMES = [
  "home", "homepage", "about us", "about page", "menu", "gallery", "photos", "contact", "contact us",
  "services", "blog", "shop", "store", "products", "product", "pricing", "faq", "faqs", "testimonials",
  "reviews", "portfolio", "careers", "team", "booking", "locations", "outlets", "courses", "classes", "events", "our story", "trainers", "pricing page",
];

export function findPageNames(text: string): string[] {
  const t = text.toLowerCase();
  const found: string[] = [];
  for (const n of PAGE_NAMES) {
    // "contact form" and "booking form" are features, not pages.
    const re = new RegExp(`(?<![\\p{L}\\p{M}])${n}(?![\\p{L}\\p{M}])(?!\\s+(?:form|button|number|details))`, "iu");
    if (re.test(t) && !found.some((f) => f.includes(n) || n.includes(f))) found.push(n);
  }
  // "my cloth shop", "our store", "our products" name the business; they are pages only when the client says so
  // ("shop page") or lists them with other pages.
  const AMBIGUOUS = ["shop", "store", "products", "product"];
  const others = found.filter((n) => !AMBIGUOUS.includes(n));
  return found.filter((n) => !AMBIGUOUS.includes(n) || others.length >= 1 || new RegExp(`${n}\\s+(?:page|section|tab)`, "i").test(t));
}

const REFERENCE_RE =
  /(?:https?:\/\/|www\.)\S+|(?<![\p{L}\p{M}])[\p{L}\d-]+\.(?:com|in|io|co|org|net|app)(?![\p{L}\p{M}])|(?<![\p{L}\p{M}])(?:like|similar to|inspired by|in the style of|jaisa|jaisi|jaise)\s+(?:[A-Z][\p{L}\d.]*|the\s+[A-Z])|(?<![\p{L}\p{M}])(?:colou?rs?|palette|font|typography|pastel|brand guide(?:lines)?|style guide|figma|mockups?|wireframes?)(?![\p{L}\p{M}])/u;

const PAYMENT_RE =
  /(?<![\p{L}\p{M}])(?:upi|gpay|google pay|phonepe|paytm|razorpay|stripe|card|cards|cash|cod|payment|payments|pay|net ?banking)(?![\p{L}\p{M}])/iu;
const FULFIL_RE =
  /(?<![\p{L}\p{M}])(?:home delivery|deliver|delivers|delivered|delivery|pick ?up|pickup|takeaway|take away|collect|dispatch|shipping|ship|courier|dine[- ]in)(?![\p{L}\p{M}])/iu;
const COMMERCE_RE =
  /(?<![\p{L}\p{M}])(?:order|orders|ordering|buy|purchase|shop|cart|checkout|e-?commerce|sell|selling)(?![\p{L}\p{M}])/iu;
const BOOKING_RE = /(?<![\p{L}\p{M}])(?:book|booking|bookings|appointments?|reserve|reservation|reservations|schedule a)(?![\p{L}\p{M}])/iu;

export function extractValues(raw: string, ref?: Date): Values {
  // Devanagari digits, Hindi month names and "50 हज़ार" are read through a Latin reading copy.
  const quote = shadow(raw);
  return {
    amounts: findAmounts(quote),
    counts: findCounts(quote),
    dates: findDates(quote, ref),
    durations: findDurations(quote),
    pageNames: findPageNames(quote),
    reference: REFERENCE_RE.test(quote),
    payment: PAYMENT_RE.test(quote),
    // "Cash on delivery" is a way to pay, not a delivery decision.
    fulfilment: FULFIL_RE.test(quote.replace(/cash on delivery|pay(?:ment)? on delivery/giu, "")),
    commerce: COMMERCE_RE.test(quote),
    booking: BOOKING_RE.test(quote),
  };
}

/** Numbers that appear in a piece of text, normalised (for support checks). */
export function numbersIn(raw: string): number[] {
  const text = shadow(raw);
  const set = new Set<number>([...findAmounts(text), ...findCounts(text)]);
  for (const m of text.matchAll(/\d+(?:[.,]\d+)*/g)) set.add(Number(m[0].replace(/,/g, "")));
  return [...set];
}
