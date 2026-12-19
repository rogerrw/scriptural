import { AwardIcon, LockIcon } from 'lucide-react';

import { ACHIEVEMENTS } from '@/lib/achievements';
import { cn } from '@/lib/utils';

const AchievementList = ({ earned }: { earned: readonly string[] }) => (
  <ul className="grid gap-4 sm:grid-cols-2">
    {ACHIEVEMENTS.map(({ id, name, description }) => {
      const held = earned.includes(id);
      const Icon = held ? AwardIcon : LockIcon;
      return (
        <li key={id} className="flex items-start gap-3">
          <Icon
            aria-hidden
            className={cn(
              'mt-0.5 size-5 shrink-0',
              held ? 'text-primary' : 'text-muted-foreground',
            )}
          />
          <div className="min-w-0">
            <p className={cn('text-sm', !held && 'text-muted-foreground')}>
              {name}
              <span className="sr-only">{held ? ', earned' : ', not earned yet'}</span>
            </p>
            <p className="text-xs text-muted-foreground">{description}</p>
          </div>
        </li>
      );
    })}
  </ul>
);

export default AchievementList;
