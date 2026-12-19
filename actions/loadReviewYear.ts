'use server';

import { auth } from '@/auth';
import prisma from '@/prisma';
import { loadProfileYear } from '@/lib/profileStats';
import type { ReviewYear } from '@/lib/review-year';

export async function loadReviewYear(timeZoneInput: string): Promise<ReviewYear> {
  const session = await auth();
  const userId = session?.user?.id;
  if (!userId) {
    throw new Error('Unauthorized');
  }

  return loadProfileYear(prisma, userId, timeZoneInput, new Date());
}
