# Profile

This document is a reference for the **Profile** section of **Account settings**. It makes **Profile** available. [Daily review](daily-review.md) R19, the scenario "The other account sections stay unavailable," [Honest doors](honest-doors.md), and [Verification mail](verification-mail.md) still say **Profile** is unavailable. Those sentences stop applying to **Profile** when this document lands. They still apply to **Email**, **Password**, **Notifications**, and **Appearance**. [Sign in with Apple](sign-in-with-apple.md) still does not change the stored username from Apple data after the first sign-in.

## Current behavior

**Account settings** opens `/account`. `app/(protected)/account/page.tsx` loads `reviewLimit` and `timezone` for the signed-in user. It passes those two fields to `AccountSections`.

`AccountSections` lists **Review**, **Profile**, **Email**, **Password**, **Notifications**, and **Appearance**. **Review** edits `reviewLimit` and `timezone`. **Profile** shows the section name and the sentence "This setting is not available yet." **Email**, **Password**, **Notifications**, and **Appearance** show that same sentence.

`User.name` is the username. The register form labels it **Username**. The column is unique. Apple sign-in sets it once. A later Apple sign-in does not change it. The header does not show the username.

`User.image` is optional. No page reads it. Apple sign-in stores null. `User.created_at` is the time the row was created. `experience` stays at its default of 0. No page reads `experience`. [Daily review](daily-review.md) leaves community and experience points out of scope.

The home page shows practiced verses and completed review sessions for the signed-in person. No route shows one account to another person.

## Requirements

**R1.** **Profile** no longer shows "This setting is not available yet."

**R2.** The section title **Profile** stays above the panel. **Review** keeps its title the same way.

**R3.** The panel shows the sentence "This is how your account appears to other people."

**R4.** The panel shows the label **Username** and the stored `name`. **Profile** shows that string as stored. Spaces stay. An empty stored name stays empty.

**R5.** The panel shows the label **Member since** and the month and year of `created_at`. The month is the full English name from the `en-US` calendar. The year is four digits. The calendar uses the account timezone from `accountTimeZone`. A null or unrecognized timezone uses UTC. The value reads like December 2026.

**R6.** **Profile** has no input, no button, and no other control.

**R7.** The panel does not show an email, a picture, experience, practiced verses, completed review sessions, verse sets, a connection, or a count of people.

**R8.** **Email**, **Password**, **Notifications**, and **Appearance** still show "This setting is not available yet." **Review** still edits the review limit and the timezone.

## Out of scope

A route that shows this account to another person is out of scope. Connections, a follow control, and a list of people are out of scope. Editing the username is out of scope. [Sign in with Apple](sign-in-with-apple.md) says changing the stored email or username from Apple data after the first sign-in is out of scope. This document does not allow a rename either. Changing the email, the password, or the picture is out of scope. Showing `User.image` is out of scope. Experience points stay out of scope. The home counts stay on the home page.

## Decided

**Profile** is the public face of the signed-in account, read inside **Account settings**. The public profile is a projection of `User` with two fields. **Username** is `name`. **Member since** is `created_at`, shown as a month and a year. The panel does not edit either field. No new column is added. No second settings model is added.

Email, password, `emailVerified`, `role`, `timezone`, `reviewLimit`, and `updated_at` stay off the panel. Email and password belong to their own sections. Timezone and the review limit belong to **Review**. `image` stays off because no page shows it and Apple stores null. `experience` stays off because the column is unused and community points are already out of scope. Practice counts stay on the home page. They are the owner's record, and no other person can see them yet.

The sentence under the title says what the panel is. It does not say that anyone is connected.
