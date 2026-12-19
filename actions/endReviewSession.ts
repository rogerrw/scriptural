'use server';

import { auth } from '@/auth';
import { finishSession, type SessionReward } from '@/lib/progress';
import prisma from '@/prisma';

export async function endReviewSession(
  sessionId: string,
): Promise<{ ended: boolean; reward: SessionReward | null }> {
  const session = await auth();
  const userId = session?.user?.id;
  if (!userId) {
    return { ended: false, reward: null };
  }

  return finishSession(prisma, userId, sessionId, new Date());
}
