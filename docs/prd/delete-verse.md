# Delete verse

This document is a reference for removing a verse from the signed-in person's verses. Open questions are not requirements. Removing a verse from a set stays the behavior in `actions/deleteVerseFromSet.ts`. A verse set card also offers that action beside **Remove verse**.

## Current behavior

**All verses** lists every live `UserVerse` for the signed-in person through `actions/fetchUserVerses.ts`. A card has a keyboard button and a **Remove verse** button.

**Remove from set** deletes the `VerseSetVerse` row after a confirm dialog. The `UserVerse` and its `UserVerseReview` rows stay. The verse remains on **All verses**. On a verse set, that action sits in the card menu with **Remove verse**.

`fetchOrCreateUserVerse` looks up `userId`, `book`, `chapter`, `startingVerse`, and `translation`. There is no `saveVerses` action. `recordAttempt` uses that key plus `endingVerse: null`. A removed row has `deletedAt` set.

`actions/loadReviewSession.ts` selects a new review session from live `UserVerse` rows. An open session still includes attempts it already planned.

## Requirements

**R1.** `UserVerse` stores `deletedAt`, a nullable timestamp. Null means the verse is in the person's verses. A non-null value means it is removed. Existing rows migrate with null.

**R2.** **All verses** shows a remove button on each card, in the actions beside the keyboard button. The accessible name is `Remove verse`. The icon is the trash icon. The button opens a confirm dialog. The title is `Remove verse`. The description is `This removes the verse from your verses. Your reviews stay, and adding the verse again brings them back.` **Cancel** closes the dialog. **Remove** confirms. A verse set card uses a menu named `Verse actions` with **Remove from set** and **Remove verse**. **Remove verse** opens this same dialog.

**R3.** Confirm sets `deletedAt` to the current time on that `UserVerse` when the row belongs to the signed-in person and `deletedAt` is null. It does not delete `UserVerseReview` rows. It does not delete `VerseSetVerse` rows. A missing row, another person's row, or a row that is already removed returns an error and leaves the dialog open. **Cancel** writes nothing.

**R4.** **All verses**, verse set lists, the practiced-verses count, and new review session selection omit rows whose `deletedAt` is set. A set membership to a removed verse stays stored and stays hidden. An open review session keeps the attempts it already planned. Finishing one of those attempts does not clear `deletedAt`.

**R5.** `fetchOrCreateUserVerse` uses the same lookup key it uses now. A live match keeps today's result. A match whose `deletedAt` is set clears `deletedAt` and returns that same row. The reviews, the scores, and the set memberships on that row are unchanged. It does not insert a second row for that key.

**R6.** `recordAttempt` does not insert a new `UserVerse` when the only match is removed. With no planned attempt still open on that row, it returns an error and writes nothing. With a planned attempt still open, it finishes that attempt and leaves `deletedAt` set.

**R7.** `addVerseToSet` does not insert a second `VerseSetVerse` when that set already has the verse. Adding a reference whose verse was removed clears `deletedAt`, and the stored membership shows the verse in the set again. Adding a verse that is already visible in the set returns `Already in this set`.

## Out of scope

A trash list, an undo toast, and a hard delete are out of scope. Removing a verse from a set stays a membership delete. Editing the verse text on restore is out of scope.

## Decided

The remove is a timestamp, not a destroyed row, so the reviews survive and adding the same reference returns the same verse. Set memberships stay stored so the restored verse reappears in the sets it belonged to. The confirm dialog matches **Remove from set**, with copy that says the reviews come back. An in-progress sitting can still finish a verse that was removed after the sitting was planned, and that finish does not put the verse back on **All verses**.
