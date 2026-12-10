/**
 * The comparison run on the live app (GET /api/eval?run=1), 10 Dec 2026, 13:04 UTC.
 * Copied from that run's output; see docs/EVALUATION.md. Not recomputed here, to save the model quota.
 */
export const RECORDED_RUN = {
  at: "10 December 2026, 18:34 IST",
  seconds: 14,
  modelCases: 7,
  modelNote: "7 of 10 BriefReady reviews used the model (all answered by the fallback gemini-3.5-flash-lite); 3 ran on the rule check alone. The plain prompt failed on 2 cases (503 and 429), so its numbers cover 8 cases.",
  rows: [
    { measure: "Must-have decisions matching our labels", briefready: "50 of 50", plain: "Not measured (it gives no statuses)" },
    { measure: "Decisions marked Confirmed that our labels say are not", briefready: "0", plain: "Not measured" },
    { measure: "Numbers or dates in the output that the client never wrote", briefready: "0", plain: "0 (8 cases)" },
    { measure: "Vague words written as requirements", briefready: "1", plain: "5 (8 cases)" },
    { measure: "Open must-have decisions that get a question", briefready: "26 of 26", plain: "6 of 22 (8 cases)" },
    { measure: "Average time per request", briefready: "3.8 s", plain: "Not timed" },
  ],
} as const;
