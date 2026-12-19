'use server';

import { revalidatePath } from 'next/cache';
import { z } from 'zod';

import { auth } from '@/auth';
import {
  answerFriendRequest,
  cancelFriendRequest,
  searchMembers,
  sendFriendRequest,
  type FriendResult,
  type MemberWithRelation,
} from '@/lib/friendship';
import prisma from '@/prisma';

const UserIdSchema = z.string().min(1).max(64);
const SearchSchema = z.string().max(100);

async function viewer(): Promise<string> {
  const session = await auth();
  const userId = session?.user?.id;
  if (!userId) {
    throw new Error('Unauthorized');
  }
  return userId;
}

async function change(
  otherIdInput: string,
  write: (viewerId: string, otherId: string) => Promise<FriendResult>,
): Promise<FriendResult> {
  const viewerId = await viewer();
  const result = await write(viewerId, UserIdSchema.parse(otherIdInput));
  revalidatePath('/', 'layout');
  return result;
}

export async function addFriend(otherId: string): Promise<FriendResult> {
  return change(otherId, (me, other) => sendFriendRequest(prisma, me, other));
}

export async function cancelRequest(otherId: string): Promise<FriendResult> {
  return change(otherId, (me, other) => cancelFriendRequest(prisma, me, other));
}

export async function acceptRequest(otherId: string): Promise<FriendResult> {
  return change(otherId, (me, other) => answerFriendRequest(prisma, me, other, 'ACCEPTED'));
}

export async function ignoreRequest(otherId: string): Promise<FriendResult> {
  return change(otherId, (me, other) => answerFriendRequest(prisma, me, other, 'IGNORED'));
}

export async function searchUsers(query: string): Promise<MemberWithRelation[]> {
  return searchMembers(prisma, await viewer(), SearchSchema.parse(query));
}
