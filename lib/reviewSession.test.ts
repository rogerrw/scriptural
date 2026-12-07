import assert from 'node:assert/strict';
import test from 'node:test';
import {
  chooseReviewSession,
  hideOffset,
  openReviewSession,
  isLatestFinishedReview,
  unplannedSummaryIncluded,
  parseReviewSessionRequest,
  parseSummaryReviewId,
  plannedSummaryIndex,
  type StoredReviewSession,
} from './reviewSession.ts';
import { selectDueReviewSession, type DueVerse } from './dueVerses.ts';

const ME = 'me';
const NOW = new Date('2026-11-16T15:00:00-08:00');

function verse(overrides: Partial<DueVerse> & Pick<DueVerse, 'id' | 'reference'>): DueVerse {
  return {
    userId: ME,
    translation: 'ESV',
    nextReviewAt: null,
    reviewCount: 1,
    mastery: 40,
    setNames: [],
    ...overrides,
  };
}

test('no review session starts a new one', () => {
  const started = openReviewSession({ latestSession: null });
  assert.equal(started.resumed, false);
  assert.deepEqual(started.finishedVerseIds, []);
});

test('reload keeps the open session and drops verses already finished', () => {
  const again = openReviewSession({
    latestSession: {
      id: 'review-session-1',
      endedAt: null,
      finishedVerseIds: [1],
    },
  });
  assert.equal(again.resumed, true);
  assert.equal(again.sessionId, 'review-session-1');
  assert.deepEqual(again.finishedVerseIds, [1]);

  const finished = verse({
    id: 1,
    reference: 'John 1:1',
    nextReviewAt: NOW,
    reviewCount: 1,
    mastery: 0,
  });
  const remaining = verse({
    id: 2,
    reference: 'John 1:2',
    nextReviewAt: new Date('2026-11-15T00:00:00-08:00'),
  });
  const reviewSession = selectDueReviewSession({
    verses: [finished, remaining],
    userId: ME,
    now: NOW,
    reviewLimit: 10,
    finishedVerseIds: again.finishedVerseIds,
  });
  assert.deepEqual(
    reviewSession.map((item) => item.reference),
    ['John 1:2'],
  );
});

test('a set review URL is keyed by set id', () => {
  assert.deepEqual(parseReviewSessionRequest({ setId: 'hope-1' }), {
    kind: 'set',
    setId: 'hope-1',
  });
});

test('the card keyboard URL stays a card review', () => {
  assert.deepEqual(parseReviewSessionRequest({ setId: 'hope-1', startId: '2' }), {
    kind: 'card',
    setId: 'hope-1',
    startId: 2,
  });
});

test('a set name in the query is not a set review', () => {
  assert.deepEqual(parseReviewSessionRequest({ set: 'Hope' }), { kind: 'due' });
  assert.deepEqual(parseReviewSessionRequest({ all: '1' }), { kind: 'all' });
  assert.deepEqual(parseReviewSessionRequest({ continue: '1' }), { kind: 'continue' });
});

test('the summary query is the review row just finished', () => {
  assert.equal(parseSummaryReviewId({}), null);
  assert.equal(parseSummaryReviewId({ summary: '0' }), null);
  assert.equal(parseSummaryReviewId({ summary: '12' }), 12);
  assert.equal(
    plannedSummaryIndex(
      [
        { id: 4, reviewed: true },
        { id: 5, reviewed: false },
      ],
      4,
    ),
    0,
  );
  assert.equal(
    plannedSummaryIndex(
      [
        { id: 4, reviewed: true },
        { id: 5, reviewed: false },
      ],
      5,
    ),
    null,
  );
  assert.equal(
    plannedSummaryIndex(
      [
        { id: 4, reviewed: true },
        { id: 5, reviewed: true },
      ],
      5,
    ),
    1,
  );
  assert.equal(plannedSummaryIndex([{ id: 4, reviewed: false }], 4), null);
  assert.equal(
    plannedSummaryIndex(
      [
        { id: 54, reviewed: true },
        { id: 55, reviewed: false },
        { id: 59, reviewed: true },
      ],
      59,
    ),
    2,
  );
});

test('a verse set summary reopens when that verse is in the set walk', () => {
  assert.equal(unplannedSummaryIncluded([16, 17, 18], 16), true);
  assert.equal(unplannedSummaryIncluded([16, 17, 18], 20), false);
  assert.equal(unplannedSummaryIncluded([16, 17, 18], null), false);
});

test('an unplanned summary is the latest finished review', () => {
  const reviews = [
    { id: 1, reviewedAt: 10 },
    { id: 2, reviewedAt: 20 },
    { id: 3, reviewedAt: null },
  ];
  assert.equal(isLatestFinishedReview(reviews, 2), true);
  assert.equal(isLatestFinishedReview(reviews, 1), false);
});

function storedSession(
  id: string,
  planned: boolean,
  finishedVerseIds: readonly number[] = [],
): StoredReviewSession {
  return { id, endedAt: null, planned, finishedVerseIds };
}

test('a set review does not take an open Daily Review', () => {
  const choice = chooseReviewSession({
    request: 'set',
    openPlannedSession: storedSession('daily', true),
    openUnplannedSession: null,
  });
  assert.deepEqual(choice, { kind: 'start' });
});

test('all verses does not take an open Daily Review', () => {
  const choice = chooseReviewSession({
    request: 'all',
    openPlannedSession: storedSession('daily', true),
    openUnplannedSession: null,
  });
  assert.deepEqual(choice, { kind: 'start' });
});

test('continue starts fresh while Daily Review and a set review are both open', () => {
  const choice = chooseReviewSession({
    request: 'continue',
    openPlannedSession: storedSession('daily', true, [1]),
    openUnplannedSession: storedSession('set', false, [2]),
  });
  assert.deepEqual(choice, { kind: 'start' });
});

test('a card review does not take an open Daily Review', () => {
  const choice = chooseReviewSession({
    request: 'card',
    openPlannedSession: storedSession('daily', true),
    openUnplannedSession: null,
  });
  assert.deepEqual(choice, { kind: 'start' });
});

test('a set review keeps its own open session while a Daily Review is open', () => {
  const choice = chooseReviewSession({
    request: 'set',
    openPlannedSession: storedSession('daily', true, [1]),
    openUnplannedSession: storedSession('set', false, [2]),
  });
  assert.deepEqual(choice, {
    kind: 'resume',
    sessionId: 'set',
    finishedVerseIds: [2],
    planned: false,
  });
});

test('an unfinished set review does not block a new Daily Review plan', () => {
  const choice = chooseReviewSession({
    request: 'due',
    openPlannedSession: null,
    openUnplannedSession: storedSession('set', false, [1]),
  });
  assert.deepEqual(choice, { kind: 'start' });
});

test('Daily Review resumes the open plan after a set review', () => {
  const choice = chooseReviewSession({
    request: 'due',
    openPlannedSession: storedSession('daily', true, [1, 2]),
    openUnplannedSession: storedSession('set', false, [1, 2]),
  });
  assert.deepEqual(choice, {
    kind: 'resume',
    sessionId: 'daily',
    finishedVerseIds: [1, 2],
    planned: true,
  });
});

test('Daily Review still resumes when its plan is the only open session', () => {
  const choice = chooseReviewSession({
    request: 'due',
    openPlannedSession: storedSession('daily', true),
    openUnplannedSession: null,
  });
  assert.deepEqual(choice, {
    kind: 'resume',
    sessionId: 'daily',
    finishedVerseIds: [],
    planned: true,
  });
});

test('a set review still resumes when it is the only open session', () => {
  const choice = chooseReviewSession({
    request: 'set',
    openPlannedSession: null,
    openUnplannedSession: storedSession('set', false, [1]),
  });
  assert.deepEqual(choice, {
    kind: 'resume',
    sessionId: 'set',
    finishedVerseIds: [1],
    planned: false,
  });
});

test('hide offset counts earlier attempts of the same verse only', () => {
  const sitting = [{ id: 1 }, { id: 2 }, { id: 1 }, { id: 3 }, { id: 1 }];
  assert.equal(hideOffset(sitting, 0), 0);
  assert.equal(hideOffset(sitting, 1), 0);
  assert.equal(hideOffset(sitting, 2), 1);
  assert.equal(hideOffset(sitting, 3), 0);
  assert.equal(hideOffset(sitting, 4), 2);
});

test('a ReviewSession with an end time is not resumed', () => {
  const next = openReviewSession({
    latestSession: {
      id: 'review-session-1',
      endedAt: new Date('2026-11-16T16:00:00-08:00'),
      finishedVerseIds: [1, 2],
    },
  });
  assert.equal(next.resumed, false);
  assert.deepEqual(next.finishedVerseIds, []);
});
