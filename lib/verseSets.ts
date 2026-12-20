import type { PrismaClient } from '@prisma/client';

export const VERSE_SET_NOT_FOUND = 'Verse set not found';
export const ALREADY_IN_SET = 'Already in this set';

/** Reads one set with its verses. Returns null when the set is missing or belongs to someone else. */
export async function findOwnedVerseSet(
  db: Pick<PrismaClient, 'verseSet'>,
  userId: string,
  verseSetId: string,
) {
  return db.verseSet.findFirst({
    where: { id: verseSetId, userId },
    include: {
      verses: {
        orderBy: { id: 'asc' },
        include: { userVerse: true },
      },
    },
  });
}

/** Whether the set exists and belongs to this person. */
export async function ownsVerseSet(
  db: Pick<PrismaClient, 'verseSet'>,
  userId: string,
  verseSetId: string,
): Promise<boolean> {
  return (await db.verseSet.count({ where: { id: verseSetId, userId } })) > 0;
}

/**
 * Adds a saved verse to a set. Both must belong to this person. The set row
 * stays locked until the insert commits, so two adds at once cannot both miss
 * the existing membership.
 */
export async function insertVerseSetVerse(
  db: Pick<PrismaClient, '$transaction'>,
  input: { readonly userId: string; readonly verseSetId: string; readonly userVerseId: number },
): Promise<{ error: string } | { id: number }> {
  const { userId, verseSetId, userVerseId } = input;
  return db.$transaction(async (tx) => {
    const locked = await tx.$queryRaw<{ id: string }[]>`
      SELECT "id" FROM "verse_sets"
      WHERE "id" = ${verseSetId} AND "userId" = ${userId}
      FOR UPDATE`;
    if (locked.length === 0) {
      return { error: VERSE_SET_NOT_FOUND };
    }

    const owned = await tx.userVerse.count({ where: { id: userVerseId, userId } });
    if (owned === 0) {
      return { error: 'Verse not found' };
    }

    const existing = await tx.verseSetVerse.findFirst({
      where: { verseSetId, userVerseId },
      select: { id: true },
    });
    if (existing) {
      return { error: ALREADY_IN_SET };
    }

    return tx.verseSetVerse.create({
      data: { verseSetId, userVerseId },
      select: { id: true },
    });
  });
}
