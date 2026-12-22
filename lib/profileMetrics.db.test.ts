import assert from 'node:assert/strict';
import test, { after, before, beforeEach } from 'node:test';
import { PrismaClient } from '@prisma/client';
import { loadProfileMetrics } from './profileMetrics.ts';
import { loadMemberProfile } from './publicProfile.ts';

const url = process.env.TEST_POSTGRES_URL;
const skip = !url && 'TEST_POSTGRES_URL not set';

const ADA = 'profile-metrics-ada';
const BEN = 'profile-metrics-ben';
const ZONE = 'America/Los_Angeles';
const NOW = new Date('2026-12-21T20:00:00.000Z');

let db: PrismaClient;

async function clear() {
  const userId = { in: [ADA, BEN] };
  await db.userVerseReview.deleteMany({ where: { userVerse: { userId } } });
  await db.reviewSession.deleteMany({ where: { userId } });
  await db.userVerse.deleteMany({ where: { userId } });
  await db.user.deleteMany({ where: { id: userId } });
}

before(() => {
  if (!url) return;
  assert.ok(
    new URL(url).pathname.endsWith('_test'),
    `refusing to write to a non-test database: ${url}`,
  );
  db = new PrismaClient({ datasourceUrl: url });
});

beforeEach(async () => {
  if (!url) return;
  await clear();
  for (const id of [ADA, BEN]) {
    await db.user.create({
      data: { id, name: id, email: `${id}@example.test`, timezone: ZONE, emailVerified: NOW },
    });
    await db.reviewSession.create({ data: { id: `${id}-session`, userId: id } });
  }
});

after(async () => {
  if (!url) return;
  await clear();
  await db.$disconnect();
});

type ReviewSeed = { at: string | null; cpm?: number | null; grade?: number | null };

async function addVerse(
  userId: string,
  startingVerse: number,
  options: {
    createdAt?: string;
    lastReviewedAt?: string;
    endingVerse?: number;
    reviews?: readonly ReviewSeed[];
  } = {},
): Promise<number> {
  const verse = await db.userVerse.create({
    data: {
      userId,
      book: 'John',
      chapter: 3,
      startingVerse,
      endingVerse: options.endingVerse,
      translation: 'ESV',
      verseText: 'Secret passage.',
      createdAt: options.createdAt ? new Date(options.createdAt) : undefined,
      lastReviewedAt: options.lastReviewedAt ? new Date(options.lastReviewedAt) : undefined,
      userVerseReviews: {
        create: (options.reviews ?? []).map((review) => ({
          reviewSessionId: `${userId}-session`,
          difficulty: 0,
          reviewedAt: review.at === null ? null : new Date(review.at),
          cpm: review.cpm,
          grade: review.grade,
        })),
      },
    },
  });
  return verse.id;
}

test('a person with nothing has zeros, gaps, and empty lists', { skip }, async () => {
  const metrics = await loadProfileMetrics(db, ADA, ZONE, NOW);
  assert.equal(metrics.wordsPerMinute, 0);
  assert.equal(metrics.accuracy, 0);
  assert.equal(metrics.series.speed.length, 53);
  assert.equal(metrics.series.accuracy.length, 53);
  assert.ok(metrics.series.speed.every((point) => point.value === null));
  assert.ok(metrics.series.accuracy.every((point) => point.value === null));
  assert.deepEqual(metrics.mostReviewed, []);
  assert.deepEqual(metrics.newest, []);
});

test(
  'lifetime covers every counted review and the series only the past year',
  { skip },
  async () => {
    await addVerse(ADA, 16, {
      reviews: [
        { at: '2020-01-01T12:00:00.000Z', cpm: 100, grade: 80 },
        { at: '2026-12-21T19:00:00.000Z', cpm: 300, grade: 95 },
        { at: '2026-12-21T19:30:00.000Z', cpm: null, grade: 10 },
        { at: '2026-12-21T19:40:00.000Z', cpm: 5000, grade: null },
        { at: null },
      ],
    });
    await addVerse(BEN, 16, { reviews: [{ at: '2026-12-21T19:00:00.000Z', cpm: 900, grade: 0 }] });

    const metrics = await loadProfileMetrics(db, ADA, ZONE, NOW);
    assert.equal(metrics.wordsPerMinute, 40);
    assert.equal(metrics.accuracy, 88);
    assert.deepEqual(
      metrics.series.speed.filter((point) => point.value !== null),
      [{ week: '2026-12-21', value: 60 }],
    );
    assert.deepEqual(
      metrics.series.accuracy.filter((point) => point.value !== null),
      [{ week: '2026-12-21', value: 95 }],
    );
  },
);

test('most reviewed counts first-character finishes but not planned rows', { skip }, async () => {
  const at = '2026-12-01T12:00:00.000Z';
  const finished = { at, cpm: 200, grade: 90 };
  const planned = { at: null };
  await addVerse(ADA, 1, { reviews: [planned, planned, planned, planned] });
  await addVerse(ADA, 2, { reviews: [finished, planned, planned] });
  await addVerse(ADA, 3, { reviews: [{ at, cpm: null }, { at, cpm: null }, finished] });
  await addVerse(ADA, 4, { reviews: [finished, finished] });
  await addVerse(ADA, 5, { reviews: [finished, finished], lastReviewedAt: at });
  await addVerse(ADA, 6, { reviews: [finished, finished], endingVerse: 7 });
  await addVerse(ADA, 8, { reviews: [finished] });
  await addVerse(BEN, 9, { reviews: [finished, finished, finished, finished] });

  const { mostReviewed } = await loadProfileMetrics(db, ADA, ZONE, NOW);
  assert.deepEqual(
    mostReviewed.map(({ reference, translation, detail }) => [reference, translation, detail]),
    [
      ['John 3:3', 'ESV', 'Reviewed 3 times'],
      ['John 3:5', 'ESV', 'Reviewed 2 times'],
      ['John 3:6-7', 'ESV', 'Reviewed 2 times'],
      ['John 3:4', 'ESV', 'Reviewed 2 times'],
      ['John 3:8', 'ESV', 'Reviewed 1 time'],
    ],
  );
});

test('newest follows createdAt then id and ignores the last review', { skip }, async () => {
  const same = '2026-12-10T12:00:00.000Z';
  await addVerse(ADA, 1, {
    createdAt: '2026-01-01T12:00:00.000Z',
    lastReviewedAt: '2026-12-21T12:00:00.000Z',
  });
  await addVerse(ADA, 2, { createdAt: '2026-12-22T05:00:00.000Z' });
  await addVerse(ADA, 3, { createdAt: same });
  await addVerse(ADA, 4, { createdAt: same });
  await addVerse(ADA, 5, { createdAt: '2026-12-09T12:00:00.000Z' });
  await addVerse(ADA, 6, { createdAt: '2026-12-11T12:00:00.000Z' });
  await addVerse(BEN, 7, { createdAt: '2026-12-23T12:00:00.000Z' });

  const metrics = await loadProfileMetrics(db, ADA, ZONE, NOW);
  assert.deepEqual(
    metrics.newest.map(({ reference, detail }) => [reference, detail]),
    [
      ['John 3:2', 'Added December 21, 2026'],
      ['John 3:6', 'Added December 11, 2026'],
      ['John 3:4', 'Added December 10, 2026'],
      ['John 3:3', 'Added December 10, 2026'],
      ['John 3:5', 'Added December 9, 2026'],
    ],
  );
  assert.ok(!JSON.stringify(metrics).includes('Secret passage.'));
});

test("another person's profile carries no metrics or verse names", { skip }, async () => {
  await addVerse(ADA, 16, { reviews: [{ at: '2026-12-21T19:00:00.000Z', cpm: 300, grade: 95 }] });
  const profile = await loadMemberProfile(db, ADA, NOW);
  assert.ok(profile);
  assert.deepEqual(Object.keys(profile).sort(), [
    'experience',
    'friendCount',
    'id',
    'image',
    'memberSince',
    'stats',
    'username',
    'year',
  ]);
  assert.deepEqual(Object.keys(profile.stats).sort(), [
    'completedReviewSessions',
    'practicedVerses',
    'streak',
  ]);
  assert.ok(!JSON.stringify(profile).includes('John'));
});
