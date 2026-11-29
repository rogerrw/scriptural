import assert from 'node:assert/strict';
import test from 'node:test';
import { decideVerification, type Account, type World } from './verificationMail.ts';

const ACCOUNT_EXISTS = '/auth/error?error=OAuthAccountNotLinked';
const FALLBACK = 'Scriptural reader';
const NOW = 1_700_000_000_000;

type AppleEnv = { AUTH_APPLE_ID?: string; AUTH_APPLE_SECRET?: string };

type AppleProfileInput = { sub: string; email?: string; user?: unknown };
type AppleUser = { id: string; name: string; email: string | null; image: null };

type StubDb = {
  user: { findMany: (args: unknown) => Promise<{ name: string }[]> };
};

type ProviderLike = {
  id: string;
  authorization?: { params?: Record<string, string> };
  options?: Record<string, unknown>;
  [key: string]: unknown;
};

type AppleSignInModule = {
  APPLE_FALLBACK_USERNAME: string;
  ACCOUNT_EXISTS_REDIRECT: string;
  isAppleConfigured(env: AppleEnv): boolean;
  appleBaseUsername(user: unknown): string;
  pickUsername(base: string, taken: Iterable<string>): string;
  decideAppleSignIn(input: {
    accountExists: boolean;
    email: string | null | undefined;
    emailTaken: boolean;
  }): true | false | string;
  appleProfile(db: StubDb): (profile: AppleProfileInput) => Promise<AppleUser>;
  appleProvider(env: AppleEnv, db: StubDb): ProviderLike | null;
};

async function load(): Promise<AppleSignInModule> {
  return (await import('./appleSignIn.ts')) as unknown as AppleSignInModule;
}

function stubDb(names: string[]): StubDb {
  return { user: { findMany: async () => names.map((name) => ({ name })) } };
}

function appleUser(first: string | undefined, last: string | undefined) {
  return { name: { firstName: first, lastName: last }, email: 'ada@example.com' };
}

// The Auth.js Apple provider keeps caller settings under `options` until core merges them.
function setting(provider: ProviderLike, key: string): unknown {
  return provider.options?.[key] ?? provider[key];
}

test('the exported constants match the product text', async () => {
  const apple = await load();
  assert.equal(apple.APPLE_FALLBACK_USERNAME, FALLBACK);
  assert.equal(apple.ACCOUNT_EXISTS_REDIRECT, ACCOUNT_EXISTS);
});

test('Apple is configured when both variables are set', async () => {
  const { isAppleConfigured } = await load();
  assert.equal(
    isAppleConfigured({ AUTH_APPLE_ID: 'app.scriptural', AUTH_APPLE_SECRET: 'apple-secret' }),
    true,
  );
});

test('Apple is not configured when a variable is empty or missing', async () => {
  const { isAppleConfigured } = await load();
  const rows: AppleEnv[] = [
    { AUTH_APPLE_ID: '', AUTH_APPLE_SECRET: '' },
    { AUTH_APPLE_ID: 'app.scriptural', AUTH_APPLE_SECRET: '' },
    { AUTH_APPLE_ID: '', AUTH_APPLE_SECRET: 'apple-secret' },
    { AUTH_APPLE_ID: 'app.scriptural' },
    { AUTH_APPLE_SECRET: 'apple-secret' },
    {},
  ];
  for (const env of rows) {
    assert.equal(isAppleConfigured(env), false, JSON.stringify(env));
  }
});

test('whitespace-only values do not count as configured', async () => {
  const { isAppleConfigured } = await load();
  assert.equal(
    isAppleConfigured({ AUTH_APPLE_ID: '  ', AUTH_APPLE_SECRET: 'apple-secret' }),
    false,
  );
  assert.equal(
    isAppleConfigured({ AUTH_APPLE_ID: 'app.scriptural', AUTH_APPLE_SECRET: '\t\n' }),
    false,
  );
});

test('isAppleConfigured reads a process.env-shaped object', async () => {
  const { isAppleConfigured } = await load();
  const env: NodeJS.ProcessEnv = {
    NODE_ENV: 'test',
    AUTH_APPLE_ID: 'app.scriptural',
    AUTH_APPLE_SECRET: 'apple-secret',
  };
  assert.equal(isAppleConfigured(env), true);
});

test('no Apple provider is registered when a variable is missing', async () => {
  const { appleProvider } = await load();
  const rows: AppleEnv[] = [
    { AUTH_APPLE_ID: '', AUTH_APPLE_SECRET: '' },
    { AUTH_APPLE_ID: 'app.scriptural', AUTH_APPLE_SECRET: '' },
    { AUTH_APPLE_ID: '', AUTH_APPLE_SECRET: 'apple-secret' },
    { AUTH_APPLE_ID: ' ', AUTH_APPLE_SECRET: ' ' },
    {},
  ];
  for (const env of rows) {
    assert.equal(appleProvider(env, stubDb([])), null, JSON.stringify(env));
  }
});

test('the configured Apple provider uses the env credentials and form_post', async () => {
  const { appleProvider } = await load();
  const provider = appleProvider(
    { AUTH_APPLE_ID: 'app.scriptural', AUTH_APPLE_SECRET: 'apple-secret' },
    stubDb([]),
  );
  assert.ok(provider);
  assert.equal(provider.id, 'apple');
  assert.equal(setting(provider, 'clientId'), 'app.scriptural');
  assert.equal(setting(provider, 'clientSecret'), 'apple-secret');
  assert.equal(provider.authorization?.params?.scope, 'name email');
  assert.equal(provider.authorization?.params?.response_mode, 'form_post');
});

test('the configured Apple provider maps profiles with the app rules, not the default', async () => {
  const { appleProvider } = await load();
  const provider = appleProvider(
    { AUTH_APPLE_ID: 'app.scriptural', AUTH_APPLE_SECRET: 'apple-secret' },
    stubDb(['Ada Lovelace']),
  );
  assert.ok(provider);
  const profile = setting(provider, 'profile') as (input: AppleProfileInput) => Promise<AppleUser>;
  assert.equal(typeof profile, 'function');
  const user = await profile({
    sub: '001234.ada',
    email: 'ada@example.com',
    user: appleUser('Ada', 'Lovelace'),
  });
  assert.deepEqual(user, {
    id: '001234.ada',
    name: 'Ada Lovelace 2',
    email: 'ada@example.com',
    image: null,
  });
});

test('the base username follows the name Apple sends', async () => {
  const { appleBaseUsername } = await load();
  const rows: [string, string, string][] = [
    ['Ada', 'Lovelace', 'Ada Lovelace'],
    ['Ada', '', 'Ada'],
    ['', 'Lovelace', 'Lovelace'],
    ['', '', FALLBACK],
  ];
  for (const [first, last, expected] of rows) {
    assert.equal(appleBaseUsername(appleUser(first, last)), expected, `${first}/${last}`);
  }
});

test('no name at all gives the fallback username', async () => {
  const { appleBaseUsername } = await load();
  for (const user of [
    undefined,
    null,
    {},
    { name: null },
    { name: {} },
    { email: 'ada@example.com' },
  ]) {
    assert.equal(appleBaseUsername(user), FALLBACK, JSON.stringify(user));
  }
});

test('missing name parts are dropped', async () => {
  const { appleBaseUsername } = await load();
  assert.equal(appleBaseUsername(appleUser('Ada', undefined)), 'Ada');
  assert.equal(appleBaseUsername(appleUser(undefined, 'Lovelace')), 'Lovelace');
  assert.equal(appleBaseUsername({ name: { firstName: 'Ada' } }), 'Ada');
});

test('name parts are trimmed and whitespace-only parts are dropped', async () => {
  const { appleBaseUsername } = await load();
  assert.equal(appleBaseUsername(appleUser('  Ada ', ' Lovelace ')), 'Ada Lovelace');
  assert.equal(appleBaseUsername(appleUser('  Ada ', ' ')), 'Ada');
  assert.equal(appleBaseUsername(appleUser(' ', '\t')), FALLBACK);
});

test('a malformed user field never throws and gives a usable name', async () => {
  const { appleBaseUsername } = await load();
  assert.equal(appleBaseUsername('not an object'), FALLBACK);
  assert.equal(appleBaseUsername(42), FALLBACK);
  assert.equal(appleBaseUsername({ name: 'Ada Lovelace' }), FALLBACK);
  assert.equal(appleBaseUsername({ name: { firstName: 42, lastName: 'Lovelace' } }), 'Lovelace');
});

test('a free base username is used as is', async () => {
  const { pickUsername } = await load();
  assert.equal(pickUsername('Ada Lovelace', []), 'Ada Lovelace');
  assert.equal(pickUsername('Ada Lovelace', ['Ada', 'Ada Lovelace 2']), 'Ada Lovelace');
});

test('a taken username gets the lowest free number from 2', async () => {
  const { pickUsername } = await load();
  assert.equal(pickUsername('Ada Lovelace', ['Ada Lovelace']), 'Ada Lovelace 2');
  assert.equal(pickUsername('Ada Lovelace', ['Ada Lovelace', 'Ada Lovelace 2']), 'Ada Lovelace 3');
  assert.equal(pickUsername(FALLBACK, [FALLBACK]), `${FALLBACK} 2`);
});

test('a gap in the numbers is filled first', async () => {
  const { pickUsername } = await load();
  assert.equal(pickUsername('Ada', ['Ada', 'Ada 3']), 'Ada 2');
  assert.equal(pickUsername('Ada', ['Ada', 'Ada 2', 'Ada 4']), 'Ada 3');
});

test('username matching is case-sensitive like the database index', async () => {
  const { pickUsername } = await load();
  assert.equal(pickUsername('Ada Lovelace', ['ada lovelace']), 'Ada Lovelace');
  assert.equal(pickUsername('Ada Lovelace', ['Ada Lovelace', 'ada lovelace 2']), 'Ada Lovelace 2');
});

test('pickUsername accepts any iterable of taken names', async () => {
  const { pickUsername } = await load();
  assert.equal(pickUsername('Ada', new Set(['Ada'])), 'Ada 2');
  function* taken() {
    yield 'Ada';
    yield 'Ada 2';
  }
  assert.equal(pickUsername('Ada', taken()), 'Ada 3');
});

test('a returning Apple user signs in whatever email Apple sends', async () => {
  const { decideAppleSignIn } = await load();
  assert.equal(
    decideAppleSignIn({ accountExists: true, email: 'ada.new@example.com', emailTaken: false }),
    true,
  );
  assert.equal(
    decideAppleSignIn({ accountExists: true, email: 'ada@example.com', emailTaken: true }),
    true,
  );
});

test('a returning Apple user signs in even with no email', async () => {
  const { decideAppleSignIn } = await load();
  assert.equal(decideAppleSignIn({ accountExists: true, email: null, emailTaken: false }), true);
  assert.equal(
    decideAppleSignIn({ accountExists: true, email: undefined, emailTaken: false }),
    true,
  );
});

test('a new Apple user with no email is refused with false', async () => {
  const { decideAppleSignIn } = await load();
  assert.equal(decideAppleSignIn({ accountExists: false, email: null, emailTaken: false }), false);
  assert.equal(
    decideAppleSignIn({ accountExists: false, email: undefined, emailTaken: false }),
    false,
  );
  assert.equal(decideAppleSignIn({ accountExists: false, email: '', emailTaken: false }), false);
});

test('a new Apple user whose email has an account gets the account-exists redirect', async () => {
  const { decideAppleSignIn } = await load();
  assert.equal(
    decideAppleSignIn({ accountExists: false, email: 'ada@example.com', emailTaken: true }),
    ACCOUNT_EXISTS,
  );
});

test('a new Apple user with a free email signs in', async () => {
  const { decideAppleSignIn } = await load();
  assert.equal(
    decideAppleSignIn({ accountExists: false, email: 'ada@example.com', emailTaken: false }),
    true,
  );
});

test('a free relay address signs in even when the real address has an account', async () => {
  const { decideAppleSignIn } = await load();
  assert.equal(
    decideAppleSignIn({
      accountExists: false,
      email: 'x7k2q9m4ab@privaterelay.appleid.com',
      emailTaken: false,
    }),
    true,
  );
});

test('the Apple profile has exactly id, name, email, and image', async () => {
  const { appleProfile } = await load();
  const user = await appleProfile(stubDb(['Ada Lovelace']))({
    sub: '001234.ada',
    email: 'ada@example.com',
    user: appleUser('Ada', 'Lovelace'),
  });
  assert.deepEqual(user, {
    id: '001234.ada',
    name: 'Ada Lovelace 2',
    email: 'ada@example.com',
    image: null,
  });
  assert.deepEqual(Object.keys(user).sort(), ['email', 'id', 'image', 'name']);
});

test('the Apple profile uses the fallback name when Apple sends none', async () => {
  const { appleProfile } = await load();
  const user = await appleProfile(stubDb([]))({ sub: '001234.ada', email: 'ada@example.com' });
  assert.deepEqual(user, {
    id: '001234.ada',
    name: FALLBACK,
    email: 'ada@example.com',
    image: null,
  });
});

test('the Apple profile with no email returns email null and still has four keys', async () => {
  const { appleProfile } = await load();
  const user = await appleProfile(stubDb([]))({
    sub: '001234.ada',
    user: { name: { firstName: 'Ada', lastName: 'Lovelace' } },
  });
  assert.deepEqual(user, { id: '001234.ada', name: 'Ada Lovelace', email: null, image: null });
  assert.deepEqual(Object.keys(user).sort(), ['email', 'id', 'image', 'name']);
});

function appleWorld(): World {
  const apple: Account = {
    email: 'ada@example.com',
    name: 'Ada Lovelace',
    password: null,
    emailVerified: NOW,
  };
  return { users: [apple], tokens: [], messages: [] };
}

test('the sign-in form refuses an Apple user and records no message', () => {
  const decision = decideVerification(
    appleWorld(),
    { kind: 'sign-in', email: 'ada@example.com', passwordMatches: false, send: 'accepted' },
    NOW,
  );
  assert.equal(decision.error, 'Invalid credentials');
  assert.equal(decision.signedIn, false);
  assert.deepEqual(decision.world.messages, []);
  assert.deepEqual(decision.world.tokens, []);
});

test('the register form refuses an Apple email and adds no password', () => {
  const decision = decideVerification(
    appleWorld(),
    {
      kind: 'register',
      email: 'ada@example.com',
      name: 'Someone',
      password: 'password1',
      send: 'accepted',
    },
    NOW,
  );
  assert.equal(decision.error, 'Email already in use');
  assert.equal(decision.signedIn, false);
  assert.equal(decision.world.users.length, 1);
  assert.equal(decision.world.users[0].password, null);
  assert.deepEqual(decision.world.messages, []);
  assert.deepEqual(decision.world.tokens, []);
});
