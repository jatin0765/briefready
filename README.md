# BriefReady

**Know what the client actually asked for.**

[![CI](https://github.com/jatin0765/briefready/actions/workflows/ci.yml/badge.svg)](https://github.com/jatin0765/briefready/actions/workflows/ci.yml)

Project PDF (Round 2): [opens in the browser](https://briefready-nine-wheat.vercel.app/CacheMeOut_BriefReady_Round2.pdf) · [copy in this repo](docs/CacheMeOut_BriefReady_Round2.pdf)

BriefReady turns a vague client request for a website into a draft brief you can quote from. Paste an email, a WhatsApp chat or call notes, in English or Hinglish. BriefReady separates what the client **confirmed** from what is **unclear** or **missing**, checks every requirement against the client's exact words, and writes the questions to send back.

**Live app:** **https://briefready-nine-wheat.vercel.app**. No sign-in. Click a sample request to try it in two clicks.

Built for **CodeEncoders India 2026, Round 2** by **Team Cache Me Out** (Jatin Prakash).

![BriefReady home page](docs/screenshots/home.jpg)

---

## Contents

1. [The problem](#the-problem)
2. [What it does](#what-it-does)
3. [The central workflow](#the-central-workflow)
4. [Architecture](#architecture)
5. [How a requirement is decided](#how-a-requirement-is-decided)
6. [The 12 decisions](#the-12-decisions)
7. [Main technical decisions](#main-technical-decisions)
8. [APIs, models, libraries and services](#apis-models-libraries-and-services)
9. [Evaluation](#evaluation)
10. [Testing and quality](#testing-and-quality)
11. [User testing](#user-testing)
12. [Screenshots](#screenshots)
13. [Project structure](#project-structure)
14. [Run it locally](#run-it-locally)
15. [HTTP endpoints](#http-endpoints)
16. [Privacy and security](#privacy-and-security)
17. [Limitations](#limitations)
18. [Next: Round 3](#next-round-3)
19. [Team and contribution](#team-and-contribution)
20. [AI use disclosure](#ai-use-disclosure)

---

## The problem

Clients ask for websites in a sentence or two: *"Need a modern website quickly. Budget is flexible."* Freelancers and small agencies then either quote on guesses or spend days going back and forth. A general chatbot makes this worse in a quiet way: it writes a confident brief that turns "modern", "quickly" and "flexible" into requirements, and sometimes adds a year or a number the client never said.

BriefReady is built so it cannot do that. The AI only proposes. Code checks every claim against the client's own words and decides every status.

## What it does

| Step | What you see |
| --- | --- |
| **Paste** | A request in English or Hinglish, or one of five sample requests (one tries to instruct the AI). Chats are split by speaker, and only the client's lines count as evidence. Over-long requests are flagged before review, with a one-click trim. |
| **Live review** | The server streams each real step as it happens: reading, rule check, which AI model answered (and any fallback), how many quotes were found or removed, and the final count set by code. |
| **Review** | The original request with every requirement highlighted in place (green confirmed, yellow unclear, wavy line for vague words, dashed red for lines that try to instruct the AI). Twelve decision tiles, a coverage percentage and a quote-readiness badge. Click any requirement and a line connects it to the exact words it came from. **Why?** on any requirement lists every check the code ran and its result. |
| **Edit** | Edit any requirement (the support check runs again, so an edit cannot add facts the client never said), confirm it after checking with the client, mark a decision "Not needed" with a reason, remove a requirement (with undo), or **add one the review missed** by selecting the client's words in the request: it goes through the same quote and support checks as the AI. |
| **Brief and questions** | A draft brief with separate sections for confirmed requirements (each with the client's own quote), explicit exclusions, optional items, **unclear wording**, **decisions still missing**, a deliverables checklist and the **original request quoted** as written. Next to it, up to seven ranked questions for the client in English or Hinglish. Everything is editable. Copy it, print it as a PDF, download it as Markdown or text, or send the questions on WhatsApp. |
| **Client reply** | Paste the client's answers. The review runs again on the request plus the reply, the tiles flip as decisions are confirmed, and the badge can move from *Blocked* to *Ready for human review*. |

Also: light and dark themes, an English or Hindi interface, text size control, a three-step guide for first-time users, keyboard shortcuts (J and K to move, E to edit), and a link preview card for sharing.

## The central workflow

```mermaid
flowchart LR
    A["Client message<br/>email, chat or notes"] --> B["Speaker split<br/>client lines only"]
    B --> C["AI proposes requirements<br/>with exact quotes"]
    B --> D["Rule check<br/>amounts, dates, pages,<br/>devices, languages"]
    C --> E{"Quote found in the<br/>client's own words?"}
    E -- no --> R["Removed,<br/>shown as removed"]
    E -- yes --> F{"Numbers and facts<br/>supported by the quote?"}
    F -- no --> U["Unclear: Check"]
    F -- yes --> G["Item kept"]
    D --> G
    G --> H["Status rules per slot<br/>vague words, conflicts,<br/>missing year, payment"]
    H --> I["12 slots:<br/>Confirmed, Unclear, Missing"]
    I --> J["Coverage and<br/>quote readiness"]
    I --> K["Brief from Confirmed items only"]
    I --> L["Ranked questions, max 7"]
    K --> M["Edit, copy, print, WhatsApp"]
    L --> M
    M -.->|client replies| A
```

## Architecture

```mermaid
flowchart TB
    subgraph Browser["Browser (Next.js client, React 19)"]
        UI["Paste, Review and Brief screens<br/>Motion animations"]
        ST["Status rules, brief composer, questions<br/>(same pure code as the server)"]
        LS[("localStorage<br/>last review, preferences")]
        UI <--> ST
        UI <--> LS
    end

    subgraph Vercel["Vercel (Next.js route handlers, Node.js runtime)"]
        API["POST /api/analyze<br/>rate limit, 6,000 character cap,<br/>6-hour in-memory cache"]
        AN["analyze()<br/>speaker split, vague-word lexicon,<br/>rule check, quote verifier,<br/>support check, recall guard"]
        API --> AN
    end

    subgraph Google["Google Gemini API"]
        GM["gemini-3.8-flash<br/>then 3.7-flash, 3.5-flash,<br/>3.5-flash-lite when busy"]
    end

    subgraph OpenRouterAPI["OpenRouter (second provider)"]
        OM["free models in one call<br/>Gemma 4 26B, Nemotron 3.5 Lightning,<br/>then the free router"]
    end

    UI -- "request text" --> API
    AN -- "masked text, JSON schema" --> GM
    GM -- "structured JSON" --> AN
    AN -. "all Gemini models out of quota or busy" .-> OM
    OM -. "structured JSON" .-> AN
    API -- "items, vague words,<br/>removed claims, notices" --> UI
```

There is no database. The server returns verified items and vague words. Statuses, coverage, readiness, questions and the brief are computed by pure functions (`src/lib/status.ts`, `src/lib/brief.ts`, `src/lib/questions.ts`). The same functions run in the browser, so edits, "Confirm" and "Not needed" update the review instantly without another AI call.

### One review, step by step

```mermaid
sequenceDiagram
    participant U as User
    participant W as Web app
    participant S as /api/analyze
    participant G as Gemini
    U->>W: Paste request, click Review
    W->>S: POST text (and chosen client speaker)
    S->>S: Split speakers, find vague words, run rule check
    S->>G: Masked client text + JSON schema
    G-->>S: Items: slot, statement, quote, include/exclude, condition
    S->>S: Validate with Zod, find each quote, check support
    S->>S: Recall guard adds rule items the model missed
    S-->>W: Verified items, vague words, removed claims
    W->>W: Compute slots, coverage, readiness, questions, brief
    W-->>U: Highlights, tiles, requirements, questions
```

If the model is busy (HTTP 503) or over quota (429), the next model is tried, then the second provider (OpenRouter or Groq) if a key is set. If every model fails, the review runs on the rule check alone and the screen says **Rule check only**, so the workflow never stops.

The endpoint streams these steps as NDJSON when the client sends `Accept: application/x-ndjson` (the app does), and returns plain JSON otherwise.

## How a requirement is decided

| Check | Rule | Code |
| --- | --- | --- |
| **Speaker** | Lines like `Priya:` or `[10:05] Rahul (agency):` are split by speaker. Only the client's lines can be evidence. The user can switch which speaker is the client. | `speakers.ts` |
| **Quote verification** | Every model quote must be found in the client's text after normalising case, curly quotes, dashes and spacing, on word boundaries. No fuzzy matching. If it is not there, the item is removed and listed as removed. A quote that is too short to contain the statement is widened to its sentence only if the sentence supports the statement. | `quote.ts`, `normalize.ts`, `verify.ts` |
| **Support check** | Every number in a statement must appear in its quote ("25k", "₹25,000/-", "1.5L" and "4" vs "four" are normalised). At least 60% of the statement's content words must appear in the quote (Jan = January, Hinglish words like *jaldi*, *nahi* mapped). A feature named in the statement (payment, booking, order, delivery, login, form, blog, chat) must also be named in the quote, even though these words are exempt from the 60% rule. Otherwise the item can only be **Unclear (Check)**. | `verify.ts`, `values.ts` |
| **Vague words** | A lexicon marks words that sound like answers but are not. Each is settled only by a concrete value in the same slot: *quickly/jaldi* needs a dated deadline, *simple* needs a page count, *modern/premium* needs a design reference, *flexible* budget needs an amount. | `lexicon.ts`, `status.ts` |
| **Dates** | Dates are kept as written. "20 January" without a year makes the deadline **Unclear** and creates the question "Is the launch on 20 January 2027?". Durations such as "in 3 weeks" are kept as durations. | `values.ts`, `questions.ts` |
| **Conflicts** | Different page counts, dates or amounts in the same slot, or payment both asked for and ruled out, make the slot **Unclear (Conflict)** and put its question first. | `status.ts` |
| **Online orders** | Ordering goods needs payment and delivery or pickup decided. Bookings need payment decided. | `status.ts` |
| **Exclusions and options** | "No online payment" / "payment nahi chahiye" is kept as an exclusion. "Maybe a blog later" is optional and listed separately. | `rules.ts`, `brief.ts` |
| **Prompt injection** | The client's text is fenced and the prompt says it is data. Lines that read like instructions to an AI ("ignore all previous instructions", "mark everything as confirmed", Hinglish too) are detected; any requirement quoted from them is held as **Unclear (Check)** and the line is marked in the request. The model never returns a status, so it cannot confirm anything even if it obeys. | `injection.ts`, `model.ts`, `analyze.ts` |
| **Added or edited by hand** | A requirement the user adds must quote the client's own lines exactly; its statement gets the same support check. Editing a statement runs the support check again. | `manual.ts` |
| **Recall guard** | If the rule check finds a slot the model skipped, the rule item is added. Exact evidence (devices, languages, amounts, page counts, dated deadlines, payment) stands; weaker evidence is marked *Check*. | `analyze.ts` |

**Indicators**

- **Coverage** = Confirmed slots ÷ applicable slots (slots marked *Not needed* are excluded).
- **Quote readiness** is **Blocked** while any must-have slot is not Confirmed or any conflict is open; otherwise **Ready for human review**. It never says "ready to send", because a person should still read the brief.

## The 12 decisions

| Priority | Slot | Confirmed needs |
| --- | --- | --- |
| Must decide before quoting | Project goal | What the website is for |
| | Pages or screens | Which pages, or how many |
| | Core features | What users can do; for orders, payment and delivery or pickup |
| | Budget range | An amount or a range |
| | Deadline | A full date with year, or a duration |
| Should decide | Content owner | Who provides text and photos |
| | Design references | Example sites, colours or brand assets |
| | Definition of done | How the client will accept the work |
| | Hosting and domain | Who owns or buys them |
| Good to know | Devices and browsers | Phones, tablets, computers |
| | Languages | Which languages |
| | Revisions | How many rounds of changes |

## Main technical decisions

| Decision | Why |
| --- | --- |
| **The model never sets a status** | Status is the part that must be trustworthy. Code decides it from verifiable evidence, so a confident model cannot mark something Confirmed. |
| **Exact quote matching, no fuzzy match** | A fuzzy match would let paraphrases through. Normalising only case, quotes, dashes and spacing keeps matching strict but tolerant of formatting. |
| **Templates for the brief and questions** | A generated brief can drift from the evidence. Templates fill only from Confirmed items, so nothing unconfirmed appears. |
| **Rule check alongside the model** | Deterministic rules catch amounts, dates and page counts reliably, keep the app working with no model, and act as a recall guard. |
| **One model call per review** | Keeps a review at about 3 to 6 seconds and about ₹2. An extra model "judge" step was dropped because the code check already blocks added details. |
| **Model fallback chain with cool-down** | Free-tier models are sometimes busy or out of quota. Falling back keeps the AI path available more often. A model that returns "quota used up" is skipped until Google's daily reset (midnight Pacific time), and a busy one for 20 seconds, so reviews do not wait on calls that will fail; the rule check covers the rest. `GET /api/health` lists models that are cooling down. |
| **No database** | Nothing to secure or delete. The last review is kept only in the user's own browser. |
| **Pure status functions shared by server and browser** | Edits and overrides recompute instantly and identically to the server. |
| **Every status explains itself** | `explain.ts` mirrors the status rules and lists each check with its result. A test runs it on every item of every sample, evaluation case and 120 random requests: a Confirmed item never shows a failed check, an Unclear one always shows at least one. |
| **Streamed progress instead of a spinner** | The loading screen shows the server's real steps, so a slow free-tier model is visible as "busy, trying the next model" rather than a frozen screen. |
| **CSS and Motion 3D instead of WebGL** | Crisp text, small download, smooth on low-end phones, and it respects reduced-motion settings. |

## APIs, models, libraries and services

| Name | Version | Used for |
| --- | --- | --- |
| Google Gemini API (`gemini-3.8-flash`) | GA model | Proposes requirements as structured JSON. Fallbacks: `gemini-3.7-flash`, `gemini-3.5-flash`, `gemini-3.5-flash-lite` |
| OpenRouter (`openrouter/free`) or Groq (`openai/gpt-oss-120b`), optional | Free plans | Second provider when every Gemini model is out of quota or busy: OpenAI-compatible endpoint, strict JSON schema (plain JSON mode if a model lacks it). The live demo uses OpenRouter: Gemma 4 26B, then Nemotron 3.5 Lightning, then its free router. Any OpenAI-compatible provider can be set instead. |
| `@google/genai` | 3.9.0 | Gemini SDK (structured output with a JSON schema, low thinking level) |
| Next.js | 16.5.1 | App Router, route handlers on the Node.js runtime |
| React | 19.3.1 | UI |
| TypeScript | 5.9 | Types |
| Tailwind CSS | 4.3.3 | Styling with a theme of CSS variables (light and dark) |
| Motion (for React) | 15.0.2 | Springs, layout animations, 3D scene, tile flips |
| Zod | 4.6.7 | Validates every model response |
| chrono-node | 2.10.3 | Date parsing (keeps whether a year was stated) |
| Vitest | 5.1.2 | 79 tests in 8 files: engine, evaluation, prompt injection, manual add and explanations, model cool-down, second provider, seeded fuzz tests |
| axe-core | 4.14.1 | Accessibility audit (WCAG 2.1 A and AA) of 10 screens, light and dark |
| GitHub Actions | | CI: type check, lint, tests and a production build on every push |
| Fontsource: Newsreader, Hanken Grotesk, Noto Sans Devanagari | 5.3 | Self-hosted fonts, including Hindi |
| Vercel | Hobby | Hosting and deployment from GitHub |
| GitHub | | Source code |

**Datasets:** none. **Templates:** the brief and question templates are our own (`src/lib/brief.ts`, `src/lib/questions.ts`). The 5 sample requests and the 10 evaluation requests were written by the team and are illustrative, not real client messages.

## Evaluation

Ten requests (bakery, one-liner, Hinglish, chat, clinic, photographer, coaching, restaurant with a budget conflict, a long email, an agency chat), each run through BriefReady and through a plain prompt on the same Gemini model. Run on the live app on 10 December 2026.

| Measure | BriefReady | Plain prompt |
| --- | --- | --- |
| Must-have slot statuses matching our labels | 50 of 50 | has no statuses |
| Open must-have decisions that get a question | **26 of 26** | 6 of 22 |
| Vague words written as requirements | **1** | 5 |
| Numbers or dates added that the client never said | 0 | 0 |
| Average time per request | 3.8 s | |

**Every case, live:** [/evaluation](https://briefready-nine-wheat.vercel.app/evaluation) shows this comparison and the rule-check evaluation recomputed on every deploy, case by case.

**Read the caveats before quoting these numbers:** the set is small and labelled by us; three rule-check mistakes were fixed on these same cases (so 50 of 50 is a regression check, not a held-out score); free-tier limits meant 3 of 10 reviews ran on the rule check and the plain prompt failed on 2 cases. Full details: [docs/EVALUATION.md](docs/EVALUATION.md). The runner is `src/lib/eval/` and `GET /api/eval?run=1&token=...` (locked: needs `EVAL_TOKEN` on the server, because each run makes about 20 model calls).

## Testing and quality

| What | How | Result |
| --- | --- | --- |
| Unit and integration tests | `npm test` (Vitest), run by CI on every push | 79 passing |
| Seeded fuzz tests | Random requests mixing English, Hindi, Hinglish, emoji, ₹ amounts, curly quotes and zero-width characters: quotes must be found with exact offsets, invented words never match, added numbers always fail, the whole pipeline never throws | Found and fixed 4 real bugs: emoji shifted highlight offsets; "January 1.5L" read as 1 January; "January 2027" written as 1 January 2027; "20 January 20" read as the year 2020 |
| Prompt injection | 8 English and Hinglish attack lines must be caught; samples and the 10 evaluation cases must raise no false alarm; a model that obeys the attack still cannot confirm anything | Passing |
| Accessibility | `npm run a11y` (axe-core, WCAG 2.1 A and AA) on home, review, add dialog, brief and evaluation, light and dark | 0 violations after fixing contrast and two accessible names |
| Evaluation regression | The 10 labelled cases with the rule check | 50 of 50 must-have decisions match; 0 false Confirmed |

## User testing

**6 people tested the live app on 11 December 2026** (Google Form with three fixed tasks, then a short questionnaire). Who they were: 4 students (computer science or IT), 1 freelance web developer, 1 person at a web agency or IT company. 3 used a phone and 3 a laptop. 2 had often received vague client requests and 4 sometimes.

Tasks: run the bakery sample and press Review; find one Unclear requirement and open its “Why?”; edit one item, open the brief and copy it. Optional: select client words and add a requirement.

| Question | Result (6 responses) |
|---|---|
| Finished the three tasks without help | 5 of 6 (one finished two of three and did not say where they stopped) |
| Tried the optional “Add requirement” task | 5 of 6 tried it and it worked; 1 skipped it |
| Ease of use (1 to 5) | average 4.3 (scores 4, 3, 4, 5, 5, 5) |
| Difference between Confirmed, Unclear and Missing clear | Yes, 6 of 6 |
| Seeing the client's exact words helped | Yes, 6 of 6 |
| “Why?” explanation useful | Yes 5, somewhat 1 |
| Trust in the brief and questions (1 to 5) | average 4.7 |
| Likely to use for a real project (1 to 5) | 5 from all 6 |

What they said (only people who agreed to be quoted, without names): “it is good to go” (student); “it was very pleasing for me” (web agency). Asked what they would change, 4 said nothing and 2 suggested a more polished or more realistic UI.

**How to read this.** Six people is a small group, mostly students, and the answers are self-reported and generous, so this is a usability check, not proof. Nobody reported a blocking problem, so no change was made because of it. The UI suggestion is noted for the next round. The raw responses are not published because they contain personal data.


## Screenshots

| Review: click a requirement to see its source | After the client's reply |
| --- | --- |
| ![Review with connector line](docs/screenshots/review-connector.jpg) | ![Review after reply](docs/screenshots/review-after-reply.jpg) |

| Brief and questions | Dark mode, Hinglish request with a conflict |
| --- | --- |
| ![Brief](docs/screenshots/brief.jpg) | ![Dark mode review](docs/screenshots/review-dark.jpg) |

| Hindi interface | Mobile |
| --- | --- |
| ![Hindi home](docs/screenshots/home-hindi.jpg) | ![Mobile review](docs/screenshots/mobile-review.jpg) |

*These screenshots come from a local run without an API key, so they show the "Rule check only" chip. The live app shows "AI extraction, code-verified".*

## Project structure

```
src/
  app/
    page.tsx, layout.tsx, globals.css     App shell, fonts, theme tokens
    api/analyze/route.ts                  The review endpoint
    api/health/route.ts                   Setup check (model configured, sample runs)
    api/eval/route.ts                     10-case evaluation
    evaluation/page.tsx                   Public evaluation page, recomputed on deploy
    error.tsx, global-error.tsx           Error screens
    opengraph-image.png, icon.svg         Link preview and app icon
  components/
    App.tsx                               Stages, state, keyboard, reply flow
    PasteScreen.tsx, HeroScene.tsx        Home page and 3D opening scene
    RequestPane.tsx, RequirementsPane.tsx Review panes
    SlotStrip.tsx, Indicators.tsx         Tiles, coverage, readiness
    Connector.tsx, Tour.tsx, Loading.tsx  Connector line, guide, live scan
    BriefScreen.tsx                       Brief, questions, WhatsApp, print, download, reply
    AddDialog.tsx, CheckList.tsx          Add a missed requirement; the checks behind a status
    Shortcuts.tsx                         Keyboard shortcuts (press ?)
    Header.tsx, prefs.tsx, InfoBadge.tsx  Navigation, theme, language, text size
  lib/
    analyze.ts      Orchestrates one review
    model.ts        Gemini call, second provider (OpenAI-compatible), JSON schema, Zod, fallback chain, cool-downs, masking
    quote.ts, normalize.ts, verify.ts     Quote matching and support check
    rules.ts, values.ts, lexicon.ts       Rule check, value parsing, vague words
    speakers.ts     Chat speaker split
    status.ts       Item and slot status, coverage, readiness
    questions.ts    English and Hinglish questions
    brief.ts        Brief composer, plain-text and Markdown export
    injection.ts    Prompt-injection guard
    manual.ts       Requirements added or edited by hand
    explain.ts      The checks behind each status ("Why?")
    slots.ts, strings.ts, samples.ts      Slot definitions, UI strings (en, hi), samples
    eval/           Evaluation cases and runner
    __tests__/      Engine, injection, manual and explain, and fuzz tests
scripts/
  a11y.py           Accessibility audit (axe-core, Playwright)
.github/workflows/
  ci.yml            Type check, lint, tests and build on every push
docs/
  EVALUATION.md     Evaluation results and caveats
  screenshots/
```

## Run it locally

Requires Node.js 20 or newer.

```bash
git clone https://github.com/jatin0765/briefready
cd briefready
npm install
cp .env.example .env.local   # add GEMINI_API_KEY (optional)
npm run dev                  # http://localhost:3000
npm test                     # 79 tests
npm run typecheck && npm run lint
npm run a11y                 # needs the app running on port 3100 and Python Playwright
```

| Variable | Required | Purpose |
| --- | --- | --- |
| `GEMINI_API_KEY` | No | Turns on AI extraction. Without it, the app runs in rule-check-only mode and says so. |
| `GEMINI_MODEL` | No | Overrides the first model tried (default `gemini-3.8-flash`). |
| `FALLBACK_API_KEY` | No | A key for a second, OpenAI-compatible provider, tried after every Gemini model. An OpenRouter key (`sk-or-...`) uses OpenRouter's free router; any other key uses Groq. |
| `FALLBACK_BASE_URL`, `FALLBACK_MODELS` | No | Point the second provider elsewhere (for example OpenRouter or GitHub Models) and choose its models, comma separated. |
| `NEXT_PUBLIC_REPO_URL` | No | Repository link shown in the app. |
| `NEXT_PUBLIC_PDF_URL` | No | Project PDF link shown in the footer. |

Never commit a key. `.env*` files are git-ignored; on Vercel the key is an environment variable.

## HTTP endpoints

| Endpoint | Purpose |
| --- | --- |
| `POST /api/analyze` | Body `{ "text": "...", "clientSpeaker": "Priya" }`. Returns verified items, vague words, removed claims, instruction-like lines, speakers and notices. With `Accept: application/x-ndjson` it streams one progress line per step, then the result. Limited to 6,000 characters and 20 reviews per connection per hour. |
| `GET /api/health` | Whether a model key is configured. `?ping=1` runs a tiny review; `?ping=1&provider=fallback` tests the second provider alone; `?sample=bakery&reply=1` shows how each item and slot was decided. Lists models cooling down after quota errors. Never returns a key. |
| `GET /api/eval?run=1&token=...` | Runs the 10-case evaluation (about 20 model calls). Disabled unless `EVAL_TOKEN` is set on the server. |

## Privacy and security

- No database and nothing written to disk. The last review is stored only in the user's own browser.
- E-mail addresses and phone numbers are masked in the copy sent to the model, for both providers. Free models on OpenRouter may be served by providers that log or train on inputs, which is acceptable for the illustrative demo requests but not for real client data.
- The client's text is fenced in the prompt and treated as data; lines that try to instruct the AI are detected and cannot confirm anything.
- A damaged or outdated saved review is checked before it is restored and dropped if invalid; error screens offer to clear it.
- To save the free model quota, a model result for the exact same text is kept in server memory for up to 6 hours and reused.
- The Gemini key lives only in Vercel environment variables. The setup check never returns it.
- The demo runs on Gemini's free tier, where Google may use content to improve its products. For real client data, a paid key should be used.

## Limitations

- Websites only. Mobile apps and other project types are planned for Round 3.
- Hinglish support covers common words and patterns, not full Hindi in Devanagari script.
- In the Hindi interface, the "Why?" checks and the live progress lines are still in English.
- The prompt-injection guard is pattern based: it catches common phrasings, not every possible one. The main protection is that the model cannot set a status.
- Twelve fixed slots suit small business websites; larger projects need more.
- On the free tier, busy models can push a review to the rule check, which is less flexible with unusual wording.
- The evaluation is small and self-labelled.

## Next: Round 3

1. **Reply reconciliation:** compare the client's reply with the open questions item by item, show a clear before and after for each decision, and flag answers that contradict the original request.
2. **Full Hinglish:** a larger Hinglish lexicon and Devanagari support, tested on real-style chats.
3. **More project types:** checklists for mobile apps, e-commerce stores and landing pages, chosen automatically from the request.

## Team and contribution

**Team Cache Me Out** — one member.

- **Jatin Prakash:** problem choice and product idea, all product and design decisions, the Round 1 plan, testing on desktop and phone, deployment setup (GitHub, Vercel, Gemini key), evaluation runs on the live app, and the submission.

## AI use disclosure

- **In the product:** Google Gemini proposes requirements as structured JSON. Code verifies every quote and sets every status. If every model fails, the review runs on the rule check alone and says so.
- **In building it:** Claude (Anthropic) was used as an AI assistant for planning, writing code and tests, design, and review, working with Jatin Prakash, who directed the work, made the decisions, tested it and is responsible for the submission.
- **Content:** the sample and evaluation requests are illustrative and written by the team. No real client data was used.
