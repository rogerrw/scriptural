import { auth } from '@/auth';
import { fetchVerseSet } from '@/actions/fetchVerseSet';
import { loadVerseMastery } from '@/lib/progress';
import prisma from '@/prisma';
import VerseSetContent from './VerseSetContent';

const VerseSetPage = async ({ params }: { params: Promise<{ id: string }> }) => {
  const { id } = await params;
  const verseSet = await fetchVerseSet(id);

  if ('error' in verseSet) {
    return <div>{verseSet.error}</div>;
  }

  const userId = (await auth())?.user?.id;
  const mastery = userId ? await loadVerseMastery(prisma, userId, new Date()) : {};

  return <VerseSetContent verseSetId={id} verseSet={verseSet} mastery={mastery} />;
};

export default VerseSetPage;
