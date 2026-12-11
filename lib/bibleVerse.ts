import type { PrismaClient } from '@prisma/client';

export type BibleVerseResult = { id: string; text: string };

/**
 * Reads one verse from `bible_verses`. `book` is `BibleBook.name`, the same
 * value stored on `UserVerse.book`. Returns null when the book, chapter, verse,
 * or translation has no row. The id has the form `Book_chapter_verse`, so
 * callers can match a result against the lookup they made.
 */
export async function findBibleVerse(
  db: Pick<PrismaClient, 'bibleVerse'>,
  book: string,
  chapter: number,
  verse: number,
  translation: string,
): Promise<BibleVerseResult | null> {
  const row = await db.bibleVerse.findFirst({
    where: { book: { name: book }, chapter, verse, translationId: translation },
    select: { text: true },
  });
  if (!row) return null;
  return { id: `${book}_${chapter}_${verse}`, text: row.text };
}

/**
 * Reads every seeded translation of one verse, keyed by translation id, such
 * as `{ id: 'John_3_16', ESV: '…', KJV: '…' }`. Returns null when the
 * reference has no row in any translation.
 */
export async function findBibleVerseTranslations(
  db: Pick<PrismaClient, 'bibleVerse'>,
  book: string,
  chapter: number,
  verse: number,
): Promise<({ id: string } & Record<string, string>) | null> {
  const rows = await db.bibleVerse.findMany({
    where: { book: { name: book }, chapter, verse },
    select: { translationId: true, text: true },
    orderBy: { translationId: 'asc' },
  });
  if (rows.length === 0) return null;
  const result: { id: string } & Record<string, string> = { id: `${book}_${chapter}_${verse}` };
  for (const { translationId, text } of rows) result[translationId] = text;
  return result;
}
