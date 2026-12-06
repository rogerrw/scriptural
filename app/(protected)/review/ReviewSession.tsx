'use client';

import Link from 'next/link';
import { ArrowRight, RotateCcw } from 'lucide-react';
import { useEffect, useState } from 'react';
import { endReviewSession } from '@/actions/endReviewSession';
import { gradePractice } from '@/actions/gradePractice';
import { recordAttempt } from '@/actions/recordAttempt';
import { FormError } from '@/app/ui/formMessage';
import { Button } from '@/component-library/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/component-library/card';
import VerseTyper, { VerseTypedText } from '@/component-library/verseTyper';
import { hideOffset, type FinishedVerse, type ReviewSessionVerse } from '@/lib/reviewSession';
import { toWpm, type AttemptSummary, type FinishedAttempt, type Score } from '@/lib/typing';

type Stage =
  | { kind: 'typing'; pass: number }
  | {
      kind: 'summary';
      summary: AttemptSummary;
      typed: string;
      practice: Score | null;
      pass: number;
    }
  | { kind: 'ended' };

type ReviewSessionProps = {
  sessionId: string;
  startIndex: number;
  verses: readonly ReviewSessionVerse[];
  finished: readonly FinishedVerse[];
  punctuationRequired: boolean;
};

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
  punctuationRequired,
}: ReviewSessionProps) => {
  const queue = queueKey(verses);
  const [seenQueue, setSeenQueue] = useState(queue);
  const [index, setIndex] = useState(startIndex);
  const [stage, setStage] = useState<Stage>(() =>
    startIndex >= verses.length ? { kind: 'ended' } : { kind: 'typing', pass: 0 },
  );
  const [finished, setFinished] = useState<readonly FinishedVerse[]>(opening);
  const [error, setError] = useState<string | undefined>();
  const [busy, setBusy] = useState(false);
  const [recorded, setRecorded] = useState<AttemptSummary | null>(null);
  const [recordedTyped, setRecordedTyped] = useState('');
  const queueChanged = seenQueue !== queue;
  const position = queueChanged ? startIndex : index;
  const view: Stage = queueChanged
    ? startIndex >= verses.length
      ? { kind: 'ended' }
      : { kind: 'typing', pass: 0 }
    : stage;
  const shownFinished = queueChanged ? opening : finished;
  if (queueChanged) {
    setSeenQueue(queue);
    setIndex(startIndex);
    setStage(view);
    setFinished(opening);
    setError(undefined);
    setBusy(false);
    setRecorded(null);
    setRecordedTyped('');
  }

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
        <Link href="/" className="mt-auto underline">
          Back to home
        </Link>
      </div>
    );
  }

  const verse = verses[position] ?? verses[0];
  if (!verse) {
    return null;
  }

  if (view.kind === 'summary') {
    const last = position + 1 >= verses.length;
    const forwardLabel = last ? 'End review' : 'Next verse';
    const practice = view.practice;
    return (
      <div className="fadein mx-auto flex min-h-full w-full max-w-3xl flex-col items-center gap-8 py-8">
        <FormError message={error} />
        <Card id="attempt-summary" className="w-full border-none bg-card shadow-none">
          <CardHeader className="text-center">
            <CardTitle className="font-mono text-base font-normal">
              {verse.reference} {verse.translation}
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-2 text-center font-mono">
            {practice ? (
              <>
                <p>Practice</p>
                <p>Grade {Math.round(practice.grade)}</p>
                <p>Errors {practice.errorCount}</p>
                <p>
                  Speed {Math.round(practice.cpm)} characters per minute (
                  {Math.round(toWpm(practice.cpm))} words per minute)
                </p>
                <p>Recorded grade {Math.round(view.summary.score.grade)}</p>
              </>
            ) : (
              <>
                <p>Grade {Math.round(view.summary.score.grade)}</p>
                <p>Errors {view.summary.score.errorCount}</p>
                <p>
                  Speed {Math.round(view.summary.score.cpm)} characters per minute (
                  {Math.round(view.summary.wpm)} words per minute)
                </p>
              </>
            )}
            <p>Mastery {Math.round(view.summary.mastery)}</p>
            <p>Overall speed {Math.round(view.summary.globalCpm)} characters per minute</p>
          </CardContent>
        </Card>
        <VerseTypedText verseText={verse.verseText} typed={view.typed} />
        <div className="mt-auto flex items-center gap-4">
          <Button
            type="button"
            variant="ghost"
            className="size-11 min-h-11 min-w-11 px-0"
            aria-label="Redo verse"
            disabled={busy || verse.reviewId === null}
            onClick={() => {
              setError(undefined);
              setStage({ kind: 'typing', pass: view.pass + 1 });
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
              setIndex(position + 1);
              setRecorded(null);
              setRecordedTyped('');
              setStage({ kind: 'typing', pass: 0 });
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
          if (view.pass > 0) {
            if (verse.reviewId === null || recorded === null) {
              setError('Invalid attempt');
              return;
            }
            setBusy(true);
            setStage({
              kind: 'summary',
              summary: recorded,
              typed: recordedTyped,
              practice: null,
              pass: view.pass,
            });
            void gradePractice({
              reviewId: verse.reviewId,
              verseText: verse.verseText,
              keystrokes,
            })
              .then((result) => {
                setBusy(false);
                if ('error' in result) {
                  setError(result.error);
                  return;
                }
                setError(undefined);
                setStage({
                  kind: 'summary',
                  summary: recorded,
                  typed: attempt.typed,
                  practice: result.score,
                  pass: view.pass,
                });
              })
              .catch(() => {
                setBusy(false);
                setError('Invalid attempt');
              });
            return;
          }
          void recordAttempt({
            attemptId: crypto.randomUUID(),
            book: verse.book,
            chapter: verse.chapter,
            startingVerse: verse.startingVerse,
            translation: verse.translation,
            verseText: verse.verseText,
            keystrokes,
          }).then((result) => {
            if ('error' in result) {
              setError(result.error);
              return;
            }
            setError(undefined);
            setRecorded(result.summary);
            setRecordedTyped(attempt.typed);
            setFinished((current) => [
              ...current,
              {
                id: verse.id,
                reviewId: verse.reviewId,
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
              practice: null,
              pass: 0,
            });
          });
        }}
      />
    </div>
  );
};

export default ReviewSession;
