import type { ReactNode } from 'react';

import LevelBar from '@/component-library/level-bar';

const ProfileSummary = ({
  username,
  title,
  memberSince,
  experience,
  mark,
  children,
}: {
  username: string;
  title?: string | null;
  memberSince: string;
  experience: number;
  mark: ReactNode;
  children?: ReactNode;
}) => (
  <div className="flex w-full items-center gap-4 md:mx-auto md:max-w-2xl md:gap-8">
    <div className="flex shrink-0 flex-col items-center">{mark}</div>
    <div className="flex min-w-0 flex-1 flex-col gap-3">
      <div>
        <h1 className="whitespace-pre-wrap break-words text-xl font-semibold">{username}</h1>
        {title ? <p className="text-sm text-primary">{title}</p> : null}
        <p className="text-sm text-muted-foreground">Member since {memberSince}</p>
      </div>
      <LevelBar experience={experience} />
      {children}
    </div>
  </div>
);

export default ProfileSummary;
