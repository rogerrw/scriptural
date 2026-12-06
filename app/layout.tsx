import '@/app/ui/global.css';
import { SessionProvider } from 'next-auth/react';
import Header from '@/app/header';
import Footer from './footer';
import { auth } from '@/auth';
import { accountViewMode, themeMarkers } from '@/lib/theme';

export default async function RootLayout({ children }: { children: React.ReactNode }) {
  const session = await auth();
  const markers = themeMarkers(accountViewMode(session?.user?.viewMode ?? null));
  return (
    <html lang="en" className={markers.darkClass ? 'dark' : undefined}>
      <body data-mode={markers.dataMode} className="font-mono antialiased">
        <SessionProvider session={session}>
          <div
            id="app-container"
            className="mx-auto flex max-h-full min-h-full max-w-screen-xl flex-col gap-8 bg-background"
          >
            <Header />
            <div id="app-body-container" className="mx-0 flex-grow px-0 md:mx-8 md:px-8">
              {children}
            </div>
            <Footer />
          </div>
        </SessionProvider>
      </body>
    </html>
  );
}
