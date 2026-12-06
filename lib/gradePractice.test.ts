import assert from 'node:assert/strict';
import test from 'node:test';
import { gradePracticeDecision } from './gradePractice.ts';
import { replayKeystrokes, type FinishedAttempt } from './typing.ts';

function finished(verse: string): FinishedAttempt {
  const attempt = replayKeystrokes(
    verse,
    [...verse].map((char, index) => ({ kind: 'insert' as const, char, t: index * 80 })),
  );
  assert.ok(attempt);
  return attempt;
}

test('gradePractice with no session returns Unauthorized', () => {
  const decision = gradePracticeDecision({
    userId: undefined,
    ownerId: 'user-1',
    finished: finished('Jesus wept.'),
    history: { meanCpm: 250, bestGrade: 90 },
    difficulty: 0,
  });
  assert.deepEqual(decision, { error: 'Unauthorized' });
});

test('gradePractice on someone else row returns an error', () => {
  const decision = gradePracticeDecision({
    userId: 'user-1',
    ownerId: 'user-2',
    finished: finished('Jesus wept.'),
    history: { meanCpm: 250, bestGrade: 90 },
    difficulty: 0,
  });
  assert.deepEqual(decision, { error: 'Invalid attempt' });
});

test('gradePractice on an unfinished pass returns an error', () => {
  const decision = gradePracticeDecision({
    userId: 'user-1',
    ownerId: 'user-1',
    finished: null,
    history: { meanCpm: 250, bestGrade: 90 },
    difficulty: 0,
  });
  assert.deepEqual(decision, { error: 'The verse is not finished.' });
});

test('gradePractice scores a finished pass without needing a write', () => {
  const attempt = finished('Jesus wept.');
  const decision = gradePracticeDecision({
    userId: 'user-1',
    ownerId: 'user-1',
    finished: attempt,
    history: { meanCpm: 250, bestGrade: 90 },
    difficulty: 0,
  });
  assert.equal('score' in decision, true);
  if ('score' in decision) {
    assert.equal(decision.score.errorCount, 0);
    assert.ok(decision.score.grade > 0);
  }
});
