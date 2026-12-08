'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';

import { siteLinks } from '@/app/siteLinks';
import { ViewModeToggle } from '@/app/ViewModeToggle';

const Footer = () => {
  const currentPath = usePathname();

  return (
    <footer className="fadein hidden flex-wrap items-center gap-8 px-8 py-2 md:flex">
      {siteLinks.map(({ href, label, icon: Icon }) => (
        <Link
          key={href}
          href={href}
          className={`text-sm transition-opacity hover:opacity-100 ${
            href === currentPath ? 'opacity-100' : 'opacity-50'
          }`}
        >
          <div className="flex items-center gap-2">
            <Icon className="h-4 w-4" />
            {label}
          </div>
        </Link>
      ))}
      <ViewModeToggle className="ml-auto" />
    </footer>
  );
};

export default Footer;
