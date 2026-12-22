import type { ReactNode } from 'react';

import { Card, CardContent, CardHeader, CardTitle } from '@/component-library/card';
import { MetricChart } from '@/component-library/metric-chart';
import { ReviewStreak } from '@/component-library/review-streak';
import VerseList from '@/component-library/verse-list';
import type { ProfileMetrics } from '@/lib/profileMetrics';
import type { ProfileStats as Stats } from '@/lib/profileStats';

const MetricCards = ({ metrics }: { metrics: ProfileMetrics }) => (
  <div className="mt-8 grid min-w-0 gap-8 md:grid-cols-2">
    <Card className="min-w-0 border-none bg-card text-card-foreground">
      <CardHeader>
        <CardTitle className="text-lg">Speed</CardTitle>
      </CardHeader>
      <CardContent className="flex flex-col gap-4">
        <p>Words per minute: {metrics.wordsPerMinute}</p>
        <MetricChart metric="speed" points={metrics.series.speed} />
      </CardContent>
    </Card>
    <Card className="min-w-0 border-none bg-card text-card-foreground">
      <CardHeader>
        <CardTitle className="text-lg">Accuracy</CardTitle>
      </CardHeader>
      <CardContent className="flex flex-col gap-4">
        <p>Accuracy: {metrics.accuracy}%</p>
        <MetricChart metric="accuracy" points={metrics.series.accuracy} />
      </CardContent>
    </Card>
  </div>
);

// `metrics` names verses and scores, so only the signed-in person's own Stats pane passes it.
const ProfileStats = ({
  stats,
  metrics,
  friendCount,
  heatmap,
}: {
  stats: Stats;
  metrics?: ProfileMetrics;
  friendCount?: number;
  heatmap: ReactNode;
}) => (
  <div className="flex w-full min-w-0 flex-col md:mx-auto md:max-w-2xl">
    {friendCount === undefined ? null : <p>Friends: {friendCount}</p>}
    <p>Practiced verses: {stats.practicedVerses}</p>
    <p>Completed review sessions: {stats.completedReviewSessions}</p>
    {metrics ? <MetricCards metrics={metrics} /> : null}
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
    {metrics ? (
      <div className="mt-8 grid min-w-0 gap-8 md:grid-cols-2">
        <VerseList title="Most reviewed" verses={metrics.mostReviewed} />
        <VerseList title="Newest" verses={metrics.newest} />
      </div>
    ) : null}
  </div>
);

export default ProfileStats;
