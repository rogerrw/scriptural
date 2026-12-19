'use client';

import React from 'react';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '../card';
import { Button } from '../button';
import RankBadge from '../rank-badge';
import type { VerseMastery } from '@/lib/progress';
import { KeyboardIcon } from 'lucide-react';
import { useRouter } from 'next/navigation';

interface VerseCardProps {
  verseText: string;
  verseNumber?: number;
  book?: string;
  chapterNumber?: number;
  translation?: string;
  reviewHref?: string;
  mastery?: VerseMastery;
  actions?: React.ReactNode;
}

const VerseCard = ({
  verseText,
  verseNumber,
  book,
  chapterNumber,
  translation,
  reviewHref = '/review',
  mastery,
  actions,
}: VerseCardProps) => {
  const router = useRouter();

  return (
    <Card className="border-none bg-transparent text-card-foreground transition-colors hover:bg-card">
      <div className="flex flex-row items-center justify-between gap-4">
        <div>
          <CardHeader className="flex flex-row flex-wrap items-center gap-x-4 gap-y-2">
            <CardTitle className="text-md font-bold">
              {book} {chapterNumber}:{verseNumber}
            </CardTitle>
            <CardDescription>{translation}</CardDescription>
            {mastery ? <RankBadge mastery={mastery} /> : null}
          </CardHeader>
          <CardContent className="flex flex-row items-center gap-4">
            <div className="text-md">{verseText}</div>
          </CardContent>
        </div>

        <div className="flex flex-row gap-2 pr-4">
          <Button
            variant="ghost"
            onClick={() => {
              router.push(reviewHref);
            }}
          >
            <KeyboardIcon />
          </Button>
          {actions}
        </div>
      </div>
    </Card>
  );
};

export default VerseCard;
