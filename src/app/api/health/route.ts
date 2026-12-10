import { connection } from "next/server";
import { analyze } from "@/lib/analyze";
import { DEFAULT_MODEL } from "@/lib/model";

/**
 * Setup check for the deployment: is a model key configured, and does a tiny
 * review come back in model mode? Never returns the key itself.
 */
export async function GET(request: Request) {
  await connection();
  const configured = Boolean(process.env.GEMINI_API_KEY);
  const model = process.env.GEMINI_MODEL || DEFAULT_MODEL;
  const ping = new URL(request.url).searchParams.get("ping") === "1";
  if (!ping || !configured) {
    return Response.json({ ok: true, modelConfigured: configured, model });
  }
  const t0 = Date.now();
  const a = await analyze("We need a 3 page website for our cafe by 15 March 2027. Budget is ₹30,000.", {
    apiKey: process.env.GEMINI_API_KEY,
    model,
  });
  return Response.json({
    ok: a.mode === "model",
    modelConfigured: configured,
    model,
    mode: a.mode,
    items: a.items.length,
    rejected: a.rejected.length,
    notices: a.notices,
    error: a.modelError,
    ms: Date.now() - t0,
  });
}
