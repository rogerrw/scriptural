import { Prisma, type PrismaClient, type UserVerse } from '@prisma/client';

export const liveUserVerse = { deletedAt: null } as const;

type VerseKey = {
  userId: string;
  book: string;
  chapter: number;
  startingVerse: number;
  translation: string;
};

export function practicedVerseWhere(userId: string) {
  return {
    userId,
    ...liveUserVerse,
    userVerseReviews: { some: { reviewedAt: { not: null } } },
  };
}

export async function removeUserVerse(
  db: PrismaClient,
  input: { userId: string; userVerseId: number },
): Promise<{ success: string } | { error: string }> {
  const removedAt = new Date();
  const removed = await db.userVerse.updateMany({
    where: { id: input.userVerseId, userId: input.userId, deletedAt: null },
    data: { deletedAt: removedAt },
  });
  if (removed.count !== 1) {
    return { error: 'Verse not found' };
  }
  return { success: 'Verse removed' };
}

export async function restoreUserVerse(
  db: PrismaClient,
  key: VerseKey,
): Promise<{ verse: UserVerse; restored: boolean } | null> {
  const match = await db.userVerse.findFirst({ where: key });
  if (!match) {
    return null;
  }
  if (!match.deletedAt) {
    return { verse: match, restored: false };
  }
  const verse = await db.userVerse.update({
    where: { id: match.id },
    data: { deletedAt: null },
  });
  return { verse, restored: true };
}

export async function placeVerseInSet(
  db: PrismaClient,
  input: { verseSetId: string; userVerseId: number; restored: boolean },
): Promise<{ success: string } | { error: string }> {
  const existing = await db.verseSetVerse.findFirst({
    where: { verseSetId: input.verseSetId, userVerseId: input.userVerseId },
    select: { id: true },
  });
  if (existing) {
    if (input.restored) {
      return { success: 'Verse added to set successfully' };
    }
    return { error: 'Already in this set' };
  }
  await db.verseSetVerse.create({
    data: { verseSetId: input.verseSetId, userVerseId: input.userVerseId },
  });
  return { success: 'Verse added to set successfully' };
}

export type PreparedAttempt =
  | { error: string }
  | {
      userVerseId: number | null;
      pending: { id: number; difficulty: number } | null;
    };

export async function prepareAttemptVerse(
  tx: Prisma.TransactionClient,
  input: {
    userId: string;
    saved: { id: number; deletedAt: Date | null } | null;
    ownedSessionId: string | null;
  },
): Promise<PreparedAttempt> {
  if (!input.saved) {
    return { userVerseId: null, pending: null };
  }

  if (input.saved.deletedAt) {
    const pending = await tx.userVerseReview.findFirst({
      where: {
        userVerseId: input.saved.id,
        reviewedAt: null,
        reviewSession: input.ownedSessionId
          ? { id: input.ownedSessionId, userId: input.userId, endedAt: null }
          : { userId: input.userId, endedAt: null, planned: true },
      },
      orderBy: { id: 'asc' },
      select: { id: true, difficulty: true },
    });
    if (!pending) {
      return { error: 'This verse was removed.' };
    }
    return { userVerseId: input.saved.id, pending };
  }

  const pending = input.ownedSessionId
    ? null
    : await tx.userVerseReview.findFirst({
        where: {
          userVerseId: input.saved.id,
          reviewedAt: null,
          reviewSession: { userId: input.userId, endedAt: null, planned: true },
        },
        orderBy: { id: 'asc' },
        select: { id: true, difficulty: true },
      });

  return { userVerseId: input.saved.id, pending };
}
