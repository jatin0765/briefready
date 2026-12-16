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
