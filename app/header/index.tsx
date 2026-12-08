import { auth } from '@/auth';
import Link from 'next/link';

import { Logo } from './Logo';
import { MobileProfileButton } from './ProfileButton';
import { DesktopDailyReview, DesktopHeaderActions, MobileHeaderMenu } from './PrivateHeaderActions';

const Header = async () => {
  const session = await auth();

  return (
    <header className="fadein relative flex min-h-20 shrink-0 items-center p-4 md:px-8 md:pb-8 md:pt-8">
      <MobileHeaderMenu signedIn={!!session} />
      {session ? <DesktopDailyReview /> : null}
      <Link
        href="/"
        aria-label="Scriptural Logo"
        className="absolute left-1/2 top-1/2 z-0 -translate-x-1/2 -translate-y-1/2 text-foreground"
      >
        <Logo className="h-8 w-auto md:h-12" />
      </Link>
      {session ? (
        <MobileProfileButton name={session.user.name ?? ''} image={session.user.image ?? null} />
      ) : null}
      {session ? (
        <DesktopHeaderActions name={session.user.name ?? ''} image={session.user.image ?? null} />
      ) : null}
    </header>
  );
};

export default Header;
