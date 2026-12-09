'use server';

import { auth } from '@/auth';
import prisma from '@/prisma';
import {
  generateReviewSession,
  selectCardReviewSession,
  selectDueReviewSession,
} from '@/lib/dueVerses';
import { accountTimeZone } from '@/lib/reviewSettings';
import { liveUserVerse } from '@/lib/userVerseLifecycle';
import {
  chooseReviewSession,
  emptyReviewSession,
  plannedSummaryIndex,
  unplannedSummaryIncluded,
  verseReference,
  type EmptyReviewSession,
  type FinishedVerse,
  type LoadedReviewSession,
  type ResumedSummary,
  type ReviewSessionRequest,
  type ReviewSessionVerse,
  type StoredReviewSession,
} from '@/lib/reviewSession';
import {
  parseKeystrokes,
  replayKeystrokes,
  toWpm,
  type AttemptSummary,
  type Difficulty,
  type Score,
} from '@/lib/typing';

const PASSAGE = {
  id: true,
  userId: true,
  book: true,
  chapter: true,
  startingVerse: true,
  endingVerse: true,
  translation: true,
  verseText: true,
  nextReviewAt: true,
} as const;

type Remaining =
  | { readonly verses: readonly ReviewSessionVerse[]; readonly selectedIds: readonly number[] }
  | { readonly empty: EmptyReviewSession; readonly selectedIds: readonly number[] };

type Passage = {
  id: number;
  userId: string;
  book: string;
  chapter: number;
  startingVerse: number;
  endingVerse: number | null;
  translation: string;
  verseText: string;
  nextReviewAt: Date | null;
};

const OPEN_SESSION = {
  id: true,
  endedAt: true,
  planned: true,
  userVerseReviews: {
    orderBy: { id: 'asc' as const },
    select: {
      id: true,
      userVerseId: true,
      reviewedAt: true,
      grade: true,
      difficulty: true,
      cpm: true,
      userVerse: { select: PASSAGE },
    },
  },
} as const;

type OpenSessionRow = {
  id: string;
  endedAt: Date | null;
  planned: boolean;
  userVerseReviews: {
    id: number;
    userVerseId: number;
    reviewedAt: Date | null;
    grade: number | null;
    difficulty: number;
    cpm: number | null;
    userVerse: Passage;
  }[];
};

function completedReviews(row: OpenSessionRow) {
  return row.userVerseReviews.filter(
    (review): review is typeof review & { grade: number; cpm: number } =>
      review.reviewedAt !== null && review.grade !== null && review.cpm !== null,
  );
}

function storedSession(row: OpenSessionRow): StoredReviewSession {
  return {
    id: row.id,
    endedAt: row.endedAt,
    planned: row.planned,
    finishedVerseIds: completedReviews(row).map((review) => review.userVerseId),
  };
}

function finishedVerses(row: OpenSessionRow): FinishedVerse[] {
  return completedReviews(row).map((review) => ({
    id: review.userVerseId,
    reviewId: review.id,
    reference: verseReference(review.userVerse),
    translation: review.userVerse.translation,
    grade: review.grade,
    difficulty: review.difficulty,
    wpm: toWpm(review.cpm),
  }));
}

function plannedDifficulty(value: number): Difficulty {
  if (value === 0 || value === 1 || value === 2 || value === 3 || value === 4 || value === 5) {
    return value;
  }
  return 0;
}

function reviewSessionVerse(
  passage: Passage,
  reviewId: number | null,
  difficulty: Difficulty,
): ReviewSessionVerse {
  return {
    id: passage.id,
    reviewId,
    reference: verseReference(passage),
    book: passage.book,
    chapter: passage.chapter,
    startingVerse: passage.startingVerse,
    translation: passage.translation,
    verseText: passage.verseText,
    difficulty,
  };
}

type SavedSummary = {
  reviewId: number;
  sessionId: string;
  verse: ReviewSessionVerse;
  summary: AttemptSummary;
  typed: string;
};

function withResume(
  result: Extract<LoadedReviewSession, { status: 'ready' }>,
  saved: SavedSummary | null,
  include: boolean,
): LoadedReviewSession {
  if (!saved || !include) {
    return { ...result, resume: null };
  }
  const present = result.verses.some((verse) => verse.reviewId === saved.reviewId);
  const verses = present ? result.verses : [saved.verse, ...result.verses];
  const index = verses.findIndex((verse) => verse.reviewId === saved.reviewId);
  if (index < 0) {
    return { ...result, resume: null };
  }
  const resume: ResumedSummary = { index, summary: saved.summary, typed: saved.typed };
  return { ...result, verses, resume };
}

async function savedSummary(userId: string, reviewId: number): Promise<SavedSummary | null> {
  const review = await prisma.userVerseReview.findFirst({
    where: {
      id: reviewId,
      reviewedAt: { not: null },
      grade: { not: null },
      cpm: { not: null },
      reviewSession: { userId, endedAt: null },
    },
    select: {
      id: true,
      reviewSessionId: true,
      grade: true,
      errorCount: true,
      elapsedMs: true,
      cpm: true,
      difficulty: true,
      keystrokes: true,
      userVerse: { select: PASSAGE },
    },
  });
  if (!review || review.grade === null || review.cpm === null) {
    return null;
  }
  const keystrokes = parseKeystrokes(review.keystrokes);
  const finished = keystrokes ? replayKeystrokes(review.userVerse.verseText, keystrokes) : null;
  if (!finished) {
    return null;
  }
  const passage = review.userVerse;
  const score: Score = {
    grade: review.grade,
    errorCount: review.errorCount ?? 0,
    elapsedMs: review.elapsedMs ?? 0,
    cpm: review.cpm,
    difficulty: plannedDifficulty(review.difficulty),
  };
  const [global, latest] = await Promise.all([
    prisma.userVerseReview.aggregate({
      where: { userVerse: { userId } },
      _avg: { cpm: true },
    }),
    prisma.userVerseReview.findFirst({
      where: { userVerseId: passage.id, reviewedAt: { not: null } },
      orderBy: [{ reviewedAt: 'desc' }, { id: 'desc' }],
      select: { cpm: true },
    }),
  ]);
  return {
    reviewId: review.id,
    sessionId: review.reviewSessionId,
    verse: reviewSessionVerse(passage, review.id, score.difficulty),
    typed: finished.typed,
    summary: {
      score,
      wpm: toWpm(score.cpm),
      globalCpm: global._avg.cpm ?? score.cpm,
      translationCpm: latest?.cpm ?? score.cpm,
    },
  };
}

export async function loadReviewSession(
  request: ReviewSessionRequest,
  summaryId: number | null = null,
): Promise<LoadedReviewSession> {
  const session = await auth();
  const userId = session?.user?.id;
  if (!userId) {
    throw new Error('Unauthorized');
  }

  const account = await prisma.user.findUnique({
    where: { id: userId },
    select: { reviewLimit: true, timezone: true },
  });
  if (!account) {
    throw new Error('Unauthorized');
  }

  const now = new Date();
  const timeZone = accountTimeZone(account.timezone);
  const saved = summaryId === null ? null : await savedSummary(userId, summaryId);

  const openSessions = await prisma.reviewSession.findMany({
    where: { userId, endedAt: null },
    orderBy: [{ createdAt: 'desc' }, { id: 'desc' }],
    select: OPEN_SESSION,
  });
  const openPlanned = openSessions.find((row) => row.planned) ?? null;
  const openUnplanned = openSessions.find((row) => !row.planned) ?? null;
  const choice = chooseReviewSession({
    request: request.kind,
    openPlannedSession: openPlanned ? storedSession(openPlanned) : null,
    openUnplannedSession: openUnplanned ? storedSession(openUnplanned) : null,
  });

  if (request.kind === 'due') {
    if (choice.kind === 'resume' && openPlanned) {
      const planned = openPlanned.userVerseReviews;
      const startIndex = planned.findIndex((review) => review.reviewedAt === null);
      const summaryIndex =
        saved === null
          ? null
          : plannedSummaryIndex(
              planned.map((review) => ({
                id: review.id,
                reviewed: review.reviewedAt !== null,
              })),
              saved.reviewId,
            );
      return withResume(
        {
          status: 'ready',
          sessionId: openPlanned.id,
          startIndex: startIndex === -1 ? planned.length : startIndex,
          verses: planned.map((review) =>
            reviewSessionVerse(review.userVerse, review.id, plannedDifficulty(review.difficulty)),
          ),
          finished: finishedVerses(openPlanned),
          resume: null,
        },
        saved,
        summaryIndex !== null,
      );
    }
    return generateDailyReview({ userId, reviewLimit: account.reviewLimit, now });
  }

  const resumed = choice.kind === 'resume' ? openUnplanned : null;
  const finished = resumed ? finishedVerses(resumed) : [];
  const finishedVerseIds = choice.kind === 'resume' ? choice.finishedVerseIds : [];

  const remaining =
    request.kind === 'card'
      ? await cardVerses({
          userId,
          setId: request.setId,
          startId: request.startId,
          reviewLimit: account.reviewLimit,
          finishedVerseIds,
        })
      : await dueVerses({
          userId,
          request,
          reviewLimit: account.reviewLimit,
          finishedVerseIds,
          now,
          timeZone,
        });

  const include = unplannedSummaryIncluded(remaining.selectedIds, saved?.verse.id ?? null);
  const verses = ('verses' in remaining ? remaining.verses : []).filter(
    (verse) => !include || verse.id !== saved?.verse.id,
  );

  if (verses.length === 0 && !include) {
    return 'empty' in remaining ? remaining.empty : { status: 'no-verses' };
  }

  if (request.kind === 'continue') {
    await prisma.reviewSession.updateMany({
      where: { userId, endedAt: null, planned: false },
      data: { endedAt: now },
    });
  }

  const sessionId = resumed
    ? resumed.id
    : (await prisma.reviewSession.create({ data: { userId } })).id;

  return withResume(
    { status: 'ready', sessionId, startIndex: 0, verses, finished, resume: null },
    saved,
    include,
  );
}

async function dueVerses(input: {
  userId: string;
  request: Extract<ReviewSessionRequest, { kind: 'due' | 'set' | 'all' | 'continue' }>;
  reviewLimit: number;
  finishedVerseIds: readonly number[];
  now: Date;
  timeZone: string;
}): Promise<Remaining> {
  const { userId, request, reviewLimit, finishedVerseIds, now, timeZone } = input;
  const rows = await prisma.userVerse.findMany({
    where: { userId, ...liveUserVerse },
    select: {
      ...PASSAGE,
      lastReviewedAt: true,
      highestScore: true,
      VerseSetVerse: { select: { verseSet: { select: { id: true, name: true } } } },
    },
  });

  const verses = rows.map((row) => ({
    id: row.id,
    userId: row.userId,
    reference: verseReference(row),
    translation: row.translation,
    nextReviewAt: row.nextReviewAt,
    reviewCount: row.lastReviewedAt === null ? 0 : 1,
    mastery: row.highestScore,
    setNames: row.VerseSetVerse.map((link) => link.verseSet.name),
    setIds: row.VerseSetVerse.map((link) => link.verseSet.id),
    passage: row,
  }));

  const chosen = selectDueReviewSession({
    verses,
    userId,
    now,
    reviewLimit: request.kind === 'all' || request.kind === 'continue' ? null : reviewLimit,
    setId: request.kind === 'set' ? request.setId : undefined,
    finishedVerseIds: request.kind === 'continue' ? [] : finishedVerseIds,
    dueOnly: request.kind === 'due',
    order: request.kind === 'continue' ? 'nextDue' : 'session',
  });

  const selectedIds = verses
    .filter((verse) => request.kind !== 'set' || verse.setIds.includes(request.setId))
    .map((verse) => verse.id);

  if (chosen.length === 0) {
    return { empty: emptyReviewSession({ verses, request, now, timeZone }), selectedIds };
  }

  return {
    verses: chosen.map((row) => reviewSessionVerse(row.passage, null, 0)),
    selectedIds,
  };
}

async function generateDailyReview(input: {
  userId: string;
  reviewLimit: number;
  now: Date;
}): Promise<LoadedReviewSession> {
  const rows = await prisma.userVerse.findMany({
    where: { userId: input.userId, ...liveUserVerse },
    select: {
      ...PASSAGE,
      lastReviewedAt: true,
      mostRecentScore: true,
      highestScore: true,
      VerseSetVerse: { select: { verseSet: { select: { name: true } } } },
    },
  });
  if (rows.length === 0) {
    return { status: 'no-verses' };
  }

  const plan = generateReviewSession({
    verses: rows.map((row) => ({
      id: row.id,
      userId: row.userId,
      reference: verseReference(row),
      translation: row.translation,
      nextReviewAt: row.nextReviewAt,
      setNames: row.VerseSetVerse.map((link) => link.verseSet.name),
      highestScore: row.highestScore,
      mostRecentScore: row.mostRecentScore,
      lastReviewedAt: row.lastReviewedAt,
    })),
    userId: input.userId,
    now: input.now,
    reviewLimit: input.reviewLimit,
  });
  if (plan.length === 0) {
    return { status: 'no-verses' };
  }

  const byId = new Map(rows.map((row) => [row.id, row]));
  const created = await prisma.reviewSession.create({
    data: {
      userId: input.userId,
      planned: true,
      userVerseReviews: {
        create: plan.map((attempt) => ({
          userVerseId: attempt.userVerseId,
          difficulty: attempt.difficulty,
        })),
      },
    },
    select: {
      id: true,
      userVerseReviews: {
        orderBy: { id: 'asc' },
        select: { id: true, userVerseId: true, difficulty: true },
      },
    },
  });

  return {
    status: 'ready',
    sessionId: created.id,
    startIndex: 0,
    verses: created.userVerseReviews.map((review) => {
      const row = byId.get(review.userVerseId);
      if (!row) {
        throw new Error('Planned verse is missing.');
      }
      return reviewSessionVerse(row, review.id, plannedDifficulty(review.difficulty));
    }),
    finished: [],
    resume: null,
  };
}

async function cardVerses(input: {
  userId: string;
  setId: string;
  startId: number;
  reviewLimit: number;
  finishedVerseIds: readonly number[];
}): Promise<Remaining> {
  const { userId, setId, startId, reviewLimit, finishedVerseIds } = input;
  const set = await prisma.verseSet.findFirst({
    where: { id: setId, userId },
    select: {
      verses: {
        where: { userVerse: liveUserVerse },
        orderBy: { id: 'asc' },
        select: { userVerse: { select: PASSAGE } },
      },
    },
  });
  if (!set || set.verses.length === 0) {
    return { empty: { status: 'no-verses' }, selectedIds: [] };
  }

  const finished = new Set(finishedVerseIds);
  const chosen = selectCardReviewSession({
    verses: set.verses.map((link, listIndex) => ({
      id: link.userVerse.id,
      reference: verseReference(link.userVerse),
      translation: link.userVerse.translation,
      listIndex,
      nextReviewAt: link.userVerse.nextReviewAt,
      passage: link.userVerse,
    })),
    startId,
    reviewLimit,
  });
  const selectedIds = chosen.map((row) => row.id);
  const visible = chosen.filter((row) => !finished.has(row.id));

  if (visible.length === 0) {
    return { empty: { status: 'no-verses' }, selectedIds };
  }

  return {
    verses: visible.map((row) => reviewSessionVerse(row.passage, null, 0)),
    selectedIds,
  };
}
