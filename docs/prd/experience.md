# Experience

This document is a reference for experience points, levels, ranks, achievements, and unlocks. The shipped constraints are in [AGENTS.md](../../AGENTS.md). [Streak flame](streak-flame.md) covers the streak and its freezes. [First character](first-character.md) names the attempts that pay nothing. A friends leaderboard is a later document.

## Points

**R1.** `User.experience` is the total. Each scored review also has one `XpEvent` row, including a review that pays 0. The total equals the sum of those rows.

**R2.** Points are `grade * recall rate * length factor`, rounded. The grade is accuracy from 0 to 100.

| Difficulty shown | 0   | 1    | 2   | 3    | 4   | 5   |
| ---------------- | --- | ---- | --- | ---- | --- | --- |
| Recall rate      | 0.5 | 0.75 | 1   | 1.25 | 1.5 | 2   |

The length factor is the word count divided by 25, kept between 0.5 and 2. **Reveal** drops the rate to 0.5, because the words were shown.

**R3.** A verse pays in full once per local day, when it is due or when Daily Review planned it. Any other saved review pays 20 percent. Daily Review usually plans a verse twice, so its second pass pays 20 percent. A practice pass from **Redo** is not saved and pays nothing.

**R4.** A resent `attemptId` pays nothing more.

## Levels

**R5.** Leaving level n takes `100 * n` points. Level n starts at `50 * (n - 1) * n`. `lib/experience.ts` holds that curve.

| Total points | Level | Points earned in the level | Points to the next level |
| ------------ | ----- | -------------------------- | ------------------------ |
| 0            | 1     | 0                          | 100                      |
| 99           | 1     | 99                         | 1                        |
| 100          | 2     | 0                          | 200                      |
| 299          | 2     | 199                        | 1                        |
| 300          | 3     | 0                          | 300                      |

**R6.** The verse summary shows the points for that review. The end screen shows the session's points, a level-up, what it unlocked, new achievements, and the streak after a Daily Review.

## Ranks

**R7.** A reviewed verse is Learning. Grade 80 at difficulty 1 makes it Familiar. Grade 90 at difficulty 3 makes it Strong. Grade 90 at difficulty 5 on three different local days makes it Mastered. A revealed or first letter attempt does not count.

**R8.** A rank never drops. An overdue verse shows its rank faded, beside **Needs review**.

## Achievements and unlocks

**R9.** `lib/achievements.ts` lists ten achievements. Each one also grants a profile title. An achievement is never taken back.

**R10.** `lib/unlocks.ts` lists what each level opens. Caret styles open at 2, the Gethsemane theme at 3, completion effects at 5, typing fonts at 7, first letter mode at 10, profile frames at 15, and the Galilee theme at 20. Server actions refuse a locked value. Punctuation, the first two themes, and the review flow are never locked.

## Past reviews

**R11.** `scripts/backfill-gamification.ts` credits reviews from before points existed. Each verse pays once per local day at the 0.5 rate. Past Daily Review rows count toward ranks up to difficulty 4, so no verse starts Mastered. A second run changes nothing.

## Out of scope

Spending points, a leaderboard, quests, and passage mode are out of scope.
