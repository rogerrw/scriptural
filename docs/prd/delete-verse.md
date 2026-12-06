# Delete verse

This document is a reference for removing a verse from the signed-in person's verses. Open questions are not requirements. Removing a verse from a set stays the behavior in `actions/deleteVerseFromSet.ts`. This document does not change that action.

## Current behavior

**All verses** lists every `UserVerse` for the signed-in person through `actions/fetchUserVerses.ts`. A card has a keyboard button and no remove button.

**Remove from set** deletes the `VerseSetVerse` row after a confirm dialog. The `UserVerse` and its `UserVerseReview` rows stay. The verse remains on **All verses**.

`saveVerses` and `fetchOrCreateUserVerse` look up `userId`, `book`, `chapter`, `startingVerse`, and `translation`. `saveVerses` returns `Already saved this verse` when that row exists. `fetchOrCreateUserVerse` returns the row. `recordAttempt` uses that key plus `endingVerse: null`. None of the three knows a deleted state, because `UserVerse` has no deleted timestamp.

`actions/loadReviewSession.ts` selects verses for a new review session from `UserVerse` rows with no deleted filter.

## Requirements

**R1.** `UserVerse` stores `deletedAt`, a nullable timestamp. Null means the verse is in the person's verses. A non-null value means it is removed. Existing rows migrate with null.

**R2.** **All verses** shows a remove button on each card, in the actions beside the keyboard button. The accessible name is `Remove verse`. The icon is the trash icon already used for **Remove from set**. The button opens a confirm dialog. The title is `Remove verse`. The description is `This removes the verse from your verses. Your reviews stay, and adding the verse again brings them back.` **Cancel** closes the dialog. **Remove** confirms.

**R3.** Confirm sets `deletedAt` to the current time on that `UserVerse` when the row belongs to the signed-in person. It does not delete `UserVerseReview` rows. It does not delete `VerseSetVerse` rows. A missing row or another person's row returns an error and leaves the dialog open. **Cancel** writes nothing.

**R4.** **All verses**, verse set lists, the practiced-verses count, and new review session selection omit rows whose `deletedAt` is set. A set membership to a removed verse stays stored and stays hidden. An open review session keeps the attempts it already planned. Finishing one of those attempts does not clear `deletedAt`.

**R5.** `saveVerses` and `fetchOrCreateUserVerse` use the same lookup key they use now. A live match keeps today's result. A match whose `deletedAt` is set clears `deletedAt` and returns that same row. `saveVerses` then returns `Verse saved.` The reviews, the scores, and the set memberships on that row are unchanged. Neither path inserts a second row for that key.

**R6.** `recordAttempt` does not insert a new `UserVerse` when the only match is removed. With no planned attempt still open on that row, it returns an error and writes nothing. With a planned attempt still open, it finishes that attempt and leaves `deletedAt` set.

## Out of scope

A trash list, an undo toast, and a hard delete are out of scope. Removing a verse from a set stays a membership delete. Editing the verse text on restore is out of scope.

## Decided

The remove is a timestamp, not a destroyed row, so the reviews survive and adding the same reference returns the same verse. Set memberships stay stored so the restored verse reappears in the sets it belonged to. The confirm dialog matches **Remove from set**, with copy that says the reviews come back. An in-progress sitting can still finish a verse that was removed after the sitting was planned, and that finish does not put the verse back on **All verses**.
