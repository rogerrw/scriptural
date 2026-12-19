'use server';

import { auth } from '@/auth';
import { experienceLevel } from '@/lib/experience';
import { cosmeticRefusal, FIRST_CHARACTER_LEVEL, isCosmeticField } from '@/lib/unlocks';
import prisma from '@/prisma';

type Result = { success: string } | { error: string };

async function levelOf(userId: string): Promise<number> {
  const account = await prisma.user.findUnique({
    where: { id: userId },
    select: { experience: true },
  });
  return experienceLevel(account?.experience ?? 0).level;
}

export async function updateCosmetic(input: { field: unknown; value: unknown }): Promise<Result> {
  const userId = (await auth())?.user?.id;
  if (!userId) {
    return { error: 'Unauthorized' };
  }
  const { field, value } = input;
  if (typeof field !== 'string' || typeof value !== 'string' || !isCosmeticField(field)) {
    return { error: 'Choose one of the options.' };
  }
  const refusal = cosmeticRefusal(field, value, await levelOf(userId));
  if (refusal) {
    return { error: refusal };
  }
  await prisma.user.update({ where: { id: userId }, data: { [field]: value } });
  return { success: 'Saved.' };
}

/** Null removes the title. Any other value must be an achievement the person holds. */
export async function updateTitle(input: { title: unknown }): Promise<Result> {
  const userId = (await auth())?.user?.id;
  if (!userId) {
    return { error: 'Unauthorized' };
  }
  const { title } = input;
  if (title !== null) {
    const held =
      typeof title === 'string' &&
      (await prisma.userAchievement.findUnique({
        where: { userId_achievementId: { userId, achievementId: title } },
      }));
    if (!held) {
      return { error: 'Earn that achievement first.' };
    }
  }
  await prisma.user.update({ where: { id: userId }, data: { title: title as string | null } });
  return { success: 'Saved.' };
}

export async function updateFirstCharacter(input: { firstCharacter: unknown }): Promise<Result> {
  const userId = (await auth())?.user?.id;
  if (!userId) {
    return { error: 'Unauthorized' };
  }
  const { firstCharacter } = input;
  if (typeof firstCharacter !== 'boolean') {
    return { error: 'Choose whether first letter mode is on.' };
  }
  if (firstCharacter && (await levelOf(userId)) < FIRST_CHARACTER_LEVEL) {
    return { error: `Unlocks at level ${FIRST_CHARACTER_LEVEL}.` };
  }
  await prisma.user.update({ where: { id: userId }, data: { firstCharacter } });
  return { success: 'Saved.' };
}
