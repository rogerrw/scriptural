import type { PrismaClient } from '@prisma/client';

export async function deleteVerseSet(
  db: PrismaClient,
  input: { userId: string; verseSetId: string },
): Promise<{ success: string } | { error: string }> {
  const owned = await db.verseSet.findFirst({
    where: { id: input.verseSetId, userId: input.userId },
    select: { id: true },
  });
  if (!owned) {
    return { error: 'Verse set not found' };
  }

  await db.$transaction(async (tx) => {
    await tx.verseSetVerse.deleteMany({ where: { verseSetId: owned.id } });
    const deleted = await tx.verseSet.deleteMany({
      where: { id: owned.id, userId: input.userId },
    });
    if (deleted.count !== 1) {
      throw new Error('Verse set not found');
    }
  });

  return { success: 'Verse set deleted' };
}
