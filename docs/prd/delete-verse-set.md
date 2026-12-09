# Delete verse set

This document is a reference for deleting one verse set. Open questions are not requirements. Removing one verse from a set stays [Delete verse](delete-verse.md) and `actions/deleteVerseFromSet.ts`.

## Current behavior

A verse set page shows **Review** and **Add Verses**. It has no control that deletes the set. `VerseSet` and `VerseSetVerse` rows stay until something deletes them. Deleting a membership does not delete the `UserVerse`.

## Requirements

**R1.** `deleteVerseSet` takes a verse set id. The signed-in person must own that set. One transaction deletes that set's `VerseSetVerse` rows, then the `VerseSet`. `UserVerse` rows and `UserVerseReview` rows stay. A missing set or another person's set returns an error and writes nothing.

**R2.** The verse set page places an icon button to the right of **Add Verses**. The icon is a vertical ellipsis. The accessible name is `Verse set actions`. The menu item is `Delete set`. Choosing it opens a confirm dialog and does not send the delete. The title is `Delete verse set`. The description says the set is deleted and the verses and reviews stay in **All verses**. **Cancel** writes nothing. **Delete** runs the action. Success returns to `/verse_sets`. An error stays in the dialog. **All verses** has no set menu.

## Out of scope

A soft delete of the set, an undo, and deleting the person's verses along with the set are out of scope.

## Decided

The set and its memberships are destroyed. The verses are not, so the reviews and **All verses** stay. The menu asks before it writes, matching the other remove dialogs.
