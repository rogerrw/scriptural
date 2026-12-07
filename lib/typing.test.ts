import assert from 'node:assert/strict';
import test from 'node:test';
import {
  applyKeystroke,
  fillPendingPunctuation,
  gradeAttempt,
  passageTokens,
  replayKeystrokes,
  startAttempt,
  wordsHiddenLabel,
  type Attempt,
  type Keystroke,
} from './typing.ts';

function typeEach(text: string, stepMs: number): Keystroke[] {
  return [...text].map((char, index) => ({ kind: 'insert' as const, char, t: index * stepMs }));
}

test('a clean verse scores 100', () => {
  const verse = 'Jesus wept.';
  const finished = replayKeystrokes(verse, typeEach(verse, 100));
  assert.ok(finished);
  assert.equal(finished.elapsedMs, 1000);
  assert.equal(finished.errorCount, 0);
  const score = gradeAttempt(finished, { meanCpm: null, bestGrade: null });
  assert.equal(score.difficulty, 0);
  assert.equal(score.cpm, 660);
  assert.equal(score.grade, 100);
});

test('one error in a two-word verse scores 75, whatever the pace or tier', () => {
  const verse = 'Jesus wept.';
  const keys: Keystroke[] = [
    ...typeEach('Jesus wepr', 100),
    { kind: 'delete', t: 1000 },
    { kind: 'insert', char: 't', t: 1100 },
    { kind: 'insert', char: '.', t: 1200 },
  ];
  const finished = replayKeystrokes(verse, keys);
  assert.ok(finished);
  assert.equal(finished.errorCount, 1);
  const fast = gradeAttempt(finished, { meanCpm: 600, bestGrade: 100 });
  const slow = gradeAttempt(finished, { meanCpm: 50, bestGrade: 0 }, 5);
  assert.equal(fast.grade, 75);
  assert.equal(slow.grade, 75);
  assert.equal(slow.difficulty, 5);
});

test('deleting a correct character counts and deleting a wrong one does not', () => {
  let attempt: Attempt = startAttempt('In the beginning');
  attempt = applyKeystroke(attempt, { kind: 'insert', char: 'I', t: 0 });
  attempt = applyKeystroke(attempt, { kind: 'delete', t: 10 });
  assert.equal(attempt.errorCount, 1);
  attempt = applyKeystroke(attempt, { kind: 'insert', char: 'X', t: 20 });
  const afterWrong = attempt.errorCount;
  attempt = applyKeystroke(attempt, { kind: 'delete', t: 30 });
  assert.equal(attempt.errorCount, afterWrong);
});

test('a log that stops early does not finish', () => {
  assert.equal(replayKeystrokes('Jesus wept.', typeEach('Jesus', 50)), null);
});

test('one error in a three-word verse costs one sixth of the score', () => {
  let attempt: Attempt = startAttempt('In the beginning');
  for (const char of 'In the beginnin') {
    attempt = applyKeystroke(attempt, { kind: 'insert', char, t: 10 });
  }
  attempt = applyKeystroke(attempt, { kind: 'insert', char: 'X', t: 20 });
  attempt = applyKeystroke(attempt, { kind: 'delete', t: 30 });
  attempt = applyKeystroke(attempt, { kind: 'insert', char: 'g', t: 40 });
  assert.equal(attempt.status, 'finished');
  assert.equal(attempt.errorCount, 1);
  if (attempt.status !== 'finished') {
    return;
  }
  const score = gradeAttempt(attempt, { meanCpm: null, bestGrade: null });
  assert.ok(Math.abs(score.grade - 500 / 6) < 0.001);
});

test('errors past the word count score 0, and a slow clean verse still scores 100', () => {
  const clean = replayKeystrokes('Ab', [
    { kind: 'insert', char: 'A', t: 0 },
    { kind: 'insert', char: 'b', t: 60_000 },
  ]);
  assert.ok(clean);
  assert.equal(gradeAttempt(clean, { meanCpm: 250, bestGrade: null }, 5).grade, 100);

  let attempt: Attempt = startAttempt('Ab');
  attempt = applyKeystroke(attempt, { kind: 'insert', char: 'X', t: 0 });
  attempt = applyKeystroke(attempt, { kind: 'delete', t: 10 });
  attempt = applyKeystroke(attempt, { kind: 'insert', char: 'Y', t: 20 });
  attempt = applyKeystroke(attempt, { kind: 'delete', t: 30 });
  attempt = applyKeystroke(attempt, { kind: 'insert', char: 'A', t: 40 });
  attempt = applyKeystroke(attempt, { kind: 'insert', char: 'b', t: 50 });
  assert.equal(attempt.status, 'finished');
  assert.ok(attempt.errorCount >= 1);
  assert.equal(gradeAttempt(attempt, { meanCpm: null, bestGrade: null }).grade, 0);
});

test('a space inside a word is rejected and marks that word', () => {
  const attempt = applyKeystroke(startAttempt('In the beginning'), {
    kind: 'insert',
    char: ' ',
    t: 10,
  });
  assert.equal(attempt.typed, '');
  assert.equal(attempt.errorCount, 0);
  assert.deepEqual(attempt.keystrokes, []);
  assert.deepEqual(attempt.rejectedWord, { start: 0, end: 2 });
});

test('a space at a word boundary is accepted', () => {
  let attempt: Attempt = startAttempt('In the');
  for (const char of 'In') {
    attempt = applyKeystroke(attempt, { kind: 'insert', char, t: 10 });
  }
  attempt = applyKeystroke(attempt, { kind: 'insert', char: ' ', t: 20 });
  assert.equal(attempt.typed, 'In ');
  assert.equal(attempt.rejectedWord, null);
  assert.equal(attempt.keystrokes.length, 3);
});

test('a second space is rejected', () => {
  let attempt: Attempt = startAttempt('In the');
  for (const char of 'In ') {
    attempt = applyKeystroke(attempt, { kind: 'insert', char, t: 10 });
  }
  const after = applyKeystroke(attempt, { kind: 'insert', char: ' ', t: 30 });
  assert.equal(after.typed, 'In ');
  assert.equal(after.keystrokes.length, attempt.keystrokes.length);
  assert.deepEqual(after.rejectedWord, { start: 3, end: 6 });
});

test('a delete after a rejected space clears the mark and stays out of the log', () => {
  let attempt: Attempt = startAttempt('In the');
  attempt = applyKeystroke(attempt, { kind: 'insert', char: 'I', t: 0 });
  attempt = applyKeystroke(attempt, { kind: 'insert', char: ' ', t: 10 });
  assert.ok(attempt.rejectedWord);
  attempt = applyKeystroke(attempt, { kind: 'delete', t: 20 });
  assert.equal(attempt.typed, '');
  assert.equal(attempt.rejectedWord, null);
  assert.deepEqual(
    attempt.keystrokes.map((keystroke) => keystroke.kind),
    ['insert', 'delete'],
  );
  const replayed = replayKeystrokes('In the', attempt.keystrokes);
  assert.equal(replayed, null);
});

test('punctuation off fills a trailing period and an apostrophe', () => {
  const options = { fillPunctuation: true };
  let attempt: Attempt = startAttempt("don't stop.");
  for (const char of 'dont stop') {
    attempt = applyKeystroke(attempt, { kind: 'insert', char, t: 40 }, options);
  }
  assert.equal(attempt.status, 'finished');
  if (attempt.status === 'finished') {
    assert.equal(attempt.typed, "don't stop.");
    assert.equal(attempt.elapsedMs, 40);
  }
  const logged = attempt.keystrokes
    .filter((keystroke) => keystroke.kind === 'insert')
    .map((keystroke) => (keystroke.kind === 'insert' ? keystroke.char : ''))
    .join('');
  assert.equal(logged, "don't stop.");
});

test('leading punctuation is filled with the first real insert', () => {
  const attempt = applyKeystroke(
    startAttempt('(Hello)'),
    { kind: 'insert', char: 'H', t: 15 },
    { fillPunctuation: true },
  );
  assert.equal(attempt.typed, '(H');
  assert.deepEqual(
    attempt.keystrokes.map((keystroke) => (keystroke.kind === 'insert' ? keystroke.char : '')),
    ['(', 'H'],
  );
});

test('punctuation on leaves the marks for the person to type', () => {
  let attempt: Attempt = startAttempt('Amen.');
  for (const char of 'Amen') {
    attempt = applyKeystroke(attempt, { kind: 'insert', char, t: 5 });
  }
  assert.equal(attempt.status, 'typing');
  assert.equal(attempt.typed, 'Amen');
  const finished = fillPendingPunctuation(attempt, 5);
  assert.equal(finished.typed, 'Amen.');
});

test('words hidden labels match the honest skip scale', () => {
  assert.equal(wordsHiddenLabel(0), 'words hidden: None');
  assert.equal(wordsHiddenLabel(1), 'words hidden: 20%');
  assert.equal(wordsHiddenLabel(2), 'words hidden: 25%');
  assert.equal(wordsHiddenLabel(3), 'words hidden: 33%');
  assert.equal(wordsHiddenLabel(4), 'words hidden: 50%');
  assert.equal(wordsHiddenLabel(5), 'words hidden: 100%');
});

test('passage tokens hide every stride word and shift with the offset', () => {
  const verse = 'one two three four five six';
  assert.deepEqual(
    passageTokens(verse, 0)
      .filter((token) => token.kind === 'word')
      .map((token) => token.hidden),
    [false, false, false, false, false, false],
  );
  assert.deepEqual(
    passageTokens(verse, 1)
      .filter((token) => token.kind === 'word')
      .map((token) => token.hidden),
    [false, false, false, false, true, false],
  );
  assert.deepEqual(
    passageTokens(verse, 5)
      .filter((token) => token.kind === 'word')
      .map((token) => token.hidden),
    [true, true, true, true, true, true],
  );
  assert.deepEqual(
    passageTokens(verse, 1, 1)
      .filter((token) => token.kind === 'word')
      .map((token) => token.hidden),
    [false, false, false, true, false, false],
  );
});
