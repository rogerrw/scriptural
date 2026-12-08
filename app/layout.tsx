import '@/app/ui/global.css';
import type { Viewport } from 'next';
import { SessionProvider } from 'next-auth/react';
import Header from '@/app/header';
import { MobileTabBar } from '@/app/header/MobileTabBar';
import Footer from './footer';
import { auth } from '@/auth';
import { accountDarkTheme, accountLightTheme, accountViewMode, themeMarkers } from '@/lib/theme';

export const viewport: Viewport = {
  viewportFit: 'cover',
};

export default async function RootLayout({ children }: { children: React.ReactNode }) {
  const session = await auth();
  const viewMode = accountViewMode(session?.user?.viewMode ?? null);
  const activeTheme =
    viewMode === 'light'
      ? accountLightTheme(session?.user?.lightTheme ?? null)
      : accountDarkTheme(session?.user?.darkTheme ?? null);
  const markers = themeMarkers(activeTheme === 'sumi-e' ? 'light' : 'dark');
  return (
    <html lang="en" className={markers.darkClass ? 'dark' : undefined}>
      <body data-mode={markers.dataMode} className="font-mono antialiased">
        <SessionProvider session={session}>
          <div
            id="app-container"
            className="mx-auto flex h-full max-w-screen-xl flex-col gap-8 overflow-hidden bg-background"
          >
            <Header />
            <div
              id="app-body-container"
              className="mx-0 flex min-h-0 flex-1 flex-col overflow-hidden px-0 md:px-8"
            >
              {children}
            </div>
            <Footer />
            {session ? <MobileTabBar /> : null}
          </div>
        </SessionProvider>
      </body>
    </html>
  );
}
