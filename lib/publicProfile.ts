import type { PrismaClient } from '@prisma/client';
import { achievementById } from './achievements.ts';
import { memberImageUrl, publicProfile } from './profile.ts';
import { loadProfileStats, loadProfileYear, type ProfileStats } from './profileStats.ts';
import type { ReviewYear } from './review-year.ts';
import { accountTimeZone } from './reviewSettings.ts';
import { COSMETICS, type CosmeticValue } from './unlocks.ts';

type ProfileDb = Pick<
  PrismaClient,
  'user' | 'friendship' | 'userVerse' | 'reviewSession' | 'userVerseReview'
>;

export type MemberProfile = {
  id: string;
  username: string;
  memberSince: string;
  image: string | null;
  experience: number;
  title: string | null;
  frame: CosmeticValue<'profileFrame'>;
  friendCount: number;
  stats: ProfileStats;
  year: ReviewYear;
};

// Everything another signed-in person may see. The result is built field by field.
export async function loadMemberProfile(
  db: ProfileDb,
  userId: string,
  now: Date,
): Promise<MemberProfile | null> {
  const user = await db.user.findFirst({
    where: { id: userId, emailVerified: { not: null } },
    select: {
      id: true,
      name: true,
      created_at: true,
      timezone: true,
      image: true,
      experience: true,
      title: true,
      profileFrame: true,
    },
  });
  if (!user) {
    return null;
  }

  const timeZone = accountTimeZone(user.timezone);
  const [friendCount, stats, year] = await Promise.all([
    db.friendship.count({
      where: { status: 'ACCEPTED', OR: [{ requesterId: userId }, { recipientId: userId }] },
    }),
    loadProfileStats(db, userId, timeZone, now),
    loadProfileYear(db, userId, timeZone, now),
  ]);

  return {
    id: user.id,
    ...publicProfile(user),
    image: memberImageUrl(user.id, user.image),
    experience: user.experience,
    title: achievementById(user.title)?.name ?? null,
    frame: (
      COSMETICS.profileFrame.find((option) => option.id === user.profileFrame) ??
      COSMETICS.profileFrame[0]
    ).id,
    friendCount,
    stats,
    year,
  };
}
