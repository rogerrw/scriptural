'use server';
import { Card } from '@/component-library/card';

import CreateVerseSetDialog from './CreateVerseSetDialog';
import { fetchVerseSets } from '@/actions/fetchVerseSets';
import VerseSetList from './VerseSetList';
import VerseSetsFrame from './VerseSetsFrame';
import { auth } from '@/auth';

const VerseSetsLayout = async ({ children }: { children: React.ReactNode }) => {
  const session = await auth();

  const userId = session?.user?.id;
  if (!userId) {
    return <div>Loading...</div>;
  }

  const verseSets = await fetchVerseSets(userId);

  return (
    <VerseSetsFrame
      list={
        <Card className="box-border flex h-full min-h-0 w-full max-w-full flex-col border-none">
          <div className="flex shrink-0 items-center justify-between rounded-t-lg bg-muted p-4">
            <span className="ml-2 font-bold text-foreground">Verse Sets</span>
            <CreateVerseSetDialog />
          </div>
          <VerseSetList verseSets={verseSets} />
        </Card>
      }
    >
      {children}
    </VerseSetsFrame>
  );
};

export default VerseSetsLayout;
