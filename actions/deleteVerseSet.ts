'use server';

import { revalidatePath } from 'next/cache';
import { z } from 'zod';
import { auth } from '@/auth';
import prisma from '@/prisma';
import { deleteVerseSet as removeOwnedVerseSet } from '@/lib/deleteVerseSet';

const DeleteVerseSetSchema = z.object({
  verseSetId: z.string().min(1),
});

export async function deleteVerseSet(
  input: z.infer<typeof DeleteVerseSetSchema>,
): Promise<{ success: string } | { error: string }> {
  const userId = (await auth())?.user?.id;
  if (!userId) {
    return { error: 'Unauthorized' };
  }

  const parsed = DeleteVerseSetSchema.safeParse(input);
  if (!parsed.success) {
    return { error: 'Invalid verse set' };
  }

  try {
    const result = await removeOwnedVerseSet(prisma, {
      userId,
      verseSetId: parsed.data.verseSetId,
    });
    if ('success' in result) {
      revalidatePath('/verse_sets');
      revalidatePath(`/verse_sets/${parsed.data.verseSetId}`);
    }
    return result;
  } catch (error) {
    console.error('Failed to delete verse set', error);
    return { error: 'Could not delete this verse set' };
  }
}
