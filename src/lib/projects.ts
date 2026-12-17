/**
 * Project types: website (Round 2), mobile app, online store, landing page.
 *
 * The type is chosen by code from the client's words. Each type has its own list of
 * decisions. The model still proposes website decisions only; code then moves each
 * verified quote to the type's own decision (for example a "devices" quote about
 * Android becomes "platforms" for an app). The same quote and support checks apply,
 * because the item keeps its exact quote. A request for a website alone gets exactly
 * the Round 2 checklist.
 */
import { CONDITIONAL_RE, EXCLUDE_RE, OPTIONAL_RE } from "./lexicon";
import { cleanClause, splitClauses } from "./rules";
import { sentenceAround } from "./sentence";
import { extractValues } from "./values";
import { SLOT_BY_ID, SLOTS, type SlotDef } from "./slots";
import type { Item, OutOfScope, Priority, ProjectType, SlotId, VagueHit } from "./types";

const W = (src: string) => new RegExp(`(?<![\\p{L}\\p{N}\\p{M}])(?:${src})(?![\\p{L}\\p{N}\\p{M}])`, "iu");
const WG = (src: string) => new RegExp(`(?<![\\p{L}\\p{N}\\p{M}])(?:${src})(?![\\p{L}\\p{N}\\p{M}])`, "giu");

/** What the review asks about for each type, for the notice above the review. */
export const PROJECT_ASKS: Record<ProjectType, string> = {
  website: "pages, features, hosting and devices",
  app: "platforms, log-in, store listing and admin",
  store: "products, payment methods, shipping and returns",
  landing: "the one action a visitor should take",
};

/** The noun used in client questions: "What should this app achieve...". */
export function projectNoun(types: ProjectType[] | undefined): string {
  if (!types || types.length !== 1) return "website";
  return { website: "website", app: "app", store: "online store", landing: "landing page" }[types[0]];
}

export const PROJECT_TYPES: ProjectType[] = ["website", "app", "store", "landing"];

/** A project-type choice from outside (the API body): known types only, each once, in a fixed order. Null if none. */
export function chosenTypes(v: unknown): ProjectType[] | null {
  if (!Array.isArray(v)) return null;
  const picked = PROJECT_TYPES.filter((t) => v.includes(t));
  return picked.length ? picked : null;
}

export const PROJECT_LABEL: Record<ProjectType, string> = {
  website: "Website",
  app: "Mobile app",
  store: "Online store",
  landing: "Landing page",
};

const APP_RE = W(
  "mobile app|mobile apps|android app|ios app|iphone app|app for (?:android|ios|iphone)|play ?store|app ?store|flutter|react native|(?:an|our|ek|the|my|a mobile|new) app|app (?:chahiye|banana|banwana|bana do|banake)|mobile application|android application|ios application|मोबाइल ऐप|ऐप",
);
const STORE_RE = W(
  "online store|online shop|e-?commerce|shopify|woocommerce|online (?:boutique|dukaan|dukan)|sell (?:our |my )?(?:products |items |clothes |jewell?e?ry |sarees )?online|add to cart|(?:like|jaisa|jaisi|jaise)\\s+(?:amazon|flipkart|meesho|myntra|nykaa)|(?:amazon|flipkart|meesho|myntra)\\s+(?:jaisa|jaisi|jaise|type|style)|ऑनलाइन (?:स्टोर|दुकान)",
);
const LANDING_RE = W("landing page|lead page|squeeze page|लैंडिंग पेज");
const WEBSITE_RE = W("website|web ?site|websites|site|web ?app|portal|portfolio|blog|वेबसाइट|साइट");

/** Project types named in the client's text, in a fixed order. Website when nothing else is named. */
/** "No ecommerce", "we don't need an app", "online store nahi chahiye": a type the client rules out is not detected. */
const RULED_OUT =
  /(?<![\p{L}\p{M}])(?:no|not|without|don'?t\s+(?:want|need)|do\s+not\s+(?:want|need))\s+(?:an?\s+|any\s+)?(?:e-?commerce|online\s+(?:store|shop|selling|sales|ordering)|cart|checkout|(?:mobile\s+)?apps?)(?![\p{L}\p{M}])|(?:e-?commerce|online\s+(?:store|shop)|(?:mobile\s+)?app)\s+(?:nahi|nahin|mat|नहीं)/giu;

export function detectTypes(raw: string): ProjectType[] {
  const text = raw.replace(RULED_OUT, " ");
  const out: ProjectType[] = [];
  const store = STORE_RE.test(text);
  const landing = !store && LANDING_RE.test(text);
  if (store) out.push("store");
  if (landing) out.push("landing");
  // A store or landing page is a kind of website: "website" is only added when neither is named.
  if (!store && !landing && WEBSITE_RE.test(text)) out.push("website");
  if (APP_RE.test(text)) out.push("app");
  return out.length ? out : ["website"];
}

/** Each type's decisions, with the priority they have for that type. */
const SETS: Record<ProjectType, [SlotId, Priority][]> = {
  website: SLOTS.map((s) => [s.id, s.priority]),
  app: [
    ["goal", 1],
    ["platforms", 1],
    ["pages", 1],
    ["features", 1],
    ["budget", 1],
    ["deadline", 1],
    ["accounts", 2],
    ["content", 2],
    ["design", 2],
    ["backend", 2],
    ["storeListing", 2],
    ["done", 2],
    ["languages", 3],
    ["revisions", 3],
  ],
  store: [
    ["goal", 1],
    ["products", 1],
    ["payments", 1],
    ["shipping", 1],
    ["budget", 1],
    ["deadline", 1],
    ["pages", 2],
    ["features", 2],
    ["content", 2],
    ["design", 2],
    ["done", 2],
    ["hosting", 2],
    ["policies", 3],
    ["devices", 3],
    ["languages", 3],
    ["revisions", 3],
  ],
  landing: [
    ["goal", 1],
    ["cta", 1],
    ["pages", 1],
    ["budget", 1],
    ["deadline", 1],
    ["features", 2],
    ["content", 2],
    ["design", 2],
    ["done", 2],
    ["hosting", 2],
    ["devices", 3],
    ["languages", 3],
    ["revisions", 3],
  ],
};

/** The decisions for these project types: the union, each at its highest priority, sorted by priority. */
export function slotsFor(types: ProjectType[] | undefined): SlotDef[] {
  const ts = types && types.length ? types : (["website"] as ProjectType[]);
  if (ts.length === 1 && ts[0] === "website") return SLOTS;
  const prio = new Map<SlotId, Priority>();
  const order: SlotId[] = [];
  for (const t of ts)
    for (const [id, p] of SETS[t]) {
      if (!prio.has(id)) order.push(id);
      prio.set(id, Math.min(prio.get(id) ?? 3, p) as Priority);
    }
  return order
    .map((id, k) => ({ def: { ...SLOT_BY_ID[id], priority: prio.get(id)! }, k }))
    .sort((a, b) => a.def.priority - b.def.priority || a.k - b.k)
    .map((x) => x.def);
}

const PLATFORM_RE = W("android|ios|iphone|ipad|both platforms|play ?store|app ?store|एंड्रॉइड|आईफोन");
const LOGIN_RE = W("log ?in|login|sign ?up|signup|sign in|register|registration|accounts?|otp|profiles?|लॉगिन");
const LISTING_RE = W("play ?store|app ?store|publish|developer account|listing|upload (?:it|the app)");
const BACKEND_RE = W("admin|admin panel|dashboard|backend|back-end|server|database|api|cloud|firebase");
const PAYMENT_RE = W("upi|gpay|google pay|phonepe|paytm|razorpay|stripe|cards?|cash on delivery|cod|net ?banking|payments?|pay|prepaid");
const SHIP_RE = W("delivery|deliver|delivers|shipping|ship|ships|courier|pick ?up|pickup|dispatch|all india|pan india|across india|डिलीवरी");
const POLICY_RE = W("returns?|refunds?|exchanges?|cancellations?|return policy|replacement");
const PRODUCT_RE = W("products?|items?|skus?|catalog(?:ue)?|categor(?:y|ies)|collections?|sarees|clothes|jewell?e?ry|candles|handmade|प्रोडक्ट");
const CTA_RE = W("sign ?up|register|book a (?:call|demo|slot|consultation)|download|enquir(?:e|y)|inquir(?:e|y)|get a quote|whatsapp us|call us|join|subscribe|waitlist|wait-list|leads?|contact us");

/** "Platforms: Android and iPhone (iOS)" from the client's words, or the cleaned sentence. */
function platformStatement(q: string): string {
  const names: string[] = [];
  if (/android|play ?store|एंड्रॉइड/i.test(q)) names.push("Android");
  if (/ios|iphone|ipad|app ?store|आईफोन/i.test(q)) names.push("iPhone (iOS)");
  if (!names.length && /both platforms/i.test(q)) names.push("Android", "iPhone (iOS)");
  return names.length ? `Platforms: ${names.join(" and ")}` : cleanClause(q);
}

/** A second decision settled by the same quote. The statement is the client's own sentence, so it says nothing the quote does not. */
/** A feature line that only says how customers pay or how orders travel (no cart, search, log-in...). */
const OTHER_FEATURE_RE = W("cart|checkout|wishlist|search|filter|log ?in|login|sign ?up|account|track|tracking|reviews?|ratings?|whatsapp|chat|form|booking|book|coupon|discount|gift|notification|newsletter|blog|compare|size chart|catalog(?:ue)?");
function onlyPayOrShip(q: string): boolean {
  return (PAYMENT_RE.test(q) || SHIP_RE.test(q)) && !OTHER_FEATURE_RE.test(q);
}

/** "Cash on delivery" names a payment method, not shipping. */
const noCod = (q: string) => q.replace(/cash on delivery|pay(?:ment)? on delivery/giu, "");

const copy = (i: Item, slot: SlotId, tag: string): Item => ({
  ...i,
  id: `${i.id}-${tag}`,
  slot,
  statement: slot === "platforms" ? platformStatement(i.quote) : storeStatement(slot, i.quote) ?? cleanClause(i.quote),
});

/**
 * Move each verified website decision to the decision this project type uses.
 * A quote can settle more than one decision ("pay by UPI and pick up" is a payment and a shipping answer),
 * so it may be copied; the quote and its checks never change.
 */
export function retarget(items: Item[], types: ProjectType[] | undefined): Item[] {
  const ts = new Set<ProjectType>(types && types.length ? types : ["website"]);
  if (ts.size === 1 && ts.has("website")) return items;
  const active = new Set(slotsFor([...ts]).map((s) => s.id));
  const out: Item[] = [];
  const push = (i: Item) => {
    if (active.has(i.slot) && !out.some((o) => o.slot === i.slot && o.start === i.start && o.end === i.end)) out.push(i);
  };
  for (const i of items) {
    const q = i.quote;
    if (ts.has("app")) {
      // "Works on phones" says nothing about Android or iPhone, so only a quote that names a platform moves.
      if (i.slot === "devices" && !active.has("devices")) {
        if (PLATFORM_RE.test(q)) push({ ...i, slot: "platforms", statement: platformStatement(q) });
      }
      else if (i.slot === "hosting" && !active.has("hosting")) push({ ...i, slot: LISTING_RE.test(q) ? "storeListing" : "backend" });
      else push(i);
      if (i.slot !== "devices" && PLATFORM_RE.test(q)) push(copy(i, "platforms", "pf"));
      if (i.slot !== "hosting" && LOGIN_RE.test(q) && i.slot !== "goal") push(copy(i, "accounts", "ac"));
      if (i.slot !== "hosting" && LISTING_RE.test(q)) push(copy(i, "storeListing", "sl"));
      if (i.slot !== "hosting" && BACKEND_RE.test(q) && i.slot !== "goal") push(copy(i, "backend", "be"));
    } else if (ts.has("store") && i.slot === "features" && onlyPayOrShip(q)) {
      // "Customers pay by UPI" in an online store is the Payment decision, not a second feature line.
    } else push(i);
    if (ts.has("store")) {
      if (i.values.payment || PAYMENT_RE.test(q)) push(copy(i, "payments", "pm"));
      if (i.values.fulfilment || SHIP_RE.test(noCod(q))) push(copy(i, "shipping", "sh"));
      if (POLICY_RE.test(q)) push(copy(i, "policies", "po"));
      if (PRODUCT_RE.test(q) && i.slot !== "budget") push(copy(i, "products", "pr"));
    }
    if (ts.has("landing") && (i.slot === "goal" || i.slot === "features") && CTA_RE.test(q)) push(copy(i, "cta", "ct"));
  }
  return out.sort((a, b) => a.start - b.start);
}

/** Patterns that find each type's own decisions in a clause (the rule check for these slots). */
const TYPE_RULES: Record<Exclude<ProjectType, "website">, [SlotId, { test: (t: string) => boolean }][]> = {
  app: [
    ["platforms", PLATFORM_RE],
    ["accounts", LOGIN_RE],
    ["storeListing", LISTING_RE],
    ["backend", BACKEND_RE],
  ],
  store: [
    ["products", PRODUCT_RE],
    ["payments", PAYMENT_RE],
    ["shipping", { test: (t: string) => SHIP_RE.test(noCod(t)) }],
    ["policies", POLICY_RE],
  ],
  landing: [["cta", CTA_RE]],
};

const PAY_METHODS = ["UPI", "card", "cash on delivery", "COD", "net banking", "Razorpay", "Paytm", "Google Pay", "PhonePe", "Stripe"];

/**
 * "Budget 1.2 lakh, around 200 products, razorpay payments, shipping all over india" settles three store decisions
 * in one clause. Each decision gets its own short statement; the quote stays the whole clause. Null when there is
 * nothing specific to say (the client's clause is then shown), and for Devanagari, where the clause itself reads best.
 */
function storeStatement(slot: SlotId, text: string): string | null {
  if (/[\u0900-\u097F]/.test(text)) return null;
  if (slot === "products") {
    const m = /(?<![\p{L}\p{N}])(around|about|approx\.?|approximately|~|over|more than|up ?to)?\s*(\d[\d,]*)\s*\+?\s*(?:products|items|SKUs|designs)(?![\p{L}])/iu.exec(text);
    if (!m) return null;
    const lead = m[1] ? (/over|more than/i.test(m[1]) ? "Over " : /up ?to/i.test(m[1]) ? "Up to " : "About ") : "";
    return `${lead}${m[2]} products`;
  }
  if (slot === "payments") {
    if (EXCLUDE_RE.test(text)) return null;
    const ms = PAY_METHODS.filter((p) => new RegExp(`(?<![\\p{L}])${p}(?![\\p{L}])`, "iu").test(text)).filter((p, _, all) => !(p === "COD" && all.includes("cash on delivery")));
    return ms.length ? `Payment by ${ms.length > 1 ? `${ms.slice(0, -1).join(", ")} and ${ms[ms.length - 1]}` : ms[0]}` : null;
  }
  if (slot === "shipping") {
    const free = /free (?:shipping|delivery) (?:above|over|on orders (?:above|over))\s*(?:₹|rs\.?\s*)?(\d[\d,]*\d|\d)/i.exec(text);
    if (free) return `Free shipping above ₹${free[1]}`;
    const m = /(?:ship(?:ping)?|deliver(?:y|ies)?|courier)\s+(?:all over|across|within|throughout|pan)\s+([\p{L} ]{2,30}?)(?=[,.;!]|$)/iu.exec(text);
    return m ? `Shipping across ${m[1].trim().replace(/^india$/i, "India")}` : null;
  }
  if (slot === "policies") {
    const m = /(returns?|refunds?|exchanges?)\s+(?:within|in|upto|up to)\s+(\d+)\s+days?/i.exec(text);
    if (m) return `${m[1].charAt(0).toUpperCase()}${m[1].slice(1).toLowerCase()} within ${m[2]} days`;
  }
  return null;
}

/**
 * The rule check for the type's own decisions: a client sentence that names a platform, a log-in,
 * a store listing, products, payment, shipping, returns or the main action becomes a requirement,
 * quoted word for word. `note` marks them for confirmation when the AI did not propose them.
 */
export function typeRuleItems(text: string, ranges: [number, number][], types: ProjectType[] | undefined, now?: Date, note?: string): Item[] {
  const out: Item[] = [];
  const ts = (types ?? []).filter((t): t is Exclude<ProjectType, "website"> => t !== "website");
  if (!ts.length) return out;
  for (const c of splitClauses(text, ranges)) {
    for (const t of ts)
      for (const [slot, re] of TYPE_RULES[t]) {
        if (!re.test(c.text) || out.some((o) => o.slot === slot && o.start === c.start)) continue;
        const condition = OPTIONAL_RE.test(c.text) ? "optional" : CONDITIONAL_RE.test(c.text) ? "conditional" : "none";
        out.push({
          id: `t${c.start}-${slot}`,
          slot,
          statement: slot === "platforms" ? platformStatement(c.text) : storeStatement(slot, c.text) ?? cleanClause(c.text),
          quote: c.text,
          start: c.start,
          end: c.end,
          polarity: EXCLUDE_RE.test(c.text) ? "exclude" : "include",
          condition,
          source: "rules",
          values: extractValues(c.text, now),
          checks: note ? [note] : [],
        });
      }
  }
  return out;
}

/** Add type rule items for decisions that no requirement covers yet. */
export function withTypeRules(items: Item[], extra: Item[]): Item[] {
  const covered = new Set(items.map((i) => i.slot));
  const add = extra.filter((e) => !covered.has(e.slot));
  return add.length ? [...items, ...add].sort((a, b) => a.start - b.start) : items;
}

/** Vague words follow their decision ("works on all devices" is about platforms for an app). */
export function retargetVague(vague: VagueHit[], types: ProjectType[] | undefined): VagueHit[] {
  const active = new Set(slotsFor(types).map((s) => s.id));
  return vague
    .map((v) => (!active.has(v.slot) && v.slot === "devices" && active.has("platforms") ? { ...v, slot: "platforms" as SlotId } : v))
    .filter((v) => active.has(v.slot));
}

/** Work outside the product. Each entry: what it is, and the pattern that finds it. */
const OUT_OF_SCOPE: [string, RegExp][] = [
  ["Logo design", WG("लोगो (?:भी )?(?:बना|बनाना|बनवाना|डिज़ाइन|डिजाइन)|नया लोगो|(?:design|create|make|need|want|banao|bana do|bana dena|banwana)\\s+(?:us\\s+)?(?:a |an |our |the |ek |new |a new )?logo|logo (?:design|banana|bana do|bhi bana|bhi banana)|new logo|logo banwana")],
  [
    "Social media management",
    WG(
      "(?:इंस्टाग्राम|फेसबुक|सोशल मीडिया) (?:पेज )?(?:भी )?(?:संभाल|चला|मैनेज)|(?:manage|handle|run|grow|post on|posting on|chala do|chalana)\\s+(?:our |my |the )?(?:instagram|facebook|social media|insta|youtube)(?: (?:page|account|handle))?|social media (?:posts?|management|marketing|handling|content)|instagram (?:posts?|reels?|marketing)|reels",
    ),
  ],
  ["Paid ads and marketing", WG("google ads|facebook ads|meta ads|instagram ads|run ads|paid ads|ad campaigns?|digital marketing")],
  ["Ongoing SEO", WG("monthly seo|seo every month|seo (?:retainer|package|services) (?:every|per) month")],
  ["Print design", WG("visiting cards?|business cards?|brochures?|pamphlets?|flyers?|letterheads?")],
  ["Video production", WG("(?:make|edit|shoot|create)\\s+(?:a |an |our )?(?:promo |promotional |short )?videos?|video editing|video shoot")],
];

/** Requests outside the product, each with the sentence it sits in. Only the client's lines count. */
export function findOutOfScope(text: string, inClient: (s: number, e: number) => boolean = () => true): OutOfScope[] {
  const out: OutOfScope[] = [];
  for (const [what, re] of OUT_OF_SCOPE) {
    re.lastIndex = 0;
    let m: RegExpExecArray | null;
    while ((m = re.exec(text))) {
      if (!inClient(m.index, m.index + m[0].length)) continue;
      const s = sentenceAround(text, m.index, m.index + m[0].length);
      if (!s) continue;
      if (out.some((o) => o.what === what && o.start === s.start)) continue;
      out.push({ what, start: s.start, end: s.end, text: s.text });
    }
  }
  return out.sort((a, b) => a.start - b.start);
}

/**
 * Drop requirements that are mostly the out-of-scope request (a design item "design a new logo").
 * An item is dropped only if out-of-scope words make up at least half of its quote, so a goal such as
 * "we need a website for our cafe and also a new logo" stays.
 */
export function withoutOutOfScope(items: Item[], oos: OutOfScope[]): Item[] {
  if (!oos.length) return items;
  return items.filter((i) => {
    if (!oos.some((o) => i.start < o.end && i.end > o.start)) return true;
    // Asking for a new logo is not a design reference: it never settles the design decision.
    const logo = OUT_OF_SCOPE[0][1];
    logo.lastIndex = 0;
    if (i.slot === "design" && logo.test(i.quote)) return false;
    let covered = 0;
    for (const [, re] of OUT_OF_SCOPE) {
      re.lastIndex = 0;
      for (const m of i.quote.matchAll(re)) covered += m[0].length;
    }
    return covered / Math.max(1, i.quote.length) < 0.5;
  });
}
