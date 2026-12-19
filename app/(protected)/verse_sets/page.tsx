'use server';
import { auth } from '@/auth';
import { fetchUserVerses } from '@/actions/fetchUserVerses';
import { loadVerseMastery } from '@/lib/progress';
import prisma from '@/prisma';
import AllVersesContent from './AllVersesContent';

const VerseSetsPage = async () => {
  const session = await auth();

  const userId = session?.user?.id;
  if (!userId) {
    return <div>Loading...</div>;
  }

  const [verses, mastery] = await Promise.all([
    fetchUserVerses(userId),
    loadVerseMastery(prisma, userId, new Date()),
  ]);

  return <AllVersesContent verses={verses} mastery={mastery} />;
};

export default VerseSetsPage;
