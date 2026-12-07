import assert from 'node:assert/strict';
import test from 'node:test';
import {
  generateReviewSession,
  selectCardReviewSession,
  selectDueReviewSession,
  type CardVerse,
  type DueVerse,
  type StoredVerse,
} from './dueVerses.ts';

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

function card(
  overrides: Partial<CardVerse> & Pick<CardVerse, 'id' | 'reference' | 'listIndex'>,
): CardVerse {
  return {
    translation: 'ESV',
    nextReviewAt: null,
    ...overrides,
  };
}

function dueReviewSession(
  verses: readonly DueVerse[],
  options: {
    readonly reviewLimit?: number;
    readonly setId?: string;
    readonly finishedVerseIds?: readonly number[];
  } = {},
): readonly DueVerse[] {
  return selectDueReviewSession({
    verses,
    userId: ME,
    now: NOW,
    reviewLimit: 10,
    ...options,
  });
}

function references(verses: readonly { readonly reference: string }[]): string[] {
  return verses.map((item) => item.reference);
}

function labels(
  verses: readonly { readonly reference: string; readonly translation: string }[],
): string[] {
  return verses.map((item) => `${item.reference} ${item.translation}`);
}

function hopeCards(): CardVerse[] {
  return [
    card({
      id: 4,
      reference: 'John 1:4',
      listIndex: 3,
      nextReviewAt: new Date('2026-11-14T00:00:00-08:00'),
    }),
    card({ id: 1, reference: 'John 1:1', listIndex: 0, nextReviewAt: null }),
    card({
      id: 3,
      reference: 'John 1:3',
      listIndex: 2,
      nextReviewAt: new Date('2026-11-17T00:00:00-08:00'),
    }),
    card({
      id: 2,
      reference: 'John 1:2',
      listIndex: 1,
      nextReviewAt: new Date('2026-11-15T00:00:00-08:00'),
    }),
  ];
}

test('a saved verse with no due time is due', () => {
  const saved = verse({
    id: 1,
    reference: 'John 3:16',
    translation: 'ESV',
    nextReviewAt: null,
    reviewCount: 0,
    mastery: null,
  });
  assert.deepEqual(labels(dueReviewSession([saved])), ['John 3:16 ESV']);
});

test('a set review keeps a verse that is not due yet', () => {
  const later = verse({
    id: 1,
    reference: 'John 3:16',
    translation: 'ESV',
    nextReviewAt: new Date('2026-11-17T00:00:00-08:00'),
    setIds: ['john'],
  });
  assert.deepEqual(
    labels(
      selectDueReviewSession({
        verses: [later],
        userId: ME,
        now: NOW,
        reviewLimit: 10,
        setId: 'john',
        dueOnly: false,
      }),
    ),
    ['John 3:16 ESV'],
  );
});

test('all verses ignores the due time and the review limit', () => {
  const later = verse({
    id: 1,
    reference: 'John 1:1',
    nextReviewAt: new Date('2026-11-17T00:00:00-08:00'),
  });
  const sooner = verse({
    id: 2,
    reference: 'John 1:2',
    nextReviewAt: new Date('2026-11-18T00:00:00-08:00'),
  });
  assert.deepEqual(
    references(
      selectDueReviewSession({
        verses: [later, sooner],
        userId: ME,
        now: NOW,
        reviewLimit: null,
        dueOnly: false,
      }),
    ),
    ['John 1:1', 'John 1:2'],
  );
});

test('continue orders every verse by the next due time', () => {
  const later = verse({
    id: 3,
    reference: 'John 1:3',
    nextReviewAt: new Date('2026-11-18T00:00:00-08:00'),
    mastery: 0,
    reviewCount: 0,
  });
  const sooner = verse({
    id: 2,
    reference: 'John 1:2',
    nextReviewAt: new Date('2026-11-17T00:00:00-08:00'),
    mastery: 100,
    reviewCount: 1,
  });
  const sameTime = verse({
    id: 4,
    reference: 'John 1:4',
    nextReviewAt: new Date('2026-11-17T00:00:00-08:00'),
    mastery: 0,
    reviewCount: 0,
  });
  const unset = verse({
    id: 1,
    reference: 'John 1:1',
    nextReviewAt: null,
    mastery: 100,
    reviewCount: 1,
  });
  assert.deepEqual(
    references(
      selectDueReviewSession({
        verses: [later, sooner, sameTime, unset],
        userId: ME,
        now: NOW,
        reviewLimit: null,
        dueOnly: false,
        order: 'nextDue',
      }),
    ),
    ['John 1:1', 'John 1:2', 'John 1:4', 'John 1:3'],
  );
});

test('a verse due in the future is left out', () => {
  const later = verse({
    id: 1,
    reference: 'John 3:16',
    translation: 'ESV',
    nextReviewAt: new Date('2026-11-17T00:00:00-08:00'),
  });
  assert.deepEqual(dueReviewSession([later]), []);
});

test("another person's due verse is left out", () => {
  const mine = verse({ id: 1, reference: 'Psalm 23:1', nextReviewAt: null });
  const theirs = verse({
    id: 2,
    reference: 'John 3:16',
    translation: 'ESV',
    userId: 'someone-else',
    nextReviewAt: null,
  });
  assert.deepEqual(
    dueReviewSession([theirs, mine]).map((item) => item.id),
    [mine.id],
  );
});

test('unseen verses come before reviewed verses', () => {
  const reviewed = verse({
    id: 2,
    reference: 'John 1:2',
    reviewCount: 1,
    mastery: 40,
    nextReviewAt: new Date('2026-11-15T00:00:00-08:00'),
  });
  const unseen = verse({
    id: 1,
    reference: 'John 1:1',
    reviewCount: 0,
    mastery: null,
    nextReviewAt: null,
  });
  assert.deepEqual(references(dueReviewSession([reviewed, unseen])), ['John 1:1', 'John 1:2']);
});

test('an unseen verse comes before a reviewed verse with lower mastery', () => {
  const reviewed = verse({
    id: 2,
    reference: 'John 1:2',
    reviewCount: 1,
    mastery: 0,
    nextReviewAt: null,
  });
  const unseen = verse({
    id: 1,
    reference: 'John 1:1',
    reviewCount: 0,
    mastery: 90,
    nextReviewAt: null,
  });
  assert.deepEqual(references(dueReviewSession([reviewed, unseen])), ['John 1:1', 'John 1:2']);
});

test('lower mastery comes before higher mastery', () => {
  const higher = verse({
    id: 1,
    reference: 'John 1:1',
    reviewCount: 1,
    mastery: 90,
    nextReviewAt: new Date('2026-11-15T00:00:00-08:00'),
  });
  const lower = verse({
    id: 2,
    reference: 'John 1:2',
    reviewCount: 1,
    mastery: 40,
    nextReviewAt: new Date('2026-11-15T00:00:00-08:00'),
  });
  assert.deepEqual(references(dueReviewSession([higher, lower])), ['John 1:2', 'John 1:1']);
});

test('the same mastery is ordered by the earliest due time', () => {
  const later = verse({
    id: 1,
    reference: 'John 1:1',
    reviewCount: 1,
    mastery: 40,
    nextReviewAt: new Date('2026-11-15T00:00:00-08:00'),
  });
  const earlier = verse({
    id: 2,
    reference: 'John 1:2',
    reviewCount: 1,
    mastery: 40,
    nextReviewAt: new Date('2026-11-14T00:00:00-08:00'),
  });
  assert.deepEqual(references(dueReviewSession([later, earlier])), ['John 1:2', 'John 1:1']);
});

test('a missing due time comes before a timestamp at the same mastery', () => {
  const stamped = verse({
    id: 1,
    reference: 'John 1:1',
    reviewCount: 1,
    mastery: 40,
    nextReviewAt: new Date('2026-11-15T00:00:00-08:00'),
  });
  const missing = verse({
    id: 2,
    reference: 'John 1:2',
    reviewCount: 1,
    mastery: 40,
    nextReviewAt: null,
  });
  assert.deepEqual(references(dueReviewSession([stamped, missing])), ['John 1:2', 'John 1:1']);
});

test('one UserVerse in two sets appears once', () => {
  const hope = verse({
    id: 7,
    reference: 'John 3:16',
    translation: 'ESV',
    nextReviewAt: null,
    setNames: ['Hope'],
  });
  const faith = verse({
    id: 7,
    reference: 'John 3:16',
    translation: 'ESV',
    nextReviewAt: null,
    setNames: ['Faith'],
  });
  const reviewSession = dueReviewSession([hope, faith]);
  assert.equal(reviewSession.length, 1);
  assert.equal(reviewSession[0].id, 7);
  assert.equal(reviewSession[0].reference, 'John 3:16');
  assert.equal(reviewSession[0].translation, 'ESV');
});

test('ESV and KJV of one reference are two verses', () => {
  const esv = verse({ id: 1, reference: 'John 3:16', translation: 'ESV', nextReviewAt: null });
  const kjv = verse({ id: 2, reference: 'John 3:16', translation: 'KJV', nextReviewAt: null });
  assert.deepEqual(labels(dueReviewSession([esv, kjv])).sort(), ['John 3:16 ESV', 'John 3:16 KJV']);
});

test('the review session stops at the review limit', () => {
  const third = verse({
    id: 3,
    reference: 'John 1:3',
    reviewCount: 1,
    mastery: 40,
    nextReviewAt: new Date('2026-11-15T00:00:00-08:00'),
  });
  const first = verse({
    id: 1,
    reference: 'John 1:1',
    reviewCount: 1,
    mastery: 40,
    nextReviewAt: new Date('2026-11-13T00:00:00-08:00'),
  });
  const second = verse({
    id: 2,
    reference: 'John 1:2',
    reviewCount: 1,
    mastery: 40,
    nextReviewAt: new Date('2026-11-14T00:00:00-08:00'),
  });
  assert.deepEqual(references(dueReviewSession([third, first, second], { reviewLimit: 2 })), [
    'John 1:1',
    'John 1:2',
  ]);
});

test('a finished verse stays out of this review session when grade 0 makes it due again', () => {
  const dueAgain = new Date('2026-11-16T15:00:00-08:00');
  const finished = verse({
    id: 1,
    reference: 'John 1:1',
    nextReviewAt: dueAgain,
    reviewCount: 1,
    mastery: 0,
  });
  const next = verse({
    id: 2,
    reference: 'John 1:2',
    nextReviewAt: new Date('2026-11-15T00:00:00-08:00'),
  });
  assert.deepEqual(
    references(dueReviewSession([finished, next], { finishedVerseIds: [finished.id] })),
    ['John 1:2'],
  );
  assert.deepEqual(references(dueReviewSession([finished])), ['John 1:1']);
});

test('two sets with the same name stay separate when reviewing one id', () => {
  const firstHope = verse({
    id: 1,
    reference: 'John 1:1',
    translation: 'ESV',
    nextReviewAt: null,
    setNames: ['Hope'],
    setIds: ['hope-1'],
  });
  const secondHope = verse({
    id: 2,
    reference: 'John 1:2',
    translation: 'ESV',
    nextReviewAt: null,
    setNames: ['Hope'],
    setIds: ['hope-2'],
  });
  assert.deepEqual(labels(dueReviewSession([firstHope, secondHope], { setId: 'hope-1' })), [
    'John 1:1 ESV',
  ]);
});

test("a set review includes only that set's due verses", () => {
  const hopeDue = verse({
    id: 1,
    reference: 'John 3:16',
    translation: 'ESV',
    nextReviewAt: null,
    setNames: ['Hope'],
    setIds: ['hope'],
  });
  const hopeLater = verse({
    id: 2,
    reference: 'Romans 8:28',
    translation: 'ESV',
    nextReviewAt: new Date('2026-11-17T00:00:00-08:00'),
    setNames: ['Hope'],
    setIds: ['hope'],
  });
  const faithDue = verse({
    id: 3,
    reference: 'Psalm 23:1',
    translation: 'ESV',
    nextReviewAt: null,
    setNames: ['Faith'],
    setIds: ['faith'],
  });
  assert.deepEqual(labels(dueReviewSession([faithDue, hopeLater, hopeDue], { setId: 'hope' })), [
    'John 3:16 ESV',
  ]);
});

test('a set review session stops at the review limit', () => {
  const second = verse({
    id: 2,
    reference: 'John 1:2',
    setNames: ['Hope'],
    setIds: ['hope'],
    reviewCount: 1,
    mastery: 40,
    nextReviewAt: new Date('2026-11-15T00:00:00-08:00'),
  });
  const first = verse({
    id: 1,
    reference: 'John 1:1',
    setNames: ['Hope'],
    setIds: ['hope'],
    reviewCount: 1,
    mastery: 40,
    nextReviewAt: new Date('2026-11-14T00:00:00-08:00'),
  });
  assert.deepEqual(
    references(dueReviewSession([second, first], { reviewLimit: 1, setId: 'hope' })),
    ['John 1:1'],
  );
});

test('the keyboard path starts at the chosen verse and continues down the set', () => {
  assert.deepEqual(
    references(selectCardReviewSession({ verses: hopeCards(), startId: 2, reviewLimit: 10 })),
    ['John 1:2', 'John 1:3', 'John 1:4'],
  );
});

test('a card review session stops at the review limit', () => {
  assert.deepEqual(
    references(selectCardReviewSession({ verses: hopeCards(), startId: 2, reviewLimit: 2 })),
    ['John 1:2', 'John 1:3'],
  );
});

function stored(
  overrides: Partial<StoredVerse> & Pick<StoredVerse, 'id' | 'reference'>,
): StoredVerse {
  return {
    userId: ME,
    translation: 'ESV',
    nextReviewAt: null,
    setNames: [],
    highestScore: null,
    mostRecentScore: null,
    lastReviewedAt: null,
    ...overrides,
  };
}

function plan(verses: readonly StoredVerse[], reviewLimit: number) {
  return generateReviewSession({ verses, userId: ME, now: NOW, reviewLimit });
}

test('enough due verses fill the session with two passes', () => {
  const verses = [1, 2, 3, 4, 5, 6].map((id) =>
    stored({
      id,
      reference: `John 1:${id}`,
      highestScore: 40,
      lastReviewedAt: new Date('2026-11-01T00:00:00-08:00'),
      nextReviewAt: new Date(`2026-11-0${id}T00:00:00-08:00`),
    }),
  );
  const attempts = plan(verses, 10);
  assert.deepEqual(
    attempts.map((attempt) => attempt.userVerseId),
    [1, 2, 3, 4, 5, 1, 2, 3, 4, 5],
  );
  assert.deepEqual(
    attempts.map((attempt) => attempt.difficulty),
    [2, 2, 2, 2, 2, 3, 3, 3, 3, 3],
  );
});

test('an odd review limit reviews the last selected verse once', () => {
  const verses = [1, 2, 3].map((id) =>
    stored({
      id,
      reference: `John 1:${id}`,
      lastReviewedAt: new Date('2026-11-01T00:00:00-08:00'),
      nextReviewAt: new Date(`2026-11-0${id}T00:00:00-08:00`),
    }),
  );
  assert.deepEqual(
    plan(verses, 3).map((attempt) => [attempt.userVerseId, attempt.difficulty]),
    [
      [1, 0],
      [2, 0],
      [1, 1],
    ],
  );
});

test('a future verse fills a session that does not have enough due verses', () => {
  const attempts = plan(
    [
      stored({ id: 1, reference: 'John 1:1' }),
      stored({
        id: 2,
        reference: 'John 1:2',
        nextReviewAt: new Date('2026-11-20T00:00:00-08:00'),
        lastReviewedAt: new Date('2026-11-10T00:00:00-08:00'),
        highestScore: 80,
      }),
      stored({
        id: 3,
        reference: 'John 1:3',
        nextReviewAt: new Date('2026-11-20T00:00:00-08:00'),
        lastReviewedAt: new Date('2026-11-01T00:00:00-08:00'),
        highestScore: 90,
      }),
    ],
    4,
  );
  assert.deepEqual(
    attempts.map((attempt) => attempt.userVerseId),
    [1, 3, 1, 3],
  );
});

test('the same familiarity is ordered by the lower recent score', () => {
  const attempts = plan(
    [
      stored({
        id: 2,
        reference: 'John 1:2',
        nextReviewAt: new Date('2026-11-20T00:00:00-08:00'),
        lastReviewedAt: new Date('2026-11-01T00:00:00-08:00'),
        highestScore: 40,
        mostRecentScore: 30,
      }),
      stored({
        id: 3,
        reference: 'John 1:3',
        nextReviewAt: new Date('2026-11-20T00:00:00-08:00'),
        lastReviewedAt: new Date('2026-11-01T00:00:00-08:00'),
        highestScore: 40,
        mostRecentScore: 10,
      }),
    ],
    4,
  );
  assert.deepEqual(
    attempts.map((attempt) => attempt.userVerseId),
    [3, 2, 3, 2],
  );
});

test('a short library repeats verses until the session has reviewLimit attempts', () => {
  const attempts = plan([stored({ id: 1, reference: 'John 1:1', highestScore: 80 })], 4);
  assert.deepEqual(
    attempts.map((attempt) => attempt.difficulty),
    [4, 5, 5, 5],
  );
});

test('a future verse stays out when due verses already fill the session', () => {
  const attempts = plan(
    [
      stored({ id: 1, reference: 'John 1:1' }),
      stored({
        id: 2,
        reference: 'John 1:2',
        nextReviewAt: new Date('2026-11-20T00:00:00-08:00'),
      }),
    ],
    2,
  );
  assert.deepEqual(
    attempts.map((attempt) => attempt.userVerseId),
    [1, 1],
  );
});

test('no stored verses generate no review session', () => {
  assert.deepEqual(plan([], 10), []);
});
