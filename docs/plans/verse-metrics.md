# Verse metrics plan

Profile graphs and the Global boards. Specs: [Profile metrics](../prd/profile-metrics.md) and [Global leaderboard](../prd/global-leaderboard.md).

This plan does not implement first character, the experience award, or a change to `/users/[id]`.

Execution starts only on an explicit go.

## Already on main

- Stats pane: practiced verses, completed sessions, streak, year heatmap
- `/` empty; below `md` that route is the Global tab
- `UserVerseReview.grade`, `cpm`, `reviewedAt`
- `User.experience` column and `experienceLevel`; nothing writes the column
- `verseReference` for book, chapter, verse
- `toWpm` and the lifetime average that skips null `cpm`
- `loadMemberProfile` omits verse names and scores

## Aligned decisions

- Speed and accuracy graphs, Most reviewed (top 5), and Newest (5) land on the signed-in person's Stats pane only
- Headlines are lifetime. Lines are weekly means over the heatmap's 53 weeks. Gaps are weeks with no counted review
- A counted review for the graphs has `reviewedAt`, `cpm`, and `grade` set
- Most reviewed counts finished reviews, including first-character. Newest is `UserVerse.createdAt`
- `/` shows Experience (top 10 verified users by points) and Popular verses (top 10 references by distinct people with a finished review)
- Shadcn Chart (Recharts) in `component-library/chart`. Line stroke is `hsl(var(--primary))`. No verse text on either new list. Session-user highlight on Global uses primary, not muted.
- Experience award stays [Experience](../prd/experience.md) R4. The board can ship first; at 0 points the order is account age

## Landing order

1. `PM-1` `lib/profileMetrics.ts` and tests: lifetime WPM, lifetime accuracy, weekly series, most reviewed, newest
2. `PM-2` Stats pane cards: Speed, Accuracy, Most reviewed, Newest
3. `GL-1` `lib/leaderboard.ts` and tests: experience ranking, popular verses, session-user rank
4. `GL-2` `/` boards: Experience, Popular verses

`PM-2` depends on `PM-1`. `GL-2` depends on `GL-1`. The two tracks do not depend on each other. Experience R4 is not in this order.

## Open only if the go changes them

- Graphs or named verse lists on `/users/[id]`
- Popular verses requiring a mastery threshold instead of any finished review
- A different week window than the heatmap
