import assert from 'node:assert/strict';
import test, { after, before, beforeEach } from 'node:test';
import { PrismaClient } from '@prisma/client';
import { loadExperienceLeaders, loadPopularVerses } from './leaderboard.ts';
import { profileImagePath } from './profile.ts';

const url = process.env.TEST_POSTGRES_URL;
const skip = !url && 'TEST_POSTGRES_URL not set';

let db: PrismaClient;

async function user(
  id: string,
  data: { experience?: number; created_at?: Date; verified?: boolean; image?: string } = {},
) {
  const { verified = true, ...columns } = data;
  await db.user.create({
    data: {
      id,
      name: id,
      email: `${id}@private.test`,
      password: 'secret-hash',
      emailVerified: verified ? new Date() : null,
      created_at: new Date('2026-01-01T00:00:00Z'),
      ...columns,
    },
  });
  return id;
}

type Reference = {
  book?: string;
  chapter?: number;
  startingVerse?: number;
  endingVerse?: number | null;
  translation?: string;
};

async function verse(
  userId: string,
  reference: Reference = {},
  review: { reviewedAt: Date | null; grade?: number; cpm?: number | null } | null = {
    reviewedAt: new Date(),
    grade: 90,
  },
) {
  await db.userVerse.create({
    data: {
      userId,
      book: 'John',
      chapter: 3,
      startingVerse: 16,
      translation: 'ESV',
      verseText: 'private verse text',
      ...reference,
      userVerseReviews: review
        ? {
            create: {
              difficulty: 0,
              ...review,
              reviewSession: { create: { userId } },
            },
          }
        : undefined,
    },
  });
}

before(() => {
  if (!url) return;
  assert.ok(
    new URL(url).pathname.endsWith('_test'),
    `refusing to wipe a non-test database: ${url}`,
  );
  db = new PrismaClient({ datasourceUrl: url });
});

beforeEach(async () => {
  if (!url) return;
  await db.$executeRawUnsafe('TRUNCATE users RESTART IDENTITY CASCADE');
});

after(async () => {
  await db?.$disconnect();
});

async function ranking(viewerId: string, limit?: number) {
  const { leaders, viewer } = await loadExperienceLeaders(db, { viewerId, limit });
  return {
    leaders: leaders.map((leader) => [leader.rank, leader.id]),
    viewer: viewer && [viewer.rank, viewer.id],
  };
}

test('experience ranks by points, then account age, then id', { skip }, async () => {
  const older = new Date('2025-01-01T00:00:00Z');
  await user('lb-b', { experience: 50 });
  await user('lb-a', { experience: 50 });
  await user('lb-z-older', { experience: 50, created_at: older });
  await user('lb-top', { experience: 299 });
  await user('lb-zero', { created_at: older });
  assert.deepEqual(await ranking('lb-a'), {
    leaders: [
      [1, 'lb-top'],
      [2, 'lb-z-older'],
      [3, 'lb-a'],
      [4, 'lb-b'],
      [5, 'lb-zero'],
    ],
    viewer: null,
  });
});

test('experience leaves out unverified users, the viewer included', { skip }, async () => {
  await user('lb-hidden', { experience: 900, verified: false });
  assert.deepEqual(await ranking('lb-hidden'), { leaders: [], viewer: null });

  await user('lb-ada', { experience: 10 });
  await user('lb-ben', { experience: 5 });
  assert.deepEqual(await ranking('lb-hidden', 1), { leaders: [[1, 'lb-ada']], viewer: null });
  assert.deepEqual(await ranking('lb-ben', 1), {
    leaders: [[1, 'lb-ada']],
    viewer: [2, 'lb-ben'],
  });
});

test('experience stops at ten and ranks a viewer outside them', { skip }, async () => {
  for (let index = 1; index <= 13; index += 1) {
    await user(`lb-${index}`, { experience: 1000 - index });
  }
  const top = Array.from({ length: 10 }, (_, index) => [index + 1, `lb-${index + 1}`]);
  assert.deepEqual(await ranking('lb-10'), { leaders: top, viewer: null });
  assert.deepEqual(await ranking('lb-11'), { leaders: top, viewer: [11, 'lb-11'] });
  assert.deepEqual(await ranking('lb-13'), { leaders: top, viewer: [13, 'lb-13'] });
});

test('a viewer tied on points is ranked by the same tie-break', { skip }, async () => {
  for (let index = 10; index <= 22; index += 1) {
    await user(`lb-${index}`);
  }
  assert.deepEqual((await ranking('lb-21')).viewer, [12, 'lb-21']);
});

test('an experience row holds only the public fields', { skip }, async () => {
  await user('lb-ada', { experience: 299, image: profileImagePath(12) });
  assert.deepEqual((await loadExperienceLeaders(db, { viewerId: 'lb-ada' })).leaders, [
    {
      rank: 1,
      id: 'lb-ada',
      username: 'lb-ada',
      image: '/api/profile-image/lb-ada?v=12',
      experience: 299,
    },
  ]);
});

test('popular verses counts people, not saved rows or reviews', { skip }, async () => {
  await user('lb-ada');
  await user('lb-ben');
  await verse('lb-ada');
  await verse('lb-ada');
  await verse('lb-ada');
  await verse('lb-ada', { book: 'Romans' });
  await verse('lb-ben', { book: 'Romans' });
  assert.deepEqual(await loadPopularVerses(db), [
    {
      book: 'Romans',
      chapter: 3,
      startingVerse: 16,
      endingVerse: null,
      translation: 'ESV',
      people: 2,
    },
    {
      book: 'John',
      chapter: 3,
      startingVerse: 16,
      endingVerse: null,
      translation: 'ESV',
      people: 1,
    },
  ]);
});

test('popular verses needs a finished review and accepts first-character', { skip }, async () => {
  await user('lb-ada');
  await verse('lb-ada', { book: 'Saved' }, null);
  await verse('lb-ada', { book: 'Planned' }, { reviewedAt: null });
  assert.deepEqual(await loadPopularVerses(db), []);

  // A first-character finish sets reviewedAt and leaves cpm null.
  await verse('lb-ada', { book: 'First character' }, { reviewedAt: new Date(), cpm: null });
  assert.deepEqual(
    (await loadPopularVerses(db)).map((row) => row.book),
    ['First character'],
  );
});

test('popular verses keeps translations and passages apart, in order', { skip }, async () => {
  await user('lb-ada');
  await user('lb-ben');
  await verse('lb-ada', { translation: 'KJV' });
  await verse('lb-ben', { translation: 'ESV' });
  await verse('lb-ada', { endingVerse: 17 });
  await verse('lb-ada', { startingVerse: 2 });
  await verse('lb-ada', { chapter: 1, startingVerse: 20 });
  await verse('lb-ada', { book: 'Acts', chapter: 9 });
  await verse('lb-ada', { book: 'Titus' });
  await verse('lb-ben', { book: 'Titus' });
  assert.deepEqual(
    (await loadPopularVerses(db)).map((row) => [
      row.people,
      row.book,
      row.chapter,
      row.startingVerse,
      row.endingVerse,
      row.translation,
    ]),
    [
      [2, 'Titus', 3, 16, null, 'ESV'],
      [1, 'Acts', 9, 16, null, 'ESV'],
      [1, 'John', 1, 20, null, 'ESV'],
      [1, 'John', 3, 2, null, 'ESV'],
      [1, 'John', 3, 16, null, 'ESV'],
      [1, 'John', 3, 16, 17, 'ESV'],
      [1, 'John', 3, 16, null, 'KJV'],
    ],
  );
});

test('popular verses stops at ten', { skip }, async () => {
  await user('lb-ada');
  for (let chapter = 1; chapter <= 12; chapter += 1) {
    await verse('lb-ada', { chapter });
  }
  assert.deepEqual(
    (await loadPopularVerses(db)).map((row) => row.chapter),
    [1, 2, 3, 4, 5, 6, 7, 8, 9, 10],
  );
});
