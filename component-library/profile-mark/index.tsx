'use client';

import { useState } from 'react';

import { profileImageUrl, profileInitial } from '@/lib/profile';
import { cn } from '@/lib/utils';

const ProfileMark = ({
  name,
  image,
  className,
}: {
  name: string;
  image: string | null;
  className?: string;
}) => {
  const src = profileImageUrl(image);
  const [failedSrc, setFailedSrc] = useState<string | null>(null);
  const showImage = src !== null && failedSrc !== src;

  return (
    <span
      className={cn(
        'flex shrink-0 items-center justify-center overflow-hidden rounded-full bg-muted font-medium text-muted-foreground ring-1 ring-border',
        className,
      )}
    >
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
        <span aria-hidden>{profileInitial(name)}</span>
      )}
    </span>
  );
};

export default ProfileMark;
