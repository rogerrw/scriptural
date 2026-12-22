'use server';

import { auth } from '@/auth';
import { findOwnedVerseSet, VERSE_SET_NOT_FOUND } from '@/lib/verseSets';
import prisma from '@/prisma';

export async function fetchVerseSet(id: string) {
  const userId = (await auth())?.user?.id;
  const verseSet = userId ? await findOwnedVerseSet(prisma, userId, id) : null;
  return verseSet ?? { error: VERSE_SET_NOT_FOUND };
}
