/**
 * Clean pasted text before review. Only HTML is changed (from an e-mail or web page copied as code):
 * tags are removed and line breaks kept, so the review quotes plain words. Ordinary text, including
 * text with a "<" or ">" in it, is returned exactly as pasted.
 */
const TAG = /<\/?(?:p|div|br|span|b|i|u|strong|em|ul|ol|li|table|tbody|tr|td|th|a|h[1-6]|font|section|article|header|footer|blockquote|script|style|html|body|head|meta)\b[^>]*>/i;

const ENTITIES: Record<string, string> = { "&amp;": "&", "&lt;": "<", "&gt;": ">", "&quot;": '"', "&#39;": "'", "&apos;": "'", "&nbsp;": " ", "&rsquo;": "’", "&lsquo;": "‘", "&rdquo;": "”", "&ldquo;": "“", "&ndash;": "–", "&mdash;": "—", "&#8377;": "₹" };

export function looksLikeHtml(s: string): boolean {
  return TAG.test(s);
}

export function cleanPaste(s: string): { text: string; changed: boolean } {
  if (!looksLikeHtml(s)) return { text: s, changed: false };
  const text = s
    .replace(/<(script|style|head)\b[^>]*>[\s\S]*?<\/\1>/gi, "")
    .replace(/<br\s*\/?>/gi, "\n")
    .replace(/<\/(?:p|div|li|h[1-6]|tr|blockquote|section|article)>/gi, "\n")
    .replace(/<li\b[^>]*>/gi, "- ")
    .replace(/<[^>]+>/g, "")
    .replace(/&(?:amp|lt|gt|quot|apos|nbsp|rsquo|lsquo|rdquo|ldquo|ndash|mdash|#39|#8377);/g, (m) => ENTITIES[m] ?? m)
    .replace(/[ \t]+\n/g, "\n")
    .replace(/\n{3,}/g, "\n\n")
    .trim();
  return { text, changed: text !== s };
}
