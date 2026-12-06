import {
  gradeAttempt,
  type Difficulty,
  type FinishedAttempt,
  type Score,
  type TypingHistory,
} from './typing.ts';

export function gradePracticeDecision(input: {
  readonly userId: string | undefined;
  readonly ownerId: string | undefined;
  readonly finished: FinishedAttempt | null;
  readonly history: TypingHistory;
  readonly difficulty: Difficulty;
}): { readonly error: string } | { readonly score: Score } {
  if (!input.userId) {
    return { error: 'Unauthorized' };
  }
  if (input.ownerId === undefined || input.ownerId !== input.userId) {
    return { error: 'Invalid attempt' };
  }
  if (input.finished === null) {
    return { error: 'The verse is not finished.' };
  }
  return {
    score: gradeAttempt(input.finished, input.history, input.difficulty),
  };
}
