# Evaluation (run 1, 10 Dec 2026)

**What was compared:** the same 10 website requests, run through BriefReady and through a plain prompt on the same Gemini model ("You help a web agency. Read the client's message and write a short project brief. Return JSON with requirements and questions to ask the client before quoting.").

**How:** `GET /api/eval?run=1` on the live app (`src/lib/eval/`). Run at 2026-12-10T13:04Z (18:34 IST), 14 seconds in total.

## Results

| Measure | BriefReady | Plain prompt |
| --- | --- | --- |
| Must-have slot status matches our labels | 50 of 50 | not measured (it has no statuses) |
| Slot marked Confirmed that our labels say is not | 0 | not measured |
| Slot marked Missing that the client did mention | 0 | not measured |
| Numbers, amounts or dates in the output that are not in the client's text | 0 | 0 (8 cases) |
| Vague words written as requirements ("modern", "quickly", "simple", "premium") | 1 | 5 (8 cases) |
| Open must-have decisions that get a question | 26 of 26 | 6 of 22 (8 cases) |
| Average time per request | 3.8 s | not timed |

## Read this before quoting the numbers

- **Small and labelled by us.** 10 illustrative requests written by the team, and the expected status for each of the 5 must-have slots was set by us. This is not an independent benchmark.
- **Development set.** Three rule-check mistakes were found and fixed on these same cases before this run ("think about the budget" read as an About page; shipping by courier not counted as delivery; "fast" treated as a deadline word). Treat 50 of 50 as a regression check, not a held-out score.
- **Free-tier limits affected the run.** 7 of 10 BriefReady reviews used the model (all answered by the fallback `gemini-3.5-flash-lite`, because the larger models were busy or over quota). 3 reviews (photographer, restaurant, saree email) ran on the rule check alone. The plain prompt failed on 2 cases (503 high demand, 429 quota), so its numbers cover 8 cases.
- **Question matching for the plain prompt is by keywords** (for example "budget", "cost", "price" for the budget slot). A question phrased without those words would be missed, so 6 of 22 may undercount slightly.
- **"Invented numbers" only checks digits and amounts.** Neither system added a number on this run. It does not catch invented words or features.

## Per case (BriefReady)

| Case | Mode | Goal | Pages | Features | Budget | Deadline |
| --- | --- | --- | --- | --- | --- | --- |
| bakery | model | C | U | U | U | U |
| one-line | model | M | M | M | M | U |
| hinglish | model | M | U | C | M | U |
| chat | model | C | U | C | C | C |
| clinic | model | C | C | C | C | C |
| photographer | rules | C | U | M | C | C |
| coaching | model | C | C | C | C | C |
| restaurant | rules | C | M | C | U | U |
| saree-email | rules | C | U | C | M | M |
| agency-chat | model | C | M | M | U | U |

C = Confirmed, U = Unclear, M = Missing. All 50 match the labels in `src/lib/eval/cases.ts`.
