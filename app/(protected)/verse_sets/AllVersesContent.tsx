'use client';

import Link from 'next/link';
import { KeyboardIcon } from 'lucide-react';
import { UserVerse } from '@prisma/client';
import { Button } from '@/component-library/button';
import { ScrollArea } from '@/component-library/scroll-area';
import VerseCard from '@/component-library/verse-card';
import type { VerseMastery } from '@/lib/progress';

const AllVersesContent = ({
  verses,
  mastery,
}: {
  verses: UserVerse[];
  mastery: Record<number, VerseMastery>;
}) => {
  return (
    <div className="fadein flex h-full min-h-0 flex-col gap-8 overflow-hidden py-4">
      <h1 className="text-3xl font-bold">All verses</h1>
      <div className="flex flex-row gap-2">
        <Button asChild>
          <Link href="/review?all=1" className="flex items-center gap-2">
            <KeyboardIcon className="h-4 w-4" />
            Review
          </Link>
        </Button>
      </div>
      <ScrollArea className="min-h-0 flex-1" type="always">
        <div className="flex flex-col gap-4 pr-4">
          {verses.map((verse) => (
            <VerseCard
              key={verse.id}
              verseText={verse.verseText}
              book={verse.book}
              chapterNumber={verse.chapter}
              verseNumber={verse.startingVerse}
              translation={verse.translation}
              mastery={mastery[verse.id]}
            />
          ))}
        </div>
      </ScrollArea>
    </div>
  );
};

export default AllVersesContent;
