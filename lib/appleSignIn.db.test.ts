import assert from 'node:assert/strict';
import test, { after, before, beforeEach } from 'node:test';
import { PrismaClient } from '@prisma/client';

const url = process.env.TEST_POSTGRES_URL;
const skip = !url && 'TEST_POSTGRES_URL not set';
const ACCOUNT_EXISTS = '/auth/error?error=OAuthAccountNotLinked';
const HASH = '$2a$10$abcdefghijklmnopqrstuuJ3E5Z3Jb2W8p1zQ6Lq3vVb7Xh0T9yUe';

type AppleSignInModule = {
  appleSignInGate(
    db: PrismaClient,
    input: { providerAccountId: string; email: string | null | undefined },
  ): Promise<true | false | string>;
  uniqueUsername(db: PrismaClient, base: string): Promise<string>;
  appleProfile(db: PrismaClient): (profile: {
    sub: string;
    email?: string;
    user?: unknown;
  }) => Promise<{
    id: string;
    name: string;
    email: string | null;
    image: null;
  }>;
};

async function load(): Promise<AppleSignInModule> {
  return (await import('./appleSignIn.ts')) as unknown as AppleSignInModule;
}

let db: PrismaClient;

before(async () => {
  if (!url) return;
  assert.ok(
    new URL(url).pathname.endsWith('_test'),
    `refusing to wipe a non-test database: ${url}`,
  );
  db = new PrismaClient({ datasourceUrl: url });
});

beforeEach(async () => {
  if (!url) return;
  await db.$executeRawUnsafe(
    'TRUNCATE users, accounts, verification_requests RESTART IDENTITY CASCADE',
  );
});

after(async () => {
  await db?.$disconnect();
});

async function passwordUser(email: string, name: string, verified: boolean) {
  return db.user.create({
    data: { email, name, password: HASH, emailVerified: verified ? new Date() : null },
  });
}

async function oauthUser(provider: string, providerAccountId: string, email: string, name: string) {
  return db.user.create({
    data: {
      email,
      name,
      password: null,
      emailVerified: new Date(),
      accounts: { create: { type: 'oidc', provider, providerAccountId } },
    },
  });
}

async function counts() {
  return {
    users: await db.user.count(),
    accounts: await db.account.count(),
    tokens: await db.verificationRequest.count(),
  };
}

const existingKinds: [string, () => Promise<unknown>][] = [
  ['password user with emailVerified set', () => passwordUser('ada@example.com', 'Ada', true)],
  ['password user with no emailVerified', () => passwordUser('ada@example.com', 'Ada', false)],
  ['Google user', () => oauthUser('google', 'google-ada', 'ada@example.com', 'Ada')],
];

for (const [kind, seed] of existingKinds) {
  test(`the gate refuses a new Apple email owned by a ${kind}`, { skip }, async () => {
    const { appleSignInGate } = await load();
    await seed();
    const snapshot = await counts();
    const result = await appleSignInGate(db, {
      providerAccountId: '001234.ada',
      email: 'ada@example.com',
    });
    assert.equal(result, ACCOUNT_EXISTS);
    assert.deepEqual(await counts(), snapshot);
  });
}

test('the gate refuses when the stored email differs only in case', { skip }, async () => {
  const { appleSignInGate } = await load();
  await passwordUser('Ada@Example.com', 'Ada', true);
  assert.equal(
    await appleSignInGate(db, { providerAccountId: '001234.ada', email: 'ada@example.com' }),
    ACCOUNT_EXISTS,
  );
});

test('the gate refuses when the Apple email differs only in case', { skip }, async () => {
  const { appleSignInGate } = await load();
  await passwordUser('ada@example.com', 'Ada', true);
  assert.equal(
    await appleSignInGate(db, { providerAccountId: '001234.ada', email: 'ADA@example.com' }),
    ACCOUNT_EXISTS,
  );
});

test('the gate allows a relay address when the real address has an account', { skip }, async () => {
  const { appleSignInGate } = await load();
  await passwordUser('ada@example.com', 'Ada', true);
  assert.equal(
    await appleSignInGate(db, {
      providerAccountId: '001234.ada',
      email: 'x7k2q9m4ab@privaterelay.appleid.com',
    }),
    true,
  );
});

test('the gate allows a new Apple user with a free email', { skip }, async () => {
  const { appleSignInGate } = await load();
  await passwordUser('ben@example.com', 'Ben', true);
  assert.equal(
    await appleSignInGate(db, { providerAccountId: '001234.ada', email: 'ada@example.com' }),
    true,
  );
});

test('the gate finds a returning Apple user by subject, not by email', { skip }, async () => {
  const { appleSignInGate } = await load();
  await oauthUser('apple', '001234.ben', 'ben@example.com', 'Ben');
  await passwordUser('ada@example.com', 'Ada', true);
  assert.equal(
    await appleSignInGate(db, { providerAccountId: '001234.ben', email: 'ada@example.com' }),
    true,
  );
});

test('the gate allows a returning Apple user with no email', { skip }, async () => {
  const { appleSignInGate } = await load();
  await oauthUser('apple', '001234.ada', 'ada@example.com', 'Ada');
  assert.equal(
    await appleSignInGate(db, { providerAccountId: '001234.ada', email: undefined }),
    true,
  );
  assert.equal(await appleSignInGate(db, { providerAccountId: '001234.ada', email: null }), true);
});

test('the gate refuses a new Apple user with no email', { skip }, async () => {
  const { appleSignInGate } = await load();
  assert.equal(
    await appleSignInGate(db, { providerAccountId: '001234.ada', email: undefined }),
    false,
  );
  assert.equal(await appleSignInGate(db, { providerAccountId: '001234.ada', email: null }), false);
});

test('a Google account with the same id is not an Apple account', { skip }, async () => {
  const { appleSignInGate } = await load();
  await oauthUser('google', '001234.ada', 'ada@example.com', 'Ada');
  assert.equal(
    await appleSignInGate(db, { providerAccountId: '001234.ada', email: 'ada@example.com' }),
    ACCOUNT_EXISTS,
  );
});

test('uniqueUsername returns the base when it is free', { skip }, async () => {
  const { uniqueUsername } = await load();
  await passwordUser('ben@example.com', 'Ada Lovelace Fan', true);
  assert.equal(await uniqueUsername(db, 'Ada Lovelace'), 'Ada Lovelace');
});

test('uniqueUsername picks the lowest free number', { skip }, async () => {
  const { uniqueUsername } = await load();
  await passwordUser('one@example.com', 'Ada Lovelace', true);
  await passwordUser('two@example.com', 'Ada Lovelace 2', true);
  assert.equal(await uniqueUsername(db, 'Ada Lovelace'), 'Ada Lovelace 3');
});

test('uniqueUsername numbers a taken fallback name', { skip }, async () => {
  const { uniqueUsername } = await load();
  await passwordUser('one@example.com', 'Scriptural reader', true);
  assert.equal(await uniqueUsername(db, 'Scriptural reader'), 'Scriptural reader 2');
});

test('uniqueUsername treats names as case-sensitive like the unique index', { skip }, async () => {
  const { uniqueUsername } = await load();
  await passwordUser('one@example.com', 'ada lovelace', true);
  assert.equal(await uniqueUsername(db, 'Ada Lovelace'), 'Ada Lovelace');
});

test('the Apple profile reads a free username and writes nothing', { skip }, async () => {
  const { appleProfile } = await load();
  await passwordUser('one@example.com', 'Ada Lovelace', true);
  const snapshot = await counts();
  const user = await appleProfile(db)({
    sub: '001234.ada',
    email: 'ada@example.com',
    user: { name: { firstName: 'Ada', lastName: 'Lovelace' }, email: 'ada@example.com' },
  });
  assert.deepEqual(user, {
    id: '001234.ada',
    name: 'Ada Lovelace 2',
    email: 'ada@example.com',
    image: null,
  });
  assert.deepEqual(await counts(), snapshot);
});
