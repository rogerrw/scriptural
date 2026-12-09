'use server';
import { revalidatePath } from 'next/cache';
import prisma from '@/prisma';
import { z } from 'zod';
import { auth } from '@/auth';
import { fetchOrCreateUserVerse } from './fetchOrCreateUserVerse';
import { placeVerseInSet } from '@/lib/userVerseLifecycle';
const AddVerseSchema = z.object({
  verseSetId: z.string(),
  book: z.string(),
  chapter: z.number(),
  startingVerse: z.number(),
  translation: z.string().default('ESV'),
});

export async function addVerseToSet(
  params: z.infer<typeof AddVerseSchema>,
): Promise<{ success: string } | { error: string }> {
  const session = await auth();
  if (!session) {
    return {
      error: 'Unauthorized',
    };
  }
  try {
    const { verseSetId, book, chapter, startingVerse, translation } = AddVerseSchema.parse(params);
    const userId = session.user?.id;
    if (!userId) {
      return { error: 'Unauthorized' };
    }
    const verseSet = await prisma.verseSet.findFirst({
      where: { id: verseSetId, userId },
      select: { id: true },
    });
    if (!verseSet) {
      return { error: 'Verse set not found' };
    }
    const prior = await prisma.userVerse.findFirst({
      where: { userId, book, chapter, startingVerse, translation },
      select: { deletedAt: true },
    });
    const userVerse = await fetchOrCreateUserVerse({
      book,
      chapter,
      startingVerse,
      translation,
    });
    if ('error' in userVerse) {
      return {
        error: userVerse.error,
      };
    }
    const placed = await placeVerseInSet(prisma, {
      verseSetId,
      userVerseId: userVerse.id,
      restored: prior?.deletedAt != null,
    });
    if ('error' in placed) {
      return placed;
    }

    revalidatePath(`/verse_sets/${verseSetId}`);

    return {
      success: 'Verse added to set successfully',
    };
  } catch (error) {
    return {
      error: `Failed to add verse to set: ${error}`,
    };
  }
}
