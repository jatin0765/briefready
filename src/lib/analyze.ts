import { findInjection, INJECTION_CHECK, insideInjection } from "./injection";
import { findVague } from "./lexicon";
import { extractWithModel, ModelError, type ModelOutput } from "./model";
import { detectProject, ruleItems } from "./rules";
import { clientRanges, guessClient, inRanges, parseSpeakers } from "./speakers";
import type { Analysis, Item, Rejected, SlotId, VagueHit, ValueKind } from "./types";
import { extractValues } from "./values";
import { locate, supportCheck } from "./verify";

import { MAX_CHARS } from "./constants";
export { MAX_CHARS };

const NEEDS_BY_SLOT: Partial<Record<SlotId, ValueKind>> = {
  deadline: "date",
  pages: "count",
  design: "reference",
  budget: "amount",
};

export interface AnalyzeOptions {
  apiKey?: string;
  model?: string;
  clientSpeaker?: string | null;
  now?: Date;
  /** Injected model call, for tests. */
  modelCall?: (text: string, client: string | null) => Promise<{ output: ModelOutput; model: string }>;
}

/** The sentence (or line) that contains [start, end), trimmed. */
export function sentenceAround(text: string, start: number, end: number): { start: number; end: number; text: string } | null {
  let s = start;
  while (s > 0 && !/[.!?\n]/.test(text[s - 1])) s--;
  let e = end;
  while (e < text.length && !/[.!?\n]/.test(text[e])) e++;
  while (s < e && /[\s"'“”]/.test(text[s])) s++;
  while (e > s && /[\s"'“”,]/.test(text[e - 1])) e--;
  const lead = /^(?:hi|hello|hey|hii+|namaste)\b[^,.!\n]{0,20}[,!]\s*/i.exec(text.slice(s, e));
  if (lead) s += lead[0].length;
  if (e <= s) return null;
  return { start: s, end: e, text: text.slice(s, e) };
}

/**
 * Rule items whose evidence is exact enough to stand on their own when the
 * model skipped the slot: device words, language names, amounts, page counts,
 * dated deadlines and payment or pickup decisions.
 */
function strongRule(r: Item): boolean {
  const v = r.values;
  switch (r.slot) {
    case "devices":
    case "languages":
      return true;
    case "budget":
      return v.amounts.length > 0;
    case "pages":
      return v.counts.length > 0;
    case "deadline":
      return v.dates.some((d) => d.hasYear) || v.durations.length > 0;
    case "features":
      return (v.payment || v.fulfilment) && !v.commerce;
    default:
      return false;
  }
}

function overlap(a: { start: number; end: number }, b: { start: number; end: number }) {
  return a.start < b.end && b.start < a.end;
}

/**
 * The model proposes; code decides. Model items are kept only if their quote is
 * found in the client's own words; a failed support check makes them Unclear.
 * Rule signals the model missed are added as "Check" items (recall guard).
 */
export async function analyze(rawText: string, opts: AnalyzeOptions = {}): Promise<Analysis> {
  const t0 = Date.now();
  const text = rawText.slice(0, MAX_CHARS);
  const notices: string[] = [];
  if (rawText.length > MAX_CHARS) notices.push(`Only the first ${MAX_CHARS.toLocaleString("en-IN")} characters were reviewed.`);

  const { speakers, segments } = parseSpeakers(text);
  const client = speakers.length ? (opts.clientSpeaker && speakers.some((s) => s.name === opts.clientSpeaker) ? opts.clientSpeaker : guessClient(speakers)) : null;
  const ranges = clientRanges(segments, client);
  const inClient = (s: number, e: number) => inRanges(ranges, s, e);
  const clientText = ranges.map(([s, e]) => text.slice(s, e)).join("\n");

  const project = detectProject(clientText);
  if (project.appOnly) notices.push("This version reviews website requests. Mobile apps are planned for a later round, so the website checklist is shown.");

  const vague = findVague(text, inClient);
  const rules = ruleItems(text, ranges);
  const rejected: Rejected[] = [];
  let items: Item[] = [];
  let mode: Analysis["mode"] = "rules";
  let modelName: string | undefined;
  let deliverable = project.deliverable;
  let modelError: string | undefined;

  const call =
    opts.modelCall ??
    (opts.apiKey
      ? (t: string, c: string | null) => extractWithModel({ apiKey: opts.apiKey!, model: opts.model, text: t, clientName: c })
      : undefined);

  if (call && clientText.trim().length > 0) {
    try {
      const { output, model } = await call(text, client);
      mode = "model";
      modelName = model;
      deliverable = deliverable || output.deliverable_named;
      output.items.forEach((mi, idx) => {
        const loc = locate(text, mi.quote, inClient);
        if (!loc.found) {
          rejected.push({ statement: mi.statement, quote: mi.quote, reason: loc.reason ?? "Quote not found" });
          return;
        }
        let slot = mi.slot as SlotId;
        let span = loc.found;
        let support = supportCheck(mi.statement, span.text, slot);
        if (!support.ok) {
          // The model often quotes too little. Try the whole sentence the quote sits in.
          const sent = sentenceAround(text, span.start, span.end);
          if (sent && inClient(sent.start, sent.end) && sent.end - sent.start <= 300) {
            const s2 = supportCheck(mi.statement, sent.text, slot);
            if (s2.ok) {
              span = sent;
              support = s2;
            }
          }
        }
        const values = extractValues(span.text, opts.now);
        // Content to show (menu, photos) is a page decision, not a feature, unless it involves ordering or paying.
        if (slot === "features" && values.pageNames.length && !values.commerce && !values.booking && !values.payment && !values.fulfilment && /\b(?:show|display|list|showcase|include)\b/i.test(span.text)) {
          slot = "pages";
        }
        items.push({
          id: `m${idx}`,
          slot,
          statement: mi.statement.replace(/\.$/, ""),
          quote: span.text,
          start: span.start,
          end: span.end,
          polarity: mi.polarity,
          condition: mi.condition,
          source: "model",
          values,
          checks: support.ok ? [] : [support.reason ?? "Statement adds details not in the quote"],
        });
      });

      // Extra vague words the model found that the lexicon did not.
      for (const vt of output.vague_terms) {
        const loc = locate(text, vt.term, inClient);
        if (!loc.found) continue;
        const f = loc.found;
        if (vague.some((v) => overlap(v, f))) continue;
        const slot = vt.slot as SlotId;
        // Only accept model vague words for slots where a concrete value settles them.
        // ("mobile friendly" is a real requirement for devices, not a vague word.)
        const needs = NEEDS_BY_SLOT[slot];
        if (!needs) continue;
        if (f.text.split(/\s+/).length > 3) continue;
        vague.push({ id: `mv${f.start}`, term: f.text, start: f.start, end: f.end, slot, needs });
      }
      vague.sort((a, b) => a.start - b.start);

      // Recall guard: a slot the rules found but the model left empty gets a Check item.
      const modelSlots = new Set(items.map((i) => i.slot));
      for (const r of rules) {
        if (modelSlots.has(r.slot)) continue;
        if (items.some((i) => i.slot === r.slot && overlap(i, r))) continue;
        items.push({ ...r, checks: strongRule(r) ? [] : ["Found by the rule check, not by the AI. Please confirm"] });
      }
    } catch (e) {
      const msg = e instanceof ModelError ? e.message : e instanceof Error ? e.message : "unknown";
      console.error("[analyze] model failed, using rules:", msg);
      modelError = msg.replace(/AIza[\w-]{10,}/g, "[key]").slice(0, 400);
      notices.push("The AI model did not respond, so this review uses the rule check only.");
      mode = "rules";
      items = [];
    }
  }

  if (mode === "rules") items = rules.map((r) => ({ ...r, values: extractValues(r.quote, opts.now) }));

  // Prompt-injection guard: a requirement taken from a line that talks to the AI is never auto-Confirmed.
  const injection = findInjection(text).filter((h) => inClient(h.start, h.end));
  if (injection.length) {
    items = items.map((i) => (insideInjection(injection, i.start, i.end) && !i.checks.includes(INJECTION_CHECK) ? { ...i, checks: [INJECTION_CHECK, ...i.checks] } : i));
    notices.push(
      `${injection.length === 1 ? "One line reads" : `${injection.length} lines read`} like instructions to an AI. ${injection.length === 1 ? "It was" : "They were"} treated as client text only: statuses are set by code, and requirements from ${injection.length === 1 ? "that line" : "those lines"} need your confirmation.`,
    );
  }

  // Drop duplicates: same slot and overlapping quote, keep the first.
  const deduped: Item[] = [];
  for (const it of items) {
    if (deduped.some((d) => d.slot === it.slot && overlap(d, it) && d.statement.toLowerCase() === it.statement.toLowerCase())) continue;
    deduped.push(it);
  }
  deduped.sort((a, b) => a.start - b.start);

  const insufficient = !deliverable && deduped.length === 0;
  if (!deliverable && deduped.length > 0) notices.push("No deliverable is named, so this is treated as a website request.");

  return {
    text,
    mode,
    model: modelName,
    items: deduped,
    vague: vague.filter((v) => inClient(v.start, v.end)),
    rejected,
    speakers,
    clientSpeaker: client,
    insufficient,
    notices,
    injection,
    modelError,
    ms: Date.now() - t0,
  };
}

export type { VagueHit };
