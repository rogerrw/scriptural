import assert from 'node:assert/strict';
import test from 'node:test';
import {
  memberImageUrl,
  profileImagePath,
  profileImageUrl,
  profileInitial,
  publicProfile,
} from './profile.ts';

test('the profile mark uses the first letter of the username', () => {
  assert.equal(profileInitial('Ada'), 'A');
  assert.equal(profileInitial('  ada  '), 'A');
  assert.equal(profileInitial(''), '?');
  assert.equal(profileInitial('   '), '?');
  assert.equal(profileInitial(null), '?');
});

test('a missing image has no url', () => {
  assert.equal(profileImageUrl(null), null);
  assert.equal(profileImageUrl(undefined), null);
  assert.equal(profileImageUrl(''), null);
  assert.equal(profileImageUrl('   '), null);
});

test('an http or https image url is kept', () => {
  assert.equal(profileImageUrl('https://cdn.example.com/a.png'), 'https://cdn.example.com/a.png');
  assert.equal(profileImageUrl(' http://cdn.example.com/a.png '), 'http://cdn.example.com/a.png');
});

test('a non-http image value is rejected', () => {
  assert.equal(profileImageUrl('not a url'), null);
  assert.equal(profileImageUrl('/a.png'), null);
  assert.equal(profileImageUrl('javascript:alert(1)'), null);
  assert.equal(profileImageUrl('data:image/png;base64,abc'), null);
  assert.equal(profileImageUrl('/api/profile-image'), null);
  assert.equal(profileImageUrl('/api/profile-image?v=1&next=/'), null);
});

test('a saved profile image path is kept', () => {
  assert.equal(profileImagePath(12), '/api/profile-image?v=12');
  assert.equal(profileImageUrl(profileImagePath(12)), '/api/profile-image?v=12');
});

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

test("another person's upload names its owner", () => {
  const url = memberImageUrl('abc123', profileImagePath(12));
  assert.equal(url, '/api/profile-image/abc123?v=12');
  assert.equal(profileImageUrl(url), url);
  assert.equal(memberImageUrl('abc123', 'https://example.com/a.png'), 'https://example.com/a.png');
  assert.equal(memberImageUrl('abc123', null), null);
  assert.equal(profileImageUrl('/api/profile-image/a/b?v=1'), null);
});
