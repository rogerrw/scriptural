import assert from 'node:assert/strict';
import test, { after, before, beforeEach } from 'node:test';
import { Auth, type AuthConfig } from '@auth/core';
import { decode } from '@auth/core/jwt';
import Google from '@auth/core/providers/google';
import { PrismaAdapter } from '@auth/prisma-adapter';
import { PrismaClient } from '@prisma/client';
import bcrypt from 'bcryptjs';
import { fakeAppleCode, installFakeApple } from '../scripts/fake-apple.mjs';

const url = process.env.TEST_POSTGRES_URL;
const skip = !url && 'TEST_POSTGRES_URL not set';

const ORIGIN = 'https://scriptural.test';
const BASE = `${ORIGIN}/api/auth`;
const SECRET = 'apple-flow-test-secret-at-least-32-characters';
const SESSION_COOKIE = '__Secure-authjs.session-token';
const CLIENT_ID = 'app.scriptural.test';
const APPLE_ENV = { AUTH_APPLE_ID: CLIENT_ID, AUTH_APPLE_SECRET: 'fake' };
const ACCOUNT_EXISTS = '/auth/error?error=OAuthAccountNotLinked';
const RELAY = 'x7k2q9m4ab@privaterelay.appleid.com';

type Provider = NonNullable<AuthConfig['providers']>[number];

type AppleSignInModule = {
  appleProvider(
    env: { AUTH_APPLE_ID?: string; AUTH_APPLE_SECRET?: string },
    db: PrismaClient,
  ): Provider | null;
  appleSignInGate(
    db: PrismaClient,
    input: { providerAccountId: string; email: string | null | undefined },
  ): Promise<true | false | string>;
};

async function load(): Promise<AppleSignInModule> {
  return (await import('./appleSignIn.ts')) as unknown as AppleSignInModule;
}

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

// Mirrors auth.ts: same pages, JWT sessions, Prisma adapter, the Apple branch of signIn,
// and the linkAccount event that marks OAuth users verified.
async function config(providers?: Provider[]): Promise<AuthConfig> {
  const { appleProvider, appleSignInGate } = await load();
  let list = providers;
  if (!list) {
    const apple = appleProvider(APPLE_ENV, db);
    assert.ok(apple, 'appleProvider returned null for a configured env');
    list = [apple];
  }
  return {
    basePath: '/api/auth',
    secret: SECRET,
    trustHost: true,
    session: { strategy: 'jwt' },
    pages: { signIn: '/auth/signin', error: '/auth/error' },
    adapter: PrismaAdapter(db),
    providers: list,
    logger: {
      error: (error) => loggedErrors.push(error),
      warn: () => {},
      debug: () => {},
    },
    events: {
      async linkAccount({ user }) {
        await db.user.update({ where: { id: user.id }, data: { emailVerified: new Date() } });
      },
    },
    callbacks: {
      async signIn({ user, account }) {
        if (!user.id) return false;
        if (account?.provider === 'apple') {
          return appleSignInGate(db, {
            providerAccountId: account.providerAccountId,
            email: user.email,
          });
        }
        return true;
      },
    },
  };
}

type StoredCookie = { value: string; crossSite: boolean };

class Browser {
  cookies = new Map<string, StoredCookie>();
  providers: Provider[] | undefined;

  constructor(providers?: Provider[]) {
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
      await config(this.providers),
    );
    this.store(response);
    return response;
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

type AppleResult = {
  status: number;
  location: URL;
  sessionSub: string | null;
  authorize: URL;
  stateCookie: string;
  nonceCookie: string;
};

async function appleSignIn(input: {
  sub?: string;
  email?: string | null;
  name?: [string, string] | null;
  error?: string;
}): Promise<AppleResult> {
  const browser = new Browser();
  const csrf = await browser.request('/csrf');
  const { csrfToken } = (await csrf.json()) as { csrfToken: string };

  const start = await browser.request('/signin/apple', {
    method: 'POST',
    form: { csrfToken, callbackUrl: '/' },
  });
  const startCookies = start.headers.getSetCookie();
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
    stateCookie: startCookies.find((cookie) => cookie.startsWith('__Secure-authjs.state=')) ?? '',
    nonceCookie: startCookies.find((cookie) => cookie.startsWith('__Secure-authjs.nonce=')) ?? '',
  };
}

function landing(result: AppleResult) {
  assert.equal(result.status, 302, `callback status ${result.status}: ${String(loggedErrors)}`);
  assert.equal(result.location.origin, ORIGIN);
  return `${result.location.pathname}${result.location.search}`;
}

function assertHome(result: AppleResult) {
  assert.equal(landing(result), '/', `expected home, errors: ${String(loggedErrors)}`);
}

async function userId(email: string) {
  const user = await db.user.findUnique({ where: { email } });
  assert.ok(user, `no user for ${email}`);
  return user.id;
}

async function assertSignedInAs(result: AppleResult, email: string) {
  assert.equal(result.sessionSub, await userId(email), `not signed in as ${email}`);
}

async function snapshot(email: string) {
  return db.user.findUnique({ where: { email }, include: { accounts: true } });
}

async function appleAccounts() {
  return db.account.count({ where: { provider: 'apple' } });
}

async function tokensFor(email: string) {
  return db.verificationRequest.count({ where: { identifier: email } });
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
    const result = await appleSignIn({ error: 'user_cancelled_authorize' });
    const { authorize } = result;
    assert.equal(authorize.host, 'appleid.apple.com');
    assert.equal(authorize.pathname, '/auth/authorize');
    assert.equal(authorize.searchParams.get('client_id'), CLIENT_ID);
    assert.equal(authorize.searchParams.get('redirect_uri'), `${BASE}/callback/apple`);
    assert.equal(authorize.searchParams.get('response_type'), 'code');
    assert.equal(authorize.searchParams.get('scope'), 'name email');
    assert.equal(authorize.searchParams.get('response_mode'), 'form_post');
    assert.equal(authorize.searchParams.has('code_challenge'), false);
    for (const cookie of [result.stateCookie, result.nonceCookie]) {
      assert.match(cookie, /;\s*SameSite=None/i);
      assert.match(cookie, /;\s*Secure/i);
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
  assert.equal(await tokensFor('ada@example.com'), 0);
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

const nameRows: [string, string, string][] = [
  ['Ada', '', 'Ada'],
  ['', 'Lovelace', 'Lovelace'],
  ['', '', 'Scriptural reader'],
];

for (const [first, last, username] of nameRows) {
  test(`name "${first}" "${last}" gives the username "${username}"`, { skip }, async () => {
    const result = await appleSignIn({
      sub: '001234.ada',
      email: 'ada@example.com',
      name: [first, last],
    });
    assertHome(result);
    await assertSignedInAs(result, 'ada@example.com');
    assert.equal((await snapshot('ada@example.com'))?.name, username);
  });
}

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

test('a taken fallback username gets a number too', { skip }, async () => {
  await passwordUser('one@example.com', true, 'Scriptural reader');
  const result = await appleSignIn({ sub: '001234.ada', email: 'ada@example.com', name: null });
  assertHome(result);
  await assertSignedInAs(result, 'ada@example.com');
  assert.equal((await snapshot('ada@example.com'))?.name, 'Scriptural reader 2');
});

test('a returning sign-in opens the existing account and changes nothing', { skip }, async () => {
  await oauthUser('apple', '001234.ada', 'ada@example.com', 'Ada Lovelace');
  const unchanged = await snapshot('ada@example.com');
  const result = await appleSignIn({ sub: '001234.ada', email: 'ada@example.com', name: null });
  assertHome(result);
  await assertSignedInAs(result, 'ada@example.com');
  assert.equal(await db.user.count({ where: { email: 'ada@example.com' } }), 1);
  assert.equal(await appleAccounts(), 1);
  assert.deepEqual(await snapshot('ada@example.com'), unchanged);
  assert.equal(await db.verificationRequest.count(), 0);
});

test('a name sent again does not change the username', { skip }, async () => {
  await oauthUser('apple', '001234.ada', 'ada@example.com', 'Ada Lovelace');
  const result = await appleSignIn({
    sub: '001234.ada',
    email: 'ada@example.com',
    name: ['Augusta', 'King'],
  });
  assertHome(result);
  await assertSignedInAs(result, 'ada@example.com');
  assert.equal((await snapshot('ada@example.com'))?.name, 'Ada Lovelace');
  assert.equal(await db.user.count(), 1);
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
});

test('the account is found by subject, not by email', { skip }, async () => {
  await oauthUser('apple', '001234.ada', 'ada@example.com', 'Ada Lovelace');
  await oauthUser('apple', '001234.ben', 'ben@example.com', 'Ben');
  const result = await appleSignIn({ sub: '001234.ben', email: 'ada@example.com', name: null });
  assertHome(result);
  await assertSignedInAs(result, 'ben@example.com');
  assert.notEqual(result.sessionSub, await userId('ada@example.com'));
  assert.equal(await db.user.count(), 2);
});

test('a relay address creates a verified account with no extra step', { skip }, async () => {
  const result = await appleSignIn({ sub: '001234.ada', email: RELAY, name: ['Ada', 'Lovelace'] });
  assertHome(result);
  await assertSignedInAs(result, RELAY);
  const user = await snapshot(RELAY);
  assert.ok(user?.emailVerified instanceof Date);
  assert.equal(await db.verificationRequest.count(), 0);
});

test('a relay address does not match an account with the real address', { skip }, async () => {
  await passwordUser('ada@example.com', true);
  const unchanged = await snapshot('ada@example.com');
  const result = await appleSignIn({ sub: '001234.ada', email: RELAY, name: ['Ada', 'Lovelace'] });
  assertHome(result);
  await assertSignedInAs(result, RELAY);
  assert.deepEqual(await snapshot('ada@example.com'), unchanged);
  assert.equal(unchanged?.accounts.length, 0);
});

const existingKinds: [string, () => Promise<unknown>][] = [
  ['password user with emailVerified set', () => passwordUser('ada@example.com', true)],
  ['password user with no emailVerified', () => passwordUser('ada@example.com', false)],
  ['Google user', () => oauthUser('google', 'google-ada', 'ada@example.com', 'Ada')],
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
    assert.equal(await db.user.count({ where: { email: 'ada@example.com' } }), 1);
    assert.equal(await db.user.count(), 1);
    assert.deepEqual(await snapshot('ada@example.com'), unchanged);
    assert.equal(await appleAccounts(), 0);
  });
}

test('the refusal ignores letter case in the Apple email', { skip }, async () => {
  await passwordUser('ada@example.com', true);
  const result = await appleSignIn({
    sub: '001234.ada',
    email: 'ADA@example.com',
    name: ['Ada', 'Lovelace'],
  });
  assert.equal(landing(result), ACCOUNT_EXISTS);
  assert.equal(result.sessionSub, null);
  assert.equal(await db.user.count(), 1);
  assert.equal(await appleAccounts(), 0);
});

test('the refusal ignores letter case in the stored email', { skip }, async () => {
  await passwordUser('Ada@Example.com', true);
  const unchanged = await snapshot('Ada@Example.com');
  const result = await appleSignIn({
    sub: '001234.ada',
    email: 'ada@example.com',
    name: ['Ada', 'Lovelace'],
  });
  assert.equal(landing(result), ACCOUNT_EXISTS);
  assert.equal(result.sessionSub, null);
  assert.equal(await db.user.count(), 1);
  assert.deepEqual(await snapshot('Ada@Example.com'), unchanged);
  assert.equal(await appleAccounts(), 0);
});

test('the password still works after a refusal', { skip }, async () => {
  await passwordUser('ada@example.com', true);
  const result = await appleSignIn({
    sub: '001234.ada',
    email: 'ada@example.com',
    name: ['Ada', 'Lovelace'],
  });
  assert.equal(landing(result), ACCOUNT_EXISTS);
  const user = await snapshot('ada@example.com');
  assert.ok(user?.password);
  assert.equal(await bcrypt.compare('password1', user.password), true);
  assert.ok(user.emailVerified instanceof Date);
  assert.equal(user.accounts.length, 0);
});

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
  const { appleProvider } = await load();
  const apple = appleProvider({ AUTH_APPLE_ID: '', AUTH_APPLE_SECRET: '' }, db);
  assert.equal(apple, null);
  const providers: Provider[] = [Google({ clientId: '', clientSecret: '' })];
  const browser = new Browser(providers);
  const { csrfToken } = (await (await browser.request('/csrf')).json()) as { csrfToken: string };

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
