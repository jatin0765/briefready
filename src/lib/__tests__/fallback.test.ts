import { afterEach, beforeEach, describe, expect, test, vi } from "vitest";
import { analyze } from "../analyze";
import { coolDownFor, coolingModels, extractWithModel, fallbackConfig, resetCoolDowns, unfence } from "../model";
import { computeReview } from "../status";

const NOW = new Date("2026-12-10T12:00:00+05:30");
const TEXT = "Hi, we run a coaching centre in Haridwar and need a website. Budget is ₹30,000. Write to me at owner@example.com.";
const ANSWER = {
  deliverable_named: true,
  items: [
    { slot: "goal", statement: "Website for a coaching centre in Haridwar", quote: "we run a coaching centre in Haridwar and need a website", polarity: "include", condition: "none" },
    { slot: "budget", statement: "Budget ₹30,000", quote: "Budget is ₹30,000", polarity: "include", condition: "none" },
    { slot: "deadline", statement: "Live by 1 March 2027", quote: "by 1 March 2027", polarity: "include", condition: "none" },
  ],
  vague_terms: [],
};
const ok = (content: unknown) => new Response(JSON.stringify({ choices: [{ message: { content: JSON.stringify(content) } }] }), { status: 200 });
const cfg = fallbackConfig({ FALLBACK_API_KEY: "test-key" })!;

beforeEach(() => resetCoolDowns());
afterEach(() => vi.unstubAllGlobals());

describe("second provider (OpenAI-compatible, Groq by default)", () => {
  test("configuration: a key alone means Groq with three models", () => {
    expect(cfg.name).toBe("Groq");
    expect(cfg.baseUrl).toBe("https://api.groq.com/openai/v1");
    expect(cfg.models[0]).toBe("openai/gpt-oss-120b");
    expect(fallbackConfig({})).toBeNull();
  });

  test("used when there is no Gemini key; the same verification applies; strict schema; masked text", async () => {
    const calls: { url: string; body: Record<string, unknown>; auth: string }[] = [];
    vi.stubGlobal("fetch", async (url: string, init: RequestInit) => {
      calls.push({ url, body: JSON.parse(String(init.body)), auth: new Headers(init.headers).get("authorization") ?? "" });
      return ok(ANSWER);
    });
    const a = await analyze(TEXT, { now: NOW, fallback: cfg });
    expect(a.mode).toBe("model");
    expect(a.model).toBe("openai/gpt-oss-120b via Groq");
    expect(calls[0].url).toBe("https://api.groq.com/openai/v1/chat/completions");
    expect(calls[0].auth).toBe("Bearer test-key");
    const rf = calls[0].body.response_format as { json_schema: { strict: boolean; schema: { additionalProperties: boolean; required: string[] } } };
    expect(rf.json_schema.strict).toBe(true);
    expect(rf.json_schema.schema.additionalProperties).toBe(false);
    expect(rf.json_schema.schema.required).toEqual(["deliverable_named", "items", "vague_terms"]);
    expect(calls[0].body.reasoning_effort).toBe("low");
    const userMsg = (calls[0].body.messages as { content: string }[])[1].content;
    expect(userMsg).toContain("[email]");
    expect(userMsg).not.toContain("owner@example.com");
    // The invented deadline quote is removed, exactly as for Gemini.
    expect(a.rejected.map((r) => r.quote)).toContain("by 1 March 2027");
    const r = computeReview(a.items, a.vague);
    expect(r.slots.find((s) => s.id === "budget")!.status).toBe("confirmed");
    expect(r.slots.find((s) => s.id === "deadline")!.status).toBe("missing");
  });

  test("a model out of daily quota is skipped, the next model answers, and later reviews skip it at once", async () => {
    const used: string[] = [];
    vi.stubGlobal("fetch", async (_url: string, init: RequestInit) => {
      const model = JSON.parse(String(init.body)).model as string;
      used.push(model);
      if (model === "openai/gpt-oss-120b")
        return new Response('{"error":{"message":"Rate limit reached for model `openai/gpt-oss-120b` on requests per day (RPD): Limit 1000, Used 1000. Please try again in 1m26.4s."}}', { status: 429 });
      return ok(ANSWER);
    });
    const a = await analyze(TEXT, { now: NOW, fallback: cfg });
    expect(a.model).toBe("openai/gpt-oss-20b via Groq");
    expect(coolingModels().map((c) => c.model)).toContain("openai/gpt-oss-120b via Groq");
    used.length = 0;
    await analyze(TEXT + " ", { now: NOW, fallback: cfg });
    expect(used).toEqual(["openai/gpt-oss-20b"]);
  });

  test("when every provider fails, the review still runs on the rule check and says why", async () => {
    vi.stubGlobal("fetch", async () => new Response('{"error":{"message":"Rate limit reached ... requests per day (RPD)"}}', { status: 429 }));
    const a = await analyze(TEXT, { now: NOW, fallback: cfg });
    expect(a.mode).toBe("rules");
    expect(a.notices.join(" ")).toMatch(/quota/);
    expect(a.items.length).toBeGreaterThan(0);
  });

  test("Groq's wait time is read from its message", () => {
    const cd = coolDownFor("429 Rate limit reached for model on requests per day (RPD): Limit 1000. Please try again in 1m26.4s.")!;
    expect(cd.why).toBe("day");
    expect(cd.ms).toBe(86_400);
  });

  test("an OpenRouter key is recognised by its prefix and uses the free router", () => {
    const or = fallbackConfig({ FALLBACK_API_KEY: "sk-or-v1-abc" })!;
    expect(or.name).toBe("OpenRouter");
    expect(or.baseUrl).toBe("https://openrouter.ai/api/v1");
    expect(or.models).toEqual(["google/gemma-4-26b-a4b-it:free", "nvidia/nemotron-3.5-lightning:free", "openrouter/free"]);
    // A custom address needs its own model list.
    expect(fallbackConfig({ FALLBACK_API_KEY: "x", FALLBACK_BASE_URL: "https://api.mistral.ai/v1" })).toBeNull();
    expect(fallbackConfig({ FALLBACK_API_KEY: "x", FALLBACK_BASE_URL: "https://api.mistral.ai/v1", FALLBACK_MODELS: "mistral-small-latest" })!.name).toBe("Mistral");
  });

  test("a model without schema support is asked again in plain JSON mode; code fences are removed", async () => {
    const formats: string[] = [];
    const lists: unknown[] = [];
    vi.stubGlobal("fetch", async (_url: string, init: RequestInit) => {
      const body = JSON.parse(String(init.body));
      formats.push(body.response_format.type);
      lists.push(body.models);
      if (body.response_format.type === "json_schema") return new Response('{"error":{"message":"response_format json_schema is not supported by this model"}}', { status: 400 });
      return new Response(JSON.stringify({ model: "nvidia/nemotron-3.5-lightning:free", choices: [{ message: { content: "```json\n" + JSON.stringify(ANSWER) + "\n```" } }] }), { status: 200 });
    });
    const a = await analyze(TEXT, { now: NOW, fallback: fallbackConfig({ FALLBACK_API_KEY: "sk-or-v1-abc" }) });
    expect(formats).toEqual(["json_schema", "json_object"]);
    expect(a.mode).toBe("model");
    // One request carries the whole list; OpenRouter reports which model answered.
    expect(lists[0]).toEqual(["google/gemma-4-26b-a4b-it:free", "nvidia/nemotron-3.5-lightning:free", "openrouter/free"]);
    expect(a.model).toBe("nvidia/nemotron-3.5-lightning:free via OpenRouter");
    expect(unfence("```json\n{}\n```")).toBe("{}");
  });

  test("OpenRouter's daily free limit waits until midnight UTC", () => {
    const now = Date.parse("2026-12-10T15:00:00Z");
    const cd = coolDownFor('429 {"error":{"message":"Rate limit exceeded: free-models-per-day. Add 10 credits to unlock 1000 free model requests per day"}}', now)!;
    expect(cd.why).toBe("day");
    expect(cd.ms).toBe(9 * 3600 * 1000);
  });
});

// Found live on 17 Dec: two slow Gemini models (20 s each) used up the whole budget, so the second provider was never
// asked and the review fell back to the rule check, although the second provider answered in 15 s on its own.
describe("slow Gemini does not starve the second provider", () => {
  const hangGemini = (answer: unknown) => async (url: string | URL | Request, init?: RequestInit) => {
    if (String(url).includes("googleapis.com"))
      return new Promise<Response>((_, reject) => init?.signal?.addEventListener("abort", () => reject(new Error("aborted"))));
    return ok(answer);
  };

  test("time is kept for the second provider, and it answers", async () => {
    vi.stubGlobal("fetch", hangGemini(ANSWER));
    const r = await extractWithModel({ text: TEXT, clientName: null, apiKey: "k", fallback: cfg, timeoutMs: 300, budgetMs: 23_600 });
    expect(r.model).toMatch(/via Groq$/);
  });

  test("a Gemini model that times out is skipped for two minutes", async () => {
    vi.stubGlobal("fetch", hangGemini(ANSWER));
    const r = await extractWithModel({ text: TEXT, clientName: null, apiKey: "k", fallback: cfg, timeoutMs: 200, budgetMs: 30_000 });
    expect(r.model).toMatch(/via Groq$/);
    const cooling = coolingModels();
    expect(cooling.some((c) => c.model === "gemini-3.8-flash" && c.seconds > 100)).toBe(true);
    expect(coolDownFor("gemini-3.8-flash #1: timed out after 15s")).toEqual({ ms: 120_000, why: "busy" });
  });

  test("hedged: the second provider starts while Gemini is still thinking, and its answer is used at once", async () => {
    vi.stubGlobal("fetch", hangGemini(ANSWER));
    const t0 = Date.now();
    const r = await extractWithModel({ text: TEXT, clientName: null, apiKey: "k", fallback: cfg, timeoutMs: 10_000, hedgeMs: 100, budgetMs: 30_000 });
    expect(r.model).toMatch(/via Groq$/);
    expect(Date.now() - t0).toBeLessThan(3_000);
  });

  test("hedged: when Gemini answers in time, the second provider is never called", async () => {
    const called: string[] = [];
    vi.stubGlobal("fetch", async (url: string | URL | Request) => {
      called.push(String(url));
      if (String(url).includes("googleapis.com"))
        return new Response(JSON.stringify({ candidates: [{ content: { parts: [{ text: JSON.stringify(ANSWER) }] } }] }), { status: 200, headers: { "content-type": "application/json" } });
      return ok(ANSWER);
    });
    const r = await extractWithModel({ text: TEXT, clientName: null, apiKey: "k", fallback: cfg, hedgeMs: 2_000 });
    expect(r.model).toBe("gemini-3.8-flash");
    await new Promise((res) => setTimeout(res, 2_300));
    expect(called.some((u) => u.includes("groq.com"))).toBe(false);
  });
});
