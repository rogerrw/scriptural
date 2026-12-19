import type { PrismaClient } from '@prisma/client';
import { ACHIEVEMENTS, earnedAchievementIds, type AchievementFacts } from './achievements.ts';
import { experienceLevel } from './experience.ts';
import { rankFor, type Rank, type RecallProof } from './mastery.ts';
import { localDate, reviewStreakQuery, type ReviewStreak } from './review-streak.ts';
import { accountTimeZone } from './reviewSettings.ts';
import { unlocksBetween } from './unlocks.ts';

type Db = Pick<
  PrismaClient,
  | 'user'
  | 'userVerse'
  | 'userVerseReview'
  | 'reviewSession'
  | 'xpEvent'
  | 'userAchievement'
  | 'bibleBook'
  | 'bibleVerse'
>;

export type VerseMastery = { readonly rank: Rank; readonly overdue: boolean };

async function userTimeZone(db: Db, userId: string): Promise<string> {
  const account = await db.user.findUnique({ where: { id: userId }, select: { timezone: true } });
  return accountTimeZone(account?.timezone ?? null);
}

/** The rank of every verse the person has reviewed, keyed by UserVerse id. */
export async function loadRanks(
  db: Pick<PrismaClient, 'userVerseReview'>,
  userId: string,
  timeZone: string,
): Promise<Map<number, Rank>> {
  const reviewed = await db.userVerseReview.findMany({
    where: { userVerse: { userId }, reviewedAt: { not: null } },
    select: { userVerseId: true, grade: true, recall: true, reviewedAt: true },
  });
  const proofs = new Map<number, RecallProof[]>();
  for (const { userVerseId, grade, recall, reviewedAt } of reviewed) {
    const list = proofs.get(userVerseId) ?? [];
    if (grade !== null && recall !== null && reviewedAt !== null) {
      list.push({ grade, recall, day: localDate(reviewedAt, timeZone) });
    }
    proofs.set(userVerseId, list);
  }
  return new Map([...proofs].map(([id, list]) => [id, rankFor(list)]));
}

export async function loadVerseMastery(
  db: Db,
  userId: string,
  now: Date,
): Promise<Record<number, VerseMastery>> {
  const [ranks, verses] = await Promise.all([
    loadRanks(db, userId, await userTimeZone(db, userId)),
    db.userVerse.findMany({ where: { userId }, select: { id: true, nextReviewAt: true } }),
  ]);
  const mastery: Record<number, VerseMastery> = {};
  for (const { id, nextReviewAt } of verses) {
    const rank = ranks.get(id);
    if (rank) {
      mastery[id] = {
        rank,
        overdue: nextReviewAt !== null && nextReviewAt.getTime() <= now.getTime(),
      };
    }
  }
  return mastery;
}

export async function loadStreak(
  db: Pick<PrismaClient, 'reviewSession'>,
  userId: string,
  timeZone: string,
  now: Date,
): Promise<ReviewStreak> {
  const query = reviewStreakQuery(timeZone, now);
  const sessions = await db.reviewSession.findMany({
    where: { userId, planned: true, endedAt: { gte: query.start, lt: query.end } },
    select: { endedAt: true },
  });
  return query.build(
    sessions.flatMap(({ endedAt }) => (endedAt === null ? [] : [{ daily: true, endedAt }])),
  );
}

async function chapterMastered(
  db: Db,
  verses: readonly {
    book: string;
    chapter: number;
    startingVerse: number;
    translation: string;
  }[],
): Promise<boolean> {
  const chapters = new Map<string, { verse: (typeof verses)[number]; numbers: Set<number> }>();
  for (const verse of verses) {
    const key = JSON.stringify([verse.book, verse.chapter, verse.translation]);
    const entry = chapters.get(key) ?? { verse, numbers: new Set<number>() };
    entry.numbers.add(verse.startingVerse);
    chapters.set(key, entry);
  }
  if (chapters.size === 0) {
    return false;
  }
  const totals = await db.bibleVerse.groupBy({
    by: ['bookId', 'chapter', 'translationId'],
    where: {
      OR: [...chapters.values()].map(({ verse }) => ({
        book: { name: verse.book },
        chapter: verse.chapter,
        translationId: verse.translation,
      })),
    },
    _count: true,
  });
  const books = await db.bibleBook.findMany({
    where: { id: { in: totals.map((total) => total.bookId) } },
    select: { id: true, name: true },
  });
  const names = new Map(books.map((book) => [book.id, book.name]));
  return totals.some((total) => {
    const key = JSON.stringify([names.get(total.bookId), total.chapter, total.translationId]);
    return (chapters.get(key)?.numbers.size ?? 0) >= total._count;
  });
}

async function loadFacts(db: Db, userId: string, now: Date): Promise<AchievementFacts> {
  const timeZone = await userTimeZone(db, userId);
  const [ranks, streak, perfect] = await Promise.all([
    loadRanks(db, userId, timeZone),
    loadStreak(db, userId, timeZone, now),
    db.userVerseReview.findFirst({
      where: { userVerse: { userId }, reviewedAt: { not: null }, recall: 5, grade: { gte: 100 } },
      select: { id: true },
    }),
  ]);
  const verses = await db.userVerse.findMany({
    where: { id: { in: [...ranks.keys()] } },
    select: { id: true, book: true, chapter: true, startingVerse: true, translation: true },
  });
  const mastered = verses.filter((verse) => ranks.get(verse.id) === 'mastered');
  const testaments = await db.bibleBook.groupBy({
    by: ['testament'],
    where: { name: { in: [...new Set(verses.map((verse) => verse.book))] } },
  });
  return {
    reviewedVerses: verses.length,
    masteredVerses: mastered.length,
    longestStreak: streak.longest,
    perfectHidden: perfect !== null,
    chapterMastered: await chapterMastered(db, mastered),
    testaments: testaments.length,
  };
}

/** Saves every achievement the person's history now supports. None is ever taken back. */
export async function awardAchievements(db: Db, userId: string, now: Date): Promise<void> {
  const held = await db.userAchievement.findMany({
    where: { userId },
    select: { achievementId: true },
  });
  if (held.length >= ACHIEVEMENTS.length) {
    return;
  }
  const have = new Set(held.map(({ achievementId }) => achievementId));
  const missing = earnedAchievementIds(await loadFacts(db, userId, now)).filter(
    (id) => !have.has(id),
  );
  if (missing.length > 0) {
    await db.userAchievement.createMany({
      data: missing.map((achievementId) => ({ userId, achievementId, earnedAt: now })),
      skipDuplicates: true,
    });
  }
}

export type SessionReward = {
  readonly xp: number;
  readonly level: number;
  readonly leveledUp: boolean;
  readonly unlocked: readonly string[];
  readonly achievements: readonly string[];
  readonly streak: number | null; // null for a review that does not count toward the streak
};

/**
 * Ends a review session and reports what it earned. A Daily Review with a verse
 * left to type stays open, so it cannot count toward the streak early.
 */
export async function finishSession(
  db: Db,
  userId: string,
  sessionId: string,
  now: Date,
): Promise<{ ended: boolean; reward: SessionReward | null }> {
  const closed = await db.reviewSession.updateMany({
    where: {
      id: sessionId,
      userId,
      endedAt: null,
      OR: [{ planned: false }, { userVerseReviews: { none: { reviewedAt: null } } }],
    },
    data: { endedAt: now },
  });
  const session = await db.reviewSession.findFirst({
    where: { id: sessionId, userId },
    select: { planned: true, endedAt: true, createdAt: true },
  });
  if (!session) {
    return { ended: false, reward: null };
  }
  await awardAchievements(db, userId, now);

  const [account, paid, earned] = await Promise.all([
    db.user.findUniqueOrThrow({
      where: { id: userId },
      select: { experience: true, timezone: true },
    }),
    db.xpEvent.aggregate({
      where: {
        userId,
        review: {
          OR: [{ reviewSessionId: sessionId, typedSessionId: null }, { typedSessionId: sessionId }],
        },
      },
      _sum: { amount: true },
    }),
    db.userAchievement.findMany({
      where: { userId, earnedAt: { gte: session.createdAt } },
      select: { achievementId: true },
    }),
  ]);
  const xp = paid._sum.amount ?? 0;
  const before = experienceLevel(Math.max(0, account.experience - xp)).level;
  const { level } = experienceLevel(account.experience);
  const ids = new Set(earned.map(({ achievementId }) => achievementId));
  const streak = session.planned
    ? (await loadStreak(db, userId, accountTimeZone(account.timezone), now)).count
    : null;
  return {
    ended: closed.count > 0,
    reward: {
      xp,
      level,
      leveledUp: level > before,
      unlocked: unlocksBetween(before, level),
      achievements: ACHIEVEMENTS.filter(({ id }) => ids.has(id)).map(({ name }) => name),
      streak,
    },
  };
}
