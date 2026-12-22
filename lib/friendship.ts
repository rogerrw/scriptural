import type { Friendship, PrismaClient } from '@prisma/client';
import { memberImageUrl } from './profile.ts';

type FriendDb = Pick<PrismaClient, 'user' | 'friendship'>;

// What one person sees. An ignored request still reads as "sent" to its sender.
export type Relation = 'none' | 'sent' | 'received' | 'friends';

export type Member = { id: string; name: string; image: string | null };
export type MemberWithRelation = Member & { relation: Relation };
export type FriendLists = { received: Member[]; sent: Member[]; friends: Member[] };
export type FriendResult = { relation: Relation; error?: string };

const ATTEMPTS = 5;
const SEARCH_MIN = 2;
const SEARCH_LIMIT = 10;
const NO_LONGER_OPEN = 'This friend request is no longer open.';

const memberSelect = { id: true, name: true, image: true } as const;

function toMember(user: Member): Member {
  return { id: user.id, name: user.name, image: memberImageUrl(user.id, user.image) };
}

export function friendPairKey(a: string, b: string): string {
  return [a, b].sort().join(':');
}

export function relationFor(
  row: Pick<Friendship, 'requesterId' | 'status' | 'canceledAt'> | null,
  viewerId: string,
): Relation {
  if (!row) {
    return 'none';
  }
  if (row.status === 'ACCEPTED') {
    return 'friends';
  }
  if (row.requesterId === viewerId) {
    return row.canceledAt === null ? 'sent' : 'none';
  }
  return row.status === 'PENDING' ? 'received' : 'none';
}

export async function loadRelation(
  db: FriendDb,
  viewerId: string,
  otherId: string,
): Promise<Relation> {
  const row = await db.friendship.findUnique({
    where: { pairKey: friendPairKey(viewerId, otherId) },
  });
  return relationFor(row, viewerId);
}

function isUniqueViolation(error: unknown): boolean {
  return (error as { code?: unknown } | null)?.code === 'P2002';
}

export async function sendFriendRequest(
  db: FriendDb,
  viewerId: string,
  otherId: string,
): Promise<FriendResult> {
  if (viewerId === otherId) {
    return { relation: 'none', error: 'You cannot add yourself.' };
  }
  const other = await db.user.findFirst({
    where: { id: otherId, emailVerified: { not: null } },
    select: { id: true },
  });
  if (!other) {
    return { relation: 'none', error: 'This person could not be found.' };
  }

  const pairKey = friendPairKey(viewerId, otherId);
  // Each write repeats the state it was decided from. If that state moved, decide again.
  for (let attempt = 0; attempt < ATTEMPTS; attempt += 1) {
    const row = await db.friendship.findUnique({ where: { pairKey } });
    if (!row) {
      try {
        await db.friendship.create({
          data: { pairKey, requesterId: viewerId, recipientId: otherId },
        });
        return { relation: 'sent' };
      } catch (error) {
        if (isUniqueViolation(error)) {
          continue;
        }
        throw error;
      }
    }

    const relation = relationFor(row, viewerId);
    if (relation === 'friends' || relation === 'sent') {
      return { relation };
    }

    const unchanged = {
      id: row.id,
      requesterId: row.requesterId,
      status: row.status,
      canceledAt: row.canceledAt,
    };
    if (row.requesterId === viewerId) {
      // Sending again after withdrawing an ignored request. It stays ignored.
      const { count } = await db.friendship.updateMany({
        where: unchanged,
        data: { canceledAt: null, createdAt: new Date() },
      });
      if (count === 1) {
        return { relation: 'sent' };
      }
    } else if (row.canceledAt === null) {
      const { count } = await db.friendship.updateMany({
        where: unchanged,
        data: { status: 'ACCEPTED' },
      });
      if (count === 1) {
        return { relation: 'friends' };
      }
    } else {
      // The other person withdrew, so this is a new request in the other direction.
      const { count } = await db.friendship.updateMany({
        where: unchanged,
        data: {
          requesterId: viewerId,
          recipientId: otherId,
          status: 'PENDING',
          canceledAt: null,
          createdAt: new Date(),
        },
      });
      if (count === 1) {
        return { relation: 'sent' };
      }
    }
  }
  return {
    relation: await loadRelation(db, viewerId, otherId),
    error: 'The friend request could not be sent. Try again.',
  };
}

export async function cancelFriendRequest(
  db: FriendDb,
  viewerId: string,
  otherId: string,
): Promise<FriendResult> {
  const mine = { pairKey: friendPairKey(viewerId, otherId), requesterId: viewerId };
  const { count } = await db.friendship.deleteMany({ where: { ...mine, status: 'PENDING' } });
  if (count === 0) {
    // Keep the ignore, so a later request does not notify the recipient.
    await db.friendship.updateMany({
      where: { ...mine, status: 'IGNORED', canceledAt: null },
      data: { canceledAt: new Date() },
    });
  }
  const relation = await loadRelation(db, viewerId, otherId);
  return relation === 'friends'
    ? { relation, error: 'This friend request was already accepted.' }
    : { relation };
}

export async function answerFriendRequest(
  db: FriendDb,
  viewerId: string,
  otherId: string,
  answer: 'ACCEPTED' | 'IGNORED',
): Promise<FriendResult> {
  const { count } = await db.friendship.updateMany({
    where: {
      pairKey: friendPairKey(viewerId, otherId),
      requesterId: otherId,
      recipientId: viewerId,
      status: 'PENDING',
    },
    data: { status: answer },
  });
  if (count === 1) {
    return { relation: answer === 'ACCEPTED' ? 'friends' : 'none' };
  }
  const relation = await loadRelation(db, viewerId, otherId);
  return answer === 'ACCEPTED' && relation === 'friends'
    ? { relation }
    : { relation, error: NO_LONGER_OPEN };
}

export async function loadReceivedRequests(db: FriendDb, viewerId: string): Promise<Member[]> {
  const rows = await db.friendship.findMany({
    where: { recipientId: viewerId, status: 'PENDING' },
    orderBy: { createdAt: 'desc' },
    select: { requester: { select: memberSelect } },
  });
  return rows.map((row) => toMember(row.requester));
}

export async function loadFriendLists(db: FriendDb, viewerId: string): Promise<FriendLists> {
  const [received, sent, accepted] = await Promise.all([
    loadReceivedRequests(db, viewerId),
    db.friendship.findMany({
      where: { requesterId: viewerId, status: { not: 'ACCEPTED' }, canceledAt: null },
      // Not updatedAt, which moves when the recipient ignores the request.
      orderBy: { createdAt: 'desc' },
      select: { recipient: { select: memberSelect } },
    }),
    db.friendship.findMany({
      where: {
        status: 'ACCEPTED',
        OR: [{ requesterId: viewerId }, { recipientId: viewerId }],
      },
      select: {
        requester: { select: memberSelect },
        recipient: { select: memberSelect },
      },
    }),
  ]);
  return {
    received,
    sent: sent.map((row) => toMember(row.recipient)),
    friends: accepted
      .map((row) => toMember(row.requester.id === viewerId ? row.recipient : row.requester))
      .sort((a, b) => a.name.localeCompare(b.name)),
  };
}

export async function searchMembers(
  db: FriendDb,
  viewerId: string,
  input: string,
): Promise<MemberWithRelation[]> {
  const query = input.trim();
  if (query.length < SEARCH_MIN) {
    return [];
  }
  // Prisma passes LIKE wildcards through.
  const pattern = query.replace(/[\\%_]/g, '\\$&');
  const find = (match: 'startsWith' | 'contains', skip: string[], take: number) =>
    db.user.findMany({
      where: {
        id: { notIn: [viewerId, ...skip] },
        emailVerified: { not: null },
        name: { [match]: pattern, mode: 'insensitive' },
      },
      orderBy: { name: 'asc' },
      take,
      select: memberSelect,
    });

  const users = await find('startsWith', [], SEARCH_LIMIT);
  if (users.length < SEARCH_LIMIT) {
    const found = users.map((user) => user.id);
    users.push(...(await find('contains', found, SEARCH_LIMIT - users.length)));
  }

  const rows = await db.friendship.findMany({
    where: { pairKey: { in: users.map((user) => friendPairKey(viewerId, user.id)) } },
  });
  const byPair = new Map(rows.map((row) => [row.pairKey, row]));
  return users.map((user) => ({
    ...toMember(user),
    relation: relationFor(byPair.get(friendPairKey(viewerId, user.id)) ?? null, viewerId),
  }));
}
