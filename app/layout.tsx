import '@/app/ui/global.css';
import type { Viewport } from 'next';
import { SessionProvider } from 'next-auth/react';
import Header from '@/app/header';
import { MobileTabBar } from '@/app/header/MobileTabBar';
import { ScrollArea } from '@/component-library/scroll-area';
import { Toaster } from '@/component-library/toast';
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
            className="mx-auto flex h-full max-w-screen-xl flex-col overflow-hidden bg-background md:gap-8"
          >
            <Header />
            <ScrollArea
              id="app-body-container"
              type="auto"
              className="min-h-0 flex-1 [&_[data-radix-scroll-area-viewport]>div]:!block [&_[data-radix-scroll-area-viewport]>div]:!h-full [&_[data-radix-scroll-area-viewport]>div]:!min-h-full [&_[data-radix-scroll-area-viewport]>div]:!w-full [&_[data-radix-scroll-area-viewport]>div]:!min-w-0"
            >
              <div className="grid min-h-full pb-8 [grid-template-rows:minmax(auto,1fr)]">
                <div className="h-full min-h-full px-4 md:px-8">{children}</div>
              </div>
            </ScrollArea>
            <Footer />
            {session ? <MobileTabBar /> : null}
          </div>
          <Toaster aboveTabBar={session != null} />
        </SessionProvider>
      </body>
    </html>
  );
}
