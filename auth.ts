import NextAuth from 'next-auth';
import { PrismaAdapter } from '@auth/prisma-adapter';
import { type UserRole } from '@prisma/client';
import authConfig from '@/auth.config';
import { getUserById } from '@/data/user';
import { linkAccountEvent, signInCallback } from '@/lib/authCallbacks';
import prisma from '@/prisma';

export const {
  auth,
  handlers: { GET, POST },
  signIn,
  signOut,
} = NextAuth({
  pages: {
    signIn: '/auth/signin',
    error: '/auth/error',
  },
  events: {
    linkAccount: linkAccountEvent(prisma),
  },
  callbacks: {
    signIn: signInCallback(prisma),
    async session({ token, session }) {
      if (session.user && token.sub) {
        session.user.id = token.sub;
      }

      if (session.user && token.role) {
        session.user.role = token.role as UserRole;
      }

      if (session.user) {
        session.user.viewMode = typeof token.viewMode === 'string' ? token.viewMode : null;
        session.user.lightTheme = typeof token.lightTheme === 'string' ? token.lightTheme : null;
        session.user.darkTheme = typeof token.darkTheme === 'string' ? token.darkTheme : null;
        session.user.image = typeof token.picture === 'string' ? token.picture : null;
      }

      return session;
    },
    async jwt({ token, user }) {
      if (user) {
        token.viewMode = typeof user.viewMode === 'string' ? user.viewMode : null;
        token.lightTheme = typeof user.lightTheme === 'string' ? user.lightTheme : null;
        token.darkTheme = typeof user.darkTheme === 'string' ? user.darkTheme : null;
      }

      if (!token.sub) {
        return token;
      }
      const stored = await getUserById(token.sub);

      if (!stored) {
        return token;
      }

      token.role = stored.role;
      token.viewMode = stored.viewMode;
      token.lightTheme = stored.lightTheme;
      token.darkTheme = stored.darkTheme;
      token.picture = stored.image;
      return token;
    },
  },
  adapter: PrismaAdapter(prisma),
  session: { strategy: 'jwt' },
  ...authConfig,
});
