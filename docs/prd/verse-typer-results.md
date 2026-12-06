# Verse typer results

This document is a reference for what the review page shows after one verse is typed. It depends on [Daily review](daily-review.md), and it keeps that document's session behavior. [Verse typer](verse-typer.md) covers the attempt itself, and it names the summary a separate document. This is that document. The visual spec is [Verse review results card](../design/verse-typer-results.md). There is no Gherkin file for this change yet. Open questions are not requirements.

## Current behavior

`app/(protected)/review/ReviewSession.tsx` has three stages. `typing` mounts `VerseTyper`. `summary` renders `#attempt-summary`. `ended` renders `#review-session-summary`.

The `summary` stage is a plain `div` with `fadein flex min-h-[70vh] w-full flex-col items-center gap-10 py-8`. There is no card. It prints the reference and the translation, then six lines. Grade. Errors. Speed, in characters per minute, with words per minute in parentheses. This translation, in characters per minute. Mastery. Overall speed, in characters per minute. `VerseTypedText` follows, then one `Button` labeled **Next**.

**Next** is the only control on that stage. It raises `index` by one when `position + 1 < verses.length`, and sets the `ended` stage otherwise. Nothing else moves the queue. There is no redo control anywhere in the review flow.
The `ended` stage prints the number of verses finished, the average grade, and the words per minute for the review session, plus a `details` list of each finished verse and a **Back to home** link. An effect calls `endReviewSession(sessionId)` whenever the view becomes `ended`. `endReviewSession` sets `endedAt` on an open `ReviewSession` for that account.

`summaryFor` in `actions/recordAttempt.ts` builds every number on the `summary` stage, and it runs after the attempt row is written in the same transaction.

**Speed** and the words per minute are `score.cpm` and `toWpm(score.cpm)` for the attempt just graded.

**Mastery** is the maximum `grade` across every `UserVerseReview` for the same `book`, `chapter`, and `startingVerse` with a null `endingVerse`, across translations. The row just written is inside that aggregate, so mastery is never below the grade on screen.

**Overall speed** is the average `cpm` across every review row for the account, and the row just written is inside that average too.
**This translation** is `latest?.cpm`, the `cpm` of the newest finished review for the same `userVerseId`, ordered by `reviewedAt` descending then `id` descending. The row just written holds the newest `reviewedAt` and the highest `id`, so that query returns the attempt on screen. `translationCpm` equals `score.cpm` on every freshly recorded attempt, and the **This translation** line repeats the **Speed** line. The line only differs on the idempotent replay path, where it still returns the stored attempt's own `cpm`.

`recordAttempt` has one write path per `attemptId`. `attemptId` is `@unique` on `UserVerseReview`. A repeated `attemptId` writes nothing and returns the stored summary, both from the early lookup and from the `P2002` catch. A fresh `attemptId` looks for the first `UserVerseReview` for that verse with a null `reviewedAt` inside an open planned session, ordered by `id` ascending. When that pending row exists, it is updated and it keeps its planned `difficulty`. When it does not exist, a new row is created on the latest open session with `difficulty` from the grade.

Either path then calls `rememberAttempt`, which sets `mostRecentScore`, `lastReviewedAt`, and `nextReviewAt` from the grade just stored, and sets `highestScore` with `Math.max`. `highestScore` can rise and never falls.

`loadReviewSession` resumes a planned session at the first row with a null `reviewedAt`, and builds the end screen list from the rows in that session that have `reviewedAt`, `grade`, and `cpm` set. Any extra written row lands in that list and in the end screen counts.

`component-library/button/index.tsx` has `default`, `destructive`, `outline`, `secondary`, `ghost`, and `link` variants, and `default`, `sm`, `md`, and `lg` sizes. There is no icon-only size. The base classes force `[&_svg]:size-4`. The component adds no accessible name of its own.
`VerseTyper` resets its attempt in an effect keyed on `verseText`. The same passage text does not reset it.

## Projects

**Results card.** The `summary` stage moves into a card with two icon controls. This project touches `ReviewSession.tsx` only. No schema change and no new action. It covers R1 through R8.

**Replay grading.** Redo gets its own data rule, which is that a redo pass writes nothing. This project adds one read-only server action. It covers R9 through R16.

## Requirements

**R1.** The `summary` stage shows the attempt result inside a card, built from `component-library/card`. The container keeps the id `attempt-summary`.

**R2.** The card header shows the reference and the translation for the verse just typed.

**R3.** The card body shows five lines. Grade. Errors. Speed, in characters per minute, with words per minute in parentheses. Mastery. Overall speed, in characters per minute.

**R4.** The card drops the **This translation** line. That line repeats the **Speed** line for the reason recorded in Current behavior. No number leaves the screen, so [Daily review](daily-review.md) R8 still holds.

**R5.** `VerseTypedText` stays on the `summary` stage, below the card, showing the passage and what was typed.
**R6.** The card footer holds two icon buttons. Redo sits on the left. Next sits on the right. Both are `Button`, each with an explicit square size class and an `aria-label`, because `Button` has no icon-only size and no text to name it. Icons come from `lucide-react`.

**R7.** Next keeps today's advance. It loads the next verse in the review session, and on the last verse it reaches the review session end screen. Next is the only control that reaches the end screen.

**R8.** The end screen stays the view it is today. The card does not replace it. The card is per attempt and the end screen is per session. The end screen keeps the contents from [Daily review](daily-review.md) R10 and keeps the `endReviewSession` call from R15.

**R9.** Redo types the same verse again. It returns to the `typing` stage on the same passage with an empty attempt. Each pass gets its own mount key, because `VerseTyper` resets on a change of `verseText` and the passage text does not change between passes.

**R10.** A redo pass is a replay. It writes nothing. No `UserVerseReview` row is created. No pending planned row is consumed. No stored row is updated.
**R11.** A redo pass does not change `UserVerse`. `nextReviewAt`, `lastReviewedAt`, `mostRecentScore`, and `highestScore` keep the values the recorded attempt left.

**R12.** A redo pass does not change `ReviewSession`. The session keeps exactly `reviewLimit` planned attempts from [Daily review](daily-review.md) R5, one finished row per attempt from R11, the end screen counts from R10, and the home counts from R16.

**R13.** A finished replay returns to the card. A read-only server action grades it. That action takes the user id from `auth()`, takes the finished row it is replaying and the keystrokes, scopes the row to that user, and returns a score without a write. It calls `gradeAttempt` with the baselines the recorded attempt used, which are the account mean `cpm` over finished reviews and the best grade for that passage, and with the `difficulty` stored on the recorded row. Those baselines did not move, because nothing was written.

**R14.** The card after a replay shows the replay's grade, errors, and speed. Mastery and overall speed keep their recorded values, because no write moved them. The card names the pass a practice pass and keeps the recorded grade on screen next to it. Redo and Next stay available, and redo can run again.

**R15.** Redo never ends the review session and never advances the queue. A replay that fails to grade leaves the recorded result on the card and shows the error in the message the `typing` stage uses today.
**R16.** A reload during or after a replay loses the replay. The planned session resumes at the first row with no `reviewedAt`, which is the next verse, under [Daily review](daily-review.md) R14. The recorded result stands.

**R17.** On the last verse the forward control is named **End review**. It still reaches the review session end screen. On every earlier verse the control is named **Next verse**.

**R18.** While a practice pass is being graded, Redo and the forward control are disabled. They enable when the practice grade returns, or when the grading fails and the recorded result is showing again.

**R19.** The card does not show a count of practice passes.

**R20.** Redo has no cap per verse and no cap per session.

## Out of scope

The review session end screen is out of scope beyond not regressing it. Its totals, its expandable list, and its `endReviewSession` call stay as they are. Typer focus, word hiding, and theme are out of scope. Keyboard shortcuts for redo and next, a stored history of replays, a replaced grade, an extra planned pass, a redo path from the end screen, and any change to `reviewLimit` or the schedule in [Daily review](daily-review.md) R12 are out of scope.

## Decided

Redo is a replay that writes no second grade. The code makes that the safe option. `recordAttempt` is keyed on `attemptId` and returns the stored summary when the id repeats, so a redo cannot replace a grade through the path that exists. A fresh `attemptId` would take that verse's next planned pass, since the pending lookup takes the first unreviewed row for the verse in the open planned session, so the session would quietly lose a pass and the redo would be graded at the later pass's tier. With no pending pass left, a fresh `attemptId` creates a row instead, which contradicts [Daily review](daily-review.md) R11 and inflates the R10 end screen count. A true replacement would also have to lower `highestScore`, and `rememberAttempt` only raises it, so a weaker redo could not be undone. A replay needs no change to `recordAttempt`, no change to the plan, and no migration.

A replay leaves the grade, `nextReviewAt`, `mostRecentScore`, `highestScore`, `lastReviewedAt`, and the session row untouched. The replay grade is shown as practice, and it uses the recorded row's difficulty so the two passes compare on one target.

Both views stay. The card is the per-verse result and the end screen is the session result. The forward control on the last verse is named **End review** and is the single control that reaches the end screen. **This translation** stays off. A practice pass keeps the recorded mastery and overall speed. Redo and the forward control wait while a practice grade is loading. There is no replay count and no cap on redo.
