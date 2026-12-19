'use server';

import { Prisma } from '@prisma/client';
import { z } from 'zod';
import { auth } from '@/auth';
import prisma from '@/prisma';
import { awardAchievements } from '@/lib/progress';
import { findStoredAttempt, storeAttempt, type StoredAttempt } from '@/lib/storeAttempt';
import type { Keystroke } from '@/lib/typing';

const KeystrokeSchema = z.discriminatedUnion('kind', [
  z.object({
    kind: z.literal('insert'),
    char: z.string().length(1),
    t: z.number().int().nonnegative(),
  }),
  z.object({
    kind: z.literal('delete'),
    t: z.number().int().nonnegative(),
  }),
]);

const RecordAttemptSchema = z.object({
  attemptId: z.string().uuid(),
  book: z.string().min(1).max(40),
  chapter: z.number().int().positive(),
  startingVerse: z.number().int().positive(),
  translation: z.string().min(1).max(20),
  verseText: z.string().min(1).max(4000),
  keystrokes: z.array(KeystrokeSchema).min(1).max(8000),
  sessionId: z.string().min(1).optional(),
  revealed: z.boolean().default(false),
  firstCharacter: z.boolean().default(false),
});

export async function recordAttempt(
  input: z.input<typeof RecordAttemptSchema>,
): Promise<StoredAttempt> {
  const session = await auth();
  const userId = session?.user?.id;
  if (!userId) {
    return { error: 'Unauthorized' };
  }

  const parsed = RecordAttemptSchema.safeParse(input);
  if (!parsed.success) {
    return { error: 'Invalid attempt' };
  }

  const data = { ...parsed.data, keystrokes: parsed.data.keystrokes as Keystroke[] };
  if (data.keystrokes[0].t !== 0) {
    return { error: 'Invalid attempt' };
  }
  for (let index = 1; index < data.keystrokes.length; index += 1) {
    if (data.keystrokes[index].t < data.keystrokes[index - 1].t) {
      return { error: 'Invalid attempt' };
    }
  }

  const now = new Date();
  let result: StoredAttempt;
  try {
    result = await prisma.$transaction((tx) => storeAttempt(tx, userId, data, now));
  } catch (error) {
    if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === 'P2002') {
      const stored = await findStoredAttempt(prisma, userId, data.attemptId);
      return stored ?? { error: 'Invalid attempt' };
    }
    throw error;
  }

  if (!('error' in result)) {
    // The grade is already saved. A failure here is made up by the next review.
    await awardAchievements(prisma, userId, now).catch((error: unknown) => {
      console.error('Achievements were not checked', error);
    });
  }
  return result;
}
