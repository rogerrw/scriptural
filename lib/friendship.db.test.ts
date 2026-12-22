import assert from 'node:assert/strict';
import test, { after, before, beforeEach } from 'node:test';
import { PrismaClient } from '@prisma/client';
import {
  answerFriendRequest,
  cancelFriendRequest,
  loadFriendLists,
  loadReceivedRequests,
  loadRelation,
  searchMembers,
  sendFriendRequest,
} from './friendship.ts';
import { loadMemberProfile } from './publicProfile.ts';

const url = process.env.TEST_POSTGRES_URL;
const skip = !url && 'TEST_POSTGRES_URL not set';

let db: PrismaClient;
let ada: string;
let ben: string;

async function user(name: string, verified = true) {
  const created = await db.user.create({
    data: {
      name,
      email: `${name.toLowerCase().replaceAll(/\W/g, '-')}@private.test`,
      password: 'secret-hash',
      timezone: 'America/Los_Angeles',
      emailVerified: verified ? new Date() : null,
    },
  });
  return created.id;
}

before(() => {
  if (!url) return;
  assert.ok(
    new URL(url).pathname.endsWith('_test'),
    `refusing to wipe a non-test database: ${url}`,
  );
  db = new PrismaClient({ datasourceUrl: url });
});

beforeEach(async () => {
  if (!url) return;
  await db.$executeRawUnsafe('TRUNCATE users RESTART IDENTITY CASCADE');
  ada = await user('Ada');
  ben = await user('Ben');
});

after(async () => {
  await db?.$disconnect();
});

async function relations() {
  return [await loadRelation(db, ada, ben), await loadRelation(db, ben, ada)];
}

test('a request is sent, received, and accepted', { skip }, async () => {
  assert.deepEqual(await sendFriendRequest(db, ada, ben), { relation: 'sent' });
  assert.deepEqual(await relations(), ['sent', 'received']);
  assert.deepEqual(
    (await loadReceivedRequests(db, ben)).map((member) => member.name),
    ['Ada'],
  );
  assert.deepEqual(await answerFriendRequest(db, ben, ada, 'ACCEPTED'), { relation: 'friends' });
  assert.deepEqual(await relations(), ['friends', 'friends']);
  assert.deepEqual(await loadReceivedRequests(db, ben), []);
  assert.deepEqual(
    (await loadFriendLists(db, ada)).friends.map((member) => member.name),
    ['Ben'],
  );
});

test('only the recipient can answer', { skip }, async () => {
  const eve = await user('Eve');
  await sendFriendRequest(db, ada, ben);
  for (const [viewer, other] of [
    [ada, ben],
    [eve, ada],
    [eve, ben],
  ]) {
    for (const answer of ['ACCEPTED', 'IGNORED'] as const) {
      assert.ok((await answerFriendRequest(db, viewer, other, answer)).error);
    }
  }
  assert.deepEqual(await relations(), ['sent', 'received']);
});

test('only the sender can cancel', { skip }, async () => {
  await sendFriendRequest(db, ada, ben);
  await cancelFriendRequest(db, ben, ada);
  assert.deepEqual(await relations(), ['sent', 'received']);
  assert.deepEqual(await cancelFriendRequest(db, ada, ben), { relation: 'none' });
  assert.deepEqual(await relations(), ['none', 'none']);
  assert.ok((await answerFriendRequest(db, ben, ada, 'ACCEPTED')).error);
  assert.equal(await db.friendship.count(), 0);
});

test('canceling does not undo a friendship', { skip }, async () => {
  await sendFriendRequest(db, ada, ben);
  await answerFriendRequest(db, ben, ada, 'ACCEPTED');
  assert.ok((await cancelFriendRequest(db, ada, ben)).error);
  assert.deepEqual(await relations(), ['friends', 'friends']);
});

test('an ignore is hidden from the sender and survives cancel and resend', { skip }, async () => {
  await sendFriendRequest(db, ada, ben);
  assert.deepEqual(await answerFriendRequest(db, ben, ada, 'IGNORED'), { relation: 'none' });
  assert.deepEqual(await relations(), ['sent', 'none']);
  assert.equal((await loadFriendLists(db, ada)).sent.length, 1);

  assert.deepEqual(await cancelFriendRequest(db, ada, ben), { relation: 'none' });
  assert.equal((await loadFriendLists(db, ada)).sent.length, 0);
  assert.deepEqual(await sendFriendRequest(db, ada, ben), { relation: 'sent' });
  assert.deepEqual(await relations(), ['sent', 'none']);
  assert.deepEqual(await loadReceivedRequests(db, ben), []);
});

test('adding someone whose request you ignored makes you friends', { skip }, async () => {
  await sendFriendRequest(db, ada, ben);
  await answerFriendRequest(db, ben, ada, 'IGNORED');
  assert.deepEqual(await sendFriendRequest(db, ben, ada), { relation: 'friends' });
});

test('adding someone who withdrew an ignored request asks them', { skip }, async () => {
  await sendFriendRequest(db, ada, ben);
  await answerFriendRequest(db, ben, ada, 'IGNORED');
  await cancelFriendRequest(db, ada, ben);
  assert.deepEqual(await sendFriendRequest(db, ben, ada), { relation: 'sent' });
  assert.deepEqual(await relations(), ['received', 'sent']);
});

test('requests sent at the same time make one friendship', { skip }, async () => {
  for (let round = 0; round < 10; round += 1) {
    await db.friendship.deleteMany();
    const results = await Promise.all([
      sendFriendRequest(db, ada, ben),
      sendFriendRequest(db, ben, ada),
    ]);
    assert.deepEqual(
      results.map((result) => result.error),
      [undefined, undefined],
    );
    assert.equal(await db.friendship.count(), 1);
    assert.deepEqual(await relations(), ['friends', 'friends']);
  }
});

test('yourself, a missing person, and an unverified person cannot be added', { skip }, async () => {
  const unverified = await user('Unverified', false);
  for (const other of [ada, 'missing', unverified]) {
    assert.ok((await sendFriendRequest(db, ada, other)).error);
  }
  assert.equal(await db.friendship.count(), 0);
});

test('search matches usernames only', { skip }, async () => {
  await user('Benedict');
  await user('Reuben');
  await user('Benny Unverified', false);
  await user('100% Ben_jamin');
  const names = async (query: string) =>
    (await searchMembers(db, ada, query)).map((member) => member.name);
  assert.deepEqual(await names('ben'), ['Ben', 'Benedict', '100% Ben_jamin', 'Reuben']);
  assert.deepEqual(await names('%%'), []);
  assert.deepEqual(await names('0%'), ['100% Ben_jamin']);
  assert.deepEqual(await names('b'), []);
  assert.deepEqual(await names('private.test'), []);
  assert.deepEqual(await names('Ada'), []);
});

test('a public profile holds only the allowed fields', { skip }, async () => {
  await sendFriendRequest(db, ada, ben);
  await answerFriendRequest(db, ben, ada, 'ACCEPTED');
  const profile = await loadMemberProfile(db, ben, new Date());
  assert.ok(profile);
  assert.deepEqual(Object.keys(profile).sort(), [
    'experience',
    'frame',
    'friendCount',
    'id',
    'image',
    'memberSince',
    'stats',
    'title',
    'username',
    'year',
  ]);
  assert.equal(profile.title, null);
  assert.equal(profile.frame, 'none');
  assert.equal(profile.friendCount, 1);
  assert.doesNotMatch(JSON.stringify(profile), /private\.test|secret-hash|Los_Angeles/);
  assert.equal(await loadMemberProfile(db, 'missing', new Date()), null);
  assert.equal(await loadMemberProfile(db, await user('Hidden', false), new Date()), null);
});

test('deleting a user deletes their friendships', { skip }, async () => {
  await sendFriendRequest(db, ada, ben);
  await db.user.delete({ where: { id: ada } });
  assert.equal(await db.friendship.count(), 0);
});
