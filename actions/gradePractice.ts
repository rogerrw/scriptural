'use server';

import { z } from 'zod';
import { auth } from '@/auth';
import { gradePracticeDecision } from '@/lib/gradePractice';
import { replayKeystrokes, type Difficulty, type Keystroke, type Score } from '@/lib/typing';
import prisma from '@/prisma';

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

const GradePracticeSchema = z.object({
  reviewId: z.number().int().positive(),
  verseText: z.string().min(1).max(4000),
  keystrokes: z.array(KeystrokeSchema).min(1).max(8000),
});

function isDifficulty(value: number): value is Difficulty {
  return Number.isInteger(value) && value >= 0 && value <= 5;
}

export async function gradePractice(
  input: z.infer<typeof GradePracticeSchema>,
): Promise<{ score: Score } | { error: string }> {
  const session = await auth();
  const userId = session?.user?.id;
  const parsed = GradePracticeSchema.safeParse(input);
  if (!parsed.success) {
    return { error: 'Invalid attempt' };
  }

  const row = await prisma.userVerseReview.findUnique({
    where: { id: parsed.data.reviewId },
    select: {
      difficulty: true,
      userVerse: {
        select: {
          userId: true,
          book: true,
          chapter: true,
          startingVerse: true,
        },
      },
    },
  });

  const finished = replayKeystrokes(parsed.data.verseText, parsed.data.keystrokes as Keystroke[]);
  const [mean, best] =
    userId && row
      ? await Promise.all([
          prisma.userVerseReview.aggregate({
            where: { userVerse: { userId }, reviewedAt: { not: null } },
            _avg: { cpm: true },
          }),
          prisma.userVerseReview.aggregate({
            where: {
              reviewedAt: { not: null },
              userVerse: {
                userId,
                book: row.userVerse.book,
                chapter: row.userVerse.chapter,
                startingVerse: row.userVerse.startingVerse,
                endingVerse: null,
              },
            },
            _max: { grade: true },
          }),
        ])
      : [null, null];

  const decision = gradePracticeDecision({
    userId,
    ownerId: row?.userVerse.userId,
    finished,
    history: {
      meanCpm: mean?._avg.cpm ?? null,
      bestGrade: best?._max.grade ?? null,
    },
    difficulty: row && isDifficulty(row.difficulty) ? row.difficulty : 0,
  });
  if ('error' in decision) {
    return { error: decision.error };
  }
  return { score: decision.score };
}
