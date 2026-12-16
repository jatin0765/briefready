import { normalize, normalizeQuote, type Normalized } from "./normalize";

export interface QuoteMatch {
  /** Start offset in the original text (inclusive, UTF-16 index). */
  start: number;
  /** End offset in the original text (exclusive, UTF-16 index). */
  end: number;
  /** The exact original text between start and end. */
  text: string;
}

/**
 * Find a model-provided quote in the original request.
 *
 * Matching is exact after normalisation (case, quote marks, dashes, spacing).
 * No fuzzy matching: if the words are not in the client's text, the item
 * cannot be Confirmed. When the quote occurs more than once, the occurrence
 * closest to `hintStart` (the model's offset) wins.
 */
export function findQuote(
  original: string,
  quote: string,
  hintStart?: number,
  pre?: Normalized,
): QuoteMatch | null {
  const needle = normalizeQuote(quote);
  if (needle.length < 2) return null;

  const hay = pre ?? normalize(original);
  const hits: number[] = [];
  let from = 0;
  while (true) {
    const idx = hay.text.indexOf(needle, from);
    if (idx === -1) break;
    // Only accept matches on word boundaries so "cake" does not match inside "cakes"
    // unless the quote itself ends mid-word in the original.
    if (isBoundary(hay.text, idx, idx + needle.length)) hits.push(idx);
    from = idx + 1;
  }
  if (hits.length === 0) return null;

  let best = hits[0];
  if (hintStart !== undefined && hits.length > 1) {
    best = hits.reduce((a, b) =>
      Math.abs(hay.map[b] - hintStart) < Math.abs(hay.map[a] - hintStart) ? b : a,
    );
  }

  const start = hay.map[best];
  const lastNormIdx = best + needle.length - 1;
  const lastOrigIdx = hay.map[lastNormIdx];
  // End = just after the original character that produced the last normalised char.
  const end = lastOrigIdx + charLengthAt(original, lastOrigIdx);
  return { start, end, text: original.slice(start, end) };
}

function isWordChar(c: string | undefined): boolean {
  return c !== undefined && /[\p{L}\p{N}\p{M}]/u.test(c);
}

function isBoundary(text: string, start: number, end: number): boolean {
  const before = text[start - 1];
  const first = text[start];
  const last = text[end - 1];
  const after = text[end];
  const leftOk = !(isWordChar(before) && isWordChar(first));
  const rightOk = !(isWordChar(last) && isWordChar(after));
  return leftOk && rightOk;
}

function charLengthAt(s: string, i: number): number {
  const cp = s.codePointAt(i);
  return cp !== undefined && cp > 0xffff ? 2 : 1;
}
