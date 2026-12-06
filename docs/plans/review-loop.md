# Review loop plan

The review sitting is the product. PR 65 is on `main`. The typer already has a card, caret, overlay, clock, queue bar, space rejection, punctuation fill, Reveal, and stride hiding. This plan starts there. It does not rebuild those pieces.

This plan does not implement first character, experience, global WPM, streak flame, verse stats, delete verse, account credentials, or the Appearance view-mode control.

Execution starts only on an explicit go.

## Already on main (PR 65)

- Space reject and `rejectedWord` in `lib/typing.ts`, with tests
- Punctuation fill in `applyKeystroke({ fillPunctuation })`, local asterisk on the typer
- `passageTokens` and hide flags, including an offset argument that the UI never passes
- Planned `difficulty` on `ReviewSessionVerse` and into `VerseTyper`
- Card, blur overlay, caret, clock, queue `Progress`, Reveal on tiers 1 through 5
- Fixed `h-72` / `md:h-96` card with an inner `ScrollArea`
- In-attempt Restart (`restartVerse`, `RotateCw`)

## Aligned decisions still open

- Drop the in-attempt Restart. The only redo is post-grade practice on the results card.
- The card grows with the passage. The review pane scrolls. The passage does not get its own `ScrollArea`.
- Punctuation is `User.punctuationRequired`, default true. The typer asterisk and the Preferences Review section both write that column and save on change.
- Always show `words hidden:` plus the honest skip rate. No Show difficulty toggle.
- Drop idle-time exclusion. Grade elapsed time stays the last keystroke timestamp. The clock stays wall time from attempt start.
- Skip Recall's binary hide. Hiding stays the planned stride.

| Tier | Stride | Hidden words      | Readout              |
| ---- | ------ | ----------------- | -------------------- |
| 0    | none   | none              | `words hidden: None` |
| 1    | 5      | every 5th (20%)   | `words hidden: 20%`  |
| 2    | 4      | every 4th (25%)   | `words hidden: 25%`  |
| 3    | 3      | every 3rd (33%)   | `words hidden: 33%`  |
| 4    | 2      | every 2nd (50%)   | `words hidden: 50%`  |
| 5    | 1      | every word (100%) | `words hidden: 100%` |

## Landing order

1. `VT-1` Drop Restart
2. `VT-2` Growing card
3. `VT-3` Punctuation setting
4. `VT-4` Words hidden
5. `VR-1` Results card
6. `VR-2` Practice redo

## Dependency graph

All six PRs are one stack from current `main` (PR 65 included). None is independent.

```
main (PR 65)
  └─ VT-1 Drop Restart
       └─ VT-2 Growing card
            └─ VT-3 Punctuation setting
                 └─ VT-4 Words hidden
                      └─ VR-1 Results card
                           └─ VR-2 Practice redo
```

`VT-1` through `VT-4` all change `component-library/verseTyper/index.tsx`. `VT-4`, `VR-1`, and `VR-2` all change `app/(protected)/review/ReviewSession.tsx`. Merge conflicts if they branch from trunk in parallel.

Every PR in this stack changes an interaction. Wait for operator review before merge.

Subtract Restart before reshaping the card. Do not add the results Redo button until Restart is gone, so the sitting has one redo story.

Shell constraint for `VT-2`. `app/layout.tsx` sets `overflow-hidden` on `#app-container` and `#app-body-container`. "The page scrolls" means the review route becomes the scrollport. Do not keep a `ScrollArea` around the passage.

## VT-1 Drop Restart

- [ ] Depends on nothing. Branches from `main`.

### Files

- `component-library/verseTyper/index.tsx`

### One change

Remove `restartVerse`, the `RotateCw` button, and the `aria-label="Restart verse"` control. A started attempt can only finish or be abandoned by leaving the sitting. Do not add results Redo here.

### Result you see

The typing card has no restart control under the queue bar. Overlay, caret, clock, hiding, and Reveal stay.

### Verification

- [ ] Unit. `pnpm test` still passes. No domain change.
- [ ] Live. Open Daily Review. Confirm there is no restart control. Finish a verse. Confirm **Next** still works.
- [ ] Perf. n/a. This is a deletion. Fail only if the review page's JS bundle grows.
- [ ] Operator review before merge.

## VT-2 Growing card

- [ ] Depends on `VT-1`.

### Files

- `component-library/verseTyper/index.tsx`
- `app/(protected)/review/ReviewSession.tsx`
- `app/(protected)/review/page.tsx` if the review pane must become the scrollport
- `app/layout.tsx` only if a review-scoped overflow change cannot live on the review route

### One change

Drop `h-72`, `md:h-96`, `overflow-hidden` on the card, and the passage `ScrollArea`. The card is `min-h-48`, `max-w-3xl`, and grows with the passage. The review pane scrolls. Keep the caret. Scroll the review pane so the caret line stays in view on a long verse. Keep overlay, clock, and queue bar.

### Result you see

A short verse sits in a centered card with spare height. A long verse grows the card. The review pane scrolls. The passage is not in an inner scroller.

### Verification

- [ ] Unit. Existing typing tests still pass.
- [ ] Live. Desktop and 320 px. (1) Short verse, card taller than the line, no inner scrollbar. (2) Long saved verse, card grows, review pane scrolls, caret stays on screen while typing. (3) Overlay still centers, sticky on a tall card. (4) `scrollWidth === clientWidth` at 320 px. Header and footer stay visible at rest.
- [ ] Perf. Measure key-to-caret-paint on a 200 character verse before and after. Fail if median exceeds 50 ms or 2× the PR 65 baseline. A 1,000 character verse must scroll the caret line without more than 100 ms of jank.
- [ ] Operator review before merge.

## VT-3 Punctuation setting

- [ ] Depends on `VT-2`.

### Files

- `prisma/schema.prisma` (`User.punctuationRequired Boolean @default(true)`)
- a Prisma migration
- `lib/reviewSettings.ts` (resolver, same shape as `accountTimeZone`)
- `actions/reviewSettings.ts` or `actions/punctuation.ts`
- `app/(protected)/(settings)/preferences/ReviewSection.tsx`
- `app/(protected)/(settings)/preferences/page.tsx`
- `app/(protected)/review/page.tsx` (load the flag, pass it in)
- `component-library/verseTyper/index.tsx` (replace local `useState(true)` with the stored value)

### One change

Keep the asterisk. Pressed means skip punctuation (`punctuationRequired` false). Tooltip copy stays `skip punctuation` when skipping and `Require punctuation` when requiring. The Preferences Review section has a labeled control that writes the same column. Both save on press. The Verses per daily review Save button does not write punctuation. Fill behavior stays the PR 65 domain code.

### Result you see

Skip punctuation on the typer. Reload. The asterisk is still pressed. Flip Require punctuation on `/preferences`. Return to review. Marks must be typed.

### Verification

- [ ] Unit. Resolver treats null and garbage as true. Action rejects unsigned and invalid values and writes nothing. Existing fill tests still pass.
- [ ] Live. (1) Default account types `don't` including the apostrophe. (2) Press the asterisk, type `dont`, the apostrophe appears. (3) Reload, still skipping. (4) On `/preferences`, turn Require punctuation on. Review requires the mark. (5) Mid-attempt flip to skip fills remaining marks.
- [ ] Perf. Measure a timezone save on `/account` as baseline. Fail if the punctuation write p95 is more than 2× that save or over 300 ms locally.
- [ ] Operator review before merge.

## VT-4 Words hidden

- [ ] Depends on `VT-3` (same typer chrome).

### Files

- `lib/reviewSession.ts` (hide offset on the verse, or a documented way to compute it)
- `actions/loadReviewSession.ts` or `app/(protected)/review/ReviewSession.tsx`
- `component-library/verseTyper/index.tsx`

### One change

Always show `words hidden:` plus the table above. It is not a control. It does not say `Difficulty N of 5`.

Pass the session hide offset into `passageTokens`. Offset is the number of earlier attempts of that `userVerseId` in this sitting, including finished rows already in the session. PR 65 already tests offset 1 in `lib/typing.test.ts`. Wire it.

Reveal, tier-5 blank, and per-word placeholders stay as they are.

### Result you see

An unseen verse shows `words hidden: None`. A difficulty 4 pass shows `words hidden: 50%` and every other word blank. A second pass of the same verse in the sitting hides the other half.

### Verification

- [ ] Unit. Offset equals earlier attempts of that `userVerseId` in the session, not other verses. Each readout string matches the table.
- [ ] Live. (1) New verse, None, no Reveal. (2) Planned difficulty 1, every 5th word blank, `words hidden: 20%`, Reveal present. (3) Two planned passes of one verse, second pass shifted. (4) Search, verse sets, and home unchanged.
- [ ] Perf. Mount a 200 word passage at tier 5. Fail if time to first caret is more than 2× a tier 0 mount of the same passage, or over 100 ms. Typing a character into the blank must still meet the `VT-2` 50 ms budget.
- [ ] Operator review before merge.

## VR-1 Results card

- [ ] Depends on `VT-4` only because both edit `ReviewSession.tsx`.

### Files

- `app/(protected)/review/ReviewSession.tsx`

### One change

The `summary` stage is a `Card` with id `attempt-summary`. Header is reference and translation. Body is Grade, Errors, Speed (cpm with wpm in parentheses), Mastery, Overall speed. Drop **This translation**. `VerseTypedText` stays below the card. Footer has the forward icon button only (`ArrowRight`, `aria-label` `Next verse` or `End review` on the last verse). The end screen does not change.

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

Redo sits left of the forward control (`RotateCcw`, `aria-label="Redo verse"`). It remounts the typer on the same passage. Completing that pass calls `gradePractice`, not `recordAttempt`. No `UserVerseReview` insert or update. No change to `UserVerse`. No change to `ReviewSession`. The card shows `Practice`, the practice grade, errors, and speed, plus `Recorded grade {n}`. Mastery and overall speed stay the recorded values. Redo has no cap. Redo never ends the session. While practice is grading, both footer buttons are disabled. A failed practice grade leaves the recorded card and shows the typing-stage error. Reload drops the practice pass and resumes at the next unreviewed planned row.

`gradePractice` reads `auth()`, loads the recorded row for that user, and calls `gradeAttempt` with that row's `difficulty` and the current account mean `cpm` and best passage grade.

This is not PR 65's Restart. Restart wiped an unfinished attempt. Redo is a second pass after a stored grade.

### Result you see

Grade a verse 90. Redo. Type worse. The card says Practice, shows the lower grade, and still shows Recorded grade 90. Home counts and `nextReviewAt` are unchanged.

### Verification

- [ ] Unit. `gradePractice` with no session returns Unauthorized. A row owned by someone else returns an error and writes nothing. A successful call returns a score and a follow-up query shows the same `UserVerseReview` count, the same `nextReviewAt`, and the same `highestScore`.
- [ ] Live. (1) Record a verse, note home counts. Redo twice. Those counts stay. (2) On the last verse, Redo then End review. End screen counts the recorded pass once. (3) Fail the practice action. Recorded card remains. (4) Reload during a practice pass. The next unfinished planned verse loads.
- [ ] Perf. `gradePractice` vs `recordAttempt` on the same keystrokes. Fail if practice is slower than record, or if either exceeds 300 ms locally after the request starts, excluding human typing.
- [ ] Operator review before merge.

## Out of scope

- Rebuilding the PR 65 typer, caret, overlay, clock, queue bar, space rules, fill, Reveal, or stride painting
- First character
- Binary Recall as an intermediate mode
- In-attempt Restart
- Idle-time exclusion from `elapsedMs`
- Inner `ScrollArea` on the passage
- `Show difficulty` as a setting
- Experience, global WPM, streak flame, verse stats, delete verse, account credentials, view-mode toggle
- Changing `difficultyFor` or the 0 through 5 schedule in [daily review](../prd/daily-review.md)

## Unproven until a PR runs

- Whether the overflow-hidden shell can scroll the review pane without clipping the header or footer
- Whether a 1,000 character passage at tier 5 stays inside the 50 ms key-to-paint budget after the inner scroller is removed
- Whether `gradePractice` can load the recorded row on an unplanned set review as well as a planned Daily Review
- Visual polish of `words hidden:` against the clock and asterisk in both themes
