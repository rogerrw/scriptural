'use client';

import Link from 'next/link';

import ProfileMark from '@/component-library/profile-mark';

export function MobileProfileButton({ name, image }: { name: string; image: string | null }) {
  return (
    <Link
      href="/account"
      aria-label="Profile"
      className="z-10 ml-auto flex size-11 shrink-0 items-center justify-center md:hidden"
    >
      <ProfileMark name={name} image={image} className="size-8 text-sm" />
    </Link>
  );
}
