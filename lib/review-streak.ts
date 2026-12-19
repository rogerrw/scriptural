import { TZDate } from '@date-fns/tz';
import { addDays, format } from 'date-fns';

const STREAK_DAYS = 7;
const FREEZE_EVERY = 7;
const MAX_FREEZES = 2;

export type CompletedReview = {
  readonly daily: boolean;
  readonly endedAt: Date;
};

export type StreakDay = {
  readonly date: string;
  readonly weekday: string;
  readonly label: string;
  readonly completed: boolean;
  readonly state: 'done' | 'frozen' | 'today' | 'missed';
};

export type ActiveStreak = {
  readonly count: number;
  readonly longest: number;
  readonly freezes: number;
  readonly frozen: ReadonlySet<string>;
};

export type ReviewStreak = {
  readonly days: readonly StreakDay[];
  readonly count: number;
  readonly longest: number;
  readonly freezes: number;
};

export type ReviewStreakQuery = {
  readonly start: Date;
  readonly end: Date;
  build(sessions: readonly CompletedReview[]): ReviewStreak;
};

function timeZone(name: string): string {
  if (Number.isNaN(new TZDate(0, name).getTime())) {
    throw new Error('Invalid time zone');
  }
  return name;
}

function localDay(instant: Date, zone: string): TZDate {
  const zoned = new TZDate(instant, zone);
  return new TZDate(zoned.getFullYear(), zoned.getMonth(), zoned.getDate(), zone);
}

function nextDate(date: string): string {
  const next = new Date(`${date}T00:00:00.000Z`);
  next.setUTCDate(next.getUTCDate() + 1);
  return next.toISOString().slice(0, 10);
}

// Walks every local date from the first completed day to today. Nothing about a
// streak is stored, so the same history always gives the same freezes. A frozen
// day keeps the run alive and does not add to it. Today never breaks the run.
export function activeStreak(completed: Iterable<string>, today: string): ActiveStreak {
  const dates = new Set([...completed].filter((date) => date <= today));
  const frozen = new Set<string>();
  let count = 0;
  let longest = 0;
  let freezes = 0;
  const first = [...dates].sort()[0];
  for (let date = first; date !== undefined && date <= today; date = nextDate(date)) {
    if (dates.has(date)) {
      count += 1;
      longest = Math.max(longest, count);
      if (count % FREEZE_EVERY === 0) {
        freezes = Math.min(MAX_FREEZES, freezes + 1);
      }
    } else if (date !== today && count > 0) {
      if (freezes > 0) {
        freezes -= 1;
        frozen.add(date);
      } else {
        count = 0;
      }
    }
  }
  return { count, longest, freezes, frozen };
}

export function localDate(instant: Date, zone: string): string {
  return format(localDay(instant, zone), 'yyyy-MM-dd');
}

export function localMidnight(instant: Date, zone: string): Date {
  return new Date(localDay(instant, zone).getTime());
}

function utcMidnight(day: TZDate): Date {
  return new Date(Date.UTC(day.getFullYear(), day.getMonth(), day.getDate()));
}

export function reviewStreakQuery(timeZoneInput: string, now: Date): ReviewStreakQuery {
  const zone = timeZone(timeZoneInput);
  const today = localDay(now, zone);
  const first = addDays(today, -(STREAK_DAYS - 1));

  return {
    // A run can be longer than the seven days on screen, so every session counts.
    start: new Date(0),
    // Two UTC days of slack holds every zone's version of today.
    end: utcMidnight(addDays(today, 2)),

    build(sessions) {
      const todayKey = format(today, 'yyyy-MM-dd');
      const completed = new Set<string>();
      for (const session of sessions) {
        if (!session.daily) {
          continue;
        }
        completed.add(localDate(session.endedAt, zone));
      }
      const { count, longest, freezes, frozen } = activeStreak(completed, todayKey);

      const days: StreakDay[] = [];
      for (let offset = 0; offset < STREAK_DAYS; offset += 1) {
        const date = addDays(first, offset);
        const key = format(date, 'yyyy-MM-dd');
        days.push({
          date: key,
          weekday: format(date, 'EEE'),
          label: format(date, 'MMM d, yyyy'),
          completed: completed.has(key),
          state: completed.has(key)
            ? 'done'
            : frozen.has(key)
              ? 'frozen'
              : key === todayKey
                ? 'today'
                : 'missed',
        });
      }

      return { days, count, longest, freezes };
    },
  };
}
