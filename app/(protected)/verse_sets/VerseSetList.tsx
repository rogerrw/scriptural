'use client';
import { Button } from '@/component-library/button';
import { ScrollArea } from '@/component-library/scroll-area';
import { Separator } from '@/component-library/separator';
import { VerseSet } from '@prisma/client';
import { usePathname, useRouter } from 'next/navigation';

const itemClass =
  'my-1 h-auto w-full justify-start whitespace-normal break-words text-left text-foreground hover:bg-accent';
const selectedClass = 'bg-accent text-accent-foreground';

const VerseSetList = ({ verseSets }: { verseSets: VerseSet[] }) => {
  const router = useRouter();
  const pathname = usePathname();
  const allSelected = pathname === '/verse_sets' || pathname === '/verse_sets/all';

  return (
    <ScrollArea className="min-h-0 w-full flex-1 rounded-b-lg bg-card p-2">
      <Button
        className={`${itemClass} ${allSelected ? selectedClass : ''}`}
        variant="ghost"
        onClick={() => {
          router.push('/verse_sets/all');
        }}
      >
        All verses
      </Button>
      {verseSets.length > 0 && <Separator className="bg-border" />}
      {verseSets.map((verseSet, index) => {
        const selected = pathname === `/verse_sets/${verseSet.id}`;
        return (
          <div key={verseSet.id}>
            <Button
              className={`${itemClass} ${selected ? selectedClass : ''}`}
              variant="ghost"
              onClick={() => {
                router.push(`/verse_sets/${verseSet.id}`);
              }}
            >
              {verseSet.name}
            </Button>
            {index !== verseSets.length - 1 && <Separator className="bg-border" />}
          </div>
        );
      })}
    </ScrollArea>
  );
};

export default VerseSetList;
