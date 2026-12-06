# Account credentials

This document is a reference for showing the signed-in person their email and the state of their password. Open questions are not requirements. [Profile](profile.md) R7 says the account panel does not show an email. That clause stops applying when this document lands. R7 still hides a picture, experience, practiced verses, completed review sessions, verse sets, a connection, and a count of people. [Profile](profile.md) also says email and password belong to their own sections and stay unavailable. The current settings screens have no **Email** section and no **Password** section. This document does not add those sections.

## Current behavior

`/account` shows the username, **Member since**, and the timezone. The query selects `name`, `created_at`, `timezone`, and `reviewLimit`. It does not select `email` or `password`.

`User.email` is the stored address. `User.password` is a bcrypt hash, or null when the account has no password. Apple sign-in can leave `password` null. The hash is what `bcrypt.compare` checks at sign-in. The plaintext password is not stored.

## Requirements

**R1.** The account page shows **Email** under **Member since**. The value is the stored `email`, including spaces if any are stored. The value is text. It is not an input.

**R2.** The account page shows **Password** under **Email**. When `password` is non-null, the line reads `Password is set.` When `password` is null, the line reads `No password is set.`

**R3.** The page load that reads the account does not select the password string. It selects a boolean for whether the column is non-null. The client component receives that boolean and the email. It never receives the hash.

**R4.** The block has no input, no reveal control, no copy control, and no button for these two lines. The timezone control stays as it is.

## Out of scope

Changing the email, changing the password, setting a password on an Apple-only account, and showing a masked placeholder are out of scope. A separate **Email** section and a separate **Password** section are out of scope.

## Decided

The email is shown as stored, the same way the username is shown. The password is not shown. Only the hash is stored, and the hash is not the password. The line reports whether a password exists. The client does not receive the hash, so a later change to the component cannot render it by accident.
