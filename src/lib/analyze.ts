import { shadow } from "./hindi";
import { findInjection, INJECTION_CHECK, insideInjection } from "./injection";
import { CONDITIONAL_RE, findVague, OPTIONAL_RE } from "./lexicon";
import { extractWithModel, ModelError, type FallbackConfig, type ModelOutput } from "./model";
import { detectProject, polarityOf, ruleItems } from "./rules";
import { localizeStatements, requestLang } from "./statements";
import { detectTypes, findOutOfScope, PROJECT_ASKS, PROJECT_LABEL, retarget, retargetVague, typeRuleItems, withoutOutOfScope, withTypeRules } from "./projects";
import { clientRanges, guessClient, inRanges, parseSpeakers } from "./speakers";
import { computeReview } from "./status";
import type { Analysis, Item, Progress, Rejected, SlotId, VagueHit, ValueKind, ProjectType } from "./types";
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
  /** Second provider used when every Gemini model is out of quota or busy. */
  fallback?: FallbackConfig | null;
  model?: string;
  clientSpeaker?: string | null;
  /** Project types chosen by the user; when set, they replace the ones detected from the text. */
  projects?: ProjectType[] | null;
  now?: Date;
  /** Injected model call, for tests. */
  modelCall?: (text: string, client: string | null) => Promise<{ output: ModelOutput; model: string }>;
  /** Live progress for the loading screen. */
  onProgress?: (p: Progress) => void;
}

export { sentenceAround } from "./sentence";
import { sentenceAround } from "./sentence";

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
  const emit = opts.onProgress ?? (() => {});
  const text = rawText.slice(0, MAX_CHARS);
  emit({ step: "read", state: "active", detail: "Reading the request" });
  const notices: string[] = [];
  if (rawText.length > MAX_CHARS) notices.push(`Only the first ${MAX_CHARS.toLocaleString("en-IN")} characters were reviewed.`);

  const { speakers, segments } = parseSpeakers(text);
  const client = speakers.length ? (opts.clientSpeaker && speakers.some((s) => s.name === opts.clientSpeaker) ? opts.clientSpeaker : guessClient(speakers, segments, text)) : null;
  const ranges = clientRanges(segments, client);
  const inClient = (s: number, e: number) => inRanges(ranges, s, e);
  const clientText = ranges.map(([s, e]) => text.slice(s, e)).join("\n");

  emit({
    step: "read",
    state: "done",
    detail: client
      ? `Chat with ${speakers.length} people; only ${client}'s lines count`
      : `${text.length.toLocaleString("en-IN")} characters from the client${rawText.length > MAX_CHARS ? " (trimmed)" : ""}`,
  });
  emit({ step: "rules", state: "active", detail: "Checking amounts, dates, page counts and vague words" });
  const project = detectProject(clientText);
  const projectsChosen = Boolean(opts.projects && opts.projects.length);
  const projects = projectsChosen ? opts.projects! : detectTypes(clientText);
  if (!(projects.length === 1 && projects[0] === "website")) {
    notices.push(
      `Reviewed as ${projects.map((p) => PROJECT_LABEL[p].toLowerCase()).join(" + ")}, so the checklist also asks about ${projects
        .filter((p) => p !== "website")
        .map((p) => PROJECT_ASKS[p])
        .join("; ")}.`,
    );
  }

  const vague = findVague(text, inClient);
  const rules = ruleItems(text, ranges);
  emit({ step: "rules", state: "done", detail: `${rules.length} rule signal${rules.length === 1 ? "" : "s"}, ${vague.length} vague word${vague.length === 1 ? "" : "s"}` });
  const rejected: Rejected[] = [];
  let items: Item[] = [];
  let mode: Analysis["mode"] = "rules";
  let modelName: string | undefined;
  let deliverable = project.deliverable || project.appOnly;
  let modelError: string | undefined;

  const call =
    opts.modelCall ??
    (opts.apiKey || opts.fallback
      ? (t: string, c: string | null) =>
          extractWithModel({
            apiKey: opts.apiKey,
            model: opts.model,
            fallback: opts.fallback,
            text: t,
            clientName: c,
            onAttempt: (_m, note) => emit({ step: "model", state: "active", detail: note }),
          })
      : undefined);

  if (!call) emit({ step: "model", state: "skip", detail: "No AI key on this server: rule check only" });
  if (call && clientText.trim().length > 0) {
    try {
      emit({ step: "model", state: "active", detail: "Asking the AI model for requirements" });
      const { output, model } = await call(text, client);
      emit({ step: "model", state: "done", detail: `${model} proposed ${output.items.length} requirement${output.items.length === 1 ? "" : "s"}` });
      emit({ step: "verify", state: "active", detail: "Finding each quote in the client's words" });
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
          // The model's "exclude" or "maybe later" must be in the client's words: a quote with no "no", "don't",
          // "nahi"... is a requirement, not an exclusion (a live answer on 17 Dec marked every item excluded).
          polarity: mi.polarity === "exclude" && polarityOf(shadow(span.text)) !== "exclude" ? "include" : mi.polarity,
          condition: mi.condition === "optional" && !OPTIONAL_RE.test(shadow(span.text)) ? "none" : mi.condition === "conditional" && !CONDITIONAL_RE.test(shadow(span.text)) ? "none" : mi.condition,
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
      modelError = msg.replace(/AIza[\w-]{10,}|sk-or-[\w-]{10,}|gsk_[\w-]{10,}/g, "[key]").slice(0, 1500);
      const quota = /quota used up|RESOURCE_EXHAUSTED|\b429\b|quota/i.test(msg);
      notices.push(
        quota
          ? "The AI model's free quota is used up for now, so this review uses the rule check only. Every check below still applies."
          : "The AI model did not respond, so this review uses the rule check only.",
      );
      emit({ step: "model", state: "warn", detail: quota ? "AI free quota used up for now: using the rule check only" : "No model answered in time: using the rule check only" });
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

  if (mode === "model") {
    const kept = items.filter((i) => i.source === "model").length;
    emit({
      step: "verify",
      state: rejected.length ? "warn" : "done",
      detail: `${kept} quote${kept === 1 ? "" : "s"} found word for word${rejected.length ? `, ${rejected.length} removed (not in the client's words)` : ""}`,
    });
  } else {
    emit({ step: "verify", state: "done", detail: `${items.length} requirement${items.length === 1 ? "" : "s"} taken straight from the text` });
  }

  // Drop duplicates: same slot and overlapping quote, keep the first.
  const deduped: Item[] = [];
  for (const it of items) {
    if (deduped.some((d) => d.slot === it.slot && overlap(d, it) && d.statement.toLowerCase() === it.statement.toLowerCase())) continue;
    deduped.push(it);
  }
  deduped.sort((a, b) => a.start - b.start);

  // Work outside the product (a logo, social media posts) is listed, not reviewed as a requirement.
  const outOfScope = findOutOfScope(text, inClient);
  const typed = retarget(withoutOutOfScope(deduped, outOfScope), projects);
  const extra = withoutOutOfScope(typeRuleItems(text, ranges, projects, opts.now, mode === "model" ? "Found by the rule check, not by the AI. Please confirm" : undefined), outOfScope);
  // Statements of a Hinglish or Hindi request are shown in the client's language where a template applies.
  const lang = requestLang(clientText);
  const finalItems = localizeStatements(withTypeRules(typed, extra), lang, opts.now);
  const finalVague = retargetVague(vague.filter((v) => inClient(v.start, v.end)), projects);

  const insufficient = !deliverable && finalItems.length === 0;
  {
    const r = computeReview(finalItems, finalVague, { na: {} }, projects);
    emit({
      step: "decide",
      state: "done",
      detail: `Statuses set by code: ${r.coverage.confirmed} of ${r.coverage.applicable} decisions confirmed${injection.length ? `; ${injection.length} instruction-like line${injection.length === 1 ? "" : "s"} held` : ""}`,
    });
  }
  if (!deliverable && finalItems.length > 0) notices.push("No deliverable is named, so this is treated as a website request.");

  return {
    text,
    mode,
    model: modelName,
    items: finalItems,
    vague: finalVague,
    projects,
    projectsChosen,
    outOfScope,
    lang,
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
