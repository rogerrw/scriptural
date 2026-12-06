# First character

This document is a reference for first-character mode. Open questions are not requirements. [Verse typer](verse-typer.md) leaves first-letter hints out of scope and still owns the punctuation toggle. This mode changes which characters the person must type. [Experience](experience.md) and [Global words per minute](global-wpm.md) omit these attempts. [Verse stats](verse-stats.md) counts them as reviews and does not treat them as mastery.

## Current behavior

Every finished attempt is graded on the full passage. `recordAttempt` stores `cpm`, updates `highestScore`, `mostRecentScore`, and `nextReviewAt`, and the summary shows words per minute. No account setting selects a shorter required set. The verse typer document's out-of-scope list names first-letter hints, and no screen implements them.

A word in the typer is a run of non-space characters. A space is accepted only when the expected character is a space.

## Requirements

**R1.** `User` stores `firstCharacter`, a boolean, default false.

**R2.** The **Review** section and the typer each show a toggle whose visible label is `First character`. Pressed means the setting is true. Both write the same column and save on press. A missing stored value is false.

**R3.** The mode locks at the first keystroke of an attempt. A press before that keystroke changes this attempt. A press after that keystroke changes only the next attempt.

**R4.** While the mode is locked on, the person types the first letter or digit of each word, and the first letter or digit after each hyphen-minus inside that word. Hyphen-minus is U+002D. The person also types each space. Every other character is filled.

**R5.** `well-known` requires `w` and `k`. `don't` requires `d`. The apostrophe does not start a new required character. `144,000` requires `1`. A hyphen-minus at the start of a word does not add a second required character when the first letter or digit is already required.

**R6.** Filled characters are inserted and logged the same way [Verse typer](verse-typer.md) R17 and R18 fill punctuation, using the timestamp of the keystroke that caused the fill. The typer fills nothing before the first real keystroke. A space is never filled.

**R7.** The attempt row stores `firstCharacter` as true. `reviewedAt` is set, so the planned row is finished and the sitting moves on. `cpm` is stored as null. `highestScore`, `mostRecentScore`, `nextReviewAt`, and `User.experience` stay as they were.

**R8.** The server applies R7 from the locked mode. It does not store a client-computed speed. A full typing sent with this mode locked on is still stored under R7.

**R9.** The attempt summary shows the line `First character`. It does not show words per minute for that attempt. The review session end screen averages words per minute only across finished attempts whose `cpm` is not null. When every finished attempt has a null `cpm`, that end screen omits the words-per-minute line.

**R10.** While this mode is locked on, the required characters are R4. The punctuation toggle in [Verse typer](verse-typer.md) still saves its own setting, and it does not add characters back into this attempt.

## Out of scope

A hint that shows the next required character is out of scope. Changing the grade formula for a normal attempt is out of scope. Treating an en dash or an em dash as a hyphen-minus is out of scope. Those dashes stay punctuation.

## Decided

The mode finishes the planned row so the sitting moves on, and it does not move mastery or the next review time. A first-character pass is a way through the current sitting. It is not evidence the person can recall the verse, so it does not raise `highestScore` and it does not push `nextReviewAt`. It also adds no experience and no `cpm`, so the account-wide words per minute do not move. The required set is the first letter or digit of the word, the first letter or digit after each hyphen-minus, and each space. An apostrophe is punctuation. It does not start another required character.
