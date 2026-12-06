'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';

const sections = [
  { href: '/account', label: 'Account' },
  { href: '/preferences', label: 'Preferences' },
] as const;

const SettingsNav = () => {
  const pathname = usePathname();

  return (
    <nav className="flex w-48 flex-col gap-1">
      {sections.map((section) => (
        <Link
          key={section.href}
          href={section.href}
          className={`px-3 py-2 text-left ${pathname === section.href ? 'font-medium' : 'opacity-60'}`}
        >
          {section.label}
        </Link>
      ))}
    </nav>
  );
};

export default SettingsNav;
