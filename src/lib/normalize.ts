/**
 * Text normalisation with an offset map back to the original text.
 *
 * Quotes from the model must be found in the client's original text.
 * Models often change curly quotes, dashes, spacing or letter case, so we
 * compare normalised forms and then map the match back to exact offsets in
 * the original, which is what the UI highlights.
 */

export interface Normalized {
  /** Normalised text: lowercase, straight quotes, single spaces. */
  text: string;
  /** map[i] = index in the original text of normalised character i. */
  map: number[];
}

const QUOTE_CHARS: Record<string, string> = {
  "‘": "'", // ‘
  "’": "'", // ’
  "‚": "'", // ‚
  "′": "'", // ′
  "`": "'", // `
  "´": "'", // ´
  "“": '"', // “
  "”": '"', // ”
  "„": '"', // „
  "″": '"', // ″
  "«": '"', // «
  "»": '"', // »
};

const DASH_CHARS = new Set(["‐", "‑", "‒", "–", "—", "―", "−"]);

/** Zero-width and formatting characters that should simply be dropped. */
const DROP_CHARS = new Set(["​", "‌", "‍", "⁠", "﻿", "­"]);

function mapChar(ch: string): string {
  if (QUOTE_CHARS[ch]) return QUOTE_CHARS[ch];
  if (DASH_CHARS.has(ch)) return "-";
  if (ch === "…") return "...";
  return ch;
}

export function normalize(input: string): Normalized {
  const out: string[] = [];
  const map: number[] = [];
  let pendingSpace = -1; // original index of the first whitespace in a run

  // Iterate by code point so surrogate pairs (emoji) keep correct offsets.
  let i = 0;
  for (const raw of input) {
    const start = i;
    i += raw.length;

    if (DROP_CHARS.has(raw)) continue;

    if (/\s/u.test(raw)) {
      if (pendingSpace === -1) pendingSpace = start;
      continue;
    }

    if (pendingSpace !== -1) {
      if (out.length > 0) {
        out.push(" ");
        map.push(pendingSpace);
      }
      pendingSpace = -1;
    }

    const mapped = mapChar(raw).normalize("NFKC").toLowerCase();
    // One map entry per UTF-16 unit, so emoji and other astral characters keep the offsets aligned.
    for (let j = 0; j < mapped.length; j++) {
      out.push(mapped[j]);
      map.push(start);
    }
  }

  return { text: out.join(""), map };
}

/** Normalise a quote for matching: same rules, plus trimmed edge punctuation. */
export function normalizeQuote(quote: string): string {
  return normalize(quote)
    .text.replace(/^[\s"'.,;:!?()\-]+/u, "")
    .replace(/[\s"'.,;:!?()\-]+$/u, "");
}
