import type { AttemptSummary, Difficulty } from '@/lib/typing';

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

// Header Daily Review is the open planned session. A set, all-verses, or card
// review is the open unplanned session. Continue starts a new session and does
// not resume either one. Finishing a set or Daily Review must not close the other.
export function chooseReviewSession(input: {
  readonly request: ReviewSessionRequest['kind'];
  readonly openPlannedSession: StoredReviewSession | null;
  readonly openUnplannedSession: StoredReviewSession | null;
}): ChosenReviewSession {
  if (input.request === 'continue') {
    return { kind: 'start' };
  }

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
  | { readonly kind: 'all' }
  | { readonly kind: 'continue' }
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

export type ResumedSummary = {
  readonly index: number;
  readonly summary: AttemptSummary;
  readonly typed: string;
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
      readonly resume: ResumedSummary | null;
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
  readonly request: Extract<ReviewSessionRequest, { kind: 'due' | 'set' | 'all' | 'continue' }>;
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

export function parseSummaryReviewId(params: {
  readonly [key: string]: string | string[] | undefined;
}): number | null {
  const summary = Number(single(params.summary));
  if (!Number.isInteger(summary) || summary <= 0) {
    return null;
  }
  return summary;
}

// A summary query names one finished row in the open plan. Earlier rows can
// still be open when the same verse appears twice and the later row was typed.
export function plannedSummaryIndex(
  reviews: readonly { readonly id: number; readonly reviewed: boolean }[],
  summaryId: number,
): number | null {
  const index = reviews.findIndex((review) => review.id === summaryId);
  if (index < 0 || !reviews[index]?.reviewed) {
    return null;
  }
  return index;
}

export function unplannedSummaryIncluded(
  selectedIds: readonly number[],
  summaryVerseId: number | null,
): boolean {
  return summaryVerseId !== null && selectedIds.includes(summaryVerseId);
}

export function isLatestFinishedReview(
  reviews: readonly { readonly id: number; readonly reviewedAt: number | null }[],
  summaryId: number,
): boolean {
  let latest: { id: number; reviewedAt: number } | null = null;
  for (const review of reviews) {
    if (review.reviewedAt === null) {
      continue;
    }
    if (
      latest === null ||
      review.reviewedAt > latest.reviewedAt ||
      (review.reviewedAt === latest.reviewedAt && review.id > latest.id)
    ) {
      latest = { id: review.id, reviewedAt: review.reviewedAt };
    }
  }
  return latest !== null && latest.id === summaryId;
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
  if (single(params.continue) === '1') {
    return { kind: 'continue' };
  }
  if (single(params.all) === '1') {
    return { kind: 'all' };
  }
  return { kind: 'due' };
}
