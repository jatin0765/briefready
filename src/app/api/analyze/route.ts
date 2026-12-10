import { analyze, MAX_CHARS } from "@/lib/analyze";

export const maxDuration = 60;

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

  const analysis = await analyze(text, {
    apiKey: process.env.GEMINI_API_KEY,
    model: process.env.GEMINI_MODEL,
    clientSpeaker: typeof clientSpeaker === "string" ? clientSpeaker : null,
  });
  const { modelError: _omit, ...publicAnalysis } = analysis;
  void _omit;
  return Response.json(publicAnalysis, { headers: { "Cache-Control": "no-store" } });
}
