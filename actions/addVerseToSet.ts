'use server';
import { revalidatePath } from 'next/cache';
import prisma from '@/prisma';
import { z } from 'zod';
import { auth } from '@/auth';
import { insertVerseSetVerse, ownsVerseSet, VERSE_SET_NOT_FOUND } from '@/lib/verseSets';
import { fetchOrCreateUserVerse } from './fetchOrCreateUserVerse';
const AddVerseSchema = z.object({
  verseSetId: z.string(),
  book: z.string(),
  chapter: z.number(),
  startingVerse: z.number(),
  translation: z.string().default('ESV'),
});

export async function addVerseToSet(params: z.infer<typeof AddVerseSchema>) {
  const userId = (await auth())?.user?.id;
  if (!userId) {
    return {
      error: 'Unauthorized',
    };
  }
  try {
    const { verseSetId, book, chapter, startingVerse, translation } = AddVerseSchema.parse(params);
    // Checked before the verse is saved, so a rejected add leaves nothing behind.
    if (!(await ownsVerseSet(prisma, userId, verseSetId))) {
      return { error: VERSE_SET_NOT_FOUND };
    }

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

    const added = await insertVerseSetVerse(prisma, {
      userId,
      verseSetId,
      userVerseId: userVerse.id,
    });
    if ('error' in added) {
      return { error: added.error };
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
