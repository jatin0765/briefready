# BriefReady

**Know what the client actually asked for.**

[![CI](https://github.com/jatin0765/briefready/actions/workflows/ci.yml/badge.svg)](https://github.com/jatin0765/briefready/actions/workflows/ci.yml)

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
10. [User testing](#user-testing)
11. [Screenshots](#screenshots)
12. [Project structure](#project-structure)
13. [Run it locally](#run-it-locally)
14. [HTTP endpoints](#http-endpoints)
15. [Privacy and security](#privacy-and-security)
16. [Limitations](#limitations)
17. [Next: Round 3](#next-round-3)
18. [Team and contribution](#team-and-contribution)
19. [AI use disclosure](#ai-use-disclosure)

---

## The problem

Clients ask for websites in a sentence or two: *"Need a modern website quickly. Budget is flexible."* Freelancers and small agencies then either quote on guesses or spend days going back and forth. A general chatbot makes this worse in a quiet way: it writes a confident brief that turns "modern", "quickly" and "flexible" into requirements, and sometimes adds a year or a number the client never said.

BriefReady is built so it cannot do that. The AI only proposes. Code checks every claim against the client's own words and decides every status.

## What it does

| Step | What you see |
| --- | --- |
| **Paste** | A request in English or Hinglish, or one of four sample requests. Chats are split by speaker, and only the client's lines count as evidence. |
| **Review** | The original request with every requirement highlighted in place (green confirmed, yellow unclear, wavy line for vague words). Twelve decision tiles, a coverage percentage and a quote-readiness badge. Click any requirement and a line connects it to the exact words it came from. |
| **Brief and questions** | A draft brief with separate sections for confirmed requirements (each with the client's own quote), explicit exclusions, optional items, **unclear wording**, **decisions still missing**, a deliverables checklist and the **original request quoted** as written. Next to it, up to seven ranked questions for the client in English or Hinglish. Everything is editable. Copy it, print it as a PDF, or send the questions on WhatsApp. |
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

    UI -- "request text" --> API
    AN -- "masked text, JSON schema" --> GM
    GM -- "structured JSON" --> AN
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

If the model is busy (HTTP 503) or over quota (429), the next model is tried. If every model fails, the review runs on the rule check alone and the screen says **Rule check only**, so the workflow never stops.

## How a requirement is decided

| Check | Rule | Code |
| --- | --- | --- |
| **Speaker** | Lines like `Priya:` or `[10:05] Rahul (agency):` are split by speaker. Only the client's lines can be evidence. The user can switch which speaker is the client. | `speakers.ts` |
| **Quote verification** | Every model quote must be found in the client's text after normalising case, curly quotes, dashes and spacing, on word boundaries. No fuzzy matching. If it is not there, the item is removed and listed as removed. A quote that is too short to contain the statement is widened to its sentence only if the sentence supports the statement. | `quote.ts`, `normalize.ts`, `verify.ts` |
| **Support check** | Every number in a statement must appear in its quote ("25k", "₹25,000/-", "1.5L" and "4" vs "four" are normalised). At least 60% of the statement's content words must appear in the quote (Jan = January, Hinglish words like *jaldi*, *nahi* mapped). Otherwise the item can only be **Unclear (Check)**. | `verify.ts`, `values.ts` |
| **Vague words** | A lexicon marks words that sound like answers but are not. Each is settled only by a concrete value in the same slot: *quickly/jaldi* needs a dated deadline, *simple* needs a page count, *modern/premium* needs a design reference, *flexible* budget needs an amount. | `lexicon.ts`, `status.ts` |
| **Dates** | Dates are kept as written. "20 January" without a year makes the deadline **Unclear** and creates the question "Is the launch on 20 January 2027?". Durations such as "in 3 weeks" are kept as durations. | `values.ts`, `questions.ts` |
| **Conflicts** | Different page counts, dates or amounts in the same slot, or payment both asked for and ruled out, make the slot **Unclear (Conflict)** and put its question first. | `status.ts` |
| **Online orders** | Ordering goods needs payment and delivery or pickup decided. Bookings need payment decided. | `status.ts` |
| **Exclusions and options** | "No online payment" / "payment nahi chahiye" is kept as an exclusion. "Maybe a blog later" is optional and listed separately. | `rules.ts`, `brief.ts` |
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
| **Model fallback chain** | Free-tier models are sometimes busy. Falling back keeps the AI path available more often; the rule check covers the rest. |
| **No database** | Nothing to secure or delete. The last review is kept only in the user's own browser. |
| **Pure status functions shared by server and browser** | Edits and overrides recompute instantly and identically to the server. |
| **CSS and Motion 3D instead of WebGL** | Crisp text, small download, smooth on low-end phones, and it respects reduced-motion settings. |

## APIs, models, libraries and services

| Name | Version | Used for |
| --- | --- | --- |
| Google Gemini API (`gemini-3.8-flash`) | GA model | Proposes requirements as structured JSON. Fallbacks: `gemini-3.7-flash`, `gemini-3.5-flash`, `gemini-3.5-flash-lite` |
| `@google/genai` | 3.9.0 | Gemini SDK (structured output with a JSON schema, low thinking level) |
| Next.js | 16.5.1 | App Router, route handlers on the Node.js runtime |
| React | 19.3.1 | UI |
| TypeScript | 5.9 | Types |
| Tailwind CSS | 4.3.3 | Styling with a theme of CSS variables (light and dark) |
| Motion (for React) | 15.0.2 | Springs, layout animations, 3D scene, tile flips |
| Zod | 4.6.7 | Validates every model response |
| chrono-node | 2.10.3 | Date parsing (keeps whether a year was stated) |
| Vitest | 5.1.2 | 35 tests (engine + evaluation rules) |
| Fontsource: Newsreader, Hanken Grotesk, Noto Sans Devanagari | 5.3 | Self-hosted fonts, including Hindi |
| Vercel | Hobby | Hosting and deployment from GitHub |
| GitHub | | Source code |

**Datasets:** none. **Templates:** the brief and question templates are our own (`src/lib/brief.ts`, `src/lib/questions.ts`). The 4 sample requests and the 10 evaluation requests were written by the team and are illustrative, not real client messages.

## Evaluation

Ten requests (bakery, one-liner, Hinglish, chat, clinic, photographer, coaching, restaurant with a budget conflict, a long email, an agency chat), each run through BriefReady and through a plain prompt on the same Gemini model. Run on the live app on 10 December 2026.

| Measure | BriefReady | Plain prompt |
| --- | --- | --- |
| Must-have slot statuses matching our labels | 50 of 50 | has no statuses |
| Open must-have decisions that get a question | **26 of 26** | 6 of 22 |
| Vague words written as requirements | **1** | 5 |
| Numbers or dates added that the client never said | 0 | 0 |
| Average time per request | 3.8 s | |

**Read the caveats before quoting these numbers:** the set is small and labelled by us; three rule-check mistakes were fixed on these same cases (so 50 of 50 is a regression check, not a held-out score); free-tier limits meant 3 of 10 reviews ran on the rule check and the plain prompt failed on 2 cases. Full details: [docs/EVALUATION.md](docs/EVALUATION.md). The runner is `src/lib/eval/` and `GET /api/eval?run=1`.

## User testing

Planned for 12 December 2026 with 5 to 6 people (fixed tasks and a short feedback form). Results, including what we changed because of them, will be added here. If testing does not happen, this section will say so.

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
    opengraph-image.png, icon.svg         Link preview and app icon
  components/
    App.tsx                               Stages, state, keyboard, reply flow
    PasteScreen.tsx, HeroScene.tsx        Home page and 3D opening scene
    RequestPane.tsx, RequirementsPane.tsx Review panes
    SlotStrip.tsx, Indicators.tsx         Tiles, coverage, readiness
    Connector.tsx, Tour.tsx, Loading.tsx  Connector line, guide, live scan
    BriefScreen.tsx                       Brief, questions, WhatsApp, print, reply
    Header.tsx, prefs.tsx, InfoBadge.tsx  Navigation, theme, language, text size
  lib/
    analyze.ts      Orchestrates one review
    model.ts        Gemini call, JSON schema, Zod, fallback chain, masking
    quote.ts, normalize.ts, verify.ts     Quote matching and support check
    rules.ts, values.ts, lexicon.ts       Rule check, value parsing, vague words
    speakers.ts     Chat speaker split
    status.ts       Item and slot status, coverage, readiness
    questions.ts    English and Hinglish questions
    brief.ts        Brief composer and plain-text export
    slots.ts, strings.ts, samples.ts      Slot definitions, UI strings (en, hi), samples
    eval/           Evaluation cases and runner
    __tests__/      Engine tests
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
npm test                     # 35 tests
```

| Variable | Required | Purpose |
| --- | --- | --- |
| `GEMINI_API_KEY` | No | Turns on AI extraction. Without it, the app runs in rule-check-only mode and says so. |
| `GEMINI_MODEL` | No | Overrides the first model tried (default `gemini-3.8-flash`). |
| `NEXT_PUBLIC_REPO_URL` | No | Repository link shown in the app. |
| `NEXT_PUBLIC_PDF_URL` | No | Project PDF link shown in the footer. |

Never commit a key. `.env*` files are git-ignored; on Vercel the key is an environment variable.

## HTTP endpoints

| Endpoint | Purpose |
| --- | --- |
| `POST /api/analyze` | Body `{ "text": "...", "clientSpeaker": "Priya" }`. Returns verified items, vague words, removed claims, speakers and notices. Limited to 6,000 characters and 20 reviews per connection per hour. |
| `GET /api/health` | Whether a model key is configured. `?ping=1` runs a tiny review; `?sample=bakery&reply=1` shows how each item and slot was decided. Never returns the key. |
| `GET /api/eval?run=1` | Runs the 10-case evaluation (about 20 model calls). |

## Privacy and security

- No database and nothing written to disk. The last review is stored only in the user's own browser.
- E-mail addresses and phone numbers are masked in the copy sent to the model.
- To save the free model quota, a model result for the exact same text is kept in server memory for up to 6 hours and reused.
- The Gemini key lives only in Vercel environment variables. The setup check never returns it.
- The demo runs on Gemini's free tier, where Google may use content to improve its products. For real client data, a paid key should be used.

## Limitations

- Websites only. Mobile apps and other project types are planned for Round 3.
- Hinglish support covers common words and patterns, not full Hindi in Devanagari script.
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
