'use client';

import Link from 'next/link';
import { ArrowRight, RotateCcw } from 'lucide-react';
import { useEffect, useState } from 'react';
import { endReviewSession } from '@/actions/endReviewSession';
import { gradePractice } from '@/actions/gradePractice';
import { recordAttempt } from '@/actions/recordAttempt';
import { FormError } from '@/app/ui/formMessage';
import { Button } from '@/component-library/button';
import { Card, CardContent } from '@/component-library/card';
import VerseTyper, { VerseTypedText, type TypedHow } from '@/component-library/verseTyper';
import CompletionEffect from './CompletionEffect';
import ScoreRing from './ScoreRing';
import SessionRewards from './SessionRewards';
import {
  hideOffset,
  type FinishedVerse,
  type ResumedSummary,
  type ReviewSessionVerse,
} from '@/lib/reviewSession';
import type { SessionReward } from '@/lib/progress';
import { toWpm, type AttemptSummary, type FinishedAttempt, type Score } from '@/lib/typing';
import type { Cosmetics } from '@/lib/unlocks';

// A practice pass is graded and shown, and never saved.
type Practice = { score: Score | null; typed: string }; // null score: first letter mode

type SummaryStage = {
  kind: 'summary';
  summary: AttemptSummary;
  typed: string;
  pass: number;
  reviewId: number;
  fromResume: boolean;
  practice: Practice | null;
};

type Stage =
  | { kind: 'typing'; pass: number; recorded: SummaryStage | null }
  | SummaryStage
  | { kind: 'ended' };

type ReviewSessionProps = {
  sessionId: string;
  startIndex: number;
  verses: readonly ReviewSessionVerse[];
  finished: readonly FinishedVerse[];
  resume: ResumedSummary | null;
  punctuationRequired: boolean;
  firstCharacter: boolean;
  firstCharacterUnlocked: boolean;
  cosmetics: Cosmetics;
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
      practice: null,
    };
  }
  return startIndex >= verses.length
    ? { kind: 'ended' }
    : { kind: 'typing', pass: 0, recorded: null };
}

function present(values: readonly (number | null)[]): number[] {
  return values.filter((value): value is number => value !== null);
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
  firstCharacter,
  firstCharacterUnlocked,
  cosmetics,
}: ReviewSessionProps) => {
  const queue = queueKey(verses);
  const [seenQueue, setSeenQueue] = useState(queue);
  const [index, setIndex] = useState(resume?.index ?? startIndex);
  const [stage, setStage] = useState<Stage>(() => openingStage(startIndex, verses, resume));
  const [finished, setFinished] = useState<readonly FinishedVerse[]>(opening);
  const [error, setError] = useState<string | undefined>();
  const [busy, setBusy] = useState(false);
  const [reward, setReward] = useState<SessionReward | null>(null);
  const queueChanged = seenQueue !== queue;
  const position = queueChanged ? startIndex : index;
  const view: Stage = queueChanged
    ? startIndex >= verses.length
      ? { kind: 'ended' }
      : { kind: 'typing', pass: 0, recorded: null }
    : stage;
  const shownFinished = queueChanged ? opening : finished;
  if (queueChanged) {
    setSeenQueue(queue);
    setIndex(startIndex);
    setStage(view);
    setFinished(opening);
    setError(undefined);
    setBusy(false);
    setReward(null);
  }

  const summaryReviewId = view.kind === 'summary' ? view.reviewId : null;
  useEffect(() => {
    writeSummaryId(summaryReviewId);
  }, [summaryReviewId]);

  useEffect(() => {
    if (view.kind !== 'ended') {
      return;
    }
    let current = true;
    void endReviewSession(sessionId).then((result) => {
      if (current) {
        setReward(result.reward);
      }
    });
    return () => {
      current = false;
    };
  }, [view.kind, sessionId]);

  if (view.kind === 'ended') {
    const grades = present(shownFinished.map((verse) => verse.grade));
    const speeds = present(shownFinished.map((verse) => verse.wpm));
    return (
      <div
        id="review-session-summary"
        className="fadein flex min-h-[70vh] w-full flex-col items-center gap-8 py-8"
      >
        <div className="space-y-2 text-center font-mono">
          <p>
            {shownFinished.length} {shownFinished.length === 1 ? 'verse' : 'verses'} finished
          </p>
          {grades.length > 0 ? <p>Average grade {Math.round(mean(grades))}</p> : null}
          {speeds.length > 0 ? (
            <p>{Math.round(mean(speeds))} words per minute for this review session</p>
          ) : null}
        </div>
        {reward ? <SessionRewards reward={reward} /> : null}
        <details className="font-mono text-sm">
          <summary className="cursor-pointer">Verses in this review session</summary>
          <ul className="mt-4 space-y-2">
            {shownFinished.map((verse, index) => (
              <li key={verse.reviewId ?? index}>
                {verse.reference} {verse.translation}
                {verse.grade === null || verse.wpm === null
                  ? ', first character'
                  : `, grade ${Math.round(verse.grade)}, difficulty ${verse.difficulty}, ${Math.round(verse.wpm)} words per minute`}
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
    const { practice, summary } = view;
    const score = practice ? practice.score : summary.firstCharacter ? null : summary.score;
    return (
      <div
        id="attempt-summary"
        className="fadein mx-auto flex w-full max-w-3xl flex-col items-center gap-8 pb-8"
      >
        <FormError message={error} />
        <Card className="w-full rounded-lg border-none bg-typer text-foreground shadow-none outline-none dark:text-gray-300">
          <div className="flex flex-col px-6 py-6 md:px-12 md:py-8">
            <p className="shrink-0 text-center font-mono text-sm text-muted-foreground dark:text-gray-400">
              {verse.reference} {verse.translation}
            </p>
            <div className="mt-6 md:mt-8">
              <VerseTypedText verseText={verse.verseText} typed={practice?.typed ?? view.typed} />
            </div>
          </div>
        </Card>
        <Card className="w-full border-none bg-card shadow-none">
          <CardContent className="flex items-center gap-6 p-6 sm:gap-10 sm:p-8">
            {score ? (
              <CompletionEffect
                effect={view.fromResume || practice ? 'none' : cosmetics.completionEffect}
              >
                <ScoreRing score={score.grade} />
              </CompletionEffect>
            ) : null}
            <div className="min-w-0 flex-1 space-y-2 font-mono">
              {practice ? <p className="text-primary">Practice pass, not saved</p> : null}
              {practice && !summary.firstCharacter ? (
                <p>Recorded grade {Math.round(summary.score.grade)}</p>
              ) : null}
              {score ? (
                <>
                  <p>Errors {score.errorCount}</p>
                  <p>
                    Speed {Math.round(score.cpm)} characters per minute (
                    {Math.round(toWpm(score.cpm))} words per minute)
                  </p>
                  <p>Overall speed {Math.round(summary.globalCpm)} characters per minute</p>
                </>
              ) : (
                <p>First character</p>
              )}
              {practice || summary.firstCharacter ? null : (
                <p className="text-primary">+{summary.xp} XP</p>
              )}
            </div>
          </CardContent>
        </Card>
        <div className="flex items-center gap-4">
          <Button
            type="button"
            variant="ghost"
            className="size-11 min-h-11 min-w-11 px-0"
            aria-label="Redo verse"
            disabled={busy}
            onClick={() => {
              setError(undefined);
              setStage({
                kind: 'typing',
                pass: view.pass + 1,
                recorded: { ...view, practice: null },
              });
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
              setStage({ kind: 'typing', pass: 0, recorded: null });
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
        firstCharacter={firstCharacter}
        firstCharacterUnlocked={firstCharacterUnlocked}
        caretStyle={cosmetics.caretStyle}
        typingFont={cosmetics.typingFont}
        onComplete={(attempt: FinishedAttempt, how: TypedHow) => {
          const keystrokes = attempt.keystrokes.map((keystroke) =>
            keystroke.kind === 'insert'
              ? { kind: 'insert' as const, char: keystroke.char, t: keystroke.t }
              : { kind: 'delete' as const, t: keystroke.t },
          );
          const { recorded } = view;
          if (recorded) {
            const practiced = (score: Score | null) => {
              setBusy(false);
              setStage({ ...recorded, pass: view.pass, practice: { score, typed: attempt.typed } });
            };
            const failed = (message: string) => {
              setBusy(false);
              setError(message);
              setStage({ ...recorded, pass: view.pass });
            };
            setError(undefined);
            if (how.firstCharacter) {
              practiced(null);
              return;
            }
            setBusy(true);
            void gradePractice({
              reviewId: recorded.reviewId,
              verseText: verse.verseText,
              keystrokes,
            })
              .then((result) =>
                'error' in result ? failed(result.error) : practiced(result.score),
              )
              .catch(() => failed('The practice pass could not be graded.'));
            return;
          }
          setBusy(true);
          void recordAttempt({
            attemptId: crypto.randomUUID(),
            book: verse.book,
            chapter: verse.chapter,
            startingVerse: verse.startingVerse,
            translation: verse.translation,
            verseText: verse.verseText,
            keystrokes,
            ...how,
            ...(verse.reviewId === null ? { sessionId } : {}),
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
                  grade: result.summary.firstCharacter ? null : result.summary.score.grade,
                  difficulty: result.summary.score.difficulty,
                  wpm: result.summary.firstCharacter ? null : result.summary.wpm,
                },
              ]);
              setStage({
                kind: 'summary',
                summary: result.summary,
                typed: attempt.typed,
                pass: view.pass,
                reviewId: result.reviewId,
                fromResume: false,
                practice: null,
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
