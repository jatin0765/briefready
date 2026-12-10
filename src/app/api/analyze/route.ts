import { analyze, MAX_CHARS } from "@/lib/analyze";
import { fallbackConfig } from "@/lib/model";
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
  const { text, clientSpeaker } = (body ?? {}) as { text?: unknown; clientSpeaker?: unknown };
  if (typeof text !== "string" || text.trim().length < 3) {
    return Response.json({ error: "Paste a client request of at least a few words." }, { status: 400 });
  }
  if (text.length > MAX_CHARS * 2) {
    return Response.json({ error: `That is too long. Paste up to ${MAX_CHARS.toLocaleString("en-IN")} characters.` }, { status: 413 });
  }

  const speaker = typeof clientSpeaker === "string" ? clientSpeaker : null;
  const key = `${speaker ?? ""}\u0000${text}`;
  const stream = (request.headers.get("accept") ?? "").includes("application/x-ndjson");

  const run = async (onProgress?: (p: Progress) => void) => {
    const hit = cache.get(key);
    if (hit && Date.now() - hit.at < CACHE_MS) {
      onProgress?.({ step: "model", state: "done", detail: "Same text was reviewed recently: reusing the AI result" });
      return hit.body;
    }
    const analysis = await analyze(text, {
      apiKey: process.env.GEMINI_API_KEY,
      model: process.env.GEMINI_MODEL,
      fallback: fallbackConfig(),
      clientSpeaker: speaker,
      onProgress,
    });
    const { modelError: _omit, ...publicAnalysis } = analysis;
    void _omit;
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
