# Round 3 work log

Round 3 window: 16 Dec 2026 11:59 PM IST to 19 Dec 2026 11:59 PM IST. All work below was done inside the window (see commit times).

## What we committed to at the end of Round 2

1. Client-reply reconciliation: show which question each reply line answered and flag conflicts with the earlier request.
2. Full Hinglish / Devanagari understanding of requests (before Round 3: common Hinglish words in Roman script).
3. More project types beyond websites (for example mobile apps).

Starting point: commit 3c79665 (the Round 2 submission): 79 tests, evaluation 50/50.

## Progress

Updated as each item is delivered, with the test that proves it.

### Unicode foundation (done, commit e57ed28)
Devanagari vowel signs and the virama are combining marks, not letters, so word-boundary checks could cut a Hindi word in the middle ("काम जल" was accepted as a quote from "काम जल्दी"). Every boundary check now treats combining marks as part of a word; letters typed composed or decomposed (é, ज़) match; the danda (।) ends a sentence. Tests: `src/lib/__tests__/unicode.test.ts` (12).

### Improvement 1: client-reply reconciliation (done, commit 809b1d9)
- The reply is reviewed together with the request by the same model step and the same code checks; each verified reply requirement is matched to the open question of its decision.
- A panel "What the client's reply settles" lists every answer with the question, the client's exact words from the reply, and the status before and after.
- A reply that contradicts the earlier request (different amount, date or page count, or a feature asked for and then ruled out) is flagged with both quotes; the user chooses "Use the reply" or "Keep the earlier words".
- Nothing from the reply changes the review until the user accepts it; accept, don't use and undo are kept in a history with times. Reply lines that answer no question, and questions still open, are listed.
- Done-when check: the 5 answers in the bakery sample map to their 5 questions; a contradicting reply is flagged with both quotes; the history shows every change and whether it was accepted. Tests: `src/lib/__tests__/reconcile.test.ts` (15).

### Improvement 3: more project types (done, commit 399e523)
- Code reads the client's words and chooses the project type: website, mobile app, online store or landing page. A request can name two ("a website and an Android app") and then gets both sets of decisions, each once.
- Each type has its own decisions. Mobile app: platforms (Android / iPhone), log-in and accounts, store listing, data and admin. Online store: products, payment methods, delivery and shipping, returns. Landing page: the one main action. Shared decisions (goal, budget, deadline...) stay.
- Same checks: the model still proposes website decisions only; code moves each verified quote to the type's own decision. Quotes never change, so the exact-quote and support checks still apply. A rule check finds the new decisions when the AI is off.
- Out of scope: a logo, social media management, ads, print design, video and monthly SEO are listed as "Out of scope for this quote" with the client's words, in the review and in the brief, and are not counted as requirements. "We already have a logo" is still a design reference.
- Client questions use the right word ("What should this app achieve...").
- Two new samples on the paste screen: "Mobile app" and "Online store" (the store one also asks for a logo).
- Done-when check: an app request gets platforms, log-in and store listing; a store request gets store decisions; a mixed request names both; website-only requests get exactly the Round 2 checklist (tested); the 10 evaluation requests still score 50 of 50 on the five must-have decisions with zero false Confirmed. Honest note: one of the 10 (the saree shop: "add to cart and checkout with Razorpay ... ship across India") is now detected as an online store, which it is; its five must-have decisions are unchanged. Tests: `src/lib/__tests__/projects.test.ts` (16).
