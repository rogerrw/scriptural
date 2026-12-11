import assert from 'node:assert/strict';
import test, { after, before } from 'node:test';
import { PrismaClient } from '@prisma/client';
import { findBibleVerse, findBibleVerseTranslations } from './bibleVerse.ts';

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
  await db.bibleVerse.deleteMany();
  await db.bibleBook.upsert({
    where: { id: 43 },
    create: { id: 43, code: 'JHN', name: 'John', testament: 'NT' },
    update: {},
  });
  for (const id of ['ESV', 'KJV']) {
    await db.bibleTranslation.upsert({ where: { id }, create: { id, name: id }, update: {} });
  }
  await db.bibleVerse.createMany({
    data: [
      {
        bookId: 43,
        chapter: 3,
        verse: 16,
        translationId: 'ESV',
        text: 'For God so loved the world,',
      },
      {
        bookId: 43,
        chapter: 3,
        verse: 16,
        translationId: 'KJV',
        text: 'For God so loved the world, that',
      },
    ],
  });
});

after(async () => {
  if (!url) return;
  await db.bibleVerse.deleteMany();
  await db.$disconnect();
});

test(
  'findBibleVerse returns one translation with the Book_chapter_verse id',
  { skip },
  async () => {
    assert.deepEqual(await findBibleVerse(db, 'John', 3, 16, 'KJV'), {
      id: 'John_3_16',
      text: 'For God so loved the world, that',
    });
  },
);

test(
  'findBibleVerse returns null for a missing verse, book, or translation',
  { skip },
  async () => {
    assert.equal(await findBibleVerse(db, 'John', 3, 99, 'ESV'), null);
    assert.equal(await findBibleVerse(db, 'Jhn', 3, 16, 'ESV'), null);
    assert.equal(await findBibleVerse(db, 'John', 3, 16, 'NASB'), null);
  },
);

test('findBibleVerseTranslations keys every translation by id', { skip }, async () => {
  assert.deepEqual(await findBibleVerseTranslations(db, 'John', 3, 16), {
    id: 'John_3_16',
    ESV: 'For God so loved the world,',
    KJV: 'For God so loved the world, that',
  });
  assert.equal(await findBibleVerseTranslations(db, 'John', 4, 99), null);
});
