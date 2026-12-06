# Review loop plan

The review sitting is the product. The person types a planned verse, sees what was hidden, and can practice the same verse without writing a second grade. This plan implements that loop. It does not implement first character, experience, global WPM, streak flame, verse stats, delete verse, account credentials, or the Appearance view-mode control.

Execution starts only on an explicit go. `feat/verse-typer` (PR 65) is a prototype to lift from. Do not merge it. It ships a restart control, a fixed-height inner scroll, local punctuation, and no words-hidden readout.

## Aligned decisions

- Skip Recall's binary hide. Hiding follows the planned difficulty stride.
- Keep PR 65's clock, queue progress bar, asterisk punctuation control, caret, blur overlay, space rejection, Reveal, and stride hiding.
- Drop PR 65's in-attempt Restart. The only redo is post-grade practice on the results card.
- Drop idle-time exclusion. Grade elapsed time stays the last keystroke timestamp. The clock is wall time from attempt start and is display only.
- The passage lives in a card that grows with the text. The review pane scrolls. The passage does not get its own `ScrollArea`.
- Punctuation is `User.punctuationRequired`, default true. The typer asterisk and the Preferences Review section both write that column and save on change.
- Always show `words hidden:` plus the honest skip rate. No Show difficulty toggle. No account setting for hiding the readout.

| Tier | Stride | Hidden words      | Readout              |
| ---- | ------ | ----------------- | -------------------- |
| 0    | none   | none              | `words hidden: None` |
| 1    | 5      | every 5th (20%)   | `words hidden: 20%`  |
| 2    | 4      | every 4th (25%)   | `words hidden: 25%`  |
| 3    | 3      | every 3rd (33%)   | `words hidden: 33%`  |
| 4    | 2      | every 2nd (50%)   | `words hidden: 50%`  |
| 5    | 1      | every word (100%) | `words hidden: 100%` |

## Landing order

1. `VT-1` Typing domain
2. `VT-2` Typer surface
3. `VT-3` Punctuation setting
4. `VT-4` Words hidden
5. `VR-1` Results card
6. `VR-2` Practice redo

## Dependency graph

All six PRs are one stack from `main`. None is independent.

```
main
  └─ VT-1 Typing domain
       └─ VT-2 Typer surface
            └─ VT-3 Punctuation setting
                 └─ VT-4 Words hidden
                      └─ VR-1 Results card
                           └─ VR-2 Practice redo
```

`VT-1` through `VT-4` all change `lib/typing.ts` or `component-library/verseTyper`. `VT-2`, `VT-4`, `VR-1`, and `VR-2` all change `app/(protected)/review/ReviewSession.tsx`. Merge conflicts if they branch from trunk in parallel.

Every PR in this stack changes an interaction. Wait for operator review before merge.

Shell constraint for `VT-2`. `app/layout.tsx` sets `overflow-hidden` on `#app-container` and `#app-body-container`. "The page scrolls" means the review route becomes the scrollport, not that the document grows under a locked shell. Do not put a `ScrollArea` around the passage.

## VT-1 Typing domain

- [ ] Depends on nothing. Branches from `main`.

### Files

- `lib/typing.ts`
- `lib/typing.test.ts`

### One change

`applyKeystroke` rejects a space that is not the next expected character. A rejected space does not change `typed`, the log, or `errorCount`. The attempt stores `rejectedWord` as the current non-space span. The mark clears on the next accepted insert or delete.

`applyKeystroke` accepts `{ fillPunctuation: boolean }`, default false. When true, it fills punctuation the way [verse typer](../prd/verse-typer.md) R17 and R18 specify. Filled characters are logged as ordinary inserts. `replayKeystrokes` stays fill-off. Filled marks are already in the posted log, so `recordAttempt` does not change.

Export `isPunctuation`, `hideStride`, and `passageTokens(verseText, tier, offset = 0)` here so `VT-4` does not invent a second split. Do not render hiding yet.

### Result you see

On today's typer, a space in the middle of a word inserts nothing. A space at a word boundary still advances. Punctuation fill has no UI yet.

### Verification

- [ ] Unit. `pnpm test` covers a space inside a word, a space at a boundary, a second space, a delete after a rejected space, punctuation-off fill of a period and an apostrophe, leading punctuation filled with the first real insert, punctuation-on leaving marks for the person, and `passageTokens` hide flags for tier 0, 1, 5, and offset 1.
- [ ] Live. Open Daily Review. Type the first letter of a word, then Space. The caret does not advance and the extra space is not in the passage. Type the rest of the word and Space. The space is accepted.
- [ ] Perf. Probe `applyKeystroke` 1,000 times on a ~200 character verse. Measure trunk first. Fail if the new mean is more than 2× trunk or over 5 ms.

## VT-2 Typer surface

- [ ] Depends on `VT-1` (`rejectedWord` on the attempt).

### Files

- `component-library/verseTyper/index.tsx`
- `app/(protected)/review/ReviewSession.tsx`
- `app/(protected)/review/page.tsx` (only if the review pane must become the scrollport)
- `app/ui/global.css` (caret blink)
- `component-library/progress/index.tsx` (new, queue bar)
- `package.json` and `pnpm-lock.yaml` if `@radix-ui/react-progress` is added

### One change

The typing stage is a borderless card with a solid background one step lighter than the page (`bg-popover`, `dark:bg-gray-900`). The card is centered, `max-w-3xl`, and grows with the passage. `#app-body-container` on this route scrolls. There is no in-attempt Restart.

Idle overlay, caret, clock, and queue progress follow PR 65. The overlay reads `click here to resume typing`. Enter or Space on the overlay is not a keystroke. The caret is presentation only. It is steady while keys arrive and blinks after 500 ms idle. It is hidden when the input is not focused. The clock is `mm:ss` wall time from attempt start. The bar is verse position over queue length.

Paint `rejectedWord` in red. Do not persist punctuation. The asterisk may exist as local state only if `VT-3` follows immediately. Prefer shipping the asterisk in `VT-3` so this PR has no throwaway local setting.

### Result you see

A short verse sits in a centered card. Blur the input. The card blurs and shows the overlay. Click it. Typing resumes. A long verse grows the card and the review pane scrolls. The passage is not in an inner scroller.

### Verification

- [ ] Unit. Existing `lib/typing.test.ts` still passes. No new domain rules.
- [ ] Live. Daily Review, desktop and 320 px wide. (1) Auto-focus on load. (2) Click outside the card, overlay appears, click overlay, next key is recorded. (3) Type, caret advances, pause 500 ms, caret blinks. (4) Mid-word Space paints that word red and inserts nothing. Next letter clears the red. (5) Clock ticks while idle. (6) Queue bar matches `N of M`. (7) A long passage (Psalm 119:105 is too short; paste a long saved verse) grows the card and the review pane scrolls. `scrollWidth === clientWidth` at 320 px.
- [ ] Perf. Measure time from first `insertText` to caret paint on trunk (today there is no caret, so measure typed glyph paint) and on this PR. Fail if median key-to-paint exceeds 50 ms on a 200 character verse, or if a 1,000 character verse makes the review pane jank for more than 100 ms to scroll the caret line into view.
- [ ] Operator review before merge.

## VT-3 Punctuation setting

- [ ] Depends on `VT-2` (asterisk mount point) and `VT-1` (fill).

### Files

- `prisma/schema.prisma` (`User.punctuationRequired Boolean @default(true)`)
- a Prisma migration
- `lib/reviewSettings.ts` (resolver, same shape as `accountTimeZone`)
- `actions/reviewSettings.ts` or `actions/punctuation.ts` (one writer, `auth()`, `safeParse`)
- `app/(protected)/(settings)/preferences/ReviewSection.tsx`
- `app/(protected)/(settings)/preferences/page.tsx`
- `app/(protected)/review/page.tsx` (load the flag, pass it in)
- `component-library/verseTyper/index.tsx`

### One change

`punctuationRequired` true means the person types every punctuation character. That is the default. False means the typer fills punctuation. The typer asterisk is pressed when punctuation is skipped. Tooltip copy stays `skip punctuation` when skipping and `Require punctuation` when requiring. The Preferences Review section has a labeled control that writes the same column. Both save on press. The Verses per daily review Save button does not write punctuation.

Flipping to skip during an attempt fills from the current position. Flipping to require leaves filled characters in place. Apostrophes and hyphens are punctuation.

### Result you see

Skip punctuation on the typer. Reload. The asterisk is still pressed and the next verse fills marks. Flip Require punctuation on `/preferences`. Return to review. The asterisk is unpressed and marks must be typed.

### Verification

- [ ] Unit. Resolver treats null and garbage as true. Action rejects unsigned and invalid values and writes nothing. Typing tests already cover fill.
- [ ] Live. (1) Default account, type `don't` including the apostrophe. (2) Press the asterisk, type `dont`, the apostrophe appears. (3) Reload, still skipping. (4) On `/preferences`, turn Require punctuation on, save is immediate, review requires the mark. (5) Mid-attempt flip to skip fills remaining marks without finishing the verse before a real key if the rest is only punctuation after a typed character.
- [ ] Perf. `updateReviewSettings` / punctuation write. Measure trunk timezone save. Fail if the punctuation write p95 is more than 2× that save or over 300 ms locally.
- [ ] Operator review before merge.

## VT-4 Words hidden

- [ ] Depends on `VT-3` (same typer chrome) and `VT-1` (`passageTokens`).

### Files

- `lib/reviewSession.ts` (`difficulty` on `ReviewSessionVerse`, hide offset)
- `actions/loadReviewSession.ts`
- `app/(protected)/review/ReviewSession.tsx`
- `component-library/verseTyper/index.tsx`

### One change

The planned `UserVerseReview.difficulty` reaches the browser. A verse with no planned row runs at tier 0. The metadata line always shows `words hidden:` plus the table above. It does not show `Difficulty N of 5`. It is not a control.

Hiding uses `passageTokens`. Word `i` (1-based) is hidden when a stride is set and `(i + offset) mod stride === 0`. `offset` is the number of earlier attempts of that verse in this session. Tiers 1 through 4 paint one `w-8` placeholder per hidden word, no length cue. Tier 5 is one continuous blank. Typed glyphs appear as they are typed. A mismatch shows the typed glyph in red with a strikethrough. Reveal is available on tiers 1 through 5, shows the whole passage for the rest of the attempt, and cannot be undone. Tier 0 has no Reveal.

This replaces Recall R2 and R6. Do not add a binary hide path.

### Result you see

An unseen verse (tier 0) shows `words hidden: None` and the full passage. A later planned pass at tier 4 shows `words hidden: 50%` and every other word as a short blank. Reveal shows everything. A second pass of the same verse in the sitting hides the other half.

### Verification

- [ ] Unit. `passageTokens` for each tier and for offset 1 on tier 1. Load-session mapping clamps unknown difficulty to 0. Offset equals earlier attempts of that `userVerseId` in the session, not earlier attempts of other verses.
- [ ] Live. (1) New verse, readout None, no Reveal, every word visible. (2) A verse whose planned row is difficulty 1, every 5th word blank, Reveal present. (3) Type into a blank, glyphs appear, remaining letters stay unmeasured. (4) Mid-word Space turns that blank red. (5) Reveal, then the rest of the passage is visible and Reveal is inert. (6) Two planned passes of one verse, second pass shifted. (7) Search, verse sets, and home are unchanged.
- [ ] Perf. Mount a 200 word passage at tier 5. Fail if time to first caret is more than 2× a tier 0 mount of the same passage, or over 100 ms. Typing a character into the blank must still meet the `VT-2` 50 ms key-to-paint budget.
- [ ] Operator review before merge.

## VR-1 Results card

- [ ] Depends on `VT-4` only because both edit `ReviewSession.tsx`.

### Files

- `app/(protected)/review/ReviewSession.tsx`

### One change

The `summary` stage is a `Card` with id `attempt-summary`. Header is reference and translation. Body is Grade, Errors, Speed (cpm with wpm in parentheses), Mastery, Overall speed. Drop **This translation**. `VerseTypedText` stays below the card. Footer has the forward icon button only (`ArrowRight`, `aria-label` `Next verse` or `End review` on the last verse). Next still advances. End review is the only control that reaches the session end screen. The end screen does not change.

No Redo yet.

### Result you see

After a verse, a quiet card with five stats. **This translation** is gone. The last verse's arrow is named End review and opens the existing session summary.

### Verification

- [ ] Unit. None required beyond typecheck if no new pure module. Do not snapshot class names.
- [ ] Live. (1) Finish a mid-queue verse, five lines only, passage below the card, Next verse loads the next typer. (2) Finish the last verse, End review opens `#review-session-summary` with the same counts as trunk. (3) `endReviewSession` still runs. (4) 320 px, card inside the shell, buttons 44 px, no horizontal page scroll.
- [ ] Perf. Measure summary render after `recordAttempt` returns, trunk vs this PR. Fail if the card appears more than 100 ms later than trunk's plain summary after the same network response.
- [ ] Operator review before merge.

## VR-2 Practice redo

- [ ] Depends on `VR-1`.

### Files

- `actions/gradePractice.ts` (new, read only)
- `app/(protected)/review/ReviewSession.tsx`
- `component-library/verseTyper/index.tsx` (mount key so the same `verseText` resets)
- tests next to the action or in `lib/typing.test.ts` for the pure grade path

### One change

Redo sits left of the forward control (`RotateCcw`, `aria-label="Redo verse"`). It remounts the typer on the same passage. Completing that pass calls `gradePractice`, not `recordAttempt`. No `UserVerseReview` insert or update. No change to `UserVerse` (`nextReviewAt`, `lastReviewedAt`, `mostRecentScore`, `highestScore`). No change to `ReviewSession`. The card shows `Practice`, the practice grade, errors, and speed, plus `Recorded grade {n}`. Mastery and overall speed stay the recorded values. Redo has no cap. Redo never ends the session. While practice is grading, both footer buttons are disabled. A failed practice grade leaves the recorded card and shows the typing-stage error. Reload drops the practice pass and resumes at the next unreviewed planned row.

`gradePractice` reads `auth()`, loads the recorded row for that user, and calls `gradeAttempt` with that row's `difficulty` and the current account mean `cpm` and best passage grade. Those aggregates did not move.

### Result you see

Grade a verse 90. Redo. Type worse. The card says Practice, shows the lower grade, and still shows Recorded grade 90. Home counts, the session end list, and `nextReviewAt` are unchanged. Next verse still uses the recorded pass.

### Verification

- [ ] Unit. `gradePractice` with no session returns Unauthorized. A row owned by someone else returns an error and writes nothing. A successful call returns a score and a follow-up query shows the same `UserVerseReview` count, the same `nextReviewAt`, and the same `highestScore`. Replay of posted keystrokes matches the practice grade.
- [ ] Live. (1) Record a verse, note home "Practiced verses" and "Completed review sessions". Redo twice. Those counts stay. The session still has `reviewLimit` planned rows. (2) On the last verse, Redo then End review. End screen counts the recorded pass once. (3) Fail the practice action (stop the server or force an error). Recorded card remains. (4) Reload during a practice pass. The next unfinished planned verse loads, not the practice.
- [ ] Perf. `gradePractice` vs `recordAttempt` on the same keystrokes. Fail if practice is slower than record (it must skip writes) or if either exceeds 300 ms locally after the request starts, excluding human typing.
- [ ] Operator review before merge.

## Out of scope

- First character (`docs/prd/first-character.md` on PR 66)
- Binary Recall as an intermediate mode
- In-attempt Restart
- Idle-time exclusion from `elapsedMs`
- Inner `ScrollArea` on the passage
- `Show difficulty` as a setting
- Experience, global WPM, streak flame, verse stats, delete verse, account credentials, view-mode toggle
- Changing `difficultyFor` or the 0 through 5 schedule in [daily review](../prd/daily-review.md)

## Unproven until a PR runs

- Whether the overflow-hidden shell can scroll the review pane without clipping the header or footer
- Whether a 1,000 character passage at tier 5 stays inside the 50 ms key-to-paint budget
- Whether `gradePractice` can load the recorded row on an unplanned set review as well as a planned Daily Review (same `reviewId` path)
- Visual polish of `words hidden:` against the clock and asterisk in both themes
