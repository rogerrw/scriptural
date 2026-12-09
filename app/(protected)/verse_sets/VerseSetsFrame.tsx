'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { Button } from '@/component-library/button';

const VerseSetsFrame = ({
  list,
  children,
}: {
  list: React.ReactNode;
  children: React.ReactNode;
}) => {
  const pathname = usePathname();
  const listPage = pathname === '/verse_sets';

  return (
    <div className="fadein flex h-full min-h-0 flex-col gap-10 overflow-hidden md:flex-row md:justify-center">
      <div
        className={
          listPage
            ? 'flex h-full min-h-0 w-full min-w-0 flex-col md:w-80 md:max-w-80 md:shrink-0'
            : 'hidden h-full min-h-0 w-full min-w-0 flex-col md:flex md:w-80 md:max-w-80 md:shrink-0'
        }
      >
        {list}
      </div>
      <div
        className={
          listPage
            ? 'hidden h-full min-h-0 w-full min-w-0 flex-col overflow-hidden md:flex md:flex-1'
            : 'flex h-full min-h-0 w-full min-w-0 flex-col overflow-hidden md:flex-1'
        }
      >
        {listPage ? null : (
          <Button asChild variant="ghost" className="w-fit md:hidden">
            <Link href="/verse_sets">Verse sets</Link>
          </Button>
        )}
        {children}
      </div>
    </div>
  );
};

export default VerseSetsFrame;
