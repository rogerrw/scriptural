import assert from 'node:assert/strict';
import test, { after, before, beforeEach } from 'node:test';
import { PrismaClient } from '@prisma/client';
import { findOwnedVerseSet, insertVerseSetVerse, ownsVerseSet } from './verseSets.ts';

const url = process.env.TEST_POSTGRES_URL;
const skip = !url && 'TEST_POSTGRES_URL not set';

const ADA = 'verse-sets-ada';
const BEN = 'verse-sets-ben';
const HOPE = 'verse-sets-hope';
const FAITH = 'verse-sets-faith';

let db: PrismaClient;
let adaVerseId: number;

async function clear() {
  const userId = { in: [ADA, BEN] };
  await db.verseSetVerse.deleteMany({ where: { verseSet: { userId } } });
  await db.verseSet.deleteMany({ where: { userId } });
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
    await db.user.create({ data: { id, name: id, email: `${id}@example.test` } });
  }
  await db.verseSet.create({ data: { id: HOPE, name: 'Hope', userId: ADA } });
  await db.verseSet.create({ data: { id: FAITH, name: 'Faith', userId: BEN } });
  const verse = await db.userVerse.create({
    data: {
      userId: ADA,
      book: 'John',
      chapter: 11,
      startingVerse: 35,
      translation: 'ESV',
      verseText: 'Jesus wept.',
    },
  });
  adaVerseId = verse.id;
});

after(async () => {
  if (!url) return;
  await clear();
  await db.$disconnect();
});

test("another person's set looks the same as a missing set", { skip }, async () => {
  assert.equal(await findOwnedVerseSet(db, ADA, FAITH), null);
  assert.equal(await findOwnedVerseSet(db, ADA, 'missing'), null);
  assert.equal(await ownsVerseSet(db, ADA, FAITH), false);
  assert.equal(await ownsVerseSet(db, ADA, 'missing'), false);
});

test('the owner reads the set with its verses', { skip }, async () => {
  await insertVerseSetVerse(db, { userId: ADA, verseSetId: HOPE, userVerseId: adaVerseId });
  const set = await findOwnedVerseSet(db, ADA, HOPE);
  assert.deepEqual(
    set?.verses.map((link) => link.userVerse.verseText),
    ['Jesus wept.'],
  );
  assert.equal(await ownsVerseSet(db, ADA, HOPE), true);
});

test("an add to someone else's set does not insert", { skip }, async () => {
  const result = await insertVerseSetVerse(db, {
    userId: ADA,
    verseSetId: FAITH,
    userVerseId: adaVerseId,
  });
  assert.deepEqual(result, { error: 'Verse set not found' });
  assert.equal(await db.verseSetVerse.count({ where: { verseSetId: FAITH } }), 0);
});

test("someone else's saved verse cannot be added", { skip }, async () => {
  const result = await insertVerseSetVerse(db, {
    userId: BEN,
    verseSetId: FAITH,
    userVerseId: adaVerseId,
  });
  assert.deepEqual(result, { error: 'Verse not found' });
  assert.equal(await db.verseSetVerse.count({ where: { verseSetId: FAITH } }), 0);
});

test('a second add does not create a second membership', { skip }, async () => {
  const input = { userId: ADA, verseSetId: HOPE, userVerseId: adaVerseId };
  assert.ok('id' in (await insertVerseSetVerse(db, input)));
  assert.deepEqual(await insertVerseSetVerse(db, input), { error: 'Already in this set' });
  assert.equal(await db.verseSetVerse.count({ where: { verseSetId: HOPE } }), 1);
});

test('adds at the same moment insert once', { skip }, async () => {
  const input = { userId: ADA, verseSetId: HOPE, userVerseId: adaVerseId };
  const results = await Promise.all(
    Array.from({ length: 5 }, () => insertVerseSetVerse(db, input)),
  );
  assert.equal(results.filter((result) => 'id' in result).length, 1);
  assert.equal(await db.verseSetVerse.count({ where: { verseSetId: HOPE } }), 1);
});
