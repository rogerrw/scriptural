import { auth } from '@/auth';
import StoreBrowserTimezone from '@/app/StoreBrowserTimezone';
import ExperienceBoard from '@/component-library/experience-board';
import PopularVersesBoard from '@/component-library/popular-verses-board';
import { loadExperienceLeaders, loadPopularVerses } from '@/lib/leaderboard';
import prisma from '@/prisma';

const HomePage = async () => {
  const session = await auth();
  const userId = session?.user?.id;
  if (!userId) {
    throw new Error('Home rendered without session.user.id');
  }

  const [account, experience, verses] = await Promise.all([
    prisma.user.findUnique({
      where: { id: userId },
      select: { timezone: true },
    }),
    loadExperienceLeaders(prisma, { viewerId: userId }),
    loadPopularVerses(prisma),
  ]);

  return (
    <div className="fadein">
      <StoreBrowserTimezone stored={account?.timezone ?? null} />
      <div className="flex w-full min-w-0 flex-col gap-8 md:mx-auto md:max-w-2xl">
        <ExperienceBoard {...experience} viewerId={userId} />
        <PopularVersesBoard verses={verses} />
      </div>
    </div>
  );
};

export default HomePage;
