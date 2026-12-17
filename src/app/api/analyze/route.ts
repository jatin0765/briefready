import { chosenTypes } from "@/lib/projects";
import { recordReview, snapshot } from "@/lib/metrics";
import type { Analysis } from "@/lib/types";
import { analyze, MAX_CHARS } from "@/lib/analyze";
import { coolingModels, DEFAULT_MODEL, FALLBACK_MODELS, fallbackConfig } from "@/lib/model";
import type { Progress } from "@/lib/types";

export const maxDuration = 60;

const CACHE_MS = 6 * 60 * 60 * 1000;
const cache = new Map<string, { at: number; body: unknown }>();

// Best-effort limit per server instance: 20 reviews per IP per hour.
const WINDOW_MS = 60 * 60 * 1000;
const LIMIT = 20;
const hits = new Map<string, number[]>();

function limited(ip: string): boolean {
  const now = Date.now();
  const list = (hits.get(ip) ?? []).filter((t) => now - t < WINDOW_MS);
  list.push(now);
  hits.set(ip, list);
  if (hits.size > 5000) hits.clear();
  return list.length > LIMIT;
}

export async function POST(request: Request) {
  const ip = request.headers.get("x-forwarded-for")?.split(",")[0]?.trim() || "local";
  if (limited(ip)) {
    return Response.json({ error: "Too many reviews from this connection. Please try again in an hour." }, { status: 429 });
  }

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return Response.json({ error: "The request could not be read. Please paste the text again." }, { status: 400 });
  }
  const { text, clientSpeaker, projects } = (body ?? {}) as { text?: unknown; clientSpeaker?: unknown; projects?: unknown };
  if (typeof text !== "string" || text.trim().length < 3) {
    return Response.json({ error: "Paste a client request of at least a few words." }, { status: 400 });
  }
  if (text.length > MAX_CHARS * 2) {
    return Response.json({ error: `That is too long. Paste up to ${MAX_CHARS.toLocaleString("en-IN")} characters.` }, { status: 413 });
  }

  const speaker = typeof clientSpeaker === "string" ? clientSpeaker : null;
  const chosen = chosenTypes(projects);
  const key = `${speaker ?? ""}\u0000${chosen?.join("+") ?? ""}\u0000${text}`;
  const stream = (request.headers.get("accept") ?? "").includes("application/x-ndjson");

  const run = async (onProgress?: (p: Progress) => void) => {
    const t0 = Date.now();
    const aiConfigured = Boolean(process.env.GEMINI_API_KEY) || Boolean(fallbackConfig());
    const hit = cache.get(key);
    if (hit && Date.now() - hit.at < CACHE_MS) {
      onProgress?.({ step: "model", state: "done", detail: "Same text was reviewed recently: reusing the AI result" });
      recordReview(hit.body as Analysis, { reused: true, ms: Date.now() - t0, aiConfigured });
      return hit.body;
    }
    const analysis = await analyze(text, {
      apiKey: process.env.GEMINI_API_KEY,
      model: process.env.GEMINI_MODEL,
      fallback: fallbackConfig(),
      clientSpeaker: speaker,
      projects: chosen,
      onProgress,
    });
    const { modelError: _omit, ...publicAnalysis } = analysis;
    void _omit;
    // Counts and timings only (no text), for the /status page.
    recordReview(analysis, { reused: false, ms: Date.now() - t0, aiConfigured });
    // Reuse a model result for the same text (sample buttons, repeat clicks) to save the model quota.
    // Kept in memory on this server instance only; nothing is written to disk.
    if (analysis.mode === "model") {
      if (cache.size > 200) cache.clear();
      cache.set(key, { at: Date.now(), body: publicAnalysis });
    }
    return publicAnalysis;
  };

  if (!stream) return Response.json(await run(), { headers: { "Cache-Control": "no-store" } });

  // Streamed: one JSON object per line. Progress lines first, then the result (or an error).
  const enc = new TextEncoder();
  const out = new ReadableStream<Uint8Array>({
    async start(controller) {
      const send = (o: unknown) => controller.enqueue(enc.encode(JSON.stringify(o) + "\n"));
      try {
        const result = await run((p) => send({ type: "progress", ...p }));
        send({ type: "result", analysis: result });
      } catch (e) {
        console.error("[analyze] failed:", e instanceof Error ? e.message : e);
        send({ type: "error", error: "The review failed. Please try again." });
      } finally {
        controller.close();
      }
    },
  });
  return new Response(out, {
    headers: { "Content-Type": "application/x-ndjson; charset=utf-8", "Cache-Control": "no-store, no-transform", "X-Accel-Buffering": "no" },
  });
}

/**
 * Service status (GET): counts and timings of recent reviews and the model chain's state, served by the
 * same function that runs the reviews, so it sees the same memory. No request text is kept or returned.
 */
export async function GET() {
  const fb = fallbackConfig();
  const primary = process.env.GEMINI_MODEL || DEFAULT_MODEL;
  return Response.json(
    {
      ...snapshot(),
      models: {
        gemini: Boolean(process.env.GEMINI_API_KEY) ? [primary, ...FALLBACK_MODELS.filter((m) => m !== primary)] : [],
        second: fb ? (fb.baseUrl.includes("openrouter.ai") && fb.models.length > 1 ? `${fb.name} free models` : `${fb.models[0]} via ${fb.name}`) : null,
        coolingDown: coolingModels(),
      },
    },
    { headers: { "Cache-Control": "no-store" } },
  );
}
