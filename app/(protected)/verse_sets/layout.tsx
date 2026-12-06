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
    <div className="fadein flex flex-row justify-center gap-10">
      <Card className="box-border h-full w-80 max-w-80 border-none">
        <div className="flex items-center justify-between rounded-t-lg bg-muted p-4">
          <span className="ml-2 font-bold text-foreground">Verse Sets</span>
          <CreateVerseSetDialog />
        </div>
        <VerseSetList verseSets={verseSets} />
      </Card>
      <div className="w-full">{children}</div>
    </div>
  );
};

export default VerseSetsLayout;
