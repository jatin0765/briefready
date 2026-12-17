import { toHindi } from "./hi-text";

/** Language of the questions; the message to the client is written in it. */
export type MessageLang = "en" | "hinglish" | "hindi";

const WORDS = {
  en: { greeting: "Hi! Thanks for reaching out. Before we share a quote, could you help us with a few details?", signoff: "Thank you!" },
  hinglish: { greeting: "Hi! Message ke liye thanks. Quote bhejne se pehle kuch details bata dijiye:", signoff: "Thank you!" },
  hindi: { greeting: "नमस्ते! संपर्क करने के लिए धन्यवाद। कोटेशन भेजने से पहले कृपया कुछ बातें बता दीजिए:", signoff: "धन्यवाद!" },
} as const;

const joinList = (xs: string[], and: string) => (xs.length < 2 ? xs.join("") : `${xs.slice(0, -1).join(", ")} ${and} ${xs[xs.length - 1]}`);

/** The distinct kinds of out-of-scope work, from brief rows such as "Logo design, Social media management". */
export function scopeKinds(outOfScope: { what: string }[]): string[] {
  return [...new Set(outOfScope.flatMap((o) => o.what.split(", ")))];
}

/**
 * One line telling the client which requested work is not part of this quote, so it is settled before
 * the price is sent rather than argued about after it. Empty when nothing was out of scope.
 */
export function scopeNote(kinds: string[], lang: MessageLang): string {
  if (!kinds.length) return "";
  if (lang === "hindi") return `ध्यान दें: ${joinList(kinds.map(toHindi), "और")} इस कोटेशन में शामिल नहीं ${kinds.length > 1 ? "हैं" : "है"}। ज़रूरत हो तो इसका अलग कोटेशन भेज देंगे।`;
  const list = joinList(
    kinds.map((k) => k.toLowerCase()),
    "and",
  );
  if (lang === "hinglish") return `Ek baat: ${list} is quote mein shaamil nahi ${kinds.length > 1 ? "hain" : "hai"}. Chahiye to iska alag quote bhej denge.`;
  return `Please note: ${list} ${kinds.length > 1 ? "are" : "is"} not part of this quote. We can quote ${kinds.length > 1 ? "them" : "it"} separately if you need ${kinds.length > 1 ? "them" : "it"}.`;
}

/** The full message to the client: greeting, numbered questions, the scope note when there is one, sign-off. */
export function clientMessage(questions: string[], lang: MessageLang, kinds: string[] = []): string {
  const qs = questions.filter((q) => q.trim()).map((q, i) => `${i + 1}. ${q}`);
  const note = scopeNote(kinds, lang);
  return [WORDS[lang].greeting, qs.join("\n"), note, WORDS[lang].signoff].filter(Boolean).join("\n\n");
}
