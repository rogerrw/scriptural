// Fills bible_books, bible_translations, and bible_verses from holybooks JSON.
// Usage: HOLYBOOKS_PATHNAME=/path/to/holybooks npm run seed
// Safe to re-run: it replaces the verses of the seeded translations in one transaction.
import 'dotenv/config';
import fs from 'node:fs';
import path from 'node:path';
import { PrismaClient } from '@prisma/client';
import { bibleBooks } from '../constants/bible.ts';
import {
  parseHolybooks,
  SEED_TRANSLATION_DETAILS,
  SEED_TRANSLATIONS,
  type HolybooksFile,
} from '../lib/bibleSeed.ts';

const CHUNK = 5000;

function readHolybooks(root: string): HolybooksFile[] {
  const files: HolybooksFile[] = [];
  for (const testament of ['OT', 'NT']) {
    const dir = path.join(root, 'EN', testament);
    for (const code of fs.readdirSync(dir).sort()) {
      const bookDir = path.join(dir, code);
      if (!fs.statSync(bookDir).isDirectory()) continue;
      for (const name of fs.readdirSync(bookDir).sort()) {
        if (!name.endsWith('.json')) continue;
        const json = JSON.parse(fs.readFileSync(path.join(bookDir, name), 'utf8'));
        files.push({ code, json });
      }
    }
  }
  return files;
}

async function main() {
  const root = process.env.HOLYBOOKS_PATHNAME;
  if (!root) throw new Error('Set HOLYBOOKS_PATHNAME to the holybooks checkout');

  const rows = parseHolybooks(readHolybooks(root), bibleBooks);
  const prisma = new PrismaClient({
    datasourceUrl: process.env.POSTGRES_URL_NON_POOLING || process.env.POSTGRES_URL,
  });

  try {
    await prisma.$transaction(
      async (tx) => {
        for (const [index, book] of bibleBooks.entries()) {
          const data = { code: book.code, name: book.name, testament: book.testament };
          await tx.bibleBook.upsert({
            where: { id: index + 1 },
            create: { id: index + 1, ...data },
            update: data,
          });
        }
        // The seed owns this metadata, so a re-run overwrites any manual edit.
        for (const { id, ...details } of SEED_TRANSLATION_DETAILS) {
          await tx.bibleTranslation.upsert({
            where: { id },
            create: { id, ...details },
            update: details,
          });
        }
        await tx.bibleVerse.deleteMany({
          where: { translationId: { in: SEED_TRANSLATIONS } },
        });
        for (let start = 0; start < rows.length; start += CHUNK) {
          await tx.bibleVerse.createMany({ data: rows.slice(start, start + CHUNK) });
        }
      },
      { timeout: 300_000, maxWait: 30_000 },
    );

    const counts = await prisma.bibleVerse.groupBy({
      by: ['translationId'],
      _count: { _all: true },
      orderBy: { translationId: 'asc' },
    });
    for (const { translationId, _count } of counts) {
      console.log(`${translationId}: ${_count._all} verses`);
    }
  } finally {
    await prisma.$disconnect();
  }
}

main().catch((error) => {
  console.error(error);
  process.exitCode = 1;
});
