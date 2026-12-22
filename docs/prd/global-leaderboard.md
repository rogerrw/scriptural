# Global leaderboard

This document is a reference for the two boards on `/`. Open questions are not requirements. `/` is the Global tab. [Experience](experience.md) left leaderboards out of scope; this document is that board. It does not change how points are awarded. [Profile metrics](profile-metrics.md) owns the Stats pane. [AGENTS.md](../../AGENTS.md) still holds verse ownership and the rule that `/` is empty until this document lands.

## Current behavior

`app/page.tsx` renders a timezone store and nothing else. Below `md`, `/` is the Global tab with a trophy icon. From `md` up the same route is the signed-in home page. `/dashboard` redirects to `/`.

`User.experience` is a non-negative integer. The default is 0. [Experience](experience.md) R4 awards the rounded grade on the first completion of a review row, and that write is not built, so every account is at 0. `experienceLevel` in `lib/experience.ts` maps the total to a level. Profile headers already read that function. Unverified users exist during signup. `emailVerified` is set only after a valid confirmation link.

`UserVerse` is one person, book, chapter, verse, and translation. ESV and KJV of one reference are two rows. A finished review is a `UserVerseReview` whose `reviewedAt` is set. `verseReference` formats the reference. Licensed translations store verse text that this app does not reprint on a public list.

There is no query that ranks users or that counts how many people have reviewed a reference.

## Projects

Two slices. Each one ships alone.

1. **Queries.** `lib/leaderboard.ts` returns the experience ranking and the popular-verse ranking. Tests cover ordering, ties, the verified-user filter, and the distinct-user count. No UI.
2. **Global page.** `/` renders the two boards. The page stays signed-in.

## Requirements

**R1.** `/` shows two cards, Experience then Popular verses. From `md` up the page is centered and matches the Stats pane width, `md:mx-auto md:max-w-2xl`. Below `md` the cards stack inside the shared screen margin. The practiced-verse count, the session count, the streak, and the heatmap stay off this route.

**R2.** Experience lists the ten verified users with the highest `User.experience`. A verified user has `emailVerified` set. The order is `experience` descending, then `created_at` ascending, then `id` ascending. Rank is the position in that order, from 1. An unverified user is absent.

**R3.** Each Experience row shows the rank, the profile mark, the username, `Level 2` when that is the level from `experienceLevel`, and `299 XP` when the total is 299. The username links to `/users/[id]`. The row does not show email, verse names, or scores. The mark uses `memberImageUrl`, the same rule `/users/[id]` uses.

**R4.** When the session user is in those ten rows, that row uses the theme primary color as the highlight (`bg-primary/10` and `text-primary` on the rank). When the session user is verified and not in those ten, a trailing row after a separator shows that person's rank among verified users, using the same order as R2, and the same columns as R3. An unverified session user has no trailing row.

**R5.** A person with no verified users to rank sees the Experience card and the line `No experience yet`.

**R6.** Popular verses lists the ten references with the most distinct people who have finished at least one review of that `UserVerse`. A finished review is a `UserVerseReview` whose `reviewedAt` is set, including a first-character finish. The group key is `book`, `chapter`, `startingVerse`, `endingVerse`, and `translation`. The count is distinct `userId`. The order is that count descending, then `book` ascending, then `chapter` ascending, then `startingVerse` ascending, then `translation` ascending.

**R7.** Each Popular verses row reads the reference from `verseReference`, then the translation, then `42 people` when the distinct-user count is 42. One person reads `1 person`. The row does not show verse text, usernames, or scores. The row is not a control.

**R8.** A person with no grouped row sees the Popular verses card and the line `No reviewed verses yet`.

**R9.** `lib/leaderboard.ts` exports both queries. It does not read `auth()`. The page loader reads the session only to highlight R4. The lists are the same for every signed-in reader.

**R10.** This document does not write `User.experience`. Until [Experience](experience.md) R4 lands, every verified user has 0 points, R2's tie-break is account age, and R5 is the empty line only when no verified user exists.

## Out of scope

Friends-only boards, a weekly board, a speed board, and a board of accuracy are out of scope. Spending points, a level-up animation, and an award history stay out of scope under [Experience](experience.md). Showing verse text, a link from a popular verse into review, and a change to `/users/[id]` are out of scope. Awarding experience is out of scope here. Unverified users stay off the experience list.

## Decided

`/` is the Global tab, so the boards live there, not on Stats. Two lists, not more. Ten rows, not a paged table.

Experience is the stored total. Rank is a unique position in a total order, so two people with the same points do not share a number; the earlier account stands above. The session user still sees a rank when they are outside the ten, because a board that hides you is not a board you can use.

Popular verses counts people who have finished a review of that exact `UserVerse`, translation included. Adding a verse with no review does not count. First-character finishes count, because the sitting did include that verse. The list never reprints the passage.

The award in [Experience](experience.md) R4 is a dependency, not work in this document. Shipping the board first still shows a stable ranking by account age at 0 points.
