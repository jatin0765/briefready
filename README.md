# BriefReady

**Know what the client actually asked for.**

[![CI](https://github.com/jatin0765/briefready/actions/workflows/ci.yml/badge.svg)](https://github.com/jatin0765/briefready/actions/workflows/ci.yml)

**Project PDF (Round 3):** [opens in the browser](https://briefready-nine-wheat.vercel.app/CacheMeOut_BriefReady_Round3.pdf) · [copy in this repo](docs/CacheMeOut_BriefReady_Round3.pdf)  
Round 2 PDF, for comparison: [opens in the browser](https://briefready-nine-wheat.vercel.app/CacheMeOut_BriefReady_Round2.pdf) · [copy in this repo](docs/CacheMeOut_BriefReady_Round2.pdf)

BriefReady turns a vague client request for a website, a mobile app or an online store into a draft brief you can quote from. Paste an email, a WhatsApp chat or call notes, in English, Hinglish or Hindi (Devanagari). BriefReady separates what the client **confirmed** from what is **unclear** or **missing**, checks every requirement against the client's exact words, writes the questions to send back, and when the client replies, shows which question each answer settles and what it contradicts.

**Live app:** **https://briefready-nine-wheat.vercel.app**. **No account and no demo login needed:** the app has no sign-in at all, so everything works as soon as the page opens. Click a sample request to try it in two clicks.

Built for **CodeEncoders India 2026** (Round 2, finished in Round 3) by **Team Cache Me Out** (Jatin Prakash).

## New in Round 3 (try each in 30 seconds)

| The three improvements named at the end of Round 2 | How to try it on the live app |
| --- | --- |
| **1. Client-reply reconciliation.** Each answer in the client's reply is matched to the question it settles, with the client's exact words and the status before and after. A reply that contradicts the request (a different budget, date or page count, or a feature first asked for and then ruled out) is flagged with both quotes. Nothing changes until you accept it; accept, don't use and undo are kept in a history. | Click **Bakery website** → **See brief and questions** → **Use the sample reply** → **Update review with reply**. The panel *What the client's reply settles* maps the 5 answers to their 5 questions. |
| **2. Full Hinglish and Devanagari.** Hindi in Devanagari, Hinglish and mixed scripts are reviewed, with quotes in the client's own script; Hindi dates, amounts (50 हज़ार, 1 लाख), durations and vague words are understood; client questions can be sent in English, Hinglish or Hindi; the Hindi interface now covers the "Why?" checks and progress too. | Click **Hindi request**. Switch the interface to हिंदी with the language button, and the questions to **हिंदी** on the brief screen. |
| **3. More project types.** Mobile apps, online stores and landing pages are recognised from the client's words and get their own decisions (platforms, log-in, store listing; products, payments, shipping, returns; the main action). A logo, social media management or ads are listed as out of scope instead of being priced by accident. If the guess is wrong, pick the right type from the menu next to the review title and the review runs again with its decisions. | Click **Mobile app** or **Online store** (the store one also asks for a logo). |

Also new: a **Service status** page ([/status](https://briefready-nine-wheat.vercel.app/status)) showing which AI path answers and how often the quote check removes an AI claim; after user testing, the **message to the client names out-of-scope work** (logo, social media…) in the language of the questions, and phones get a full-width **Accept all answers**; a **History of changes** timeline (every edit, removal, confirmation, "not needed" and reply decision, with its time), statements shown in the client's language for Hinglish and Hindi requests, a **held-out evaluation** labelled before its first run, pasted HTML is cleaned to plain text, the browser back button moves between screens, an e-mail "Subject:" line no longer leaks into quotes, vague words stay out of the goal line of the brief, and a second evaluation set in Hinglish and Hindi. The full log with commits is in [docs/ROUND3.md](docs/ROUND3.md).

![BriefReady home page](docs/screenshots/home.jpg)

---

## Contents

1. [New in Round 3](#new-in-round-3-try-each-in-30-seconds)
2. [The problem](#the-problem)
3. [What it does](#what-it-does)
4. [The central workflow](#the-central-workflow)
5. [Architecture](#architecture)
6. [How a requirement is decided](#how-a-requirement-is-decided)
7. [The decisions](#the-decisions)
8. [Main technical decisions](#main-technical-decisions)
9. [APIs, models, libraries and services](#apis-models-libraries-and-services)
10. [Evaluation](#evaluation)
11. [Testing and quality](#testing-and-quality)
12. [User testing](#user-testing)
13. [Screenshots](#screenshots)
14. [Project structure](#project-structure)
15. [Run it locally](#run-it-locally)
16. [HTTP endpoints](#http-endpoints)
17. [Privacy and security](#privacy-and-security)
18. [Limitations](#limitations)
19. [Roadmap](#roadmap)
20. [Team and contribution](#team-and-contribution)
21. [AI use disclosure](#ai-use-disclosure)

---

## The problem

Clients ask for websites in a sentence or two: *"Need a modern website quickly. Budget is flexible."* Freelancers and small agencies then either quote on guesses or spend days going back and forth. A general chatbot makes this worse in a quiet way: it writes a confident brief that turns "modern", "quickly" and "flexible" into requirements, and sometimes adds a year or a number the client never said.

BriefReady is built so it cannot do that. The AI only proposes. Code checks every claim against the client's own words and decides every status.

## What it does

| Step | What you see |
| --- | --- |
| **Paste** | A request in English, Hinglish or Hindi, or one of eight sample requests (a website, a mobile app, an online store, a Hindi request, a chat, and one that tries to instruct the AI). Pasted HTML is turned into plain text. Chats are split by speaker, and only the client's lines count as evidence. Over-long requests are flagged before review, with a one-click trim. |
| **Live review** | The server streams each real step as it happens: reading, rule check, which AI model answered (and any fallback), how many quotes were found or removed, and the final count set by code. |
| **Review** | The original request with every requirement highlighted in place (green confirmed, yellow unclear, wavy line for vague words, dashed red for lines that try to instruct the AI). Decision tiles (12 for a website, more for an app or a store), a coverage percentage and a quote-readiness badge. Click any requirement and a line connects it to the exact words it came from. **Why?** on any requirement lists every check the code ran and its result. |
| **Edit** | Edit any requirement (the support check runs again, so an edit cannot add facts the client never said), confirm it after checking with the client, mark a decision "Not needed" with a reason, remove a requirement (with undo), or **add one the review missed** by selecting the client's words in the request: it goes through the same quote and support checks as the AI. |
| **Brief and questions** | A draft brief with separate sections for confirmed requirements (each with the client's own quote), explicit exclusions, optional items, **unclear wording**, **decisions still missing**, a deliverables checklist and the **original request quoted** as written. Next to it, up to seven ranked questions for the client in English, Hinglish or Hindi. Work outside the product (a logo, social media) is listed as out of scope. Everything is editable. Copy it, print it as a PDF, download it as Markdown or text, or send the questions on WhatsApp. |
| **History** | *History of changes* lists every change to the review with its time: wording edits, removals and restores, confirmations, "not needed", requirements added from the client's words, and reply decisions. Kept across reloads. |
| **Client reply** | Paste the client's answers. The reply is reviewed with the same checks, and a panel shows which question each answer settles, the status before and after, and any contradiction with the request (both quotes side by side). Accept, don't use or undo each answer; the tiles flip only when you accept, and a history keeps every decision. |

Also: light and dark themes, an English or Hindi interface (including the "Why?" checks), back and forward buttons between screens, text size control, a three-step guide for first-time users, keyboard shortcuts (J and K to move, E to edit), and a link preview card for sharing.

## The central workflow

```mermaid
flowchart LR
    A["Client message<br/>email, chat or notes"] --> B["Speaker split<br/>client lines only"]
    B --> T["Project type from the client's words<br/>website, app, store, landing page"]
    B --> C["AI proposes requirements<br/>with exact quotes"]
    B --> D["Rule check<br/>amounts, dates, pages,<br/>devices, languages"]
    C --> E{"Quote found in the<br/>client's own words?"}
    E -- no --> R["Removed,<br/>shown as removed"]
    E -- yes --> F{"Numbers and facts<br/>supported by the quote?"}
    F -- no --> U["Unclear: Check"]
    F -- yes --> G["Item kept"]
    D --> G
    G --> H["Status rules per slot<br/>vague words, conflicts,<br/>missing year, payment"]
    T --> H
    H --> I["Decisions for the type:<br/>Confirmed, Unclear, Missing"]
    I --> J["Coverage and<br/>quote readiness"]
    I --> K["Brief from Confirmed items only"]
    I --> L["Ranked questions, max 7"]
    K --> M["Edit, copy, print, WhatsApp"]
    L --> M
    M -.->|client replies| RR["Reply reconciliation<br/>answer → question, before → after,<br/>contradictions, accept or undo"]
    RR -.-> I
```

## Architecture

```mermaid
flowchart TB
    subgraph Browser["Browser (Next.js client, React 19)"]
        UI["Paste, Review and Brief screens<br/>Motion animations"]
        ST["Status rules, brief composer, questions,<br/>reply reconciliation<br/>(same pure code as the server)"]
        LS[("localStorage<br/>last review, preferences")]
        UI <--> ST
        UI <--> LS
    end

    subgraph Vercel["Vercel (Next.js route handlers, Node.js runtime)"]
        API["POST /api/analyze<br/>rate limit, 6,000 character cap,<br/>6-hour in-memory cache"]
        AN["analyze()<br/>speaker split, Hindi reading copy,<br/>vague-word lexicon, rule check,<br/>quote verifier, support check,<br/>recall guard, project type,<br/>out of scope"]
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

There is no database. The server returns verified items and vague words. Statuses, coverage, readiness, questions, the brief and the reply reconciliation are computed by pure functions (`src/lib/status.ts`, `src/lib/brief.ts`, `src/lib/questions.ts`, `src/lib/reconcile.ts`). The same functions run in the browser, so edits, "Confirm", "Not needed" and accepting a reply answer update the review instantly without another AI call.

**Round 3 additions to the pipeline.** `projects.ts` chooses the project type from the client's words and moves each verified quote to the type's own decision (the model is still asked only for website decisions, so its prompt and the website path did not change). `hindi.ts` builds a Latin "reading copy" of Hindi text that the value finders and rules read; quotes and highlights always use the original text. `reconcile.ts` compares the request part and the reply part of a review.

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
| **Project type** | Code reads the client's words: "mobile app", "Android app", "Play Store" → app; "online store", "add to cart", "e-commerce" → store; "landing page" → landing page; both a website and an app → both. Each verified quote is moved to the type's decision (an Android/iPhone line becomes *Platforms*); the quote and its checks never change. | `projects.ts` |
| **Out of scope** | Logo design, social media management, ads, print design, video and monthly SEO are listed with the client's words under *Out of scope for this quote* and are not requirements. "We already have a logo" is still a design reference. | `projects.ts` |
| **Hindi and Hinglish** | Quotes are matched in the client's own script; word boundaries treat Devanagari vowel signs as part of a word, so "काम जल" can never match inside "काम जल्दी". A reading copy turns ३ into 3, दिसंबर into December and 50 हज़ार into 50 thousand for the value finders. An unknown Devanagari word is left as it is, so it can never help confirm. | `hindi.ts`, `normalize.ts`, `quote.ts` |
| **Client reply** | The reply is reviewed with the request. Each verified reply requirement is matched to the open question of its decision. A different amount, date or page count, or the same feature asked for and ruled out, is a contradiction shown with both quotes. Reply answers reach the review only when accepted; accepting a contradiction replaces the earlier words. | `reconcile.ts` |

**Indicators**

- **Coverage** = Confirmed slots ÷ applicable slots (slots marked *Not needed* are excluded).
- **Quote readiness** is **Blocked** while any must-have slot is not Confirmed or any conflict is open; otherwise **Ready for human review**. It never says "ready to send", because a person should still read the brief.

## The decisions

A website request gets the 12 decisions below, exactly as in Round 2. Other project types share the general ones and add their own.

| Project type | Its own decisions (Confirmed needs) |
| --- | --- |
| Mobile app | **Platforms** (Android, iPhone or both), **Log-in and accounts**, **Store listing** (who publishes, under whose account), **Data and admin**. No *Hosting* or *Devices* tile. |
| Online store | **Products** (what and how many), **Payment methods**, **Delivery and shipping**, **Returns and policies**. Pages and features become "should decide". |
| Landing page | **Main action** (the one thing a visitor should do). |
| Website and app | Both sets, each decision once. |

Website decisions:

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
| Vitest | 5.1.2 | 222 tests in 18 files: engine, all three evaluations, prompt injection, manual add and explanations, model cool-down, second provider, seeded fuzz tests, and in Round 3 reply reconciliation, project types, Hindi and Hinglish, Unicode and odd input, the AI path with fixed model answers, service status and the message to the client |
| axe-core | 4.14.1 | Accessibility audit (WCAG 2.1 A and AA) of 20 screens, light and dark |
| GitHub Actions | | CI: type check, lint, tests and a production build on every push |
| Fontsource: Newsreader, Hanken Grotesk, Noto Sans Devanagari | 5.3 | Self-hosted fonts, including Hindi |
| Vercel | Hobby | Hosting and deployment from GitHub |
| GitHub | | Source code |

**Datasets:** none. **Templates:** the brief and question templates are our own (`src/lib/brief.ts`, `src/lib/questions.ts`). The 8 sample requests and the 20 evaluation requests were written by the team and are illustrative, not real client messages.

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

**Round 3: Hinglish and Hindi set.** Ten more requests (Hinglish, Devanagari, mixed scripts, a chat and an instruction-to-the-AI line), labelled before the first run with the same rules, rule check only. First run: 46 of 50 with zero false Confirmed. After adding two Hindi phrases to the vague-word list: **48 of 50, zero false Confirmed**. The two misses are false Unclear on one Hinglish line that asks for two things, rules out a third and says "maybe later" in one clause (the safe direction). On the evaluation page and in `src/lib/eval/hinglish-cases.ts`. With project types added, the English set still scores 50 of 50; one of its ten (the saree shop with "add to cart and checkout") is now recognised as an online store, which it is.

**Round 3: a held-out set.** Twenty new requests (English, Hinglish, Hindi, chats, an e-mail, an app and a store) were labelled and committed (`f74777a`, 17 Dec, 14:57) before BriefReady was run on any of them. **First run, the held-out result: 87 of 100, with 2 false Confirmed, 2 numbers in the brief the client never wrote, and 1 vague word in the brief.** It found real bugs: "end of March 2027" became "31 March 2027", "next month" became a confirmed date, "25,000 se zyada nahi" was read as ruling something out, and a goal split across two sentences was missed. These were fixed with tests; the set now scores 98 of 100 with 0 invented numbers, but that number is no longer held-out. The one false Confirmed left is by design: an online store's "cart and checkout" confirms Features because payment and shipping are their own decisions (both Missing, so the quote stays Blocked). Details on the evaluation page and in `src/lib/eval/heldout-cases.ts`.

**Read the caveats before quoting these numbers:** the set is small and labelled by us; three rule-check mistakes were fixed on these same cases (so 50 of 50 is a regression check, not a held-out score); free-tier limits meant 3 of 10 reviews ran on the rule check and the plain prompt failed on 2 cases. Full details: [docs/EVALUATION.md](docs/EVALUATION.md). The runner is `src/lib/eval/` and `GET /api/eval?run=1&token=...` (locked: needs `EVAL_TOKEN` on the server, because each run makes about 20 model calls).

## Testing and quality

| What | How | Result |
| --- | --- | --- |
| Unit and integration tests | `npm test` (Vitest), run by CI on every push | 222 passing in 18 files |
| Seeded fuzz tests | Random requests mixing English, Hindi, Hinglish, emoji, ₹ amounts, curly quotes and zero-width characters: quotes must be found with exact offsets, invented words never match, added numbers always fail, the whole pipeline never throws | Found and fixed 4 real bugs: emoji shifted highlight offsets; "January 1.5L" read as 1 January; "January 2027" written as 1 January 2027; "20 January 20" read as the year 2020 |
| Prompt injection | 8 English and Hinglish attack lines must be caught; samples and the 10 evaluation cases must raise no false alarm; a model that obeys the attack still cannot confirm anything | Passing |
| Accessibility | `npm run a11y` (axe-core, WCAG 2.1 A and AA) on home, review, add dialog, brief, reply panel, online-store review and brief, Hindi review, evaluation and service status, light and dark (20 screens) | 0 violations (Round 3 fixed one dark-mode contrast issue in the reply panel) |
| Evaluation regression | The 10 English, 10 Hinglish/Hindi and 20 held-out labelled cases with the rule check | 50 of 50, 48 of 50 and 98 of 100 (first held-out run: 87 of 100); 0, 0 and 1 false Confirmed (the store case, by design) |
| Reply reconciliation | The bakery reply mapped answer by answer; contradictions in budget, page count, date and payment; accept, don't use, undo; a reply that answers nothing; a reply that is only "Thanks!"; a requirement added by hand from the reply | 16 tests |
| Project types | Detection (including "WhatsApp", "approve" and "web app" not taken as apps), app/store/landing decisions, mixed requests, "cash on delivery" is payment not shipping, out-of-scope requests, website path unchanged; a type chosen by hand replaces the detected one (engine and API) | 22 tests |
| Hindi and Hinglish | Devanagari digits, Hindi dates, amounts, durations and page counts; Hindi vague words and negation on whole words only; support check across scripts; Hindi AI-instruction lines; Hindi questions for every decision | 18 tests, plus 12 Unicode tests |
| Odd input and API | Empty, spaces only, 2 characters, one word, numbers only, emoji only, pasted HTML, a 7,000-character line, over 12,000 characters, CRLF and tabs, wrong JSON, a missing field, an unknown chat speaker | Clear 400 or 413 messages for bad input, a review for everything else, never a 500. Details: [docs/TESTING.md](docs/TESTING.md) |
| Interface journeys | Playwright on the built app: empty and whitespace input disable Review, double-clicking a sample, reload on the review, reload during a review, back and forward, pasted HTML, offline, 360 and 390 px widths, keyboard only (Ctrl+Enter) | All pass; back button and pasted HTML were fixed in Round 3 |

## User testing

### Round 3 (17 December 2026)

**5 people tested the Round 3 features on the live app** (Google Form with four tasks: client reply, mobile app, online store, Hindi request). 3 students (computer science or IT), 1 freelance web developer, 1 person at a web agency; 3 first-time users and 2 who had tried the Round 2 version; 4 on a laptop, 1 on a phone.

| Question | Result (5 responses) |
|---|---|
| Clear which question each reply answer settled | Yes, 5 of 5 |
| Approve each reply answer, or change automatically | 4 approve, 1 automatically |
| Mobile app decisions made sense | Yes, 5 of 5 |
| Out-of-scope list useful when quoting | Yes 3, somewhat 2 |
| Hindi request and interface worked well | Yes, 5 of 5 |
| Ease of use / polish / trust / would use (1 to 5) | 4.4 / 5.0 / 4.2 / 5.0 |
| Got stuck | Nobody reported it |

Each tester ticked one task as finished without help (client reply 3, mobile app 1, online store 1), so we do not claim everyone did every task. **Changed because of it:** the message to the client now tells the client which requested work is not in this quote (the 2 "somewhat" answers), and on phones "Accept all answers" is a full-width button (the 1 tester who wanted automatic changes; approval stays because 4 of 5 wanted it). One tester again asked for a "more polished" UI without naming a screen, so no redesign was guessed. Details: [`docs/TESTING.md`](docs/TESTING.md#user-testing-round-3-17-december-2026).

### Round 2 (11 December 2026)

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

Round 3:

| What the client's reply settles (5 answers, 5 questions) | A reply that contradicts the request (both quotes) |
| --- | --- |
| ![Reply panel](docs/screenshots/reply-panel.jpg) | ![Reply contradiction](docs/screenshots/reply-contradiction.jpg) |

| Mobile app: platforms, log-in, store listing | Online store, with a logo request out of scope |
| --- | --- |
| ![App review](docs/screenshots/app-review.jpg) | ![Store review](docs/screenshots/store-review.jpg) |

| Hindi request, Hindi interface and Hindi questions | After accepting the reply: Ready for human review |
| --- | --- |
| ![Hindi review](docs/screenshots/hindi-review.jpg) | ![Review after reply](docs/screenshots/review-after-reply.jpg) |

From Round 2:

| Review: click a requirement to see its source | Home |
| --- | --- |
| ![Review with connector line](docs/screenshots/review-connector.jpg) | ![Home](docs/screenshots/home.jpg) |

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
    status/page.tsx                       Service status page (Round 3)
    error.tsx, global-error.tsx           Error screens
    opengraph-image.png, icon.svg         Link preview and app icon
  components/
    App.tsx                               Stages, state, keyboard, reply flow
    PasteScreen.tsx, HeroScene.tsx        Home page and 3D opening scene
    RequestPane.tsx, RequirementsPane.tsx Review panes
    SlotStrip.tsx, Indicators.tsx         Tiles, coverage, readiness
    Connector.tsx, Tour.tsx, Loading.tsx  Connector line, guide, live scan
    BriefScreen.tsx                       Brief, questions, WhatsApp, print, download, reply
    ReplyPanel.tsx                        What the client's reply settles (Round 3)
    HistoryPanel.tsx                      History of changes (Round 3)
    StatusLive.tsx                        Live numbers on the status page (Round 3)
    AddDialog.tsx, CheckList.tsx          Add a missed requirement; the checks behind a status
    Shortcuts.tsx                         Keyboard shortcuts (press ?)
    Header.tsx, prefs.tsx, InfoBadge.tsx  Navigation, theme, language, text size
  lib/
    analyze.ts      Orchestrates one review
    reconcile.ts    Client-reply reconciliation (Round 3)
    projects.ts     Project types, their decisions, out of scope (Round 3)
    hindi.ts        Hindi reading copy and Devanagari words (Round 3)
    hi-text.ts      Hindi for the engine's messages (Round 3)
    paste.ts        Pasted HTML to plain text (Round 3)
    statements.ts   Statements in the client's language (Round 3)
    message.ts      The message to the client, with the out-of-scope note (Round 3)
    metrics.ts      Counts and times for the status page, no request text (Round 3)
    sentence.ts     The sentence around a quote
    model.ts        Gemini call, second provider (OpenAI-compatible), hedged request, JSON schema, Zod, cool-downs, masking
    quote.ts, normalize.ts, verify.ts     Quote matching and support check
    rules.ts, values.ts, lexicon.ts       Rule check, value parsing, vague words
    speakers.ts     Chat speaker split
    status.ts       Item and slot status, coverage, readiness
    questions.ts    English, Hinglish and Hindi questions
    brief.ts        Brief composer, plain-text and Markdown export
    injection.ts    Prompt-injection guard
    manual.ts       Requirements added or edited by hand
    explain.ts      The checks behind each status ("Why?")
    slots.ts, strings.ts, samples.ts      Slot definitions, UI strings (en, hi), samples
    eval/           Evaluation cases (English, Hinglish/Hindi, held-out) and runner
    __tests__/      18 test files, 222 tests
scripts/
  a11y.py           Accessibility audit (axe-core, Playwright)
.github/workflows/
  ci.yml            Type check, lint, tests and build on every push
docs/
  EVALUATION.md     Evaluation results and caveats
  ROUND3.md         Round 3 work log, commit by commit
  TESTING.md        Round 3 test matrix and results
  CacheMeOut_BriefReady_Round3.pdf, CacheMeOut_BriefReady_Round2.pdf   Project PDFs
  screenshots/
```

## Run it locally

Requires Node.js 20 or newer. No key is needed: without one, every review runs on the rule check and the screen says **Rule check only**, so you can try everything, including the three Round 3 improvements, straight after cloning.

```bash
git clone https://github.com/jatin0765/briefready
cd briefready
npm install
cp .env.example .env.local   # add GEMINI_API_KEY (optional)
npm run dev                  # http://localhost:3000
npm test                     # 222 tests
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
| `POST /api/analyze` | Body `{ "text": "...", "clientSpeaker": "Priya", "projects": ["app"] }` (`clientSpeaker` and `projects` are optional; `projects` replaces the detected type). Returns verified items, vague words, removed claims, instruction-like lines, speakers and notices. With `Accept: application/x-ndjson` it streams one progress line per step, then the result. Limited to 6,000 characters and 20 reviews per connection per hour. |
| `GET /api/health` | Whether a model key is configured. `?ping=1` runs a tiny review; `?ping=1&provider=fallback` tests the second provider alone; `?sample=bakery&reply=1` shows how each item and slot was decided. Lists models cooling down after quota errors. Never returns a key. |
| `GET /api/eval?run=1&token=...` | Runs the 10-case evaluation (about 20 model calls). Disabled unless `EVAL_TOKEN` is set on the server. |

## Privacy and security

- No database and nothing written to disk. The last review is stored only in the user's own browser.
- E-mail addresses and phone numbers are masked in the copy sent to the model, for both providers. Free models on OpenRouter may be served by providers that log or train on inputs, which is acceptable for the illustrative demo requests but not for real client data.
- The client's text is fenced in the prompt and treated as data; lines that try to instruct the AI are detected and cannot confirm anything.
- A damaged or outdated saved review is checked before it is restored and dropped if invalid; error screens offer to clear it.
- To save the free model quota, a model result for the exact same text is kept in server memory for up to 6 hours and reused.
- The Gemini key lives only in Vercel environment variables. The setup check never returns it.
- **Service status** at [`/status`](https://briefready-nine-wheat.vercel.app/status) (JSON: `GET /api/analyze`) shows which AI path answered recent reviews, median and 90th-percentile review time per path, how many AI proposals the quote check removed, fallbacks to the rule check, held AI-instruction lines, and models cooling down. Only counts and times are kept, in the memory of the server instance; no request text and no key names or values. Counts restart with the instance and differ per instance.
- The demo runs on Gemini's free tier, where Google may use content to improve its products. For real client data, a paid key should be used.

## Limitations

- Hindi and Hinglish are read through a word list, not a language model of its own: a Hindi word that is not in the list does not help confirm anything (safe, but it can leave a decision Unclear). For Hinglish and Hindi requests, statements for budget, deadline, pages, devices, languages, payment, design and platforms are shown in the client's language; other statements stay in English.
- In the rule check, one clause that asks for two things, rules out a third and says "maybe later" is marked Unclear rather than split (the two misses in the Hinglish set).
- Project types are detected from keywords; an unusual way of naming an app or a store falls back to the website checklist until the user picks the type from the menu.
- The reply panel compares the request with the latest reply; a second reply replaces the first rather than stacking.
- The prompt-injection guard is pattern based: it catches common phrasings, not every possible one. The main protection is that the model cannot set a status.
- On the free tier, busy models can push a review to the rule check, which is less flexible with unusual wording.
- The evaluation is small and self-labelled.
- Service status counts live in memory per server instance, so they reset on a restart and are not a long-term history.

## Roadmap

For freelancers and small agencies in India who quote from WhatsApp messages. In order, with what each needs:

1. **A second labeller and AI-mode accuracy (next).** The held-out set in Round 3 was labelled by the builder alone and run with the rule check only. A second person labelling the next 30 requests, and running them with the AI on a paid key several times, would give an independent accuracy number and run-to-run agreement. Needs: one more person, about two days, and about ₹200 of model calls.
2. **Claim-level support check.** Today a statement passes if its numbers, its named features and 60% of its words are in the quote. Checking each claim (amount, date, feature, exclusion) separately would catch more meaning errors. Needs: about a week, using the 20 labelled cases as regression tests.
3. **Several replies and a shareable record.** Stack more than one reply, and export the decision history with the brief, so the freelancer and the client agree on what changed. Needs: a small change to `reconcile.ts` and the brief export.
4. **More project types,** such as a booking system or a dashboard, as users ask for them. Choosing the type by hand already works (Round 3). Needs: the slot sets are already data, so mainly new decision lists and questions.
5. **A paid model key and a shared rate limit (Redis)** before real client data is used, so the free-tier privacy and quota limits no longer apply. Needs: a budget of about ₹2 per review.

## Team and contribution

**Team Cache Me Out** — one member.

- **Jatin Prakash:** problem choice and product idea, all product and design decisions, the Round 1 plan, testing on desktop and phone, deployment setup (GitHub, Vercel, Gemini key), evaluation runs on the live app, and the submission.

## AI use disclosure

- **In the product:** Google Gemini proposes requirements as structured JSON. Code verifies every quote and sets every status. If every model fails, the review runs on the rule check alone and says so.
- **In building it:** Claude (Anthropic) was used as an AI assistant for planning, writing code and tests, design, and review, working with Jatin Prakash, who directed the work, made the decisions, tested it and is responsible for the submission.
- **Content:** the sample and evaluation requests are illustrative and written by the team. No real client data was used.
