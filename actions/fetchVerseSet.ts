'use server';

import prisma from '@/prisma';
import { liveUserVerse } from '@/lib/userVerseLifecycle';

export async function fetchVerseSet(id: string) {
  const verseSet = await prisma.verseSet.findUnique({
    where: {
      id,
    },
    include: {
      verses: {
        where: { userVerse: liveUserVerse },
        orderBy: { id: 'asc' },
        include: {
          userVerse: true,
        },
      },
    },
  });
  if (!verseSet) {
    return {
      error: 'Verse set not found',
    };
  }

  return {
    ...verseSet,
  };
}
