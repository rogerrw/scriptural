import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import test, { after, before, beforeEach } from 'node:test';
import { PrismaClient } from '@prisma/client';
import { backfillUser } from './backfill.ts';
import { finishSession, loadRanks, loadStreak } from './progress.ts';
import { storeAttempt, type AttemptInput, type StoredAttempt } from './storeAttempt.ts';
import type { Keystroke } from './typing.ts';

const url = process.env.TEST_POSTGRES_URL;
const skip = !url && 'TEST_POSTGRES_URL not set';
const USER = 'gamification-user';
const TEXT = 'For God so loved the world that he gave us this';
const NOW = new Date('2026-12-10T12:00:00.000Z');
const DAY = 24 * 60 * 60 * 1000;

let db: PrismaClient;

function typing(text: string): Keystroke[] {
  return [...text].map((char, index) => ({ kind: 'insert', char, t: index * 10 }));
}

function attempt(verse: number, extra: Partial<AttemptInput> = {}): AttemptInput {
  return {
    attemptId: randomUUID(),
    book: 'John',
    chapter: 3,
    startingVerse: verse,
    translation: 'ESV',
    verseText: TEXT,
    keystrokes: typing(TEXT),
    revealed: false,
    firstCharacter: false,
    ...extra,
  };
}

function save(input: AttemptInput, now = NOW): Promise<StoredAttempt> {
  return db.$transaction((tx) => storeAttempt(tx, USER, input, now));
}

async function xpOf(result: Promise<StoredAttempt>): Promise<number> {
  const stored = await result;
  assert.ok(!('error' in stored), JSON.stringify(stored));
  return stored.summary.xp;
}

function verse(startingVerse: number) {
  return db.userVerse.create({
    data: {
      userId: USER,
      book: 'John',
      chapter: 3,
      startingVerse,
      translation: 'ESV',
      verseText: TEXT,
    },
  });
}

function plan(rows: { userVerseId: number; difficulty: number }[]) {
  return db.reviewSession.create({
    data: {
      userId: USER,
      planned: true,
      createdAt: NOW,
      userVerseReviews: { create: rows.map((row) => ({ ...row, createdAt: NOW })) },
    },
  });
}

async function totalsMatch() {
  const [user, events] = await Promise.all([
    db.user.findUniqueOrThrow({ where: { id: USER } }),
    db.xpEvent.aggregate({ where: { userId: USER }, _sum: { amount: true } }),
  ]);
  assert.equal(user.experience, events._sum.amount ?? 0);
}

async function clean() {
  await db.userVerseReview.deleteMany({ where: { userVerse: { userId: USER } } });
  await db.reviewSession.deleteMany({ where: { userId: USER } });
  await db.userVerse.deleteMany({ where: { userId: USER } });
  await db.user.deleteMany({ where: { id: USER } });
  await db.bibleVerse.deleteMany();
}

before(async () => {
  if (!url) return;
  assert.ok(
    new URL(url).pathname.endsWith('_test'),
    `refusing to wipe a non-test database: ${url}`,
  );
  db = new PrismaClient({ datasourceUrl: url });
});

beforeEach(async () => {
  if (!url) return;
  await clean();
  await db.user.create({
    data: { id: USER, email: 'gamification@example.test', name: 'gamification' },
  });
  await db.bibleBook.upsert({
    where: { id: 43 },
    create: { id: 43, code: 'JHN', name: 'John', testament: 'NT' },
    update: {},
  });
  await db.bibleTranslation.upsert({
    where: { id: 'ESV' },
    create: { id: 'ESV', name: 'ESV' },
    update: {},
  });
  await db.bibleVerse.createMany({
    data: [1, 2].map((number) => ({
      bookId: 43,
      chapter: 3,
      verse: number,
      translationId: 'ESV',
      text: TEXT,
    })),
  });
});

after(async () => {
  if (!url) return;
  await clean();
  await db.$disconnect();
});

test(
  'a verse pays in full once a day, then a fifth, and a resend pays nothing',
  { skip },
  async () => {
    await verse(1);
    const first = attempt(1);
    assert.equal(await xpOf(save(first)), 25);
    assert.equal(await xpOf(save(first)), 25);
    assert.equal(await db.xpEvent.count({ where: { userId: USER } }), 1);
    assert.equal(await xpOf(save(attempt(1))), 5);
    // The next day the verse is not due yet, so it still pays a fifth.
    assert.equal(await xpOf(save(attempt(1), new Date(NOW.getTime() + DAY))), 5);
    assert.equal(await xpOf(save(attempt(1), new Date(NOW.getTime() + 30 * DAY))), 25);
    await totalsMatch();
  },
);

test('passage text the server does not hold is refused', { skip }, async () => {
  const long = `${TEXT} `.repeat(20).trim();
  const result = await save(attempt(1, { verseText: long, keystrokes: typing(long) }));
  assert.deepEqual(result, { error: 'This attempt does not match the saved verse.' });
  assert.equal(await xpOf(save(attempt(1))), 25);
});

test('Daily Review pays for hidden words, and revealing them removes that', { skip }, async () => {
  const [one, two] = [await verse(1), await verse(2)];
  await plan([
    { userVerseId: one.id, difficulty: 5 },
    { userVerseId: two.id, difficulty: 5 },
  ]);
  assert.equal(await xpOf(save(attempt(1))), 100);
  assert.equal(await xpOf(save(attempt(2, { revealed: true }))), 25);
  const rows = await db.userVerseReview.findMany({ orderBy: { id: 'asc' } });
  assert.deepEqual(
    rows.map((row) => row.recall),
    [5, null],
  );
  await totalsMatch();
});

test('a set review fills the Daily Review row at the difficulty shown', { skip }, async () => {
  const one = await verse(1);
  const daily = await plan([{ userVerseId: one.id, difficulty: 5 }]);
  const set = await db.reviewSession.create({ data: { userId: USER } });
  assert.equal(await xpOf(save(attempt(1, { sessionId: set.id }))), 25);
  const rows = await db.userVerseReview.findMany({ where: { userVerseId: one.id } });
  assert.equal(rows.length, 1);
  assert.equal(rows[0].difficulty, 0);
  assert.equal(rows[0].reviewSessionId, daily.id);
  assert.equal(rows[0].typedSessionId, set.id);
  const ended = await db.reviewSession.findUniqueOrThrow({ where: { id: daily.id } });
  assert.deepEqual(ended.endedAt, NOW);
  const setEnd = await finishSession(db, USER, set.id, NOW);
  assert.equal(setEnd.reward?.xp, 25);
  assert.deepEqual(setEnd.reward?.achievements, ['Beginner']);
  const dailyEnd = await finishSession(db, USER, daily.id, NOW);
  assert.equal(dailyEnd.reward?.xp, 0);
  assert.deepEqual(dailyEnd.reward?.achievements, []);
});

test('a review after a verse was once typed well is stored at difficulty 0', { skip }, async () => {
  await verse(1);
  await save(attempt(1));
  await save(attempt(1));
  const rows = await db.userVerseReview.findMany();
  assert.deepEqual(
    rows.map((row) => row.difficulty),
    [0, 0],
  );
});

test('a Daily Review ends only when every verse is typed, then counts', { skip }, async () => {
  const [one, two] = [await verse(1), await verse(2)];
  const daily = await plan([
    { userVerseId: one.id, difficulty: 0 },
    { userVerseId: two.id, difficulty: 0 },
  ]);
  await save(attempt(1));
  assert.equal((await finishSession(db, USER, daily.id, NOW)).ended, false);
  assert.equal((await loadStreak(db, USER, 'UTC', NOW)).count, 0);
  await save(attempt(2));
  const { ended, reward } = await finishSession(db, USER, daily.id, NOW);
  assert.equal(ended, true);
  assert.equal(reward?.xp, 50);
  assert.equal(reward?.streak, 1);
  assert.deepEqual(reward?.achievements, ['Beginner']);
});

test('the end of a session reports the level-up and what it opened', { skip }, async () => {
  const one = await verse(1);
  await db.user.update({ where: { id: USER }, data: { experience: 90 } });
  const daily = await plan([{ userVerseId: one.id, difficulty: 5 }]);
  await save(attempt(1));
  const { reward } = await finishSession(db, USER, daily.id, NOW);
  assert.equal(reward?.level, 2);
  assert.equal(reward?.leveledUp, true);
  assert.deepEqual(reward?.unlocked, ['Caret styles']);
  assert.deepEqual(reward?.achievements, ['Beginner', 'Word Perfect']);
});

test(
  'first letter mode needs level 10, then finishes the row and pays nothing',
  { skip },
  async () => {
    const one = await verse(1);
    await plan([{ userVerseId: one.id, difficulty: 5 }]);
    const locked = await save(attempt(1, { firstCharacter: true }));
    assert.deepEqual(locked, { error: 'First letter mode unlocks at level 10.' });
    await db.user.update({ where: { id: USER }, data: { experience: 4500 } });
    assert.equal(await xpOf(save(attempt(1, { firstCharacter: true }))), 0);
    const row = await db.userVerseReview.findFirstOrThrow();
    assert.equal(row.firstCharacter, true);
    assert.equal(row.cpm, null);
    assert.deepEqual(row.reviewedAt, NOW);
    const after = await db.userVerse.findUniqueOrThrow({ where: { id: one.id } });
    assert.equal(after.highestScore, null);
    assert.equal(after.nextReviewAt, null);
    assert.equal(await db.xpEvent.count({ where: { userId: USER } }), 0);
  },
);

test(
  'three hidden days master a verse, and a whole chapter earns its badge',
  { skip },
  async () => {
    const [one, two] = [await verse(1), await verse(2)];
    let last = '';
    for (const offset of [0, 1, 2]) {
      const now = new Date(NOW.getTime() + offset * DAY);
      const daily = await plan([
        { userVerseId: one.id, difficulty: 5 },
        { userVerseId: two.id, difficulty: 5 },
      ]);
      await save(attempt(1), now);
      await save(attempt(2), now);
      await finishSession(db, USER, daily.id, now);
      last = daily.id;
    }
    assert.deepEqual([...(await loadRanks(db, USER, 'UTC')).values()], ['mastered', 'mastered']);
    const held = await db.userAchievement.findMany({ where: { userId: USER } });
    assert.deepEqual(held.map((row) => row.achievementId).sort(), [
      'chapter-mastered',
      'first-mastered',
      'first-verse',
      'perfect-hidden',
    ]);
    assert.ok(last);
    await totalsMatch();
  },
);

test('past reviews are credited once a day, at the low rate, and only once', { skip }, async () => {
  const one = await verse(1);
  const daily = await plan([
    { userVerseId: one.id, difficulty: 5 },
    { userVerseId: one.id, difficulty: 3 },
  ]);
  const [first, second] = await db.userVerseReview.findMany({ orderBy: { id: 'asc' } });
  const typed = (minutes: number) => new Date(NOW.getTime() + minutes * 60_000);
  await db.userVerseReview.update({
    where: { id: first.id },
    data: { grade: 100, reviewedAt: typed(1) },
  });
  await db.userVerseReview.update({
    where: { id: second.id },
    data: { grade: 100, reviewedAt: typed(2) },
  });
  // A redo: written the moment it finished, at a guessed difficulty.
  await db.userVerseReview.create({
    data: {
      userVerseId: one.id,
      reviewSessionId: daily.id,
      difficulty: 5,
      grade: 100,
      reviewedAt: typed(3),
      createdAt: typed(3),
    },
  });
  assert.deepEqual(await backfillUser(db, USER, NOW), { reviews: 3, xp: 25 });
  assert.deepEqual(await backfillUser(db, USER, NOW), { reviews: 0, xp: 0 });
  const rows = await db.userVerseReview.findMany({ orderBy: { id: 'asc' } });
  assert.deepEqual(
    rows.map((row) => row.recall),
    [4, 3, null],
  );
  assert.deepEqual([...(await loadRanks(db, USER, 'UTC')).values()], ['strong']);
  await totalsMatch();
});
