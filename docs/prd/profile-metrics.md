# Profile metrics

This document is a reference for speed and accuracy graphs, the most-reviewed verses, and the newest verses on the Stats pane. Open questions are not requirements. [Global words per minute](global-wpm.md) owns the lifetime words-per-minute number and still names a chart out of scope; this document is that chart, and it draws the number on Stats instead of on `/`. [First character](first-character.md) names the attempts that stay out of speed and accuracy. [Verse stats](verse-stats.md) still owns the review count on a verse card. [Global leaderboard](global-leaderboard.md) owns `/`. Another person's profile stays under [AGENTS.md](../../AGENTS.md): verse names and scores do not leave `loadMemberProfile`.

## Current behavior

The Stats pane on `/account?tab=stats` renders `ProfileStats`. It prints practiced verses, completed review sessions, the seven-day streak, and the year heatmap. It has no speed number, no accuracy number, and no verse list.

`/users/[id]` renders the same `ProfileStats` with a friend count. `loadMemberProfile` builds that page field by field and never returns verse names or scores.

`UserVerseReview` stores `grade`, `errorCount`, `cpm`, and `reviewedAt`. A finished review has `reviewedAt` set. `gradeAttempt` in `lib/typing.ts` scores accuracy only: `(1 - errorCount / (wordCount * 2)) * 100`, clamped to 0 through 100. `toWpm` divides characters per minute by 5. A first-character finish stores `cpm` as null. The average that skips null `cpm` is the same rule [Global words per minute](global-wpm.md) uses.

`UserVerse` stores `createdAt`, `lastReviewedAt`, `book`, `chapter`, `startingVerse`, `endingVerse`, and `translation`. `verseReference` in `lib/reviewSession.ts` formats the reference. One `UserVerse` is one user, book, chapter, verse, and translation.

The year heatmap in `lib/review-year.ts` covers 53 Monday-Sunday weeks through Sunday of the current week, in the account timezone.

There is no chart component and no charting library.

## Projects

Two slices. Each one ships alone.

1. **Queries.** `lib/profileMetrics.ts` returns the lifetime totals, the weekly series, the most-reviewed list, and the newest list. Tests cover the aggregations. No UI.
2. **Stats pane.** `AccountStats` loads those values and `ProfileStats` renders the two graph cards and the two lists. `/users/[id]` does not receive them.

## Requirements

**R1.** A counted review is a `UserVerseReview` row for that person whose `reviewedAt` is set, whose `cpm` is not null, and whose `grade` is not null. A first-character finish is not a counted review. An unfinished planned row is not a counted review.

**R2.** Lifetime words per minute is `Math.round(toWpm(average))`. `average` is the average `cpm` of that person's counted reviews. A person with no counted reviews has 0.

**R3.** Lifetime accuracy is `Math.round(average)`. That average is the average `grade` of that person's counted reviews. A person with no counted reviews has 0.

**R4.** The speed series and the accuracy series use the same 53 Monday-Sunday weeks as the year heatmap, in the account timezone. A week with at least one counted review is one point. The speed value is the mean `toWpm(cpm)` of counted reviews in that week. The accuracy value is the mean `grade` of counted reviews in that week. A week with no counted review is a gap. The line does not drop to 0 and does not connect across a gap.

**R5.** The Stats pane on `/account?tab=stats` shows a Speed card after the completed-review-sessions line. The card title is `Speed`. The first line reads `Words per minute: 42` when R2 is 42. The line chart plots R4's speed series. The chart is an element with `role="img"` whose accessible name is `Words per minute over the past year`.

**R6.** An Accuracy card follows the Speed card. The card title is `Accuracy`. The first line reads `Accuracy: 92%` when R3 is 92. The line chart plots R4's accuracy series. The chart is an element with `role="img"` whose accessible name is `Accuracy over the past year`. The y-axis domain is 0 through 100.

**R7.** Both charts use the shadcn Chart primitive in `component-library/chart`, backed by Recharts. The line stroke and fill use `hsl(var(--primary))`. From `md` up the two cards sit in a two-column grid. Below `md` they stack. Empty series still render the card and the headline, and the plot has no line. `connectNulls` stays false so a week with no counted review is a gap.

**R8.** Most reviewed is the five `UserVerse` rows for that person with the most finished reviews. A finished review is a `UserVerseReview` whose `reviewedAt` is set, including a first-character finish. The order is finished-review count descending, then `lastReviewedAt` descending with null last, then `id` descending. A person with fewer than five verses shows every verse that has a finished review. A person with none shows the card and the line `No verses yet`.

**R9.** Newest is the five `UserVerse` rows for that person with the latest `createdAt`, then the highest `id`. Adding the verse to the account is what counts, not the last review. A person with fewer than five verses shows every verse. A person with none shows the card and the line `No verses yet`.

**R10.** Each most-reviewed row reads the reference from `verseReference`, then the translation, then `Reviewed 12 times` when the finished-review count is 12. One finished review reads `Reviewed 1 time`. Each newest row reads the reference, then the translation, then `Added December 21, 2026` when that is the local date of `createdAt` in the account timezone, formatted with month, day, and year in `en-US`. Neither list shows verse text. Neither list is a `VerseCard`. Neither list is a control.

**R11.** The Most reviewed card title is `Most reviewed`. The Newest card title is `Newest`. Both cards follow the year heatmap. From `md` up they sit in a two-column grid. Below `md` they stack.

**R12.** `loadMemberProfile` does not return the series, the lists, or the lifetime speed and accuracy numbers. `/users/[id]` keeps practiced verses, completed sessions, the friend count, the streak, and the heatmap.

**R13.** `lib/profileMetrics.ts` exports the queries and the week-bucketing function. It does not read `auth()`. `AccountStats` passes the session user id. The lists take the user id from that page, never from an argument the browser posts.

## Out of scope

A per-verse chart, a per-translation chart, a range picker, and a change to the attempt summary are out of scope. Editing a score from Stats is out of scope. Links from a list row to review or to a verse set are out of scope. `/` stays under [Global leaderboard](global-leaderboard.md). Another person's named verses stay off `/users/[id]`. First-character storage stays under [First character](first-character.md). The lifetime words-per-minute formula stays the one in [Global words per minute](global-wpm.md); only the surface moves.

## Decided

The graphs are account-wide, not per verse. The headline is lifetime. The line is the past year in the heatmap's weeks, so the three year visuals share one window. Gaps are weeks with no typed review, not zeros, so a rest week does not look like a failed week.

Accuracy is the stored grade, which is already accuracy. The card says accuracy and prints a percent so the number is not read as a speed. First-character finishes stay out of both graphs because they store no `cpm`, and they stay in Most reviewed because the sitting did include that verse, which is the same split [Verse stats](verse-stats.md) uses.

Most reviewed is five. Newest is five. Newest is `createdAt`, not `lastReviewedAt`. The rows name the reference and the translation and do not quote the passage.

These blocks belong on the signed-in person's Stats pane. They do not belong on `/users/[id]`, which still must not leak verse names or scores.
