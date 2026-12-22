'use client';

import type { ReactNode } from 'react';
import { SnowflakeIcon } from 'lucide-react';
import {
  Tooltip,
  TooltipContent,
  TooltipProvider,
  TooltipTrigger,
} from '@/component-library/tooltip';
import type { ReviewStreak as Streak, StreakDay } from '@/lib/review-streak';
import { cn } from '@/lib/utils';

// One silhouette with an open middle, so the active count fits inside it.
const FLAME =
  'M25 3C27 11 37 16 39 28C40.5 38 33.5 45 24 45C14.5 45 8 38.5 9 29C9.6 23.5 13 20 15 15C17 18 18 20 18.5 22C22 17 25 11 25 3Z';

function Flame({
  filled,
  dashed = false,
  className,
  children,
}: {
  filled: boolean;
  dashed?: boolean;
  className?: string;
  children?: ReactNode;
}) {
  return (
    <svg viewBox="0 0 48 48" aria-hidden className={cn('shrink-0', className)}>
      <path
        d={FLAME}
        fill={filled ? 'currentColor' : 'none'}
        stroke="currentColor"
        strokeWidth="3"
        strokeLinejoin="round"
        strokeDasharray={dashed ? '5 4' : undefined}
      />
      {children}
    </svg>
  );
}

const DAY: Record<
  StreakDay['state'],
  { filled: boolean; dashed?: boolean; className: string; status: string }
> = {
  done: { filled: true, className: 'text-orange-500', status: 'Daily review completed on' },
  frozen: { filled: true, className: 'text-sky-400', status: 'Streak freeze used on' },
  today: {
    filled: false,
    dashed: true,
    className: 'text-orange-500',
    status: 'Daily review still to do today,',
  },
  missed: { filled: false, className: 'text-muted-foreground', status: 'No daily review on' },
};

export function ReviewStreak({ streak }: { readonly streak: Streak }) {
  const { count, freezes, days } = streak;
  const active = count > 0;

  return (
    <TooltipProvider delayDuration={100} skipDelayDuration={0}>
      <div className="flex flex-col gap-4">
        <div className="flex items-center gap-4">
          <span
            role="img"
            aria-label={`Active streak ${count} ${count === 1 ? 'day' : 'days'}`}
            className="flex"
          >
            <Flame
              filled={active}
              className={cn('size-12', active ? 'text-orange-500' : 'text-muted-foreground')}
            >
              <text
                x="24"
                y="37"
                textAnchor="middle"
                fontSize={count > 999 ? 9 : count > 99 ? 12 : 16}
                fontWeight="700"
                fill={active ? 'hsl(var(--card))' : 'currentColor'}
              >
                {count}
              </text>
            </Flame>
          </span>
          <p className="flex items-center gap-2 text-sm text-muted-foreground">
            <SnowflakeIcon aria-hidden className="size-4 shrink-0 text-sky-400" />
            {freezes} of 2 streak freezes
          </p>
        </div>
        <ol
          className="grid w-full min-w-0 grid-cols-7 gap-1 sm:flex sm:w-auto sm:gap-4"
          aria-label="Daily reviews over the last seven days"
        >
          {days.map((day) => {
            const look = DAY[day.state];
            const status = `${look.status} ${day.label}`;
            return (
              <li key={day.date} className="min-w-0">
                <Tooltip>
                  <TooltipTrigger asChild>
                    <span
                      role="img"
                      aria-label={status}
                      className="flex min-w-0 flex-col items-center gap-1"
                    >
                      <Flame
                        filled={look.filled}
                        dashed={look.dashed}
                        className={cn('size-6 sm:size-7', look.className)}
                      />
                      <span className="text-xs text-muted-foreground">{day.weekday}</span>
                    </span>
                  </TooltipTrigger>
                  <TooltipContent>{status}</TooltipContent>
                </Tooltip>
              </li>
            );
          })}
        </ol>
      </div>
    </TooltipProvider>
  );
}
