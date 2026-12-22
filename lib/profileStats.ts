import type { PrismaClient } from '@prisma/client';
import { reviewStreakQuery, type ReviewStreak } from './review-streak.ts';
import { reviewYearQuery, type ReviewYear } from './review-year.ts';

export type ProfileStats = {
  practicedVerses: number;
  completedReviewSessions: number;
  streak: ReviewStreak;
};

export async function loadProfileStats(
  db: Pick<PrismaClient, 'userVerse' | 'reviewSession'>,
  userId: string,
  timeZone: string,
  now: Date,
): Promise<ProfileStats> {
  const streakQuery = reviewStreakQuery(timeZone, now);
  const [practicedVerses, completedReviewSessions, completedSessions] = await Promise.all([
    db.userVerse.count({
      where: { userId, userVerseReviews: { some: { reviewedAt: { not: null } } } },
    }),
    db.reviewSession.count({ where: { userId, endedAt: { not: null } } }),
    db.reviewSession.findMany({
      where: { userId, endedAt: { gte: streakQuery.start, lt: streakQuery.end } },
      select: { planned: true, endedAt: true },
    }),
  ]);

  return {
    practicedVerses,
    completedReviewSessions,
    streak: streakQuery.build(
      completedSessions.flatMap((session) =>
        session.endedAt === null ? [] : [{ daily: session.planned, endedAt: session.endedAt }],
      ),
    ),
  };
}

export async function loadProfileYear(
  db: Pick<PrismaClient, 'userVerseReview'>,
  userId: string,
  timeZone: string,
  now: Date,
): Promise<ReviewYear> {
  const query = reviewYearQuery(timeZone, now);
  const rows = await db.userVerseReview.findMany({
    where: {
      reviewedAt: { gte: query.start, lt: query.end },
      userVerse: { userId },
    },
    select: { userVerseId: true, reviewedAt: true },
  });
  return query.build(
    rows.filter((row): row is { userVerseId: number; reviewedAt: Date } => row.reviewedAt !== null),
  );
}
