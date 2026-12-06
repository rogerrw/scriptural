import type { Difficulty } from '@/lib/typing';

export type LatestSession = {
  readonly id: string;
  readonly endedAt: Date | null;
  readonly finishedVerseIds: readonly number[];
};

export type ReviewSession =
  | {
      readonly sessionId: string;
      readonly resumed: true;
      readonly finishedVerseIds: readonly number[];
    }
  | {
      readonly resumed: false;
      readonly finishedVerseIds: readonly [];
    };

export type ReviewSessionAttempt = {
  readonly sessionId: string;
  readonly userVerseId: number;
};

export function openReviewSession(input: {
  readonly latestSession: LatestSession | null;
}): ReviewSession {
  const latest = input.latestSession;
  if (latest !== null && latest.endedAt === null) {
    return {
      sessionId: latest.id,
      resumed: true,
      finishedVerseIds: latest.finishedVerseIds,
    };
  }
  return { resumed: false, finishedVerseIds: [] };
}

export type StoredReviewSession = LatestSession & {
  readonly planned: boolean;
};

export type ChosenReviewSession =
  | {
      readonly kind: 'resume';
      readonly sessionId: string;
      readonly finishedVerseIds: readonly number[];
      readonly planned: boolean;
    }
  | { readonly kind: 'start' };

function resumeStoredSession(session: StoredReviewSession): ChosenReviewSession {
  return {
    kind: 'resume',
    sessionId: session.id,
    finishedVerseIds: session.finishedVerseIds,
    planned: session.planned,
  };
}

// Header Daily Review is the open planned session. A set or card review is the
// open unplanned session. Finishing one must not close the other.
export function chooseReviewSession(input: {
  readonly request: ReviewSessionRequest['kind'];
  readonly openPlannedSession: StoredReviewSession | null;
  readonly openUnplannedSession: StoredReviewSession | null;
}): ChosenReviewSession {
  if (input.request === 'due') {
    const planned = input.openPlannedSession;
    if (planned !== null && planned.endedAt === null) {
      return resumeStoredSession(planned);
    }
    return { kind: 'start' };
  }

  const unplanned = input.openUnplannedSession;
  if (unplanned !== null && unplanned.endedAt === null && !unplanned.planned) {
    return resumeStoredSession(unplanned);
  }
  return { kind: 'start' };
}

export function recordReviewSessionAttempts(input: {
  readonly sessionId: string;
  readonly verseIds: readonly number[];
}): readonly ReviewSessionAttempt[] {
  return input.verseIds.map((userVerseId) => ({ sessionId: input.sessionId, userVerseId }));
}

export type ReviewSessionRequest =
  | { readonly kind: 'due' }
  | { readonly kind: 'set'; readonly setId: string }
  | { readonly kind: 'card'; readonly setId: string; readonly startId: number };

export type ReviewSessionVerse = {
  readonly id: number;
  readonly reviewId: number | null;
  readonly reference: string;
  readonly book: string;
  readonly chapter: number;
  readonly startingVerse: number;
  readonly translation: string;
  readonly verseText: string;
  readonly difficulty: Difficulty;
};

export function hideOffset(verses: readonly { readonly id: number }[], position: number): number {
  const current = verses[position];
  if (current === undefined) {
    return 0;
  }
  let count = 0;
  for (let index = 0; index < position; index += 1) {
    if (verses[index]?.id === current.id) {
      count += 1;
    }
  }
  return count;
}

export type FinishedVerse = {
  readonly id: number;
  readonly reviewId: number | null;
  readonly reference: string;
  readonly translation: string;
  readonly grade: number;
  readonly difficulty: number;
  readonly wpm: number;
};

export type LoadedReviewSession =
  | { readonly status: 'no-verses' }
  | { readonly status: 'nothing-due'; readonly soonestDue: string | null }
  | {
      readonly status: 'ready';
      readonly sessionId: string;
      readonly startIndex: number;
      readonly verses: readonly ReviewSessionVerse[];
      readonly finished: readonly FinishedVerse[];
    };

export type ReviewSessionCandidate = {
  readonly nextReviewAt: Date | null;
  readonly setIds: readonly string[];
};

export type EmptyReviewSession = Extract<
  LoadedReviewSession,
  { status: 'no-verses' | 'nothing-due' }
>;

function soonestDueAfter(
  verses: readonly ReviewSessionCandidate[],
  now: Date,
  timeZone: string,
): string | null {
  const upcoming = verses
    .map((verse) => verse.nextReviewAt)
    .filter((due): due is Date => due !== null && due.getTime() > now.getTime())
    .sort((left, right) => left.getTime() - right.getTime());
  if (upcoming.length === 0) {
    return null;
  }
  return new Intl.DateTimeFormat('en-US', {
    timeZone,
    dateStyle: 'medium',
    timeStyle: 'short',
  }).format(upcoming[0]);
}

export function emptyReviewSession(input: {
  readonly verses: readonly ReviewSessionCandidate[];
  readonly request: Extract<ReviewSessionRequest, { kind: 'due' | 'set' }>;
  readonly now: Date;
  readonly timeZone: string;
}): EmptyReviewSession {
  const { verses, request, now, timeZone } = input;
  if (verses.length === 0) {
    return { status: 'no-verses' };
  }

  const scope =
    request.kind === 'set'
      ? verses.filter((verse) => verse.setIds.includes(request.setId))
      : verses;
  const soonestDue = soonestDueAfter(scope, now, timeZone);

  if (request.kind === 'due' && soonestDue === null) {
    return { status: 'no-verses' };
  }
  return { status: 'nothing-due', soonestDue };
}

export function verseReference(passage: {
  readonly book: string;
  readonly chapter: number;
  readonly startingVerse: number;
  readonly endingVerse?: number | null;
}): string {
  const opening = `${passage.book} ${passage.chapter}:${passage.startingVerse}`;
  return passage.endingVerse ? `${opening}-${passage.endingVerse}` : opening;
}

function single(value: string | string[] | undefined): string | undefined {
  if (Array.isArray(value)) {
    return value[0];
  }
  return value;
}

export function parseReviewSessionRequest(params: {
  readonly [key: string]: string | string[] | undefined;
}): ReviewSessionRequest {
  const setId = single(params.setId);
  const startId = Number(single(params.startId));
  if (setId !== undefined && setId.length > 0 && Number.isInteger(startId) && startId > 0) {
    return { kind: 'card', setId, startId };
  }
  if (setId !== undefined && setId.length > 0) {
    return { kind: 'set', setId };
  }
  return { kind: 'due' };
}
