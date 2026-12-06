import assert from 'node:assert/strict';
import test from 'node:test';
import { isTimeZone, timeZoneLabel, timeZoneOptions } from './reviewSettings.ts';

test('timezone options are one representative city per offset', () => {
  const zones = timeZoneOptions(null);
  assert.equal(zones.length, 34);
  assert.ok(zones.includes('UTC'));
  assert.ok(zones.includes('America/Los_Angeles'));
  assert.ok(zones.every(isTimeZone));
});

test('a stored representative timezone stays in the list once', () => {
  const zones = timeZoneOptions('America/Los_Angeles');
  assert.equal(zones.filter((zone) => zone === 'America/Los_Angeles').length, 1);
  assert.equal(zones.length, 34);
});

test('a stored timezone outside the representative list is offered', () => {
  const zones = timeZoneOptions('America/Phoenix');
  assert.equal(zones[0], 'America/Phoenix');
  assert.equal(zones.length, 35);
});

test('an unrecognized timezone is left off the list', () => {
  assert.equal(timeZoneOptions('Not/AZone').includes('Not/AZone'), false);
});

test('a timezone label names the city and its offset', () => {
  assert.equal(timeZoneLabel('UTC', new Date('2026-01-15T12:00:00Z')), 'UTC (GMT+0)');
  assert.equal(
    timeZoneLabel('America/Los_Angeles', new Date('2026-01-15T12:00:00Z')),
    'Los Angeles (GMT-8)',
  );
});
