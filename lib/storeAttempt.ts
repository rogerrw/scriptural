import type { Prisma, PrismaClient } from '@prisma/client';
import { findBibleVerse } from './bibleVerse.ts';
import { experienceLevel } from './experience.ts';
import { nextReviewAt } from './nextReviewAt.ts';
import { localMidnight } from './review-streak.ts';
import { accountTimeZone } from './reviewSettings.ts';
import {
  gradeAttempt,
  replayKeystrokes,
  toWpm,
  type AttemptSummary,
  type Difficulty,
  type Keystroke,
  type Score,
} from './typing.ts';
import { FIRST_CHARACTER_LEVEL } from './unlocks.ts';
import { paysInFull, reviewXp, wordCount } from './xp.ts';

export type AttemptInput = {
  readonly attemptId: string;
  readonly book: string;
  readonly chapter: number;
  readonly startingVerse: number;
  readonly translation: string;
  readonly verseText: string;
  readonly keystrokes: readonly Keystroke[];
  readonly sessionId?: string;
  readonly revealed: boolean;
  readonly firstCharacter: boolean;
};

export type StoredAttempt =
  | { readonly summary: AttemptSummary; readonly reviewId: number }
  | { readonly error: string };

function isDifficulty(value: number): value is Difficulty {
  return Number.isInteger(value) && value >= 0 && value <= 5;
}

export const SUMMARY_REVIEW = {
  id: true,
  grade: true,
  errorCount: true,
  elapsedMs: true,
  cpm: true,
  difficulty: true,
  firstCharacter: true,
  xpEvent: { select: { amount: true } },
  userVerse: { select: { id: true, userId: true } },
} as const satisfies Prisma.UserVerseReviewSelect;

type ReviewRow = Prisma.UserVerseReviewGetPayload<{ select: typeof SUMMARY_REVIEW }>;

export async function reviewSummary(
  db: Pick<PrismaClient, 'userVerseReview'>,
  userId: string,
  review: ReviewRow,
): Promise<AttemptSummary> {
  const score: Score = {
    grade: review.grade ?? 0,
    errorCount: review.errorCount ?? 0,
    elapsedMs: review.elapsedMs ?? 0,
    cpm: review.cpm ?? 0,
    difficulty: isDifficulty(review.difficulty) ? review.difficulty : 0,
  };
  const [global, latest] = await Promise.all([
    db.userVerseReview.aggregate({ where: { userVerse: { userId } }, _avg: { cpm: true } }),
    db.userVerseReview.findFirst({
      where: { userVerseId: review.userVerse.id, reviewedAt: { not: null }, cpm: { not: null } },
      orderBy: [{ reviewedAt: 'desc' }, { id: 'desc' }],
      select: { cpm: true },
    }),
  ]);
  return {
    firstCharacter: review.firstCharacter,
    xp: review.xpEvent?.amount ?? 0,
    score,
    wpm: toWpm(score.cpm),
    globalCpm: global._avg.cpm ?? score.cpm,
    translationCpm: latest?.cpm ?? score.cpm,
  };
}

/** The stored result of an attempt that was already saved, or null when it is new. */
export async function findStoredAttempt(
  db: Pick<PrismaClient, 'userVerseReview'>,
  userId: string,
  attemptId: string,
): Promise<StoredAttempt | null> {
  const existing = await db.userVerseReview.findUnique({
    where: { attemptId },
    select: SUMMARY_REVIEW,
  });
  if (!existing) {
    return null;
  }
  if (existing.userVerse.userId !== userId) {
    return { error: 'Invalid attempt' };
  }
  return { summary: await reviewSummary(db, userId, existing), reviewId: existing.id };
}

/** Grades one attempt and writes the review, the schedule, and the XP together. */
export async function storeAttempt(
  tx: Prisma.TransactionClient,
  userId: string,
  data: AttemptInput,
  now: Date,
): Promise<StoredAttempt> {
  const existing = await findStoredAttempt(tx, userId, data.attemptId);
  if (existing) {
    return existing;
  }

  const account = await tx.user.findUnique({
    where: { id: userId },
    select: { timezone: true, experience: true },
  });
  if (!account) {
    return { error: 'Unauthorized' };
  }
  if (data.firstCharacter && experienceLevel(account.experience).level < FIRST_CHARACTER_LEVEL) {
    return { error: `First letter mode unlocks at level ${FIRST_CHARACTER_LEVEL}.` };
  }

  const reference = {
    book: data.book,
    chapter: data.chapter,
    startingVerse: data.startingVerse,
    translation: data.translation,
  };
  const saved = await tx.userVerse.findFirst({
    where: { userId, ...reference, endingVerse: null },
  });
  // The browser's copy of the passage is never trusted. Its length sets the XP.
  const verseText =
    saved?.verseText ??
    (await findBibleVerse(tx, data.book, data.chapter, data.startingVerse, data.translation))?.text;
  if (verseText === undefined || verseText !== data.verseText) {
    return { error: 'This attempt does not match the saved verse.' };
  }

  const finished = replayKeystrokes(verseText, data.keystrokes);
  if (!finished) {
    return { error: 'The verse is not finished.' };
  }

  const typedIn = data.sessionId
    ? await tx.reviewSession.findFirst({
        where: { id: data.sessionId, userId, endedAt: null },
        select: { id: true, planned: true },
      })
    : null;
  if (data.sessionId && !typedIn) {
    return { error: 'Review attempt could not be found.' };
  }

  const pending = saved
    ? await tx.userVerseReview.findFirst({
        where: {
          userVerseId: saved.id,
          reviewedAt: null,
          reviewSession: { userId, endedAt: null, planned: true },
        },
        orderBy: { id: 'asc' },
        select: { id: true, difficulty: true, reviewSessionId: true },
      })
    : null;

  // Only Daily Review hides words. Any other review shows the whole verse, even
  // when it completes a Daily Review row.
  const fromPlan = pending !== null && (typedIn === null || typedIn.planned);
  const difficulty: Difficulty =
    fromPlan && isDifficulty(pending.difficulty) ? pending.difficulty : 0;
  const score = gradeAttempt(finished, { meanCpm: null, bestGrade: null }, difficulty);
  const recall = data.revealed || data.firstCharacter ? null : difficulty;
  const timeZone = accountTimeZone(account.timezone);

  const userVerse =
    saved ?? (await tx.userVerse.create({ data: { userId, ...reference, verseText } }));

  const scoredToday =
    (await tx.userVerseReview.count({
      where: {
        userVerseId: userVerse.id,
        firstCharacter: false,
        reviewedAt: { gte: localMidnight(now, timeZone) },
      },
    })) > 0;

  const result = {
    attemptId: data.attemptId,
    reviewedAt: now,
    difficulty,
    grade: data.firstCharacter ? null : score.grade,
    errorCount: score.errorCount,
    elapsedMs: score.elapsedMs,
    cpm: data.firstCharacter ? null : score.cpm,
    keystrokes: data.keystrokes as Keystroke[],
    recall,
    firstCharacter: data.firstCharacter,
  };

  let reviewId: number;
  if (pending) {
    reviewId = pending.id;
    const elsewhere = typedIn !== null && typedIn.id !== pending.reviewSessionId;
    await tx.userVerseReview.update({
      where: { id: pending.id },
      data: { ...result, typedSessionId: elsewhere ? typedIn.id : null },
    });
    if (elsewhere) {
      await tx.reviewSession.updateMany({
        where: {
          id: pending.reviewSessionId,
          endedAt: null,
          userVerseReviews: { none: { reviewedAt: null } },
        },
        data: { endedAt: now },
      });
    }
  } else {
    // A plan holds exactly its planned rows, so an extra review never joins one.
    const open =
      typedIn && !typedIn.planned
        ? typedIn
        : await tx.reviewSession.findFirst({
            where: { userId, endedAt: null, planned: false },
            orderBy: [{ createdAt: 'desc' }, { id: 'desc' }],
            select: { id: true },
          });
    const session = open ?? (await tx.reviewSession.create({ data: { userId } }));
    const created = await tx.userVerseReview.create({
      data: { ...result, userVerseId: userVerse.id, reviewSessionId: session.id },
      select: { id: true },
    });
    reviewId = created.id;
  }

  if (!data.firstCharacter) {
    await tx.userVerse.update({
      where: { id: userVerse.id },
      data: {
        mostRecentScore: score.grade,
        highestScore: Math.max(userVerse.highestScore ?? score.grade, score.grade),
        lastReviewedAt: now,
        nextReviewAt: nextReviewAt({ grade: score.grade, now, timeZone }),
      },
    });
    const amount = reviewXp({
      grade: score.grade,
      recall,
      words: wordCount(verseText),
      full: paysInFull({
        scoredToday,
        planned: pending !== null,
        nextReviewAt: userVerse.nextReviewAt,
        now,
      }),
    });
    await tx.xpEvent.create({ data: { userId, reviewId, amount, kind: 'REVIEW', createdAt: now } });
    await tx.user.update({ where: { id: userId }, data: { experience: { increment: amount } } });
  }

  const stored = await findStoredAttempt(tx, userId, data.attemptId);
  return stored ?? { error: 'Invalid attempt' };
}
