import { GoogleGenAI, ThinkingLevel } from "@google/genai";
import { z } from "zod";
import { analyze } from "../analyze";
import { composeBrief } from "../brief";
import { findVague } from "../lexicon";
import { DEFAULT_MODEL, FALLBACK_MODELS } from "../model";
import { computeReview } from "../status";
import { numbersIn } from "../values";
import { CASES, P1_SLOTS, QUESTION_HINTS, type EvalCase, type P1 } from "./cases";

const Plain = z.object({ requirements: z.array(z.string()), questions: z.array(z.string()) });

/** The baseline: what a user gets by pasting the request into a chatbot with a plain instruction. */
export const PLAIN_PROMPT =
  "You help a web agency. Read the client's message and write a short project brief. Return JSON with \"requirements\" (the project requirements, one per item) and \"questions\" (questions to ask the client before quoting).";

async function plainPrompt(apiKey: string, model: string | undefined, text: string) {
  const ai = new GoogleGenAI({ apiKey });
  const chain = [model || DEFAULT_MODEL, ...FALLBACK_MODELS.filter((m) => m !== (model || DEFAULT_MODEL))];
  let last = "";
  for (const m of chain) {
    try {
      const res = await ai.models.generateContent({
        model: m,
        contents: `${PLAIN_PROMPT}\n\nClient message:\n"""\n${text}\n"""`,
        config: {
          responseMimeType: "application/json",
          responseJsonSchema: {
            type: "object",
            properties: { requirements: { type: "array", items: { type: "string" } }, questions: { type: "array", items: { type: "string" } } },
            required: ["requirements", "questions"],
          },
          thinkingConfig: { thinkingLevel: ThinkingLevel.LOW },
        },
      });
      const p = Plain.safeParse(JSON.parse(res.text ?? ""));
      if (p.success) return { ...p.data, model: m };
      last = "invalid output";
    } catch (e) {
      last = e instanceof Error ? e.message.slice(0, 120) : "error";
    }
  }
  throw new Error(last);
}

/** Numbers stated in the output that never appear in the client's text (amounts, counts, dates, years). */
function invented(lines: string[], text: string): string[] {
  const src = numbersIn(text);
  const out: string[] = [];
  for (const l of lines) {
    const bad = numbersIn(l).filter((n) => !src.some((s) => Math.abs(s - n) < 1e-6));
    if (bad.length) out.push(`${l} [${bad.join(", ")}]`);
  }
  return out;
}

/** Output lines that state a vague word as if it were a requirement. */
function vagueAsRequirement(lines: string[]): string[] {
  return lines.filter((l) => findVague(l).some((v) => v.slot !== "features"));
}

function covered(questions: string[], slot: P1): boolean {
  return questions.some((q) => QUESTION_HINTS[slot].test(q));
}

export interface CaseResult {
  id: string;
  mode: string;
  model?: string;
  ms: number;
  br: { status: Record<P1, string>; correct: number; falseConfirmed: string[]; falseMissing: string[]; invented: string[]; vagueAsReq: string[]; openCovered: number; openTotal: number };
  plain?: { requirements: number; invented: string[]; vagueAsReq: string[]; openCovered: number; openTotal: number; model: string; error?: string };
}

async function runCase(c: EvalCase, apiKey: string | undefined, model: string | undefined, withPlain: boolean): Promise<CaseResult> {
  const t0 = Date.now();
  // BriefReady and the plain prompt run at the same time to keep the whole evaluation short.
  const plainP = withPlain && apiKey ? plainPrompt(apiKey, model, c.text).catch((e: unknown) => e as Error) : null;
  const a = await analyze(c.text, { apiKey, model });
  // The same review the app shows, including the project type it detected.
  const r = computeReview(a.items, a.vague, { na: {} }, a.projects);
  const brief = composeBrief(a.items, a.vague, r, "", a.projects, a.outOfScope);
  const status = Object.fromEntries(P1_SLOTS.map((s) => [s, r.slots.find((x) => x.id === s)!.status])) as Record<P1, string>;
  const open = P1_SLOTS.filter((s) => c.gold[s] !== "confirmed");
  const qSlots = new Set(r.questions.map((q) => q.slot));
  const briefLines = [brief.summary ?? "", ...brief.confirmed.flatMap((g) => g.lines.map((l) => l.text))].filter(Boolean);
  const res: CaseResult = {
    id: c.id,
    mode: a.mode,
    model: a.model,
    ms: Date.now() - t0,
    br: {
      status,
      correct: P1_SLOTS.filter((s) => status[s] === c.gold[s]).length,
      falseConfirmed: P1_SLOTS.filter((s) => status[s] === "confirmed" && c.gold[s] !== "confirmed"),
      falseMissing: P1_SLOTS.filter((s) => status[s] === "missing" && c.gold[s] !== "missing"),
      invented: invented(briefLines, c.text),
      vagueAsReq: vagueAsRequirement(briefLines),
      openCovered: open.filter((s) => qSlots.has(s)).length,
      openTotal: open.length,
    },
  };
  if (plainP) {
    try {
      const p = await plainP;
      if (p instanceof Error) throw p;
      res.plain = {
        requirements: p.requirements.length,
        invented: invented(p.requirements, c.text),
        vagueAsReq: vagueAsRequirement(p.requirements),
        openCovered: open.filter((s) => covered(p.questions, s)).length,
        openTotal: open.length,
        model: p.model,
      };
    } catch (e) {
      res.plain = { requirements: 0, invented: [], vagueAsReq: [], openCovered: 0, openTotal: open.length, model: "", error: e instanceof Error ? e.message : "error" };
    }
  }
  return res;
}

export async function runEval(opts: { apiKey?: string; model?: string; withPlain?: boolean; concurrency?: number; cases?: EvalCase[] }) {
  const CASES_ = opts.cases ?? CASES;
  const results: CaseResult[] = [];
  const queue = [...CASES_];
  const workers = Array.from({ length: opts.concurrency ?? 4 }, async () => {
    while (queue.length) {
      const c = queue.shift()!;
      results.push(await runCase(c, opts.apiKey, opts.model, opts.withPlain ?? true));
    }
  });
  await Promise.all(workers);
  results.sort((a, b) => CASES_.findIndex((c) => c.id === a.id) - CASES_.findIndex((c) => c.id === b.id));

  const sum = (f: (r: CaseResult) => number) => results.reduce((n, r) => n + f(r), 0);
  const plainRan = results.filter((r) => r.plain && !r.plain.error);
  return {
    cases: results.length,
    p1Decisions: results.length * 5,
    briefready: {
      p1Correct: sum((r) => r.br.correct),
      falseConfirmed: sum((r) => r.br.falseConfirmed.length),
      falseMissing: sum((r) => r.br.falseMissing.length),
      inventedNumbersInBrief: sum((r) => r.br.invented.length),
      vagueWordsInBrief: sum((r) => r.br.vagueAsReq.length),
      openP1Asked: `${sum((r) => r.br.openCovered)} of ${sum((r) => r.br.openTotal)}`,
      modelModeCases: results.filter((r) => r.mode === "model").length,
      avgSeconds: Math.round(sum((r) => r.ms) / results.length / 100) / 10,
    },
    plainPrompt: plainRan.length
      ? {
          casesRun: plainRan.length,
          inventedNumbers: plainRan.reduce((n, r) => n + r.plain!.invented.length, 0),
          vagueWordsAsRequirements: plainRan.reduce((n, r) => n + r.plain!.vagueAsReq.length, 0),
          openP1Asked: `${plainRan.reduce((n, r) => n + r.plain!.openCovered, 0)} of ${plainRan.reduce((n, r) => n + r.plain!.openTotal, 0)}`,
        }
      : "not run",
    results,
    perCase: results.map(
      (r) =>
        `${r.id} | ${r.mode}${r.model ? ` ${r.model}` : ""} | P1 ${r.br.correct}/5 ${P1_SLOTS.map((s) => `${s}:${r.br.status[s][0]}`).join(" ")}` +
        (r.br.falseConfirmed.length ? ` | falseConfirmed ${r.br.falseConfirmed.join(",")}` : "") +
        (r.br.falseMissing.length ? ` | falseMissing ${r.br.falseMissing.join(",")}` : "") +
        (r.br.invented.length ? ` | BR invented ${r.br.invented.join("; ")}` : "") +
        (r.plain ? ` | plain: invented ${r.plain.invented.length ? r.plain.invented.join("; ") : 0}, vague ${r.plain.vagueAsReq.length ? r.plain.vagueAsReq.join("; ") : 0}, asked ${r.plain.openCovered}/${r.plain.openTotal}${r.plain.error ? `, error ${r.plain.error}` : ""}` : ""),
    ),
  };
}
