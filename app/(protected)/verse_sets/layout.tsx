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
    <div className="fadein flex h-full min-h-0 flex-col gap-10 overflow-hidden md:flex-row md:justify-center">
      <Card className="box-border flex h-full min-h-0 w-full max-w-full flex-col border-none md:w-80 md:max-w-80 md:shrink-0">
        <div className="flex shrink-0 items-center justify-between rounded-t-lg bg-muted p-4">
          <span className="ml-2 font-bold text-foreground">Verse Sets</span>
          <CreateVerseSetDialog />
        </div>
        <VerseSetList verseSets={verseSets} />
      </Card>
      <div className="flex h-full min-h-0 w-full min-w-0 flex-col overflow-hidden md:flex-1">
        {children}
      </div>
    </div>
  );
};

export default VerseSetsLayout;
