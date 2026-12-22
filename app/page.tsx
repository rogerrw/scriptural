import Link from 'next/link';

import { auth } from '@/auth';
import StoreBrowserTimezone from '@/app/StoreBrowserTimezone';
import { Button } from '@/component-library/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/component-library/card';
import LevelBar from '@/component-library/level-bar';
import MasteryCounts from '@/component-library/mastery-counts';
import { ReviewStreak } from '@/component-library/review-streak';
import { experienceLevel } from '@/lib/experience';
import { loadRanks, loadStreak } from '@/lib/progress';
import { accountTimeZone } from '@/lib/reviewSettings';
import { nextUnlock } from '@/lib/unlocks';
import prisma from '@/prisma';

const cardClass = 'min-w-0 border-none bg-card text-card-foreground';

const HomePage = async () => {
  const session = await auth();
  const userId = session?.user?.id;
  if (!userId) {
    throw new Error('Home rendered without session.user.id');
  }

  const account = await prisma.user.findUnique({
    where: { id: userId },
    select: { timezone: true, experience: true },
  });
  const experience = account?.experience ?? 0;
  const timeZone = accountTimeZone(account?.timezone ?? null);
  const [streak, ranks] = await Promise.all([
    loadStreak(prisma, userId, timeZone, new Date()),
    loadRanks(prisma, userId, timeZone),
  ]);
  const doneToday = streak.days.at(-1)?.state === 'done';
  const unlock = nextUnlock(experienceLevel(experience).level);

  return (
    <div className="fadein flex w-full min-w-0 flex-col gap-8 md:mx-auto md:max-w-2xl">
      <StoreBrowserTimezone stored={account?.timezone ?? null} />
      <h1 className="sr-only">Home</h1>
      <section aria-label="Level" className="flex flex-col gap-2">
        <LevelBar experience={experience} />
        {unlock ? (
          <p className="text-xs text-muted-foreground">
            Level {unlock.level} unlocks: {unlock.label}
          </p>
        ) : null}
      </section>
      <Card className={cardClass}>
        <CardHeader>
          <CardTitle className="text-lg">Streak</CardTitle>
        </CardHeader>
        <CardContent className="flex flex-col gap-6">
          <ReviewStreak streak={streak} />
          <Button asChild variant={doneToday ? 'secondary' : 'default'} className="sm:self-start">
            <Link href="/review">{doneToday ? 'Review again' : 'Start Daily Review'}</Link>
          </Button>
        </CardContent>
      </Card>
      <Card className={cardClass}>
        <CardHeader>
          <CardTitle className="text-lg">Verses by rank</CardTitle>
        </CardHeader>
        <CardContent>
          <MasteryCounts ranks={[...ranks.values()]} />
        </CardContent>
      </Card>
    </div>
  );
};

export default HomePage;
