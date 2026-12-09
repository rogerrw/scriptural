'use server';

import prisma from '@/prisma';
import { liveUserVerse } from '@/lib/userVerseLifecycle';

export async function fetchUserVerses(userId: string) {
  return prisma.userVerse.findMany({
    where: { userId, ...liveUserVerse },
    orderBy: { id: 'asc' },
  });
}
