# Sign in with Apple — technical scope

Companion to [sign-in-with-apple.md](sign-in-with-apple.md) and [sign-in-with-apple.feature](sign-in-with-apple.feature). This file says how the feature fits the existing account system, what to change, and how to test it. It was written against `next@16.4.6`, `next-auth@5.0.0-beta.32` (which pins `@auth/core@0.41.3`), `@auth/prisma-adapter@2.11.3`, and `@prisma/client@6.2.0`. Every library behavior cited below was checked in `node_modules` and, where marked "verified", by running it.

## 1. How the account system works today

| Piece | Where | What it does |
| --- | --- | --- |
| NextAuth instance | `auth.ts` | `PrismaAdapter(prisma)`, `session: { strategy: 'jwt' }`, `pages: { signIn: '/auth/signin', error: '/auth/error' }`, spreads `auth.config.ts`. |
| Providers | `auth.config.ts` | `Google` (always registered, even with empty env) and `Credentials` (bcrypt check against `User.password`). Also imported by `proxy.ts`, so it must stay cheap to load. It already imports `./prisma`. |
| `signIn` callback | `auth.ts` | Rejects when `!user.id`. Every non-credentials provider returns `true`. Credentials also requires `emailVerified`. |
| `jwt` / `session` callbacks | `auth.ts` | `token.sub` is the DB user id. `jwt` reloads the user to set `token.role`. `session` copies `id` and `role`. |
| `linkAccount` event | `auth.ts` | Sets `emailVerified = new Date()` whenever an OAuth `Account` row is created. This is what makes a new OAuth user "verified". |
| Password register / sign-in | `actions/auth/register.ts`, `actions/auth/login.ts`, `lib/applyVerification.ts`, `lib/verificationMail.ts` | A pure decision function (`decideVerification(world, command, now)`) plus a persistence layer. Emails are **stored as typed**: no lowercasing anywhere, and lookups use `prisma.user.findUnique({ where: { email } })`, which is case-sensitive in Postgres. |
| Verification tokens | `VerificationRequest` model (`verification_requests` table) | There is **no** `VerificationToken` model. "Writes no verification token" in the PRD means no `verification_requests` row. Mail goes through `lib/mail.ts`. Outside production it is pushed into an in-memory `verificationMessages` array. |
| Routing | `routes.ts`, `proxy.ts` | `/auth/signin`, `/auth/register`, `/auth/error` are `authRoutes`, so a signed-in visitor is redirected to `/`. `/api/auth/*` is passed through untouched. `DEFAULT_LOGIN_REDIRECT = '/'`. |
| Auth pages | `app/auth/signin/page.tsx`, `app/auth/register/page.tsx`, `app/auth/error/page.tsx`, `app/auth/googleLogin.tsx` | Server components inside one `Card`. `GoogleLogin` is a client component calling `signIn('google', { callbackUrl: DEFAULT_LOGIN_REDIRECT })` from `next-auth/react`. The error page ignores all search params. |
| Schema | `prisma/schema.prisma` | `User.email` and `User.name` are both `String @unique` and required. `User.password` is nullable. `role` defaults to `USER`. `Account` has `@@unique([provider, providerAccountId])` and columns for every token the default `account()` mapper writes (`access_token`, `id_token`, `refresh_token`, `expires_at`, `scope`, `token_type`). |

### How an OAuth sign-in runs (`@auth/core@0.41.3`)

The order matters for where the Apple rules go. Source files are `lib/actions/callback/index.js`, `handle-login.js`, and `oauth/callback.js`.

1. `handleOAuth` exchanges the code and validates the id_token. It calls `provider.profile(claims)`, then builds `user = { ...profile(), id: randomUUID(), email: profile().email?.toLowerCase() }`. **Auth.js lowercases the OAuth email itself.** If `profile()` throws, the callback redirects to `/api/auth/signin`, which forwards to `/auth/signin`.
2. `getUserByAccount({ provider, providerAccountId })`.
3. **`callbacks.signIn({ user: userByAccount ?? userFromProvider, account, profile })`**. This runs before any DB write. `false` throws `AccessDenied`, which leads to `/auth/error?error=AccessDenied`. A string is passed through `callbacks.redirect` and returned as the redirect, with no session cookie and no writes (verified).
4. `handleLoginOrRegister`:
   - If an `Account` row exists, it returns that user. **It does not update the user or the account tokens.** That gives R9 for free.
   - Otherwise, if a session cookie is present, it links the new account to the **signed-in user** (see the risk on session linking in section 8).
   - Otherwise, `adapter.getUserByEmail(email)`, which is `findUnique`, exact case. On a hit it throws `OAuthAccountNotLinked`. On a miss it calls `adapter.createUser({ ...user, emailVerified: null })`, then `linkAccount` and the `linkAccount` event.
5. `PrismaAdapter.createUser({ id, ...data })` is `prisma.user.create({ data })`. **Every key `profile()` returns becomes a Prisma column.** An extra key such as `firstName` crashes the create. A missing `name` violates `NOT NULL`. A taken `name` violates `UNIQUE`. Adapter errors become `/auth/error?error=Configuration`.

How core maps errors to pages: errors of kind `SignInError` go to `pages.signIn`. That covers `OAuthAccountNotLinked`, `OAuthCallbackError`, and `MissingCSRF`. Other client-safe errors (`AccessDenied`, `Verification`) go to `pages.error`. Anything else becomes `error=Configuration` on `pages.error`.

### How the installed Apple provider works (`@auth/core/providers/apple.js`)

- `type: 'oidc'`, issuer `https://appleid.apple.com`, `scope: 'name email'`, `response_mode: 'form_post'`, `client: { token_endpoint_auth_method: 'client_secret_post' }`.
- `checks: ['nonce', 'state']`, with **no PKCE**. The authorize URL has no `code_challenge`, and `code_verifier` is stripped from the token request (verified).
- **form_post cookies are handled by core.** When `response_mode=form_post`, `authorization-url.js` forces the `state` and `nonce` cookies to `SameSite=None; Secure` (verified: `__Secure-authjs.state=…; Secure; SameSite=None`). The `callback-url` cookie stays `SameSite=Lax`, so it is **not** sent on Apple's cross-site POST. The callback then falls back to `url.origin`, which is `/` and equal to `DEFAULT_LOGIN_REDIRECT` today.
- Apple's first-consent `user` form field (`{"name":{"firstName","lastName"},"email"}`) is JSON-parsed onto `profile.user`.
- The **default `profile()` is unusable for R8**. It returns `name = \`${firstName} ${lastName}\``, which gives `"Ada undefined"` when the last name is missing (verified). When Apple sends no `user` field, it uses the email as the name.
- A `customFetch` symbol fakes the missing userinfo endpoint. It is kept when you pass your own `profile` option.
- next-auth also infers `AUTH_APPLE_ID` and `AUTH_APPLE_SECRET` when a provider has no explicit `clientId`. We pass them explicitly anyway.

## 2. Spec review: conflicts and resolutions

| # | PRD statement | What the code actually does | Resolution |
| --- | --- | --- | --- |
| S1 | "Current behavior: a Google sign-in whose email already exists … opens `/auth/error` with `error=OAuthAccountNotLinked`." | **False.** `OAuthAccountNotLinked` is a `SignInError`, so core redirects to **`/auth/signin?error=OAuthAccountNotLinked`**. The sign-in page ignores the param, so the person silently sees the login form again. | `app/auth/signin/page.tsx` forwards any `error` search param to `/auth/error?error=<same>`. That makes R12 true for Google and Apple. **Google behavior change:** a Google collision now lands on `/auth/error` with the new text. R12 asks for exactly that, so this is inside the PRD's intent. |
| S2 | R13: an Apple cancel or error opens `/auth/error`. | Apple posts `error=user_cancelled_authorize&state=…` (or `invalid_request`, `server_error`). Core throws `OAuthCallbackError`, a `SignInError`, and redirects to **`/auth/signin?error=OAuthCallbackError`** (verified). | Same forward as S1. The final page is `/auth/error?error=OAuthCallbackError` with the generic text. If the state cookie is missing or expired (more than 15 minutes), core throws `InvalidCheck` and redirects to `/auth/error?error=Configuration`, which is also generic. |
| S3 | R11: "The comparison ignores letter case." | Auth.js lowercases the Apple email, but `adapter.getUserByEmail` is an exact-case `findUnique`, and the password register stores email as typed. So for a password user stored as `Ada@Example.com`, Apple `ada@example.com` misses the adapter lookup. **Auth.js then creates a second user**, because the Postgres unique index is case-sensitive. That breaks R11 silently. | The Apple `signIn` callback runs its own case-insensitive check (`prisma.user.findFirst({ where: { email: { equals, mode: 'insensitive' } } })`) and refuses before the adapter runs. **Not fixed for Google:** Google has the same gap today. R15 keeps Google unchanged, so this is flagged as a follow-up, not done. |
| S4 | R11 refusal goes to `/auth/error`. | Without custom code, the adapter path throws `OAuthAccountNotLinked`, which goes to `/auth/signin?error=…`. | The Apple `signIn` callback returns the string `'/auth/error?error=OAuthAccountNotLinked'`. This redirects directly, runs before any DB write, and sets no session (verified). It uses the same error code, so R12's text applies to both providers. |
| S5 | R8 name rules. | The default Apple `profile()` produces `"Ada undefined"` or the email as the name. `User.name` is `UNIQUE NOT NULL`, so a taken name fails `createUser`, which leads to `/auth/error?error=Configuration`. Google has exactly this failure today. | Override Apple `profile()` with pure base-name derivation plus a DB lookup of taken names, choosing the lowest free suffix. **Google keeps today's behavior** (collision means a Configuration error, per R15). We do **not** wrap `adapter.createUser`, because it cannot tell which provider is calling and would change Google. |
| S6 | R13: "When Apple sends no email, the app treats the result the same way." | Apple can omit `email`. Without a check, `createUser` hits `email NOT NULL`, which gives a Configuration error. | **Clarified product decision:** the no-email refusal applies **only when no `Account` row has that `sub`**. A returning Apple user is found by `sub` (R5, R9) and is signed in even without an email. The `.feature` scenario "Apple sends no email" has no existing account, so it still holds. Refusal is `signIn` returning `false`, which leads to `/auth/error?error=AccessDenied` (generic page). |
| S7 | R7: the new user's `emailVerified` is set; no verification token. | Already true. The existing `linkAccount` event sets `emailVerified`. The OAuth path never touches `verification_requests` or `lib/mail.ts`. | No change. Tests must assert it. |
| S8 | R3: a direct `/api/auth/signin/apple` or `/callback/apple` request when unconfigured is a redirect, not a 500. | Already true when Apple is **left out of `providers`**. Verified on the running dev server: `GET` and `POST` on both paths return `302 → /auth/error?error=Configuration`. | Register Apple **only** when configured. Never register it with empty credentials. |
| S9 | R4: "The callback uses `DEFAULT_LOGIN_REDIRECT`." | The button passes `callbackUrl: DEFAULT_LOGIN_REDIRECT`, but that value lives in a `SameSite=Lax` cookie, which Apple's cross-site POST does not carry. Core falls back to the site origin. | Acceptable while `DEFAULT_LOGIN_REDIRECT === '/'` (`lib/loginRedirect.test.ts` pins it). Documented in section 8. Do not override the global `callbackUrl` cookie: that would also change Google. |
| S10 | R9: a returning sign-in changes nothing. | Already true: core does no `updateUser` on an existing account. | No change beyond making sure the Apple `profile()` has no side effects. It only reads. |
| S11 | R14: password doors closed to an Apple user. | True for **exact-case** input. `login` finds the user, sees `password === null`, and returns "Invalid credentials". `register` returns "Email already in use". Register with a different case (`ADA@example.com`) would create a second, unverified password user and send mail. That is a pre-existing gap for every account type. | Out of scope (R15). The `.feature` uses identical case, so it passes. Flagged as a follow-up. |
| S12 | (implicit) No account linking. | If a **session cookie is present** when the Apple callback completes, core links the new Apple account to the signed-in user instead of creating one. The button is unreachable while signed in (the proxy redirects auth pages), so this is reachable only by a hand-crafted POST with a valid CSRF token. It also exists for Google today. | Accept and document. Optional hardening, not required: in the Apple branch of `signIn`, call `auth()` and return `false` when a session exists. |
| S13 | R2: the button sits "directly below 'Log in with Google' in the same card". | The Google button is alone in the last `<CardContent>`. | Render `<AppleLogin />` inside the **same** `<CardContent>` right after `<GoogleLogin />` (wrap both in `<div className="space-y-2">`). |
| S14 | Environment note in the task: "local Postgres via docker compose". | In this cloud VM Postgres runs as a native cluster started by the environment start script (`postgresql://postgres:postgres@127.0.0.1:5432/scriptural`). `docker-compose.yml` exists for developer machines. | Test scripts take a URL and do not care how Postgres was started. |

No requirement is infeasible. S1, S2, S4, and S6 change *how* requirements are met, or clarify them. S6 is the only product clarification. S1 is the only user-visible Google change, and the PRD's R12 asks for it.

## 3. Schema and migrations

**None.** `Account` already stores `provider = 'apple'`, `providerAccountId = sub`, and the token columns. `User` already allows `password = null`. Do not add an `Account.email` or an index on `lower(email)`. The case-insensitive check uses Prisma `mode: 'insensitive'`, which Postgres supports. Only `users` is scanned, and it is small.

## 4. Environment variables

`.env.example`: add under `# OAuth`, after the Google lines:

```
# Sign in with Apple. Leave empty to hide the button (local dev cannot use Apple: no localhost return URLs).
# AUTH_APPLE_ID is the Services ID (e.g. app.scriptural.web).
# AUTH_APPLE_SECRET is the client-secret JWT (ES256, signed with the .p8 key; expires after at most 6 months).
AUTH_APPLE_ID=
AUTH_APPLE_SECRET=
```

Optional, used only by `test:db` (it has a default):

```
# Database used by `pnpm test:db`. It is wiped by the tests, so it must not be the dev database.
TEST_POSTGRES_URL=postgresql://postgres:postgres@127.0.0.1:5432/scriptural_test
```

Production also needs `AUTH_URL` set to the **https** origin (next-auth rewrites the request URL from `AUTH_URL`, so it determines `redirect_uri`). The Apple Services ID must list `https://<domain>/api/auth/callback/apple` as a Return URL. The local `.env` gets no Apple values.

## 5. Files to add or modify

### 5.1 New: `lib/appleSignIn.ts` (alias-free, testable under `node --test`)

Constraints: no `@/` imports, no `next/*` imports, and no runtime import of `@prisma/client` (use `import type` only). The only runtime import allowed is `import Apple from 'next-auth/providers/apple'`, which loads under plain Node (verified). Use `import type` for every type-only import, because Node's type stripping requires it. No enums.

```ts
import Apple from 'next-auth/providers/apple';
import type { PrismaClient } from '@prisma/client';

export const APPLE_FALLBACK_USERNAME = 'Scriptural reader';
export const ACCOUNT_EXISTS_REDIRECT = '/auth/error?error=OAuthAccountNotLinked';

type AppleEnv = { AUTH_APPLE_ID?: string; AUTH_APPLE_SECRET?: string };
type AppleDb = Pick<PrismaClient, 'user' | 'account'>;

// R1: both set and non-empty after trim.
export function isAppleConfigured(env: AppleEnv): boolean;

// R8 base name. `user` is Apple's parsed `user` form field (profile.user), possibly undefined or malformed.
// Trim each part, drop empty parts, join with one space; when nothing is left, return APPLE_FALLBACK_USERNAME.
export function appleBaseUsername(user: unknown): string;

// R8 suffix: base if free, else `${base} ${n}` for the lowest n >= 2 not in `taken`. Exact (case-sensitive) match, like the DB index.
export function pickUsername(base: string, taken: Iterable<string>): string;

// R5/R6/R11/R13 decision. Return value is exactly what the signIn callback returns.
//   accountExists                -> true                      (returning user, regardless of email; S6)
//   !email                       -> false                     (AccessDenied -> generic /auth/error)
//   emailTaken (case-insensitive) -> ACCOUNT_EXISTS_REDIRECT
//   otherwise                    -> true
export function decideAppleSignIn(input: {
  accountExists: boolean;
  email: string | null | undefined;
  emailTaken: boolean;
}): true | false | string;

// DB glue (client injected so tests can pass their own PrismaClient):
export async function uniqueUsername(db: AppleDb, base: string): Promise<string>;
//   names = db.user.findMany({ where: { name: { startsWith: base } }, select: { name: true } }); return pickUsername(base, names)
export async function appleSignInGate(
  db: AppleDb,
  input: { providerAccountId: string; email: string | null | undefined },
): Promise<true | false | string>;
//   accountExists = !!db.account.findUnique({ where: { provider_providerAccountId: { provider: 'apple', providerAccountId } }, select: { id: true } })
//   emailTaken    = !!email && !!db.user.findFirst({ where: { email: { equals: email, mode: 'insensitive' } }, select: { id: true } })
//   (skip the email query when accountExists) -> decideAppleSignIn(...)

// Profile mapper. Must return EXACTLY these four keys (extra keys crash PrismaAdapter.createUser).
export function appleProfile(db: AppleDb): (profile: { sub: string; email?: string; user?: unknown }) =>
  Promise<{ id: string; name: string; email: string | null; image: null }>;
//   id = profile.sub; name = await uniqueUsername(db, appleBaseUsername(profile.user)); email = profile.email ?? null; image = null
//   (Auth.js lowercases email afterwards.)

// Provider factory used by auth.config.ts: null when unconfigured (R3, S8).
export function appleProvider(env: AppleEnv, db: AppleDb): ReturnType<typeof Apple> | null;
//   Apple({ clientId: env.AUTH_APPLE_ID, clientSecret: env.AUTH_APPLE_SECRET, profile: appleProfile(db) })
```

Implementation notes:
- `appleProfile` runs on every Apple callback, including returning users and refusals. It only reads, so R9 holds. If it throws (DB down), core redirects to `/auth/signin`, which is acceptable.
- Two simultaneous first sign-ins can race to the same free name. The loser's `createUser` hits `P2002` and gets `/auth/error?error=Configuration`. Retrying is impossible inside Auth.js. This is accepted (see section 8).

### 5.2 New: `lib/authErrors.ts` (alias-free)

```ts
export const ACCOUNT_EXISTS_TEXT = 'This email already has an account. Log in the way you did before.';

// R12: text for /auth/error, or null for the generic page.
export function authErrorText(error: string | string[] | undefined): string | null; // 'OAuthAccountNotLinked' -> ACCOUNT_EXISTS_TEXT
// S1/S2: where /auth/signin should send a request that carries ?error=…, or null to render normally.
export function signInErrorRedirect(error: string | string[] | undefined): string | null;
//   non-empty string (first element if array) -> `/auth/error?error=${encodeURIComponent(value)}`
```

### 5.3 New: `app/auth/appleLogin.tsx` (client component)

Mirror `googleLogin.tsx`: `'use client'`, `<Button className="w-full" onClick={() => signIn('apple', { callbackUrl: DEFAULT_LOGIN_REDIRECT })}>` containing `<FaApple />` from `react-icons/fa` (already installed) and the text **"Sign in with Apple"**. Apple's guidelines suggest a black button with white text. The default `Button` variant is acceptable, and `className="w-full bg-black text-white hover:bg-black/90"` is optional.

### 5.4 Modify: `auth.config.ts`

```ts
import { appleProvider } from './lib/appleSignIn';
const apple = appleProvider(process.env, prisma);
// providers: [Google(...), ...(apple ? [apple] : []), Credentials(...)]
```

Google and Credentials stay unchanged.

### 5.5 Modify: `auth.ts`

In `callbacks.signIn`, after the `!user.id` check and **before** `if (account?.provider !== 'credentials') return true;`, add:

```ts
if (account?.provider === 'apple') {
  return appleSignInGate(prisma, { providerAccountId: account.providerAccountId, email: user.email });
}
```

Keep this branch a one-line delegation, so the flow test (section 7) exercises the same logic. Leave the `jwt`, `session`, and `linkAccount` handlers unchanged. The `linkAccount` handler already provides R7.

### 5.6 Modify: `app/auth/signin/page.tsx`

- Make it `async` and accept `{ searchParams: Promise<{ error?: string | string[] }> }` (the same pattern as `app/auth/verify/page.tsx`).
- `const target = signInErrorRedirect(params.error); if (target) redirect(target);` using `redirect` from `next/navigation`.
- In the last `<CardContent>`: `<div className="space-y-2"><GoogleLogin />{isAppleConfigured(process.env) && <AppleLogin />}</div>`.

### 5.7 Modify: `app/auth/register/page.tsx`

- Make it `async`, `await connection()` (from `next/server`) so the env is read per request, not baked in at build time.
- Render the same Google and Apple block as the sign-in page. No error forwarding: core never redirects to register.

### 5.8 Modify: `app/auth/error/page.tsx`

Make it `async` and read `searchParams.error`. Keep the title "An error occurred" and the link "Return to login page". When `authErrorText(error)` is non-null, render it in a `<CardContent>` between the header and the link (plain `<p>` or the existing `FormError` from `app/ui/formMessage.tsx`).

### 5.9 Modify: `.env.example`

See section 4.

### 5.10 Modify: `package.json`

```json
"test": "node --test lib/*.test.ts",
"test:db": "export TEST_POSTGRES_URL=${TEST_POSTGRES_URL:-postgresql://postgres:postgres@127.0.0.1:5432/scriptural_test} && POSTGRES_URL=$TEST_POSTGRES_URL prisma migrate deploy && node --test --test-concurrency=1 lib/*.test.ts"
```

Add a devDependency, pinned exactly: `"@auth/core": "0.41.3"` (`pnpm add -D -E @auth/core@0.41.3`). It must match next-auth's own `@auth/core` pin, so that pnpm resolves one copy. Otherwise the `conformInternal` and `customFetch` symbols differ between `Auth` and the Apple provider. Nothing in app code imports it. Only the flow test does.

Notes:
- `prisma migrate deploy` **creates the database if it is missing** (verified with a throwaway DB). Prisma does not let `.env` override an already-exported `POSTGRES_URL`.
- `pnpm` runs scripts with `sh`, so `${VAR:-default}` works.

### 5.11 Modify: `tsconfig.json`

None needed **if** every new test file matches `lib/*.test.ts`, which is already in `exclude`. Test files import with `.ts` extensions, which `tsc` and `next build` reject without `allowImportingTsExtensions`. A test file placed anywhere else must be added to `exclude`, or `next build` breaks.

### 5.12 New: `scripts/fake-apple.mjs` (test infrastructure; plain JS, no dependencies)

This is a `fetch` stub for `https://appleid.apple.com` that both the flow test and the manual end-to-end run use. Use Node WebCrypto (`crypto.subtle`, RSASSA-PKCS1-v1_5 / SHA-256). `jose` is not a direct dependency and does not resolve under pnpm.

- `installFakeApple({ clientId })` wraps `globalThis.fetch` and returns `uninstall()`. It intercepts only host `appleid.apple.com` and passes everything else through:
  - `/.well-known/openid-configuration` returns `{ issuer: 'https://appleid.apple.com', authorization_endpoint: …/auth/authorize, token_endpoint: …/auth/token, jwks_uri: …/auth/keys, response_types_supported: ['code'], id_token_signing_alg_values_supported: ['RS256'] }`. It must have **no** `userinfo_endpoint`, like real Apple. The provider's `customFetch` adds a fake one.
  - `/auth/keys` returns the JWKS with `kid`.
  - `/auth/token` (POST `client_secret_post` body) decodes `code` and returns `{ access_token, token_type: 'Bearer', expires_in: 3600, refresh_token, id_token }`. The id_token is an RS256 JWT with `iss`, `aud = clientId`, `iat`, `exp`, `sub`, `nonce`, `email` (omitted when absent), `email_verified: 'true'`, and `is_private_email: 'true'` for `@privaterelay.appleid.com`.
- `fakeAppleCode({ sub, email, nonce })` returns `base64url(JSON)`. The code carries the nonce, because the token endpoint never sees the authorize request. The caller reads `nonce` from the authorize `Location`.
- When loaded with `--import` and `FAKE_APPLE=1`, it auto-installs with `clientId = process.env.AUTH_APPLE_ID`. That is for the manual run against a real Next server (section 7.4).

This pattern was verified in a scratch run against `@auth/core@0.41.3`. Results:
- A full callback produced a 302 to the site and set the session cookie.
- The cancel produced a 302 to `/auth/signin?error=OAuthCallbackError`.
- A string from `signIn` produced a 302 to `/auth/error?error=OAuthAccountNotLinked` with no session cookie.
- The token request carried only `redirect_uri`, `code`, `grant_type`, `client_id`, and `client_secret`.

### 5.13 Not changed

`prisma/schema.prisma`, migrations, `proxy.ts`, `routes.ts`, `actions/auth/*`, `lib/verificationMail.ts`, `lib/applyVerification.ts`, `lib/mail.ts`, `data/*`, `types/next-auth.d.ts`, `app/auth/googleLogin.tsx`.

## 6. Where the logic lives (testability map)

| Logic | Function | File | Test kind |
| --- | --- | --- | --- |
| Is Apple configured (R1, R2, R3) | `isAppleConfigured(env)` | `lib/appleSignIn.ts` | unit |
| Provider registered only when configured (R3) | `appleProvider(env, db)` returns `null` or a provider with `id: 'apple'` | `lib/appleSignIn.ts` | unit (stub db) |
| Base username (R8) | `appleBaseUsername(user)` | `lib/appleSignIn.ts` | unit |
| Lowest free suffix (R8) | `pickUsername(base, taken)` | `lib/appleSignIn.ts` | unit |
| Collision / no-email / returning decision (R5, R6, R10, R11, R13) | `decideAppleSignIn(input)` | `lib/appleSignIn.ts` | unit |
| Profile shape (R5, R8) | `appleProfile(db)` | `lib/appleSignIn.ts` | unit (stub `db.user.findMany`) + DB |
| DB facts for the decision (case-insensitive, by `sub`) | `appleSignInGate(db, …)`, `uniqueUsername(db, base)` | `lib/appleSignIn.ts` | DB integration |
| Error page text (R12) | `authErrorText(error)` | `lib/authErrors.ts` | unit |
| Sign-in page error forward (S1, S2) | `signInErrorRedirect(error)` | `lib/authErrors.ts` | unit |
| Password doors closed (R14) | existing `decideVerification` | `lib/verificationMail.ts` | unit (new cases only) |
| Full callback (R4–R13 together) | `Auth()` from `@auth/core` + `appleProvider` + `appleSignInGate` + `PrismaAdapter` | flow test | DB integration |
| Button rendering, placement, hiding, error page UI, redirect to Apple | pages/components | `app/auth/*` | manual / browser (section 7.4) |

## 7. Test strategy

### 7.1 Framework: keep `node:test`, no Vitest

The repo **already has an automated test setup with no runner dependency**. There are ten `lib/*.test.ts` files using `node:test` and `node:assert/strict`, run by Node's built-in TypeScript type stripping. `node --test lib/*.test.ts` passes 100 out of 100 in about 1.2 seconds on this VM's Node 22.23. `package.json` declares `engines.node: 26.x`, and type stripping is on by default in both versions. There was simply no `test` script.

Adding Vitest would bring a second convention and new dependencies for no gain. **Recommendation: keep `node:test` and add the two scripts in section 5.10.**

Conventions the test author must follow (taken from the existing tests):
- Import code under test with relative paths and an explicit `.ts` extension (`import { pickUsername } from './appleSignIn.ts'`). Modules under test must therefore be alias-free (section 5.1).
- Use `import type` for types. TSX cannot be loaded, because Node does not strip JSX, so React components and pages are not unit-tested.
- Keep test files at `lib/*.test.ts` so `tsconfig.json`'s `exclude` covers them (section 5.11).

DB tests must:
- Open with `const url = process.env.TEST_POSTGRES_URL;` and mark every test `{ skip: !url && 'TEST_POSTGRES_URL not set' }`. Plain `pnpm test` then still passes without a database.
- Create `new PrismaClient({ datasourceUrl: url })`.
- **Assert `new URL(url).pathname.endsWith('_test')` before wiping**, so the dev database (`scriptural`) is never truncated.
- Wipe with `TRUNCATE users, accounts, verification_requests RESTART IDENTITY CASCADE` in `beforeEach`. `CASCADE` covers the dependent verse and review tables. Then `$disconnect()` in `after`.
   - Run files serially, because they share one DB. Node runs test *files* in parallel by default, which is why `test:db` passes `--test-concurrency=1`.

### 7.2 Files the test author creates

1. **`lib/appleSignIn.test.ts`** (unit, no DB):
   - `isAppleConfigured`: both set gives true. The four `.feature` rows (`''/''`, `'app.scriptural'/''`, `''/'apple-secret'`) give false. Whitespace-only gives false. Undefined gives false.
   - `appleProvider`: returns `null` for each missing-variable combination. When configured, it returns `id === 'apple'`, `clientId`, and `clientSecret`, and its `authorization.params` include `scope: 'name email'` and `response_mode: 'form_post'`.
   - `appleBaseUsername`: covers the outline table (`Ada/Lovelace` gives `Ada Lovelace`, `Ada/''` gives `Ada`, `''/Lovelace` gives `Lovelace`, `''/''` gives `Scriptural reader`). Also `undefined` (no name at all), `{}`, `{ name: null }`, and whitespace parts (`'  Ada '`, `' '`).
   - `pickUsername`: base free, `Ada Lovelace` and `Ada Lovelace 2` taken gives `Ada Lovelace 3`, `Scriptural reader` taken gives `Scriptural reader 2`, and a gap (`base`, `base 3` taken gives `base 2`). Case-sensitive: `ada lovelace` taken does not block `Ada Lovelace`.
   - `decideAppleSignIn`: returning user with a different email gives `true`. Returning user with no email gives `true` (S6). New user with no email gives `false`. New user with a taken email gives `'/auth/error?error=OAuthAccountNotLinked'`. New user with a free email gives `true`. A relay email that is free while the real one is taken gives `true` (R10: the caller passes `emailTaken` per address).
   - `appleProfile` with a stub `db` (`{ user: { findMany: async () => [{ name: 'Ada Lovelace' }] } }`): returns exactly `{ id: sub, name: 'Ada Lovelace 2', email, image: null }`. Check `Object.keys` too.
   - R14 regression: build an Apple-user world (`password: null`, `emailVerified: NOW`) and call `decideVerification` from `./verificationMail.ts`. `sign-in` with `passwordMatches: false` gives the error `Invalid credentials` and `messages: []`. `register` with the same email gives `Email already in use`, the user still has `password: null`, and `messages: []`.
2. **`lib/authErrors.test.ts`** (unit):
   - `authErrorText('OAuthAccountNotLinked')` returns the exact R12 text. `Configuration`, `AccessDenied`, `OAuthCallbackError`, `undefined`, and `''` return `null`.
   - `signInErrorRedirect('OAuthAccountNotLinked')` returns `/auth/error?error=OAuthAccountNotLinked`. `'OAuthCallbackError'` returns `/auth/error?error=OAuthCallbackError`. `undefined` and `''` return `null`. An array takes its first element. Values are URL-encoded.
3. **`lib/appleSignIn.db.test.ts`** (Postgres):
   - `appleSignInGate`, refusal outline: seed one each of a password user with `emailVerified` set, a password user without it, and a Google user (a user with `password: null` plus an `Account { provider: 'google' }`). Apple email `ada@example.com` gives the refusal URL.
   - **Case regression (S3):** seed `Ada@Example.com` (as the register form would store it). Apple `ada@example.com` gives the refusal URL. Seed `ada@example.com`; Apple `ADA@example.com` also gives the refusal URL.
   - Relay: seed password user `ada@example.com`. Apple `x7k2q9m4ab@privaterelay.appleid.com` gives `true`.
   - By `sub`: seed Apple account `001234.ben` for `ben@example.com`. Gate with `001234.ben` and `ada@example.com` (and a user `ada@example.com` exists) gives `true`.
   - `uniqueUsername`: with users named `Ada Lovelace` and `Ada Lovelace 2`, it gives `Ada Lovelace 3`. With `Scriptural reader`, it gives `Scriptural reader 2`.
4. **`lib/appleSignInFlow.db.test.ts`** (Postgres + `@auth/core` + `scripts/fake-apple.mjs`). It drives the real OAuth callback in-process.
   - **Config:** `import { Auth } from '@auth/core'`, `import { decode } from '@auth/core/jwt'`, and `PrismaAdapter` from `@auth/prisma-adapter`.
     - The config mirrors `auth.ts`: `basePath: '/api/auth'`, `secret`, `trustHost: true`, `session: { strategy: 'jwt' }`, and `pages: { signIn: '/auth/signin', error: '/auth/error' }`.
     - `adapter: PrismaAdapter(db)` and `providers: [appleProvider({ AUTH_APPLE_ID: 'app.scriptural.test', AUTH_APPLE_SECRET: 'fake' }, db)]`.
     - `callbacks.signIn: ({ user, account }) => account?.provider === 'apple' ? appleSignInGate(db, { providerAccountId: account.providerAccountId, email: user.email }) : true`.
     - `events.linkAccount`: the same `emailVerified` update as `auth.ts`.
     - Use base URL `https://scriptural.test/api/auth` so cookies are `__Secure-` and Secure, like production.
   - **Helper `appleSignIn({ sub, email?, name?: [first, last] | null, error? })`:**
     1. `GET /csrf`.
     2. `POST /signin/apple` with the CSRF token, `callbackUrl=/`, and cookies.
     3. Read the `Location`. Assert host `appleid.apple.com`, path `/auth/authorize`, `client_id`, `redirect_uri=https://scriptural.test/api/auth/callback/apple`, `response_type=code`, `scope=name email`, `response_mode=form_post`, `state` and `nonce` present, and `code_challenge` absent. Assert the `state` and `nonce` `Set-Cookie` headers contain `SameSite=None` and `Secure`.
     4. `POST /callback/apple` (form-encoded) with `{ code: fakeAppleCode({ sub, email, nonce }), state, user?: JSON.stringify({ name: { firstName, lastName }, email }) }`, or `{ error, state }`, and every cookie from the earlier responses. Omit `user` for "no name".
     5. Return `{ status, location, sessionSub }`. `sessionSub` comes from decoding the `__Secure-authjs.session-token` cookie with `decode({ token, secret, salt: '__Secure-authjs.session-token' })`, or is `null` when no cookie was set.
   - "Signed in as X" means `sessionSub === (await db.user.findUnique({ where: { email: X } })).id`. "I am on /" means `location` is the site origin (`https://scriptural.test` or `https://scriptural.test/`; normalize it).
   - Install the fake in `before`, uninstall it in `after`.

### 7.3 Scenario to test mapping (`sign-in-with-apple.feature`)

| Rule / scenario | Covered by |
| --- | --- |
| Button appears on both pages when configured | Unit: `isAppleConfigured`. **Manual** (section 7.4): HTML on the configured server, with order after Google. |
| Button hidden when a variable is missing (4 rows) | Unit: `isAppleConfigured` and `appleProvider` rows. **Manual**: the `:3000` server, which has no Apple env. |
| Password sign-in works when Apple not configured | Existing `lib/verificationMail.test.ts` sign-in cases + **manual** login on `:3000`. |
| Direct Apple request does nothing when unconfigured | Unit: `appleProvider(…)` gives `null`. **Manual/curl** on `:3000`: `curl -si -X POST localhost:3000/api/auth/signin/apple` returns `302 /auth/error?error=Configuration` (already verified), and `users` row count is unchanged. |
| First sign-in creates verified account, opens `/` | Flow test: user exists, name `Ada Lovelace`, `emailVerified` not null, `password` null, `role` `USER`, one `Account{apple,'001234.ada'}`, zero `verification_requests` rows for the email, `sessionSub` matches, `location` is origin. "No confirmation message": nothing on this path imports `lib/mail.ts`. Assert zero `verification_requests` rows as the observable proxy. |
| Register page starts the same sign-in | Same server action and button. **Manual**: clicking on `/auth/register` produces the same Apple redirect. |
| Email stored lowercase | Flow test with `Ada@Example.com`. |
| Base username outline + no name at all | Unit (`appleBaseUsername`) + flow test for `Ada/''`, `''/''`, and no `user` field. |
| Taken username lowest free / taken fallback | Unit (`pickUsername`) + DB (`uniqueUsername`) + one flow case (seed `Ada Lovelace` and `Ada Lovelace 2`, expect `Ada Lovelace 3`). |
| Returning: opens same account / name again ignored / different email ignored / found by subject | Flow test. Seed by running a first `appleSignIn`, or insert `User` + `Account{apple}` directly. Then assert one user and one apple account, unchanged `name`, `email`, and `emailVerified` (compare before and after), no `ada.new@example.com` user, and `sessionSub` of `ben` for the by-subject case. |
| Relay address creates an account / doesn't match the real address | Flow test (+ DB gate test). "No request for another email" means `location` is the origin (no extra page). |
| Refusal outline (3 kinds) / ignores case / password still works after refusal | Flow test: `location === https://scriptural.test/auth/error?error=OAuthAccountNotLinked`, `sessionSub === null`, the user row deep-equals its pre-test snapshot (including `password` hash and `emailVerified`), and zero `apple` accounts. Text: unit `authErrorText` + **manual** page check. "Password still works": the unchanged row with a password hash and `emailVerified` + manual login. Add the **mixed-case stored email** case (S3). |
| Google refusal shows the account text | Unit: `signInErrorRedirect('OAuthAccountNotLinked')` + `authErrorText`. **Manual**: open `/auth/signin?error=OAuthAccountNotLinked`. It must end on `/auth/error?error=OAuthAccountNotLinked` showing the text. That is exactly where core sends a real Google collision (section 1). A real Google round trip is not needed. |
| Other errors keep the generic page | Unit + manual `/auth/error?error=Configuration`. |
| Cancel / Apple error outline (3 codes) | Flow test: `location === https://scriptural.test/auth/signin?error=OAuthCallbackError`, no session, no user, no apple account. Then unit `signInErrorRedirect` covers the final hop. **Manual**: the full hop chain on the configured server. |
| Apple sends no email | Flow test: `location === …/auth/error?error=AccessDenied`, no session, no user, no apple account. |
| Return to login page shows the Apple button | **Manual** on the configured server. |
| Password doors closed (sign-in / register) | Unit: `decideVerification` with an Apple-user world (section 7.2, item 1). |

Run:

```
pnpm test        # unit only; DB tests self-skip
pnpm test:db     # migrates scriptural_test (created if missing), runs everything including DB + flow tests
pnpm build       # must still pass: type-check + build (tests are excluded from tsconfig)
```

### 7.4 Local end-to-end verification (no real Apple)

A real Apple round trip cannot run locally. Apple rejects `localhost` and IP return URLs, requires https and a verified domain, and needs a real Services ID and signed client secret. Verify everything else as follows.

The dev server on `http://localhost:3000` (started by the environment, not tmux, PID visible with `ps`) has **no Apple env**, so it is the unconfigured instance. Leave it running. A second `next dev` in the same directory fails on `.next/dev/lock`. For the configured instance, use a production build on port 3001. Next 16 keeps dev output in `.next/dev`, so the two coexist:

```
pnpm build
FAKE_APPLE=1 NODE_OPTIONS="--import ./scripts/fake-apple.mjs" \
AUTH_APPLE_ID=app.scriptural.test AUTH_APPLE_SECRET=fake-secret \
AUTH_URL=http://localhost:3001/api/auth \
pnpm exec next start -p 3001          # run inside a tmux session
```

`AUTH_URL` must be overridden. `.env` points it at `:3000`, and next-auth rewrites request URLs from it. Shell env wins over `.env`.

Checks:
1. **Unconfigured (`:3000`):**
   - `/auth/signin` and `/auth/register` show "Log in with Google", the email and password fields, and no "Sign in with Apple".
   - `curl -si -X POST http://localhost:3000/api/auth/signin/apple` and `…/callback/apple` both return `302 → /auth/error?error=Configuration`.
   - Password login of a verified user still works.
2. **Configured (`:3001`):**
   - Both pages show "Sign in with Apple", next in the DOM after "Log in with Google" inside the same card. A quick check: `curl -s localhost:3001/auth/signin`, then compare string positions of the two labels.
   - In a browser, clicking it navigates to `https://appleid.apple.com/auth/authorize?…` with `client_id=app.scriptural.test`, `redirect_uri=http://localhost:3001/api/auth/callback/apple`, `scope=name email`, `response_mode=form_post`, `state`, and `nonce`. Apple will then show an error for the fake client, which is expected. Record this.
3. **Callback handling against the real app wiring (`:3001`, fake Apple preloaded):** use a small script or curl with manual cookie headers.
   1. `GET /api/auth/csrf`.
   2. `POST /api/auth/signin/apple` (form `csrfToken`, `callbackUrl=/`) with that cookie.
   3. Take `state` and `nonce` from the `Location`.
   4. `POST /api/auth/callback/apple` with `code=<fakeAppleCode({sub,email,nonce})>`, `state`, and optionally `user`, sending **all** cookies explicitly as a `Cookie:` header. curl's jar may drop the `Secure` state and nonce cookies on plain http.
   5. Expect a 302 to `http://localhost:3001` with an `authjs.session-token` cookie, and check the `users` and `accounts` rows in the dev DB with `psql`.
   6. Repeat for a collision (expect `/auth/error?error=OAuthAccountNotLinked`), a cancel (`error=user_cancelled_authorize` gives `/auth/signin?error=OAuthCallbackError`; following it in a browser lands on `/auth/error`), and no email (`/auth/error?error=AccessDenied`).

   If the stub is not active, the token exchange hits real Apple and fails with `invalid_client`, which redirects to `/auth/error?error=Configuration`. That is an unmistakable signal. Use throwaway emails (`apple-e2e-…@example.com`), because this writes to the dev DB `scriptural`.
4. **Error pages (either server):**
   - `/auth/error?error=OAuthAccountNotLinked` shows the R12 text, "An error occurred", and "Return to login page".
   - `/auth/error?error=Configuration` shows no R12 text.
   - `/auth/signin?error=OAuthAccountNotLinked` ends on `/auth/error?error=OAuthAccountNotLinked`.
   - On `:3001`, "Return to login page" leads to `/auth/signin` showing the Apple button.

## 8. Risks

- **Cross-site form_post cookies.** Apple returns by a cross-site `POST`, which never carries `SameSite=Lax` cookies.
  - `@auth/core@0.41.3` already sets `state` and `nonce` to `SameSite=None; Secure` for form_post (verified), so no cookie config is needed. **Do not** add a global `cookies` override. If a future next-auth upgrade drops this, the flow test's `Set-Cookie` assertions catch it.
  - The `callback-url` cookie is still `Lax` and is dropped, so Apple always lands on the site origin. That is correct only while `DEFAULT_LOGIN_REDIRECT === '/'`.
  - The session cookie is set on the response to the cross-site POST (allowed for top-level navigations) and sent on the follow-up same-site `GET /`.
- **HTTPS requirement.** Apple requires an https Return URL on a verified domain. `SameSite=None` cookies require `Secure`. `AUTH_URL` must be the https production origin, because `redirect_uri` is derived from it and must match the Services ID config exactly. Preview deploys have unregistered hostnames, so leave Apple unconfigured there; the PRD agrees.
- **Client-secret JWT expiry.** `AUTH_APPLE_SECRET` is an ES256 JWT signed with the `.p8` key, with a lifetime of at most 6 months. Auth.js does not mint it; `npx auth add apple` or a manual script does. When it expires:
  - The button keeps showing, because R1 only checks presence.
  - Every Apple sign-in fails at the token endpoint (`invalid_client`) and lands on `/auth/error?error=Configuration`.
  - Mitigation: a rotation runbook and calendar reminder. An optional, non-required improvement is to log a warning when the JWT's `exp` is within 14 days.
  - Minting at runtime from `TEAM_ID`, `KEY_ID`, and the private key would remove expiry but adds three env vars the PRD did not ask for. Left out.
- **No real Apple round trip locally.** Covered by the in-process flow test plus the `:3001` stubbed end-to-end run (section 7.4). What remains unverified until staging: Apple's real id_token claims (`email_verified` as a string, `is_private_email`), the real `user` field format, Services ID and domain configuration, and the client-secret validity. Do one manual staging sign-in with a real Apple ID (new user, returning user, and Hide My Email) before announcing.
- **Username race.** Two simultaneous first sign-ins choosing the same free name: the second gets a `P2002` and a generic error, and succeeds on retry. Accepted.
- **Apple name loss.** Apple sends the name only on first consent. If that callback fails (refusal, DB error, expired secret), later sign-ins get "Scriptural reader N". The PRD accepts this. The person can revoke the app in their Apple ID settings to get the name sent again.
- **Session-linking path (S12).** A crafted request while signed in links Apple to the current user. Same as Google today. Optional hardening is described in S12.
- **Pre-existing case-sensitivity gaps (S3, S11)** in Google sign-in and the register form remain. Recommend a follow-up PRD to normalize stored emails (lowercase plus a case-insensitive unique index), which needs a data migration.
- **`profile()` shape.** Any extra key returned from `appleProfile` crashes `createUser`. The unit test pins the exact key set.
- **Duplicate `@auth/core`.** If the devDependency is not pinned to next-auth's exact version, the flow test gets two copies and the Apple provider's symbol-keyed hooks stop matching. Pin `-E 0.41.3`, and bump it together with `next-auth`.
