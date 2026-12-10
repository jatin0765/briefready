# BriefReady

Turn a vague client request for a website into a draft brief you can quote from.

Paste a client's email, WhatsApp chat or call notes (English or Hinglish). BriefReady:

1. Shows the original request with every extracted requirement highlighted in place.
2. Separates **Confirmed** requirements from **Unclear** wording and **Missing** decisions, across 12 decisions a website quote depends on.
3. Builds a draft brief from Confirmed items only, plus a deliverables checklist.
4. Writes up to 7 prioritised questions to send back to the client.
5. Lets you edit everything and copy the brief or the questions in one click.
6. Re-runs the review when you paste the client's reply, so the open decisions close one by one.

**Live app:** https://briefready-nine-wheat.vercel.app (no sign-in; try the sample buttons)

Built for CodeEncoders India 2026 (Round 2) by Team Cache Me Out.

## How it decides: the model proposes, code decides

| Step | What happens | Where |
| --- | --- | --- |
| Speaker check | Chat lines like `Priya:` or `[10:05] Rahul:` are split by speaker. Only the client's lines count as evidence. | `src/lib/speakers.ts` |
| Extraction | Gemini returns requirements as JSON (slot, statement, exact quote, include or exclude, optional or conditional), validated with Zod, with one retry. | `src/lib/model.ts` |
| Quote verification | Each quote must be found in the client's own words after normalising case, curly quotes, dashes and spacing. If not, the item is removed and shown as removed. | `src/lib/quote.ts`, `src/lib/verify.ts` |
| Support check | Every number in a statement must be in its quote, and most content words must be too. Otherwise the item can only be Unclear. | `src/lib/verify.ts` |
| Rule check | Deterministic rules find budgets (₹25,000/-, 25k, 1.5L), page counts, dates, durations, languages, devices and payment decisions. They run the whole review when no model is available, and act as a recall guard next to the model. | `src/lib/rules.ts`, `src/lib/values.ts` |
| Vague words | A lexicon (modern, simple, quickly, flexible, jaldi...) marks words that are only settled by a concrete value in the same slot: "quickly" needs a dated deadline, "simple" needs a page count. | `src/lib/lexicon.ts` |
| Status rules | Confirmed, Unclear (vague, conflict, check, optional, no year) or Missing per slot. A date without a year never counts as a deadline. Online orders need payment and delivery or pickup decided. | `src/lib/status.ts` |
| Indicators | Coverage = Confirmed ÷ applicable slots. Quote readiness is Blocked while any must-have slot is open or a conflict exists. | `src/lib/status.ts` |
| Brief and questions | Templates only. Nothing the client did not say is added. | `src/lib/brief.ts`, `src/lib/questions.ts` |

## Run it locally

```bash
npm install
cp .env.example .env.local   # add your Gemini API key (optional)
npm run dev                  # http://localhost:3000
npm test                     # engine tests
```

Without `GEMINI_API_KEY` the app runs in rule-check-only mode, and says so on screen.

## Stack

Next.js 16 (App Router, route handler on the Node.js runtime), React 19, TypeScript, Tailwind CSS 4, Motion for React, Zod, chrono-node, @google/genai (Gemini), Vitest. Fonts: Newsreader and Hanken Grotesk (self-hosted via Fontsource). Hosted on Vercel.

## Privacy

No database and nothing written to disk. A request is sent to the server only to run the review, and e-mail addresses and phone numbers are masked in the copy sent to the model. To save the free model quota, a model result for the exact same text is kept in server memory for up to 6 hours and reused (for example when the sample buttons are clicked again). The last review is kept in your own browser (localStorage) so a refresh does not lose it.

## AI use disclosure

- **In the product:** Google Gemini proposes requirements: `gemini-3.8-flash` first, falling back to `gemini-3.7-flash`, `gemini-3.5-flash` and `gemini-3.5-flash-lite` when a model is busy. Code verifies every quote and sets every status. If every model fails, the review runs on the rule check alone and says so on screen.
- **In building it:** Claude (Anthropic) was used for planning, writing code, tests and reviewing the design, working with Jatin Prakash, who made the product decisions, tested it and is responsible for the submission.
- Sample requests in the app are illustrative, written by us. They are not real client messages.
