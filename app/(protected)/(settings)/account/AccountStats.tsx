import { auth } from '@/auth';
import { ReviewStreak } from '@/component-library/review-streak';
import { ReviewYearHeatmap } from '@/component-library/review-year-grid';
import AchievementList from '@/component-library/achievement-list';
import MasteryCounts from '@/component-library/mastery-counts';
import { loadRanks, loadStreak } from '@/lib/progress';
import { accountTimeZone } from '@/lib/reviewSettings';
import prisma from '@/prisma';
import { Card, CardHeader, CardTitle, CardContent } from '@/component-library/card';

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

  const [practicedVerses, completedReviewSessions, streak, ranks, achievements] = await Promise.all(
    [
      prisma.userVerse.count({
        where: { userId, userVerseReviews: { some: { reviewedAt: { not: null } } } },
      }),
      prisma.reviewSession.count({ where: { userId, endedAt: { not: null } } }),
      loadStreak(prisma, userId, timeZone, new Date()),
      loadRanks(prisma, userId, timeZone),
      prisma.userAchievement.findMany({ where: { userId }, select: { achievementId: true } }),
    ],
  );

  return (
    <div className="flex w-full min-w-0 flex-col md:mx-auto md:max-w-2xl">
      <p>Practiced verses: {practicedVerses}</p>
      <p>Completed review sessions: {completedReviewSessions}</p>
      <Card className="mt-8 min-w-0 border-none bg-card text-card-foreground">
        <CardHeader>
          <CardTitle className="text-lg">Streak</CardTitle>
        </CardHeader>
        <CardContent>
          <ReviewStreak streak={streak} />
        </CardContent>
      </Card>
      <Card className="mt-8 min-w-0 border-none bg-card text-card-foreground">
        <CardHeader>
          <CardTitle className="text-lg">Verses by rank</CardTitle>
        </CardHeader>
        <CardContent>
          <MasteryCounts ranks={[...ranks.values()]} />
        </CardContent>
      </Card>
      <Card className="mt-8 min-w-0 border-none bg-card text-card-foreground">
        <CardHeader>
          <CardTitle className="text-lg">Achievements</CardTitle>
        </CardHeader>
        <CardContent>
          <AchievementList earned={achievements.map(({ achievementId }) => achievementId)} />
        </CardContent>
      </Card>
      <Card className="mt-8 min-w-0 overflow-hidden border-none bg-card text-card-foreground">
        <CardHeader>
          <CardTitle className="text-lg">Verses Reviewed</CardTitle>
        </CardHeader>
        <CardContent>
          <ReviewYearHeatmap timeZone={timeZone} />
        </CardContent>
      </Card>
    </div>
  );
};

export default AccountStats;
