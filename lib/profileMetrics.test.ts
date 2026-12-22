import assert from 'node:assert/strict';
import test from 'node:test';
import {
  addedLabel,
  buildWeeklySeries,
  lifetimeAccuracy,
  lifetimeWpm,
  reviewedLabel,
  topReviewed,
  type MetricReview,
  type ReviewedVerse,
  type WeekPoint,
} from './profileMetrics.ts';
import { reviewYearQuery } from './review-year.ts';

const NOW = new Date('2026-06-17T12:00:00.000Z'); // a Wednesday

function review(instant: string | null, cpm: number | null, grade: number | null): MetricReview {
  return { reviewedAt: instant === null ? null : new Date(instant), cpm, grade };
}

function filled(points: readonly WeekPoint[]) {
  return points.filter((point) => point.value !== null);
}

test('the series has the same weeks as the year heatmap', () => {
  for (const zone of ['UTC', 'America/Los_Angeles', 'Pacific/Kiritimati']) {
    const now = new Date('2026-06-15T05:00:00.000Z'); // Monday in UTC, Sunday in Los Angeles
    const { speed, accuracy } = buildWeeklySeries([], zone, now);
    const mondays = reviewYearQuery(zone, now)
      .build([])
      .weeks.map((week) => week[0].date);
    assert.equal(speed.length, 53);
    assert.deepEqual(
      speed.map((point) => point.week),
      mondays,
    );
    assert.deepEqual(
      accuracy.map((point) => point.week),
      mondays,
    );
  }
});

test('no reviews leaves every week a gap', () => {
  const { speed, accuracy } = buildWeeklySeries([], 'UTC', NOW);
  assert.ok([...speed, ...accuracy].every((point) => point.value === null));
});

test('a week is the mean of its reviews and a skipped week is null, not 0', () => {
  const { speed, accuracy } = buildWeeklySeries(
    [
      review('2026-06-01T12:00:00.000Z', 200, 100),
      review('2026-06-07T12:00:00.000Z', 300, 85),
      review('2026-06-15T12:00:00.000Z', 150, 70),
    ],
    'UTC',
    NOW,
  );
  assert.deepEqual(speed.slice(-4), [
    { week: '2026-05-25', value: null },
    { week: '2026-06-01', value: 50 },
    { week: '2026-06-08', value: null },
    { week: '2026-06-15', value: 30 },
  ]);
  assert.deepEqual(
    accuracy.slice(-4).map((point) => point.value),
    [null, 92.5, null, 70],
  );
});

test('a real score of 0 is a point', () => {
  const { speed, accuracy } = buildWeeklySeries(
    [review('2026-06-15T12:00:00.000Z', 0, 0)],
    'UTC',
    NOW,
  );
  assert.equal(speed[52].value, 0);
  assert.equal(accuracy[52].value, 0);
});

test('first-character, ungraded, and unfinished rows are not counted', () => {
  const { speed, accuracy } = buildWeeklySeries(
    [
      review('2026-06-15T12:00:00.000Z', null, 100),
      review('2026-06-15T12:00:00.000Z', 900, null),
      review(null, 900, 100),
      review('2026-06-15T12:00:00.000Z', 250, 60),
    ],
    'UTC',
    NOW,
  );
  assert.deepEqual(filled(speed), [{ week: '2026-06-15', value: 50 }]);
  assert.deepEqual(filled(accuracy), [{ week: '2026-06-15', value: 60 }]);
});

test('the account timezone decides which week a review is in', () => {
  const rows = [review('2026-06-15T05:00:00.000Z', 250, 90)];
  assert.deepEqual(filled(buildWeeklySeries(rows, 'UTC', NOW).speed), [
    { week: '2026-06-15', value: 50 },
  ]);
  assert.deepEqual(filled(buildWeeklySeries(rows, 'America/Los_Angeles', NOW).speed), [
    { week: '2026-06-08', value: 50 },
  ]);
});

test('reviews outside the 53 weeks are dropped', () => {
  const { speed } = buildWeeklySeries(
    [
      review('2025-06-15T23:59:59.000Z', 100, 90),
      review('2025-06-16T00:00:00.000Z', 200, 90),
      review('2026-06-21T23:59:59.000Z', 300, 90),
      review('2026-06-22T00:00:00.000Z', 400, 90),
    ],
    'UTC',
    NOW,
  );
  assert.deepEqual(filled(speed), [
    { week: '2025-06-16', value: 40 },
    { week: '2026-06-15', value: 60 },
  ]);
});

test('lifetime numbers round once, after the average', () => {
  assert.equal(lifetimeWpm(212.4), 42);
  assert.equal(lifetimeWpm(212.5), 43);
  assert.equal(lifetimeWpm(null), 0);
  assert.equal(lifetimeAccuracy(91.5), 92);
  assert.equal(lifetimeAccuracy(91.49), 91);
  assert.equal(lifetimeAccuracy(null), 0);
});

function verse(id: number, finishedReviews: number, lastReviewed: string | null): ReviewedVerse {
  return {
    id,
    finishedReviews,
    lastReviewedAt: lastReviewed === null ? null : new Date(lastReviewed),
  };
}

test('most reviewed sorts by count, then last review with null last, then id', () => {
  const verses = [
    verse(1, 2, null),
    verse(2, 2, '2026-06-01T00:00:00.000Z'),
    verse(3, 2, null),
    verse(4, 2, '2026-06-02T00:00:00.000Z'),
    verse(5, 2, '2026-06-02T00:00:00.000Z'),
    verse(6, 9, null),
  ];
  assert.deepEqual(
    topReviewed(verses).map((row) => row.id),
    [6, 5, 4, 2, 3],
  );
});

test('most reviewed leaves out a verse with no finished review', () => {
  assert.deepEqual(
    topReviewed([verse(1, 0, '2026-06-01T00:00:00.000Z'), verse(2, 1, null)]).map((row) => row.id),
    [2],
  );
  assert.deepEqual(topReviewed([]), []);
});

test('row labels', () => {
  assert.equal(reviewedLabel(1), 'Reviewed 1 time');
  assert.equal(reviewedLabel(12), 'Reviewed 12 times');
  const created = new Date('2026-12-22T05:00:00.000Z');
  assert.equal(addedLabel(created, 'America/Los_Angeles'), 'Added December 21, 2026');
  assert.equal(addedLabel(created, 'UTC'), 'Added December 22, 2026');
});
