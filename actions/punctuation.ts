'use server';

import { auth } from '@/auth';
import { punctuationWrite } from '@/lib/reviewSettings';
import prisma from '@/prisma';

export async function updatePunctuationRequired(input: {
  punctuationRequired: unknown;
}): Promise<{ success: string } | { error: string }> {
  const session = await auth();
  const decision = punctuationWrite(session?.user?.id, input.punctuationRequired);
  if ('error' in decision) {
    return { error: decision.error };
  }

  await prisma.user.update({
    where: { id: decision.userId },
    data: { punctuationRequired: decision.punctuationRequired },
  });

  return { success: 'Punctuation saved.' };
}
