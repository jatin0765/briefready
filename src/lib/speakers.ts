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
/** Words a client uses when asking for the work ("need a website", "budget 20k", "app chahiye"). */
const ASKS_RE = /(?<![\p{L}])(?:website|web ?site|site|app|store|shop|page|pages|budget|need|want|chahiye|banana|banwani|banwana|वेबसाइट|ऐप|चाहिए|बजट)(?![\p{L}])/iu;

/**
 * The client is the first speaker not marked as the agency or designer. With no such marks
 * ("A: hi" / "B: need a website for my gym"), the first of them who actually asks for something is chosen.
 * The user can always switch the client on the review screen.
 */
export function guessClient(speakers: Speaker[], segments: Segment[] = [], text = ""): string | null {
  if (speakers.length === 0) return null;
  const candidates = speakers.filter((s) => !AGENCY_HINT.test(s.name));
  if (!candidates.length) return speakers[0].name;
  const said = (name: string) =>
    segments
      .filter((g) => g.speaker === name)
      .map((g) => text.slice(g.start, g.end))
      .join(" ");
  if (segments.length && !ASKS_RE.test(said(candidates[0].name))) {
    const asker = candidates.find((s) => ASKS_RE.test(said(s.name)));
    if (asker) return asker.name;
  }
  return candidates[0].name;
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
