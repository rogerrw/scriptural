import type { PrismaClient } from '@prisma/client';
import { verseReference } from './reviewSession.ts';
import { dateKey, pastYearWindow } from './review-year.ts';
import { toWpm } from './typing.ts';

const LIST_LENGTH = 5;

export type MetricReview = {
  readonly reviewedAt: Date | null;
  readonly cpm: number | null;
  readonly grade: number | null;
};

export type WeekPoint = {
  readonly week: string; // the week's Monday, yyyy-MM-dd
  readonly value: number | null; // null when the week has no counted review
};

export type WeeklySeries = {
  readonly speed: readonly WeekPoint[];
  readonly accuracy: readonly WeekPoint[];
};

export type VerseListRow = {
  readonly id: number;
  readonly reference: string;
  readonly translation: string;
  readonly detail: string;
};

export type ProfileMetrics = {
  readonly wordsPerMinute: number;
  readonly accuracy: number;
  readonly series: WeeklySeries;
  readonly mostReviewed: readonly VerseListRow[];
  readonly newest: readonly VerseListRow[];
};

export type ReviewedVerse = {
  readonly id: number;
  readonly lastReviewedAt: Date | null;
  readonly finishedReviews: number;
};

export function lifetimeWpm(averageCpm: number | null): number {
  return Math.round(toWpm(averageCpm ?? 0));
}

export function lifetimeAccuracy(averageGrade: number | null): number {
  return Math.round(averageGrade ?? 0);
}

export function buildWeeklySeries(
  rows: readonly MetricReview[],
  timeZone: string,
  now: Date,
): WeeklySeries {
  const { weeks, dayOf } = pastYearWindow(timeZone, now);
  const totals = weeks.map(() => ({ count: 0, wpm: 0, grade: 0 }));
  const weekIndexByDay = new Map(
    weeks.flatMap((week, index) => week.map((day) => [dateKey(day), index] as const)),
  );

  for (const { reviewedAt, cpm, grade } of rows) {
    // A first-character finish stores no cpm, so it is not a speed or accuracy sample.
    if (reviewedAt === null || cpm === null || grade === null) {
      continue;
    }
    const day = dayOf(reviewedAt);
    const index = day === null ? undefined : weekIndexByDay.get(day);
    if (index === undefined) {
      continue;
    }
    totals[index].count += 1;
    totals[index].wpm += toWpm(cpm);
    totals[index].grade += grade;
  }

  const points = (sum: 'wpm' | 'grade') =>
    totals.map((total, index) => ({
      week: dateKey(weeks[index][0]),
      value: total.count === 0 ? null : total[sum] / total.count,
    }));
  return { speed: points('wpm'), accuracy: points('grade') };
}

export function topReviewed<T extends ReviewedVerse>(verses: readonly T[]): readonly T[] {
  const lastReviewed = (verse: T) => verse.lastReviewedAt?.getTime() ?? Number.NEGATIVE_INFINITY;
  return verses
    .filter((verse) => verse.finishedReviews > 0)
    .sort((left, right) => {
      if (left.finishedReviews !== right.finishedReviews) {
        return right.finishedReviews - left.finishedReviews;
      }
      if (lastReviewed(left) !== lastReviewed(right)) {
        return lastReviewed(right) > lastReviewed(left) ? 1 : -1;
      }
      return right.id - left.id;
    })
    .slice(0, LIST_LENGTH);
}

export function reviewedLabel(count: number): string {
  return count === 1 ? 'Reviewed 1 time' : `Reviewed ${count} times`;
}

export function addedLabel(createdAt: Date, timeZone: string): string {
  const date = new Intl.DateTimeFormat('en-US', { dateStyle: 'long', timeZone }).format(createdAt);
  return `Added ${date}`;
}

const VERSE_FIELDS = {
  id: true,
  book: true,
  chapter: true,
  startingVerse: true,
  endingVerse: true,
  translation: true,
} as const;

async function loadLifetime(db: Pick<PrismaClient, 'userVerseReview'>, userId: string) {
  const { _avg } = await db.userVerseReview.aggregate({
    where: {
      userVerse: { userId },
      reviewedAt: { not: null },
      cpm: { not: null },
      grade: { not: null },
    },
    _avg: { cpm: true, grade: true },
  });
  return { wordsPerMinute: lifetimeWpm(_avg.cpm), accuracy: lifetimeAccuracy(_avg.grade) };
}

async function loadWeeklySeries(
  db: Pick<PrismaClient, 'userVerseReview'>,
  userId: string,
  timeZone: string,
  now: Date,
): Promise<WeeklySeries> {
  const { start, end } = pastYearWindow(timeZone, now);
  const rows = await db.userVerseReview.findMany({
    where: {
      userVerse: { userId },
      reviewedAt: { gte: start, lt: end },
      cpm: { not: null },
      grade: { not: null },
    },
    select: { reviewedAt: true, cpm: true, grade: true },
  });
  return buildWeeklySeries(rows, timeZone, now);
}

async function loadMostReviewed(
  db: Pick<PrismaClient, 'userVerse'>,
  userId: string,
): Promise<readonly VerseListRow[]> {
  // Prisma cannot order by a filtered relation count, and planned rows must not count.
  const finished = { reviewedAt: { not: null } };
  const verses = await db.userVerse.findMany({
    where: { userId, userVerseReviews: { some: finished } },
    select: {
      ...VERSE_FIELDS,
      lastReviewedAt: true,
      _count: { select: { userVerseReviews: { where: finished } } },
    },
  });
  return topReviewed(
    verses.map((verse) => ({ ...verse, finishedReviews: verse._count.userVerseReviews })),
  ).map((verse) => ({
    id: verse.id,
    reference: verseReference(verse),
    translation: verse.translation,
    detail: reviewedLabel(verse.finishedReviews),
  }));
}

async function loadNewest(
  db: Pick<PrismaClient, 'userVerse'>,
  userId: string,
  timeZone: string,
): Promise<readonly VerseListRow[]> {
  const verses = await db.userVerse.findMany({
    where: { userId },
    orderBy: [{ createdAt: 'desc' }, { id: 'desc' }],
    take: LIST_LENGTH,
    select: { ...VERSE_FIELDS, createdAt: true },
  });
  return verses.map((verse) => ({
    id: verse.id,
    reference: verseReference(verse),
    translation: verse.translation,
    detail: addedLabel(verse.createdAt, timeZone),
  }));
}

export async function loadProfileMetrics(
  db: Pick<PrismaClient, 'userVerse' | 'userVerseReview'>,
  userId: string,
  timeZone: string,
  now: Date,
): Promise<ProfileMetrics> {
  const [lifetime, series, mostReviewed, newest] = await Promise.all([
    loadLifetime(db, userId),
    loadWeeklySeries(db, userId, timeZone, now),
    loadMostReviewed(db, userId),
    loadNewest(db, userId, timeZone),
  ]);
  return { ...lifetime, series, mostReviewed, newest };
}
