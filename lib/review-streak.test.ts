import assert from 'node:assert/strict';
import test from 'node:test';
import { activeStreak, reviewStreakQuery, type CompletedReview } from './review-streak.ts';

const NOON_PACIFIC = new Date('2026-11-16T20:00:00.000Z');

function finished(daily: boolean, instant: string): CompletedReview {
  return { daily, endedAt: new Date(instant) };
}

test('an unusable time zone is rejected', () => {
  assert.throws(() => reviewStreakQuery('Not/AZone', new Date()), {
    name: 'Error',
    message: 'Invalid time zone',
  });
  assert.throws(() => reviewStreakQuery('', new Date()), {
    name: 'Error',
    message: 'Invalid time zone',
  });
});

test('the last seven local days end today, oldest first', () => {
  const query = reviewStreakQuery('America/Los_Angeles', NOON_PACIFIC);
  const { days } = query.build([]);

  assert.equal(days.length, 7);
  assert.deepEqual(
    days.map((day) => day.date),
    [
      '2026-11-10',
      '2026-11-11',
      '2026-11-12',
      '2026-11-13',
      '2026-11-14',
      '2026-11-15',
      '2026-11-16',
    ],
  );
  assert.deepEqual(
    days.map((day) => day.weekday),
    ['Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun', 'Mon'],
  );
  assert.equal(days[0].label, 'Nov 10, 2026');
  assert.equal(days[6].label, 'Nov 16, 2026');
  assert.equal(
    days.every((day) => day.completed),
    false,
  );
  assert.equal(query.start.getTime(), 0);
  assert.equal(query.end.toISOString(), '2026-11-18T00:00:00.000Z');
});

test('a finished daily review marks that local day', () => {
  const query = reviewStreakQuery('America/Los_Angeles', NOON_PACIFIC);
  const { days } = query.build([
    finished(true, '2026-11-16T18:00:00.000Z'),
    finished(true, '2026-11-14T20:00:00.000Z'),
    finished(true, '2026-11-14T23:00:00.000Z'),
  ]);

  assert.equal(days.find((day) => day.date === '2026-11-16')?.completed, true);
  assert.equal(days.find((day) => day.date === '2026-11-14')?.completed, true);
  assert.equal(days.find((day) => day.date === '2026-11-15')?.completed, false);
});

test('a finished review that is not the daily review does not mark the day', () => {
  const query = reviewStreakQuery('America/Los_Angeles', NOON_PACIFIC);
  const { days } = query.build([finished(false, '2026-11-16T18:00:00.000Z')]);

  assert.equal(
    days.every((day) => !day.completed),
    true,
  );
});

test('a daily review just before local midnight counts on the previous local day', () => {
  const query = reviewStreakQuery('America/Los_Angeles', new Date('2026-11-17T20:00:00.000Z'));
  const { days } = query.build([finished(true, '2026-11-17T07:30:00.000Z')]);

  assert.equal(days[0].date, '2026-11-11');
  assert.equal(days[6].date, '2026-11-17');
  assert.equal(days.find((day) => day.date === '2026-11-16')?.completed, true);
  assert.equal(days.find((day) => day.date === '2026-11-17')?.completed, false);
});

test('a daily review just after local midnight counts on the new local day', () => {
  const query = reviewStreakQuery('America/Los_Angeles', new Date('2026-11-17T20:00:00.000Z'));
  const { days } = query.build([
    finished(true, '2026-11-17T08:30:00.000Z'),
    finished(false, '2026-11-17T08:30:00.000Z'),
  ]);

  assert.equal(days.find((day) => day.date === '2026-11-17')?.completed, true);
  assert.equal(days.find((day) => day.date === '2026-11-16')?.completed, false);
});

test('a daily review outside the seven days is left out', () => {
  const query = reviewStreakQuery('America/Los_Angeles', new Date('2026-11-17T20:00:00.000Z'));
  const { days } = query.build([finished(true, '2026-11-11T07:30:00.000Z')]);

  assert.equal(days[0].date, '2026-11-11');
  assert.equal(
    days.every((day) => !day.completed),
    true,
  );
});

test('the same instant lands on different local days either side of the date line', () => {
  const instant = finished(true, '2026-03-01T23:30:00.000Z');
  const now = new Date('2026-03-02T12:00:00.000Z');

  const kiritimati = reviewStreakQuery('Pacific/Kiritimati', now).build([instant]);
  assert.equal(kiritimati.days.find((day) => day.date === '2026-03-02')?.completed, true);
  assert.equal(kiritimati.days.find((day) => day.date === '2026-03-01')?.completed, false);

  const honolulu = reviewStreakQuery('Pacific/Honolulu', now).build([instant]);
  assert.equal(honolulu.days.find((day) => day.date === '2026-03-01')?.completed, true);
  assert.equal(honolulu.days.find((day) => day.date === '2026-03-02')?.completed, false);
});

function run(first: string, length: number): string[] {
  return Array.from({ length }, (_, offset) => {
    const date = new Date(`${first}T00:00:00.000Z`);
    date.setUTCDate(date.getUTCDate() + offset);
    return date.toISOString().slice(0, 10);
  });
}

test('an unfinished today keeps the run that ended yesterday', () => {
  assert.equal(activeStreak(run('2026-11-01', 3), '2026-11-04').count, 3);
  assert.equal(activeStreak(run('2026-11-01', 4), '2026-11-04').count, 4);
});

test('a missed day with no freeze ends the run', () => {
  const streak = activeStreak([...run('2026-11-01', 3), '2026-11-05'], '2026-11-05');
  assert.equal(streak.count, 1);
  assert.equal(streak.longest, 3);
  assert.equal(activeStreak(run('2026-11-01', 3), '2026-11-06').count, 0);
  assert.equal(activeStreak([], '2026-11-06').count, 0);
});

test('seven days earn a freeze, and a missed day spends it without adding a day', () => {
  assert.equal(activeStreak(run('2026-11-01', 6), '2026-11-06').freezes, 0);
  assert.equal(activeStreak(run('2026-11-01', 7), '2026-11-07').freezes, 1);
  const streak = activeStreak([...run('2026-11-01', 7), '2026-11-09'], '2026-11-09');
  assert.equal(streak.count, 8);
  assert.equal(streak.freezes, 0);
  assert.deepEqual([...streak.frozen], ['2026-11-08']);
});

test('no more than two freezes are held, and a third missed day ends the run', () => {
  const days = run('2026-11-01', 28);
  assert.equal(activeStreak(days, '2026-11-28').freezes, 2);
  assert.equal(activeStreak(days, '2026-12-01').count, 28);
  assert.equal(activeStreak(days, '2026-12-02').count, 0);
});

test('the seven days say which were frozen and that today is still open', () => {
  const sessions = run('2026-11-07', 7).map((date) => finished(true, `${date}T20:00:00.000Z`));
  const { days, count } = reviewStreakQuery(
    'America/Los_Angeles',
    new Date('2026-11-15T20:00:00.000Z'),
  ).build(sessions);
  assert.equal(count, 7);
  assert.deepEqual(
    days.map((day) => day.state),
    ['done', 'done', 'done', 'done', 'done', 'frozen', 'today'],
  );
});
