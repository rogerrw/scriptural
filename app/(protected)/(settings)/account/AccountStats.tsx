import { auth } from '@/auth';
import ProfileStats from '@/component-library/profile-stats';
import { ReviewYearHeatmap } from '@/component-library/review-year-grid';
import { awardAchievements, loadRanks } from '@/lib/progress';
import { loadProfileStats } from '@/lib/profileStats';
import { accountTimeZone } from '@/lib/reviewSettings';
import prisma from '@/prisma';

const AccountStats = async () => {
  const session = await auth();
  const userId = session?.user?.id;
  if (!userId) {
    throw new Error('Account stats rendered without session.user.id');
  }

  const account = await prisma.user.findUnique({
    where: { id: userId },
    select: { timezone: true },
  });
  const timeZone = accountTimeZone(account?.timezone ?? null);
  const now = new Date();
  await awardAchievements(prisma, userId, now);
  const [stats, ranks, achievements] = await Promise.all([
    loadProfileStats(prisma, userId, timeZone, now),
    loadRanks(prisma, userId, timeZone),
    prisma.userAchievement.findMany({ where: { userId }, select: { achievementId: true } }),
  ]);

  return (
    <ProfileStats
      stats={stats}
      ranks={[...ranks.values()]}
      achievements={achievements.map(({ achievementId }) => achievementId)}
      heatmap={<ReviewYearHeatmap timeZone={timeZone} />}
    />
  );
};

export default AccountStats;
