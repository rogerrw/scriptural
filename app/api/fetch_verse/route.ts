import { NextRequest, NextResponse } from 'next/server';
import { auth } from '@/auth';
import prisma from '@/prisma';
import { findBibleVerse, findBibleVerseTranslations } from '@/lib/bibleVerse';

async function handler(req: NextRequest) {
  if (!(await auth())?.user?.id) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }

  const searchParams = req.nextUrl.searchParams;
  const book = searchParams.get('book');
  const chapter = Number(searchParams.get('chapter'));
  const verse = Number(searchParams.get('verse'));
  const translation = searchParams.get('translation');
  if (!book || !Number.isInteger(chapter) || chapter < 1 || !Number.isInteger(verse) || verse < 1) {
    return NextResponse.json('Required parameters: book, chapter, verse', { status: 400 });
  }

  try {
    if (translation) {
      const found = await findBibleVerse(prisma, book, chapter, verse, translation);
      if (!found) return NextResponse.json({ error: 'Invalid verse' }, { status: 404 });
      return NextResponse.json({ id: found.id, [translation]: found.text });
    }
    const found = await findBibleVerseTranslations(prisma, book, chapter, verse);
    if (!found) return NextResponse.json({ error: 'Invalid verse' }, { status: 404 });
    return NextResponse.json(found);
  } catch (error) {
    console.error(`Error with fetching verse: ${error}`);
    return NextResponse.json({ error: 'Could not fetch verse' }, { status: 500 });
  }
}

export { handler as GET, handler as POST };
