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
  { pattern: "quickly|asap|as soon as possible|urgent(?:ly)?|soon|jaldi|jldi|turant|at the earliest", slot: "deadline", needs: "date" },
  // Pages and scope size
  { pattern: "simple|basic|small|minimal|clean and simple|chhota|chota|simple sa|simple si", slot: "pages", needs: "count" },
  // Design
  { pattern: "modern|sleek|attractive|beautiful|professional(?:-| )looking|premium|fancy|stylish|trendy|cool|accha dikhne wala|achha dikhne wala|mast", slot: "design", needs: "reference" },
  // Budget
  { pattern: "flexible|negotiable|reasonable|affordable|cheap|low cost|kam budget|budget friendly|budget-friendly|let'?s discuss|we can discuss|dekh lenge", slot: "budget", needs: "amount" },
  // Features
  { pattern: "user[- ]friendly|easy to use|seamless|smooth|all features|everything|etc\\.?|and so on", slot: "features", needs: "decision" },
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
        if (!/budget|price|cost|pay|rate|charges?|paisa|paise|rs|₹/.test(near)) continue;
      }
      if (t.slot === "pages") {
        const next = text.slice(end, end + 20).toLowerCase();
        if (/^\s*(?:seo|features?|functionality|forms?|contact form|info|information|details|maintenance|support|analytics|hosting|setup|training|changes|edits|animations?|integrations?|admin|dashboard|booking|payments?|chatbot|search)\b/.test(next)) continue;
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

/** Words that mark something as not wanted (English and Hinglish). */
export const EXCLUDE_RE =
  /(?<![\p{L}\p{M}])(?:no|don'?t|do not|without|nahi|nahin|nhi|mat|skip|exclude|excluding|except|not (?:needed|required|wanted|necessary|interested|planned)|(?:doesn'?t|does not|not) (?:want|need|require|include|add)|not (?:\p{L}+ ){0,2}(?:needed|required|wanted|necessary))(?![\p{L}\p{M}])/iu;

/** Words that make a requirement optional or conditional. */
export const OPTIONAL_RE =
  /(?<![\p{L}\p{M}])(?:maybe|perhaps|optional|optionally|if possible|nice to have|could also|might|later|in future|future me|baad me|ho sake to|ho sake toh|if budget allows)(?![\p{L}\p{M}])/iu;
export const CONDITIONAL_RE = /(?<![\p{L}\p{M}])(?:if|unless|agar|depending on|depends on)(?![\p{L}\p{M}])/iu;
