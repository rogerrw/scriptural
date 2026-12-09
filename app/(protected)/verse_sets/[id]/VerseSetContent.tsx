'use client';

import { Prisma } from '@prisma/client';
import Link from 'next/link';
import { Button } from '@/component-library/button';
import { KeyboardIcon } from 'lucide-react';
import { ScrollArea } from '@/component-library/scroll-area';
import VerseCard from '@/component-library/verse-card';
import AddVerseDialog from './AddVerseDialog';
import DeleteVerseSetMenu from './DeleteVerseSetMenu';
import VerseInSetMenu from './VerseInSetMenu';

type VerseSetWithVerses = Prisma.VerseSetGetPayload<{
  include: { verses: { include: { userVerse: true } } };
}>;

type VerseSetContentProps = {
  verseSetId: string;
  verseSet: VerseSetWithVerses;
};

const VerseSetContent = ({ verseSetId, verseSet }: VerseSetContentProps) => {
  return (
    <div className="fadein flex h-full min-h-0 flex-col gap-8 overflow-hidden py-4">
      <h1 className="break-words text-3xl font-bold">{verseSet.name}</h1>
      <div className="flex flex-row gap-2">
        <Button asChild>
          <Link href={`/review?setId=${verseSetId}`} className="flex items-center gap-2">
            <KeyboardIcon className="h-4 w-4" />
            Review
          </Link>
        </Button>
        <AddVerseDialog verseSetId={verseSetId} />
        <DeleteVerseSetMenu verseSetId={verseSetId} />
      </div>
      <ScrollArea className="min-h-0 flex-1" type="always">
        <div className="flex flex-col gap-4 pr-4">
          {verseSet.verses.map((verse) => (
            <VerseCard
              key={verse.id}
              verseText={verse.userVerse.verseText}
              book={verse.userVerse.book}
              chapterNumber={verse.userVerse.chapter}
              verseNumber={verse.userVerse.startingVerse}
              translation={verse.userVerse.translation}
              reviewHref={`/review?setId=${verseSetId}&startId=${verse.userVerse.id}`}
              actions={
                <VerseInSetMenu verseSetVerseId={verse.id} userVerseId={verse.userVerse.id} />
              }
            />
          ))}
        </div>
      </ScrollArea>
    </div>
  );
};

export default VerseSetContent;
