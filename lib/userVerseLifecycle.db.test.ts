import assert from 'node:assert/strict';
import test, { after, before, beforeEach } from 'node:test';
import { PrismaClient } from '@prisma/client';
import {
  liveUserVerse,
  placeVerseInSet,
  practicedVerseWhere,
  prepareAttemptVerse,
  removeUserVerse,
  restoreUserVerse,
} from './userVerseLifecycle.ts';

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
  return db.user.create({ data: { name, email: `${name}@remove-verse.test` } });
}

async function verseFor(userId: string, startingVerse = 16) {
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

const keyOf = (userId: string, startingVerse = 16) => ({
  userId,
  book: 'John',
  chapter: 3,
  startingVerse,
  translation: 'ESV',
});

test('removing a verse keeps its reviews and set memberships and hides it', { skip }, async () => {
  const owner = await person('owner');
  const verse = await verseFor(owner.id);
  const session = await db.reviewSession.create({ data: { userId: owner.id, planned: true } });
  const review = await db.userVerseReview.create({
    data: {
      userVerseId: verse.id,
      reviewSessionId: session.id,
      difficulty: 0,
      reviewedAt: new Date('2026-12-01T00:00:00Z'),
    },
  });
  const set = await db.verseSet.create({ data: { name: 'Morning', userId: owner.id } });
  const membership = await db.verseSetVerse.create({
    data: { verseSetId: set.id, userVerseId: verse.id },
  });

  const result = await removeUserVerse(db, { userId: owner.id, userVerseId: verse.id });

  assert.deepEqual(result, { success: 'Verse removed' });
  const stored = await db.userVerse.findUnique({ where: { id: verse.id } });
  assert.ok(stored?.deletedAt);
  assert.equal(await db.userVerseReview.count({ where: { id: review.id } }), 1);
  assert.equal(await db.verseSetVerse.count({ where: { id: membership.id } }), 1);
  assert.deepEqual(
    await db.userVerse.findMany({
      where: { userId: owner.id, ...liveUserVerse },
      select: { id: true },
    }),
    [],
  );
  assert.deepEqual(
    await db.verseSetVerse.findMany({
      where: { verseSetId: set.id, userVerse: liveUserVerse },
      select: { id: true },
    }),
    [],
  );
  assert.equal(await db.userVerse.count({ where: practicedVerseWhere(owner.id) }), 0);
});

test('removing a missing, foreign, or already removed verse writes nothing', { skip }, async () => {
  const owner = await person('owner');
  const other = await person('other');
  const verse = await verseFor(owner.id);
  await removeUserVerse(db, { userId: owner.id, userVerseId: verse.id });
  const removed = await db.userVerse.findUnique({ where: { id: verse.id } });

  const again = await removeUserVerse(db, { userId: owner.id, userVerseId: verse.id });
  const foreign = await removeUserVerse(db, { userId: other.id, userVerseId: verse.id });
  const missing = await removeUserVerse(db, { userId: owner.id, userVerseId: verse.id + 100 });

  assert.deepEqual(again, { error: 'Verse not found' });
  assert.deepEqual(foreign, { error: 'Verse not found' });
  assert.deepEqual(missing, { error: 'Verse not found' });
  const after = await db.userVerse.findUnique({ where: { id: verse.id } });
  assert.equal(after?.deletedAt?.toISOString(), removed?.deletedAt?.toISOString());
});

test(
  'adding the same reference again restores that verse and its memberships',
  { skip },
  async () => {
    const owner = await person('owner');
    const verse = await verseFor(owner.id);
    const session = await db.reviewSession.create({ data: { userId: owner.id } });
    await db.userVerseReview.create({
      data: {
        userVerseId: verse.id,
        reviewSessionId: session.id,
        difficulty: 0,
        reviewedAt: new Date('2026-12-01T00:00:00Z'),
        grade: 80,
      },
    });
    const set = await db.verseSet.create({ data: { name: 'Morning', userId: owner.id } });
    await db.verseSetVerse.create({ data: { verseSetId: set.id, userVerseId: verse.id } });
    await removeUserVerse(db, { userId: owner.id, userVerseId: verse.id });

    const restored = await restoreUserVerse(db, keyOf(owner.id));
    const live = await restoreUserVerse(db, keyOf(owner.id));

    assert.equal(restored?.restored, true);
    assert.equal(restored?.verse.id, verse.id);
    assert.equal(restored?.verse.deletedAt, null);
    assert.equal(live?.restored, false);
    assert.equal(live?.verse.id, verse.id);
    assert.equal(await db.userVerse.count({ where: keyOf(owner.id) }), 1);
    assert.equal(await db.userVerseReview.count({ where: { userVerseId: verse.id } }), 1);
    assert.equal(await db.verseSetVerse.count({ where: { userVerseId: verse.id } }), 1);
    assert.equal(
      (
        await db.verseSetVerse.findMany({
          where: { verseSetId: set.id, userVerse: liveUserVerse },
        })
      ).length,
      1,
    );
    assert.equal(await db.userVerse.count({ where: practicedVerseWhere(owner.id) }), 1);
  },
);

test('a set does not gain a second membership for a verse it already has', { skip }, async () => {
  const owner = await person('owner');
  const verse = await verseFor(owner.id);
  const set = await db.verseSet.create({ data: { name: 'Morning', userId: owner.id } });
  await db.verseSetVerse.create({ data: { verseSetId: set.id, userVerseId: verse.id } });

  const visible = await placeVerseInSet(db, {
    verseSetId: set.id,
    userVerseId: verse.id,
    restored: false,
  });
  await removeUserVerse(db, { userId: owner.id, userVerseId: verse.id });
  await restoreUserVerse(db, keyOf(owner.id));
  const hidden = await placeVerseInSet(db, {
    verseSetId: set.id,
    userVerseId: verse.id,
    restored: true,
  });

  assert.deepEqual(visible, { error: 'Already in this set' });
  assert.deepEqual(hidden, { success: 'Verse added to set successfully' });
  assert.equal(await db.verseSetVerse.count({ where: { verseSetId: set.id } }), 1);
});

test(
  'a removed verse is not a new attempt unless a planned attempt is still open',
  { skip },
  async () => {
    const owner = await person('owner');
    const verse = await verseFor(owner.id);
    await removeUserVerse(db, { userId: owner.id, userVerseId: verse.id });
    const removed = await db.userVerse.findUniqueOrThrow({ where: { id: verse.id } });
    const before = await db.userVerse.count();

    const blocked = await db.$transaction((tx) =>
      prepareAttemptVerse(tx, {
        userId: owner.id,
        saved: { id: removed.id, deletedAt: removed.deletedAt },
        ownedSessionId: null,
      }),
    );

    assert.deepEqual(blocked, { error: 'This verse was removed.' });
    assert.equal(await db.userVerse.count(), before);
    assert.equal(
      (await db.userVerse.findUnique({ where: { id: verse.id } }))?.deletedAt?.toISOString(),
      removed.deletedAt?.toISOString(),
    );

    const planned = await db.reviewSession.create({
      data: { userId: owner.id, planned: true },
    });
    const open = await db.userVerseReview.create({
      data: { userVerseId: verse.id, reviewSessionId: planned.id, difficulty: 2 },
    });
    const ready = await db.$transaction((tx) =>
      prepareAttemptVerse(tx, {
        userId: owner.id,
        saved: { id: removed.id, deletedAt: removed.deletedAt },
        ownedSessionId: planned.id,
      }),
    );

    assert.deepEqual(ready, { userVerseId: verse.id, pending: { id: open.id, difficulty: 2 } });
    assert.ok((await db.userVerse.findUnique({ where: { id: verse.id } }))?.deletedAt);
  },
);
