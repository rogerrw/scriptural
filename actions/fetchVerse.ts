'use server';
import { auth } from '@/auth';
import prisma from '@/prisma';
import { findBibleVerse, type BibleVerseResult } from '@/lib/bibleVerse';

export async function fetchVerse(
  book: string,
  chapter: number,
  verse: number,
  translation: string,
): Promise<BibleVerseResult | { error: string } | null> {
  if (!(await auth())?.user?.id) {
    return { error: 'Unauthorized' };
  }
  try {
    return await findBibleVerse(prisma, book, chapter, verse, translation);
  } catch (error) {
    console.error(`Error with fetching verse: ${error}`);
    throw error;
  }
}
