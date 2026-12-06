import assert from 'node:assert/strict';
import test from 'node:test';
import { publicProfile } from './profile.ts';

test('a stored username keeps its spaces', () => {
  const profile = publicProfile({
    name: '  Ada  ',
    created_at: new Date('2026-12-15T12:00:00.000Z'),
    timezone: 'UTC',
  });
  assert.equal(profile.username, '  Ada  ');
});

test('an empty username stays empty', () => {
  const profile = publicProfile({
    name: '',
    created_at: new Date('2026-12-15T12:00:00.000Z'),
    timezone: 'UTC',
  });
  assert.equal(profile.username, '');
});

test('member since is the UTC month and year', () => {
  const profile = publicProfile({
    name: 'Ada',
    created_at: new Date('2026-12-15T12:00:00.000Z'),
    timezone: 'UTC',
  });
  assert.equal(profile.memberSince, 'December 2026');
});

test('member since uses the account timezone at a month boundary', () => {
  const created_at = new Date('2026-01-01T00:30:00.000Z');
  assert.equal(
    publicProfile({ name: 'Ada', created_at, timezone: 'America/Los_Angeles' }).memberSince,
    'December 2025',
  );
  assert.equal(
    publicProfile({ name: 'Ada', created_at, timezone: 'UTC' }).memberSince,
    'January 2026',
  );
});

test('a missing or unrecognized timezone uses UTC', () => {
  const created_at = new Date('2026-01-01T00:30:00.000Z');
  assert.equal(
    publicProfile({ name: 'Ada', created_at, timezone: null }).memberSince,
    'January 2026',
  );
  assert.equal(
    publicProfile({ name: 'Ada', created_at, timezone: 'Not/AZone' }).memberSince,
    'January 2026',
  );
});
