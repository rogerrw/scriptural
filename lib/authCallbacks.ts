import type { NextAuthConfig } from 'next-auth';
import type { PrismaClient } from '@prisma/client';
import { appleSignInGate } from './appleSignIn.ts';

type AuthDb = Pick<PrismaClient, 'user' | 'account'>;
type Callbacks = NonNullable<NextAuthConfig['callbacks']>;
type Events = NonNullable<NextAuthConfig['events']>;

export function signInCallback(db: AuthDb): Callbacks['signIn'] {
  return async ({ user, account }) => {
    if (!user.id) {
      return false;
    }

    if (account?.provider === 'apple') {
      return appleSignInGate(db, {
        providerAccountId: account.providerAccountId,
        email: user.email,
      });
    }

    if (account?.provider !== 'credentials') {
      return true;
    }

    const existingUser = await db.user.findUnique({
      where: { id: user.id },
      select: {
        emailVerified: true,
        viewMode: true,
        lightTheme: true,
        darkTheme: true,
      },
    });

    if (!existingUser?.emailVerified) {
      return false;
    }

    user.viewMode = existingUser.viewMode;
    user.lightTheme = existingUser.lightTheme;
    user.darkTheme = existingUser.darkTheme;

    // TODO: Add 2-factor authentication check

    return true;
  };
}

export function linkAccountEvent(db: AuthDb): Events['linkAccount'] {
  return async ({ user }) => {
    await db.user.update({
      where: {
        id: user.id,
      },
      data: { emailVerified: new Date() },
    });
  };
}
