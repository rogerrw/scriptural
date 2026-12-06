# Streak flame

This document is a reference for the daily-review streak mark. Open questions are not requirements. [Mobile responsiveness](mobile-responsiveness.md) still owns how the seven-day row fits on a phone. This document replaces the Lucide flame and adds the streak count.

## Current behavior

`ReviewStreak` renders seven days in a row with `gap-4`. A day is complete when a planned `ReviewSession` ended on that local date in the account timezone. The mark is the Lucide `Flame` icon at `size-7`. A complete day uses `text-orange-500` and a filled icon. An incomplete day uses `text-muted-foreground` and an outline icon. The weekday label and the tooltip stay. No mark shows a number. The query window is those seven local days, plus slack for the timezone. Nothing computes a run longer than that window.

## Requirements

**R1.** `lib/review-streak.ts` exports `activeStreak`. It takes the account's local dates of completed planned sessions, and today's local date, as `yyyy-MM-dd` strings. If today is complete, the run ends today. If today is not complete, the run ends yesterday. The count is the number of consecutive completed dates that end on that day. The first missing date stops the count. A missing end date returns 0. The count can be longer than 7.

**R2.** The home page loads the `endedAt` of every planned session that has ended for that person, not only the last seven days. The seven-day row still displays seven days. The number uses R1 over the full set.

**R3.** The flame is a local SVG component used only by `ReviewStreak`. `ReviewStreak` does not import the Lucide `Flame` icon. The SVG is one silhouette with a clear interior. It uses `currentColor`. A complete day is filled. An incomplete day is an outline. The complete color stays `text-orange-500`. The incomplete color stays `text-muted-foreground`.

**R4.** The seven day marks use that SVG at `size-7` in the existing row. Those marks contain no number. Their labels and tooltips stay.

**R5.** A larger flame sits above the seven-day row, left-aligned, at 48px by 48px. It stays outside that row. Its number is the active streak, including 0. The number sits in the interior and does not cross the silhouette. A streak of at least 1 fills the flame and draws the number in the card background color. A streak of 0 draws the outline and draws `0` in `text-muted-foreground`.

**R6.** The large flame's accessible name is `Active streak 0 days`, `Active streak 1 day`, or `Active streak 5 days`, using the count.

## Out of scope

A freeze, a repair of a missed day, and a streak for unplanned sessions are out of scope. The year heatmap is out of scope. Changing which sessions count as a completed day is out of scope. A completed day is still an ended planned session on that local date.

## Decided

The number is the active run, not a repeat of the seven booleans. It has its own flame because the 28px day mark cannot hold the count. Today still open does not break a run that includes yesterday. A gap before yesterday does. The silhouette replaces the Lucide icon on the seven days as well, so the row and the count use one drawing.
