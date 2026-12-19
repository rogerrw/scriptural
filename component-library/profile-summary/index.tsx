import type { ReactNode } from 'react';

import { Progress } from '@/component-library/progress';
import { experienceLevel } from '@/lib/experience';

const ProfileSummary = ({
  username,
  memberSince,
  experience,
  mark,
  children,
}: {
  username: string;
  memberSince: string;
  experience: number;
  mark: ReactNode;
  children?: ReactNode;
}) => {
  const { level, earned, size } = experienceLevel(experience);

  return (
    <div className="flex w-full items-center gap-4 md:mx-auto md:max-w-2xl md:gap-8">
      <div className="flex shrink-0 flex-col items-center">{mark}</div>
      <div className="flex min-w-0 flex-1 flex-col gap-3">
        <div>
          <h1 className="whitespace-pre-wrap break-words text-xl font-semibold">{username}</h1>
          <p className="text-sm text-muted-foreground">Member since {memberSince}</p>
        </div>
        <div className="flex flex-col gap-1">
          <p className="text-sm">Level {level}</p>
          <Progress
            value={(earned / size) * 100}
            aria-label={`Level ${level}, ${earned} of ${size} experience`}
          />
          <p className="text-xs text-muted-foreground">
            {earned} / {size} XP to level {level + 1}
          </p>
        </div>
        {children}
      </div>
    </div>
  );
};

export default ProfileSummary;
