'use server';
import prisma from '@/prisma';
import { findBibleVerse, type BibleVerseResult } from '@/lib/bibleVerse';

export async function fetchVerse(
  book: string,
  chapter: number,
  verse: number,
  translation: string,
): Promise<BibleVerseResult | null> {
  try {
    return await findBibleVerse(prisma, book, chapter, verse, translation);
  } catch (error) {
    console.error(`Error with fetching verse: ${error}`);
    throw error;
  }
}
