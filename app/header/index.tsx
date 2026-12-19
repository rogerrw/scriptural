import { auth } from '@/auth';
import Link from 'next/link';

import { Logo } from './Logo';
import { NotificationBell } from './NotificationBell';
import { MobileProfileButton } from './ProfileButton';
import {
  DesktopAccountMenu,
  DesktopDailyReview,
  DesktopNavLinks,
  MobileHeaderMenu,
} from './PrivateHeaderActions';

const Header = async () => {
  const session = await auth();
  const name = session?.user.name ?? '';
  const image = session?.user.image ?? null;

  return (
    <header className="fadein relative flex min-h-20 shrink-0 items-center p-4 md:px-8 md:pb-8 md:pt-8">
      <MobileHeaderMenu signedIn={!!session} />
      {session ? <DesktopDailyReview /> : null}
      <Link
        href="/"
        aria-label="Scriptural Logo"
        className="absolute left-1/2 top-1/2 z-0 -translate-x-1/2 -translate-y-1/2 text-foreground"
      >
        <Logo className="h-6 w-auto min-[360px]:h-8 md:h-12" />
      </Link>
      {session ? (
        <div className="z-10 ml-auto flex items-center lg:gap-2">
          <DesktopNavLinks />
          <NotificationBell />
          <MobileProfileButton name={name} image={image} />
          <DesktopAccountMenu name={name} image={image} />
        </div>
      ) : null}
    </header>
  );
};

export default Header;
