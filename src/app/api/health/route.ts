import { connection } from "next/server";
import { analyze } from "@/lib/analyze";
import { coolingModels, DEFAULT_MODEL, fallbackConfig } from "@/lib/model";
import { SAMPLES } from "@/lib/samples";
import { computeReview, itemState } from "@/lib/status";

/**
 * Setup check for the deployment: is a model key configured, and does a review
 * come back in model mode? ?sample=bakery&reply=1 runs a built-in sample and
 * shows how each item and slot was decided. Never returns the key itself.
 */
export async function GET(request: Request) {
  await connection();
  const fb = fallbackConfig();
  const configured = Boolean(process.env.GEMINI_API_KEY) || Boolean(fb);
  const fallback = fb ? { provider: fb.name, models: fb.models } : null;
  const model = process.env.GEMINI_MODEL || DEFAULT_MODEL;
  const params = new URL(request.url).searchParams;
  const ping = params.get("ping") === "1";
  const sample = SAMPLES.find((s) => s.id === params.get("sample"));
  if ((!ping && !sample) || !configured) {
    // Cool-downs are per server instance, so this shows what the instance answering this request knows.
    return Response.json({ ok: true, modelConfigured: configured, geminiConfigured: Boolean(process.env.GEMINI_API_KEY), model, fallback, coolingDown: coolingModels() });
  }
  const text = sample
    ? params.get("reply") === "1" && sample.reply
      ? `${sample.text}\n\nClient reply\n${sample.reply}`
      : sample.text
    : "We need a 3 page website for our cafe by 15 March 2027. Budget is ₹30,000.";
  const t0 = Date.now();
  // ?provider=fallback tests the second provider alone (Gemini is not called).
  const onlyFallback = params.get("provider") === "fallback";
  if (onlyFallback && !fb) return Response.json({ ok: false, error: "No second provider configured (FALLBACK_API_KEY)." });
  const a = await analyze(text, onlyFallback ? { fallback: fb } : { apiKey: process.env.GEMINI_API_KEY, model, fallback: fb });
  const base = {
    ok: a.mode === "model",
    modelConfigured: configured,
    model: a.model ?? model,
    mode: a.mode,
    items: a.items.length,
    rejected: a.rejected.length,
    notices: a.notices,
    error: a.modelError,
    ms: Date.now() - t0,
  };
  if (!sample) return Response.json(base);
  const r = computeReview(a.items, a.vague, { na: {} }, a.projects);
  return Response.json({
    ...base,
    coverage: r.coverage,
    readiness: r.readiness,
    slots: r.slots.map((s) => `${s.id}: ${s.status}${s.reasons.length ? ` (${s.reasons.join("; ")})` : ""}`),
    detail: a.items.map((i) => {
      const st = itemState(i, a.vague);
      return `${i.slot} | ${st.status}${st.tags.length ? ` [${st.tags.join(",")}]` : ""} | ${i.source} | ${i.statement} | "${i.quote}"${i.checks.length ? ` | ${i.checks.join("; ")}` : ""}`;
    }),
    vague: a.vague.map((v) => `${v.term} -> ${v.slot}`),
    rejectedDetail: a.rejected.map((x) => `${x.statement} | "${x.quote}" | ${x.reason}`),
  });
}
