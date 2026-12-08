import type { BibleBook } from '../constants/bible.ts';

export type SeedTranslation = {
  id: string;
  name: string;
  copyrightNotice: string | null;
  publisherUrl: string | null;
  isPublic: boolean;
};

// `isPublic` is true only for text Scriptural may show publicly without a license.
// ESV and NASB stay private until Crossway and Lockman grant one.
export const SEED_TRANSLATION_DETAILS: SeedTranslation[] = [
  {
    id: 'ESV',
    name: 'English Standard Version',
    copyrightNotice:
      'Scripture quotations are from the ESV® Bible (The Holy Bible, English Standard Version®), © 2001 by Crossway, a publishing ministry of Good News Publishers. Used by permission. All rights reserved.',
    publisherUrl: 'https://www.esv.org',
    isPublic: false,
  },
  {
    id: 'KJV',
    name: 'King James Version',
    copyrightNotice: null,
    publisherUrl: null,
    isPublic: true,
  },
  {
    // The holybooks text is the 1995 update ("His only begotten Son" in John 3:16).
    id: 'NASB',
    name: 'New American Standard Bible (1995)',
    copyrightNotice:
      'Scripture quotations taken from the (NASB®) New American Standard Bible®, Copyright © 1960, 1971, 1977, 1995 by The Lockman Foundation. Used by permission. All rights reserved. lockman.org',
    publisherUrl: 'https://www.lockman.org',
    isPublic: false,
  },
];

export const SEED_TRANSLATIONS = SEED_TRANSLATION_DETAILS.map(({ id }) => id);

export type SeedVerse = {
  bookId: number;
  chapter: number;
  verse: number;
  translationId: string;
  text: string;
};

// One holybooks JSON file and the book folder it was read from.
export type HolybooksFile = { code: string; json: unknown };

type HolybooksBook = {
  version?: string;
  text: { text: { ID: string; text: string }[] }[];
};

/**
 * Turns holybooks files into one row per translation and reference.
 * Only `SEED_TRANSLATIONS` are kept. Files of other versions are skipped
 * before the book code is checked, so folders such as `LKA` with no kept
 * version are ignored. A chapter's number is its 1-based position. A verse
 * split over several lines with the same `ID` is joined with a space.
 */
export function parseHolybooks(files: HolybooksFile[], books: BibleBook[]): SeedVerse[] {
  const bookIds = new Map(books.map((book, index) => [book.code, index + 1]));
  const kept = new Set<string>(SEED_TRANSLATIONS);
  const rows = new Map<string, SeedVerse>();

  for (const { code, json } of files) {
    const data = json as HolybooksBook;
    const translationId = data.version;
    if (!translationId || !kept.has(translationId)) continue;

    const bookId = bookIds.get(code);
    if (!bookId) {
      throw new Error(`Unknown holybooks book code "${code}" for ${translationId}`);
    }

    data.text.forEach((chapterData, chapterIndex) => {
      const chapter = chapterIndex + 1;
      for (const line of chapterData.text) {
        const verse = Number(line.ID);
        if (!Number.isInteger(verse) || verse < 1) {
          throw new Error(`Bad verse ID "${line.ID}" in ${code} ${chapter} ${translationId}`);
        }
        const key = `${translationId}:${bookId}:${chapter}:${verse}`;
        const existing = rows.get(key);
        if (existing) {
          if (line.text) existing.text += ' ' + line.text;
        } else {
          rows.set(key, { bookId, chapter, verse, translationId, text: line.text });
        }
      }
    });
  }

  return [...rows.values()];
}
