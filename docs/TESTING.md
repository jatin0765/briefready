# Testing in Round 3

Everything below was run on 17 December 2026 on a production build (`npm run build && npm start`) with no AI key, so reviews used the rule check. The scripts are small Playwright and HTTP scripts run by hand; the automated tests run in CI on every push.

## Automated tests (CI)

`npm test`: 214 tests in 18 files, all passing. New in Round 3:

| File | Tests | What it proves |
| --- | --- | --- |
| `reconcile.test.ts` | 16 | The 5 bakery answers map to their 5 questions; reply quotes are exact words from the reply; nothing changes until accepted; accept, don't use and undo; contradictions in budget, pages, date and payment with both quotes; a budget inside the earlier range and a year added to the same day are not contradictions; a reply that answers nothing; "Thanks!" is not an unanswered line |
| `projects.test.ts` | 22 | A type chosen by hand replaces the detected one and brings its decisions; choosing Website for an app request gives exactly the Round 2 checklist; the API ignores unknown types and keeps cached reviews apart. Detection of app, store, landing page and mixed requests; "WhatsApp", "approve" and "web app" are not apps; each type's decisions and quotes; "cash on delivery" is a payment method, not shipping; logo and social media out of scope; "we already have a logo" is not; website-only requests keep the Round 2 checklist exactly |
| `hinglish.test.ts` | 18 | Devanagari digits, Hindi dates, amounts, durations and page counts; Hindi vague words and negation on whole words only; the support check across scripts (and that a missing feature or number still fails); Hindi AI-instruction lines; every quote is the client's exact text; the 10-request Hinglish/Hindi evaluation (48/50, zero false Confirmed); Hindi for the engine's messages; a Hindi question for every decision of every project type |
| `unicode.test.ts` | 12 | Devanagari words are never cut at a vowel sign or virama; letters typed composed or decomposed match; zero-width joiners; mixed-script quotes; the danda ends a sentence; Devanagari speaker names |
| `reliability.test.ts` | 12 | Pasted HTML to plain text (and ordinary text with < or > untouched); odd input never breaks a review; the same request twice gives the same review |
| `model-mode.test.ts` | 6 | The Round 3 features with the AI on: the model is replaced by fixed answers written the way Gemini answers (English statements, exact quotes in the client's script, website slots only). The bakery reply maps to its 5 questions; a reply quote the AI made up is removed; the app and store samples get their own decisions from the AI's website slots; a logo line is out of scope; English statements are supported by Devanagari quotes; a statement that adds a number or feature the Hindi quote lacks is held. Writing these found three real gaps, now fixed: "pick up" and "pickup" did not match, several common Hindi nouns (मरीज़, डॉक्टर्स) were missing from the word list, and a "new logo" request could settle the design decision |
| `heldout.test.ts` | 9 | The causes of the held-out first-run errors, each fixed with a test ("end of March 2027" is not the 31st; "next month tak" is vague; "photos next week" is not a deadline; "Deadline is next week" is asked about, not turned into a date; "25,000 se zyada nahi" is a maximum; a goal across two sentences; "we're a startup" is not a goal; Hindi "register online" is a feature; vague words of other decisions stay out of feature lines), and the set as a regression set (98 of 100) |
| `metrics.test.ts` | 4 | The status counts name the path that answered (Gemini, second provider, rule check, reused); count verifier removals, fallbacks and held instruction lines; never keep the request text; `GET /api/analyze` serves them with `no-store` and no key |
| `message.test.ts` | 4 | The message to the client names out-of-scope work once, in the language of the questions (English, Hinglish, Hindi), before the sign-off; no note when nothing is out of scope; Hindi questions get a Hindi greeting |
| `hindi-ui.test.ts` | 1 | With the interface in Hindi, every check line, notice and decision reason the engine writes for every sample and all 40 evaluation requests has a Hindi version (it found one: the AI-instruction line) |
| `realistic.test.ts` (added) | 19 | Real-world phrasing in the rule check (17 Dec): "No blog needed", "No ecommerce", page and week ranges, "max" and "under" budgets, "within a month", "end of this month", "before Christmas", form-style lines, "my clothing brand", a pricing page, one store clause with three decisions, the same in Hinglish and Hindi; "my shop sells mobile covers" is not a devices decision; "Pages: Home, About, Work, Contact"; "a website like Amazon" is a store. An e-mail "Subject:" line is not part of the goal quote; "premium" stays out of the goal line of the brief |

## API: bad and odd input (`POST /api/analyze`)

| Input | Status | What the user sees |
| --- | --- | --- |
| Empty text | 400 | "Paste a client request of at least a few words." |
| Spaces and tabs only | 400 | Same message |
| Two characters ("hi") | 400 | Same message |
| `text` is a number, or missing, or the body is `null` | 400 | Same message |
| Body is not JSON | 400 | "The request could not be read. Please paste the text again." |
| Over 12,000 characters | 413 | "That is too long. Paste up to 6,000 characters." |
| 7,000-character single line | 200 | Review of the first 6,000 characters, with a notice saying so |
| One word ("website") | 200 | Every decision Missing, with questions |
| Numbers only, emoji only | 200 | "Not enough to review" card |
| Pasted HTML with a `<script>` | 200 | Reviewed; in the app the HTML is first turned into plain text |
| CRLF line endings and tabs | 200 | Normal review |
| Devanagari | 200 | Normal review, quotes in Devanagari |
| A chat where the chosen client speaker does not exist | 200 | Falls back to the speaker who asks for the work (fixed in Round 3: it used to pick whoever spoke first); the user can switch the client |
| Streamed (`Accept: application/x-ndjson`) | 200 | Progress lines, then the result |

No input produced a 500 or a hang.

## Interface journeys (Playwright, desktop 1300 px unless noted)

| Journey | Result |
| --- | --- |
| Empty or whitespace input | Review button disabled |
| Double-click a sample | One review, no error |
| Reload on the review screen | Review restored from the browser |
| Reload while a review is running | Back on the paste screen with the text kept (fixed in Round 3: the text was lost before); no blank screen |
| Browser back and forward | Brief → review → paste and forward again, without leaving the app (fixed in Round 3) |
| Paste HTML | Request pane shows plain text, no tags (fixed in Round 3) |
| Go offline and review | "Could not reach the server" message; nothing lost |
| 360 px and 390 px wide | No horizontal scroll on home or review; bottom bar fits (fixed in Round 3) |
| Keyboard only | Type, Ctrl+Enter reviews |
| Reply flow | Sample reply → 5 answers → Accept all → review Ready; Undo one, reload: the decision and history are kept |
| Contradicting reply | Budget and payment contradictions shown with both quotes; "Use the reply" replaces the earlier words; double-clicking a choice records it once |
| Too many reviews from one connection | After many test runs from one machine the server answered "Too many reviews from this connection. Please try again in an hour." and the request text stayed in the box (the rate limit works as designed) |
| Console errors | None in any journey except the expected network error while offline |

## User testing, Round 3 (17 December 2026)

Five people used the live app on their own with a Google Form that gave them four tasks (client reply, mobile app, online store, Hindi request). Raw responses are kept as exported; nothing was edited.

| | |
| --- | --- |
| Who | 3 computer science or IT students, 1 freelance web developer, 1 person at a web agency |
| Seen BriefReady before | 3 first time, 2 had tried the Round 2 version |
| Device | 4 laptop or desktop, 1 phone |
| Tasks ticked as finished without help | Client reply 3, mobile app 1, online store 1, Hindi 0. Each person ticked one task; most did not tick the others, so we do not claim everyone finished every task |
| Got stuck | Nobody reported getting stuck |
| Was it clear which question each reply answer settled? | 5 of 5 yes |
| Approve each change, or change automatically? | 4 approve each change, 1 automatically |
| Mobile app decisions made sense | 5 of 5 yes |
| Out-of-scope list useful when quoting a price | 3 yes, 2 somewhat |
| Hindi request and interface worked well | 5 of 5 yes |
| Easy to use (1–5) | 4.4 average (4, 5, 4, 4, 5) |
| Polish (1–5) | 5.0 (all 5) |
| Trust the brief and questions (1–5) | 4.2 average (5, 4, 4, 4, 4) |
| Would use for a real request (1–5) | 5.0 (all 5) |

Written answers (quoted only where the tester allowed it): "overall its very good as compare to previous version" (web agency, had used Round 2); "UI can be somehow more polished but the overall experience was awesome" (student, had used Round 2).

What we changed because of it:

- **Out of scope was "somewhat" useful for 2 of 5.** The list told the user what not to price, but did nothing for the quote itself. Now the message to the client says it for them, in the language of the questions: *"Please note: logo design and social media management are not part of this quote. We can quote them separately if you need them."* A tick box turns it off. While doing this we found that Hindi questions were sent with an English greeting; the greeting and sign-off now follow the question language. The copy button copies the whole message.
- **One tester (on a phone) would rather answers changed automatically; four wanted to approve each one.** We kept approval, because a wrong answer would otherwise enter the brief without anyone seeing it, and made the one-tap "Accept all answers" a full-width button right under the panel title on phones.
- **"UI can be somehow more polished"** did not name a screen, so we did not guess a redesign.

Limits: five testers, three of them students; two had seen the earlier version; task-specific questions were answered by people who did not tick that task.

## Held-out evaluation

20 new requests were labelled and committed (`f74777a`) before the first run. First run: 87 of 100 decisions as labelled, 2 false Confirmed, 2 invented numbers in the brief, 1 vague word in the brief. The causes were fixed (see `heldout.test.ts`); after that: 98 of 100, 1 false Confirmed (the online store, by design), 0 invented numbers, 0 vague words. Only the first run counts as held-out.

## Accessibility

`npm run a11y` (axe-core, WCAG 2.1 A and AA): home, review, add dialog, brief, reply panel, online-store review and brief, Hindi review, evaluation and service status, in light and dark (20 screens). One dark-mode contrast issue (the "Accept all answers" button) was found and fixed; now 0 violations.

## Known to be imperfect

- Hindi is read through a word list. A Hindi word outside the list does not help confirm anything, which is safe but can leave a decision Unclear.
- The rule check does not split one clause that asks for two things, rules out a third and says "maybe later" (two false Unclear in the Hinglish set).
- With no AI key, unusual wording is handled less well than with the AI. The live app uses free AI tiers, which can be busy; it then falls back to the rule check and says so.
- Rate limit and the reuse cache are kept in server memory, so they reset when the server restarts.
