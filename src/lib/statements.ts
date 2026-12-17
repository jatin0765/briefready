/**
 * Requirement statements in the client's language.
 *
 * The rule templates write statements such as "Budget: about ₹40,000" in English. For a request
 * written in Hinglish or in Hindi, the review shows the same statement in that language
 * ("Budget: lagbhag ₹40,000", "बजट: लगभग ₹40,000"). The statement is rebuilt from the values
 * found in the quote itself, so it can say nothing the client did not write. A statement with no
 * template (the client's own sentence) is left as it is, since it already is in their words.
 */
import { formatINR } from "./format";
import { hasDevanagari } from "./hindi";
import { cleanClause } from "./rules";
import type { Item } from "./types";
import { extractValues, CEILING_RE, toNumber } from "./values";

export type RequestLang = "en" | "hinglish" | "hi";

const HINGLISH_WORDS =
  /(?<![\p{L}])(?:hai|hain|chahiye|chahie|nahi|nahin|nhi|ke liye|ki|ka|ke|ko|se|mein|me|bhi|tak|kar|karo|karna|hum|humein|hame|hamein|mujhe|apne|apni|hamara|hamari|humari|wala|wali|sab|kuch|abhi|jaldi|bhai|yaar|aur|koi|kitne|kab|pe|par|ho|hona|hoga|chalega|dena|dikhe|sakte|sake|sakein|banana|banani|banwani|thoda|ekdum)(?![\p{L}])/giu;

/** The language the client wrote in: Hindi (Devanagari), Hinglish (Hindi in Latin letters) or English. */
export function requestLang(text: string): RequestLang {
  const letters = text.match(/\p{L}/gu)?.length ?? 0;
  const dev = text.match(/[\u0900-\u097F]/g)?.length ?? 0;
  if (letters && dev / letters > 0.3) return "hi";
  const words = text.match(/[\p{L}']+/gu)?.length ?? 0;
  const hing = text.match(HINGLISH_WORDS)?.length ?? 0;
  return words && hing >= 3 && hing / words >= 0.08 ? "hinglish" : "en";
}

const MONTH = {
  hinglish: ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"],
  hi: ["जनवरी", "फ़रवरी", "मार्च", "अप्रैल", "मई", "जून", "जुलाई", "अगस्त", "सितंबर", "अक्टूबर", "नवंबर", "दिसंबर"],
};

const W = {
  hinglish: {
    budget: "Budget", about: "lagbhag", upto: "tak", live: "Live", by: "tak", noYear: "saal nahi bataya", needed: "Chahiye", within: "mein",
    days: "din", weeks: "hafte", months: "mahine", pages: "pages", page: "Page", onePage: "Ek page ki site", blog: "Blog",
    and: "aur", noPayment: "Online payment nahi chahiye", payment: "Payment", pickup: "Order dukaan se pickup", delivered: "Order ki delivery customer tak",
    phones: "Phone pe achhe se chale", allDevices: "Phone, tablet aur computer, sab pe chale", languages: "Bhashayein", logo: "Logo pehle se hai", platforms: "Platforms",
  },
  hi: {
    budget: "बजट", about: "लगभग", upto: "तक", live: "लाइव", by: "तक", noYear: "साल नहीं बताया", needed: "चाहिए", within: "में",
    days: "दिन", weeks: "हफ़्ते", months: "महीने", pages: "पेज", page: "पेज", onePage: "एक पेज की साइट", blog: "ब्लॉग",
    and: "और", noPayment: "ऑनलाइन पेमेंट नहीं चाहिए", payment: "पेमेंट", pickup: "ऑर्डर दुकान से पिकअप", delivered: "ऑर्डर की डिलीवरी ग्राहक तक",
    phones: "फ़ोन पर अच्छे से चले", allDevices: "फ़ोन, टैबलेट और कंप्यूटर, सब पर चले", languages: "भाषाएँ", logo: "लोगो पहले से है", platforms: "प्लेटफ़ॉर्म",
  },
};

const LANGS: [RegExp, string, string][] = [
  [/english|अंग्रेज़ी|अंग्रेजी|इंग्लिश/i, "English", "अंग्रेज़ी"],
  [/hindi|हिंदी|हिन्दी/i, "Hindi", "हिंदी"],
  [/marathi|मराठी/i, "Marathi", "मराठी"],
  [/gujarati|गुजराती/i, "Gujarati", "गुजराती"],
  [/punjabi|पंजाबी/i, "Punjabi", "पंजाबी"],
  [/bengali|बंगाली/i, "Bengali", "बंगाली"],
  [/tamil|तमिल/i, "Tamil", "तमिल"],
  [/telugu|तेलुगु/i, "Telugu", "तेलुगु"],
];

const cap = (s: string) => s.charAt(0).toUpperCase() + s.slice(1);

/** The statement in the client's language, or null when no template applies (the statement then stays as it is). */
export function statementIn(item: Item, lang: RequestLang, now?: Date): string | null {
  if (lang === "en" || item.source === "user") return null;
  const w = W[lang];
  const q = item.quote;
  const v = extractValues(q, now);
  const list = (xs: string[]) => (xs.length > 1 ? `${xs.slice(0, -1).join(", ")} ${w.and} ${xs[xs.length - 1]}` : xs[0]);
  switch (item.slot) {
    case "budget":
      if (v.amounts.length >= 2) return `${w.budget}: ${formatINR(Math.min(...v.amounts))}–${formatINR(Math.max(...v.amounts))}`;
      if (v.amounts.length === 1 && CEILING_RE.test(q)) return `${w.budget}: ${formatINR(v.amounts[0])} ${w.upto}`;
      if (v.amounts.length === 1) return `${w.budget}: ${w.about} ${formatINR(v.amounts[0])}`;
      return null;
    case "deadline": {
      if (v.dates.length) {
        const d = v.dates[0];
        const [y, m, day] = d.iso.split("-").map(Number);
        const when = d.hasDay === false ? `${MONTH[lang][m - 1]}` : `${day} ${MONTH[lang][m - 1]}`;
        return d.hasYear ? `${w.live}: ${when} ${y} ${w.by}` : `${w.live}: ${when} ${w.by} (${w.noYear})`;
      }
      const dur = v.durations.map((x) => /(\d+|[a-z]+)\s*(day|din|week|hafte|hafton|month|mahine|mahino)/i.exec(x.replace(/^(?:within|in|under)\s+/i, ""))).find(Boolean);
      if (dur) {
        const unit = /day|din/i.test(dur[2]) ? w.days : /week|hafte|hafton/i.test(dur[2]) ? w.weeks : w.months;
        const k = /^(?:a|an)$/i.test(dur[1]) ? 1 : toNumber(dur[1].toLowerCase());
        if (Number.isFinite(k) && k > 0) return `${w.needed}: ${k} ${unit} ${w.within}`;
      }
      return null;
    }
    case "pages": {
      const names = v.pageNames.map(cap);
      const range = /(\d+)\s*(?:-|–|to)\s*(\d+)\s*(?:pages?|पेज)/i.exec(q);
      if (range) return `${range[1]}–${range[2]} ${w.pages}`;
      if (v.counts.length && /blog|ब्लॉग/i.test(q)) return `${w.blog}, ${v.counts[0]} ${w.pages}`;
      if (v.counts.length === 1 && v.counts[0] === 1 && !names.length) return w.onePage;
      if (v.counts.length && names.length) return `${v.counts[0]} ${w.pages}: ${names.join(", ")}`;
      if (v.counts.length && !names.length) return `${v.counts[0]} ${w.pages}`;
      // Page names without a count: the client's own sentence says it best (a list could drop a page
      // the finder does not know, or one the client ruled out).
      return names.length ? cleanClause(q) : null;
    }
    case "devices":
      if (/responsive|all devices|sab device|सभी डिवाइस/i.test(q)) return w.allDevices;
      if (/mobile|phone|मोबाइल|फ़ोन|फोन/i.test(q)) return w.phones;
      return null;
    case "languages": {
      const ls = LANGS.filter(([re]) => re.test(q)).map(([, en, hi]) => (lang === "hi" ? hi : en));
      return ls.length ? `${w.languages}: ${ls.join(", ")}` : null;
    }
    case "features": {
      if (item.polarity === "exclude" && v.payment) return w.noPayment;
      if (v.payment && !v.commerce) {
        const methods = ["UPI", "card", "cash on delivery", "Razorpay", "Paytm", "Google Pay", "PhonePe"].filter((m) => new RegExp(`\\b${m}\\b`, "i").test(q) || (m === "UPI" && /यूपीआई/.test(q)));
        if (methods.length) {
          const extra = /pick ?up|पिकअप/i.test(q) ? `; ${w.pickup}` : /deliver|डिलीवरी/i.test(q) && !/cash on delivery/i.test(q) ? `; ${w.delivered}` : "";
          return `${w.payment}: ${list(methods)}${extra}`;
        }
      }
      return null;
    }
    case "design":
      if (/logo|लोगो/i.test(q) && /have|ready|existing|already|hai|है|पहले से/i.test(q)) return w.logo;
      return null;
    case "platforms": {
      const ps: string[] = [];
      if (/android|play ?store|एंड्रॉइड/i.test(q)) ps.push("Android");
      if (/ios|iphone|ipad|app ?store|आईफोन/i.test(q)) ps.push("iPhone (iOS)");
      return ps.length ? `${w.platforms}: ${list(ps)}` : null;
    }
    default:
      return null;
  }
}

/** Every requirement of a Hinglish or Hindi request, with its statement in the client's language where a template applies. */
export function localizeStatements(items: Item[], lang: RequestLang, now?: Date): Item[] {
  if (lang === "en") return items;
  return items.map((i) => {
    const s = statementIn(i, lang, now);
    if (!s || s === i.statement) return i;
    return { ...i, statement: s, localized: true, aiStatement: i.source === "model" ? i.statement : undefined };
  });
}

export { hasDevanagari };
