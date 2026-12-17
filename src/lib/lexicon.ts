import type { SlotId, ValueKind, VagueHit } from "./types";

interface VagueTerm {
  /** Regex source, matched case-insensitively on word boundaries. */
  pattern: string;
  slot: SlotId;
  needs: ValueKind;
}

/**
 * Vague words and what settles each one. A vague word is resolved only by a
 * concrete value in the same slot: "quickly" needs a dated deadline, "simple"
 * needs a page count, "modern" needs a design reference, "flexible" budget
 * needs an amount. English and common Hinglish forms.
 */
export const VAGUE_TERMS: VagueTerm[] = [
  // Deadline
  { pattern: "quickly|asap|as soon as possible|urgent(?:ly)?|soon|jaldi|jldi|jaldi se jaldi|turant|fatafat|at the earliest|jitna jaldi ho sake|जल्दी से जल्दी|जल्दी|जल्द|तुरंत|फटाफट|अर्जेंट|agle mahine|agle hafte|अगले महीने|अगले हफ़्ते|अगले हफ्ते|next week|next month|this week|this month|coming week|coming month|timeline is flexible|flexible timeline|no fixed deadline|no rush|koi jaldi nahi|before diwali|by diwali|diwali se pehle|diwali tak|before christmas|by christmas|before valentine'?s day|before valentines|by valentine'?s day|before rakhi|before raksha bandhan|before navratri|christmas se pehle|christmas tak|before new year|by new year|new year se pehle|new year tak|before holi|holi se pehle|before eid|eid se pehle|before pongal|before onam|before navratri|before dussehra|before durga puja|before the wedding|शादी से पहले|होली से पहले|before the festive season|festive season|wedding season|दिवाली से पहले|दिवाली तक", slot: "deadline", needs: "date" },
  // Pages and scope size
  { pattern: "simple|basic|small|minimal|clean and simple|chhota|chota|chhoti|choti|simple sa|simple si|सिंपल सी|सिंपल सा|सिंपल|साधारण|छोटी|छोटा|बेसिक|jitne zaroori|jitne zaruri|jitne chahiye|जितने ज़रूरी|जितने जरूरी|जितने चाहिए|pages aap decide karo|pages aap dekh lo|whatever pages you think|whatever pages|pages are up to you|you decide the pages|पेज आप तय करें", slot: "pages", needs: "count" },
  // Design
  { pattern: "modern|sleek|attractive|beautiful|professional(?:-| )looking|premium|fancy|stylish|trendy|cool|accha dikhne wala|achha dikhne wala|acchi dikhne wali|achhi dikhne wali|mast|badhiya|badiya|sundar|jhakaas|मॉडर्न|आधुनिक|सुंदर|सुन्दर|आकर्षक|प्रीमियम|बढ़िया|अच्छी दिखने वाली|अच्छा दिखने वाला|स्टाइलिश", slot: "design", needs: "reference" },
  // Budget
  { pattern: "flexible|negotiable|reasonable|affordable|cheap|low cost|kam budget|kam paise|kam paison|sasta|sasti|depends on your quote|as per your quote|based on your quote|aapke quote ke hisaab se|jitna kam ho sake|budget friendly|budget-friendly|let'?s discuss|we can discuss|dekh lenge|baat kar lenge|baad me batayenge|baad mein batayenge|सस्ता|सस्ती|कम बजट|कम पैसे|बजट फ्लेक्सिबल|फ्लेक्सिबल|देख लेंगे|बात कर लेंगे|बाद में बताएंगे|बाद में बताएँगे", slot: "budget", needs: "amount" },
  // Features
  { pattern: "user[- ]friendly|easy to use|seamless|smooth|all features|everything|etc\\.?|and so on|sab kuch|sabkuch|saare features|सब कुछ|सारे फीचर्स|वगैरह|आदि|all the usual features|the usual features|usual features|standard features|all the features", slot: "features", needs: "decision" },
  // Devices
  { pattern: "all devices|works everywhere", slot: "devices", needs: "decision" },
];

const COMPILED = VAGUE_TERMS.map((t) => ({
  ...t,
  re: new RegExp(`(?<![\\p{L}\\p{N}\\p{M}])(?:${t.pattern})(?![\\p{L}\\p{N}\\p{M}])`, "giu"),
}));

/** Find vague words in the text. Overlapping hits keep the longest. */
export function findVague(text: string, allowed?: (start: number, end: number) => boolean): VagueHit[] {
  const hits: VagueHit[] = [];
  for (const t of COMPILED) {
    t.re.lastIndex = 0;
    let m: RegExpExecArray | null;
    while ((m = t.re.exec(text))) {
      const start = m.index;
      const end = start + m[0].length;
      if (allowed && !allowed(start, end)) continue;
      // "budget is flexible" context: only treat generic words as budget-vague near "budget"
      if (t.slot === "budget" && /^(flexible|reasonable|negotiable)$/i.test(m[0])) {
        const near = text.slice(Math.max(0, start - 40), end + 40).toLowerCase();
        if (!/budget|price|cost|pay|rate|charges?|paisa|paise|rs|₹|बजट|कीमत|पैसे|रुपये/.test(near)) continue;
      }
      if (t.slot === "pages") {
        const next = text.slice(end, end + 20).toLowerCase();
        if (/^\s*(?:seo|features?|functionality|forms?|contact form|info|information|details|maintenance|support|analytics|hosting|setup|training|changes|edits|animations?|integrations?|admin|dashboard|booking|payments?|chatbot|search)\b/.test(next)) continue;
      }
      // "next week" is only a vague deadline when it is about the deadline ("needed next month"),
      // not "the photographer will share photos next week".
      if (t.slot === "deadline" && /^(?:next|this|coming) (?:week|month)$/i.test(m[0])) {
        // Look only at the same sentence.
        const from = Math.max(text.lastIndexOf(".", start), text.lastIndexOf("\n", start), text.lastIndexOf("।", start)) + 1;
        const stops = [".", "\n", "।"].map((c) => text.indexOf(c, end)).filter((i) => i >= 0);
        const near = text.slice(from, stops.length ? Math.min(...stops) : text.length).toLowerCase();
        if (!/deadline|live|launch|ready|need it|needed|chahiye|tak|deliver|complete|finish|done|by |before /.test(near)) continue;
        if (/photo|content|text|send|share|logo|call|meeting|pay/.test(near)) continue;
      }
      if (t.slot === "deadline" && /^(fast|quick)$/i.test(m[0])) {
        const near = text.slice(end, end + 25).toLowerCase();
        // "fast loading" is about performance, not the deadline
        if (/^\s*(load|loading|website|site|speed)/.test(near)) continue;
      }
      hits.push({ id: `v${start}`, term: m[0], start, end, slot: t.slot, needs: t.needs });
    }
  }
  hits.sort((a, b) => a.start - b.start || b.end - a.end);
  const out: VagueHit[] = [];
  for (const h of hits) {
    const last = out[out.length - 1];
    if (last && h.start < last.end) continue;
    out.push(h);
  }
  return out;
}

/** Words that mark something as not wanted (English, Hinglish and Hindi). */
export const EXCLUDE_RE =
  /(?<![\p{L}\p{M}])(?:no|don'?t|do not|without|nahi|nahin|nhi|mat|nahi chahiye|zarurat nahi|zaroorat nahi|नहीं|नही|मत|बिना|ज़रूरत नहीं|जरूरत नहीं|skip|exclude|excluding|except|not (?:needed|required|wanted|necessary|interested|planned)|(?:doesn'?t|does not|not) (?:want|need|require|include|add)|not (?:\p{L}+ ){0,2}(?:needed|required|wanted|necessary))(?![\p{L}\p{M}])/iu;

/** Words that make a requirement optional or conditional. */
export const OPTIONAL_RE =
  /(?<![\p{L}\p{M}])(?:maybe|perhaps|optional|optionally|if possible|nice to have|could also|might|later|in future|future me|baad me|baad mein|ho sake to|ho sake toh|shayad|if budget allows|शायद|बाद में|हो सके तो|आगे चलकर)(?![\p{L}\p{M}])/iu;
export const CONDITIONAL_RE = /(?<![\p{L}\p{M}])(?:if|unless|agar|depending on|depends on|अगर|यदि)(?![\p{L}\p{M}])/iu;
