import { type UserRole } from '@prisma/client';
import NextAuth, { type DefaultSession } from 'next-auth';

export type ExtendedUser = DefaultSession['user'] & {
  role: UserRole;
  viewMode: string | null;
  lightTheme: string | null;
  darkTheme: string | null;
};

declare module 'next-auth' {
  /**
   * Returned by `useSession`, `getSession` and received as a prop on the `SessionProvider` React Context
   */
  interface User {
    viewMode?: string | null;
    lightTheme?: string | null;
    darkTheme?: string | null;
  }

  interface Session {
    user: ExtendedUser;
  }
}

declare module 'next-auth/jwt' {
  interface JWT {
    viewMode?: string | null;
    lightTheme?: string | null;
    darkTheme?: string | null;
  }
}
