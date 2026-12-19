import type { ReactNode } from 'react';

import { Card, CardContent, CardHeader, CardTitle } from '@/component-library/card';
import { ReviewStreak } from '@/component-library/review-streak';
import type { ProfileStats as Stats } from '@/lib/profileStats';

const ProfileStats = ({
  stats,
  friendCount,
  heatmap,
}: {
  stats: Stats;
  friendCount?: number;
  heatmap: ReactNode;
}) => (
  <div className="flex w-full min-w-0 flex-col md:mx-auto md:max-w-2xl">
    {friendCount === undefined ? null : <p>Friends: {friendCount}</p>}
    <p>Practiced verses: {stats.practicedVerses}</p>
    <p>Completed review sessions: {stats.completedReviewSessions}</p>
    <Card className="mt-8 min-w-0 border-none bg-card text-card-foreground">
      <CardHeader>
        <CardTitle className="text-lg">Streak</CardTitle>
      </CardHeader>
      <CardContent>
        <ReviewStreak days={stats.streak.days} />
      </CardContent>
    </Card>
    <Card className="mt-8 min-w-0 overflow-hidden border-none bg-card text-card-foreground">
      <CardHeader>
        <CardTitle className="text-lg">Verses Reviewed</CardTitle>
      </CardHeader>
      <CardContent>{heatmap}</CardContent>
    </Card>
  </div>
);

export default ProfileStats;
