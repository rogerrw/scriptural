<!-- BEGIN:nextjs-agent-rules -->

## This is NOT the Next.js you know

This version has breaking changes — APIs, conventions, and file structure may all differ from your training data. Read the relevant guide in `node_modules/next/dist/docs/` (resolved from this file's directory; in monorepos the `next` package may not be visible from the repo root) before writing any code. Heed deprecation notices.

This block is written and re-added by `next dev` — verify at `node_modules/next/dist/server/lib/generate-agent-files.js`. Removing it from a diff only re-creates the uncommitted change; committing it with your work keeps the tree clean.

<!-- END:nextjs-agent-rules -->

## Branches

Name a branch `<type>-<title>`, with the title in lowercase words joined by hyphens. Use a hyphen after the type, not a slash.

- `feat-<title>` adds or changes behavior, such as `feat-bible-verses-postgres`.
- `fix-<title>` corrects a bug.
- `chore-<title>` covers documentation and tests. It holds non-functional changes only.

## Worktrees

If the developer requests that work be done in a worktree, create the worktree in a sibling directory called `scriptural-worktrees/<branchname>`

## Decisions

Shipped constraints live here. Open specs stay in `docs/prd/`.

### Deploys and migrations

GitHub Actions makes every deploy. `vercel.json` turns off Vercel's git deploys. The Vercel build never migrates.

A pull request from this repository gets a preview through `.github/workflows/preview.yml`. The first push creates Neon branch `preview/pr-<number>` from the production branch. Each later push resets that branch to production. The workflow then runs `prisma migrate deploy` on the branch and deploys a Vercel preview. That deployment's database variables point at the branch. A fork pull request gets no preview. Closing the pull request deletes the branch through `preview-cleanup.yml`.

Production goes through `.github/workflows/production.yml` after CI passes on a push to `main`. The job waits for approval on the GitHub `Production` environment. It migrates production Neon, then builds and deploys Vercel production from the commit CI tested. A failed migration deploys nothing. A run can be retried from the Actions tab.

The `Production` environment holds secret `DATABASE_URL_UNPOOLED`, Neon's direct production connection. The `Preview` environment holds secret `NEON_API_KEY` and variable `NEON_PROJECT_ID`. Optional variables `NEON_PRODUCTION_BRANCH`, `NEON_DATABASE`, and `NEON_ROLE` default to `main`, `neondb`, and `neondb_owner`. The repository holds secret `VERCEL_TOKEN` and variables `VERCEL_ORG_ID` and `VERCEL_PROJECT_ID`.

Production migrates before it deploys, so new code never meets an older schema. The old deploy still serves while a migration runs. Prefer adding columns and tables first and dropping them in a later release.

The Bible seed, `npm run seed`, is not part of a deploy. It reads `HOLYBOOKS_PATHNAME`, which exists only on a local machine. Run it by hand against `POSTGRES_URL_NON_POOLING`.

### Review sessions

`generateReviewSession` in `lib/dueVerses.ts` plans exactly `User.reviewLimit` attempts before typing. Unseen verses come first. An unseen verse has `lastReviewedAt` set to null. The remaining verses sort by ascending `highestScore`, then by ascending `nextReviewAt`. A null `nextReviewAt` sorts before any timestamp. Due verses fill the plan before verses that are not due.

One `UserVerse` is one user, book, chapter, verse, and translation. ESV and KJV of one reference are two rows.

Header **Daily Review** writes those attempts as `UserVerseReview` rows with `reviewedAt` null. When an open planned session still has an unreviewed row for that verse, `recordAttempt` updates that row, whichever review the verse was typed in. A row typed outside its plan stores that session in `typedSessionId`. The stored difficulty is the one on screen, which is 0 outside Daily Review. The passage text comes from Postgres, and an attempt with other text is refused. `lib/storeAttempt.ts` holds that write. A repeated `attemptId` returns the stored summary and writes nothing. `highestScore` moves only upward. `recordAttempt` uses `Math.max`.

`nextReviewAt` in `lib/nextReviewAt.ts` delays the next review by 0, 1, 2, 4, 7, or 14 days from the grade just stored. A delay of one day or more falls at local midnight in the account timezone.

Reload resumes the open `ReviewSession`, the row whose `endedAt` is null, from planned rows with no `reviewedAt`. A `summary` query equal to the review row just finished reopens that verse's summary. The typed passage is rebuilt from the stored keystrokes. Leaving the summary removes the query. A new session starts only after the latest session has ended.

**Review** on a verse set opens that set's verses even when none are due, capped at `reviewLimit`. **Review** on All verses opens every verse for that user. **Continue** on the end screen opens every verse for that user, soonest `nextReviewAt` first, including verses that are not due. A null `nextReviewAt` sorts before any timestamp. Continue does not resume an open session. It ends any open unplanned session, then starts a new one. The open Daily Review plan stays open. The card keyboard uses `selectCardReviewSession`. That walk starts at the chosen verse, follows list order, ignores the due filter, and stops at `reviewLimit`.

**Redo** is a practice pass. `gradePractice` grades it and writes nothing. A planned session ends only when every planned row is typed.

The Stats pane count of completed review sessions counts rows with `endedAt` set. The end screen speed is the speed of that session.

### Verse ownership

Verse and verse set reads and writes take the user id from `auth()`, never from an argument. Another person's set and a missing set both return "Verse set not found". `addVerseToSet` checks the set's owner before it saves the verse, and a repeated add returns "Already in this set". `insertVerseSetVerse` in `lib/verseSets.ts` locks the set row, because `VerseSetVerse` has no unique key. `fetchVerse` and `/api/fetch_verse` return "Unauthorized" without a session.

### Gamification

[Experience](docs/prd/experience.md) has the rates and the ladder. `storeAttempt` writes the grade, one `XpEvent`, and `User.experience` in one transaction. Every scored review has an event, even one that pays 0, because `scripts/backfill-gamification.ts` treats a review without one as not yet credited. Run that script by hand once, after the migration reaches a database.

`UserVerseReview.recall` is the difficulty proven from memory. It is null for a revealed or first letter attempt, and for an old review whose difficulty is unknown. Ranks read `recall`, not `difficulty`.

Ranks, streaks, and freezes are computed from history and are not stored. Achievements are stored in `UserAchievement` and are never removed. `finishSession` writes the ones the history now supports, and the Stats pane does too, so a sitting that never ends still catches up. Achievement ids are also values of `User.title`, so an id cannot be renamed.

`lib/unlocks.ts` is the only list of levels. `updateCosmetic`, `updateTitle`, `updateFirstCharacter`, and `updateAppearance` check it on the server. Cosmetics and the title are in **Appearance** under **Rewards**.

### Profile

`publicProfile` in `lib/profile.ts` reads `User.name` as the username and the month and year of `created_at` as member since. The month uses the account timezone from `accountTimeZone`. The profile header on `/account` reads those two columns and writes neither. It shows `User.image` when that value is an `http` or `https` URL or the saved profile image path, and otherwise the first letter of the username. The level bar reads `User.experience` through `experienceLevel` in `lib/experience.ts`. The chosen title and frame show there too.

**Edit** under that mark opens a file picker. A chosen image opens a crop, and the circle can be dragged over the picture. Saving writes a 192 pixel JPEG to `User.imageData` and sets `User.image` to `/api/profile-image?v=` plus the save time. A failed save shows an error toast. A successful save shows none.

Opening `/account` without a tab restores the last tab. Stats returns to `/account?tab=stats`. Friends returns to `/account?tab=friends`. Settings returns to `/account?tab=settings&section=` plus the last pane, Account, Review, Appearance, or Notifications. Choosing a tab writes the `account-tab` cookie. Choosing a pane also writes the `settings-section` cookie.

The Account pane shows `User.email` in a read-only field and writes neither that column nor password, `emailVerified`, `role`, `image`, or `experience`. Timezone is in that pane and saves when the select changes. The review limit is a number from 1 to 25 and saves when the field blurs. From `md` up that field is only wide enough for the number, and the help text says the maximum is 25. A failed settings save shows an error toast. A successful save shows none. Practice counts, the streak, ranks, achievements, and the year heatmap are on the Stats pane. From `md` up that pane is centered and matches the settings width. Below `md` the year heatmap scrolls inside the pane, and the pane stays within the screen. `/` shows the level, the streak, a Daily Review button, and ranks. Below `md` that route is the Home tab.

### Friends

`/users/[id]` shows another person's profile to anyone signed in. Your own id redirects to `/account`. An unknown or unverified user is a 404. `loadMemberProfile` in `lib/publicProfile.ts` builds the result field by field: username, member since, picture, experience, chosen title, profile frame, friend count, practice counts, seven-day streak, and year heatmap. Email, settings, timezone, verse names, scores, and the rest of the achievement list never leave it. Dates use the profile owner's timezone. `loadReviewYear` serves only the session user.

`User.image` for an upload is a path that serves the session user's own picture. `memberImageUrl` turns it into `/api/profile-image/[userId]` wherever another person sees it.

`lib/friendship.ts` owns every write to `Friendship`. One pair of people is one row, held by the unique `pairKey`. Adding someone who has asked you accepts their request. Only the recipient can accept or ignore, and only the sender can cancel. Removing a friend is not available.

An ignore is never shown to the sender, who still sees **Request sent**. Canceling a pending request deletes the row. Canceling an ignored one sets `canceledAt` and keeps the ignore, so sending again does not notify the recipient. Sent requests sort by `createdAt`, because an ignore moves `updatedAt`.

The header bell has no table of its own. A notification is a pending request to the session user, from `GET /api/notifications`. The dot stays until every request is answered. The list reloads on a page change, on window focus, when the popover opens, and after a friend action on the page. Username search needs 2 characters, returns at most 10 verified users, and does not match email.

### Sign-in

Password signup goes through `applyVerification` in `lib/applyVerification.ts`. A rejected send deletes the new user. An email that already has an account gets "Email already in use" and no message. A valid confirmation link sets `emailVerified` and does not sign the person in. The default from address is `Scriptural <noreply@scriptural.app>`. Production sends through Resend with `RESEND_API_KEY`. Variable `MAIL_FROM` replaces the sender. Until `scriptural.app` is verified in Resend, Vercel sets it to `Scriptural <onboarding@resend.dev>`, which delivers only to the Resend account owner.

`DEFAULT_LOGIN_REDIRECT` in `routes.ts` is `/`.

Apple accounts match on provider `apple` and `providerAccountId` in `decideAppleSignIn`. The email check is case-insensitive. An email that already belongs to a user is refused and is not linked. That refusal covers a verified password user and an unverified one. A returning Apple account signs in when Apple sends no email. A later sign-in does not change the stored name or email. A new Apple sign-in with no email is refused. The button renders only when `AUTH_APPLE_ID` and `AUTH_APPLE_SECRET` are both set. A missing name uses "Scriptural reader". `pickUsername` appends the lowest free number, starting at 2.

### Appearance

Account settings are columns on `User`. `viewMode` defaults to `dark`. `lightTheme` defaults to `sumi-e`. `darkTheme` defaults to `dark`. The light id `paper` was renamed to `sumi-e`.

`lib/theme.ts` lists the ids. `gethsemane` is a dark theme that opens at level 3, and `galilee` is a light theme that opens at level 20. Both ids sit on the `html` element as `data-light-theme` and `data-dark-theme`, so a view mode change needs no other attribute. A null or unknown stored value resolves to that column's default. `updateAppearance` in `actions/theme.ts` is the only writer. It refuses a value outside the list.

`app/layout.tsx` reads the three fields from the session. The `jwt` callback in `auth.ts` copies them from the user row. Signed-in people switch `viewMode` from the footer at `md` and up, from the labeled row at the top of the header menu below `md`, and from the Light and Dark toggle group in **Appearance**. That menu has no account link. The profile button opens `/account`. Below `md` the menu pins a divider, **About**, **Support**, **Terms**, **Privacy**, and **Logout** to the bottom of the drawer. **Appearance** edits `lightTheme` and `darkTheme`. The control sets the `dark` class and `data-mode` before `updateAppearance` responds. **Appearance** updates its selected id before that call responds. Both write the saved value onto the session. A rejected save restores the previous value. With no session the control is absent, and the page stays dark.
