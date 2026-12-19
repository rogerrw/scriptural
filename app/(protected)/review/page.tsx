import type { ReactNode } from 'react';
import Link from 'next/link';
import { loadReviewSession } from '@/actions/loadReviewSession';
import { parseReviewSessionRequest, parseSummaryReviewId } from '@/lib/reviewSession';
import { punctuationRequired } from '@/lib/reviewSettings';
import { experienceLevel } from '@/lib/experience';
import { accountCosmetics, FIRST_CHARACTER_LEVEL } from '@/lib/unlocks';
import { auth } from '@/auth';
import prisma from '@/prisma';
import ReviewSession from './ReviewSession';

type SearchParams = { [key: string]: string | string[] | undefined };

const ReviewPage = async ({ searchParams }: { searchParams: Promise<SearchParams> }) => {
  const params = await searchParams;
  const reviewSession = await loadReviewSession(
    parseReviewSessionRequest(params),
    parseSummaryReviewId(params),
  );

  const pane = (children: ReactNode) => (
    <div id="review-pane" className="h-full min-h-full">
      {children}
    </div>
  );

  if (reviewSession.status === 'no-verses') {
    return pane(
      <div className="fadein flex flex-col items-center gap-4 py-16">
        <p>You have no saved verses.</p>
        <Link href="/search" className="underline">
          Search for a verse
        </Link>
      </div>,
    );
  }

  if (reviewSession.status === 'nothing-due') {
    return pane(
      <div className="fadein flex flex-col items-center gap-4 py-16">
        <p>Nothing is due.</p>
        {reviewSession.soonestDue === null ? null : (
          <p className="font-mono">Next due {reviewSession.soonestDue}</p>
        )}
      </div>,
    );
  }

  const queue = reviewSession.verses.map((verse) => verse.reviewId ?? verse.id).join(',');
  const session = await auth();
  const userId = session?.user?.id;
  if (!userId) {
    throw new Error('Review rendered without session.user.id');
  }
  const account = await prisma.user.findUniqueOrThrow({
    where: { id: userId },
    select: {
      punctuationRequired: true,
      experience: true,
      firstCharacter: true,
      caretStyle: true,
      typingFont: true,
      completionEffect: true,
      profileFrame: true,
    },
  });
  const firstCharacterUnlocked = experienceLevel(account.experience).level >= FIRST_CHARACTER_LEVEL;

  return pane(
    <ReviewSession
      key={`${reviewSession.sessionId}:${queue}`}
      sessionId={reviewSession.sessionId}
      startIndex={reviewSession.startIndex}
      verses={reviewSession.verses}
      finished={reviewSession.finished}
      resume={reviewSession.resume}
      punctuationRequired={punctuationRequired(account.punctuationRequired)}
      firstCharacter={firstCharacterUnlocked && account.firstCharacter}
      firstCharacterUnlocked={firstCharacterUnlocked}
      cosmetics={accountCosmetics(account)}
    />,
  );
};

export default ReviewPage;
