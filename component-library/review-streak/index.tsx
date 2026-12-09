'use client';

import { Flame } from 'lucide-react';
import {
  Tooltip,
  TooltipContent,
  TooltipProvider,
  TooltipTrigger,
} from '@/component-library/tooltip';
import type { StreakDay } from '@/lib/review-streak';

export function ReviewStreak({ days }: { readonly days: readonly StreakDay[] }) {
  return (
    <TooltipProvider delayDuration={100} skipDelayDuration={0}>
      <ol
        className="grid w-full min-w-0 grid-cols-7 gap-1 sm:flex sm:w-auto sm:gap-4"
        aria-label="Daily reviews over the last seven days"
      >
        {days.map((day) => {
          const status = day.completed
            ? `Daily review completed on ${day.label}`
            : `No daily review on ${day.label}`;
          return (
            <li key={day.date} className="min-w-0">
              <Tooltip>
                <TooltipTrigger asChild>
                  <span aria-label={status} className="flex min-w-0 flex-col items-center gap-1">
                    <Flame
                      aria-hidden
                      className={
                        day.completed
                          ? 'size-6 text-orange-500 sm:size-7'
                          : 'size-6 text-muted-foreground sm:size-7'
                      }
                      fill={day.completed ? 'currentColor' : 'none'}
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
    </TooltipProvider>
  );
}
