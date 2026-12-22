import type { ReactNode } from 'react';

import AchievementList from '@/component-library/achievement-list';
import { Card, CardContent, CardHeader, CardTitle } from '@/component-library/card';
import MasteryCounts from '@/component-library/mastery-counts';
import { ReviewStreak } from '@/component-library/review-streak';
import type { Rank } from '@/lib/mastery';
import type { ProfileStats as Stats } from '@/lib/profileStats';

const ProfileStats = ({
  stats,
  friendCount,
  ranks,
  achievements,
  heatmap,
}: {
  stats: Stats;
  friendCount?: number;
  ranks?: readonly Rank[];
  achievements?: readonly string[];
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
        <ReviewStreak streak={stats.streak} />
      </CardContent>
    </Card>
    {ranks ? (
      <Card className="mt-8 min-w-0 border-none bg-card text-card-foreground">
        <CardHeader>
          <CardTitle className="text-lg">Verses by rank</CardTitle>
        </CardHeader>
        <CardContent>
          <MasteryCounts ranks={ranks} />
        </CardContent>
      </Card>
    ) : null}
    {achievements ? (
      <Card className="mt-8 min-w-0 border-none bg-card text-card-foreground">
        <CardHeader>
          <CardTitle className="text-lg">Achievements</CardTitle>
        </CardHeader>
        <CardContent>
          <AchievementList earned={achievements} />
        </CardContent>
      </Card>
    ) : null}
    <Card className="mt-8 min-w-0 overflow-hidden border-none bg-card text-card-foreground">
      <CardHeader>
        <CardTitle className="text-lg">Verses Reviewed</CardTitle>
      </CardHeader>
      <CardContent>{heatmap}</CardContent>
    </Card>
  </div>
);

export default ProfileStats;
