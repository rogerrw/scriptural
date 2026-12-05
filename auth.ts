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
        session.user.theme = typeof token.theme === 'string' ? token.theme : null;
      }

      return session;
    },
    async jwt({ token }) {
      if (!token.sub) {
        // user is logged out
        return token;
      }
      const user = await getUserById(token.sub);

      if (!user) {
        return token;
      }

      token.role = user.role;
      token.theme = user.theme;
      return token;
    },
  },
  adapter: PrismaAdapter(prisma),
  session: { strategy: 'jwt' },
  ...authConfig,
});
