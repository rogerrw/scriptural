# Global words per minute

This document is a reference for the account-wide words per minute on the home page. The home page is the dashboard. `/dashboard` redirects to `/`. Open questions are not requirements. [First character](first-character.md) names the attempts that stay out of this number.

## Current behavior

`toWpm` in `lib/typing.ts` divides characters per minute by 5. `recordAttempt` stores `cpm` on the finished `UserVerseReview`. The attempt summary's overall speed is the average of `cpm` across that person's reviews, shown as characters per minute. The summary also shows `toWpm` of the finished attempt. The home page does not show either number.

A review row can store a null `cpm`. The average skips nulls.

## Requirements

**R1.** The home page shows one line under the completed-review-sessions line. The line reads `Words per minute: 42` when the rounded value is 42. The two existing count lines stay.

**R2.** The value is `Math.round(toWpm(average))`. `average` is the average `cpm` of that person's `UserVerseReview` rows whose `cpm` is not null. `toWpm` stays characters per minute divided by 5.

**R3.** A person with no non-null `cpm` sees `Words per minute: 0`.

**R4.** The line uses the same plain paragraph style as `Practiced verses` and `Completed review sessions`.

## Out of scope

A per-translation speed, a per-verse speed, and a change to the attempt summary are out of scope. The attempt summary still shows overall speed as characters per minute. The account-wide chart of this number is [Profile metrics](profile-metrics.md), which draws the lifetime line on the Stats pane.

## Decided

The home number is the attempt summary's overall speed, converted with `toWpm` and rounded. It is labeled words per minute so it is not read as the characters-per-minute line. Null `cpm` rows stay out of the average, which is how a first-character attempt leaves the number unchanged.
