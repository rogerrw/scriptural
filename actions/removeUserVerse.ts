'use server';

import { revalidatePath } from 'next/cache';
import { z } from 'zod';
import { auth } from '@/auth';
import prisma from '@/prisma';
import { removeUserVerse as removeOwnedVerse } from '@/lib/userVerseLifecycle';

const RemoveUserVerseSchema = z.object({
  userVerseId: z.number().int().positive(),
});

export async function removeUserVerse(
  input: z.infer<typeof RemoveUserVerseSchema>,
): Promise<{ success: string } | { error: string }> {
  const userId = (await auth())?.user?.id;
  if (!userId) {
    return { error: 'Unauthorized' };
  }

  const parsed = RemoveUserVerseSchema.safeParse(input);
  if (!parsed.success) {
    return { error: 'Invalid verse' };
  }

  try {
    const result = await removeOwnedVerse(prisma, {
      userId,
      userVerseId: parsed.data.userVerseId,
    });
    if ('success' in result) {
      revalidatePath('/');
      revalidatePath('/verse_sets', 'layout');
    }
    return result;
  } catch (error) {
    console.error('Failed to remove verse', error);
    return { error: 'Could not remove this verse' };
  }
}
