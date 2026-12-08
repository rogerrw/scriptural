import { auth } from '@/auth';
import StoreBrowserTimezone from '@/app/StoreBrowserTimezone';
import prisma from '@/prisma';

const HomePage = async () => {
  const session = await auth();
  const userId = session?.user?.id;
  if (!userId) {
    throw new Error('Home rendered without session.user.id');
  }

  const account = await prisma.user.findUnique({
    where: { id: userId },
    select: { timezone: true },
  });

  return (
    <div className="fadein">
      <StoreBrowserTimezone stored={account?.timezone ?? null} />
    </div>
  );
};

export default HomePage;
