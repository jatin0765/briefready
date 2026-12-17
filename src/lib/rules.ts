import { shadow } from "./hindi";
import { CONDITIONAL_RE, EXCLUDE_RE, findVague, OPTIONAL_RE } from "./lexicon";
import type { Condition, Item, Polarity, SlotId } from "./types";
import { extractValues, CEILING_RE, toNumber } from "./values";
import { formatINR, formatDateValue } from "./format";

export interface Clause {
  start: number;
  end: number;
  text: string;
}

/**
 * Split text into short clauses with exact offsets. Sentences split on . ! ?
 * and line breaks; clauses split further on ; , "but" and "plus".
 */
export function splitClauses(text: string, ranges: [number, number][]): Clause[] {
  const out: Clause[] = [];
  for (const [rs, re] of ranges) {
    const part = text.slice(rs, re);
    // Sentence and clause boundaries. Keep decimals ("1.5L") and times intact.
    const boundary = /[.!?।॥]+(?=\s|$|["'”’)])|\n+|;|,\s+(?=(?:and|but|also|plus|or|aur|par|lekin)\b)|\s+(?=(?:but|plus|lekin|par)\s)/giu;
    let last = 0;
    const pieces: [number, number][] = [];
    for (const m of part.matchAll(boundary)) {
      pieces.push([last, m.index!]);
      last = m.index! + m[0].length;
    }
    pieces.push([last, part.length]);
    for (const [a, b] of pieces) {
      let s = a;
      let e = b;
      while (s < e && /[\s,"'“”(]/.test(part[s])) s++;
      while (e > s && /[\s,"'“”)]/.test(part[e - 1])) e--;
      // Drop a leading conjunction so quotes start on a content word.
      const lead = /^(?:(?:and|but|also|plus|or|aur|par|lekin|और|लेकिन)\s+|(?:hi|hello|hey|hii+|namaste)\b[^,.!\n]{0,20}[,!]\s*|(?:नमस्ते|नमस्कार|प्रणाम)[^,.!।\n]{0,20}[,!]\s*|(?:subject|re|fwd?|विषय)\s*:\s*)/iu.exec(part.slice(s, e));
      if (lead) s += lead[0].length;
      if (e - s < 3) continue;
      out.push({ start: rs + s, end: rs + e, text: part.slice(s, e) });
    }
  }
  return out;
}

const W = (src: string) => new RegExp(`(?<![\\p{L}\\p{M}])(?:${src})(?![\\p{L}\\p{M}])`, "iu");

const DELIVERABLE = W("website|web ?site|websites|site|landing page|web ?page|webpage|online store|e-?commerce|portfolio|web app|portal|blog|page");
const APP_ONLY = W("mobile app|android app|ios app|iphone app|play ?store|app store");
/** An app named as the thing to build (not a store listing line such as "publish it on the Play Store"). */
const APP_GOAL = W("mobile app|android app|ios app|iphone app|(?:an|our|ek|the|my|new) app");
const BUSINESS = W(
  "bakery|cafe|café|restaurant|shop|store|outlet|business|brand|startup|company|clinic|salon|gym|school|coaching|hotel|boutique|agency|firm|studio|ngo|event|wedding|portfolio|products?|services?|dukaan|dukan|branch|launch(?:ing)?|opening",
);
const PURPOSE = W("to sell|to show|to showcase|to promote|to get|to attract|to take|to collect|for our|for my|for the|so that|taaki|ke liye");

const PAGE_HINT = W("pages?|sections?|screens?|show|display|include|list|showcase|dikhana|dikhe|landing page|one[- ]pager|single[- ]page|gallery|menu|home ?page|about|contact|blog");
const FEATURE_HINT = W(
  "ship|ships|shipping|courier|deliver|delivers|home delivery|customers?|users?|visitors?|people|log ?in|login|sign ?up|form|forms|search|filter|booking|book|order|orders|ordering|payment|payments|pay|checkout|cart|whatsapp|chat|chatbot|newsletter|admin|dashboard|track|tracking|notifications?|reviews?|upload|download|map|maps|delivery|pickup|pick up|upi|cod|register|registration|enrol|enroll|enquiry|enquiries|enquire|donate|donation|subscribe",
);
const BUDGET_HINT = W("budget|cost|costs|price|quote|charges|rate|kitna|paisa|paise|rupees?|lakhs?|lacs?|not more than|no more than|maximum|se zyada nahi|se jyada nahi") ;
const DEADLINE_HINT = W("deadline|launch|live|go live|ready|deliver|delivered|by|before|within|till|until|tak|jaldi|asap|urgent|due");
const CONTENT_HINT = W(
  "content|copy|copywriting|text|photos?|images?|pictures?|videos?|write|written|writing|material|details",
);
const CONTENT_OWNER = W("we will|we'll|we can|i will|i'll|we have|we already have|ready|provide|send|share|give|hum denge|de denge|bhej denge|you write|you will write|please write|we need you to write");
const DESIGN_HINT = W("logo|brand|branding|colou?rs?|theme|design|style|look|feel|reference|similar to|inspired by|like|fonts?|palette|figma|mockup");
const DONE_HINT = W("accept|acceptance|sign[- ]?off|approval|approve|considered done|(?:is |be )?done when|done once|finished when|complete when|ready when|happy when|test|testing|checklist|handover|training");
const HOSTING_HINT = W("domain|hosting|host|server|godaddy|hostinger|bigrock|aws|vercel|netlify|cpanel|\\.com|\\.in");
const DEVICES_HINT = W("mobile|mobiles|responsive|phone|phones|tablet|tablets|desktop|laptop|all devices|ios|android|browser|browsers|chrome|safari");
const LANG_HINT = W("english|hindi|marathi|tamil|telugu|bengali|bangla|gujarati|kannada|malayalam|punjabi|urdu|odia|bilingual|multilingual|multi-lingual|languages?");
const REVISION_HINT = W("revisions?|rounds? of (?:changes|edits|feedback)|changes? (?:included|allowed)|iterations?|corrections?");

export function detectProject(raw: string): { deliverable: boolean; appOnly: boolean } {
  const text = shadow(raw);
  const deliverable = DELIVERABLE.test(text);
  return { deliverable, appOnly: !deliverable && APP_ONLY.test(text) };
}

/** "25,000 se zyada nahi" or "not more than ₹30,000" sets a maximum; it does not rule anything out. */
const MAXIMUM_RE = /(?:se|say)\s+(?:zyada|jyada|zada|adhik)\s+(?:nahi|nahin|nhi)|(?:not|no)\s+more\s+than|से\s+(?:ज़्यादा|ज्यादा|अधिक)\s+(?:नहीं|नही)/giu;

export function polarityOf(text: string): Polarity {
  return EXCLUDE_RE.test(text.replace(MAXIMUM_RE, " ")) ? "exclude" : "include";
}

function conditionOf(text: string): Condition {
  if (OPTIONAL_RE.test(text)) return "optional";
  if (CONDITIONAL_RE.test(text)) return "conditional";
  return "none";
}

/** Light clean-up so a clause reads as a requirement. */
export function cleanClause(s: string): string {
  let t = s
    .replace(/^(?:hi|hello|hey|dear|namaste|hii+)\b[^,.!]*[,!.]?\s*/i, "")
    .replace(/^(?:नमस्ते|नमस्कार|प्रणाम)[^,.!।]{0,20}[,!.।]?\s*/u, "")
    .replace(/^(?:so|also|and|ok|okay|basically)\s+/i, "")
    .replace(/^(?:subject|re|fwd?)\s*:\s*/i, "")
    .trim();
  t = t.replace(/\b(customers|users|visitors|people) should be able to\b/i, "$1 can");
  t = t.replace(/^it should\s+/i, "");
  t = t.replace(/[.!?,;]+$/, "");
  return t.charAt(0).toUpperCase() + t.slice(1);
}

const LANGS = ["English", "Hindi", "Marathi", "Tamil", "Telugu", "Bengali", "Gujarati", "Kannada", "Malayalam", "Punjabi", "Urdu", "Odia"];

/**
 * The goal line opens the brief, so a vague word that belongs to another decision ("a premium portfolio website",
 * "ek sundar si website") is left out of it: the quote still shows the client's words, and the word is asked about
 * under its own decision.
 */
function withoutVague(s: string, keep: SlotId = "goal"): string {
  const hits = findVague(s).filter((v) => v.slot !== keep);
  if (!hits.length) return s;
  let out = s;
  for (const h of [...hits].sort((a, b) => b.start - a.start)) out = out.slice(0, h.start) + out.slice(h.end);
  const tidy = out
    .replace(/\s+(?:sa|si|se|सा|सी|से)(?=\s)/giu, " ")
    .replace(/\s+(?:aur|and|और)\s*$/iu, "")
    .replace(/,?\s+(?:ekdum|bilkul|very|really|super|एकदम|बिल्कुल)\s*$/iu, "")
    .replace(/,\s*(?:aur|and|और)?\s*$/u, "")
    .replace(/\s{2,}/g, " ")
    .replace(/\s+([,.])/g, "$1")
    .trim();
  return tidy.split(/\s+/).length >= 3 ? tidy : s;
}

/** Build a readable statement for a rule-found item. */
function statementFor(slot: SlotId, c: Clause, polarity: Polarity): string {
  const v = extractValues(c.text);
  const t = c.text;
  switch (slot) {
    case "budget":
      if (v.amounts.length >= 2) return `Budget: ${formatINR(Math.min(...v.amounts))}–${formatINR(Math.max(...v.amounts))}`;
      // "under 1 lakh", "25k max", "not more than ₹30,000": a ceiling, not an estimate.
      if (v.amounts.length === 1 && CEILING_RE.test(t))
        return `Budget: up to ${formatINR(v.amounts[0])}`;
      if (v.amounts.length === 1) return `Budget: about ${formatINR(v.amounts[0])}`;
      return cleanClause(t);
    case "deadline":
      if (v.durations.length && !v.dates.length) {
        const d = v.durations[0]
          .replace(/^(?:we need it|need it)\s+/i, "")
          .replace(/^(\d+)\s*(?:-|to)\s*(\d+)/, "in $1–$2")
          .replace(/^(\d)/, "in $1")
          // "ek mahine" is read as "ek months": write "1 month", as the client meant.
          .replace(/^((?:within|in|under|next)\s+)?([\p{L}]+)\s+(day|week|month)s?$/iu, (m, pre, n, unit) => {
            if (/^(?:a|an)$/i.test(n)) return m;
            const k = toNumber(n.toLowerCase());
            return Number.isFinite(k) && k > 0 ? `${pre ?? "in "}${k} ${unit}${k > 1 ? "s" : ""}` : m;
          });
        return `Needed ${d.charAt(0).toLowerCase()}${d.slice(1)}`;
      }
      if (v.dates.length) {
        const d = v.dates[0];
        return d.hasYear ? `Live by ${formatDateValue(d)}` : `Live by ${d.text.replace(/^(?:on|by|before)\s+/i, "")} (year not stated)`;
      }
      if (v.durations.length) return `Delivery ${v.durations[0]}`;
      return cleanClause(t);
    case "devices":
      if (/responsive|all devices/i.test(t)) return "Works on phones, tablets and computers";
      if (/mobile|phone/i.test(t)) return "Works well on mobile phones";
      return cleanClause(t);
    case "languages": {
      const langs = LANGS.filter((l) => new RegExp(`\\b${l}\\b`, "i").test(t));
      return langs.length ? `Languages: ${langs.join(", ")}` : cleanClause(t);
    }
    case "pages": {
      if (v.counts.length && /blog/i.test(t)) return `Blog with ${v.counts[0]} pages`;
      if (v.counts.includes(1) && /one|single|landing|1/i.test(t) && v.counts.length === 1) return "One-page site";
      const names = v.pageNames.map((n) => n.charAt(0).toUpperCase() + n.slice(1));
      const range = /(\d+)\s*(?:-|–|to)\s*(\d+)\s*pages?/i.exec(t);
      if (range) return `${range[1]}–${range[2]} pages${names.length ? `: ${names.join(", ")}` : ""}`;
      // A form-style list, "Pages: Home, About, Work, Contact": every page as the client wrote it.
      const field = /(?<![\p{L}])pages?\s*:\s*([^.;\n]+)/iu.exec(t);
      if (field && !v.counts.length && field[1].split(/,|\band\b/).filter((x) => x.trim()).length >= 2)
        return `Pages: ${field[1].split(/,|\band\b/).map((x) => x.trim()).filter(Boolean).map((x) => x.charAt(0).toUpperCase() + x.slice(1)).join(", ")}`;
      if (v.counts.length && names.length) return `${v.counts[0]} pages: ${names.join(", ")}`;
      if (v.counts.length) return `${v.counts[0]} pages`;
      if (names.length) {
        const list = v.pageNames.length > 1 ? `${v.pageNames.slice(0, -1).join(", ")} and ${v.pageNames[v.pageNames.length - 1]}` : v.pageNames[0];
        if (polarity === "exclude") return `No ${list}`;
        if (/maybe|later|optional|if possible|baad me/i.test(t)) return list.charAt(0).toUpperCase() + list.slice(1);
        return `Shows the ${list}`;
      }
      return cleanClause(t);
    }
    case "features": {
      if (polarity === "exclude" && v.payment) return "No online payment";
      const who = /(?:so(?: that)?|where|to let|to allow|taaki)\s+(people|customers|users|visitors|clients|students|patients|guests)\s+(?:can|could|will be able to|are able to)\s+([^,.;]+)/i.exec(t);
      if (who) return `${who[1].charAt(0).toUpperCase() + who[1].slice(1).toLowerCase()} can ${who[2].trim()}`;
      if (v.payment && !v.commerce) {
        // "Cash on delivery" is a payment method: it says nothing about delivering orders, and it is not "cash" twice.
        const noCod = t.replace(/cash on delivery/gi, "");
        const pickup = /pick ?up|collect|takeaway|take away/i.test(t) ? "; orders picked up from the store" : /deliver/i.test(noCod) ? "; orders delivered to customers" : "";
        const methods = ["UPI", "card", "cash on delivery", "cash", "Razorpay", "Paytm", "Google Pay", "PhonePe"].filter((m) =>
          new RegExp(`\\b${m}\\b`, "i").test(m === "cash" ? noCod : t),
        );
        if (methods.length) return `Payment by ${methods.join(" and ")}${pickup}`;
      }
      if (v.fulfilment && !v.commerce) {
        if (/pick ?up|collect|takeaway|take away/i.test(t)) return "Orders are picked up from the store";
        if (/deliver/i.test(t)) return "Orders are delivered to customers";
      }
      // A size or look word in the same sentence ("a simple one-page website") belongs to another decision.
      return withoutVague(cleanClause(t), "features");
    }
    case "design":
      if (/logo/i.test(t) && /have|ready|existing|already|hai/i.test(t)) return "Client already has a logo";
      return cleanClause(t);
    case "goal": {
      if (GOAL_FIELD.test(t)) return cleanClause(t.replace(GOAL_FIELD, "").replace(/^./, (ch) => ch.toUpperCase()));
      // "We're opening a second outlet ... and need a modern website quickly" → keep the purpose part.
      const cut = t.replace(/\s*,?\s*(?:and\s+)?(?:so\s+)?(?:we|i)?\s*(?:need|want|are looking for|looking for|require)\s+(?:a|an|the)?\s*[\p{L}\s-]{0,30}?(?:website|web ?site|site)\b.*$/iu, "");
      // "Website for my clinic, budget under 1 lakh, need it within a month": the budget and date have their own decisions.
      const first = cut.split(/,\s*(?=(?:budget|need it|needed|deadline|launch|by|within|in \d|\d+\s*(?:-|to)?\s*\d*\s*pages?|around|about|approx)\b)/i)[0];
      const tidy = first.replace(/(?:\s*,|\s+(?:and|now|so|but|also))+\s*$/i, "");
      const words = tidy.trim().split(/\s+/).length;
      return withoutVague(cleanClause(words >= 4 && tidy.length < t.length ? tidy : t));
    }
    default:
      return cleanClause(t);
  }
}

interface SlotRule {
  slot: SlotId;
  test: (c: Clause) => boolean;
}

/** A form-style goal line: "Purpose: sell my paintings online", "Business: home bakery". */
const GOAL_FIELD = /^\s*(?:purpose|goal|objective|aim|business|about (?:us|the business)|project goal)\s*[:\-–]\s*/i;

const RULES: SlotRule[] = [
  {
    slot: "goal",
    test: (c) =>
      // "Don't add a blog or a shop" rules something out; it is not the goal.
      polarityOf(c.text) !== "exclude" &&
      (GOAL_FIELD.test(c.text) ||
      (DELIVERABLE.test(c.text) || APP_GOAL.test(c.text)) &&
      (BUSINESS.test(c.text) || PURPOSE.test(c.text)) &&
      // "4 pages - home, portfolio, pricing, contact" is a page list, not the goal.
      !(extractValues(c.text).counts.length && extractValues(c.text).pageNames.length >= 2) &&
      // A design or "should have" line belongs to those decisions, not to the goal.
      !/(?<![\p{L}\p{M}])(?:should have|must have|design|look and feel|feel|colou?rs?|logo)(?![\p{L}\p{M}])/iu.test(c.text)),
  },
  {
    slot: "pages",
    test: (c) => {
      const v = extractValues(c.text);
      if (v.counts.length) return true;
      if (CONTENT_OWNER.test(c.text) && CONTENT_HINT.test(c.text)) return false;
      // A line about ordering or booking is a feature line, unless it also lists two or more pages.
      return PAGE_HINT.test(c.text) && v.pageNames.length > 0 && (!/order|book|pay/i.test(c.text) || v.pageNames.length >= 2);
    },
  },
  {
    slot: "features",
    test: (c) => {
      if (!FEATURE_HINT.test(c.text)) return false;
      if (/^(?:[\p{L}\p{M}]+\s){0,2}(?:show|display)\b/iu.test(c.text) && !/order|book|pay/i.test(c.text)) return false;
      // A list of pages ("Home, Menu, Gallery and a Contact page with Google Maps") is a page decision.
      const v = extractValues(c.text);
      if (v.pageNames.length >= 3 && !v.commerce && !v.booking && !v.payment) return false;
      return true;
    },
  },
  { slot: "budget", test: (c) => BUDGET_HINT.test(c.text) || extractValues(c.text).amounts.length > 0 },
  {
    slot: "deadline",
    test: (c) => {
      const v = extractValues(c.text);
      if (v.durations.length) return true;
      if (v.dates.length) return DEADLINE_HINT.test(c.text) || /\d{4}/.test(c.text);
      return /deadline|go live|live by|launch date/i.test(c.text);
    },
  },
  { slot: "content", test: (c) => CONTENT_HINT.test(c.text) && CONTENT_OWNER.test(c.text) && !/logo/i.test(c.text) },
  // "our clothing brand" names the business, not a design decision; "brand colours" or "branding" do.
  { slot: "design", test: (c) => DESIGN_HINT.test(c.text) && (/logo|branding|brand\s+(?:colou?rs?|guidelines?|identity|kit|book|style|fonts?)|colou?r|theme|font|palette|figma|mockup/i.test(c.text) || extractValues(c.text).reference) },
  { slot: "done", test: (c) => DONE_HINT.test(c.text) },
  { slot: "hosting", test: (c) => HOSTING_HINT.test(c.text) },
  // "My shop sells mobile covers" is about the products, not about devices.
  { slot: "devices", test: (c) => DEVICES_HINT.test(c.text) && !APP_ONLY.test(c.text) && !/(?<![\p{L}])(?:mobile|phone)s?\s+(?:covers?|cases?|accessor(?:y|ies)|repair(?:ing)?|shop|store|dukaan|dukan|parts|chargers?|recharge)(?![\p{L}])/iu.test(c.text) },
  { slot: "languages", test: (c) => LANG_HINT.test(c.text) },
  { slot: "revisions", test: (c) => REVISION_HINT.test(c.text) },
];

/**
 * Rule-based extraction. Every item's quote is an exact clause of the client's
 * text, so it is verifiable by construction. Used as the full extractor in
 * rule-only mode, and as the recall guard next to the model.
 */
export function ruleItems(text: string, ranges: [number, number][]): Item[] {
  const items: Item[] = [];
  for (const c of splitClauses(text, ranges)) {
    // Rules read a Latin reading copy, so Devanagari and Hinglish clauses are understood; the quote stays the client's own words.
    const sc = { ...c, text: shadow(c.text) };
    for (const r of RULES) {
      if (!r.test(sc)) continue;
      // "3 pages only, no payment gateway needed, budget 15-20k": the "no" belongs to the payment part only.
      // A negation counts for this decision only in the comma-separated parts that are about it.
      const parts = sc.text.split(/,(?!\d)|;|\s+-\s+/).filter((p) => p.trim());
      const own = parts.length > 1 ? parts.filter((p) => r.test({ ...sc, text: p })) : [];
      const polarity = polarityOf(own.length ? own.join(", ") : sc.text);
      const condition = conditionOf(sc.text);
      const base = statementFor(r.slot, c, polarity);
      items.push({
        id: `r${c.start}-${r.slot}`,
        slot: r.slot,
        statement: condition === "optional" && !/maybe|later|optional/i.test(base) ? `${base} (maybe later)` : base,
        quote: c.text,
        start: c.start,
        end: c.end,
        polarity,
        condition,
        source: "rules",
        values: extractValues(c.text),
        checks: [],
      });
    }
  }
  // "We own a restaurant in Noida. Website with menu..." : the business and the website are in two sentences.
  // If no single sentence states the goal, the sentence where the client says what their business is becomes the goal,
  // but only when a deliverable is named somewhere and the business is a specific kind (not just "a startup").
  if (!items.some((i) => i.slot === "goal")) {
    const clauses = splitClauses(text, ranges);
    const named = clauses.some((c) => DELIVERABLE.test(shadow(c.text)) || APP_GOAL.test(shadow(c.text)));
    const own = named ? clauses.find((c) => SELF_BUSINESS.test(shadow(c.text))) : undefined;
    if (own) {
      items.push({
        id: `r${own.start}-goal`,
        slot: "goal",
        // Only the part that names the business: "hello sir I want website for my cloth shop, 3 page only, …" → "I want website for my cloth shop".
        statement: cleanClause(
          (own.text.split(/,(?!\d)|;/).find((p) => SELF_BUSINESS.test(shadow(p))) ?? own.text).replace(/^\s*(?:hello|hi|hey|namaste|dear)\b[^a-z]*(?:sir|ma'?am|bhai|ji|team)?\s*/i, ""),
        ),
        quote: own.text,
        start: own.start,
        end: own.end,
        polarity: "include",
        condition: "none",
        source: "rules",
        values: extractValues(own.text),
        checks: [],
      });
      items.sort((x, y) => x.start - y.start);
    }
  }
  return items;
}

/** "We are a hardware store in Kanpur", "I run a physiotherapy clinic", "hum ek bakery chalate hain". */
const SELF_BUSINESS = new RegExp(
  `(?<![\\p{L}])(?:we are|we're|i am|i'm|we run|i run|we own|i own|we have|my|our|hum|hamari|hamara|humari|humara)\\s+(?:an?\\s+|ek\\s+|our\\s+)?(?:[\\p{L}-]+\\s+){0,3}(?:bakery|cafe|café|restaurant|shop|store|clinic|salon|gym|school|coaching|hotel|boutique|agency|firm|studio|ngo|dairy|pharmacy|hospital|academy|institute|centre|center|dukaan|dukan|kirana)(?![\\p{L}])`,
  "iu",
);
