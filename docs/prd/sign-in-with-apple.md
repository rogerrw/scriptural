# Sign in with Apple

This document is a reference for signing in and creating an account with an Apple ID. The Gherkin stories are in [sign-in-with-apple.feature](sign-in-with-apple.feature). [Verification mail](verification-mail.md) is the prerequisite and has landed. This document adds a third door next to the password form and Google. It is for a person who already uses an Apple ID and does not want another password. Apple can also hide that person's real email from the app.

## Current behavior

`/auth/signin` shows "Log in to your account", the password form, the link "Don't have an account yet?", and the button "Log in with Google". `/auth/register` shows "Create a new account", the register form, the link "Already have an account?", and that same Google button. Both paths are in `authRoutes`, so `proxy.ts` sends a signed-in person to `/`.

`auth.config.ts` lists Google and Credentials. Google reads `GOOGLE_CLIENT_ID` and `GOOGLE_CLIENT_SECRET`. A Google sign-in opens `/`, the value of `DEFAULT_LOGIN_REDIRECT`. The `linkAccount` event in `auth.ts` sets `emailVerified` when a provider account is first linked. The Google path sends no confirmation message.

When a Google sign-in brings an email that already belongs to a user with no Google account, Auth.js refuses it and opens `/auth/signin` with `error=OAuthAccountNotLinked`. No account is linked. `/auth/signin` ignores the `error` parameter and shows the form again. `/auth/error` always shows "An error occurred" and the link "Return to login page". It does not read the `error` parameter.

`User.email` and `User.name` are both required and unique. The register form labels `name` as "Username". A user with no password who submits the sign-in form gets "Invalid credentials". Any existing email on the register form gets "Email already in use".

## Requirements

**R1.** Apple sign-in is configured when both `AUTH_APPLE_ID` and `AUTH_APPLE_SECRET` are set and not empty. `AUTH_APPLE_ID` is the Apple Services ID. `AUTH_APPLE_SECRET` is the Apple client secret. `.env.example` lists both names with empty values.

**R2.** When Apple sign-in is configured, `/auth/signin` and `/auth/register` each show a button labeled "Sign in with Apple" with the Apple logo. It sits directly below "Log in with Google" in the same card. The password forms, the links, and the Google button stay as they are.

**R3.** When Apple sign-in is not configured, neither page shows the Apple button. Both pages render, and the password form and Google sign-in work. The app starts without either variable. A direct request to `/api/auth/signin/apple` or `/api/auth/callback/apple` signs no one in and creates no user. Its response is a redirect to `/auth/signin` or `/auth/error`, not a server error.

**R4.** Choosing the button sends the person to Apple. The request asks Apple for the person's name and email. A successful Apple sign-in opens `/`. The callback uses `DEFAULT_LOGIN_REDIRECT`. The session is the same JWT session Google uses.

**R5.** The app finds the account for an Apple sign-in by Apple's stable user identifier, the `sub` claim. The `Account` row has provider `apple` and `providerAccountId` set to that identifier. The app never finds an Apple account by email.

**R6.** A first Apple sign-in creates one user and one `Account` row with provider `apple`, when no `Account` row has that identifier and no user has the Apple email. The user's email is the email Apple sent, in lowercase. The user's role is `USER`. The user has no password.

**R7.** The new user's `emailVerified` is set to the time of that sign-in. The app sends no confirmation message and writes no verification token. Apple asserts that the email it sends is verified.

**R8.** Apple sends the person's name only on the first authorization for this app. When Apple sends a first name or a last name, the base username is the two joined by one space and trimmed. When Apple sends neither, the base username is "Scriptural reader". When no user has the base username, the new user takes it. When the base username is taken, the new user takes the base followed by a space and the lowest integer from 2 upward that no user has. A taken username never blocks an Apple sign-in.

**R9.** A returning Apple sign-in, where an `Account` row already has that identifier, signs in that row's user. It creates no user and no `Account` row. It does not change the user's name, email, or `emailVerified`, even when Apple sends a name again or sends a different email. It sends no confirmation message.

**R10.** An Apple "Hide My Email" address, such as one ending in `@privaterelay.appleid.com`, is the user's email like any other address. The app does not ask for the real address. The app does not show any notice about the relay. A relay address and a real address are different emails for R6 and R11.

**R11.** When the Apple email belongs to an existing user and no `Account` row has that Apple identifier, the app refuses the sign-in. This holds whether that user has a password, a Google account, or both, and whether or not that user's email is verified. The comparison ignores letter case. The app does not sign anyone in, does not link an account, does not create a user, and does not change the existing user. It opens `/auth/error`.

**R12.** For the refusal in R11, `/auth/error` shows "An error occurred", the text "This email already has an account. Log in the way you did before.", and the link "Return to login page". The page shows that text for every `OAuthAccountNotLinked` refusal, so a Google refusal shows it too. Every other error keeps the page as it is today.

**R13.** When the person cancels at Apple, or Apple returns an error, the app opens `/auth/error` with "An error occurred" and the link "Return to login page". It signs no one in. It creates no user and no `Account` row. When Apple sends no email, the app treats the result the same way.

**R14.** An Apple user with no password who submits the sign-in form with the Apple email gets "Invalid credentials". The register form with that email returns "Email already in use". Both are today's behavior. Neither sends mail.

**R15.** Password sign-in, register, verification mail, and Google sign-in are unchanged except for the error text in R12. Verification mail R18 and honest doors R3 and R4 stay.

## Out of scope

Linking an Apple ID to an existing account is out of scope. That includes a link from **Account settings** and a link offered on the refusal in R11. Unlinking or disconnecting Apple is out of scope. Adding a password to an Apple account is out of scope. Changing the stored email or username from Apple data after the first sign-in is out of scope. Native iOS or macOS sign-in and the Apple JS popup flow are out of scope. Apple's server-to-server notifications for revoked consent, deleted Apple IDs, and relay email changes are out of scope. Sending mail to Apple relay addresses is out of scope, because the app sends no mail to an Apple user. Account deletion, password reset, and two-factor authentication stay out of scope.

## Decided

The button reads "Sign in with Apple" on both pages, because Apple's guidelines name that title and the feature has the same name. The Google button keeps its label. The button is hidden when either variable is missing, so local development and preview deploys work without Apple credentials. Apple does not accept `localhost` as a return URL, so local development leaves Apple unconfigured.

Apple accounts are found by Apple's identifier and never by email. An email that already has an account is refused and never linked. Linking on email would let anyone who registered a victim's address with a password, even unverified, own the account the victim later opens with Apple. Refusal can lock out a person whose address was squatted. Password reset and linking are out of scope, so that person has no fix in the app yet.

An Apple user starts verified, and no confirmation message is sent. A missing or taken name never blocks sign-in. The fallback base is "Scriptural reader", and a taken name gets the lowest free number. Apple sends the name once. When the first sign-in is refused, the name is lost, and a later sign-in uses the fallback. A returning sign-in changes nothing on the user. A returning Apple user is signed in even when Apple sends no email; the no-email refusal in R13 applies only to an identifier with no `Account` row. A relay address is stored as is. A cancel and an Apple error both use the existing error page. `/auth/signin` forwards any `error` parameter to `/auth/error`, because Auth.js sends collisions and Apple errors to the sign-in page. The email-collision text is shared with Google because the error page gets the same error code from both, so a Google collision now ends on `/auth/error` with that text.
