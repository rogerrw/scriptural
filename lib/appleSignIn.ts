import Apple from 'next-auth/providers/apple';
import type { PrismaClient } from '@prisma/client';

export const APPLE_FALLBACK_USERNAME = 'Scriptural reader';
export const ACCOUNT_EXISTS_REDIRECT = '/auth/error?error=OAuthAccountNotLinked';

type AppleEnv = {
  AUTH_APPLE_ID?: string;
  AUTH_APPLE_SECRET?: string;
  [name: string]: string | undefined;
};
type AppleDb = Pick<PrismaClient, 'user' | 'account'>;

export function isAppleConfigured(env: AppleEnv): boolean {
  return !!env.AUTH_APPLE_ID?.trim() && !!env.AUTH_APPLE_SECRET?.trim();
}

// `user` is Apple's first-consent form field, which may be missing or malformed.
export function appleBaseUsername(user: unknown): string {
  const name = (user as { name?: unknown } | null | undefined)?.name;
  if (!name || typeof name !== 'object') {
    return APPLE_FALLBACK_USERNAME;
  }
  const { firstName, lastName } = name as { firstName?: unknown; lastName?: unknown };
  const parts = [firstName, lastName]
    .map((part) => (typeof part === 'string' ? part.trim() : ''))
    .filter(Boolean);
  return parts.length ? parts.join(' ') : APPLE_FALLBACK_USERNAME;
}

// Exact match, like the unique index on User.name.
export function pickUsername(base: string, taken: Iterable<string>): string {
  const names = new Set(taken);
  if (!names.has(base)) {
    return base;
  }
  let n = 2;
  while (names.has(`${base} ${n}`)) {
    n++;
  }
  return `${base} ${n}`;
}

export function decideAppleSignIn(input: {
  accountExists: boolean;
  email: string | null | undefined;
  emailTaken: boolean;
}): true | false | string {
  if (input.accountExists) {
    return true;
  }
  if (!input.email) {
    return false;
  }
  return input.emailTaken ? ACCOUNT_EXISTS_REDIRECT : true;
}

export async function uniqueUsername(db: AppleDb, base: string): Promise<string> {
  const users = await db.user.findMany({
    where: { name: { startsWith: base } },
    select: { name: true },
  });
  return pickUsername(
    base,
    users.map((user) => user.name),
  );
}

// Runs before Auth.js writes anything, so a refusal leaves the database untouched.
export async function appleSignInGate(
  db: AppleDb,
  input: { providerAccountId: string; email: string | null | undefined },
): Promise<true | false | string> {
  const account = await db.account.findUnique({
    where: {
      provider_providerAccountId: { provider: 'apple', providerAccountId: input.providerAccountId },
    },
    select: { id: true },
  });
  const accountExists = !!account;
  // The adapter's own email lookup is case-sensitive, and stored emails keep their typed case.
  const emailTaken =
    !accountExists &&
    !!input.email &&
    !!(await db.user.findFirst({
      where: { email: { equals: input.email, mode: 'insensitive' } },
      select: { id: true },
    }));
  return decideAppleSignIn({ accountExists, email: input.email, emailTaken });
}

// Must return exactly these keys: PrismaAdapter.createUser writes every key as a column.
export function appleProfile(db: AppleDb) {
  return async (profile: {
    sub: string;
    email?: string;
    user?: unknown;
  }): Promise<{ id: string; name: string; email: string | null; image: null }> => ({
    id: profile.sub,
    name: await uniqueUsername(db, appleBaseUsername(profile.user)),
    email: profile.email ?? null,
    image: null,
  });
}

export function appleProvider(env: AppleEnv, db: AppleDb): ReturnType<typeof Apple> | null {
  if (!isAppleConfigured(env)) {
    return null;
  }
  return Apple({
    clientId: env.AUTH_APPLE_ID,
    clientSecret: env.AUTH_APPLE_SECRET,
    profile: appleProfile(db),
  });
}
