import { connection } from "next/server";
import { runEval } from "@/lib/eval/run";

export const maxDuration = 300;

/**
 * Runs the 10 labelled requests through BriefReady and through a plain prompt
 * on the same model, and reports the comparison. Only runs with ?run=1.
 */
export async function GET(request: Request) {
  await connection();
  const params = new URL(request.url).searchParams;
  if (params.get("run") !== "1") {
    return Response.json({ info: "Add ?run=1 to run the 10-case evaluation (about 20 model calls)." });
  }
  // Each run makes about 20 paid or quota-limited model calls, so it is not public: it needs EVAL_TOKEN.
  const token = process.env.EVAL_TOKEN;
  if (!token || params.get("token") !== token) {
    return Response.json({ error: "Disabled. Set EVAL_TOKEN on the server and pass ?token= to run the live evaluation." }, { status: 403 });
  }
  const t0 = Date.now();
  const out = await runEval({
    apiKey: process.env.GEMINI_API_KEY,
    model: process.env.GEMINI_MODEL,
    withPlain: params.get("plain") !== "0",
    concurrency: 5,
  });
  return Response.json({ ranAt: new Date().toISOString(), seconds: Math.round((Date.now() - t0) / 1000), ...out });
}
