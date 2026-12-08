import assert from 'node:assert/strict';
import test, { after, before, beforeEach } from 'node:test';
import { PrismaClient } from '@prisma/client';
import { deleteVerseSet } from './deleteVerseSet.ts';

const url = process.env.TEST_POSTGRES_URL;
const skip = !url && 'TEST_POSTGRES_URL not set';

let db: PrismaClient;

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
  await db.$executeRawUnsafe(
    'TRUNCATE users, accounts, verification_requests RESTART IDENTITY CASCADE',
  );
});

after(async () => {
  await db?.$disconnect();
});

async function person(name: string) {
  return db.user.create({
    data: { name, email: `${name}@delete-set.test` },
  });
}

async function verseFor(userId: string, startingVerse: number) {
  return db.userVerse.create({
    data: {
      userId,
      book: 'John',
      chapter: 3,
      startingVerse,
      translation: 'ESV',
      verseText: `Verse ${startingVerse}`,
    },
  });
}

test(
  'deleting a set removes that set and its memberships and leaves the verse and its reviews',
  { skip },
  async () => {
    const owner = await person('owner');
    const verse = await verseFor(owner.id, 16);
    const session = await db.reviewSession.create({ data: { userId: owner.id, planned: true } });
    const review = await db.userVerseReview.create({
      data: { userVerseId: verse.id, reviewSessionId: session.id, difficulty: 0 },
    });
    const set = await db.verseSet.create({ data: { name: 'Morning', userId: owner.id } });
    const other = await db.verseSet.create({ data: { name: 'Evening', userId: owner.id } });
    await db.verseSetVerse.create({ data: { verseSetId: set.id, userVerseId: verse.id } });
    await db.verseSetVerse.create({ data: { verseSetId: other.id, userVerseId: verse.id } });

    const result = await deleteVerseSet(db, { userId: owner.id, verseSetId: set.id });

    assert.deepEqual(result, { success: 'Verse set deleted' });
    assert.equal(await db.verseSet.count({ where: { id: set.id } }), 0);
    assert.equal(await db.verseSetVerse.count({ where: { verseSetId: set.id } }), 0);
    assert.equal(await db.verseSet.count({ where: { id: other.id } }), 1);
    assert.equal(await db.verseSetVerse.count({ where: { verseSetId: other.id } }), 1);
    assert.equal(await db.userVerse.count({ where: { id: verse.id } }), 1);
    assert.equal(await db.userVerseReview.count({ where: { id: review.id } }), 1);
  },
);

test("deleting another person's set or a missing set writes nothing", { skip }, async () => {
  const owner = await person('owner');
  const other = await person('other');
  const verse = await verseFor(owner.id, 16);
  const set = await db.verseSet.create({ data: { name: 'Morning', userId: owner.id } });
  await db.verseSetVerse.create({ data: { verseSetId: set.id, userVerseId: verse.id } });

  const foreign = await deleteVerseSet(db, { userId: other.id, verseSetId: set.id });
  const missing = await deleteVerseSet(db, { userId: owner.id, verseSetId: 'missing-set' });

  assert.deepEqual(foreign, { error: 'Verse set not found' });
  assert.deepEqual(missing, { error: 'Verse set not found' });
  assert.equal(await db.verseSet.count({ where: { id: set.id } }), 1);
  assert.equal(await db.verseSetVerse.count({ where: { verseSetId: set.id } }), 1);
  assert.equal(await db.userVerse.count({ where: { id: verse.id } }), 1);
});
