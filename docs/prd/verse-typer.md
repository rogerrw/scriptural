# Verse typer

This document is a reference for how the typer looks and behaves during an attempt. Scheduling and which verse loads are in [AGENTS.md](../../AGENTS.md). It changes [Recall](recall.md). Open questions are not requirements. The attempt summary and the end screen are a separate document.

## Current behavior

`VerseTyper` in `component-library/verseTyper/index.tsx` renders into `div.mx-32.flex-grow`. There is no card, no background, and no border. `VerseTypedText` paints the passage at `font-mono text-4xl` and wraps word by word. `Letter` paints an untyped reference character at `opacity-50`, a match as the typed glyph in white, and a mismatch as the typed glyph in red with a strikethrough.

A hidden `Input` takes the keys. It carries `autoFocus` and `absolute h-0 w-0 opacity-0`. Clicking the passage calls `focus()`. Nothing on screen marks the typer as unfocused. Losing focus is silent and the keys go nowhere. There is no caret.
`applyKeystroke` in `lib/typing.ts` accepts any single character at any position, including a space. A space typed in the middle of a word is inserted and counted as an error when it does not match. Two spaces in a row insert twice. `keystrokesFromInput` blocks paste, drop, and every input type other than `insertText`, `insertCompositionText`, `deleteContentBackward`, and `deleteWordBackward`. `wordCut` backs over trailing spaces and then over one word.

`Difficulty` is `0 | 1 | 2 | 3 | 4 | 5`. `difficultyFor` is `floor(mastery / 20)` clamped to 0 through 5. `gradeAttempt` uses the tier only to tighten the time target by 5 percent per tier. `lib/typing.test.ts` covers grading, replay, and delete accounting. No test covers spaces.

`UserVerseReview.difficulty` stores the planned tier, and `recordAttempt` reads that row on the server. `ReviewSessionVerse` in `lib/reviewSession.ts` has no difficulty field, so the browser never learns the tier of the attempt it is running. `recordAttempt` replays the posted keystrokes against the passage, so a key the typer refuses to record never reaches the grade.

`Card` in `component-library/card/index.tsx` is `rounded-lg border bg-card text-card-foreground shadow-sm`. `VerseCard` overrides that with `border-none bg-transparent` and highlights with `dark:hover:bg-gray-900`.

The review screen has no toggles.

## Projects

Six slices. Each one ships alone.

1. **Card and focus overlay.** The typer moves into a card, the card centers, and an idle typer blurs behind a resume control. No dependency on Recall.
2. **Caret.** A caret tracks the typing position. No dependency on Recall.
3. **Space rules.** `lib/typing.ts` rejects a space that is not at a word boundary, and the view paints the unfinished word red. No dependency on Recall.
4. **Punctuation toggle.** The person chooses whether to type punctuation. No dependency on Recall.
5. **Difficulty readout.** The planned tier reaches the browser, and a toggle shows it. No dependency on Recall.
6. **Word hiding.** The tier of the attempt hides words on a stride. This slice depends on slice 5 for the tier, and it is the slice that changes Recall. It replaces Recall's binary hide and reuses Recall's masked rendering and **Reveal**.

## Requirements

### Card and focus overlay

**R1.** The typer renders inside a `Card`. The card has no border and no outline. It takes no focus ring when the input takes focus. The background is solid and one step lighter than the page. It is the value the verse card uses when highlighted, `bg-gray-900` in dark, and the matching lighter step in light. The background does not change on hover.

**R2.** The typer keeps one height for every verse, so a short verse and a long verse occupy the same card. A passage taller than the card scrolls inside it. The card is `h-72` below `md` and `md:h-96` from `md` up. Below `md` the typer sits at the top of the page content. From `md` up it is centered horizontally and vertically in the area below the header. The card stays horizontally centered at every width. `mx-32` is replaced by a centered container with a maximum width.

**R3.** The hidden input stays. `autoFocus` stays. A click anywhere in the card focuses the input. Paste, drop, and arrow keys stay blocked.

**R4.** The typer is idle when the input does not hold focus. An idle typer whose card is in the viewport blurs the card contents and shows an overlay above them that reads "click here to resume typing". The overlay is a control. A click, an **Enter**, or a **Space** on it focuses the input and clears the blur. The key that activated the overlay is not recorded as a keystroke and does not reach the attempt.
**R5.** An idle typer whose card is outside the viewport shows no overlay and no blur. Scrolling that card back into view shows both.

**R6.** The overlay never appears while the input holds focus. The overlay belongs to the typing stage only. The summary after an attempt is never blurred.

### Caret

**R7.** A caret marks the next expected character. It sits before the next expected glyph and after the last typed glyph. It moves on every accepted insert and on every delete. It is presentation only. It does not change `typed`, the keystroke log, or the grade.

**R8.** The caret shows only while the input holds focus. It is steady while keys are arriving and it blinks after 500 ms with no keystroke.

### Space rules

**R9.** `applyKeystroke` accepts a space only when the expected character at the current position is a space. Every other space is rejected. This is domain behavior in `lib/typing.ts`, not styling.

**R10.** A rejected space inserts no character. It does not change `typed`. It is not appended to `keystrokes`. It does not change `errorCount`.

**R11.** A rejected space marks the current word. The current word is the run of non-space characters that contains the current position. The attempt carries that mark, so the view does not re-derive it. The view paints the marked word red. The mark clears on the next accepted keystroke, insert or delete.

**R12.** R9 already covers the second space. An accepted space leaves a non-space as the next expected character, so a space typed straight after a space is rejected and inserts nothing.

**R13.** Delete is unchanged. Backspace removes the last typed character, including an accepted space. `deleteWordBackward` still uses `wordCut`.

**R14.** Rejected keys stay out of the log, so `replayKeystrokes` on the server rebuilds the same attempt from the posted keystrokes. `recordAttempt` needs no change. `lib/typing.test.ts` gains cases for a space in the middle of a word, a space at a word boundary, a second space, and a delete after a rejected space.

### Punctuation toggle

**R15.** The typer has a punctuation toggle. Punctuation is any character in the passage that is not a letter, not a digit, and not a space.

**R16.** On, the person types every punctuation character. That is today's behavior. On is the default.

**R17.** Off, the typer fills punctuation for the person. When the current position holds punctuation, the typer inserts the expected character and advances, and it repeats while the next expected character is punctuation. Each filled character is appended to the log as a normal insert keystroke carrying the expected character and the timestamp of the keystroke that caused the fill. The passage length, the error count, the grade, and the server replay are all unchanged.

**R18.** Leading punctuation is filled together with the first real insert, at that keystroke's timestamp. The typer fills nothing before the first real keystroke, so a passage cannot finish itself on mount.

**R19.** The toggle can flip during an attempt. Turning it off fills from the current position forward. Turning it on leaves the already filled characters in place.

### Difficulty readout

**R20.** `ReviewSessionVerse` carries `difficulty` from the planned `UserVerseReview` row, and the review page passes that tier to `VerseTyper`. A verse with no planned row runs at tier 0.

**R21.** The readout shows the difficulty tier of this attempt, 0 through 5. It does not show the mastery score. The label reads "Difficulty 3 of 5".

**R22.** A toggle shows and hides the readout. Visible is the default.

### Word hiding

**R23.** The tier of the attempt sets a stride. Tier 0 hides nothing. Tiers 1 through 5 use `stride = 6 - tier`.

| Tier | Stride | Hidden         |
| ---- | ------ | -------------- |
| 0    | None   | Nothing        |
| 1    | 5      | Every 5th word |
| 2    | 4      | Every 4th word |
| 3    | 3      | Every 3rd word |
| 4    | 2      | Every 2nd word |
| 5    | 1      | Every word     |

**R24.** Words are numbered from 1 in passage order. A word is a run of non-space characters, the same split `VerseTypedText` already makes. Word `i` is hidden when a stride is set and `i mod stride` is 0. Tier 1 hides words 5, 10, and 15. Tier 5 has a stride of 1, so every word is hidden.

**R25.** A hidden word at tiers 1 through 4 gives no length cue. It paints as one placeholder of a fixed width. It does not paint one slot per character.

**R26.** Typing into a hidden word reveals it as it is typed. A match shows the typed glyph. A mismatch shows the typed glyph in red with a strikethrough, and the correct character stays hidden. The placeholder grows with the glyphs. The characters the person has not reached stay without a length cue.

**R27.** The space rule is the word boundary signal inside a hidden word. A space is accepted only at the end of the word, so a space typed early is rejected and the word turns red. That is a cue during typing. Recall R3 withholds the cue before the person types, and R25 keeps that.

**R28.** **Reveal** is available when the tier hides at least one word, which is tiers 1 through 5. **Reveal** shows the whole passage for the rest of the attempt, and the person cannot hide it again. Tier 0 has no **Reveal**. This is the Recall R4 control with a tier condition in place of the mode condition, and it replaces Recall R6.

**R29.** Recall's binary hide is retired. What is hidden comes from the tier of the attempt, not from whether the verse has a `UserVerseReview` row. Recall R2 is replaced by R23 and R24. Recall R1 still holds in practice, because an unseen verse is planned at tier 0, as [AGENTS.md](../../AGENTS.md) describes, and tier 0 hides nothing. Recall R3, R5, R7, and R8 stay as written.

**R30.** Punctuation and show difficulty are account settings, stored on `User` beside `reviewLimit`. The **Review** section edits them. The toggles on the typer edit the same two settings and save on change. Punctuation required is the default. The difficulty readout visible is the default. A missing value uses that default.

**R31.** Punctuation includes every mark that is not a letter, not a digit, and not a space. An apostrophe and a hyphen are punctuation. With the toggle off, the typer fills those marks the same way it fills a period.

**R32.** Time spent idle does not count. An idle interval starts when the typer loses focus and ends when it gains focus. The recorded elapsed time excludes those intervals. The speed part of the grade uses that elapsed time.

**R33.** A later pass of the same verse in the same review session shifts the hidden words. The offset is the number of earlier attempts of that verse in the session. Word `i` is hidden when a stride is set and `(i + offset) mod stride` is 0. The first pass has offset 0, which is R24. Tier 5 ignores the offset because every word is hidden.

**R34.** Tier 5 paints one continuous blank for the whole passage. It does not paint one placeholder per word. Tiers 1 through 4 keep the per-word placeholder from R25. Typed glyphs at tier 5 appear in that one blank as they are typed, with no word count and no word width before typing.

## Out of scope

The attempt summary, the end screen, and every number on them are out of scope. That is a separate document. First-letter hints, audio, a separate learn screen, and a change to the grade formula stay out of scope, as Recall has them. A word-at-a-time **Reveal** control stays out of scope, because **Reveal** is still the whole passage. Search, verse sets, and the home page do not gain the typer card, the toggles, or word hiding. Scheduling, `nextReviewAt`, and verse selection stay as described in [AGENTS.md](../../AGENTS.md).

## Decided

The typer sits in a card with no border and a solid lighter background. The card keeps a fixed height so a short verse and a long verse occupy the same space, and the passage scrolls inside the card. Below `md` the typer sits at the top of the page content. From `md` up it is centered in that area. An idle typer blurs behind "click here to resume typing", and activating that message returns focus. One space rule covers both cases. A space is accepted only when the expected character is a space. A rejected space inserts nothing, counts no error, and is never logged, because a key that never lands on the page cannot be deleted and should not be charged to the person. Punctuation Off fills the punctuation for the person rather than stripping it from the passage, because the filled character is logged as a normal keystroke and the length, the grade, and the server replay all stay as they are today. Punctuation defaults to On, so the numbers already stored stay comparable. The readout shows the difficulty tier and not a mastery score, because the tier is what drives hiding and the time target. The attempt summary does not show a mastery score either. The readout is visible by default, so the hidden words have a stated reason. The stride table in R23 is the completed rule, and the code confirms the 0 through 5 scale. Hidden words on the first pass are chosen by 1-based index modulo stride. A later pass of the same verse shifts that index. Tiers 1 through 4 show no word length. Tier 5 is one continuous blank. The two toggles are account settings in the **Review** section. Idle time does not count toward speed. Apostrophes and hyphens are punctuation and are filled when the toggle is off. The tier table replaces Recall's binary hide, Recall R2 and R6 are replaced, and Recall R1, R3, R4, R5, R7, and R8 survive.
