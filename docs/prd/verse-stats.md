# Verse stats

This document is a reference for the expanded verse card on **All verses** and on a verse set. Open questions are not requirements. [Delete verse](delete-verse.md) owns the remove button. [First character](first-character.md) owns which attempts count as mastery.

## Current behavior

`VerseCard` shows the reference, the translation, and the verse text, plus a keyboard button and an optional actions slot. The card is not a disclosure. Clicking the text does nothing.

`UserVerse.highestScore` is the highest grade stored for that row. `UserVerseReview.difficulty` is the planned tier, from 0 to 5. A finished review has `reviewedAt` set. The card receives none of those values. The attempt summary uses the word **Mastery** for the best grade.

## Requirements

**R1.** The reference and the verse text are one button. The accessible name is `Verse details` followed by the reference. The keyboard button and the actions slot are not inside that button. Activating the text button expands the card. Activating it again collapses the card. A reload starts collapsed.

**R2.** The expanded region shows three lines.

- `Reviewed 12 times` when 12 finished reviews exist. One finished review reads `Reviewed 1 time`. None reads `Reviewed 0 times`.
- `Mastery 80` when `highestScore` rounds to 80. A null `highestScore` reads `Mastery none`.
- `Hardest difficulty 4 of 5` when the hardest counted tier is 4. When no counted tier exists, the line reads `Hardest difficulty none`.

**R3.** `Reviewed` counts `UserVerseReview` rows for that verse whose `reviewedAt` is set, including a first-character attempt.

**R4.** `Mastery` is `Math.round(highestScore)`. A first-character attempt does not change `highestScore`.

**R5.** `Hardest difficulty` is the maximum `difficulty` among finished reviews for that verse whose `firstCharacter` is false. A first-character attempt is not counted. The number is an integer from 0 to 5.

**R6.** **All verses** and each verse set pass these three values into the card. The card does not fetch them. A removed verse is absent from both lists, so it has no card until it is added again.

## Out of scope

A chart, a list of past attempts, and editing the score from the card are out of scope. The keyboard button's destination stays as it is.

## Decided

The expanded lines use **Mastery**, the word the attempt summary already uses, for `highestScore`. The review count includes a first-character finish because the sitting did include that verse. The hardest difficulty does not, because that finish is not a completed typing of the tier. The text is the disclosure, and the action buttons stay actions.
