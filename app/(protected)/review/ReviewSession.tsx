'use client';

import Link from 'next/link';
import { ArrowRight, RotateCcw } from 'lucide-react';
import { useEffect, useState } from 'react';
import { endReviewSession } from '@/actions/endReviewSession';
import { recordAttempt } from '@/actions/recordAttempt';
import { FormError } from '@/app/ui/formMessage';
import { Button } from '@/component-library/button';
import { Card, CardContent } from '@/component-library/card';
import VerseTyper, { VerseTypedText } from '@/component-library/verseTyper';
import ScoreRing from './ScoreRing';
import {
  hideOffset,
  type FinishedVerse,
  type ResumedSummary,
  type ReviewSessionVerse,
} from '@/lib/reviewSession';
import type { AttemptSummary, FinishedAttempt } from '@/lib/typing';

type Stage =
  | { kind: 'typing'; pass: number; reviewId: number | null }
  | {
      kind: 'summary';
      summary: AttemptSummary;
      typed: string;
      pass: number;
      reviewId: number;
      fromResume: boolean;
    }
  | { kind: 'ended' };

type ReviewSessionProps = {
  sessionId: string;
  startIndex: number;
  verses: readonly ReviewSessionVerse[];
  finished: readonly FinishedVerse[];
  resume: ResumedSummary | null;
  punctuationRequired: boolean;
};

function writeSummaryId(reviewId: number | null) {
  const url = new URL(window.location.href);
  if (reviewId === null) {
    url.searchParams.delete('summary');
  } else {
    url.searchParams.set('summary', String(reviewId));
  }
  const next = `${url.pathname}${url.search}${url.hash}`;
  const current = `${window.location.pathname}${window.location.search}${window.location.hash}`;
  if (next !== current) {
    window.history.replaceState(window.history.state, '', next);
  }
}

function openingStage(
  startIndex: number,
  verses: readonly ReviewSessionVerse[],
  resume: ResumedSummary | null,
): Stage {
  const reviewId = resume === null ? null : verses[resume.index]?.reviewId;
  if (resume !== null && reviewId != null) {
    return {
      kind: 'summary',
      summary: resume.summary,
      typed: resume.typed,
      pass: 0,
      reviewId,
      fromResume: true,
    };
  }
  return startIndex >= verses.length
    ? { kind: 'ended' }
    : { kind: 'typing', pass: 0, reviewId: null };
}

function mean(values: readonly number[]): number {
  if (values.length === 0) {
    return 0;
  }
  return values.reduce((total, value) => total + value, 0) / values.length;
}

function queueKey(verses: readonly ReviewSessionVerse[]): string {
  return verses.map((verse) => verse.reviewId ?? verse.id).join(',');
}

const ReviewSession = ({
  sessionId,
  startIndex,
  verses,
  finished: opening,
  resume,
  punctuationRequired,
}: ReviewSessionProps) => {
  const queue = queueKey(verses);
  const [seenQueue, setSeenQueue] = useState(queue);
  const [index, setIndex] = useState(resume?.index ?? startIndex);
  const [stage, setStage] = useState<Stage>(() => openingStage(startIndex, verses, resume));
  const [finished, setFinished] = useState<readonly FinishedVerse[]>(opening);
  const [error, setError] = useState<string | undefined>();
  const [busy, setBusy] = useState(false);
  const queueChanged = seenQueue !== queue;
  const position = queueChanged ? startIndex : index;
  const view: Stage = queueChanged
    ? startIndex >= verses.length
      ? { kind: 'ended' }
      : { kind: 'typing', pass: 0, reviewId: null }
    : stage;
  const shownFinished = queueChanged ? opening : finished;
  if (queueChanged) {
    setSeenQueue(queue);
    setIndex(startIndex);
    setStage(view);
    setFinished(opening);
    setError(undefined);
    setBusy(false);
  }

  const summaryReviewId = view.kind === 'summary' ? view.reviewId : null;
  useEffect(() => {
    writeSummaryId(summaryReviewId);
  }, [summaryReviewId]);

  useEffect(() => {
    if (view.kind === 'ended') {
      void endReviewSession(sessionId);
    }
  }, [view.kind, sessionId]);

  if (view.kind === 'ended') {
    return (
      <div
        id="review-session-summary"
        className="fadein flex min-h-[70vh] w-full flex-col items-center gap-8 py-8"
      >
        <div className="space-y-2 text-center font-mono">
          <p>
            {shownFinished.length} {shownFinished.length === 1 ? 'verse' : 'verses'} finished
          </p>
          <p>Average grade {Math.round(mean(shownFinished.map((verse) => verse.grade)))}</p>
          <p>
            {Math.round(mean(shownFinished.map((verse) => verse.wpm)))} words per minute for this
            review session
          </p>
        </div>
        <details className="font-mono text-sm">
          <summary className="cursor-pointer">Verses in this review session</summary>
          <ul className="mt-4 space-y-2">
            {shownFinished.map((verse, index) => (
              <li key={verse.reviewId ?? index}>
                {verse.reference} {verse.translation}, grade {Math.round(verse.grade)}, difficulty{' '}
                {verse.difficulty}, {Math.round(verse.wpm)} words per minute
              </li>
            ))}
          </ul>
        </details>
        <div className="mt-auto flex flex-col items-center gap-4">
          <Button asChild>
            <Link href="/review?continue=1">Continue</Link>
          </Button>
          <Link href="/" className="underline">
            Back to home
          </Link>
        </div>
      </div>
    );
  }

  const verse = verses[position] ?? verses[0];
  if (!verse) {
    return null;
  }

  if (view.kind === 'summary') {
    const nextIndex =
      view.fromResume && startIndex !== position && startIndex < verses.length
        ? startIndex
        : position + 1;
    const last = nextIndex >= verses.length;
    const forwardLabel = last ? 'End review' : 'Next verse';
    return (
      <div
        id="attempt-summary"
        className="fadein mx-auto flex min-h-full w-full max-w-3xl flex-col items-center gap-8 py-8"
      >
        <FormError message={error} />
        <Card className="w-full rounded-lg border-none bg-popover text-foreground shadow-none outline-none dark:bg-gray-900 dark:text-gray-300">
          <div className="flex flex-col px-6 py-6 md:px-12 md:py-8">
            <p className="shrink-0 text-center font-mono text-sm text-muted-foreground dark:text-gray-400">
              {verse.reference} {verse.translation}
            </p>
            <div className="mt-6 md:mt-8">
              <VerseTypedText verseText={verse.verseText} typed={view.typed} />
            </div>
          </div>
        </Card>
        <Card className="w-full border-none bg-card shadow-none">
          <CardContent className="flex items-center gap-6 p-6 sm:gap-10 sm:p-8">
            <ScoreRing score={view.summary.score.grade} />
            <div className="min-w-0 flex-1 space-y-2 font-mono">
              <p>Errors {view.summary.score.errorCount}</p>
              <p>
                Speed {Math.round(view.summary.score.cpm)} characters per minute (
                {Math.round(view.summary.wpm)} words per minute)
              </p>
              <p>Overall speed {Math.round(view.summary.globalCpm)} characters per minute</p>
            </div>
          </CardContent>
        </Card>
        <div className="mt-auto flex items-center gap-4">
          <Button
            type="button"
            variant="ghost"
            className="size-11 min-h-11 min-w-11 px-0"
            aria-label="Redo verse"
            disabled={busy}
            onClick={() => {
              setError(undefined);
              setStage({ kind: 'typing', pass: view.pass + 1, reviewId: view.reviewId });
            }}
          >
            <RotateCcw />
          </Button>
          <Button
            type="button"
            variant="ghost"
            className="size-11 min-h-11 min-w-11 px-0"
            aria-label={forwardLabel}
            disabled={busy}
            onClick={() => {
              if (last) {
                setStage({ kind: 'ended' });
                return;
              }
              setIndex(nextIndex);
              setStage({ kind: 'typing', pass: 0, reviewId: null });
            }}
          >
            <ArrowRight />
          </Button>
        </div>
      </div>
    );
  }

  return (
    <div className="fadein flex h-full min-h-0 flex-col">
      <FormError message={error} />
      <VerseTyper
        key={`${verse.reviewId ?? verse.id}:${view.pass}`}
        verseText={verse.verseText}
        reference={verse.reference}
        translation={verse.translation}
        queuePosition={position + 1}
        queueTotal={verses.length}
        difficulty={verse.difficulty}
        hideOffset={hideOffset(verses, position)}
        punctuationRequired={punctuationRequired}
        onComplete={(attempt: FinishedAttempt) => {
          const keystrokes = attempt.keystrokes.map((keystroke) =>
            keystroke.kind === 'insert'
              ? { kind: 'insert' as const, char: keystroke.char, t: keystroke.t }
              : { kind: 'delete' as const, t: keystroke.t },
          );
          const onShownSession = view.pass > 0 || verse.reviewId === null;
          setBusy(true);
          void recordAttempt({
            attemptId: crypto.randomUUID(),
            book: verse.book,
            chapter: verse.chapter,
            startingVerse: verse.startingVerse,
            translation: verse.translation,
            verseText: verse.verseText,
            keystrokes,
            ...(onShownSession ? { sessionId } : {}),
          })
            .then((result) => {
              setBusy(false);
              if ('error' in result) {
                setError(result.error);
                return;
              }
              setError(undefined);
              setFinished((current) => [
                ...current,
                {
                  id: verse.id,
                  reviewId: result.reviewId,
                  reference: verse.reference,
                  translation: verse.translation,
                  grade: result.summary.score.grade,
                  difficulty: result.summary.score.difficulty,
                  wpm: result.summary.wpm,
                },
              ]);
              setStage({
                kind: 'summary',
                summary: result.summary,
                typed: attempt.typed,
                pass: view.pass,
                reviewId: result.reviewId,
                fromResume: false,
              });
            })
            .catch(() => {
              setBusy(false);
              setError('Invalid attempt');
            });
        }}
      />
    </div>
  );
};

export default ReviewSession;
