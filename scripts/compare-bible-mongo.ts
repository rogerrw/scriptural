// One-off parity check between the Mongo Bible collections and bible_verses.
// Usage: node scripts/compare-bible-mongo.ts   (reads MONGODB_URL, MONGODB_DATABASE, POSTGRES_URL)
// Delete this script with the rest of the Mongo code once reads move to Postgres.
import 'dotenv/config';
import { MongoClient } from 'mongodb';
import { PrismaClient } from '@prisma/client';
import { bibleBooks } from '../constants/bible.ts';
import { SEED_TRANSLATIONS } from '../lib/bibleSeed.ts';

type MongoVerse = { id: string } & Partial<Record<string, string>>;
type MongoChapter = { id: string; verses: (MongoVerse | null)[] };

const mongoUrl = process.env.MONGODB_URL;
const mongoDb = process.env.MONGODB_DATABASE;
if (!mongoUrl || !mongoDb) throw new Error('Set MONGODB_URL and MONGODB_DATABASE');

const prisma = new PrismaClient({
  datasourceUrl: process.env.POSTGRES_URL_NON_POOLING || process.env.POSTGRES_URL,
});
const mongo = new MongoClient(mongoUrl);

async function main() {
  const pg = new Map<string, string>();
  const rows = await prisma.bibleVerse.findMany({
    select: { bookId: true, chapter: true, verse: true, translationId: true, text: true },
  });
  for (const row of rows) {
    pg.set(`${row.translationId}:${row.bookId}:${row.chapter}:${row.verse}`, row.text);
  }

  await mongo.connect();
  const db = mongo.db(mongoDb);
  let missing = 0;
  let differing = 0;
  let compared = 0;
  const examples: string[] = [];
  const note = (line: string) => examples.length < 20 && examples.push(line);

  for (const [index, book] of bibleBooks.entries()) {
    const bookId = index + 1;
    const chapters = db.collection<MongoChapter>(book.name).find({});
    for await (const doc of chapters) {
      const chapter = Number(doc.id.split('_').pop());
      for (const mongoVerse of doc.verses ?? []) {
        if (!mongoVerse) continue;
        const verse = Number(mongoVerse.id.split('_').pop());
        for (const translation of SEED_TRANSLATIONS) {
          const text = mongoVerse[translation];
          if (text === undefined) continue;
          compared += 1;
          const key = `${translation}:${bookId}:${chapter}:${verse}`;
          const pgText = pg.get(key);
          pg.delete(key);
          if (pgText === undefined) {
            missing += 1;
            note(`missing in Postgres: ${book.name} ${chapter}:${verse} ${translation}`);
          } else if (pgText !== text) {
            differing += 1;
            note(`differs: ${book.name} ${chapter}:${verse} ${translation}`);
          }
        }
      }
    }
  }

  console.log(`compared ${compared} Mongo verse texts`);
  console.log(`missing in Postgres: ${missing}`);
  console.log(`differing text: ${differing}`);
  console.log(`only in Postgres: ${pg.size}`);
  for (const key of [...pg.keys()].slice(0, 10)) note(`only in Postgres: ${key}`);
  for (const line of examples) console.log(`  ${line}`);
  if (missing || differing || pg.size) process.exitCode = 1;
}

main()
  .catch((error) => {
    console.error(error);
    process.exitCode = 1;
  })
  .finally(async () => {
    await mongo.close();
    await prisma.$disconnect();
  });
