'use server';
import { Card } from '@/component-library/card';

import CreateVerseSetDialog from './CreateVerseSetDialog';
import { fetchVerseSets } from '@/actions/fetchVerseSets';
import VerseSetList from './VerseSetList';
import { auth } from '@/auth';

const VerseSetsLayout = async ({ children }: { children: React.ReactNode }) => {
  const session = await auth();

  const userId = session?.user?.id;
  if (!userId) {
    return <div>Loading...</div>;
  }

  const verseSets = await fetchVerseSets(userId);

  return (
    <div className="fadein flex flex-col gap-8 md:flex-row md:justify-center">
      <Card className="box-border h-full w-full max-w-full border-none md:w-80 md:max-w-80 md:shrink-0">
        <div className="flex items-center justify-between rounded-t-lg bg-gray-800 p-4">
          <span className="ml-2 font-bold text-gray-900 dark:text-gray-300">Verse Sets</span>
          <CreateVerseSetDialog />
        </div>
        <VerseSetList verseSets={verseSets} />
      </Card>
      <div className="w-full min-w-0 md:flex-1">{children}</div>
    </div>
  );
};

export default VerseSetsLayout;
