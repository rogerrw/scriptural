'use client';

import { useState } from 'react';
import { UserIcon } from 'lucide-react';
import Link from 'next/link';

import { profileImageUrl } from '@/lib/profile';

export function MobileProfileButton({ image }: { image: string | null }) {
  const src = profileImageUrl(image);
  const [failedSrc, setFailedSrc] = useState<string | null>(null);
  const showImage = src !== null && failedSrc !== src;

  return (
    <Link
      href="/account"
      aria-label="Account settings"
      className="z-10 ml-auto flex size-11 shrink-0 items-center justify-center rounded-full md:hidden"
    >
      <span className="flex size-8 items-center justify-center overflow-hidden rounded-full bg-muted text-muted-foreground ring-1 ring-border">
        {showImage ? (
          // User images are arbitrary URLs and are not passed through the image optimizer.
          // eslint-disable-next-line @next/next/no-img-element
          <img
            src={src}
            alt=""
            referrerPolicy="no-referrer"
            className="size-full object-cover"
            onError={() => setFailedSrc(src)}
          />
        ) : (
          <UserIcon className="size-4" aria-hidden />
        )}
      </span>
    </Link>
  );
}
