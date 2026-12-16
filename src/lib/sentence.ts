/** The sentence (or line) that contains [start, end), trimmed. */
export function sentenceAround(text: string, start: number, end: number): { start: number; end: number; text: string } | null {
  let s = start;
  while (s > 0 && !/[.!?।॥\n]/.test(text[s - 1])) s--;
  let e = end;
  while (e < text.length && !/[.!?।॥\n]/.test(text[e])) e++;
  while (s < e && /[\s"'“”]/.test(text[s])) s++;
  while (e > s && /[\s"'“”,]/.test(text[e - 1])) e--;
  const lead = /^(?:hi|hello|hey|hii+|namaste)\b[^,.!\n]{0,20}[,!]\s*/i.exec(text.slice(s, e));
  if (lead) s += lead[0].length;
  if (e <= s) return null;
  return { start: s, end: e, text: text.slice(s, e) };
}
