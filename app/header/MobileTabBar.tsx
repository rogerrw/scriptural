'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { LayoutDashboardIcon, ListIcon, PenLineIcon, SearchIcon } from 'lucide-react';

import { cn } from '@/lib/utils';

const tabs = [
  {
    href: '/review',
    label: 'Review',
    icon: PenLineIcon,
    isActive: (pathname: string) => pathname === '/review' || pathname.startsWith('/review/'),
  },
  {
    href: '/search',
    label: 'Search',
    icon: SearchIcon,
    isActive: (pathname: string) => pathname === '/search' || pathname.startsWith('/search/'),
  },
  {
    href: '/verse_sets',
    label: 'List',
    icon: ListIcon,
    isActive: (pathname: string) =>
      pathname === '/verse_sets' || pathname.startsWith('/verse_sets/'),
  },
  {
    href: '/',
    label: 'Dashboard',
    icon: LayoutDashboardIcon,
    isActive: (pathname: string) => pathname === '/',
  },
] as const;

export function MobileTabBar() {
  const pathname = usePathname();

  return (
    <nav
      aria-label="Primary"
      className="-mt-8 grid shrink-0 grid-cols-4 border-t border-border bg-card pb-[env(safe-area-inset-bottom)] md:hidden"
    >
      {tabs.map((tab) => {
        const active = tab.isActive(pathname);
        const Icon = tab.icon;
        return (
          <Link
            key={tab.href}
            href={tab.href}
            aria-current={active ? 'page' : undefined}
            className={cn(
              'flex min-h-16 flex-col items-center justify-center gap-1 px-1 py-2 text-xs leading-none',
              active ? 'text-primary' : 'text-muted-foreground',
            )}
          >
            <Icon className="size-6" strokeWidth={active ? 2.25 : 1.75} />
            <span>{tab.label}</span>
          </Link>
        );
      })}
    </nav>
  );
}
