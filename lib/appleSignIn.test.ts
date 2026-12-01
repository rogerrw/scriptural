import assert from 'node:assert/strict';
import test from 'node:test';
import {
  appleBaseUsername,
  appleProfile,
  appleProvider,
  decideAppleSignIn,
  isAppleConfigured,
  pickUsername,
} from './appleSignIn.ts';
import { decideVerification, type Account, type World } from './verificationMail.ts';

const ACCOUNT_EXISTS = '/auth/error?error=OAuthAccountNotLinked';
const FALLBACK = 'Scriptural reader';
const NOW = 1_700_000_000_000;
const CONFIGURED = { AUTH_APPLE_ID: 'app.scriptural', AUTH_APPLE_SECRET: 'apple-secret' };

type ProfileInput = { sub: string; email?: string; user?: unknown };

function stubDb(names: string[]) {
  const findMany = async () => names.map((name) => ({ name }));
  return { user: { findMany } } as unknown as Parameters<typeof appleProfile>[0];
}

function appleUser(first: string | undefined, last: string | undefined) {
  return { name: { firstName: first, lastName: last }, email: 'ada@example.com' };
}

// The Auth.js Apple provider keeps caller settings under `options` until core merges them.
function setting(provider: object, key: string): unknown {
  const raw = provider as { options?: Record<string, unknown> } & Record<string, unknown>;
  return raw.options?.[key] ?? raw[key];
}

test('Apple is configured only when both variables are set and not blank', () => {
  assert.equal(isAppleConfigured(CONFIGURED), true);
  const rows: NodeJS.ProcessEnv[] = [
    { AUTH_APPLE_ID: '', AUTH_APPLE_SECRET: '' },
    { AUTH_APPLE_ID: 'app.scriptural', AUTH_APPLE_SECRET: '' },
    { AUTH_APPLE_ID: '', AUTH_APPLE_SECRET: 'apple-secret' },
    { AUTH_APPLE_ID: 'app.scriptural' },
    { AUTH_APPLE_SECRET: 'apple-secret' },
    { AUTH_APPLE_ID: '  ', AUTH_APPLE_SECRET: 'apple-secret' },
    { AUTH_APPLE_ID: 'app.scriptural', AUTH_APPLE_SECRET: '\t\n' },
    {},
  ];
  for (const env of rows) {
    assert.equal(isAppleConfigured(env), false, JSON.stringify(env));
    assert.equal(appleProvider(env, stubDb([])), null, JSON.stringify(env));
  }
});

test('the configured Apple provider uses the env credentials, form_post, and the app profile', async () => {
  const provider = appleProvider(CONFIGURED, stubDb(['Ada Lovelace']));
  assert.ok(provider);
  assert.equal(provider.id, 'apple');
  assert.equal(setting(provider, 'clientId'), 'app.scriptural');
  assert.equal(setting(provider, 'clientSecret'), 'apple-secret');
  const params = (provider.authorization as { params?: Record<string, string> }).params;
  assert.equal(params?.scope, 'name email');
  assert.equal(params?.response_mode, 'form_post');

  const profile = setting(provider, 'profile') as (input: ProfileInput) => Promise<unknown>;
  assert.deepEqual(
    await profile({
      sub: '001234.ada',
      email: 'ada@example.com',
      user: appleUser('Ada', 'Lovelace'),
    }),
    { id: '001234.ada', name: 'Ada Lovelace 2', email: 'ada@example.com', image: null },
  );
});

test('the base username follows the name Apple sends', () => {
  const rows: [string | undefined, string | undefined, string][] = [
    ['Ada', 'Lovelace', 'Ada Lovelace'],
    ['Ada', '', 'Ada'],
    ['', 'Lovelace', 'Lovelace'],
    ['', '', FALLBACK],
    ['Ada', undefined, 'Ada'],
    [undefined, 'Lovelace', 'Lovelace'],
    ['  Ada ', ' Lovelace ', 'Ada Lovelace'],
    ['  Ada ', ' ', 'Ada'],
    [' ', '\t', FALLBACK],
  ];
  for (const [first, last, expected] of rows) {
    assert.equal(appleBaseUsername(appleUser(first, last)), expected, `${first}/${last}`);
  }
});

test('a missing or malformed user field gives a usable name and never throws', () => {
  for (const user of [
    undefined,
    null,
    {},
    { name: null },
    { name: {} },
    { email: 'ada@example.com' },
    'not an object',
    42,
    { name: 'Ada Lovelace' },
  ]) {
    assert.equal(appleBaseUsername(user), FALLBACK, JSON.stringify(user));
  }
  assert.equal(appleBaseUsername({ name: { firstName: 42, lastName: 'Lovelace' } }), 'Lovelace');
});

test('a free base username is used as is', () => {
  assert.equal(pickUsername('Ada Lovelace', []), 'Ada Lovelace');
  assert.equal(pickUsername('Ada Lovelace', ['Ada', 'Ada Lovelace 2']), 'Ada Lovelace');
});

test('a taken username gets the lowest free number from 2', () => {
  assert.equal(pickUsername('Ada Lovelace', ['Ada Lovelace']), 'Ada Lovelace 2');
  assert.equal(pickUsername('Ada Lovelace', ['Ada Lovelace', 'Ada Lovelace 2']), 'Ada Lovelace 3');
  assert.equal(pickUsername(FALLBACK, [FALLBACK]), `${FALLBACK} 2`);
  assert.equal(pickUsername('Ada', ['Ada', 'Ada 3']), 'Ada 2');
  assert.equal(pickUsername('Ada', ['Ada', 'Ada 2', 'Ada 4']), 'Ada 3');
});

test('username matching is case-sensitive like the database index', () => {
  assert.equal(pickUsername('Ada Lovelace', ['ada lovelace']), 'Ada Lovelace');
  assert.equal(pickUsername('Ada Lovelace', ['Ada Lovelace', 'ada lovelace 2']), 'Ada Lovelace 2');
});

test('a returning Apple user signs in whatever email Apple sends', () => {
  for (const email of ['ada.new@example.com', null, undefined]) {
    assert.equal(decideAppleSignIn({ accountExists: true, email, emailTaken: false }), true);
  }
  assert.equal(
    decideAppleSignIn({ accountExists: true, email: 'ada@example.com', emailTaken: true }),
    true,
  );
});

test('a new Apple user with no email is refused with false', () => {
  for (const email of [null, undefined, '']) {
    assert.equal(decideAppleSignIn({ accountExists: false, email, emailTaken: false }), false);
  }
});

test('a new Apple user whose email has an account gets the account-exists redirect', () => {
  assert.equal(
    decideAppleSignIn({ accountExists: false, email: 'ada@example.com', emailTaken: true }),
    ACCOUNT_EXISTS,
  );
});

test('a new Apple user with a free email signs in', () => {
  assert.equal(
    decideAppleSignIn({ accountExists: false, email: 'ada@example.com', emailTaken: false }),
    true,
  );
});

test('the Apple profile has exactly id, name, email, and image', async () => {
  assert.deepEqual(
    await appleProfile(stubDb([]))({ sub: '001234.ada', email: 'ada@example.com' }),
    {
      id: '001234.ada',
      name: FALLBACK,
      email: 'ada@example.com',
      image: null,
    },
  );
  assert.deepEqual(
    await appleProfile(stubDb([]))({ sub: '001234.ada', user: appleUser('Ada', 'Lovelace') }),
    { id: '001234.ada', name: 'Ada Lovelace', email: null, image: null },
  );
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
