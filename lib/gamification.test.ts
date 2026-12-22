import assert from 'node:assert/strict';
import test from 'node:test';
import { earnedAchievementIds } from './achievements.ts';
import { rankFor } from './mastery.ts';
import {
  applyKeystroke,
  firstCharacterDeletes,
  isRequiredFirstCharacter,
  replayKeystrokes,
  startAttempt,
  type Attempt,
} from './typing.ts';
import { accountCosmetics, cosmeticRefusal, nextUnlock, unlocksBetween } from './unlocks.ts';
import { paysInFull, reviewXp, wordCount } from './xp.ts';

test('hidden words pay more, and shown words pay the lowest rate', () => {
  const at = (recall: number | null) => reviewXp({ grade: 95, recall, words: 25, full: true });
  assert.deepEqual([0, 1, 2, 3, 4, 5].map(at), [48, 71, 95, 119, 143, 190]);
  assert.equal(at(null), 48);
});

test('the length factor stays between a half and two', () => {
  const at = (words: number) => reviewXp({ grade: 100, recall: 2, words, full: true });
  assert.deepEqual([2, 12.5, 25, 50, 90].map(at), [50, 50, 100, 200, 200]);
  assert.equal(wordCount('Jesus  wept.'), 2);
});

test('a repeat pays a fifth', () => {
  assert.equal(reviewXp({ grade: 100, recall: 2, words: 25, full: false }), 20);
});

test('full pay needs a due or planned verse that has not been scored today', () => {
  const now = new Date('2026-12-18T12:00:00.000Z');
  const later = new Date('2026-12-20T00:00:00.000Z');
  const base = { scoredToday: false, planned: false, nextReviewAt: null, now };
  assert.equal(paysInFull(base), true);
  assert.equal(paysInFull({ ...base, nextReviewAt: now }), true);
  assert.equal(paysInFull({ ...base, nextReviewAt: later }), false);
  assert.equal(paysInFull({ ...base, nextReviewAt: later, planned: true }), true);
  assert.equal(paysInFull({ ...base, planned: true, scoredToday: true }), false);
});

test('ranks need recall, and Mastered needs three different days', () => {
  const proof = (recall: number, grade: number, day = '2026-12-01') => ({ recall, grade, day });
  assert.equal(rankFor([]), 'learning');
  assert.equal(rankFor([proof(0, 100)]), 'learning');
  assert.equal(rankFor([proof(1, 80)]), 'familiar');
  assert.equal(rankFor([proof(3, 89)]), 'familiar');
  assert.equal(rankFor([proof(3, 90)]), 'strong');
  assert.equal(rankFor([proof(5, 95), proof(5, 95), proof(5, 95)]), 'strong');
  assert.equal(
    rankFor([proof(5, 95), proof(5, 90, '2026-12-02'), proof(5, 90, '2026-12-09'), proof(1, 0)]),
    'mastered',
  );
});

test('achievements follow the facts', () => {
  const none = {
    reviewedVerses: 0,
    masteredVerses: 0,
    longestStreak: 0,
    perfectHidden: false,
    chapterMastered: false,
    testaments: 0,
  };
  assert.deepEqual(earnedAchievementIds(none), []);
  assert.deepEqual(
    earnedAchievementIds({ ...none, reviewedVerses: 3, masteredVerses: 10, longestStreak: 30 }),
    ['first-verse', 'first-mastered', 'mastered-10', 'streak-7', 'streak-30'],
  );
});

test('a cosmetic is refused below its level, and an unknown one always', () => {
  assert.equal(cosmeticRefusal('caretStyle', 'bar', 1), null);
  assert.equal(cosmeticRefusal('caretStyle', 'block', 1), 'Unlocks at level 2.');
  assert.equal(cosmeticRefusal('caretStyle', 'block', 2), null);
  assert.equal(cosmeticRefusal('caretStyle', 'laser', 99), 'Choose one of the options.');
  assert.deepEqual(
    accountCosmetics({
      caretStyle: 'laser',
      completionEffect: 'glow',
      typingFont: 'mono',
      profileFrame: '',
    }),
    { caretStyle: 'bar', completionEffect: 'glow', typingFont: 'mono', profileFrame: 'none' },
  );
});

test('a level-up lists what it opened', () => {
  assert.deepEqual(unlocksBetween(1, 3), ['Caret styles', 'Gethsemane dark theme']);
  assert.deepEqual(unlocksBetween(3, 4), []);
  assert.deepEqual(nextUnlock(7), { level: 10, label: 'First letter mode' });
  assert.equal(nextUnlock(20), null);
});

function required(text: string): string {
  return [...text].filter((_, index) => isRequiredFirstCharacter(text, index)).join('');
}

test('first letter mode asks for the characters in its spec', () => {
  assert.equal(required('well-known'), 'wk');
  assert.equal(required("don't"), 'd');
  assert.equal(required('144,000'), '1');
  assert.equal(required('-foo'), 'f');
  assert.equal(required('“For God — so'), 'F G  s');
});

test('first letter typing finishes the verse and replays on the server', () => {
  const text = '“For God, so loved.”';
  const options = { fillPunctuation: false, firstCharacter: true };
  let attempt: Attempt = startAttempt(text);
  [...'f g s l'].forEach((char, t) => {
    attempt = applyKeystroke(attempt, { kind: 'insert', char, t }, options);
  });
  assert.equal(attempt.status, 'finished');
  assert.equal(attempt.errorCount, 0);
  assert.equal(replayKeystrokes(text, attempt.keystrokes)?.status, 'finished');
});

test('one backspace in first letter mode returns to the typed letter', () => {
  assert.equal(firstCharacterDeletes('For God', 3), 3);
  assert.equal(firstCharacterDeletes('For God', 4), 1);
  assert.equal(firstCharacterDeletes('well-known', 10), 5);
});
