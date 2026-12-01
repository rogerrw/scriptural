import assert from 'node:assert/strict';
import test, { after, before, beforeEach } from 'node:test';
import { Auth, type AuthConfig } from '@auth/core';
import { decode } from '@auth/core/jwt';
import Google from '@auth/core/providers/google';
import { PrismaAdapter } from '@auth/prisma-adapter';
import { PrismaClient } from '@prisma/client';
import bcrypt from 'bcryptjs';
import { fakeAppleCode, installFakeApple } from '../scripts/fake-apple.mjs';
import { appleProvider, appleSignInGate, uniqueUsername } from './appleSignIn.ts';
import { linkAccountEvent, signInCallback } from './authCallbacks.ts';

const url = process.env.TEST_POSTGRES_URL;
const skip = !url && 'TEST_POSTGRES_URL not set';

const ORIGIN = 'https://scriptural.test';
const BASE = `${ORIGIN}/api/auth`;
const SECRET = 'apple-flow-test-secret-at-least-32-characters';
const SESSION_COOKIE = '__Secure-authjs.session-token';
const CLIENT_ID = 'app.scriptural.test';
const ACCOUNT_EXISTS = '/auth/error?error=OAuthAccountNotLinked';
const RELAY = 'x7k2q9m4ab@privaterelay.appleid.com';

type Provider = NonNullable<AuthConfig['providers']>[number];

let db: PrismaClient;
let uninstallFakeApple: (() => void) | undefined;
let loggedErrors: unknown[] = [];

before(async () => {
  if (!url) return;
  assert.ok(
    new URL(url).pathname.endsWith('_test'),
    `refusing to wipe a non-test database: ${url}`,
  );
  db = new PrismaClient({ datasourceUrl: url });
  uninstallFakeApple = installFakeApple({ clientId: CLIENT_ID });
});

beforeEach(async () => {
  if (!url) return;
  loggedErrors = [];
  await db.$executeRawUnsafe(
    'TRUNCATE users, accounts, verification_requests RESTART IDENTITY CASCADE',
  );
});

after(async () => {
  uninstallFakeApple?.();
  await db?.$disconnect();
});

// Mirrors the auth.ts options this flow depends on.
function config(providers: Provider[]): AuthConfig {
  return {
    basePath: '/api/auth',
    secret: SECRET,
    trustHost: true,
    session: { strategy: 'jwt' },
    pages: { signIn: '/auth/signin', error: '/auth/error' },
    adapter: PrismaAdapter(db),
    providers,
    logger: {
      error: (error) => loggedErrors.push(error),
      warn: () => {},
      debug: () => {},
    },
    events: { linkAccount: linkAccountEvent(db) },
    callbacks: { signIn: signInCallback(db) },
  };
}

function configuredApple() {
  const apple = appleProvider({ AUTH_APPLE_ID: CLIENT_ID, AUTH_APPLE_SECRET: 'fake' }, db);
  assert.ok(apple);
  return [apple];
}

type StoredCookie = { value: string; crossSite: boolean };

class Browser {
  cookies = new Map<string, StoredCookie>();
  providers: Provider[];

  constructor(providers: Provider[]) {
    this.providers = providers;
  }

  store(response: Response) {
    for (const header of response.headers.getSetCookie()) {
      const [pair, ...attrs] = header.split(';').map((part) => part.trim());
      const index = pair.indexOf('=');
      const name = pair.slice(0, index);
      const value = pair.slice(index + 1);
      const expired = attrs.some(
        (attr) =>
          /^max-age=0$/i.test(attr) ||
          (/^expires=/i.test(attr) && new Date(attr.slice(8)).getTime() <= Date.now()),
      );
      if (!value || expired) {
        this.cookies.delete(name);
        continue;
      }
      const crossSite =
        attrs.some((attr) => /^samesite=none$/i.test(attr)) &&
        attrs.some((attr) => /^secure$/i.test(attr));
      this.cookies.set(name, { value, crossSite });
    }
  }

  // Apple returns by a cross-site POST, which only carries SameSite=None; Secure cookies.
  header(crossSite: boolean) {
    return [...this.cookies]
      .filter(([, cookie]) => !crossSite || cookie.crossSite)
      .map(([name, cookie]) => `${name}=${cookie.value}`)
      .join('; ');
  }

  async request(
    path: string,
    init: { method?: string; form?: Record<string, string>; crossSite?: boolean } = {},
  ) {
    const headers = new Headers({ cookie: this.header(init.crossSite ?? false) });
    let body: string | undefined;
    if (init.form) {
      headers.set('content-type', 'application/x-www-form-urlencoded');
      body = new URLSearchParams(init.form).toString();
    }
    const response = await Auth(
      new Request(`${BASE}${path}`, { method: init.method ?? 'GET', headers, body }),
      config(this.providers),
    );
    this.store(response);
    return response;
  }

  async csrfToken() {
    const response = await this.request('/csrf');
    return ((await response.json()) as { csrfToken: string }).csrfToken;
  }
}

async function sessionSubject(response: Response): Promise<string | null> {
  const header = response.headers
    .getSetCookie()
    .find((cookie) => cookie.startsWith(`${SESSION_COOKIE}=`));
  const token = header?.split(';')[0].slice(SESSION_COOKIE.length + 1);
  if (!token) return null;
  const payload = await decode({ token, secret: SECRET, salt: SESSION_COOKIE });
  return payload?.sub ?? null;
}

async function appleSignIn(input: {
  sub?: string;
  email?: string | null;
  name?: [string, string] | null;
  error?: string;
}) {
  const browser = new Browser(configuredApple());
  const start = await browser.request('/signin/apple', {
    method: 'POST',
    form: { csrfToken: await browser.csrfToken(), callbackUrl: '/' },
  });
  assert.equal(start.status, 302, `signin/apple did not redirect: ${String(loggedErrors)}`);
  const authorize = new URL(start.headers.get('location') ?? '');
  const state = authorize.searchParams.get('state');
  const nonce = authorize.searchParams.get('nonce');
  assert.ok(state && nonce, `authorize URL lacks state or nonce: ${authorize}`);

  const form: Record<string, string> = { state };
  if (input.error) {
    form.error = input.error;
  } else {
    assert.ok(input.sub, 'a completed Apple authorization needs a subject');
    form.code = fakeAppleCode({ sub: input.sub, email: input.email ?? null, nonce });
    if (input.name) {
      const [firstName, lastName] = input.name;
      form.user = JSON.stringify({ name: { firstName, lastName }, email: input.email });
    }
  }
  const callback = await browser.request('/callback/apple', {
    method: 'POST',
    form,
    crossSite: true,
  });

  return {
    status: callback.status,
    location: new URL(callback.headers.get('location') ?? '', ORIGIN),
    sessionSub: await sessionSubject(callback),
    authorize,
    startCookies: start.headers.getSetCookie(),
  };
}

type AppleResult = Awaited<ReturnType<typeof appleSignIn>>;

function landing(result: AppleResult) {
  assert.equal(result.status, 302, `callback status ${result.status}: ${String(loggedErrors)}`);
  assert.equal(result.location.origin, ORIGIN);
  return `${result.location.pathname}${result.location.search}`;
}

function assertHome(result: AppleResult) {
  assert.equal(landing(result), '/', `expected home, errors: ${String(loggedErrors)}`);
}

async function assertSignedInAs(result: AppleResult, email: string) {
  const user = await db.user.findUnique({ where: { email } });
  assert.ok(user, `no user for ${email}`);
  assert.equal(result.sessionSub, user.id, `not signed in as ${email}`);
}

async function snapshot(email: string) {
  return db.user.findUnique({ where: { email }, include: { accounts: true } });
}

async function appleAccounts() {
  return db.account.count({ where: { provider: 'apple' } });
}

async function passwordUser(email: string, verified: boolean, name = 'Ada') {
  return db.user.create({
    data: {
      email,
      name,
      password: await bcrypt.hash('password1', 4),
      emailVerified: verified ? new Date() : null,
    },
  });
}

async function oauthUser(provider: string, sub: string, email: string, name: string) {
  return db.user.create({
    data: {
      email,
      name,
      emailVerified: new Date(),
      accounts: { create: { type: 'oidc', provider, providerAccountId: sub } },
    },
  });
}

test(
  'the Apple redirect asks for name and email by form_post with state and nonce',
  { skip },
  async () => {
    const { authorize, startCookies } = await appleSignIn({ error: 'user_cancelled_authorize' });
    assert.equal(authorize.host, 'appleid.apple.com');
    assert.equal(authorize.pathname, '/auth/authorize');
    assert.equal(authorize.searchParams.get('client_id'), CLIENT_ID);
    assert.equal(authorize.searchParams.get('redirect_uri'), `${BASE}/callback/apple`);
    assert.equal(authorize.searchParams.get('response_type'), 'code');
    assert.equal(authorize.searchParams.get('scope'), 'name email');
    assert.equal(authorize.searchParams.get('response_mode'), 'form_post');
    assert.equal(authorize.searchParams.has('code_challenge'), false);
    for (const name of ['state', 'nonce']) {
      const cookie = startCookies.find((value) => value.startsWith(`__Secure-authjs.${name}=`));
      assert.match(cookie ?? '', /;\s*SameSite=None/i, name);
      assert.match(cookie ?? '', /;\s*Secure/i, name);
    }
  },
);

test('a first sign-in creates a verified account and opens the home page', { skip }, async () => {
  const result = await appleSignIn({
    sub: '001234.ada',
    email: 'ada@example.com',
    name: ['Ada', 'Lovelace'],
  });
  assertHome(result);
  await assertSignedInAs(result, 'ada@example.com');

  const user = await snapshot('ada@example.com');
  assert.ok(user);
  assert.equal(user.name, 'Ada Lovelace');
  assert.ok(user.emailVerified instanceof Date);
  assert.equal(user.password, null);
  assert.equal(user.role, 'USER');
  assert.deepEqual(
    user.accounts.map((account) => [account.provider, account.providerAccountId]),
    [['apple', '001234.ada']],
  );
  assert.equal(await db.verificationRequest.count(), 0);
});

test('the Apple email is stored in lowercase', { skip }, async () => {
  const result = await appleSignIn({
    sub: '001234.ada',
    email: 'Ada@Example.com',
    name: ['Ada', 'Lovelace'],
  });
  assertHome(result);
  assert.ok(await db.user.findUnique({ where: { email: 'ada@example.com' } }));
  assert.equal(await db.user.findUnique({ where: { email: 'Ada@Example.com' } }), null);
});

test('no name at all gives the username "Scriptural reader"', { skip }, async () => {
  const result = await appleSignIn({ sub: '001234.ada', email: 'ada@example.com', name: null });
  assertHome(result);
  await assertSignedInAs(result, 'ada@example.com');
  assert.equal((await snapshot('ada@example.com'))?.name, 'Scriptural reader');
});

test('a taken username gets the lowest free number', { skip }, async () => {
  await passwordUser('one@example.com', true, 'Ada Lovelace');
  await passwordUser('two@example.com', true, 'Ada Lovelace 2');
  const result = await appleSignIn({
    sub: '001234.ada',
    email: 'ada@example.com',
    name: ['Ada', 'Lovelace'],
  });
  assertHome(result);
  await assertSignedInAs(result, 'ada@example.com');
  assert.equal((await snapshot('ada@example.com'))?.name, 'Ada Lovelace 3');
});

test('uniqueUsername ignores longer names and other letter case', { skip }, async () => {
  await passwordUser('one@example.com', true, 'Ada Lovelace Fan');
  await passwordUser('two@example.com', true, 'ada lovelace');
  assert.equal(await uniqueUsername(db, 'Ada Lovelace'), 'Ada Lovelace');
});

test('a returning sign-in opens the existing account and changes nothing', { skip }, async () => {
  await oauthUser('apple', '001234.ada', 'ada@example.com', 'Ada Lovelace');
  const unchanged = await snapshot('ada@example.com');
  const result = await appleSignIn({
    sub: '001234.ada',
    email: 'ada@example.com',
    name: ['Augusta', 'King'],
  });
  assertHome(result);
  await assertSignedInAs(result, 'ada@example.com');
  assert.equal(await db.user.count(), 1);
  assert.equal(await appleAccounts(), 1);
  assert.deepEqual(await snapshot('ada@example.com'), unchanged);
  assert.equal(await db.verificationRequest.count(), 0);
});

test('a different email from Apple does not change the stored email', { skip }, async () => {
  await oauthUser('apple', '001234.ada', 'ada@example.com', 'Ada Lovelace');
  const unchanged = await snapshot('ada@example.com');
  const result = await appleSignIn({ sub: '001234.ada', email: 'ada.new@example.com', name: null });
  assertHome(result);
  await assertSignedInAs(result, 'ada@example.com');
  assert.equal(await db.user.findUnique({ where: { email: 'ada.new@example.com' } }), null);
  assert.deepEqual(await snapshot('ada@example.com'), unchanged);
});

test('a returning Apple user with no email still signs in', { skip }, async () => {
  await oauthUser('apple', '001234.ada', 'ada@example.com', 'Ada Lovelace');
  const result = await appleSignIn({ sub: '001234.ada', email: null, name: null });
  assertHome(result);
  await assertSignedInAs(result, 'ada@example.com');
  // Core hands signIn the stored user here, so check the gate's no-email branch directly.
  assert.equal(await appleSignInGate(db, { providerAccountId: '001234.ada', email: null }), true);
});

test('the account is found by subject, not by email', { skip }, async () => {
  await oauthUser('apple', '001234.ada', 'ada@example.com', 'Ada Lovelace');
  await oauthUser('apple', '001234.ben', 'ben@example.com', 'Ben');
  const result = await appleSignIn({ sub: '001234.ben', email: 'ada@example.com', name: null });
  assertHome(result);
  await assertSignedInAs(result, 'ben@example.com');
  assert.equal(await db.user.count(), 2);
});

test('a relay address creates a verified account with no extra step', { skip }, async () => {
  const result = await appleSignIn({ sub: '001234.ada', email: RELAY, name: ['Ada', 'Lovelace'] });
  assertHome(result);
  await assertSignedInAs(result, RELAY);
  assert.ok((await snapshot(RELAY))?.emailVerified instanceof Date);
  assert.equal(await db.verificationRequest.count(), 0);
});

test('a relay address does not match an account with the real address', { skip }, async () => {
  await passwordUser('ada@example.com', true);
  const unchanged = await snapshot('ada@example.com');
  const result = await appleSignIn({ sub: '001234.ada', email: RELAY, name: ['Ada', 'Lovelace'] });
  assertHome(result);
  await assertSignedInAs(result, RELAY);
  assert.deepEqual(await snapshot('ada@example.com'), unchanged);
});

const existingKinds: [string, () => Promise<unknown>][] = [
  ['password user with emailVerified set', () => passwordUser('ada@example.com', true)],
  ['password user with no emailVerified', () => passwordUser('ada@example.com', false)],
  ['Google user', () => oauthUser('google', 'google-ada', 'ada@example.com', 'Ada')],
  // Same identifier as the Apple sign-in, so only the provider filter tells them apart.
  [
    'Google user with the Apple subject',
    () => oauthUser('google', '001234.ada', 'ada@example.com', 'Ada'),
  ],
];

for (const [kind, seed] of existingKinds) {
  test(`an existing ${kind} is refused and left alone`, { skip }, async () => {
    await seed();
    const unchanged = await snapshot('ada@example.com');
    const result = await appleSignIn({
      sub: '001234.ada',
      email: 'ada@example.com',
      name: ['Ada', 'Lovelace'],
    });
    assert.equal(landing(result), ACCOUNT_EXISTS);
    assert.equal(result.sessionSub, null);
    assert.equal(await db.user.count(), 1);
    assert.deepEqual(await snapshot('ada@example.com'), unchanged);
    assert.equal(await appleAccounts(), 0);
  });
}

const caseRows: [string, string][] = [
  ['ada@example.com', 'ADA@example.com'],
  ['Ada@Example.com', 'ada@example.com'],
];

for (const [stored, fromApple] of caseRows) {
  test(`the refusal ignores letter case (${stored} vs ${fromApple})`, { skip }, async () => {
    await passwordUser(stored, true);
    const unchanged = await snapshot(stored);
    const result = await appleSignIn({
      sub: '001234.ada',
      email: fromApple,
      name: ['Ada', 'Lovelace'],
    });
    assert.equal(landing(result), ACCOUNT_EXISTS);
    assert.equal(result.sessionSub, null);
    assert.equal(await db.user.count(), 1);
    assert.deepEqual(await snapshot(stored), unchanged);
    assert.equal(await appleAccounts(), 0);
  });
}

for (const error of ['user_cancelled_authorize', 'invalid_request', 'server_error']) {
  test(
    `Apple error "${error}" goes to the sign-in error hop and leaves nothing`,
    { skip },
    async () => {
      const result = await appleSignIn({ error });
      assert.equal(landing(result), '/auth/signin?error=OAuthCallbackError');
      assert.equal(result.sessionSub, null);
      assert.equal(await db.user.count(), 0);
      assert.equal(await appleAccounts(), 0);
    },
  );
}

test(
  'Apple sending no email for a new subject opens the generic error page',
  { skip },
  async () => {
    const result = await appleSignIn({ sub: '001234.ada', email: null, name: ['Ada', 'Lovelace'] });
    assert.equal(landing(result), '/auth/error?error=AccessDenied');
    assert.equal(result.sessionSub, null);
    assert.equal(await db.user.count(), 0);
    assert.equal(await appleAccounts(), 0);
  },
);

test('a direct Apple request does nothing when Apple is not configured', { skip }, async () => {
  const browser = new Browser([Google({ clientId: '', clientSecret: '' })]);
  const csrfToken = await browser.csrfToken();

  for (const path of ['/signin/apple', '/callback/apple']) {
    const response = await browser.request(path, {
      method: 'POST',
      form: { csrfToken, callbackUrl: '/', code: 'anything', state: 'anything' },
    });
    assert.equal(response.status, 302, path);
    const location = new URL(response.headers.get('location') ?? '', ORIGIN);
    assert.ok(
      ['/auth/signin', '/auth/error'].includes(location.pathname),
      `${path} redirected to ${location}`,
    );
    assert.equal(await sessionSubject(response), null);
  }
  assert.equal(await db.user.count(), 0);
  assert.equal(await db.account.count(), 0);
});
