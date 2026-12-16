import type { Speaker } from "./types";

export interface Segment {
  speaker: string | null;
  /** Offsets of the message text (after "Name:"), in the original. */
  start: number;
  end: number;
}

// "[10:05] Priya: text", "10:05 - Priya: text", "Priya: text", "[09/12/26, 10:05 pm] Priya: text"
const LINE_RE =
  /^[ \t]*(?:\[[^\]\n]{1,40}\][ \t]*|\d{1,2}[:.]\d{2}(?:[ \t]*[ap]\.?m\.?)?[ \t]*[-–][ \t]*)?([\p{L}][\p{L}\p{N}\p{M} .'_()-]{0,32}?)[ \t]*:[ \t]+(?=\S)/gmu;

const NOT_NAMES = /^(note|ps|p\.s|subject|re|fwd|budget|deadline|pages?|features?|update|requirement|requirements|example|eg|e\.g|time|date|price|cost|goal|scope)$/i;

/**
 * Split a chat transcript into speaker turns. Returns no speakers for plain
 * prose (fewer than two "Name:" lines), so the whole text counts as the client's.
 */
export function parseSpeakers(text: string): { speakers: Speaker[]; segments: Segment[] } {
  const marks: { name: string; lineStart: number; textStart: number }[] = [];
  for (const m of text.matchAll(LINE_RE)) {
    const name = m[1].trim();
    if (NOT_NAMES.test(name) || name.split(/\s+/).length > 4) continue;
    marks.push({ name, lineStart: m.index!, textStart: m.index! + m[0].length });
  }
  const distinct = new Set(marks.map((m) => m.name.toLowerCase()));
  if (marks.length < 2 || (distinct.size < 2 && marks.length < 3)) {
    return { speakers: [], segments: [{ speaker: null, start: 0, end: text.length }] };
  }

  const segments: Segment[] = [];
  if (marks[0].lineStart > 0 && text.slice(0, marks[0].lineStart).trim()) {
    segments.push({ speaker: null, start: 0, end: marks[0].lineStart });
  }
  marks.forEach((mk, i) => {
    const end = i + 1 < marks.length ? marks[i + 1].lineStart : text.length;
    segments.push({ speaker: mk.name, start: mk.textStart, end });
  });

  const byName = new Map<string, Speaker>();
  for (const s of segments) {
    if (!s.speaker) continue;
    const key = s.speaker.toLowerCase();
    const sp = byName.get(key) ?? { name: s.speaker, lines: 0, words: 0 };
    sp.lines += 1;
    sp.words += text.slice(s.start, s.end).split(/\s+/).filter(Boolean).length;
    byName.set(key, sp);
  }
  return { speakers: [...byName.values()], segments };
}

const AGENCY_HINT = /^(me|you|agency|designer|developer|dev|team|support|sales|we|us)$|\((?:agency|me|designer|developer|dev|team|us)\)/i;

/** Default client: the first speaker that does not look like the agency side. */
export function guessClient(speakers: Speaker[]): string | null {
  if (speakers.length === 0) return null;
  return (speakers.find((s) => !AGENCY_HINT.test(s.name)) ?? speakers[0]).name;
}

/** Offsets that count as the client's own words. Prose (no speakers) is all client. */
export function clientRanges(segments: Segment[], client: string | null): [number, number][] {
  if (segments.every((s) => s.speaker === null)) return segments.map((s) => [s.start, s.end]);
  const c = client?.toLowerCase();
  return segments.filter((s) => s.speaker && s.speaker.toLowerCase() === c).map((s) => [s.start, s.end]);
}

export function inRanges(ranges: [number, number][], start: number, end: number): boolean {
  return ranges.some(([s, e]) => start >= s && end <= e);
}
