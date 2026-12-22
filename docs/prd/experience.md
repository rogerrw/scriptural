# Experience

This document is a reference for experience points and levels on the home page. The home page is the dashboard. `/dashboard` redirects to `/`. Open questions are not requirements. [Profile](profile.md) keeps experience off the account page. [Daily review](daily-review.md) leaves experience points out of scope. That sentence stops applying to experience points when this document lands. Community stays out of scope. [First character](first-character.md) names the attempts that add no points.

## Current behavior

`User.experience` is an integer column with a default of 0. No action writes it. The profile headers read it. `docs/`, the schema history, and the review actions contain no level table and no award rule.

The home page shows practiced verses, completed review sessions, the seven-day streak, and the year heatmap. It does not show a level or a point total.

`recordAttempt` stores a grade from 0 to 100 on the first completion of a `UserVerseReview`. A second submit of the same `attemptId` returns the stored summary and does not write again. `difficultyFor` maps a mastery score to a tier from 0 to 5 with `floor(score / 20)`, clamped to that range. The grade already uses that tier to tighten the time target.

## Requirements

**R1.** `User.experience` stays the total. It is a non-negative integer. The column default stays 0.

**R2.** Level is a function of that total. Level 1 starts at 0. The points required to leave level n are `100 * n`. Level n starts at `50 * (n - 1) * n` total points.

| Total points | Level | Points earned in the level | Points to the next level |
| ------------ | ----- | -------------------------- | ------------------------ |
| 0            | 1     | 0                          | 100                      |
| 99           | 1     | 99                         | 1                        |
| 100          | 2     | 0                          | 200                      |
| 299          | 2     | 199                        | 1                        |
| 300          | 3     | 0                          | 300                      |

**R3.** `lib/experience.ts` exports that function and nothing else. It takes the total and returns the level, the points earned inside the level, the size of the level, and the points remaining. It does not read the database. For a total of 299 it returns level 2, 199 earned, a size of 200, and 1 remaining.

**R4.** The first time `recordAttempt` stores a grade on a review row, it adds `Math.round(grade)` to `User.experience` in the same transaction. A second submit of the same attempt adds nothing. A first-character attempt adds nothing.

**R5.** The home page shows this block above the practiced-verses line. The block shows the level, the total points, and a progress bar. The bar's filled width is the points earned inside the level divided by the size of the level. At 0 points the width is empty. The bar is an element with `role="progressbar"`. `aria-valuemin` is 0. `aria-valuenow` is the points earned inside the level. `aria-valuemax` is the size of the level.

**R6.** For 299 points the level line reads `Level 2`, the total line reads `Experience 299`, and the bar text reads `1 to next level`. At 0 points the lines read `Level 1`, `Experience 0`, and `100 to next level`.

## Out of scope

A level-up animation, an award history, a per-verse point total, and spending points are out of scope. Community is out of scope. Leaderboards are [Global leaderboard](global-leaderboard.md). `lib/experience.ts` exists, and the profile headers read `User.experience` through it. The award in R4 is not built, so the total stays 0. The bar in R5 still belongs on the home page.

## Decided

No earlier document defines the curve. R2 is the curve. Each full attempt adds the rounded grade. The grade already gets harder as the tier rises, so the award does not multiply by the tier a second time. The award runs once per review row, in the same write as the grade, so a replay cannot add points again. First-character attempts add none. The bar text is the points remaining.
