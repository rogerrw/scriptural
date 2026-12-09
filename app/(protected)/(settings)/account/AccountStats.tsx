import { auth } from '@/auth';
import { ReviewStreak } from '@/component-library/review-streak';
import { ReviewYearHeatmap } from '@/component-library/review-year-grid';
import { reviewStreakQuery } from '@/lib/review-streak';
import { accountTimeZone } from '@/lib/reviewSettings';
import prisma from '@/prisma';
import { practicedVerseWhere } from '@/lib/userVerseLifecycle';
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
  const streakQuery = reviewStreakQuery(timeZone, new Date());

  const [practicedVerses, completedReviewSessions, completedSessions] = await Promise.all([
    prisma.userVerse.count({
      where: practicedVerseWhere(userId),
    }),
    prisma.reviewSession.count({ where: { userId, endedAt: { not: null } } }),
    prisma.reviewSession.findMany({
      where: {
        userId,
        endedAt: { gte: streakQuery.start, lt: streakQuery.end },
      },
      select: { planned: true, endedAt: true },
    }),
  ]);

  const streak = streakQuery.build(
    completedSessions.flatMap((reviewSession) =>
      reviewSession.endedAt === null
        ? []
        : [{ daily: reviewSession.planned, endedAt: reviewSession.endedAt }],
    ),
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
          <ReviewStreak days={streak.days} />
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
