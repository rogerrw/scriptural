import type { PrismaClient } from '@prisma/client';
import { awardAchievements } from './progress.ts';
import { localDate } from './review-streak.ts';
import { accountTimeZone } from './reviewSettings.ts';
import { reviewXp, wordCount } from './xp.ts';

// A Daily Review row is written when the plan is made and typed later. A redo
// was written the moment it finished, at a difficulty that may be wrong.
const TYPED_LATER_MS = 1000;

/**
 * Credits reviews from before XP existed. Each verse pays once per local day at
 * the lowest recall rate. Daily Review rows also count toward ranks, up to
 * difficulty 4, so nobody starts out with a Mastered verse. Every review gets
 * an XpEvent, even one that pays 0, so a second run changes nothing.
 */
export async function backfillUser(
  db: PrismaClient,
  userId: string,
  now: Date,
): Promise<{ reviews: number; xp: number }> {
  const result = await db.$transaction(
    async (tx) => {
      // Taking the person's row first makes two runs at once wait for each other.
      await tx.user.update({ where: { id: userId }, data: { experience: { increment: 0 } } });
      const account = await tx.user.findUniqueOrThrow({
        where: { id: userId },
        select: { timezone: true },
      });
      const timeZone = accountTimeZone(account.timezone);
      const reviews = await tx.userVerseReview.findMany({
        where: {
          userVerse: { userId },
          reviewedAt: { not: null },
          grade: { not: null },
          firstCharacter: false,
        },
        orderBy: [{ reviewedAt: 'asc' }, { id: 'asc' }],
        select: {
          id: true,
          userVerseId: true,
          grade: true,
          difficulty: true,
          reviewedAt: true,
          createdAt: true,
          userVerse: { select: { verseText: true } },
          reviewSession: { select: { planned: true } },
          xpEvent: { select: { id: true } },
        },
      });

      const key = (review: (typeof reviews)[number]) =>
        `${review.userVerseId}:${localDate(review.reviewedAt as Date, timeZone)}`;
      const paid = new Set(reviews.filter((review) => review.xpEvent).map(key));
      const past = reviews.filter((review) => !review.xpEvent);
      let xp = 0;
      const events = past.map((review) => {
        const reviewedAt = review.reviewedAt as Date;
        const amount = paid.has(key(review))
          ? 0
          : reviewXp({
              grade: review.grade ?? 0,
              recall: null,
              words: wordCount(review.userVerse.verseText),
              full: true,
            });
        paid.add(key(review));
        xp += amount;
        return {
          userId,
          reviewId: review.id,
          amount,
          kind: 'BACKFILL' as const,
          createdAt: reviewedAt,
        };
      });
      await tx.xpEvent.createMany({ data: events });
      await tx.user.update({ where: { id: userId }, data: { experience: { increment: xp } } });

      for (let tier = 0; tier <= 5; tier += 1) {
        const ids = past
          .filter(
            (review) =>
              review.difficulty === tier &&
              review.reviewSession.planned &&
              (review.reviewedAt as Date).getTime() - review.createdAt.getTime() > TYPED_LATER_MS,
          )
          .map(({ id }) => id);
        await tx.userVerseReview.updateMany({
          where: { id: { in: ids } },
          data: { recall: Math.min(4, tier) },
        });
      }
      return { reviews: past.length, xp };
    },
    { timeout: 60_000 },
  );
  await awardAchievements(db, userId, now);
  return result;
}
