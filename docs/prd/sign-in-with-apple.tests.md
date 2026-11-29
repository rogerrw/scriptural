# Sign in with Apple — test notes

Companion to [sign-in-with-apple.scope.md](sign-in-with-apple.scope.md). Tests were written before the code. This file lists the contract decisions the tests pin where the scope left room, and maps each `.feature` scenario to a test.

## Running

```
pnpm test      # unit; DB and flow tests self-skip without TEST_POSTGRES_URL
pnpm test:db   # migrates scriptural_test (created if missing), then runs every lib/*.test.ts serially
```

Test files load `./appleSignIn.ts` and `./authErrors.ts` with a dynamic `import()` inside each test, the same way `lib/verificationMail.test.ts` loads its module. Until the modules exist, every new test fails individually with `ERR_MODULE_NOT_FOUND`.

## Contract decisions

1. **`appleProvider` settings location.** The raw Auth.js Apple provider keeps caller settings under `provider.options` (`options.clientId`, `options.clientSecret`, `options.profile`) until core merges them. The unit test reads `provider.options?.[key] ?? provider[key]`, so build the provider with `Apple({ clientId, clientSecret, profile })` as the scope says. `authorization.params.scope` and `authorization.params.response_mode` are read from the provider itself.
2. **`appleProvider(env, db).options.profile` must be `appleProfile(db)`.** The unit test calls it with a stub `db` whose `user.findMany` returns `[{ name: 'Ada Lovelace' }]` and expects the name `Ada Lovelace 2`. The Auth.js default profile fails that test.
3. **`isAppleConfigured`** also returns `false` when a key is absent from the object (not just empty), and accepts a `NodeJS.ProcessEnv`.
4. **`appleBaseUsername` on malformed input** never throws:
   - `undefined`, `null`, a string, a number, `{}`, `{ name: null }`, `{ name: {} }`, and `{ name: 'Ada Lovelace' }` (name not an object) all give `Scriptural reader`.
   - A name part that is not a string is treated as empty: `{ name: { firstName: 42, lastName: 'Lovelace' } }` gives `Lovelace`.
   - Parts are trimmed. Inner whitespace is not normalized and is not tested.
5. **`pickUsername`** accepts any `Iterable<string>`: an array, a `Set`, or a generator. Matching is exact and case-sensitive.
6. **`decideAppleSignIn`** returns the literal `true` or `false`, not truthy values. An empty-string email counts as "no email" (`false`).
7. **`appleProfile`** returns exactly the four keys `id`, `name`, `email`, `image`, with `email: null` when Apple sends none. Tests use lowercase emails, so whether `appleProfile` lowercases is not pinned; Auth.js lowercases afterwards either way.
8. **`appleSignInGate` writes nothing.** The DB test compares row counts of `users`, `accounts`, and `verification_requests` before and after. A Google `Account` whose `providerAccountId` equals the Apple `sub` is **not** treated as an existing Apple account: the gate must filter on `provider: 'apple'`.
9. **`uniqueUsername`** is checked against real rows, including a prefix that is not a collision (`Ada Lovelace Fan` does not block `Ada Lovelace`) and case (`ada lovelace` does not block `Ada Lovelace`).
10. **`authErrorText` with an array** uses the first element, like `signInErrorRedirect`. So `['OAuthAccountNotLinked']` gives the text, and `['Configuration', 'OAuthAccountNotLinked']` gives `null`. Matching is exact: `oauthaccountnotlinked` gives `null`.
11. **`signInErrorRedirect`** returns `null` for `undefined`, `''`, `[]`, and `['']`. It always returns a path on `/auth/error`, with the value passed through `encodeURIComponent` (`'a b&c=d'` gives `/auth/error?error=a%20b%26c%3Dd`). A URL value stays a query value, so it is never an open redirect.

## How the flow test models the browser

`lib/appleSignInFlow.db.test.ts` drives the real `Auth()` from `@auth/core` with `PrismaAdapter` on `scriptural_test` and `scripts/fake-apple.mjs` standing in for Apple. Base URL: `https://scriptural.test/api/auth`.

- Its config mirrors `auth.ts`: same pages, JWT sessions, the `linkAccount` event, and an Apple branch of `signIn` that is a one-line delegation to `appleSignInGate`. Keep `auth.ts` the same shape, so the test covers the shipped logic.
- **Cross-site cookies are simulated.** The scope allowed sending every cookie back. Instead, the Apple callback POST carries only cookies set with `SameSite=None; Secure`, as a real browser does on Apple's cross-site POST. So the `Lax` callback-url cookie is dropped, and landing on `/` depends on core's fallback to the site origin. That works because `DEFAULT_LOGIN_REDIRECT` is `/` (see scope S9).
- "Signed in as X" decodes the `__Secure-authjs.session-token` cookie from the callback response and compares `sub` with the user id. "Not signed in" means no session cookie on that response.
- Locations are compared as path plus query after checking the origin is `https://scriptural.test`.
- Returning-user and refusal seeds are inserted directly (`User` plus `Account { provider: 'apple', type: 'oidc' }`), not by running a first sign-in.
- Core passes the **stored** user (by `sub`) to `signIn` for a returning Apple user. The flow test "a returning Apple user with no email still signs in" therefore does not exercise the no-email branch. The unit and gate tests pin S6.

## `scripts/fake-apple.mjs`

- `installFakeApple({ clientId })` returns `uninstall()`. It answers discovery (no `userinfo_endpoint`), `/auth/keys`, and `POST /auth/token`.
- The token endpoint returns `{ error: 'invalid_client' }` (400) when `client_id` is not the configured one or `client_secret` is empty.
- Any other path on `appleid.apple.com` returns 404, and other hosts pass through.
- `fakeAppleCode({ sub, email, nonce })` produces the code. Pass `email: null` (or omit it) for an id_token without `email`.
- `FAKE_APPLE=1` with `--import` auto-installs it, using `AUTH_APPLE_ID`. Without `AUTH_APPLE_ID`, it throws.

## Scenario to test mapping

Test file names are abbreviated as follows:

- **unit**: `lib/appleSignIn.test.ts`
- **errors**: `lib/authErrors.test.ts`
- **gate**: `lib/appleSignIn.db.test.ts`
- **flow**: `lib/appleSignInFlow.db.test.ts`

"Manual" means the scope's section 7.4.

| Scenario | Tests |
| --- | --- |
| Button appears on both pages when configured | unit: "Apple is configured when both variables are set". Placement: manual. |
| Button hidden when a variable is missing (4 rows) | unit: "…not configured when a variable is empty or missing", "whitespace-only…", "no Apple provider is registered…". Rendering: manual. |
| Password sign-in works when Apple not configured | Existing `verificationMail.test.ts` sign-in cases. Manual. |
| Direct Apple request does nothing when unconfigured | flow: "a direct Apple request does nothing when Apple is not configured" (`POST /signin/apple` and `/callback/apple` redirect to `/auth/signin` or `/auth/error`, with no session and no rows). |
| First sign-in creates a verified account, opens `/` | flow: "a first sign-in creates a verified account…" (name, `emailVerified`, no password, role `USER`, one apple account, zero `verification_requests`). |
| Register page starts the same sign-in | Same `signIn('apple')` call and the same callback as the first sign-in. Manual. |
| Email stored in lowercase | flow: "the Apple email is stored in lowercase". |
| Base username outline | unit: "the base username follows the name Apple sends". flow: the three `name "…" "…" gives the username…` cases (Ada Lovelace is in the first sign-in test). |
| No name at all | unit: "no name at all gives the fallback username". flow: "no name at all gives…". |
| Taken username gets the lowest free number | unit: `pickUsername` tests. gate: `uniqueUsername` tests. flow: "a taken username gets the lowest free number". |
| Taken fallback gets a number | unit, gate, and flow: "a taken fallback username gets a number too". |
| Returning sign-in opens the existing account | flow: "a returning sign-in opens the existing account and changes nothing" (whole user row plus accounts deep-equal). |
| Name sent again does not change the username | flow: "a name sent again…". |
| Different email does not change the stored email | unit: `decideAppleSignIn` returning cases. flow: "a different email from Apple…". |
| Found by subject, not by email | gate: "finds a returning Apple user by subject". flow: "the account is found by subject, not by email". |
| Relay address creates an account | flow: "a relay address creates a verified account with no extra step". |
| Relay does not match the real address | unit: "a free relay address signs in…". gate: relay. flow: "a relay address does not match…". |
| Existing account left alone (3 kinds) | gate: 3 "the gate refuses…" cases. flow: 3 "an existing … is refused and left alone" cases (redirect to `/auth/error?error=OAuthAccountNotLinked`, no session, row and accounts deep-equal, zero apple accounts). Page text: errors plus manual. |
| Refusal ignores letter case | gate: both case directions. flow: "…in the Apple email" and "…in the stored email" (scope S3). |
| Password still works after a refusal | flow: "the password still works after a refusal" (hash still matches, `emailVerified` kept, no account). Manual login. |
| Google refusal shows the account text | errors: "the sign-in page forwards an account collision…" and "an account collision shows the account-exists text". Manual. |
| Other errors keep the generic page | errors: "other errors keep the generic page". Manual. |
| Cancel or Apple error (3 codes) | flow: three `Apple error "…"` cases end on `/auth/signin?error=OAuthCallbackError` with nothing written. errors: "forwards an Apple cancel or error" covers the hop to `/auth/error`. |
| Apple sends no email | unit: "a new Apple user with no email is refused with false". gate: "refuses a new Apple user with no email". flow: "Apple sending no email for a new subject…" (`/auth/error?error=AccessDenied`). |
| Return to login page shows the Apple button | Manual. |
| Sign-in form refuses an Apple user | unit: "the sign-in form refuses an Apple user…" (`decideVerification`; passes today as a regression guard). |
| Register form refuses an Apple email | unit: "the register form refuses an Apple email…" (passes today as a regression guard). |

Also covered:

- The authorize redirect (flow: "the Apple redirect asks for name and email by form_post…") checks `client_id`, `redirect_uri`, the scope, `form_post`, state and nonce, no PKCE, and `SameSite=None; Secure` on the state and nonce cookies.
- The `appleProfile` exact key set (unit) and the fact that `appleProfile` writes nothing (gate).
